import { Queue, Worker, QueueEvents } from 'bullmq'
import { getRedis } from '@/lib/redis'

export const QUEUE_NAMES = {
  FOLLOW_UP: 'follow-up',
  GMAIL_SYNC: 'gmail-sync',
  DAILY_DIGEST: 'daily-digest',
} as const

type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES]

const queues = new Map<QueueName, Queue>()

export function getQueue(name: QueueName): Queue {
  if (!queues.has(name)) {
    queues.set(
      name,
      new Queue(name, {
        connection: getRedis(),
        defaultJobOptions: {
          removeOnComplete: 100,
          removeOnFail: 50,
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
        },
      })
    )
  }
  return queues.get(name)!
}

export async function scheduleRecurringJobs() {
  const followUpQueue = getQueue(QUEUE_NAMES.FOLLOW_UP)
  const gmailQueue = getQueue(QUEUE_NAMES.GMAIL_SYNC)
  const digestQueue = getQueue(QUEUE_NAMES.DAILY_DIGEST)

  // Every 5 minutes: check follow-ups
  await followUpQueue.upsertJobScheduler('follow-up-check', {
    every: 5 * 60 * 1000,
  })

  // Every 5 minutes: sync Gmail
  await gmailQueue.upsertJobScheduler('gmail-sync-all', {
    every: 5 * 60 * 1000,
  })

  // Every day at 7am: daily digest
  await digestQueue.upsertJobScheduler('daily-digest', {
    pattern: '0 7 * * *',
  })

  console.log('[Workers] Recurring jobs scheduled')
}
