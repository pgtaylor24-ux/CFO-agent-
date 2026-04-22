'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { StopCircle } from 'lucide-react'

export function StopFollowUpButton({ sequenceId }: { sequenceId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function stop() {
    setLoading(true)
    await fetch('/api/follow-ups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'stop', sequenceId }),
    })
    setLoading(false)
    router.refresh()
  }

  return (
    <Button variant="outline" size="sm" onClick={stop} loading={loading} className="text-red-600 border-red-200 hover:bg-red-50">
      <StopCircle className="w-3 h-3" />
      Stop
    </Button>
  )
}
