'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Receipt, Plus, X } from 'lucide-react'

interface Expense {
  id: string
  category: string
  amount: number
  description: string | null
  vendorName: string | null
  date: Date
}

const CATEGORIES = [
  { value: 'FUEL', label: 'Fuel' },
  { value: 'EQUIPMENT', label: 'Equipment' },
  { value: 'LABOR', label: 'Labor' },
  { value: 'MATERIALS', label: 'Materials' },
  { value: 'DISPOSAL', label: 'Disposal' },
  { value: 'SUBCONTRACTOR', label: 'Subcontractor' },
  { value: 'OTHER', label: 'Other' },
]

export function ExpensePanel({ jobId, expenses, totalExpenses }: { jobId: string; expenses: Expense[]; totalExpenses: number }) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ category: 'FUEL', amount: '', description: '', vendorName: '', date: new Date().toISOString().split('T')[0] })

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function addExpense() {
    setLoading(true)
    await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, ...form, amount: parseFloat(form.amount) }),
    })
    setLoading(false)
    setShowForm(false)
    setForm({ category: 'FUEL', amount: '', description: '', vendorName: '', date: new Date().toISOString().split('T')[0] })
    router.refresh()
  }

  const byCategory = CATEGORIES.map((c) => ({
    ...c,
    total: expenses.filter((e) => e.category === c.value).reduce((s, e) => s + e.amount, 0),
  })).filter((c) => c.total > 0)

  return (
    <Card className="mb-4">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-red-500" /> Expenses
            <span className="text-sm font-normal text-gray-500">({formatCurrency(totalExpenses)} total)</span>
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => setShowForm(!showForm)}>
            <Plus className="w-3 h-3" /> Expense
          </Button>
        </div>
      </CardHeader>

      {showForm && (
        <div className="px-5 pb-4 border-b border-gray-100 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" options={CATEGORIES} value={form.category} onChange={(e) => set('category', e.target.value)} />
            <Input label="Amount ($)" type="number" value={form.amount} onChange={(e) => set('amount', e.target.value)} placeholder="250" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Vendor" value={form.vendorName} onChange={(e) => set('vendorName', e.target.value)} placeholder="ABC Fuel Co" />
            <Input label="Date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </div>
          <Input label="Description" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Optional notes" />
          <div className="flex gap-2">
            <Button onClick={addExpense} loading={loading} size="sm">Add Expense</Button>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </div>
      )}

      <CardContent className="p-0">
        {expenses.length === 0 ? (
          <div className="px-5 py-4 text-sm text-gray-400">No expenses logged</div>
        ) : (
          <>
            {byCategory.length > 1 && (
              <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                <div className="flex flex-wrap gap-2">
                  {byCategory.map((c) => (
                    <span key={c.value} className="text-xs bg-white border border-gray-200 rounded-lg px-2 py-1">
                      {c.label}: <span className="font-medium">{formatCurrency(c.total)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {expenses.map((exp) => (
              <div key={exp.id} className="px-5 py-2.5 border-b border-gray-50 last:border-0 flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-800">
                    <span className="font-medium">{exp.category}</span>
                    {exp.vendorName && <span className="text-gray-500"> · {exp.vendorName}</span>}
                  </p>
                  {exp.description && <p className="text-xs text-gray-400">{exp.description}</p>}
                  <p className="text-xs text-gray-400">{formatDate(exp.date)}</p>
                </div>
                <p className="text-sm font-semibold text-red-600">{formatCurrency(exp.amount)}</p>
              </div>
            ))}
          </>
        )}
      </CardContent>
    </Card>
  )
}
