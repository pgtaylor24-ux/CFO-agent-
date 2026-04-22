import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { createJob, getJobsList, updateJobStatus, createInvoiceForJob, recordPayment } from '@/services/jobService'
import { z } from 'zod'

const CreateJobSchema = z.object({
  leadId: z.string(),
  quoteId: z.string().optional(),
  title: z.string().min(1),
  description: z.string().optional(),
  scheduledDate: z.string().optional(),
  estimatedHours: z.number().optional(),
  crewSize: z.number().optional(),
  contractAmount: z.number().optional(),
  stages: z.array(z.string()).optional(),
})

export async function GET(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status') as never

  const jobs = await getJobsList(status ? { status } : undefined)
  return NextResponse.json(jobs)
}

export async function POST(request: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const dbUser = await prisma.user.findUnique({ where: { supabaseUserId: user.id } })
  const body = await request.json()

  // Status update action
  if (body.action === 'update_status') {
    const job = await updateJobStatus(body.jobId, body.status, dbUser?.id)
    return NextResponse.json(job)
  }

  // Create invoice action
  if (body.action === 'create_invoice') {
    const invoice = await createInvoiceForJob(body.jobId, body.amount, body.dueDate ? new Date(body.dueDate) : undefined, dbUser?.id)
    return NextResponse.json(invoice)
  }

  // Record payment action
  if (body.action === 'record_payment') {
    const payment = await recordPayment(body.invoiceId, body.amount, body.method, body.reference, dbUser?.id)
    return NextResponse.json(payment)
  }

  // Create new job
  const parsed = CreateJobSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const job = await createJob(
    {
      ...parsed.data,
      scheduledDate: parsed.data.scheduledDate ? new Date(parsed.data.scheduledDate) : undefined,
    },
    dbUser?.id
  )

  return NextResponse.json(job, { status: 201 })
}
