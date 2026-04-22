import { prisma } from '@/lib/prisma'
import { LeadStatus, LeadSource, ServiceType } from '@prisma/client'
import { logAudit, logTimelineEvent } from './auditService'
import { generateQuoteNumber } from '@/lib/utils'

export interface CreateLeadInput {
  name: string
  email?: string
  phone?: string
  address?: string
  city?: string
  state?: string
  zip?: string
  serviceType: ServiceType
  source?: LeadSource
  notes?: string
  acreage?: number
  budget?: number
  assignedToId?: string
}

export async function createLead(input: CreateLeadInput, userId?: string) {
  const lead = await prisma.lead.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      address: input.address,
      city: input.city,
      state: input.state ?? 'TX',
      zip: input.zip,
      serviceType: input.serviceType,
      source: input.source ?? LeadSource.MANUAL,
      notes: input.notes,
      acreage: input.acreage,
      budget: input.budget,
      assignedToId: input.assignedToId,
      status: LeadStatus.NEW,
    },
  })

  await Promise.all([
    logAudit({
      action: 'CREATE',
      entityType: 'Lead',
      entityId: lead.id,
      userId,
      after: lead as never,
    }),
    logTimelineEvent(
      lead.id,
      'LEAD_CREATED',
      `Lead created: ${lead.name}`,
      `Service: ${lead.serviceType}${lead.address ? ` • ${lead.address}` : ''}`,
      { source: lead.source },
      false
    ),
  ])

  return lead
}

export async function updateLeadStatus(
  leadId: string,
  newStatus: LeadStatus,
  userId?: string
) {
  const before = await prisma.lead.findUnique({ where: { id: leadId } })
  if (!before) throw new Error('Lead not found')

  const lead = await prisma.lead.update({
    where: { id: leadId },
    data: { status: newStatus },
  })

  await Promise.all([
    logAudit({
      action: 'STATUS_CHANGE',
      entityType: 'Lead',
      entityId: leadId,
      userId,
      before: { status: before.status } as never,
      after: { status: newStatus } as never,
    }),
    logTimelineEvent(
      leadId,
      'STATUS_CHANGED',
      `Status changed to ${newStatus}`,
      `Previous: ${before.status}`,
      { from: before.status, to: newStatus },
      false
    ),
  ])

  return lead
}

export async function getLeadWithDetails(leadId: string) {
  return prisma.lead.findUnique({
    where: { id: leadId },
    include: {
      quotes: {
        orderBy: { createdAt: 'desc' },
        include: { events: { orderBy: { createdAt: 'desc' }, take: 5 } },
      },
      jobs: {
        orderBy: { createdAt: 'desc' },
        include: {
          stages: true,
          invoices: { include: { payments: true } },
        },
      },
      emailThreads: {
        orderBy: { lastMessageAt: 'desc' },
        include: {
          messages: { orderBy: { receivedAt: 'desc' }, take: 10 },
        },
      },
      followUps: {
        orderBy: { createdAt: 'desc' },
        include: { logs: { orderBy: { createdAt: 'desc' }, take: 5 } },
      },
      timeline: { orderBy: { createdAt: 'desc' }, take: 50 },
      contacts: true,
      documents: { orderBy: { uploadedAt: 'desc' } },
      memoryNotes: { orderBy: { createdAt: 'desc' }, take: 10 },
      assignedTo: { select: { id: true, name: true, email: true } },
    },
  })
}

export async function getLeadsPipeline() {
  return prisma.lead.findMany({
    include: {
      quotes: { where: { status: { in: ['SENT', 'VIEWED', 'ACCEPTED'] } }, take: 1 },
      followUps: { where: { status: 'ACTIVE' }, take: 1 },
      _count: { select: { emailThreads: true } },
    },
    orderBy: [{ urgency: 'asc' }, { createdAt: 'desc' }],
  })
}

export async function getLeadByEmail(email: string) {
  return prisma.lead.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    orderBy: { createdAt: 'desc' },
  })
}

export async function generateQuoteForLead(
  leadId: string,
  amount: number,
  description: string,
  notes?: string,
  userId?: string
) {
  const lead = await prisma.lead.findUnique({ where: { id: leadId } })
  if (!lead) throw new Error('Lead not found')

  const quote = await prisma.quote.create({
    data: {
      quoteNumber: generateQuoteNumber(),
      leadId,
      amount,
      description,
      notes,
      status: 'DRAFT',
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    },
  })

  await Promise.all([
    logAudit({
      action: 'CREATE',
      entityType: 'Quote',
      entityId: quote.id,
      userId,
      after: quote as never,
    }),
    logTimelineEvent(
      leadId,
      'QUOTE_CREATED',
      `Quote created: ${quote.quoteNumber}`,
      `Amount: $${amount.toLocaleString()}`,
      { quoteId: quote.id, amount },
      false
    ),
  ])

  return quote
}
