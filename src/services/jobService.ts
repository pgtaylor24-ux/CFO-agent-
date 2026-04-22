import { prisma } from '@/lib/prisma'
import { JobStatus } from '@prisma/client'
import { logAudit, logTimelineEvent } from './auditService'
import { generateJobNumber, generateInvoiceNumber } from '@/lib/utils'

export interface CreateJobInput {
  leadId: string
  quoteId?: string
  title: string
  description?: string
  scheduledDate?: Date
  estimatedHours?: number
  crewSize?: number
  contractAmount?: number
  stages?: string[]
}

export async function createJob(input: CreateJobInput, userId?: string) {
  const job = await prisma.job.create({
    data: {
      jobNumber: generateJobNumber(),
      title: input.title,
      description: input.description,
      leadId: input.leadId,
      scheduledDate: input.scheduledDate,
      estimatedHours: input.estimatedHours,
      crewSize: input.crewSize,
      contractAmount: input.contractAmount ?? 0,
      remainingBalance: input.contractAmount ?? 0,
      status: JobStatus.SCHEDULED,
      stages: input.stages?.length
        ? {
            create: input.stages.map((name, i) => ({
              name,
              sortOrder: i,
              status: JobStatus.SCHEDULED,
            })),
          }
        : undefined,
    },
    include: { stages: true },
  })

  // Link quote if provided
  if (input.quoteId) {
    await prisma.quote.update({
      where: { id: input.quoteId },
      data: { jobId: job.id },
    })
  }

  await Promise.all([
    logAudit({
      action: 'CREATE',
      entityType: 'Job',
      entityId: job.id,
      userId,
      after: job as never,
    }),
    logTimelineEvent(
      input.leadId,
      'JOB_SCHEDULED',
      `Job scheduled: ${job.jobNumber}`,
      input.scheduledDate
        ? `Scheduled for ${input.scheduledDate.toLocaleDateString()}`
        : undefined,
      { jobId: job.id },
      false
    ),
  ])

  return job
}

export async function updateJobStatus(
  jobId: string,
  newStatus: JobStatus,
  userId?: string
) {
  const before = await prisma.job.findUnique({
    where: { id: jobId },
    include: { lead: true },
  })
  if (!before) throw new Error('Job not found')

  const updateData: Record<string, unknown> = { status: newStatus }
  if (newStatus === JobStatus.IN_PROGRESS && !before.startedAt) {
    updateData.startedAt = new Date()
  }
  if (newStatus === JobStatus.COMPLETED && !before.completedAt) {
    updateData.completedAt = new Date()
  }

  const job = await prisma.job.update({
    where: { id: jobId },
    data: updateData,
  })

  await Promise.all([
    logAudit({
      action: 'STATUS_CHANGE',
      entityType: 'Job',
      entityId: jobId,
      userId,
      before: { status: before.status },
      after: { status: newStatus },
    }),
    logTimelineEvent(
      before.leadId,
      'JOB_STATUS_CHANGED',
      `Job ${newStatus.toLowerCase().replace('_', ' ')}: ${before.jobNumber}`,
      undefined,
      { from: before.status, to: newStatus },
      false
    ),
  ])

  return job
}

export async function createInvoiceForJob(
  jobId: string,
  amount: number,
  dueDate?: Date,
  userId?: string
) {
  const job = await prisma.job.findUnique({ where: { id: jobId }, include: { lead: true } })
  if (!job) throw new Error('Job not found')

  const invoice = await prisma.invoice.create({
    data: {
      invoiceNumber: generateInvoiceNumber(),
      jobId,
      amount,
      remainingBalance: amount,
      dueDate,
      status: 'DRAFT',
    },
  })

  await Promise.all([
    logAudit({
      action: 'CREATE',
      entityType: 'Invoice',
      entityId: invoice.id,
      userId,
      after: invoice as never,
    }),
    logTimelineEvent(
      job.leadId,
      'INVOICE_CREATED',
      `Invoice created: ${invoice.invoiceNumber}`,
      `Amount: $${amount.toLocaleString()}`,
      { invoiceId: invoice.id, jobId },
      false
    ),
  ])

  return invoice
}

export async function recordPayment(
  invoiceId: string,
  amount: number,
  method: string,
  reference?: string,
  userId?: string
) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { job: { include: { lead: true } } },
  })
  if (!invoice) throw new Error('Invoice not found')

  const payment = await prisma.payment.create({
    data: {
      invoiceId,
      amount,
      method,
      reference,
      paidAt: new Date(),
    },
  })

  const newPaidAmount = invoice.paidAmount + amount
  const newRemaining = Math.max(0, invoice.amount - newPaidAmount)
  const newStatus = newRemaining <= 0 ? 'PAID' : 'PARTIAL'

  await prisma.invoice.update({
    where: { id: invoiceId },
    data: {
      paidAmount: newPaidAmount,
      remainingBalance: newRemaining,
      status: newStatus,
      paidAt: newRemaining <= 0 ? new Date() : undefined,
    },
  })

  // Update job financial summary
  await recalcJobFinancials(invoice.jobId)

  await Promise.all([
    logAudit({
      action: 'PAYMENT_RECEIVED',
      entityType: 'Invoice',
      entityId: invoiceId,
      userId,
      after: { amount, method, newStatus } as never,
    }),
    logTimelineEvent(
      invoice.job.leadId,
      'PAYMENT_RECEIVED',
      `Payment received: $${amount.toLocaleString()}`,
      `Method: ${method} • Remaining: $${newRemaining.toLocaleString()}`,
      { invoiceId, amount, method },
      false
    ),
  ])

  return payment
}

export async function recalcJobFinancials(jobId: string) {
  const [invoices, expenses] = await Promise.all([
    prisma.invoice.findMany({ where: { jobId } }),
    prisma.expense.findMany({ where: { jobId } }),
  ])

  const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0)
  const totalInvoiced = invoices.reduce((s, i) => s + i.amount, 0)
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0)
  const job = await prisma.job.findUnique({ where: { id: jobId } })
  const revenue = job?.contractAmount ?? totalInvoiced
  const margin = revenue > 0 ? ((revenue - totalExpenses) / revenue) * 100 : 0

  await prisma.job.update({
    where: { id: jobId },
    data: {
      totalPaid,
      totalExpenses,
      remainingBalance: Math.max(0, totalInvoiced - totalPaid),
      profitMargin: Math.round(margin * 10) / 10,
    },
  })
}

export async function getJobWithDetails(jobId: string) {
  return prisma.job.findUnique({
    where: { id: jobId },
    include: {
      lead: { select: { id: true, name: true, email: true, phone: true, address: true } },
      stages: { orderBy: { sortOrder: 'asc' } },
      invoices: { include: { payments: { orderBy: { paidAt: 'desc' } } } },
      expenses: { orderBy: { date: 'desc' } },
      calendarEvents: { orderBy: { startAt: 'asc' } },
      documents: { orderBy: { uploadedAt: 'desc' } },
      quote: true,
    },
  })
}

export async function getJobsList(filters?: { status?: JobStatus }) {
  return prisma.job.findMany({
    where: filters?.status ? { status: filters.status } : undefined,
    include: {
      lead: { select: { id: true, name: true, phone: true } },
      stages: { select: { id: true, status: true } },
      invoices: { select: { id: true, status: true, remainingBalance: true } },
      _count: { select: { expenses: true } },
    },
    orderBy: [{ status: 'asc' }, { scheduledDate: 'asc' }],
  })
}
