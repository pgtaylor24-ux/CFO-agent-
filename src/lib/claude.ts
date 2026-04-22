import Anthropic from '@anthropic-ai/sdk'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export interface FollowUpContext {
  leadName: string
  leadEmail: string
  serviceType: string
  address?: string
  acreage?: number
  quoteAmount?: number
  quoteSentAt?: Date
  attemptNumber: number
  priorEmailSummary?: string
  businessName: string
}

export interface GeneratedFollowUp {
  subject: string
  body: string
  reasoning: string
}

export async function generateFollowUpEmail(
  ctx: FollowUpContext
): Promise<GeneratedFollowUp> {
  const daysSinceQuote = ctx.quoteSentAt
    ? Math.floor((Date.now() - ctx.quoteSentAt.getTime()) / 86400000)
    : null

  const prompt = `You are a professional follow-up assistant for ${ctx.businessName}, a land clearing and excavation company in Texas.

Write a follow-up email for attempt #${ctx.attemptNumber} to ${ctx.leadName}.

Lead context:
- Service requested: ${ctx.serviceType}
- Property address: ${ctx.address ?? 'not specified'}
- Acreage: ${ctx.acreage ? `${ctx.acreage} acres` : 'not specified'}
- Quote amount: ${ctx.quoteAmount ? `$${ctx.quoteAmount.toLocaleString()}` : 'pending'}
- Days since quote sent: ${daysSinceQuote ?? 'unknown'}
${ctx.priorEmailSummary ? `- Prior conversation summary: ${ctx.priorEmailSummary}` : ''}

Guidelines:
- Attempt 1 (1-2 days after quote): Friendly check-in, keep it brief
- Attempt 2 (3-4 days): Add value — mention what's included, timeline, or availability
- Attempt 3 (6-7 days): Final follow-up, create gentle urgency, offer to answer questions
- Always be professional, warm, and low-pressure
- Never sound automated or spammy
- Sign as: Prime Land Solutions team
- Keep under 150 words

Respond in JSON with fields: subject, body, reasoning`

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 600,
    messages: [{ role: 'user', content: prompt }],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : ''

  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) throw new Error('No JSON in response')
    return JSON.parse(jsonMatch[0]) as GeneratedFollowUp
  } catch {
    // Fallback parse
    return {
      subject: `Following up on your land clearing quote`,
      body: text,
      reasoning: 'Parsed from unstructured response',
    }
  }
}

export async function summarizeEmailThread(
  messages: Array<{ direction: string; body: string; receivedAt: Date }>
): Promise<string> {
  const formatted = messages
    .map((m) => `[${m.direction} - ${m.receivedAt.toLocaleDateString()}]: ${m.body?.slice(0, 500)}`)
    .join('\n\n')

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 300,
    messages: [
      {
        role: 'user',
        content: `Summarize this email thread into 2-3 bullet points with key facts, status, and next action needed:\n\n${formatted}`,
      },
    ],
  })

  return message.content[0].type === 'text' ? message.content[0].text : ''
}

export async function generateLeadSummary(lead: {
  name: string
  serviceType: string
  address?: string
  notes?: string
  status: string
  emailCount?: number
  quoteAmount?: number
}): Promise<string> {
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 200,
    messages: [
      {
        role: 'user',
        content: `Write a 2-sentence summary of this lead for an internal CRM. Be factual and brief.

Lead: ${lead.name}
Service: ${lead.serviceType}
Address: ${lead.address ?? 'unknown'}
Status: ${lead.status}
Quote: ${lead.quoteAmount ? `$${lead.quoteAmount}` : 'none yet'}
Emails: ${lead.emailCount ?? 0}
Notes: ${lead.notes ?? 'none'}`,
      },
    ],
  })

  return message.content[0].type === 'text' ? message.content[0].text : ''
}

export async function classifyLeadUrgency(lead: {
  notes?: string
  budget?: number
  acreage?: number
  serviceType: string
}): Promise<{ urgency: number; reason: string }> {
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 150,
    messages: [
      {
        role: 'user',
        content: `Rate this land clearing lead urgency 1-5 (1=hot, 3=normal, 5=cold). Respond JSON: {urgency: number, reason: string}

Service: ${lead.serviceType}
Budget: ${lead.budget ? `$${lead.budget}` : 'unknown'}
Acreage: ${lead.acreage ?? 'unknown'}
Notes: ${lead.notes ?? 'none'}`,
      },
    ],
  })

  const text = message.content[0].type === 'text' ? message.content[0].text : '{}'
  try {
    const match = text.match(/\{[\s\S]*\}/)
    return match ? JSON.parse(match[0]) : { urgency: 3, reason: 'Could not classify' }
  } catch {
    return { urgency: 3, reason: 'Parse error' }
  }
}

export async function generateDailyDigest(data: {
  hotLeads: Array<{ name: string; status: string; lastContact?: string }>
  staleQuotes: Array<{ leadName: string; amount: number; daysSince: number }>
  overdueInvoices: Array<{ jobTitle: string; amount: number; daysOverdue: number }>
  todaysJobs: Array<{ title: string; scheduledDate: string; status: string }>
}): Promise<string> {
  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 500,
    messages: [
      {
        role: 'user',
        content: `Write a concise daily business digest for Prime Land Solutions owner. Cover: hot leads, stale quotes needing action, overdue invoices, and today's jobs. Keep it actionable and under 300 words.

Data:
${JSON.stringify(data, null, 2)}`,
      },
    ],
  })

  return message.content[0].type === 'text' ? message.content[0].text : ''
}
