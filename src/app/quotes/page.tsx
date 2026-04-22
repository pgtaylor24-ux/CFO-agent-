import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { Plus, ChevronRight } from 'lucide-react'
import { QuoteActions } from './quote-actions'

async function getQuotes(status?: string) {
  return prisma.quote.findMany({
    where: status ? { status: status as never } : undefined,
    include: {
      lead: { select: { id: true, name: true, email: true, phone: true } },
      followUps: { where: { status: 'ACTIVE' }, take: 1 },
      _count: { select: { events: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
}

const QUOTE_STATUSES = [
  { value: '', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent' },
  { value: 'VIEWED', label: 'Viewed' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'DECLINED', label: 'Declined' },
  { value: 'EXPIRED', label: 'Expired' },
]

export default async function QuotesPage({
  searchParams,
}: {
  searchParams: { status?: string; leadId?: string }
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const quotes = await getQuotes(searchParams.status)
  const totalValue = quotes.reduce((s, q) => s + q.amount, 0)
  const acceptedValue = quotes.filter((q) => q.status === 'ACCEPTED').reduce((s, q) => s + q.amount, 0)

  return (
    <Shell
      title="Quotes"
      actions={
        <Link
          href="/leads"
          className="inline-flex items-center gap-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">New Quote</span>
        </Link>
      }
    >
      {/* Summary bar */}
      <div className="grid grid-cols-3 gap-3 mb-5">
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-gray-900">{quotes.length}</p>
            <p className="text-xs text-gray-400">Total Quotes</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-purple-700">{formatCurrency(totalValue)}</p>
            <p className="text-xs text-gray-400">Pipeline Value</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-lg font-bold text-green-700">{formatCurrency(acceptedValue)}</p>
            <p className="text-xs text-gray-400">Accepted</p>
          </CardContent>
        </Card>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-none pb-1">
        {QUOTE_STATUSES.map((s) => (
          <Link
            key={s.value}
            href={s.value ? `/quotes?status=${s.value}` : '/quotes'}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${(searchParams.status ?? '') === s.value ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {s.label}
          </Link>
        ))}
      </div>

      <Card>
        {quotes.length === 0 ? (
          <CardContent className="py-12 text-center text-sm text-gray-400">
            No quotes yet. Create a quote from a lead.
          </CardContent>
        ) : (
          <div className="divide-y divide-gray-100">
            {quotes.map((quote) => (
              <div key={quote.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Link href={`/leads/${quote.lead.id}`} className="text-sm font-semibold text-gray-900 hover:text-brand-600">
                        {quote.lead.name}
                      </Link>
                      <Badge status={quote.status} />
                      {quote.followUps.length > 0 && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full">Following up</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {quote.quoteNumber}
                      {quote.description && ` · ${quote.description.slice(0, 60)}`}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {quote.sentAt ? `Sent ${formatDate(quote.sentAt)}` : `Created ${formatDate(quote.createdAt)}`}
                      {quote.lead.phone && ` · ${quote.lead.phone}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(quote.amount)}</p>
                    </div>
                    <QuoteActions quoteId={quote.id} status={quote.status} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </Shell>
  )
}
