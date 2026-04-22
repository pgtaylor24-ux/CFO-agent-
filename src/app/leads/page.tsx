import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatRelative, formatCurrency } from '@/lib/utils'
import Link from 'next/link'
import { Plus, Phone, Mail, MapPin, ChevronRight } from 'lucide-react'

const PIPELINE_STAGES = [
  { status: 'NEW', label: 'New', color: 'bg-blue-500' },
  { status: 'CONTACTED', label: 'Contacted', color: 'bg-yellow-500' },
  { status: 'QUOTE_SENT', label: 'Quote Sent', color: 'bg-purple-500' },
  { status: 'FOLLOW_UP', label: 'Follow Up', color: 'bg-orange-500' },
  { status: 'WON', label: 'Won', color: 'bg-green-500' },
  { status: 'LOST', label: 'Lost', color: 'bg-red-400' },
]

async function getLeads(search?: string, status?: string) {
  return prisma.lead.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { address: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      quotes: {
        where: { status: { in: ['SENT', 'VIEWED', 'ACCEPTED'] } },
        take: 1,
        orderBy: { createdAt: 'desc' },
      },
      followUps: { where: { status: 'ACTIVE' }, take: 1 },
      _count: { select: { emailThreads: true } },
    },
    orderBy: [{ urgency: 'asc' }, { createdAt: 'desc' }],
  })
}

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: { search?: string; status?: string; view?: string }
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const leads = await getLeads(searchParams.search, searchParams.status)
  const view = searchParams.view ?? 'list'

  const leadsByStatus = PIPELINE_STAGES.reduce((acc, stage) => {
    acc[stage.status] = leads.filter((l) => l.status === stage.status)
    return acc
  }, {} as Record<string, typeof leads>)

  return (
    <Shell
      title="Leads"
      actions={
        <Link
          href="/leads/new"
          className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New Lead</span>
          <span className="sm:hidden">Add</span>
        </Link>
      }
    >
      {/* Filters */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <form className="flex-1 min-w-[200px]">
          <input
            name="search"
            defaultValue={searchParams.search}
            placeholder="Search leads…"
            className="w-full h-9 border border-gray-300 rounded-xl px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </form>
        <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
          <Link
            href="/leads?view=list"
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${view === 'list' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            List
          </Link>
          <Link
            href="/leads?view=pipeline"
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${view === 'pipeline' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            Pipeline
          </Link>
        </div>
      </div>

      {/* Status filter pills */}
      <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-none pb-1">
        <Link
          href={`/leads?view=${view}`}
          className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${!searchParams.status ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          All ({leads.length})
        </Link>
        {PIPELINE_STAGES.map((s) => (
          <Link
            key={s.status}
            href={`/leads?status=${s.status}&view=${view}`}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${searchParams.status === s.status ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {s.label} ({leadsByStatus[s.status]?.length ?? 0})
          </Link>
        ))}
      </div>

      {/* Pipeline view */}
      {view === 'pipeline' ? (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 md:mx-0 md:px-0">
          {PIPELINE_STAGES.filter((s) => !['LOST'].includes(s.status)).map((stage) => {
            const stageLeads = leadsByStatus[stage.status] ?? []
            return (
              <div key={stage.status} className="flex-shrink-0 w-[260px]">
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-2 h-2 rounded-full ${stage.color}`} />
                  <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    {stage.label}
                  </span>
                  <span className="ml-auto text-xs text-gray-400">{stageLeads.length}</span>
                </div>
                <div className="space-y-2">
                  {stageLeads.map((lead) => (
                    <Link key={lead.id} href={`/leads/${lead.id}`}>
                      <Card className="hover:shadow-md transition-shadow cursor-pointer">
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">{lead.name}</p>
                              {lead.quotes[0] && (
                                <p className="text-xs text-green-600 font-medium mt-0.5">
                                  {formatCurrency(lead.quotes[0].amount)}
                                </p>
                              )}
                            </div>
                            <Badge status={lead.serviceType} className="text-[10px] flex-shrink-0" />
                          </div>
                          {lead.address && (
                            <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              <span className="truncate">{lead.address}</span>
                            </p>
                          )}
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-xs text-gray-400">{formatRelative(lead.createdAt)}</span>
                            {lead.followUps.length > 0 && (
                              <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full">
                                Follow-up active
                              </span>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                  {stageLeads.length === 0 && (
                    <div className="text-center py-6 text-xs text-gray-300 border-2 border-dashed border-gray-200 rounded-xl">
                      No leads
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* List view */
        <Card>
          {leads.length === 0 ? (
            <CardContent className="py-12 text-center">
              <p className="text-gray-400 text-sm mb-4">No leads yet. Add your first one!</p>
              <Link
                href="/leads/new"
                className="inline-flex items-center gap-2 bg-brand-600 text-white text-sm font-medium px-4 py-2 rounded-xl"
              >
                <Plus className="w-4 h-4" /> Add Lead
              </Link>
            </CardContent>
          ) : (
            <div className="divide-y divide-gray-100">
              {leads.map((lead) => (
                <Link key={lead.id} href={`/leads/${lead.id}`} className="block hover:bg-gray-50 transition-colors">
                  <div className="px-4 py-3 flex items-center gap-3">
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-bold flex-shrink-0">
                      {lead.name.charAt(0).toUpperCase()}
                    </div>

                    {/* Main info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">{lead.name}</p>
                        {lead.urgency <= 2 && (
                          <span className="text-xs bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-medium">Hot</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-0.5">
                        {lead.phone && (
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" />{lead.phone}
                          </span>
                        )}
                        {lead.address && (
                          <span className="text-xs text-gray-400 flex items-center gap-1 hidden sm:flex">
                            <MapPin className="w-3 h-3" />
                            <span className="truncate max-w-[180px]">{lead.address}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right side */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className="hidden sm:flex flex-col items-end gap-1">
                        <Badge status={lead.status} />
                        {lead.quotes[0] && (
                          <span className="text-xs text-green-600 font-medium">
                            {formatCurrency(lead.quotes[0].amount)}
                          </span>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-300" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      )}
    </Shell>
  )
}
