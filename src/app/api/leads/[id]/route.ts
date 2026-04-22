import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { getLeadWithDetails, updateLeadStatus } from '@/services/leadService'
import { logAudit } from '@/services/auditService'

export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const lead = await getLeadWithDetails(params.id)
  if (!lead) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  return NextResponse.json(lead)
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })
  const body = await request.json()

  const before = await prisma.lead.findUnique({ where: { id: params.id } })
  if (!before) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  if (body.status && body.status !== before.status) {
    const updated = await updateLeadStatus(params.id, body.status, dbUser?.id)
    return NextResponse.json(updated)
  }

  const updated = await prisma.lead.update({
    where: { id: params.id },
    data: {
      name: body.name,
      email: body.email,
      phone: body.phone,
      address: body.address,
      city: body.city,
      zip: body.zip,
      notes: body.notes,
      urgency: body.urgency,
      acreage: body.acreage,
      budget: body.budget,
    },
  })

  await logAudit({
    action: 'UPDATE',
    entityType: 'Lead',
    entityId: params.id,
    userId: dbUser?.id,
    before: before as never,
    after: updated as never,
  })

  return NextResponse.json(updated)
}

export async function DELETE(_: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })

  await prisma.lead.delete({ where: { id: params.id } })
  await logAudit({ action: 'DELETE', entityType: 'Lead', entityId: params.id, userId: dbUser?.id })

  return NextResponse.json({ success: true })
}
