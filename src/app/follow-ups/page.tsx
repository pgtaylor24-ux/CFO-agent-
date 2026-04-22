import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatRelative, formatCurrency } from '@/lib/utils'
import Link from 'next/link'
import { Mail, StopCircle } from 'lucide-react'
import { StopFollowUpButton } from './stop-follow-up-button'

async function getFollowUpData() {
  const [active, recent] = await Promise.all([
    prisma.followUpSequence.findMany({
      where: { status: 'ACTIVE' },
      include: {
        lead: { select: { id: true, name: true, email: true, status: true, serviceType: true } },
        quote: { select: { quoteNumber: true, amount: true, sentAt: true } },
        logs: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { nextRunAt: 'asc' },
    }),
    prisma.followUpLog.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
      include: {
        sequence: {
          include: { lead: { select: { id: true, name: true } } },
        },
      },
    }),
  ])
  return { active, recent }
}

export default async function FollowUpsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { active, recent } = await getFollowUpData()

  return (
    <Shell title="Follow-Up Queue">
      <div className="max-w-3xl mx-auto space-y-5">

        {/* Active sequences */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-orange-500" />
              Active Sequences
              <span className="ml-auto text-sm font-normal text-gray-400">{active.length} running</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {active.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-gray-400">
                No active follow-up sequences. They start automatically when a quote is sent.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {active.map((seq) => {
                  const lastLog = seq.logs[0]
                  return (
                    <div key={seq.id} className="px-5 py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Link href={`/leads/${seq.lead.id}`} className="text-sm font-semibold text-gray-900 hover:text-brand-600">
                              {seq.lead.name}
                            </Link>
                            <Badge status={seq.lead.status} />
                          </div>
                          {seq.lead.email && (
                            <p className="text-xs text-gray-400 mt-0.5">{seq.lead.email}</p>
                          )}
                          {seq.quote && (
                            <p className="text-xs text-gray-500 mt-0.5">
                              {seq.quote.quoteNumber} · {formatCurrency(seq.quote.amount)}
                              {seq.quote.sentAt && ` · sent ${formatRelative(seq.quote.sentAt)}`}
                            </p>
                          )}
                        </div>
                        <StopFollowUpButton sequenceId={seq.id} />
                      </div>

                      <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
                        <span>Attempt <strong>{seq.attemptNumber}</strong> of {seq.maxAttempts}</span>
                        {seq.nextRunAt && (
                          <span>Next: <strong className="text-orange-600">{formatRelative(seq.nextRunAt)}</strong></span>
                        )}
                        <span>{seq.intervalHours}h interval</span>
                      </div>

                      {lastLog && (
                        <div className="mt-3 bg-gray-50 rounded-xl p-3">
                          <p className="text-xs font-medium text-gray-500 mb-1">
                            Last drafted ({formatRelative(lastLog.createdAt)}):
                          </p>
                          <p className="text-xs text-gray-700 line-clamp-3 whitespace-pre-line">
                            {lastLog.generatedContent?.slice(0, 300)}
                          </p>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent log */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Follow-Up Activity</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {recent.length === 0 ? (
              <div className="px-5 py-6 text-sm text-gray-400 text-center">No activity yet</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {recent.map((log) => (
                  <div key={log.id} className="px-5 py-3 flex items-start gap-3">
                    <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${log.status === 'SENT' ? 'bg-green-500' : log.status === 'DRAFTED' ? 'bg-orange-400' : log.status === 'FAILED' ? 'bg-red-400' : 'bg-gray-300'}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">
                        <Link href={`/leads/${log.sequence.lead.id}`} className="font-medium hover:text-brand-600">
                          {log.sequence.lead.name}
                        </Link>
                        {' '}— Attempt #{log.attemptNumber} — <span className="text-gray-500">{log.status}</span>
                      </p>
                      {log.sentContent?.slice(0, 120) && (
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{log.sentContent}</p>
                      )}
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0">{formatRelative(log.createdAt)}</span>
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
