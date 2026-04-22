import { Worker } from 'bullmq'
import { getRedis } from '@/lib/redis'
import { prisma } from '@/lib/prisma'
import { generateDailyDigest } from '@/lib/claude'
import { QUEUE_NAMES } from './queue'

export function startDailyDigestWorker(): Worker {
  const worker = new Worker(
    QUEUE_NAMES.DAILY_DIGEST,
    async (job) => {
      console.log(`[DigestWorker] Running daily digest`)

      const now = new Date()
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)

      // Gather data for digest
      const [hotLeads, staleQuotes, overdueInvoices, todaysJobs] = await Promise.all([
        prisma.lead.findMany({
          where: { status: { in: ['NEW', 'CONTACTED', 'FOLLOW_UP'] }, urgency: { lte: 2 } },
          select: { name: true, status: true, updatedAt: true },
          take: 10,
          orderBy: { urgency: 'asc' },
        }),
        prisma.quote.findMany({
          where: {
            status: { in: ['SENT', 'VIEWED'] },
            sentAt: { lte: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000) },
          },
          include: { lead: { select: { name: true } } },
          take: 10,
        }),
        prisma.invoice.findMany({
          where: {
            status: { in: ['SENT', 'PARTIAL', 'OVERDUE'] },
            dueDate: { lte: now },
          },
          include: { job: { select: { title: true } } },
          take: 10,
        }),
        prisma.job.findMany({
          where: {
            status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
            scheduledDate: {
              gte: new Date(now.setHours(0, 0, 0, 0)),
              lte: new Date(now.setHours(23, 59, 59, 999)),
            },
          },
          select: { title: true, scheduledDate: true, status: true },
        }),
      ])

      const digest = await generateDailyDigest({
        hotLeads: hotLeads.map((l) => ({
          name: l.name,
          status: l.status,
          lastContact: l.updatedAt.toLocaleDateString(),
        })),
        staleQuotes: staleQuotes.map((q) => ({
          leadName: q.lead.name,
          amount: q.amount,
          daysSince: Math.floor((now.getTime() - (q.sentAt?.getTime() ?? 0)) / 86400000),
        })),
        overdueInvoices: overdueInvoices.map((i) => ({
          jobTitle: i.job.title,
          amount: i.remainingBalance,
          daysOverdue: Math.floor((now.getTime() - (i.dueDate?.getTime() ?? 0)) / 86400000),
        })),
        todaysJobs: todaysJobs.map((j) => ({
          title: j.title,
          scheduledDate: j.scheduledDate?.toLocaleDateString() ?? 'TBD',
          status: j.status,
        })),
      })

      // Store digest as memory note
      await prisma.memoryNote.create({
        data: {
          type: 'DAILY_DIGEST',
          content: digest,
          tags: ['digest', 'daily', now.toISOString().split('T')[0]],
        },
      })

      console.log('[DigestWorker] Daily digest generated and stored')
      return { digest: digest.slice(0, 100) + '...' }
    },
    { connection: getRedis(), concurrency: 1 }
  )

  worker.on('failed', (job, err) => {
    console.error(`[DigestWorker] Job ${job?.id} failed:`, err.message)
  })

  return worker
}
