'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Select } from '@/components/ui/select'
import { MoreVertical } from 'lucide-react'

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'QUOTE_SENT', label: 'Quote Sent' },
  { value: 'FOLLOW_UP', label: 'Follow Up' },
  { value: 'WON', label: 'Won' },
  { value: 'LOST', label: 'Lost' },
  { value: 'INACTIVE', label: 'Inactive' },
]

interface LeadActionsProps {
  lead: { id: string; status: string; email?: string | null }
}

export function LeadActions({ lead }: LeadActionsProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function updateStatus(newStatus: string) {
    setLoading(true)
    await fetch(`/api/leads/${lead.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="relative flex items-center gap-2">
      <Select
        options={STATUS_OPTIONS}
        value={lead.status}
        onChange={(e) => updateStatus(e.target.value)}
        className="text-xs h-8 w-36"
      />
      <Button
        variant="outline"
        size="icon-sm"
        onClick={() => setOpen(!open)}
      >
        <MoreVertical className="w-4 h-4" />
      </Button>
      {open && (
        <div className="absolute right-0 top-10 z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[160px]">
          <a
            href={`/quotes?leadId=${lead.id}`}
            className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => setOpen(false)}
          >
            Create Quote
          </a>
          <a
            href={`/jobs?leadId=${lead.id}`}
            className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            onClick={() => setOpen(false)}
          >
            Create Job
          </a>
          {lead.email && (
            <button
              className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              onClick={async () => {
                setOpen(false)
                await fetch('/api/ai/generate', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ type: 'lead_summary', leadId: lead.id }),
                })
              }}
            >
              Generate AI Summary
            </button>
          )}
        </div>
      )}
    </div>
  )
}
