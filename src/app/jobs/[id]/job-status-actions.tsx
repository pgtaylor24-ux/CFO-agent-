'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

const TRANSITIONS: Record<string, { label: string; next: string; variant: 'default' | 'success' | 'outline' }[]> = {
  SCHEDULED: [{ label: 'Start Job', next: 'IN_PROGRESS', variant: 'default' }],
  IN_PROGRESS: [{ label: 'Complete Job', next: 'COMPLETED', variant: 'success' }, { label: 'Put On Hold', next: 'ON_HOLD', variant: 'outline' }],
  ON_HOLD: [{ label: 'Resume', next: 'IN_PROGRESS', variant: 'default' }],
  COMPLETED: [],
}

export function JobStatusActions({ jobId, status }: { jobId: string; status: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const transitions = TRANSITIONS[status] ?? []

  async function changeStatus(newStatus: string) {
    setLoading(true)
    await fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_status', jobId, status: newStatus }),
    })
    setLoading(false)
    router.refresh()
  }

  if (transitions.length === 0) return null

  return (
    <div className="flex gap-2">
      {transitions.map((t) => (
        <Button key={t.next} variant={t.variant} size="sm" onClick={() => changeStatus(t.next)} loading={loading}>
          {t.label}
        </Button>
      ))}
    </div>
  )
}
