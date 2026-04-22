import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { DollarSign } from 'lucide-react'

async function getInvoices(status?: string) {
  return prisma.invoice.findMany({
    where: status ? { status: status as never } : undefined,
    include: {
      job: {
        include: { lead: { select: { id: true, name: true, phone: true } } },
      },
      payments: { orderBy: { paidAt: 'desc' }, take: 3 },
    },
    orderBy: { createdAt: 'desc' },
  })
}

const INVOICE_STATUSES = [
  { value: '', label: 'All' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PARTIAL', label: 'Partial' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
]

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: { status?: string }
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const invoices = await getInvoices(searchParams.status)

  const totalOutstanding = invoices
    .filter((i) => ['SENT', 'PARTIAL', 'OVERDUE'].includes(i.status))
    .reduce((s, i) => s + i.remainingBalance, 0)

  const totalCollected = invoices.reduce((s, i) => s + i.paidAmount, 0)
  const totalInvoiced = invoices.reduce((s, i) => s + i.amount, 0)

  return (
    <Shell title="Invoices">
      <div className="max-w-3xl mx-auto">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-3 mb-5">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-gray-900">{formatCurrency(totalInvoiced)}</p>
              <p className="text-xs text-gray-400">Total Invoiced</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-green-700">{formatCurrency(totalCollected)}</p>
              <p className="text-xs text-gray-400">Collected</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-lg font-bold text-orange-600">{formatCurrency(totalOutstanding)}</p>
              <p className="text-xs text-gray-400">Outstanding</p>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-none pb-1">
          {INVOICE_STATUSES.map((s) => (
            <Link
              key={s.value}
              href={s.value ? `/invoices?status=${s.value}` : '/invoices'}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${(searchParams.status ?? '') === s.value ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {s.label}
            </Link>
          ))}
        </div>

        <Card>
          {invoices.length === 0 ? (
            <CardContent className="py-10 text-center text-sm text-gray-400">
              No invoices. Create them from a job page.
            </CardContent>
          ) : (
            <div className="divide-y divide-gray-100">
              {invoices.map((inv) => (
                <Link key={inv.id} href={`/jobs/${inv.job.id}`} className="block hover:bg-gray-50 transition-colors px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-gray-900">{inv.invoiceNumber}</p>
                        <Badge status={inv.status} />
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{inv.job.title} · {inv.job.lead.name}</p>
                      {inv.dueDate && (
                        <p className={`text-xs mt-0.5 ${inv.status === 'OVERDUE' ? 'text-red-600 font-medium' : 'text-gray-400'}`}>
                          Due {formatDate(inv.dueDate)}
                        </p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-bold text-gray-900">{formatCurrency(inv.amount)}</p>
                      {inv.remainingBalance > 0 && (
                        <p className="text-xs text-orange-600">{formatCurrency(inv.remainingBalance)} owed</p>
                      )}
                      {inv.paidAmount > 0 && (
                        <p className="text-xs text-green-600">{formatCurrency(inv.paidAmount)} paid</p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </Shell>
  )
}
