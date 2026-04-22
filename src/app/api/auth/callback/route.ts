import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/'

  if (code) {
    const supabase = createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Upsert user record in our DB
      await prisma.user.upsert({
        where: { supabaseUserId: data.user.id },
        update: {
          email: data.user.email ?? '',
          name: data.user.user_metadata?.full_name ?? data.user.email ?? 'User',
          avatarUrl: data.user.user_metadata?.avatar_url,
          // Store Google tokens if present
          googleAccessToken: data.session?.provider_token ?? undefined,
          googleRefreshToken: data.session?.provider_refresh_token ?? undefined,
          googleTokenExpiry: data.session?.expires_at
            ? new Date(data.session.expires_at * 1000)
            : undefined,
        },
        create: {
          supabaseUserId: data.user.id,
          email: data.user.email ?? '',
          name: data.user.user_metadata?.full_name ?? data.user.email ?? 'User',
          avatarUrl: data.user.user_metadata?.avatar_url,
          role: 'ADMIN',
          googleAccessToken: data.session?.provider_token ?? undefined,
          googleRefreshToken: data.session?.provider_refresh_token ?? undefined,
          googleTokenExpiry: data.session?.expires_at
            ? new Date(data.session.expires_at * 1000)
            : undefined,
        },
      })

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
