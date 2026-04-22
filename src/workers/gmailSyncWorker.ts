import { Worker } from 'bullmq'
import { getRedis } from '@/lib/redis'
import { prisma } from '@/lib/prisma'
import { syncGmailForUser } from '@/services/gmailSyncService'
import { QUEUE_NAMES } from './queue'

export function startGmailSyncWorker(): Worker {
  const worker = new Worker(
    QUEUE_NAMES.GMAIL_SYNC,
    async (job) => {
      console.log(`[GmailSyncWorker] Running job: ${job.name}`)

      const run = await prisma.automationRun.create({
        data: { type: 'GMAIL_SYNC', status: 'RUNNING' },
      })

      try {
        // Get all users with Gmail tokens
        const users = await prisma.user.findMany({
          where: {
            googleAccessToken: { not: null },
            googleRefreshToken: { not: null },
            gmailHistoryId: { not: null },
          },
          select: { id: true, email: true },
        })

        let totalMessages = 0
        let totalReplies = 0

        for (const user of users) {
          try {
            const result = await syncGmailForUser(user.id)
            totalMessages += result.messagesProcessed
            totalReplies += result.repliesDetected
          } catch (err) {
            console.error(`[GmailSyncWorker] Error syncing user ${user.email}:`, err)
          }
        }

        await prisma.automationRun.update({
          where: { id: run.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            recordsProcessed: totalMessages,
            result: { totalMessages, totalReplies, users: users.length } as never,
          },
        })

        return { totalMessages, totalReplies }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        await prisma.automationRun.update({
          where: { id: run.id },
          data: { status: 'FAILED', completedAt: new Date(), error: message },
        })
        throw err
      }
    },
    { connection: getRedis(), concurrency: 1 }
  )

  worker.on('failed', (job, err) => {
    console.error(`[GmailSyncWorker] Job ${job?.id} failed:`, err.message)
  })

  return worker
}
