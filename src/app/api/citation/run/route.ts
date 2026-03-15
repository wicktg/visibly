import { NextRequest, NextResponse } from 'next/server'

export const maxDuration = 300
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain_id } = await req.json()
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  const res = await fetch(`${baseUrl}/api/citation/run-internal`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-key': process.env.INTERNAL_API_KEY ?? 'dev',
    },
    body: JSON.stringify({ domain_id, user_id: user.id }),
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    return NextResponse.json({ error: data.error ?? 'Probe failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
