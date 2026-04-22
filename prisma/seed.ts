import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding Prime Land Solutions database...')

  // ── Admin user ─────────────────────────────────────────────────────
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@primelandsolutions.com' },
    update: {},
    create: {
      supabaseUserId: 'seed-admin-001',
      email: 'admin@primelandsolutions.com',
      name: 'PLS Admin',
      role: 'ADMIN',
    },
  })
  console.log('✅ Admin user created')

  // ── Settings ────────────────────────────────────────────────────────
  const defaultSettings = [
    { key: 'business_name', value: 'Prime Land Solutions' },
    { key: 'business_phone', value: '(512) 555-0100' },
    { key: 'business_email', value: 'admin@primelandsolutions.com' },
    { key: 'service_area', value: 'Central Texas' },
    { key: 'follow_up_max_attempts', value: '3' },
    { key: 'follow_up_interval_hours', value: '24' },
    { key: 'quote_expiry_days', value: '30' },
  ]
  for (const s of defaultSettings) {
    await prisma.setting.upsert({ where: { key: s.key }, update: { value: s.value }, create: s })
  }
  console.log('✅ Settings seeded')

  // ── Lead 1: Active follow-up ────────────────────────────────────────
  const lead1 = await prisma.lead.create({
    data: {
      name: 'Marcus Williams',
      email: 'marcus.williams@example.com',
      phone: '(512) 555-0211',
      address: '4821 Ridgeline Drive',
      city: 'Bastrop',
      state: 'TX',
      zip: '78602',
      serviceType: 'LAND_CLEARING',
      source: 'REFERRAL',
      status: 'QUOTE_SENT',
      notes: 'Needs 8 acres cleared before November. Has existing trees and brush. Wants grading after clearing.',
      acreage: 8,
      budget: 14000,
      urgency: 1,
      assignedToId: adminUser.id,
    },
  })

  const quote1 = await prisma.quote.create({
    data: {
      quoteNumber: 'Q-2025-1001',
      leadId: lead1.id,
      amount: 12800,
      description: '8-acre land clearing with brush removal',
      notes: 'Includes stump grinding up to 24" diameter. Debris hauled off-site.',
      status: 'SENT',
      sentAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      expiresAt: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000),
    },
  })

  await prisma.quoteEvent.create({
    data: { quoteId: quote1.id, type: 'SENT', description: 'Quote emailed to Marcus' },
  })

  await prisma.followUpSequence.create({
    data: {
      leadId: lead1.id,
      quoteId: quote1.id,
      status: 'ACTIVE',
      attemptNumber: 1,
      maxAttempts: 3,
      intervalHours: 24,
      nextRunAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
    },
  })

  await prisma.timelineEvent.createMany({
    data: [
      { leadId: lead1.id, type: 'LEAD_CREATED', title: 'Lead added: Marcus Williams', description: 'Referral from Tom Bradley', isAuto: false, createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
      { leadId: lead1.id, type: 'QUOTE_SENT', title: 'Quote sent: Q-2025-1001', description: 'Amount: $12,800', isAuto: false, createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
      { leadId: lead1.id, type: 'FOLLOW_UP_DRAFTED', title: 'Follow-up #1 drafted', description: 'AI generated follow-up ready', isAuto: true, createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000) },
    ],
  })
  console.log(`✅ Lead 1: ${lead1.name}`)

  // ── Lead 2: Won, has job ────────────────────────────────────────────
  const lead2 = await prisma.lead.create({
    data: {
      name: 'Sarah & Tom Bradley',
      email: 'tombradley@example.com',
      phone: '(512) 555-0334',
      address: '1290 County Road 120',
      city: 'Elgin',
      state: 'TX',
      zip: '78621',
      serviceType: 'GRADING',
      source: 'GOOGLE',
      status: 'WON',
      notes: 'Building a barndominium. Needs pad site graded and compacted.',
      acreage: 3.5,
      budget: 8000,
      urgency: 2,
      assignedToId: adminUser.id,
    },
  })

  const quote2 = await prisma.quote.create({
    data: {
      quoteNumber: 'Q-2025-0992',
      leadId: lead2.id,
      amount: 7500,
      description: 'Pad site grading and compaction — 3.5 acres',
      status: 'ACCEPTED',
      sentAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      acceptedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    },
  })

  const job1 = await prisma.job.create({
    data: {
      jobNumber: 'J-2025-0041',
      title: 'Bradley Pad Site — Grading',
      leadId: lead2.id,
      status: 'IN_PROGRESS',
      contractAmount: 7500,
      scheduledDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      startedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      estimatedHours: 24,
      crewSize: 3,
      description: 'Rough grade and fine grade pad site. Compact with vibratory roller.',
      stages: {
        create: [
          { name: 'Mobilize Equipment', sortOrder: 0, status: 'COMPLETED', startedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), completedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
          { name: 'Rough Grade', sortOrder: 1, status: 'COMPLETED', completedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000) },
          { name: 'Fine Grade & Compact', sortOrder: 2, status: 'IN_PROGRESS' },
          { name: 'Final Inspection', sortOrder: 3, status: 'SCHEDULED' },
        ],
      },
    },
  })

  // Update quote to link to job
  await prisma.quote.update({ where: { id: quote2.id }, data: { jobId: job1.id } })

  const invoice1 = await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2025-0041',
      jobId: job1.id,
      amount: 7500,
      paidAmount: 3750,
      remainingBalance: 3750,
      status: 'PARTIAL',
      sentAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })

  await prisma.payment.create({
    data: {
      invoiceId: invoice1.id,
      amount: 3750,
      method: 'CHECK',
      reference: 'Check #4421',
      paidAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    },
  })

  await prisma.expense.createMany({
    data: [
      { jobId: job1.id, category: 'FUEL', amount: 280, vendorName: 'Casey\'s', date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
      { jobId: job1.id, category: 'EQUIPMENT', amount: 450, description: 'Roller rental', vendorName: 'Sunbelt Rentals', date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000) },
    ],
  })

  await prisma.job.update({
    where: { id: job1.id },
    data: { totalPaid: 3750, totalExpenses: 730, remainingBalance: 3750, profitMargin: 87.3 },
  })

  await prisma.timelineEvent.createMany({
    data: [
      { leadId: lead2.id, type: 'LEAD_CREATED', title: 'Lead added: Tom Bradley', isAuto: false, createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      { leadId: lead2.id, type: 'QUOTE_SENT', title: 'Quote sent: Q-2025-0992', description: '$7,500', isAuto: false, createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
      { leadId: lead2.id, type: 'QUOTE_ACCEPTED', title: 'Quote accepted!', isAuto: false, createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
      { leadId: lead2.id, type: 'JOB_SCHEDULED', title: 'Job scheduled: J-2025-0041', isAuto: false, createdAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) },
      { leadId: lead2.id, type: 'PAYMENT_RECEIVED', title: 'Payment received: $3,750', description: 'Check #4421 — 50% deposit', isAuto: false, createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    ],
  })
  console.log(`✅ Lead 2: ${lead2.name} + Job + Invoice + Payment`)

  // ── Lead 3: New lead ────────────────────────────────────────────────
  const lead3 = await prisma.lead.create({
    data: {
      name: 'David Flores',
      email: 'dflores@example.com',
      phone: '(737) 555-0445',
      address: '6700 FM 969',
      city: 'Manor',
      state: 'TX',
      zip: '78653',
      serviceType: 'EXCAVATION',
      source: 'FACEBOOK',
      status: 'CONTACTED',
      notes: 'Needs pond excavation approx 1 acre. Has equipment access. Timeline flexible.',
      acreage: 1,
      budget: 18000,
      urgency: 3,
    },
  })

  await prisma.timelineEvent.create({
    data: { leadId: lead3.id, type: 'LEAD_CREATED', title: 'Lead added: David Flores', description: 'Facebook inquiry', isAuto: false },
  })
  console.log(`✅ Lead 3: ${lead3.name}`)

  // ── Lead 4: Won + completed job ─────────────────────────────────────
  const lead4 = await prisma.lead.create({
    data: {
      name: 'Jennifer Casas',
      phone: '(512) 555-0566',
      address: '345 Longhorn Trail',
      city: 'Lockhart',
      state: 'TX',
      zip: '78644',
      serviceType: 'LAND_CLEARING',
      source: 'REFERRAL',
      status: 'WON',
      notes: '4 acres. All cleared, job fully paid. Great client for future work.',
      acreage: 4,
      urgency: 5,
    },
  })

  const job2 = await prisma.job.create({
    data: {
      jobNumber: 'J-2025-0038',
      title: 'Casas Ranch — Land Clearing',
      leadId: lead4.id,
      status: 'COMPLETED',
      contractAmount: 9200,
      totalPaid: 9200,
      totalExpenses: 1840,
      remainingBalance: 0,
      profitMargin: 80.0,
      scheduledDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      startedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      completedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000),
    },
  })

  const invoice2 = await prisma.invoice.create({
    data: {
      invoiceNumber: 'INV-2025-0038',
      jobId: job2.id,
      amount: 9200,
      paidAmount: 9200,
      remainingBalance: 0,
      status: 'PAID',
      sentAt: new Date(Date.now() - 26 * 24 * 60 * 60 * 1000),
      paidAt: new Date(Date.now() - 22 * 24 * 60 * 60 * 1000),
    },
  })

  await prisma.payment.create({
    data: { invoiceId: invoice2.id, amount: 9200, method: 'TRANSFER', paidAt: new Date(Date.now() - 22 * 24 * 60 * 60 * 1000) },
  })
  console.log(`✅ Lead 4: ${lead4.name} (completed)`)

  // ── Memory note ─────────────────────────────────────────────────────
  await prisma.memoryNote.create({
    data: {
      type: 'BUSINESS_RULE',
      content: 'Always confirm access gate code or property access before scheduling equipment delivery. Several jobs delayed due to locked gates.',
      tags: ['scheduling', 'logistics', 'lessons-learned'],
    },
  })

  console.log('✅ Memory notes seeded')
  console.log('')
  console.log('🎉 Seed complete! Summary:')
  console.log(`   • 1 admin user`)
  console.log(`   • 4 leads (various stages)`)
  console.log(`   • 2 jobs (1 active, 1 completed)`)
  console.log(`   • 2 invoices ($3,750 partial + $9,200 paid)`)
  console.log(`   • 1 active follow-up sequence`)
  console.log(`   • 7 default settings`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
