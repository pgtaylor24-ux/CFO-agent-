import { scheduleRecurringJobs } from './queue'
import { startFollowUpWorker } from './followUpWorker'
import { startGmailSyncWorker } from './gmailSyncWorker'
import { startDailyDigestWorker } from './dailyDigestWorker'

async function main() {
  console.log('[Workers] Starting PLS OS background workers...')

  try {
    const followUpWorker = startFollowUpWorker()
    const gmailSyncWorker = startGmailSyncWorker()
    const digestWorker = startDailyDigestWorker()

    await scheduleRecurringJobs()

    console.log('[Workers] All workers running. Press Ctrl+C to stop.')

    const shutdown = async () => {
      console.log('[Workers] Shutting down gracefully...')
      await Promise.all([
        followUpWorker.close(),
        gmailSyncWorker.close(),
        digestWorker.close(),
      ])
      process.exit(0)
    }

    process.on('SIGTERM', shutdown)
    process.on('SIGINT', shutdown)
  } catch (err) {
    console.error('[Workers] Fatal startup error:', err)
    process.exit(1)
  }
}

main()
