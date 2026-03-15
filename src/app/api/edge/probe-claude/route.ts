export const runtime = 'edge'

import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { runProbe } from '@/lib/citation/probe'

export async function POST(req: Request) {
  const { user_id, domain_id, brand_name, prompts } = await req.json()

  const citationRows = await runProbe('anthropic/claude-3.5-haiku', 'claude', prompts, brand_name, user_id, domain_id)

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { error } = await supabase.from('citations').insert(citationRows)
  if (error) console.error('probe-claude insert error:', error)

  return Response.json({ ok: true, count: citationRows.length })
}
