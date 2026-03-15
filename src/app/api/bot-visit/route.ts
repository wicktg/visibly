import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { BOT_PATTERNS } from '@/lib/bot-patterns'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const domain_id = req.nextUrl.searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  // Verify domain belongs to this user
  const { data: domain } = await supabase
    .from('domains')
    .select('id')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  // Fetch latest visit per canonical bot name
  const canonicalNames = BOT_PATTERNS.map(b => b.canonical)

  const { data: rows } = await supabase
    .from('bot_visits')
    .select('bot_name, visited_at')
    .eq('domain_id', domain_id)
    .in('bot_name', canonicalNames)
    .order('visited_at', { ascending: false })

  // Build a map: canonical bot name → most recent ISO timestamp (or null)
  const visits: Record<string, string | null> = {}
  for (const name of canonicalNames) {
    visits[name] = rows?.find(r => r.bot_name === name)?.visited_at ?? null
  }

  return NextResponse.json({ visits })
}
