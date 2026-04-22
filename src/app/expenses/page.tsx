import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatCurrency, formatDate } from '@/lib/utils'
import Link from 'next/link'
import { AddExpenseButton } from './add-expense-button'

async function getExpenses() {
  const expenses = await prisma.expense.findMany({
    include: { job: { select: { id: true, title: true, jobNumber: true } } },
    orderBy: { date: 'desc' },
    take: 100,
  })

  const byCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + e.amount
    return acc
  }, {} as Record<string, number>)

  return { expenses, byCategory }
}

const CATEGORY_COLORS: Record<string, string> = {
  FUEL: 'text-orange-600',
  EQUIPMENT: 'text-blue-600',
  LABOR: 'text-purple-600',
  MATERIALS: 'text-green-600',
  DISPOSAL: 'text-gray-600',
  SUBCONTRACTOR: 'text-red-600',
  OTHER: 'text-gray-500',
}

export default async function ExpensesPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { expenses, byCategory } = await getExpenses()
  const total = expenses.reduce((s, e) => s + e.amount, 0)

  return (
    <Shell title="Expenses" actions={<AddExpenseButton />}>
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Category breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Object.entries(byCategory)
            .sort(([, a], [, b]) => b - a)
            .map(([cat, amount]) => (
              <Card key={cat}>
                <CardContent className="p-3">
                  <p className={`text-xs font-semibold uppercase ${CATEGORY_COLORS[cat] ?? 'text-gray-600'}`}>{cat}</p>
                  <p className="text-lg font-bold text-gray-900 mt-0.5">{formatCurrency(amount)}</p>
                </CardContent>
              </Card>
            ))}
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>All Expenses</CardTitle>
              <span className="text-sm font-semibold text-red-600">{formatCurrency(total)} total</span>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {expenses.length === 0 ? (
              <div className="px-5 py-8 text-sm text-gray-400 text-center">No expenses logged yet</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {expenses.map((exp) => (
                  <div key={exp.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-semibold ${CATEGORY_COLORS[exp.category] ?? 'text-gray-600'}`}>
                          {exp.category}
                        </span>
                        {exp.job && (
                          <Link href={`/jobs/${exp.job.id}`} className="text-xs text-brand-600 hover:underline">
                            {exp.job.jobNumber}
                          </Link>
                        )}
                      </div>
                      {exp.vendorName && <p className="text-sm text-gray-700">{exp.vendorName}</p>}
                      {exp.description && <p className="text-xs text-gray-500">{exp.description}</p>}
                      <p className="text-xs text-gray-400 mt-0.5">{formatDate(exp.date)}</p>
                    </div>
                    <p className="text-sm font-bold text-red-600 flex-shrink-0">{formatCurrency(exp.amount)}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
