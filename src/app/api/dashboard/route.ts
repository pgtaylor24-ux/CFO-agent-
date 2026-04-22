import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfToday = new Date(now.setHours(0, 0, 0, 0))

  const [
    leadCounts,
    quoteTotals,
    jobCounts,
    invoiceSummary,
    recentTimeline,
    todaysJobs,
    followUpCount,
    recentLeads,
  ] = await Promise.all([
    // Lead status counts
    prisma.lead.groupBy({ by: ['status'], _count: true }),

    // Quote totals
    prisma.quote.aggregate({
      where: { status: { in: ['SENT', 'VIEWED', 'ACCEPTED'] } },
      _sum: { amount: true },
      _count: true,
    }),

    // Job status counts
    prisma.job.groupBy({ by: ['status'], _count: true }),

    // Invoice / payment summary for this month
    prisma.invoice.aggregate({
      where: { createdAt: { gte: startOfMonth } },
      _sum: { amount: true, paidAmount: true, remainingBalance: true },
    }),

    // Recent timeline events
    prisma.timelineEvent.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: { lead: { select: { id: true, name: true } } },
    }),

    // Today's scheduled jobs
    prisma.job.findMany({
      where: {
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        scheduledDate: { gte: startOfToday },
      },
      include: { lead: { select: { name: true, phone: true } } },
      orderBy: { scheduledDate: 'asc' },
      take: 5,
    }),

    // Active follow-up count
    prisma.followUpSequence.count({ where: { status: 'ACTIVE' } }),

    // Recent leads
    prisma.lead.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, status: true, serviceType: true,
        createdAt: true, urgency: true,
      },
    }),
  ])

  const leadsByStatus = Object.fromEntries(
    leadCounts.map((l) => [l.status, l._count])
  )

  return NextResponse.json({
    leads: {
      total: leadCounts.reduce((s, l) => s + l._count, 0),
      byStatus: leadsByStatus,
      hot: leadCounts.find((l) => l.status === 'NEW')?._count ?? 0,
    },
    quotes: {
      open: quoteTotals._count,
      totalValue: quoteTotals._sum.amount ?? 0,
    },
    jobs: {
      byStatus: Object.fromEntries(jobCounts.map((j) => [j.status, j._count])),
      active: (jobCounts.find((j) => j.status === 'IN_PROGRESS')?._count ?? 0),
    },
    financials: {
      invoicedThisMonth: invoiceSummary._sum.amount ?? 0,
      collectedThisMonth: invoiceSummary._sum.paidAmount ?? 0,
      outstanding: invoiceSummary._sum.remainingBalance ?? 0,
    },
    followUps: { active: followUpCount },
    recentActivity: recentTimeline,
    todaysJobs,
    recentLeads,
  })
}
