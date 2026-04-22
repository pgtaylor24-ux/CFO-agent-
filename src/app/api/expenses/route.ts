import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { recalcJobFinancials } from '@/services/jobService'
import { logAudit } from '@/services/auditService'
import { z } from 'zod'

const CreateExpenseSchema = z.object({
  jobId: z.string().optional(),
  category: z.string(),
  amount: z.number().positive(),
  description: z.string().optional(),
  vendorName: z.string().optional(),
  date: z.string(),
})

export async function GET(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const jobId = searchParams.get('jobId')

  const expenses = await prisma.expense.findMany({
    where: jobId ? { jobId } : undefined,
    include: { job: { select: { title: true, jobNumber: true } } },
    orderBy: { date: 'desc' },
  })

  return NextResponse.json(expenses)
}

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })
  const body = await request.json()

  const parsed = CreateExpenseSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })

  const expense = await prisma.expense.create({
    data: {
      jobId: parsed.data.jobId,
      category: parsed.data.category,
      amount: parsed.data.amount,
      description: parsed.data.description,
      vendorName: parsed.data.vendorName,
      date: new Date(parsed.data.date),
    },
  })

  if (parsed.data.jobId) {
    await recalcJobFinancials(parsed.data.jobId)
  }

  await logAudit({
    action: 'CREATE',
    entityType: 'Expense',
    entityId: expense.id,
    userId: dbUser?.id,
    after: expense as never,
  })

  return NextResponse.json(expense, { status: 201 })
}
