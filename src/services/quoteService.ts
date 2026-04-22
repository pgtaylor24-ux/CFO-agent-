import { prisma } from '@/lib/prisma'
import { QuoteStatus } from '@prisma/client'
import { logAudit, logTimelineEvent } from './auditService'

export async function markQuoteSent(quoteId: string, userId?: string) {
  const before = await prisma.quote.findUnique({ where: { id: quoteId } })
  if (!before) throw new Error('Quote not found')

  const quote = await prisma.quote.update({
    where: { id: quoteId },
    data: { status: QuoteStatus.SENT, sentAt: new Date() },
    include: { lead: true },
  })

  await Promise.all([
    prisma.quoteEvent.create({
      data: { quoteId, type: 'SENT', description: 'Quote marked as sent' },
    }),
    logAudit({
      action: 'STATUS_CHANGE',
      entityType: 'Quote',
      entityId: quoteId,
      userId,
      before: { status: before.status },
      after: { status: QuoteStatus.SENT, sentAt: quote.sentAt },
    }),
    logTimelineEvent(
      quote.leadId,
      'QUOTE_SENT',
      `Quote sent: ${quote.quoteNumber}`,
      `Amount: $${quote.amount.toLocaleString()}`,
      { quoteId: quote.id, amount: quote.amount },
      false
    ),
    // Update lead status
    prisma.lead.update({
      where: { id: quote.leadId },
      data: { status: 'QUOTE_SENT' },
    }),
  ])

  // Start follow-up sequence
  await prisma.followUpSequence.create({
    data: {
      leadId: quote.leadId,
      quoteId: quote.id,
      status: 'ACTIVE',
      maxAttempts: 3,
      intervalHours: 24,
      nextRunAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  })

  return quote
}

export async function markQuoteAccepted(quoteId: string, userId?: string) {
  const quote = await prisma.quote.update({
    where: { id: quoteId },
    data: { status: QuoteStatus.ACCEPTED, acceptedAt: new Date() },
    include: { lead: true },
  })

  // Stop all active follow-ups for this lead
  await prisma.followUpSequence.updateMany({
    where: { leadId: quote.leadId, status: 'ACTIVE' },
    data: { status: 'STOPPED', stoppedAt: new Date(), stopReason: 'BOOKED' },
  })

  await Promise.all([
    prisma.quoteEvent.create({
      data: { quoteId, type: 'ACCEPTED', description: 'Quote accepted by client' },
    }),
    logAudit({
      action: 'STATUS_CHANGE',
      entityType: 'Quote',
      entityId: quoteId,
      userId,
      after: { status: QuoteStatus.ACCEPTED },
    }),
    logTimelineEvent(
      quote.leadId,
      'QUOTE_ACCEPTED',
      `Quote accepted! ${quote.quoteNumber}`,
      `$${quote.amount.toLocaleString()} — converting to job`,
      { quoteId: quote.id },
      false
    ),
    prisma.lead.update({
      where: { id: quote.leadId },
      data: { status: 'WON' },
    }),
  ])

  return quote
}

export async function markQuoteDeclined(quoteId: string, reason?: string, userId?: string) {
  const quote = await prisma.quote.update({
    where: { id: quoteId },
    data: { status: QuoteStatus.DECLINED, declinedAt: new Date() },
    include: { lead: true },
  })

  await Promise.all([
    prisma.quoteEvent.create({
      data: { quoteId, type: 'DECLINED', description: reason ?? 'Quote declined' },
    }),
    logTimelineEvent(
      quote.leadId,
      'QUOTE_DECLINED',
      `Quote declined: ${quote.quoteNumber}`,
      reason,
      { quoteId: quote.id },
      false
    ),
    // Stop follow-ups
    prisma.followUpSequence.updateMany({
      where: { quoteId, status: 'ACTIVE' },
      data: { status: 'STOPPED', stoppedAt: new Date(), stopReason: 'LEAD_LOST' },
    }),
    prisma.lead.update({ where: { id: quote.leadId }, data: { status: 'LOST' } }),
  ])

  return quote
}

export async function getQuoteWithDetails(quoteId: string) {
  return prisma.quote.findUnique({
    where: { id: quoteId },
    include: {
      lead: true,
      events: { orderBy: { createdAt: 'desc' } },
      followUps: { include: { logs: { orderBy: { createdAt: 'desc' } } } },
      job: { include: { stages: true } },
    },
  })
}

export async function getQuotesList(filters?: { status?: QuoteStatus }) {
  return prisma.quote.findMany({
    where: filters?.status ? { status: filters.status } : undefined,
    include: {
      lead: { select: { id: true, name: true, email: true, phone: true } },
      _count: { select: { events: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}
