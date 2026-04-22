import { Worker } from 'bullmq'
import { getRedis } from '@/lib/redis'
import { prisma } from '@/lib/prisma'
import { checkAndTriggerFollowUps } from '@/services/followUpService'
import { QUEUE_NAMES } from './queue'

export function startFollowUpWorker(): Worker {
  const worker = new Worker(
    QUEUE_NAMES.FOLLOW_UP,
    async (job) => {
      console.log(`[FollowUpWorker] Running job: ${job.name}`)

      const run = await prisma.automationRun.create({
        data: { type: 'FOLLOW_UP_CHECK', status: 'RUNNING' },
      })

      try {
        const result = await checkAndTriggerFollowUps()

        await prisma.automationRun.update({
          where: { id: run.id },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            recordsProcessed: result.processed,
            result: result as never,
          },
        })

        console.log(`[FollowUpWorker] Done — processed: ${result.processed}, sent: ${result.sent}, stopped: ${result.stopped}`)
        return result
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        await prisma.automationRun.update({
          where: { id: run.id },
          data: { status: 'FAILED', completedAt: new Date(), error: message },
        })
        throw err
      }
    },
    {
      connection: getRedis(),
      concurrency: 1,
    }
  )

  worker.on('completed', (job, result) => {
    console.log(`[FollowUpWorker] Job ${job.id} completed`)
  })

  worker.on('failed', (job, err) => {
    console.error(`[FollowUpWorker] Job ${job?.id} failed:`, err.message)
  })

  return worker
}
