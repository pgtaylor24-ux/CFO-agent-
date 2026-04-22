import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatRelative } from '@/lib/utils'
import Link from 'next/link'
import {
  Users,
  FileText,
  Briefcase,
  DollarSign,
  Mail,
  TrendingUp,
  AlertCircle,
  Calendar,
  Plus,
  ArrowRight,
} from 'lucide-react'

async function getDashboardData() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/dashboard`, {
    cache: 'no-store',
    headers: { Cookie: '' },
  })
  if (!res.ok) return null
  return res.json()
}

import { prisma } from '@/lib/prisma'

async function getServerData() {
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  const [
    leadCounts,
    quoteTotals,
    jobCounts,
    invoiceSummary,
    recentActivity,
    todaysJobs,
    followUpCount,
    recentLeads,
  ] = await Promise.all([
    prisma.lead.groupBy({ by: ['status'], _count: true }),
    prisma.quote.aggregate({
      where: { status: { in: ['SENT', 'VIEWED', 'ACCEPTED'] } },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.job.groupBy({ by: ['status'], _count: true }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: startOfMonth } },
      _sum: { amount: true, paidAmount: true, remainingBalance: true },
    }),
    prisma.timelineEvent.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: { lead: { select: { id: true, name: true } } },
    }),
    prisma.job.findMany({
      where: {
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        scheduledDate: { gte: startOfToday },
      },
      include: { lead: { select: { name: true, phone: true } } },
      orderBy: { scheduledDate: 'asc' },
      take: 5,
    }),
    prisma.followUpSequence.count({ where: { status: 'ACTIVE' } }),
    prisma.lead.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        status: true,
        serviceType: true,
        createdAt: true,
        urgency: true,
        phone: true,
      },
    }),
  ])

  return {
    leads: {
      total: leadCounts.reduce((s, l) => s + l._count, 0),
      new: leadCounts.find((l) => l.status === 'NEW')?._count ?? 0,
    },
    quotes: {
      open: quoteTotals._count,
      value: quoteTotals._sum.amount ?? 0,
    },
    jobs: {
      active: jobCounts.find((j) => j.status === 'IN_PROGRESS')?._count ?? 0,
      scheduled: jobCounts.find((j) => j.status === 'SCHEDULED')?._count ?? 0,
    },
    financials: {
      invoiced: invoiceSummary._sum.amount ?? 0,
      collected: invoiceSummary._sum.paidAmount ?? 0,
      outstanding: invoiceSummary._sum.remainingBalance ?? 0,
    },
    followUps: followUpCount,
    recentActivity,
    todaysJobs,
    recentLeads,
  }
}

const eventTypeIcon: Record<string, string> = {
  LEAD_CREATED: '👤',
  QUOTE_SENT: '📄',
  QUOTE_ACCEPTED: '✅',
  QUOTE_DECLINED: '❌',
  EMAIL_RECEIVED: '📧',
  EMAIL_SENT: '📤',
  FOLLOW_UP_DRAFTED: '🤖',
  FOLLOW_UP_STOPPED: '⏹️',
  JOB_SCHEDULED: '📅',
  JOB_STATUS_CHANGED: '🔧',
  PAYMENT_RECEIVED: '💰',
  STATUS_CHANGED: '🔄',
  NOTE: '📝',
}

export default async function DashboardPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const data = await getServerData()

  const statCards = [
    {
      label: 'Total Leads',
      value: data.leads.total,
      sub: `${data.leads.new} new`,
      icon: Users,
      color: 'bg-blue-50 text-blue-600',
      href: '/leads',
    },
    {
      label: 'Open Quotes',
      value: data.quotes.open,
      sub: formatCurrency(data.quotes.value) + ' value',
      icon: FileText,
      color: 'bg-purple-50 text-purple-600',
      href: '/quotes',
    },
    {
      label: 'Active Jobs',
      value: data.jobs.active,
      sub: `${data.jobs.scheduled} scheduled`,
      icon: Briefcase,
      color: 'bg-yellow-50 text-yellow-600',
      href: '/jobs',
    },
    {
      label: 'Outstanding',
      value: formatCurrency(data.financials.outstanding),
      sub: `${formatCurrency(data.financials.collected)} collected this month`,
      icon: DollarSign,
      color: 'bg-green-50 text-green-600',
      href: '/invoices',
    },
    {
      label: 'Follow-Ups',
      value: data.followUps,
      sub: 'sequences active',
      icon: Mail,
      color: 'bg-orange-50 text-orange-600',
      href: '/follow-ups',
    },
    {
      label: 'Revenue MTD',
      value: formatCurrency(data.financials.invoiced),
      sub: 'invoiced this month',
      icon: TrendingUp,
      color: 'bg-brand-50 text-brand-600',
      href: '/financials',
    },
  ]

  return (
    <Shell
      title="Dashboard"
      actions={
        <Link
          href="/leads/new"
          className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Lead
        </Link>
      }
    >
      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link key={card.label} href={card.href}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <div className={`p-2 rounded-xl ${card.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-xl font-bold text-gray-900 mt-1">{card.value}</div>
                  <div className="text-xs font-medium text-gray-500 mt-0.5">{card.label}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{card.sub}</div>
                </CardContent>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Today's Jobs */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-brand-600" />
                Today&apos;s Jobs
              </CardTitle>
              <Link href="/jobs" className="text-xs text-brand-600 font-medium flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.todaysJobs.length === 0 ? (
              <div className="px-5 py-6 text-center text-sm text-gray-400">No jobs scheduled today</div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {data.todaysJobs.map((job: any) => (
                  <li key={job.id} className="px-5 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{job.title}</p>
                        <p className="text-xs text-gray-500">{job.lead?.name} · {job.lead?.phone}</p>
                      </div>
                      <Badge status={job.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-brand-600" />
                Recent Activity
              </CardTitle>
              <Link href="/activity" className="text-xs text-brand-600 font-medium flex items-center gap-1">
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentActivity.length === 0 ? (
              <div className="px-5 py-6 text-center text-sm text-gray-400">No recent activity</div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {data.recentActivity.map((event: any) => (
                  <li key={event.id} className="px-5 py-3">
                    <div className="flex items-start gap-3">
                      <span className="text-base mt-0.5">
                        {eventTypeIcon[event.type] ?? '•'}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900">{event.title}</p>
                        {event.lead && (
                          <Link href={`/leads/${event.lead.id}`} className="text-xs text-brand-600 hover:underline">
                            {event.lead.name}
                          </Link>
                        )}
                      </div>
                      <span className="text-xs text-gray-400 whitespace-nowrap flex-shrink-0">
                        {formatRelative(event.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Recent Leads */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Users className="w-4 h-4 text-brand-600" />
                Recent Leads
              </CardTitle>
              <Link href="/leads" className="text-xs text-brand-600 font-medium flex items-center gap-1">
                Pipeline <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentLeads.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm text-gray-400 mb-3">No leads yet</p>
                <Link
                  href="/leads/new"
                  className="inline-flex items-center gap-2 bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-xl"
                >
                  <Plus className="w-4 h-4" /> Add first lead
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100">
                      <th className="text-left px-5 py-2 text-xs font-medium text-gray-500">Name</th>
                      <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 hidden sm:table-cell">Service</th>
                      <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Status</th>
                      <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 hidden md:table-cell">Added</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {data.recentLeads.map((lead: any) => (
                      <tr key={lead.id} className="hover:bg-gray-50">
                        <td className="px-5 py-3">
                          <Link href={`/leads/${lead.id}`} className="font-medium text-gray-900 hover:text-brand-600">
                            {lead.name}
                          </Link>
                          {lead.phone && <p className="text-xs text-gray-400">{lead.phone}</p>}
                        </td>
                        <td className="px-4 py-3 text-gray-500 hidden sm:table-cell">
                          <Badge status={lead.serviceType} />
                        </td>
                        <td className="px-4 py-3">
                          <Badge status={lead.status} />
                        </td>
                        <td className="px-4 py-3 text-gray-400 hidden md:table-cell">
                          {formatRelative(lead.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
