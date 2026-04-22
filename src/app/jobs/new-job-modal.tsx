'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, X } from 'lucide-react'

const DEFAULT_STAGES = ['Site Prep', 'Land Clearing', 'Grading', 'Cleanup']

interface NewJobModalProps {
  leads: { id: string; name: string }[]
}

export function NewJobModal({ leads }: NewJobModalProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    leadId: '',
    title: '',
    description: '',
    scheduledDate: '',
    contractAmount: '',
    estimatedHours: '',
    crewSize: '',
  })
  const [stages, setStages] = useState(DEFAULT_STAGES)

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await fetch('/api/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: form.leadId,
          title: form.title,
          description: form.description,
          scheduledDate: form.scheduledDate || undefined,
          contractAmount: form.contractAmount ? parseFloat(form.contractAmount) : undefined,
          estimatedHours: form.estimatedHours ? parseFloat(form.estimatedHours) : undefined,
          crewSize: form.crewSize ? parseInt(form.crewSize) : undefined,
          stages: stages.filter(Boolean),
        }),
      })
      if (res.ok) {
        const job = await res.json()
        setOpen(false)
        router.push(`/jobs/${job.id}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="w-4 h-4" />
        <span className="hidden sm:inline">New Job</span>
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-gray-100 flex items-center justify-between rounded-t-2xl">
              <h2 className="text-base font-semibold text-gray-900">New Job</h2>
              <button onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <Select
                label="Lead / Client *"
                options={leads.map((l) => ({ value: l.id, label: l.name }))}
                placeholder="Select a lead"
                value={form.leadId}
                onChange={(e) => set('leadId', e.target.value)}
                required
              />
              <Input label="Job Title *" placeholder="5-Acre Land Clearing" value={form.title} onChange={(e) => set('title', e.target.value)} required />
              <div className="grid grid-cols-2 gap-3">
                <Input label="Contract Amount ($)" type="number" placeholder="12000" value={form.contractAmount} onChange={(e) => set('contractAmount', e.target.value)} />
                <Input label="Scheduled Date" type="date" value={form.scheduledDate} onChange={(e) => set('scheduledDate', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Input label="Est. Hours" type="number" placeholder="16" value={form.estimatedHours} onChange={(e) => set('estimatedHours', e.target.value)} />
                <Input label="Crew Size" type="number" placeholder="3" value={form.crewSize} onChange={(e) => set('crewSize', e.target.value)} />
              </div>
              <Textarea label="Description" placeholder="Scope of work…" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />

              {/* Stages */}
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">Job Stages</p>
                <div className="space-y-2">
                  {stages.map((stage, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        value={stage}
                        onChange={(e) => setStages((prev) => prev.map((s, j) => j === i ? e.target.value : s))}
                        className="flex-1 h-9 border border-gray-300 rounded-xl px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                      />
                      <button type="button" onClick={() => setStages((prev) => prev.filter((_, j) => j !== i))} className="text-gray-400 hover:text-red-500">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setStages((prev) => [...prev, ''])} className="text-xs text-brand-600 hover:underline">
                    + Add stage
                  </button>
                </div>
              </div>

              <Button type="submit" loading={loading} className="w-full">
                Create Job
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
