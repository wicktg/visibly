import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { openrouterChat } from '@/lib/openrouter'
import { fetchDomainHtml, extractPageContent as extractContent } from '@/lib/domain-analyzer'

function extractPageContent(html: string): string {
  const { title, ogTitle, metaDesc, ogDesc, bodyText } = extractContent(html)
  return [
    title      ? `Title: ${title}` : '',
    ogTitle    ? `OG Title: ${ogTitle}` : '',
    metaDesc   ? `Meta Description: ${metaDesc}` : '',
    ogDesc     ? `OG Description: ${ogDesc}` : '',
    bodyText   ? `Page Content:\n${bodyText}` : '',
  ].filter(Boolean).join('\n\n')
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain } = await req.json()
  if (!domain) return NextResponse.json({ error: 'domain required' }, { status: 400 })

  const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim()

  let pageText = ''
  const fetched = await fetchDomainHtml(cleanDomain)
  if (fetched) {
    pageText = extractPageContent(fetched.html)
  } else {
    // Fallback: let the model work with just the domain name
    pageText = `Domain: ${cleanDomain}`
  }

  const content = await openrouterChat('openai/gpt-4o-mini', [
    {
      role: 'system',
      content: `You are a search intent analyst specializing in AI citation research.

Given a website's homepage text, your job is to:
1. Identify the brand name
2. Understand the product category, niche, core use cases, and problems it solves
3. Generate exactly 15 realistic prompts a user would type into ChatGPT, Perplexity, or Claude

Rules for prompt generation:
- Prompts must be niche-aware but NOT brand-specific. Never include the brand name or domain in a prompt.
- Write prompts as a real buyer or user would ask them — action-oriented, natural language
- Cover the full buyer journey: awareness ("what is the best X"), comparison ("X vs Y"), feature-specific ("tool that does X with Y"), problem-first ("how do I solve X"), and workflow ("best way to do X for Y use case")
- Vary the phrasing — mix questions, statements, and searches
- Keep each prompt between 5 and 12 words
- Focus on the category and problems solved, not the brand itself

Return valid JSON only, no markdown. Format: { "brand_name": "...", "prompts": ["...","...",...] }`,
    },
    {
      role: 'user',
      content: `Analyze this homepage from ${cleanDomain} and generate prompts:\n\n${pageText}`,
    },
  ])

  let parsed: { brand_name: string; prompts: string[] }
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : content)
  } catch {
    return NextResponse.json({ error: 'Failed to parse AI response' }, { status: 500 })
  }

  const { data: savedDomain, error: domainError } = await supabase
    .from('domains')
    .insert({ user_id: user.id, domain: cleanDomain, brand_name: parsed.brand_name })
    .select()
    .single()

  if (domainError) return NextResponse.json({ error: domainError.message }, { status: 500 })

  return NextResponse.json({
    domain_id: savedDomain.id,
    brand_name: parsed.brand_name,
    prompts: parsed.prompts.slice(0, 15),
  })
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('domains')
    .select('id, domain, brand_name, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ domains: data })
}
