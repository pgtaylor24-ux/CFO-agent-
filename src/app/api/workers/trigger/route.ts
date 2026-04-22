import { NextRequest, NextResponse } from 'next/server'
import { getQueue, QUEUE_NAMES } from '@/workers/queue'

export async function POST(request: NextRequest) {
  const secret = request.headers.get('x-cron-secret')
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const { job = 'all' } = body

  const queued: string[] = []

  if (job === 'all' || job === 'follow_up') {
    const q = getQueue(QUEUE_NAMES.FOLLOW_UP)
    await q.add('manual-trigger', {})
    queued.push('follow_up')
  }

  if (job === 'all' || job === 'gmail_sync') {
    const q = getQueue(QUEUE_NAMES.GMAIL_SYNC)
    await q.add('manual-trigger', {})
    queued.push('gmail_sync')
  }

  if (job === 'all' || job === 'daily_digest') {
    const q = getQueue(QUEUE_NAMES.DAILY_DIGEST)
    await q.add('manual-trigger', {})
    queued.push('daily_digest')
  }

  return NextResponse.json({ queued })
}
