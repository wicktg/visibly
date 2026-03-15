import { NextRequest, NextResponse } from 'next/server'
import { Receiver } from '@upstash/qstash'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { calculateAndStoreScore } from '@/lib/citation/score'

const PROBE_URLS = [
  '/api/edge/probe-chatgpt',
  '/api/edge/probe-perplexity',
  '/api/edge/probe-claude',
  '/api/edge/probe-gemini',
]

export async function POST(req: NextRequest) {
  // Verify QStash signature
  const receiver = new Receiver({
    currentSigningKey: process.env.QSTASH_CURRENT_SIGNING_KEY!,
    nextSigningKey: process.env.QSTASH_NEXT_SIGNING_KEY!,
  })

  const signature = req.headers.get('upstash-signature') ?? ''
  const body = await req.text()

  try {
    await receiver.verify({ signature, body })
  } catch {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
  }

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  let payload: { domain_id?: string; user_id?: string } = {}
  try { payload = JSON.parse(body) } catch {}

  let domainsQuery = supabase.from('domains').select('id, user_id, brand_name')
  if (payload.domain_id) {
    domainsQuery = domainsQuery.eq('id', payload.domain_id)
  }
  const { data: domains } = await domainsQuery

  if (!domains || domains.length === 0) {
    return NextResponse.json({ ok: true, message: 'No domains to probe' })
  }

  const weekStart = new Date().toISOString().split('T')[0]
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

  for (const domain of domains) {
    const { data: prompts } = await supabase
      .from('prompts')
      .select('id, text')
      .eq('domain_id', domain.id)
      .eq('is_active', true)

    if (!prompts || prompts.length === 0) continue

    const probePayload = {
      user_id: domain.user_id,
      domain_id: domain.id,
      brand_name: domain.brand_name ?? domain.id,
      prompts,
    }

    await Promise.all(
      PROBE_URLS.map(url =>
        fetch(`${baseUrl}${url}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(probePayload),
        })
      )
    )

    await calculateAndStoreScore(domain.user_id, domain.id, weekStart)
  }

  return NextResponse.json({ ok: true })
}
