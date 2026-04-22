import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getAuthenticatedClient, watchGmailInbox } from '@/lib/gmail'

export async function POST() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })
  if (!dbUser?.googleAccessToken || !dbUser.googleRefreshToken) {
    return NextResponse.json({ error: 'No Google credentials. Please sign in with Google.' }, { status: 400 })
  }

  const auth = getAuthenticatedClient(dbUser.googleAccessToken, dbUser.googleRefreshToken)

  const { historyId, expiration } = await watchGmailInbox(auth)

  await prisma.user.update({
    where: { id: dbUser.id },
    data: {
      gmailHistoryId: historyId,
      gmailWatchExpiry: new Date(parseInt(expiration)),
    },
  })

  return NextResponse.json({
    success: true,
    historyId,
    expiresAt: new Date(parseInt(expiration)).toISOString(),
  })
}
