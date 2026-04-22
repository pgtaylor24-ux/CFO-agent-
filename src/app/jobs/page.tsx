import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { ChevronRight, Plus, Calendar, DollarSign } from 'lucide-react'
import { NewJobModal } from './new-job-modal'

async function getJobs(status?: string) {
  return prisma.job.findMany({
    where: status ? { status: status as never } : undefined,
    include: {
      lead: { select: { id: true, name: true, phone: true } },
      stages: { orderBy: { sortOrder: 'asc' } },
      invoices: { select: { id: true, status: true, remainingBalance: true, amount: true } },
      _count: { select: { expenses: true } },
    },
    orderBy: [{ status: 'asc' }, { scheduledDate: 'asc' }],
  })
}

const JOB_STATUSES = [
  { value: '', label: 'All' },
  { value: 'SCHEDULED', label: 'Scheduled' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ON_HOLD', label: 'On Hold' },
]

export default async function JobsPage({
  searchParams,
}: {
  searchParams: { status?: string; leadId?: string }
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const jobs = await getJobs(searchParams.status)

  const activeJobs = jobs.filter((j) => j.status === 'IN_PROGRESS').length
  const scheduledJobs = jobs.filter((j) => j.status === 'SCHEDULED').length
  const totalRevenue = jobs.filter((j) => j.status === 'COMPLETED').reduce((s, j) => s + j.contractAmount, 0)

  // Optionally pre-load leads for the new job modal
  const leads = await prisma.lead.findMany({
    where: { status: { in: ['WON', 'QUOTE_SENT', 'CONTACTED', 'NEW'] } },
    select: { id: true, name: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  return (
    <Shell
      title="Jobs"
      actions={<NewJobModal leads={leads} />}
    >
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-yellow-600">{activeJobs}</p>
            <p className="text-xs text-gray-400">In Progress</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-blue-600">{scheduledJobs}</p>
            <p className="text-xs text-gray-400">Scheduled</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-green-600">{formatCurrency(totalRevenue)}</p>
            <p className="text-xs text-gray-400">Completed Rev.</p>
          </CardContent>
        </Card>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-none pb-1">
        {JOB_STATUSES.map((s) => (
          <Link
            key={s.value}
            href={s.value ? `/jobs?status=${s.value}` : '/jobs'}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${(searchParams.status ?? '') === s.value ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      <Card>
        {jobs.length === 0 ? (
          <CardContent className="py-12 text-center text-sm text-gray-400">
            No jobs yet.
          </CardContent>
        ) : (
          <div className="divide-y divide-gray-100">
            {jobs.map((job) => {
              const completedStages = job.stages.filter((s) => s.status === 'COMPLETED').length
              const outstanding = job.invoices.reduce((s, i) => s + i.remainingBalance, 0)
              return (
                <Link key={job.id} href={`/jobs/${job.id}`} className="block hover:bg-gray-50 transition-colors">
                  <div className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">{job.title}</p>
                        <Badge status={job.status} />
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {job.jobNumber} · {job.lead.name}
                        {job.lead.phone && ` · ${job.lead.phone}`}
                      </p>
                      {job.scheduledDate && (
                        <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(job.scheduledDate)}
                        </p>
                      )}
                      {job.stages.length > 0 && (
                        <div className="flex items-center gap-1 mt-1.5">
                          {job.stages.map((stage) => (
                            <div
                              key={stage.id}
                              className={`h-1.5 rounded-full flex-1 ${stage.status === 'COMPLETED' ? 'bg-green-500' : stage.status === 'IN_PROGRESS' ? 'bg-yellow-400' : 'bg-gray-200'}`}
                              title={stage.name}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(job.contractAmount)}</p>
                      {outstanding > 0 && (
                        <p className="text-xs text-orange-600">{formatCurrency(outstanding)} owed</p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </Card>
    </Shell>
  )
}
