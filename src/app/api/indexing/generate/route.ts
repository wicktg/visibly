import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { openrouterChat } from '@/lib/openrouter'
import { analyzeDomain } from '@/lib/domain-analyzer'

const MODEL = 'google/gemini-3.1-flash-lite-preview'
const MAX_TOKENS = 2048

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain_id, file_type } = await req.json()
  if (!domain_id || !file_type)
    return NextResponse.json({ error: 'Missing fields' }, { status: 400 })

  const { data: domain } = await supabase
    .from('domains')
    .select('domain, brand_name')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  const { data: promptRows } = await supabase
    .from('prompts')
    .select('text')
    .eq('domain_id', domain_id)
    .eq('is_active', true)
    .limit(15)

  const topics = promptRows?.map(p => p.text).join('\n') || ''
  const today = new Date().toISOString().split('T')[0]

  let content = ''
  let filename = ''

  // ── robots.txt — standards-based template, no AI needed ───────────────────
  if (file_type === 'robots_txt') {
    filename = 'robots.txt'
    content = `User-agent: *
Allow: /

# AI Crawlers — explicitly allowed
User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: cohere-ai
Allow: /

# Sitemap
Sitemap: https://${domain.domain}/sitemap.xml`

  } else {
    // ── Crawl domain fresh for all AI-generated files ─────────────────────
    const ctx = await analyzeDomain(domain.domain)

    const contextBlock = `Domain: ${domain.domain}
Brand: ${domain.brand_name}
Live URL: ${ctx.fetchedUrl}
Page Title: ${ctx.title}
Meta Description: ${ctx.metaDesc}
OG Description: ${ctx.ogDesc}
Page Content (excerpt):
${ctx.bodyText}
AI-relevant topics (from prompt analysis):
${topics}`.trim()

    // ── llms.txt ────────────────────────────────────────────────────────────
    if (file_type === 'llms_txt') {
      filename = 'llms.txt'
      content = await openrouterChat(
        MODEL,
        [
          {
            role: 'system',
            content: `You are an expert at writing llms.txt files — a plain-text format that helps AI language models understand, cite, and recommend a website accurately.

OUTPUT RULES:
- Output ONLY the file content. No explanation, no preamble, no code fences.
- Use the exact structure below. Do not add or remove sections.
- Every claim must be grounded in the provided page content — do not invent products, features, or claims.
- Key Pages section: use real paths you can infer from the page content. Format: - [Page Name](https://domain.com/path): one-line description.

REQUIRED STRUCTURE:
# {Brand Name}
> {One sharp sentence: what this product does and for whom}

## About
{2-3 sentences. What the product is, who it serves, what problem it solves.}

## Products / Services
{Bullet list. Each item: "- Product Name: what it does"}

## Key Use Cases
{Bullet list of 4-6 real use cases buyers have}

## Target Audience
{1-2 sentences describing who uses this}

## Key Pages
{Bullet list of important pages with URLs and descriptions}`,
          },
          {
            role: 'user',
            content: `Generate an accurate llms.txt file using this real page data:\n\n${contextBlock}`,
          },
        ],
        MAX_TOKENS
      )

    // ── schema.json ─────────────────────────────────────────────────────────
    } else if (file_type === 'schema_json') {
      filename = 'schema.json'
      content = await openrouterChat(
        MODEL,
        [
          {
            role: 'system',
            content: `You are an expert at generating JSON-LD structured data for websites.

OUTPUT RULES:
- Output ONLY a valid JSON array containing two schema objects: Organization and WebSite.
- No code fences, no explanation, no markdown — raw JSON only.
- Every field must use real data from the provided page context. Do not invent URLs, phone numbers, or addresses.
- For sameAs: include only URLs you can reasonably infer. If unknown, use an empty array.
- Use schema.org vocabulary strictly.

REQUIRED SHAPE:
[
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "...",
    "url": "...",
    "description": "...",
    "sameAs": []
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "...",
    "url": "...",
    "description": "...",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://domain.com/?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  }
]`,
          },
          {
            role: 'user',
            content: `Generate accurate JSON-LD schema using this real page data:\n\n${contextBlock}`,
          },
        ],
        MAX_TOKENS
      )

    // ── sitemap.xml ─────────────────────────────────────────────────────────
    } else if (file_type === 'sitemap_xml') {
      filename = 'sitemap.xml'

      if (ctx.sitemapUrls.length > 0) {
        // Domain already has a real sitemap — use its URLs directly
        const urlEntries = ctx.sitemapUrls
          .map(url => `  <url>\n    <loc>${url}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`)
          .join('\n')

        content = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`
      } else {
        // No existing sitemap — use AI + nav links to suggest pages
        const navHint = ctx.navLinks.length > 0
          ? `Navigation links found on homepage:\n${ctx.navLinks.map(l => `- ${l}`).join('\n')}`
          : 'No navigation links detected.'

        const rawXml = await openrouterChat(
          MODEL,
          [
            {
              role: 'system',
              content: `You are an expert at generating sitemap.xml files for websites.

OUTPUT RULES:
- Output ONLY valid XML. No explanation, no preamble, no code fences.
- Use sitemap schema: xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
- Include homepage (priority 1.0) and all inferred key pages (priority 0.6–0.9).
- Use real paths from the navigation links provided. Do not invent paths.
- Marketing/product pages: changefreq monthly. Blog/news: weekly.
- lastmod: use today's date (${today}).
- Output 5–20 URLs maximum.`,
            },
            {
              role: 'user',
              content: `Generate a sitemap.xml for this website:\n\n${contextBlock}\n\n${navHint}`,
            },
          ],
          MAX_TOKENS
        )

        content = rawXml.trim().startsWith('<?xml')
          ? rawXml.trim()
          : `<?xml version="1.0" encoding="UTF-8"?>\n${rawXml.trim()}`
      }

    } else {
      return NextResponse.json({ error: 'Invalid file_type' }, { status: 400 })
    }
  }

  // ── Persist to Supabase ──────────────────────────────────────────────────
  const { data: newFile } = await supabase
    .from('generated_files')
    .insert({ user_id: user.id, domain_id, file_type, filename, content, status: 'active' })
    .select('id')
    .single()

  if (newFile) {
    await supabase
      .from('generated_files')
      .update({ status: 'superseded' })
      .eq('domain_id', domain_id)
      .eq('file_type', file_type)
      .eq('status', 'active')
      .neq('id', newFile.id)
  }

  return NextResponse.json({ content, filename, file_type })
}
