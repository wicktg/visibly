import { createClient as createSupabaseClient } from '@supabase/supabase-js'

const WEIGHTS: Record<string, number> = {
  first: 1.0,
  top3: 0.7,
  mentioned: 0.4,
  not_found: 0.0,
}

interface CitationRow {
  prompt_id: string
  llm_name: string
  position: string
}

export async function calculateAndStoreScore(
  userId: string,
  domainId: string,
  weekStart: string
): Promise<number> {
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data: citations } = await supabase
    .from('citations')
    .select('prompt_id, llm_name, position')
    .eq('domain_id', domainId)
    .gte('checked_at', `${weekStart}T00:00:00.000Z`)

  if (!citations || citations.length === 0) return 0

  // Best position per prompt across all LLMs
  const byPrompt = new Map<string, Set<string>>()
  citations.forEach((c: CitationRow) => {
    if (!byPrompt.has(c.prompt_id)) byPrompt.set(c.prompt_id, new Set())
    byPrompt.get(c.prompt_id)!.add(c.position)
  })

  let total = 0
  byPrompt.forEach((positions) => {
    const best = ['first', 'top3', 'mentioned', 'not_found'].find(p => positions.has(p)) ?? 'not_found'
    total += WEIGHTS[best]
  })

  const score = Math.round((total / byPrompt.size) * 100 * 100) / 100

  // Per-LLM breakdown count
  const llms = ['chatgpt', 'perplexity', 'claude', 'gemini']
  const breakdown: Record<string, number> = {}
  llms.forEach(llm => {
    breakdown[llm] = citations.filter(
      (c: CitationRow) => c.llm_name === llm && c.position !== 'not_found'
    ).length
  })

  await supabase
    .from('citation_scores')
    .upsert(
      { user_id: userId, domain_id: domainId, score, week_start: weekStart, breakdown },
      { onConflict: 'domain_id,week_start' }
    )

  return score
}
