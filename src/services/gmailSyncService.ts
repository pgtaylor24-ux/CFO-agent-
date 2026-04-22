import { prisma } from '@/lib/prisma'
import {
  getAuthenticatedClient,
  fetchMessageById,
  getHistoryChanges,
  extractEmailAddress,
} from '@/lib/gmail'
import { stopAllSequencesForLead } from './followUpService'
import { logTimelineEvent } from './auditService'

export async function syncGmailForUser(userId: string): Promise<{
  messagesProcessed: number
  threadsUpdated: number
  repliesDetected: number
}> {
  const result = { messagesProcessed: 0, threadsUpdated: 0, repliesDetected: 0 }

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user?.googleAccessToken || !user.googleRefreshToken || !user.gmailHistoryId) {
    return result
  }

  const auth = getAuthenticatedClient(user.googleAccessToken, user.googleRefreshToken)

  let history: Awaited<ReturnType<typeof getHistoryChanges>>
  try {
    history = await getHistoryChanges(auth, user.gmailHistoryId)
  } catch (err) {
    console.error('[GmailSync] Error fetching history:', err)
    return result
  }

  const messageIds = new Set<string>()
  for (const h of history) {
    for (const ma of h.messagesAdded ?? []) {
      if (ma.message?.id) messageIds.add(ma.message.id)
    }
  }

  const allLeads = await prisma.lead.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true },
  })

  const emailToLeadId = new Map(allLeads.map((l) => [l.email!.toLowerCase(), l.id]))

  for (const messageId of messageIds) {
    try {
      const msg = await fetchMessageById(auth, messageId)
      if (!msg) continue
      result.messagesProcessed++

      const fromClean = extractEmailAddress(msg.fromAddress).toLowerCase()
      const toClean = extractEmailAddress(msg.toAddress).toLowerCase()

      // Find lead by matching from or to address
      const leadId = emailToLeadId.get(fromClean) ?? emailToLeadId.get(toClean)
      if (!leadId) continue

      const direction = emailToLeadId.get(fromClean) ? 'INBOUND' : 'OUTBOUND'

      // Find or create thread
      let thread = await prisma.emailThread.findUnique({
        where: { gmailThreadId: msg.gmailThreadId },
      })

      if (!thread) {
        thread = await prisma.emailThread.create({
          data: {
            gmailThreadId: msg.gmailThreadId,
            subject: msg.subject,
            leadId,
            lastMessageAt: msg.receivedAt,
            messageCount: 0,
          },
        })
      }

      // Check if message already stored
      const existing = await prisma.emailMessage.findUnique({
        where: { gmailMessageId: msg.gmailMessageId },
      })
      if (existing) continue

      // Store message
      await prisma.emailMessage.create({
        data: {
          gmailMessageId: msg.gmailMessageId,
          direction: direction as 'INBOUND' | 'OUTBOUND',
          fromAddress: msg.fromAddress,
          toAddress: msg.toAddress,
          subject: msg.subject,
          bodyText: msg.bodyText?.slice(0, 10000),
          bodyHtml: msg.bodyHtml?.slice(0, 50000),
          receivedAt: msg.receivedAt,
          threadId: thread.id,
        },
      })

      // Update thread stats
      await prisma.emailThread.update({
        where: { id: thread.id },
        data: {
          lastMessageAt: msg.receivedAt,
          messageCount: { increment: 1 },
          hasReply: direction === 'INBOUND' ? true : undefined,
        },
      })

      result.threadsUpdated++

      if (direction === 'INBOUND') {
        result.repliesDetected++

        // Stop follow-up sequences when reply detected
        await stopAllSequencesForLead(leadId, 'REPLY_RECEIVED')

        await logTimelineEvent(
          leadId,
          'EMAIL_RECEIVED',
          `Email received from ${extractEmailAddress(msg.fromAddress)}`,
          msg.subject ?? 'No subject',
          { messageId: msg.gmailMessageId, threadId: thread.id },
          true
        )

        // Update lead status to FOLLOW_UP if they replied
        await prisma.lead.updateMany({
          where: { id: leadId, status: { in: ['QUOTE_SENT', 'NEW', 'CONTACTED'] } },
          data: { status: 'FOLLOW_UP' },
        })
      } else {
        await logTimelineEvent(
          leadId,
          'EMAIL_SENT',
          `Email sent to ${extractEmailAddress(msg.toAddress)}`,
          msg.subject ?? 'No subject',
          { messageId: msg.gmailMessageId, threadId: thread.id },
          true
        )
      }
    } catch (err) {
      console.error(`[GmailSync] Error processing message ${messageId}:`, err)
    }
  }

  // Update historyId
  if (history.length > 0) {
    const latestHistoryId = history[history.length - 1].id
    if (latestHistoryId) {
      await prisma.user.update({
        where: { id: userId },
        data: { gmailHistoryId: latestHistoryId },
      })
    }
  }

  return result
}
