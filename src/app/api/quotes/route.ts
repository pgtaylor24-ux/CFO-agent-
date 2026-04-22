import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getQuotesList, markQuoteSent, markQuoteAccepted, markQuoteDeclined } from '@/services/quoteService'
import { generateQuoteForLead } from '@/services/leadService'
import { z } from 'zod'

const CreateQuoteSchema = z.object({
  leadId: z.string(),
  amount: z.number().positive(),
  description: z.string().min(1),
  notes: z.string().optional(),
  expiresAt: z.string().optional(),
})

export async function GET(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') as never

  const quotes = await getQuotesList(status ? { status } : undefined)
  return NextResponse.json(quotes)
}

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })
  const body = await request.json()

  // Handle status actions
  if (body.action === 'mark_sent') {
    const quote = await markQuoteSent(body.quoteId, dbUser?.id)
    return NextResponse.json(quote)
  }
  if (body.action === 'mark_accepted') {
    const quote = await markQuoteAccepted(body.quoteId, dbUser?.id)
    return NextResponse.json(quote)
  }
  if (body.action === 'mark_declined') {
    const quote = await markQuoteDeclined(body.quoteId, body.reason, dbUser?.id)
    return NextResponse.json(quote)
  }

  // Create new quote
  const parsed = CreateQuoteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const quote = await generateQuoteForLead(
    parsed.data.leadId,
    parsed.data.amount,
    parsed.data.description,
    parsed.data.notes,
    dbUser?.id
  )

  return NextResponse.json(quote, { status: 201 })
}
