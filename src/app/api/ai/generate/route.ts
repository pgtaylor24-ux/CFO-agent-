import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { generateFollowUpEmail, generateLeadSummary, summarizeEmailThread } from '@/lib/claude'

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const { type, leadId, threadId } = body

  if (type === 'follow_up') {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        quotes: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    })
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

    const latestQuote = lead.quotes[0]
    const generated = await generateFollowUpEmail({
      leadName: lead.name,
      leadEmail: lead.email ?? '',
      serviceType: lead.serviceType,
      address: lead.address ?? undefined,
      acreage: lead.acreage ?? undefined,
      quoteAmount: latestQuote?.amount,
      quoteSentAt: latestQuote?.sentAt ?? undefined,
      attemptNumber: body.attemptNumber ?? 1,
      businessName: 'Prime Land Solutions',
    })

    return NextResponse.json(generated)
  }

  if (type === 'lead_summary') {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        quotes: { take: 1, orderBy: { createdAt: 'desc' } },
        _count: { select: { emailThreads: true } },
      },
    })
    if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 })

    const summary = await generateLeadSummary({
      name: lead.name,
      serviceType: lead.serviceType,
      address: lead.address ?? undefined,
      notes: lead.notes ?? undefined,
      status: lead.status,
      emailCount: lead._count.emailThreads,
      quoteAmount: lead.quotes[0]?.amount,
    })

    return NextResponse.json({ summary })
  }

  if (type === 'thread_summary') {
    const thread = await prisma.emailThread.findUnique({
      where: { id: threadId },
      include: { messages: { orderBy: { receivedAt: 'asc' } } },
    })
    if (!thread) return NextResponse.json({ error: 'Thread not found' }, { status: 404 })

    const summary = await summarizeEmailThread(
      thread.messages.map((m) => ({
        direction: m.direction,
        body: m.bodyText ?? '',
        receivedAt: m.receivedAt,
      }))
    )

    return NextResponse.json({ summary })
  }

  return NextResponse.json({ error: 'Unknown generation type' }, { status: 400 })
}
