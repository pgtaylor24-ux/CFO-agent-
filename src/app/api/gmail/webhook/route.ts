import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { syncGmailForUser } from '@/services/gmailSyncService'

// Google Pub/Sub push endpoint
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Verify it's a valid Pub/Sub message
    if (!body.message?.data) {
      return NextResponse.json({ error: 'Invalid message' }, { status: 400 })
    }

    // Decode the Pub/Sub message
    const decoded = Buffer.from(body.message.data, 'base64').toString('utf-8')
    const notification = JSON.parse(decoded) as { emailAddress: string; historyId: string }

    // Find the user by email
    const user = await prisma.user.findUnique({
      where: { email: notification.emailAddress },
    })

    if (!user || !user.googleAccessToken) {
      return NextResponse.json({ ok: true }) // Acknowledge but skip
    }

    // Trigger sync for this user
    await syncGmailForUser(user.id)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[Gmail Webhook] Error:', err)
    // Always return 200 to Pub/Sub to prevent retries
    return NextResponse.json({ ok: true })
  }
}
