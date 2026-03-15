import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { normaliseBotUA } from '@/lib/bot-patterns'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ domain_id: string }> }
) {
  const { domain_id } = await params
  const ua = req.headers.get('user-agent') ?? ''

  // Reject non-bot UAs immediately — no DB write
  const botName = normaliseBotUA(ua)
  if (!botName) return new NextResponse(null, { status: 204 })

  // Validate domain_id is a real UUID — prevents spam writes for garbage IDs.
  // Uses service-role client because this endpoint has no session cookie.
  const supabase = createAdminClient()
  const { data: domain } = await supabase
    .from('domains')
    .select('id')
    .eq('id', domain_id)
    .single()

  if (!domain) return new NextResponse(null, { status: 204 })

  // Extract path from Referer header if present, else null
  const referer = req.headers.get('referer')
  let path: string | null = null
  if (referer) {
    try { path = new URL(referer).pathname } catch { /* ignore */ }
  }

  await supabase.from('bot_visits').insert({
    domain_id,
    bot_name: botName,
    user_agent: ua,
    path,
  })

  return new NextResponse(null, { status: 204 })
}
