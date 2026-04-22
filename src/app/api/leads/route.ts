import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { createLead, getLeadsPipeline } from '@/services/leadService'
import { z } from 'zod'

const CreateLeadSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip: z.string().optional(),
  serviceType: z.enum(['LAND_CLEARING', 'GRADING', 'EXCAVATION', 'HAULING', 'SITE_PREP', 'DEMO', 'DRAINAGE', 'OTHER']),
  source: z.enum(['MANUAL', 'REFERRAL', 'GOOGLE', 'FACEBOOK', 'WEBSITE', 'OTHER']).optional(),
  notes: z.string().optional(),
  acreage: z.number().optional(),
  budget: z.number().optional(),
})

export async function GET(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')
  const search = searchParams.get('search')

  const leads = await prisma.lead.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { address: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: {
      quotes: { where: { status: { in: ['SENT', 'VIEWED', 'ACCEPTED'] } }, take: 1, orderBy: { createdAt: 'desc' } },
      followUps: { where: { status: 'ACTIVE' }, take: 1 },
      _count: { select: { emailThreads: true, quotes: true } },
    },
    orderBy: [{ urgency: 'asc' }, { createdAt: 'desc' }],
  })

  return NextResponse.json(leads)
}

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })

  const body = await request.json()
  const parsed = CreateLeadSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const lead = await createLead(
    { ...parsed.data, email: parsed.data.email || undefined },
    dbUser?.id
  )

  return NextResponse.json(lead, { status: 201 })
}
