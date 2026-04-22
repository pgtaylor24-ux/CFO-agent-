'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/utils'
import { DollarSign, Plus, X } from 'lucide-react'

interface Invoice {
  id: string
  invoiceNumber: string
  status: string
  amount: number
  paidAmount: number
  remainingBalance: number
  dueDate: Date | null
  payments: { id: string; amount: number; method: string | null; paidAt: Date }[]
}

const PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'CHECK', label: 'Check' },
  { value: 'CARD', label: 'Card' },
  { value: 'TRANSFER', label: 'Bank Transfer' },
  { value: 'OTHER', label: 'Other' },
]

export function InvoicePanel({ jobId, invoices }: { jobId: string; invoices: Invoice[] }) {
  const router = useRouter()
  const [showNewInvoice, setShowNewInvoice] = useState(false)
  const [showPayment, setShowPayment] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [invoiceAmount, setInvoiceAmount] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('CASH')
  const [paymentRef, setPaymentRef] = useState('')

  async function createInvoice() {
    setLoading(true)
    await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create_invoice', jobId, amount: parseFloat(invoiceAmount), dueDate: dueDate || undefined }),
    })
    setLoading(false)
    setShowNewInvoice(false)
    setInvoiceAmount('')
    router.refresh()
  }

  async function recordPayment(invoiceId: string) {
    setLoading(true)
    await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'record_payment', invoiceId, amount: parseFloat(paymentAmount), method: paymentMethod, reference: paymentRef || undefined }),
    })
    setLoading(false)
    setShowPayment(null)
    setPaymentAmount('')
    router.refresh()
  }

  return (
    <Card className="mb-4">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-green-600" /> Invoices
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowNewInvoice(!showNewInvoice)}>
            <Plus className="w-3 h-3" /> Invoice
          </Button>
        </div>
      </CardHeader>

      {showNewInvoice && (
        <div className="px-5 pb-4 border-b border-gray-100">
          <div className="flex gap-3 items-end">
            <Input label="Amount ($)" type="number" value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} placeholder="5000" className="flex-1" />
            <Input label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="flex-1" />
            <Button onClick={createInvoice} loading={loading} size="sm">Create</Button>
            <Button variant="ghost" size="icon-sm" onClick={() => setShowNewInvoice(false)}><X className="w-4 h-4" /></Button>
          </div>
        </div>
      )}

      <CardContent className="p-0">
        {invoices.length === 0 ? (
          <div className="px-5 py-4 text-sm text-gray-400">No invoices yet</div>
        ) : (
          invoices.map((inv) => (
            <div key={inv.id} className="border-b border-gray-100 last:border-0">
              <div className="px-5 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-gray-900">{inv.invoiceNumber}</p>
                    {inv.dueDate && <p className="text-xs text-gray-400">Due {formatDate(inv.dueDate)}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{formatCurrency(inv.amount)}</p>
                    <Badge status={inv.status} />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <div className="text-xs text-gray-500">
                    Paid: {formatCurrency(inv.paidAmount)} · Owed: <span className="text-orange-600 font-medium">{formatCurrency(inv.remainingBalance)}</span>
                  </div>
                  {inv.remainingBalance > 0 && (
                    <Button variant="outline" size="sm" onClick={() => setShowPayment(showPayment === inv.id ? null : inv.id)}>
                      + Payment
                    </Button>
                  )}
                </div>

                {showPayment === inv.id && (
                  <div className="mt-3 pt-3 border-t border-gray-100 space-y-3">
                    <div className="flex gap-3">
                      <Input type="number" placeholder="Amount" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className="flex-1" />
                      <Select options={PAYMENT_METHODS} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="flex-1" />
                    </div>
                    <div className="flex gap-3">
                      <Input placeholder="Reference (optional)" value={paymentRef} onChange={(e) => setPaymentRef(e.target.value)} className="flex-1" />
                      <Button onClick={() => recordPayment(inv.id)} loading={loading} size="sm">Record</Button>
                    </div>
                  </div>
                )}
              </div>

              {inv.payments.length > 0 && (
                <div className="px-5 pb-3 space-y-1">
                  {inv.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs text-gray-500">
                      <span>💳 {p.method ?? 'Payment'} — {formatDate(p.paidAt)}</span>
                      <span className="font-medium text-green-600">+{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
