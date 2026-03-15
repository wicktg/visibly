import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { runDomainHealthChecks } from '@/lib/citation/checks'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const domain_id = req.nextUrl.searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  const { data: domain } = await supabase
    .from('domains')
    .select('domain, brand_name')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  // Score history — last 90 days
  const ninetyDaysAgo = new Date()
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)

  const { data: scoreHistory } = await supabase
    .from('citation_scores')
    .select('score, week_start, breakdown')
    .eq('domain_id', domain_id)
    .gte('week_start', ninetyDaysAgo.toISOString().split('T')[0])
    .order('week_start', { ascending: true })

  const history = scoreHistory ?? []
  const latest = history[history.length - 1]
  const previous = history[history.length - 2]
  const score = latest?.score ?? 0
  const delta = latest && previous
    ? Math.round((Number(latest.score) - Number(previous.score)) * 10) / 10
    : 0
  const breakdown = latest?.breakdown ?? { chatgpt: 0, perplexity: 0, claude: 0, gemini: 0 }

  // Active prompt count
  const { data: promptRows } = await supabase
    .from('prompts')
    .select('id')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  const totalPrompts = promptRows?.length ?? 0

  // Last citation run timestamp
  const { data: lastCitation } = await supabase
    .from('citations')
    .select('checked_at')
    .eq('domain_id', domain_id)
    .order('checked_at', { ascending: false })
    .limit(1)
    .single()

  const lastChecked = lastCitation?.checked_at ?? null
  const nextRefresh = lastChecked
    ? new Date(new Date(lastChecked).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
    : null

  // Prompt-level breakdown
  const { data: prompts } = await supabase
    .from('prompts')
    .select('id, text')
    .eq('domain_id', domain_id)
    .eq('is_active', true)

  const promptBreakdown = await Promise.all(
    (prompts ?? []).map(async (p) => {
      const { data: citations } = await supabase
        .from('citations')
        .select('llm_name, position, raw_response, checked_at')
        .eq('prompt_id', p.id)
        .order('checked_at', { ascending: false })
        .limit(8)

      const llmMap: Record<string, { position: string; raw_response: string | null }> = {}
      ;['chatgpt', 'perplexity', 'claude', 'gemini'].forEach(llm => {
        const row = citations?.find(c => c.llm_name === llm)
        llmMap[llm] = {
          position: row?.position ?? 'not_found',
          raw_response: row?.raw_response ?? null,
        }
      })

      return { id: p.id, text: p.text, llms: llmMap }
    })
  )

  // Avg. Citation Rank per model
  const llmNames = ['chatgpt', 'perplexity', 'claude', 'gemini']
  const rankMap: Record<string, number> = { first: 1, top3: 2, mentioned: 3 }
  const avgRankByModel: Record<string, number | null> = {}

  await Promise.all(llmNames.map(async (llm) => {
    const { data: rows } = await supabase
      .from('citations')
      .select('position')
      .eq('domain_id', domain_id)
      .eq('llm_name', llm)
      .neq('position', 'not_found')

    if (!rows || rows.length === 0) {
      avgRankByModel[llm] = null
      return
    }

    const total = rows.reduce((sum, r) => sum + (rankMap[r.position] ?? 0), 0)
    avgRankByModel[llm] = Math.round((total / rows.length) * 10) / 10
  }))

  // Domain health checks
  const issues = await runDomainHealthChecks(domain.domain)

  return NextResponse.json({
    score,
    delta,
    breakdown,
    total_prompts: totalPrompts,
    history,
    issues,
    prompts: promptBreakdown,
    last_checked: lastChecked,
    next_refresh: nextRefresh,
    avg_rank: avgRankByModel,
  })
}
