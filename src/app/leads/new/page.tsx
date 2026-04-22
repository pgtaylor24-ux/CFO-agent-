'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'

const SERVICE_OPTIONS = [
  { value: 'LAND_CLEARING', label: 'Land Clearing' },
  { value: 'GRADING', label: 'Grading' },
  { value: 'EXCAVATION', label: 'Excavation' },
  { value: 'HAULING', label: 'Hauling' },
  { value: 'SITE_PREP', label: 'Site Prep' },
  { value: 'DEMO', label: 'Demo / Demolition' },
  { value: 'DRAINAGE', label: 'Drainage' },
  { value: 'OTHER', label: 'Other' },
]

const SOURCE_OPTIONS = [
  { value: 'MANUAL', label: 'Manual Entry' },
  { value: 'REFERRAL', label: 'Referral' },
  { value: 'GOOGLE', label: 'Google' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'WEBSITE', label: 'Website' },
  { value: 'OTHER', label: 'Other' },
]

export default function NewLeadPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: 'TX',
    zip: '',
    serviceType: 'LAND_CLEARING',
    source: 'MANUAL',
    notes: '',
    acreage: '',
    budget: '',
  })

  function set(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('Name is required'); return }
    if (!form.serviceType) { setError('Service type is required'); return }

    setLoading(true)
    setError('')

    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          acreage: form.acreage ? parseFloat(form.acreage) : undefined,
          budget: form.budget ? parseFloat(form.budget) : undefined,
          email: form.email || undefined,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error?.formErrors?.[0] ?? 'Failed to create lead')
        return
      }

      const lead = await res.json()
      router.push(`/leads/${lead.id}`)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Shell>
      <div className="max-w-2xl mx-auto">
        {/* Back nav */}
        <Link
          href="/leads"
          className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Leads
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>New Lead Intake</CardTitle>
            <p className="text-sm text-gray-500 mt-0.5">Add a new potential client to the pipeline</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Contact Info */}
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Contact Info</h3>
                <div className="space-y-3">
                  <Input
                    label="Full Name *"
                    placeholder="John Smith"
                    value={form.name}
                    onChange={(e) => set('name', e.target.value)}
                    required
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input
                      label="Phone"
                      type="tel"
                      placeholder="(555) 000-0000"
                      value={form.phone}
                      onChange={(e) => set('phone', e.target.value)}
                    />
                    <Input
                      label="Email"
                      type="email"
                      placeholder="john@example.com"
                      value={form.email}
                      onChange={(e) => set('email', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Property */}
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Property</h3>
                <div className="space-y-3">
                  <Input
                    label="Street Address"
                    placeholder="123 Ranch Road"
                    value={form.address}
                    onChange={(e) => set('address', e.target.value)}
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="col-span-2">
                      <Input
                        label="City"
                        placeholder="Austin"
                        value={form.city}
                        onChange={(e) => set('city', e.target.value)}
                      />
                    </div>
                    <Input
                      label="State"
                      value={form.state}
                      onChange={(e) => set('state', e.target.value)}
                    />
                    <Input
                      label="ZIP"
                      placeholder="78701"
                      value={form.zip}
                      onChange={(e) => set('zip', e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label="Acreage"
                      type="number"
                      step="0.1"
                      min="0"
                      placeholder="5.0"
                      value={form.acreage}
                      onChange={(e) => set('acreage', e.target.value)}
                    />
                    <Input
                      label="Budget ($)"
                      type="number"
                      step="100"
                      min="0"
                      placeholder="10000"
                      value={form.budget}
                      onChange={(e) => set('budget', e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Service */}
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Service</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Service Type *"
                    options={SERVICE_OPTIONS}
                    value={form.serviceType}
                    onChange={(e) => set('serviceType', e.target.value)}
                  />
                  <Select
                    label="Lead Source"
                    options={SOURCE_OPTIONS}
                    value={form.source}
                    onChange={(e) => set('source', e.target.value)}
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Notes</h3>
                <Textarea
                  label="Notes"
                  placeholder="Site conditions, access issues, scope details, client requests…"
                  rows={4}
                  value={form.notes}
                  onChange={(e) => set('notes', e.target.value)}
                />
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
                  {error}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <Button type="submit" loading={loading} className="flex-1">
                  Create Lead
                </Button>
                <Link href="/leads">
                  <Button type="button" variant="outline">
                    Cancel
                  </Button>
                </Link>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
