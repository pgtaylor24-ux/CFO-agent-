import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDate, formatRelative, getStatusLabel } from '@/lib/utils'
import Link from 'next/link'
import {
  ChevronLeft,
  Phone,
  Mail,
  MapPin,
  FileText,
  Briefcase,
  MessageSquare,
  Plus,
  ExternalLink,
} from 'lucide-react'
import { LeadActions } from './lead-actions'

async function getLead(id: string) {
  return prisma.lead.findUnique({
    where: { id },
    include: {
      quotes: {
        orderBy: { createdAt: 'desc' },
        include: { events: { orderBy: { createdAt: 'desc' }, take: 3 } },
      },
      jobs: {
        orderBy: { createdAt: 'desc' },
        include: {
          stages: { orderBy: { sortOrder: 'asc' } },
          invoices: { include: { payments: true } },
        },
      },
      emailThreads: {
        orderBy: { lastMessageAt: 'desc' },
        include: { messages: { orderBy: { receivedAt: 'desc' }, take: 3 } },
      },
      followUps: {
        orderBy: { createdAt: 'desc' },
        include: { logs: { orderBy: { createdAt: 'desc' }, take: 3 } },
      },
      timeline: { orderBy: { createdAt: 'desc' }, take: 50 },
      contacts: true,
    },
  })
}

const timelineIcons: Record<string, { icon: string; color: string }> = {
  LEAD_CREATED: { icon: '👤', color: 'bg-blue-100' },
  STATUS_CHANGED: { icon: '🔄', color: 'bg-gray-100' },
  QUOTE_CREATED: { icon: '📋', color: 'bg-purple-100' },
  QUOTE_SENT: { icon: '📤', color: 'bg-purple-100' },
  QUOTE_ACCEPTED: { icon: '✅', color: 'bg-green-100' },
  QUOTE_DECLINED: { icon: '❌', color: 'bg-red-100' },
  EMAIL_RECEIVED: { icon: '📧', color: 'bg-blue-100' },
  EMAIL_SENT: { icon: '📤', color: 'bg-blue-100' },
  FOLLOW_UP_DRAFTED: { icon: '🤖', color: 'bg-orange-100' },
  FOLLOW_UP_STOPPED: { icon: '⏹️', color: 'bg-gray-100' },
  JOB_SCHEDULED: { icon: '📅', color: 'bg-yellow-100' },
  JOB_STATUS_CHANGED: { icon: '🔧', color: 'bg-yellow-100' },
  PAYMENT_RECEIVED: { icon: '💰', color: 'bg-green-100' },
  NOTE: { icon: '📝', color: 'bg-gray-100' },
}

