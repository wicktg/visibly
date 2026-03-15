import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { calculateAndStoreScore } from '@/lib/citation/score'
import { runProbe } from '@/lib/citation/probe'

export const maxDuration = 300 // 5 min — 4×15 parallel LLM calls

const PROBERS: Array<{ model: string; llmName: string }> = [
  { model: 'openai/gpt-4o-mini',        llmName: 'chatgpt' },
  { model: 'perplexity/sonar',           llmName: 'perplexity' },
  { model: 'anthropic/claude-3.5-haiku', llmName: 'claude' },
  { model: 'google/gemini-2.5-flash',    llmName: 'gemini' },
]

export async function POST(req: NextRequest) {
  const internalKey = req.headers.get('x-internal-key')
  if (internalKey !== (process.env.INTERNAL_API_KEY ?? 'dev')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { domain_id, user_id } = await req.json()

  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: domain } = await supabase
    .from('domains')
    .select('id, user_id, brand_name')
    .eq('id', domain_id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  const { data: prompts } = await supabase
    .from('prompts')
    .select('id, text')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  if (!prompts || prompts.length === 0) {
    return NextResponse.json({ error: 'No prompts found' }, { status: 400 })
  }

  const brandName = domain.brand_name ?? domain_id

  // Run all 4 probers in parallel — no HTTP, direct function calls
  const allRows = (
    await Promise.all(
      PROBERS.map(({ model, llmName }) =>
        runProbe(model, llmName, prompts, brandName, user_id, domain_id)
      )
    )
  ).flat()

  const { error: insertError } = await supabase.from('citations').insert(allRows)
  if (insertError) console.error('run-internal insert error:', insertError)

  const weekStart = new Date().toISOString().split('T')[0]
  await calculateAndStoreScore(user_id, domain_id, weekStart)

  return NextResponse.json({ ok: true, count: allRows.length })
}
