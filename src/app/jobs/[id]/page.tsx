import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { ChevronLeft, Phone, Calendar, DollarSign, Users, Receipt } from 'lucide-react'
import { JobStatusActions } from './job-status-actions'
import { InvoicePanel } from './invoice-panel'
import { ExpensePanel } from './expense-panel'

async function getJob(id: string) {
  return prisma.job.findUnique({
    where: { id },
    include: {
      lead: { select: { id: true, name: true, email: true, phone: true, address: true } },
      stages: { orderBy: { sortOrder: 'asc' } },
      invoices: { include: { payments: { orderBy: { paidAt: 'desc' } } }, orderBy: { createdAt: 'desc' } },
      expenses: { orderBy: { date: 'desc' } },
      calendarEvents: { orderBy: { startAt: 'asc' } },
      quote: { select: { quoteNumber: true, amount: true } },
    },
  })
}

export default async function JobDetailPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const job = await getJob(params.id)
  if (!job) notFound()

  const profitableMargin = job.profitMargin ?? 0
  const marginColor = profitableMargin >= 30 ? 'text-green-600' : profitableMargin >= 15 ? 'text-yellow-600' : 'text-red-600'

  return (
    <Shell>
      <div className="max-w-3xl mx-auto">
        <Link href="/jobs" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
          <ChevronLeft className="w-4 h-4" /> Jobs
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{job.title}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{job.jobNumber} · {job.lead.name}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge status={job.status} />
              {job.quote && <span className="text-xs text-gray-400">from {job.quote.quoteNumber}</span>}
            </div>
          </div>
          <JobStatusActions jobId={job.id} status={job.status} />
        </div>

        {/* Financials row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <Card>
            <CardContent className="p-3">
              <p className="text-xs text-gray-400">Contract</p>
              <p className="text-base font-bold text-gray-900">{formatCurrency(job.contractAmount)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-xs text-gray-400">Collected</p>
              <p className="text-base font-bold text-green-700">{formatCurrency(job.totalPaid)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-xs text-gray-400">Outstanding</p>
              <p className="text-base font-bold text-orange-600">{formatCurrency(job.remainingBalance)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <p className="text-xs text-gray-400">Margin</p>
              <p className={`text-base font-bold ${marginColor}`}>
                {profitableMargin > 0 ? `${profitableMargin.toFixed(1)}%` : '—'}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Details */}
        <Card className="mb-4">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {job.lead.phone && (
                <div className="flex items-center gap-2 text-gray-700">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <a href={`tel:${job.lead.phone}`} className="hover:text-brand-600">{job.lead.phone}</a>
                </div>
              )}
              {job.scheduledDate && (
                <div className="flex items-center gap-2 text-gray-700">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  {formatDate(job.scheduledDate)}
                </div>
              )}
              {job.estimatedHours && (
                <div className="flex items-center gap-2 text-gray-700">
                  <Users className="w-4 h-4 text-gray-400" />
                  {job.estimatedHours}h estimated
                  {job.crewSize && ` · ${job.crewSize} crew`}
                </div>
              )}
              {job.lead.address && (
                <div className="col-span-2 text-gray-500 text-xs">{job.lead.address}</div>
              )}
            </div>
            {job.description && (
              <p className="text-sm text-gray-600 mt-3 pt-3 border-t border-gray-100 whitespace-pre-line">
                {job.description}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Stages */}
        {job.stages.length > 0 && (
          <Card className="mb-4">
            <CardHeader>
              <CardTitle>Job Stages</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {job.stages.map((stage, i) => (
                <div key={stage.id} className="flex items-center gap-3 px-5 py-3 border-b border-gray-100 last:border-0">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${stage.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : stage.status === 'IN_PROGRESS' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-500'}`}>
                    {stage.status === 'COMPLETED' ? '✓' : i + 1}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{stage.name}</p>
                    {stage.completedAt && (
                      <p className="text-xs text-gray-400">Completed {formatDate(stage.completedAt)}</p>
                    )}
                  </div>
                  <Badge status={stage.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Invoices */}
        <InvoicePanel jobId={job.id} invoices={job.invoices} />

        {/* Expenses */}
        <ExpensePanel jobId={job.id} expenses={job.expenses} totalExpenses={job.totalExpenses} />
      </div>
    </Shell>
  )
}
