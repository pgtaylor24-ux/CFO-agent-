import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/utils'
import Link from 'next/link'
import { TrendingUp, TrendingDown } from 'lucide-react'

async function getFinancials() {
  const now = new Date()
  const startOfYear = new Date(now.getFullYear(), 0, 1)
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const last3Months = new Date(now.getFullYear(), now.getMonth() - 3, 1)

  const [
    allJobs,
    allInvoices,
    allExpenses,
    monthExpenses,
    monthInvoices,
  ] = await Promise.all([
    prisma.job.findMany({
      select: { id: true, title: true, jobNumber: true, contractAmount: true, totalPaid: true, totalExpenses: true, profitMargin: true, status: true },
      where: { status: { in: ['IN_PROGRESS', 'COMPLETED'] } },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: startOfYear } },
      _sum: { amount: true, paidAmount: true, remainingBalance: true },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: startOfYear } },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: startOfMonth } },
      _sum: { amount: true, paidAmount: true },
    }),
  ])

  const yearRevenue = allInvoices._sum.amount ?? 0
  const yearCollected = allInvoices._sum.paidAmount ?? 0
  const yearExpenses = allExpenses._sum.amount ?? 0
  const yearProfit = yearCollected - yearExpenses
  const monthRevenue = monthInvoices._sum.amount ?? 0
  const monthCollected = monthInvoices._sum.paidAmount ?? 0
  const monthExpenses2 = monthExpenses._sum.amount ?? 0

  return { allJobs, yearRevenue, yearCollected, yearExpenses, yearProfit, monthRevenue, monthCollected, monthExpenses: monthExpenses2 }
}

export default async function FinancialsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const data = await getFinancials()
  const yearMargin = data.yearCollected > 0 ? ((data.yearProfit / data.yearCollected) * 100).toFixed(1) : '0'

  return (
    <Shell title="Financials">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* YTD summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-400 mb-1">YTD Invoiced</p>
              <p className="text-xl font-bold text-gray-900">{formatCurrency(data.yearRevenue)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-400 mb-1">YTD Collected</p>
              <p className="text-xl font-bold text-green-700">{formatCurrency(data.yearCollected)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-400 mb-1">YTD Expenses</p>
              <p className="text-xl font-bold text-red-600">{formatCurrency(data.yearExpenses)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-gray-400 mb-1">Net Profit</p>
              <p className={`text-xl font-bold ${data.yearProfit >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                {formatCurrency(data.yearProfit)}
              </p>
              <p className="text-xs text-gray-400">{yearMargin}% margin</p>
            </CardContent>
          </Card>
        </div>

        {/* This month */}
        <Card>
          <CardHeader>
            <CardTitle>This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(data.monthRevenue)}</p>
                <p className="text-xs text-gray-400 mt-0.5">Invoiced</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700">{formatCurrency(data.monthCollected)}</p>
                <p className="text-xs text-gray-400 mt-0.5">Collected</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(data.monthExpenses)}</p>
                <p className="text-xs text-gray-400 mt-0.5">Expenses</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Job profitability */}
        <Card>
          <CardHeader>
            <CardTitle>Job Profitability</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {data.allJobs.length === 0 ? (
              <div className="px-5 py-6 text-sm text-gray-400 text-center">No jobs yet</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {data.allJobs.map((job) => {
                  const margin = job.profitMargin ?? 0
                  const isGood = margin >= 30
                  return (
                    <Link key={job.id} href={`/jobs/${job.id}`} className="flex items-center px-5 py-3 hover:bg-gray-50 gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{job.title}</p>
                        <p className="text-xs text-gray-400">{job.jobNumber}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">{formatCurrency(job.contractAmount)}</p>
                        <p className="text-xs text-gray-400">{formatCurrency(job.totalPaid)} paid</p>
                      </div>
                      <div className="text-right w-16 flex-shrink-0">
                        <div className={`flex items-center gap-1 justify-end ${isGood ? 'text-green-600' : 'text-orange-500'}`}>
                          {isGood ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          <span className="text-sm font-bold">{margin > 0 ? `${margin.toFixed(0)}%` : '—'}</span>
                        </div>
                        <p className="text-xs text-gray-400">margin</p>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
