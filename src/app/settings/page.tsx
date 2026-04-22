import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { Shell } from '@/components/layout/shell'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { GmailConnectButton } from './gmail-connect-button'
import { formatDate } from '@/lib/utils'

async function getSettings(supabaseUserId: string) {
  const user = await prisma.user.findUnique({
    where: { supabaseUserId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      googleAccessToken: true,
      googleRefreshToken: true,
      gmailHistoryId: true,
      gmailWatchExpiry: true,
    },
  })
  const settings = await prisma.setting.findMany()
  return { user, settings }
}

export default async function SettingsPage() {
  const supabase = createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser) redirect('/login')

  const { user, settings } = await getSettings(authUser.id)
  const isGoogleConnected = !!(user?.googleAccessToken && user?.googleRefreshToken)

  return (
    <Shell title="Settings">
      <div className="max-w-2xl mx-auto space-y-5">

        {/* Profile */}
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Name</span>
                <span className="font-medium text-gray-900">{user?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Email</span>
                <span className="font-medium text-gray-900">{user?.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Role</span>
                <span className="font-medium text-gray-900">{user?.role}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Gmail */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Gmail Integration</CardTitle>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${isGoogleConnected ? 'bg-green-500' : 'bg-gray-300'}`} />
                <span className={`text-xs font-medium ${isGoogleConnected ? 'text-green-700' : 'text-gray-400'}`}>
                  {isGoogleConnected ? 'Connected' : 'Not connected'}
                </span>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isGoogleConnected ? (
              <div className="space-y-3">
                <div className="text-sm space-y-1">
                  {user?.gmailHistoryId && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">History ID</span>
                      <span className="font-mono text-xs text-gray-700">{user.gmailHistoryId}</span>
                    </div>
                  )}
                  {user?.gmailWatchExpiry && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Watch expires</span>
                      <span className="text-gray-700">{formatDate(user.gmailWatchExpiry)}</span>
                    </div>
                  )}
                </div>
                <GmailConnectButton mode="watch" />
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-gray-500">
                  Connect your Google account to enable Gmail sync. The system will automatically detect
                  inbound and outbound emails, update lead timelines, and stop follow-ups when a reply is received.
                </p>
                <GmailConnectButton mode="connect" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Workers */}
        <Card>
          <CardHeader><CardTitle>Background Workers</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm text-gray-600">
              <p>Workers run every 5 minutes checking for:</p>
              <ul className="list-disc list-inside text-sm text-gray-500 space-y-1 ml-2">
                <li>Follow-ups due to be sent</li>
                <li>Gmail inbox changes</li>
              </ul>
              <p className="text-sm text-gray-500 mt-2">
                Start workers with: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs font-mono">npm run worker</code>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* App info */}
        <Card>
          <CardHeader><CardTitle>App Info</CardTitle></CardHeader>
          <CardContent>
            <div className="text-sm space-y-1 text-gray-500">
              <div className="flex justify-between">
                <span>Version</span><span className="text-gray-700">1.0.0</span>
              </div>
              <div className="flex justify-between">
                <span>Database</span><span className="text-gray-700">Supabase PostgreSQL</span>
              </div>
              <div className="flex justify-between">
                <span>AI Model</span><span className="text-gray-700">claude-sonnet-4-6</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Shell>
  )
}
