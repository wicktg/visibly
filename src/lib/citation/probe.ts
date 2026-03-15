const OPENROUTER_BASE = 'https://openrouter.ai/api/v1/chat/completions'

function getHeaders() {
  return {
    'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': 'https://visibly.ai',
    'X-Title': 'Visibly Citation Engine',
  }
}

const CITATION_SYSTEM = `Format your response as structured markdown:
- Use ## for top-level sections and ### for subsections. Never use a single #.
- **Bold** key terms, product names, metrics, findings, and actionable insights.
- Use - bullet lists for features, steps, issues, and recommendations. Never use "Term:\\n  description" or "Term:\\n item" style — always use ## headings and - bullets.
- Separate major sections with a --- horizontal rule.
- No introductory or concluding filler (e.g. "Sure, here's the answer", "I hope this helps").
- Your entire response MUST NOT exceed 250 words. Be concise but complete — every section must finish properly, never mid-sentence or mid-list.
- Return the complete response. Never truncate or cut off mid-section.`

const PARSER_SYSTEM = `You are a brand mention extractor. Return JSON only, no markdown, no explanation.
Schema: { "mentioned": boolean, "position": "first" | "top3" | "mentioned" | "not_found", "brands_cited": string[] }
Rules:
- "first": the brand is the very first product/tool mentioned
- "top3": brand appears in positions 2 or 3
- "mentioned": brand appears but not in top 3
- "not_found": brand is not mentioned at all
If the brand appears multiple times, count it once using the best position.`

async function orChat(model: string, messages: { role: string; content: string }[]): Promise<string> {
  const res = await fetch(OPENROUTER_BASE, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ model, messages, max_tokens: 400 }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`OpenRouter ${res.status}: ${err}`)
  }
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

async function parseResponse(rawResponse: string, brandName: string) {
  try {
    const content = await orChat('anthropic/claude-3.5-haiku', [
      { role: 'system', content: PARSER_SYSTEM },
      { role: 'user', content: `Brand to find: "${brandName}"\n\nAI response text:\n${rawResponse}` },
    ])
    const jsonMatch = content.match(/\{[\s\S]*?\}/)
    if (!jsonMatch) return { mentioned: false, position: 'not_found' }
    return JSON.parse(jsonMatch[0])
  } catch {
    return { mentioned: false, position: 'not_found' }
  }
}

export interface ProbePrompt {
  id: string
  text: string
}

export interface CitationRow {
  user_id: string
  domain_id: string
  prompt_id: string
  llm_name: string
  is_mentioned: boolean
  position: string
  raw_response: string | null
  checked_at: string
}

export async function runProbe(
  model: string,
  llmName: string,
  prompts: ProbePrompt[],
  brandName: string,
  userId: string,
  domainId: string
): Promise<CitationRow[]> {
  return Promise.all(
    prompts.map(async (prompt) => {
      try {
        const rawResponse = await orChat(model, [
          { role: 'system', content: CITATION_SYSTEM },
          { role: 'user', content: prompt.text },
        ])
        const parsed = await parseResponse(rawResponse, brandName)
        return {
          user_id: userId,
          domain_id: domainId,
          prompt_id: prompt.id,
          llm_name: llmName,
          is_mentioned: parsed.mentioned ?? false,
          position: parsed.position ?? 'not_found',
          raw_response: rawResponse,
          checked_at: new Date().toISOString(),
        }
      } catch (e) {
        console.error(`probe-${llmName} error for prompt "${prompt.text}":`, e)
        return {
          user_id: userId,
          domain_id: domainId,
          prompt_id: prompt.id,
          llm_name: llmName,
          is_mentioned: false,
          position: 'not_found',
          raw_response: null,
          checked_at: new Date().toISOString(),
        }
      }
    })
  )
}
