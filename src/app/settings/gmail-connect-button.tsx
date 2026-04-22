'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { useRouter } from 'next/navigation'

interface GmailConnectButtonProps {
  mode: 'connect' | 'watch'
}

export function GmailConnectButton({ mode }: GmailConnectButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  async function handleConnect() {
    setLoading(true)
    const supabase = createClient()
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback`,
        scopes: [
          'https://www.googleapis.com/auth/gmail.readonly',
          'https://www.googleapis.com/auth/gmail.send',
          'https://www.googleapis.com/auth/gmail.modify',
          'https://www.googleapis.com/auth/calendar',
          'https://www.googleapis.com/auth/drive.file',
        ].join(' '),
        queryParams: { access_type: 'offline', prompt: 'consent' },
      },
    })
  }

  async function handleStartWatch() {
    setLoading(true)
    setMessage('')
    try {
      const res = await fetch('/api/gmail/watch', { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setMessage(`Gmail watch active. Expires: ${new Date(data.expiresAt).toLocaleDateString()}`)
        router.refresh()
      } else {
        setMessage(data.error ?? 'Failed to start watch')
      }
    } finally {
      setLoading(false)
    }
  }

  if (mode === 'connect') {
    return (
      <Button onClick={handleConnect} loading={loading} variant="outline" className="w-full">
        <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        Connect Google Account
      </Button>
    )
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleStartWatch} loading={loading} variant="outline" size="sm">
        Renew Gmail Watch
      </Button>
      {message && <p className="text-xs text-gray-600">{message}</p>}
    </div>
  )
}
