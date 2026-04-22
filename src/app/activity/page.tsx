import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDateTime, formatRelative } from '@/lib/utils'

async function getActivityData() {
  const [auditLogs, automationRuns] = await Promise.all([
    prisma.auditLog.findMany({
      take: 50,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { name: true } } },
    }),
    prisma.automationRun.findMany({
      take: 20,
      orderBy: { startedAt: 'desc' },
    }),
  ])
  return { auditLogs, automationRuns }
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700',
  STATUS_CHANGE: 'bg-purple-100 text-purple-700',
  EMAIL_SENT: 'bg-orange-100 text-orange-700',
  EMAIL_RECEIVED: 'bg-orange-100 text-orange-700',
  FOLLOW_UP_TRIGGERED: 'bg-yellow-100 text-yellow-700',
  FOLLOW_UP_STOPPED: 'bg-gray-100 text-gray-700',
  PAYMENT_RECEIVED: 'bg-green-100 text-green-700',
  WORKER_RUN: 'bg-indigo-100 text-indigo-700',
}

export default async function ActivityPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { auditLogs, automationRuns } = await getActivityData()

  return (
    <Shell title="Activity Log">
      <div className="max-w-3xl mx-auto space-y-5">

        {/* Worker runs */}
        <Card>
          <CardHeader>
            <CardTitle>Background Workers</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {automationRuns.length === 0 ? (
              <div className="px-5 py-4 text-sm text-gray-400">No worker runs yet</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {automationRuns.map((run) => (
                  <div key={run.id} className="px-5 py-3 flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${run.status === 'COMPLETED' ? 'bg-green-500' : run.status === 'RUNNING' ? 'bg-yellow-400' : 'bg-red-400'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800">{run.type.replace(/_/g, ' ')}</p>
                      {run.recordsProcessed > 0 && (
                        <p className="text-xs text-gray-400">{run.recordsProcessed} records processed</p>
                      )}
                      {run.error && <p className="text-xs text-red-500 mt-0.5 truncate">{run.error}</p>}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${run.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : run.status === 'RUNNING' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-600'}`}>
                        {run.status}
                      </span>
                      <p className="text-xs text-gray-400 mt-0.5">{formatRelative(run.startedAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Audit log */}
        <Card>
          <CardHeader>
            <CardTitle>Audit Trail</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {auditLogs.length === 0 ? (
              <div className="px-5 py-4 text-sm text-gray-400">No audit entries</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {auditLogs.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex items-start gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-md font-medium flex-shrink-0 mt-0.5 ${ACTION_COLORS[log.action] ?? 'bg-gray-100 text-gray-700'}`}>
                      {log.action}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">
                        <span className="font-medium">{log.entityType}</span>
                        <span className="text-gray-400 text-xs ml-1">#{log.entityId.slice(-8)}</span>
                      </p>
                      {log.user && <p className="text-xs text-gray-400">by {log.user.name}</p>}
                    </div>
                    <p className="text-xs text-gray-400 flex-shrink-0">{formatDateTime(log.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
