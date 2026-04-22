'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { MoreVertical } from 'lucide-react'

interface QuoteActionsProps {
  quoteId: string
  status: string
}

export function QuoteActions({ quoteId, status }: QuoteActionsProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function action(actionName: string) {
    setLoading(true)
    setOpen(false)
    await fetch('/api/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: actionName, quoteId }),
    })
    setLoading(false)
    router.refresh()
  }

  return (
    <div className="relative">
      <Button variant="ghost" size="icon-sm" onClick={() => setOpen(!open)} disabled={loading}>
        <MoreVertical className="w-4 h-4" />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-8 z-50 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[160px]">
            {status === 'DRAFT' && (
              <button
                className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                onClick={() => action('mark_sent')}
              >
                Mark as Sent
              </button>
            )}
            {['SENT', 'VIEWED'].includes(status) && (
              <>
                <button
                  className="block w-full text-left px-4 py-2 text-sm text-green-700 hover:bg-green-50"
                  onClick={() => action('mark_accepted')}
                >
                  Mark Accepted
                </button>
                <button
                  className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                  onClick={() => action('mark_declined')}
                >
                  Mark Declined
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}
