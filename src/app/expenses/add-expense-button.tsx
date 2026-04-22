'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Plus, X } from 'lucide-react'

const CATEGORIES = [
  { value: 'FUEL', label: 'Fuel' },
  { value: 'EQUIPMENT', label: 'Equipment' },
  { value: 'LABOR', label: 'Labor' },
  { value: 'MATERIALS', label: 'Materials' },
  { value: 'DISPOSAL', label: 'Disposal' },
  { value: 'SUBCONTRACTOR', label: 'Subcontractor' },
  { value: 'OTHER', label: 'Other' },
]

export function AddExpenseButton() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    category: 'FUEL',
    amount: '',
    description: '',
    vendorName: '',
    date: new Date().toISOString().split('T')[0],
  })

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    await fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, amount: parseFloat(form.amount) }),
    })
    setLoading(false)
    setOpen(false)
    router.refresh()
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add Expense</Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl w-full max-w-md">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Add Expense</h2>
              <button onClick={() => setOpen(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={submit} className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Select label="Category" options={CATEGORIES} value={form.category} onChange={(e) => set('category', e.target.value)} />
                <Input label="Amount ($)" type="number" step="0.01" value={form.amount} onChange={(e) => set('amount', e.target.value)} required />
              </div>
              <Input label="Vendor (optional)" value={form.vendorName} onChange={(e) => set('vendorName', e.target.value)} placeholder="ABC Supply" />
              <Input label="Description" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Details" />
              <Input label="Date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} required />
              <Button type="submit" loading={loading} className="w-full">Save Expense</Button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