export default async function LeadDetailPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const lead = await getLead(params.id)
  if (!lead) notFound()

  const activeFollowUp = lead.followUps.find((f) => f.status === 'ACTIVE')
  const latestQuote = lead.quotes[0]
  const totalJobValue = lead.jobs.reduce((s, j) => s + j.contractAmount, 0)
  const totalPaid = lead.jobs.reduce((s, j) => s + j.totalPaid, 0)

  return (
    <Shell>
      <div className="max-w-3xl mx-auto">
        {/* Back */}
        <Link href="/leads" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ChevronLeft className="w-4 h-4" /> Leads
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-brand-100 text-brand-700 flex items-center justify-center text-xl font-bold flex-shrink-0">
              {lead.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{lead.name}</h1>
              <div className="flex items-center gap-2 mt-1">
                <Badge status={lead.status} />
                <Badge status={lead.serviceType} />
                {lead.urgency <= 2 && (
                  <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">Hot Lead</span>
                )}
              </div>
            </div>
          </div>
          <LeadActions lead={{ id: lead.id, status: lead.status, email: lead.email }} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">
          {/* Contact card */}
          <Card className="md:col-span-2">
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {lead.phone && (
                  <a href={`tel:${lead.phone}`} className="flex items-center gap-2 text-sm text-gray-700 hover:text-brand-600 group">
                    <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center group-hover:bg-green-100">
                      <Phone className="w-4 h-4 text-green-600" />
                    </div>
                    {lead.phone}
                  </a>
                )}
                {lead.email && (
                  <a href={`mailto:${lead.email}`} className="flex items-center gap-2 text-sm text-gray-700 hover:text-brand-600 group">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center group-hover:bg-blue-100">
                      <Mail className="w-4 h-4 text-blue-600" />
                    </div>
                    <span className="truncate">{lead.email}</span>
                  </a>
                )}
                {lead.address && (
                  <div className="flex items-start gap-2 text-sm text-gray-700 sm:col-span-2">
                    <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-4 h-4 text-orange-600" />
                    </div>
                    <span>{[lead.address, lead.city, lead.state, lead.zip].filter(Boolean).join(', ')}</span>
                  </div>
                )}
              </div>
              {lead.notes && (
                <div className="mt-3 pt-3 border-t border-gray-100">
                  <p className="text-xs text-gray-400 mb-1">Notes</p>
                  <p className="text-sm text-gray-700 whitespace-pre-line">{lead.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick stats */}
          <div className="space-y-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-400">Quote Value</p>
                <p className="text-xl font-bold text-gray-900">
                  {latestQuote ? formatCurrency(latestQuote.amount) : '—'}
                </p>
                {latestQuote && <Badge status={latestQuote.status} className="mt-1" />}
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-gray-400">Job Revenue</p>
                <p className="text-xl font-bold text-gray-900">{formatCurrency(totalJobValue)}</p>
                <p className="text-xs text-green-600">{formatCurrency(totalPaid)} paid</p>
              </CardContent>
            </Card>
            {activeFollowUp && (
              <Card className="border-orange-200 bg-orange-50">
                <CardContent className="p-4">
                  <p className="text-xs text-orange-600 font-medium">Follow-up Active</p>
                  <p className="text-sm text-orange-800">Attempt {activeFollowUp.attemptNumber} of {activeFollowUp.maxAttempts}</p>
                  {activeFollowUp.nextRunAt && (
                    <p className="text-xs text-orange-500 mt-0.5">Next: {formatRelative(activeFollowUp.nextRunAt)}</p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {/* Quotes */}
        {lead.quotes.length > 0 && (
          <Card className="mb-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-600" /> Quotes
                </CardTitle>
                <Link href="/quotes" className="text-xs text-brand-600 flex items-center gap-1">
                  View all <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {lead.quotes.map((quote) => (
                <div key={quote.id} className="px-5 py-3 border-b border-gray-100 last:border-0">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{quote.quoteNumber}</p>
                      <p className="text-xs text-gray-500">{quote.description}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(quote.amount)}</p>
                      <Badge status={quote.status} />
                    </div>
                  </div>
                  {quote.sentAt && (
                    <p className="text-xs text-gray-400 mt-1">Sent {formatDate(quote.sentAt)}</p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Jobs */}
        {lead.jobs.length > 0 && (
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-yellow-600" /> Jobs
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {lead.jobs.map((job) => (
                <Link key={job.id} href={`/jobs/${job.id}`} className="block px-5 py-3 border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{job.title}</p>
                      <p className="text-xs text-gray-500">{job.jobNumber}</p>
                    </div>
                    <div className="text-right">
                      <Badge status={job.status} />
                      {job.contractAmount > 0 && (
                        <p className="text-xs text-gray-500 mt-1">{formatCurrency(job.contractAmount)}</p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Email Threads */}
        {lead.emailThreads.length > 0 && (
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-600" /> Email Threads
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {lead.emailThreads.map((thread) => (
                <div key={thread.id} className="px-5 py-3 border-b border-gray-100 last:border-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {thread.subject ?? '(no subject)'}
                      </p>
                      {thread.messages[0] && (
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                          {thread.messages[0].bodyText?.slice(0, 120)}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-xs text-gray-400">{formatRelative(thread.lastMessageAt)}</p>
                      <p className="text-xs text-gray-400">{thread.messageCount} msgs</p>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Timeline */}
        <Card>
          <CardHeader>
            <CardTitle>Activity Timeline</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {lead.timeline.length === 0 ? (
              <div className="px-5 py-6 text-center text-sm text-gray-400">No activity yet</div>
            ) : (
              <div className="relative">
                <div className="absolute left-9 top-0 bottom-0 w-px bg-gray-100" />
                <ul className="space-y-0">
                  {lead.timeline.map((event) => {
                    const config = timelineIcons[event.type] ?? { icon: '•', color: 'bg-gray-100' }
                    return (
                      <li key={event.id} className="flex gap-4 px-5 py-3 relative">
                        <div className={`w-8 h-8 rounded-full ${config.color} flex items-center justify-center text-sm flex-shrink-0 z-10 border-2 border-white`}>
                          {config.icon}
                        </div>
                        <div className="flex-1 min-w-0 pt-1">
                          <p className="text-sm text-gray-900 font-medium">{event.title}</p>
                          {event.description && (
                            <p className="text-xs text-gray-500 mt-0.5">{event.description}</p>
                          )}
                          <p className="text-xs text-gray-400 mt-0.5">{formatRelative(event.createdAt)}</p>
                        </div>
                        {event.isAuto && (
                          <span className="text-xs text-gray-300 self-start pt-1 flex-shrink-0">auto</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
