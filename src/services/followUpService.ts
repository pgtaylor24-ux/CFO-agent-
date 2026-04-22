import { prisma } from '@/lib/prisma'
import { generateFollowUpEmail } from '@/lib/claude'
import { logAudit, logTimelineEvent } from './auditService'

export async function checkAndTriggerFollowUps(): Promise<{
  processed: number
  sent: number
  stopped: number
  errors: string[]
}> {
  const now = new Date()
  const result = { processed: 0, sent: 0, stopped: 0, errors: [] as string[] }

  // Get all active sequences that are due
  const sequences = await prisma.followUpSequence.findMany({
    where: {
      status: 'ACTIVE',
      nextRunAt: { lte: now },
    },
    include: {
      lead: { include: { emailThreads: { include: { messages: { orderBy: { receivedAt: 'desc' }, take: 5 } } } } },
      quote: true,
      logs: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
  })

  for (const seq of sequences) {
    result.processed++
    try {
      // Check if lead has replied
      const hasReply = seq.lead.emailThreads.some((t) =>
        t.messages.some((m) => m.direction === 'INBOUND')
      )

      if (hasReply) {
        await stopSequence(seq.id, 'REPLY_RECEIVED')
        result.stopped++
        continue
      }

      // Check if max attempts reached
      if (seq.attemptNumber >= seq.maxAttempts) {
        await stopSequence(seq.id, 'MAX_ATTEMPTS')
        result.stopped++
        continue
      }

      // Check if lead email exists
      if (!seq.lead.email) {
        await prisma.followUpLog.create({
          data: {
            sequenceId: seq.id,
            attemptNumber: seq.attemptNumber + 1,
            status: 'SKIPPED',
            errorMessage: 'No email address on lead',
          },
        })
        continue
      }

      // Build context from prior emails
      const allMessages = seq.lead.emailThreads.flatMap((t) => t.messages)
      const priorSummary = allMessages.length > 0
        ? `${allMessages.length} prior messages in thread`
        : undefined

      // Generate AI follow-up
      const generated = await generateFollowUpEmail({
        leadName: seq.lead.name,
        leadEmail: seq.lead.email,
        serviceType: seq.lead.serviceType,
        address: seq.lead.address ?? undefined,
        acreage: seq.lead.acreage ?? undefined,
        quoteAmount: seq.quote?.amount,
        quoteSentAt: seq.quote?.sentAt ?? undefined,
        attemptNumber: seq.attemptNumber + 1,
        priorEmailSummary: priorSummary,
        businessName: 'Prime Land Solutions',
      })

      // Log the follow-up (sent status requires Gmail token — handled separately)
      const log = await prisma.followUpLog.create({
        data: {
          sequenceId: seq.id,
          attemptNumber: seq.attemptNumber + 1,
          generatedContent: `Subject: ${generated.subject}\n\n${generated.body}`,
          status: 'DRAFTED',
        },
      })

      // Update sequence
      const nextRun = new Date(now.getTime() + seq.intervalHours * 60 * 60 * 1000)
      await prisma.followUpSequence.update({
        where: { id: seq.id },
        data: {
          attemptNumber: seq.attemptNumber + 1,
          nextRunAt: nextRun,
        },
      })

      await logTimelineEvent(
        seq.leadId,
        'FOLLOW_UP_DRAFTED',
        `Follow-up #${seq.attemptNumber + 1} drafted`,
        `AI generated follow-up ready for review`,
        { sequenceId: seq.id, logId: log.id },
        true
      )

      result.sent++
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      result.errors.push(`Sequence ${seq.id}: ${msg}`)
      console.error(`[FollowUpService] Error on sequence ${seq.id}:`, err)
    }
  }

  return result
}

export async function stopSequence(
  sequenceId: string,
  reason: string
): Promise<void> {
  await prisma.followUpSequence.update({
    where: { id: sequenceId },
    data: {
      status: 'STOPPED',
      stoppedAt: new Date(),
      stopReason: reason as never,
    },
  })

  await logAudit({
    action: 'FOLLOW_UP_STOPPED',
    entityType: 'FollowUpSequence',
    entityId: sequenceId,
    metadata: { reason } as never,
  })
}

export async function stopAllSequencesForLead(
  leadId: string,
  reason: string
): Promise<void> {
  const sequences = await prisma.followUpSequence.findMany({
    where: { leadId, status: 'ACTIVE' },
  })

  for (const seq of sequences) {
    await stopSequence(seq.id, reason)
  }

  if (sequences.length > 0) {
    await logTimelineEvent(
      leadId,
      'FOLLOW_UP_STOPPED',
      `Follow-up sequence stopped`,
      `Reason: ${reason}`,
      { reason, count: sequences.length },
      true
    )
  }
}

export async function getFollowUpQueue() {
  const now = new Date()
  return prisma.followUpSequence.findMany({
    where: { status: 'ACTIVE' },
    include: {
      lead: { select: { id: true, name: true, email: true, status: true, serviceType: true } },
      quote: { select: { quoteNumber: true, amount: true, sentAt: true } },
      logs: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { nextRunAt: 'asc' },
  })
}
