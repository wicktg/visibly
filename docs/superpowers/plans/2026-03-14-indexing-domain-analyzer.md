# Indexing Domain Analyzer Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the stub file generator with a real domain-crawling pipeline that fetches the live site, extracts rich context, and uses `google/gemini-3.1-flash-lite-preview` to produce accurate, immediately deployable AI-ready files.

**Architecture:** On each per-file Generate click, the API route crawls the domain fresh, builds a context object from HTML (title, meta, body, nav links, existing sitemap URLs), then passes that context to Gemini with a tightly-engineered per-file prompt. `robots.txt` is template-only — no AI call. Shared crawl logic lives in `src/lib/domain-analyzer.ts` so both the domain-add flow and the file generator use the same extractor.

**Tech Stack:** Next.js 15 API routes, OpenRouter (`google/gemini-3.1-flash-lite-preview`), Supabase (read domain + prompts), TypeScript.

---

## File Map

| Action | Path | Responsibility |
|--------|------|----------------|
| **Create** | `src/lib/domain-analyzer.ts` | `fetchDomainHtml`, `extractPageContent`, `extractNavLinks`, `fetchExistingSitemapUrls` |
| **Modify** | `src/lib/openrouter.ts` | Add optional `maxTokens` param (default 1024, override to 2048 for file gen) |
| **Modify** | `src/app/api/indexing/generate/route.ts` | Use domain-analyzer, swap model, rewrite all prompts |
| **Modify** | `src/app/api/domains/route.ts` | Import `fetchDomainHtml` + `extractPageContent` from domain-analyzer (DRY) |

---

## Chunk 1: Shared Domain Analyzer

### Task 1: Create `src/lib/domain-analyzer.ts`

**Files:**
- Create: `src/lib/domain-analyzer.ts`

- [ ] **Step 1: Write the file**

```typescript
// src/lib/domain-analyzer.ts

export interface DomainContext {
  fetchedUrl: string
  title: string
  metaDesc: string
  ogDesc: string
  ogTitle: string
  bodyText: string        // stripped, max 3000 chars
  navLinks: string[]      // href values found in <nav> or <header> <a> tags
  sitemapUrls: string[]   // URLs from existing /sitemap.xml (max 50), empty if none
}

// ─── HTML fetch (tries https, https://www., http://) ──────────────────────────
export async function fetchDomainHtml(
  domain: string
): Promise<{ html: string; fetchedUrl: string } | null> {
  const urls = [
    `https://${domain}`,
    `https://www.${domain}`,
    `http://${domain}`,
  ]
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        signal: AbortSignal.timeout(10000),
        redirect: 'follow',
      })
      if (res.ok) return { html: await res.text(), fetchedUrl: url }
    } catch {
      // try next
    }
  }
  return null
}

// ─── Extract structured content from raw HTML ─────────────────────────────────
export function extractPageContent(html: string): {
  title: string
  metaDesc: string
  ogDesc: string
  ogTitle: string
  bodyText: string
} {
  const title =
    html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() ?? ''
  const metaDesc =
    html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i
    )?.[1] ?? ''
  const ogDesc =
    html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
    )?.[1] ?? ''
  const ogTitle =
    html.match(
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
    )?.[1] ?? ''

  const bodyText = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 3000)

  return { title, metaDesc, ogDesc, ogTitle, bodyText }
}

// ─── Extract nav/header links (used for sitemap suggestion) ───────────────────
export function extractNavLinks(html: string, baseUrl: string): string[] {
  // Pull <a href="..."> from nav + header blocks
  const navBlock =
    html.match(/<(?:nav|header)[\s\S]*?<\/(?:nav|header)>/gi)?.join(' ') ?? ''
  const allHrefs = [...navBlock.matchAll(/href=["']([^"'#?]+)["']/gi)]
    .map(m => m[1].trim())
    .filter(h => h && !h.startsWith('javascript') && !h.startsWith('mailto'))

  const base = new URL(baseUrl)
  const absolute = allHrefs
    .map(h => {
      try {
        const u = new URL(h, base.origin)
        // same-origin only
        if (u.origin !== base.origin) return null
        return u.pathname
      } catch {
        return null
      }
    })
    .filter((p): p is string => !!p && p !== '/')

  // deduplicate
  return [...new Set(absolute)].slice(0, 20)
}

// ─── Fetch existing sitemap URLs (if any) ─────────────────────────────────────
export async function fetchExistingSitemapUrls(
  domain: string
): Promise<string[]> {
  try {
    const res = await fetch(`https://${domain}/sitemap.xml`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return []
    const xml = await res.text()
    return [...xml.matchAll(/<loc>(.*?)<\/loc>/gs)]
      .map(m => m[1].trim())
      .slice(0, 50)
  } catch {
    return []
  }
}

// ─── Full domain analysis (single entry point) ────────────────────────────────
export async function analyzeDomain(domain: string): Promise<DomainContext> {
  const [fetched, sitemapUrls] = await Promise.all([
    fetchDomainHtml(domain),
    fetchExistingSitemapUrls(domain),
  ])

  if (!fetched) {
    return {
      fetchedUrl: `https://${domain}`,
      title: '',
      metaDesc: '',
      ogDesc: '',
      ogTitle: '',
      bodyText: '',
      navLinks: [],
      sitemapUrls,
    }
  }

  const { title, metaDesc, ogDesc, ogTitle, bodyText } = extractPageContent(
    fetched.html
  )
  const navLinks = extractNavLinks(fetched.html, fetched.fetchedUrl)

  return {
    fetchedUrl: fetched.fetchedUrl,
    title,
    metaDesc,
    ogDesc,
    ogTitle,
    bodyText,
    navLinks,
    sitemapUrls,
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd d:\test.design.4\visibly-next && npx tsc --noEmit
```
Expected: no errors related to `domain-analyzer.ts`

---

### Task 2: Refactor `src/app/api/domains/route.ts` to import from domain-analyzer

**Files:**
- Modify: `src/app/api/domains/route.ts`

- [ ] **Step 1: Replace inline functions with imports**

Remove the `extractPageContent` and `fetchDomainHtml` function bodies from `domains/route.ts` and replace with imports:

```typescript
// At top of file, replace the two inline function definitions with:
import { fetchDomainHtml, extractPageContent } from '@/lib/domain-analyzer'
```

The rest of the file stays identical — `fetchDomainHtml` and `extractPageContent` are called the same way.

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd d:\test.design.4\visibly-next && npx tsc --noEmit
```
Expected: no errors

---

## Chunk 2: OpenRouter max_tokens Override

### Task 3: Make `max_tokens` configurable in `src/lib/openrouter.ts`

**Files:**
- Modify: `src/lib/openrouter.ts`

- [ ] **Step 1: Add optional maxTokens parameter**

```typescript
export async function openrouterChat(
  model: string,
  messages: Message[],
  maxTokens = 1024          // ← add this param with default
): Promise<string> {
  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://visibly.ai',
      'X-Title': 'Visibly Citation Engine',
    },
    body: JSON.stringify({ model, messages, max_tokens: maxTokens }),  // ← use param
  })
  // ... rest unchanged
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd d:\test.design.4\visibly-next && npx tsc --noEmit
```
Expected: no errors. All existing callers that omit `maxTokens` still get 1024.

---

## Chunk 3: Rewrite Generate Route

### Task 4: Rewrite `src/app/api/indexing/generate/route.ts`

**Files:**
- Modify: `src/app/api/indexing/generate/route.ts`

This is the core task. Full replacement:

- [ ] **Step 1: Write the new route**

```typescript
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

  // Fetch live prompts for topic context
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

  // ── robots.txt — no AI, pure standards-based template ─────────────────────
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
    // ── All other files: crawl domain first ─────────────────────────────────
    const ctx = await analyzeDomain(domain.domain)

    const contextBlock = `
Domain: ${domain.domain}
Brand: ${domain.brand_name}
Live URL: ${ctx.fetchedUrl}
Page Title: ${ctx.title}
Meta Description: ${ctx.metaDesc}
OG Description: ${ctx.ogDesc}
Page Content (excerpt):
${ctx.bodyText}
AI-relevant topics (from prompt analysis):
${topics}`.trim()

    // ── llms.txt ─────────────────────────────────────────────────────────────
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

    // ── schema.json ──────────────────────────────────────────────────────────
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
- For sameAs: include only URLs you can reasonably infer (e.g. common social profiles for well-known brands). If unknown, use an empty array.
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

    // ── sitemap.xml ──────────────────────────────────────────────────────────
    } else if (file_type === 'sitemap_xml') {
      filename = 'sitemap.xml'

      if (ctx.sitemapUrls.length > 0) {
        // Domain already has a real sitemap — use its URLs directly
        const urlEntries = ctx.sitemapUrls
          .map(
            url => `  <url>
    <loc>${url}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>`
          )
          .join('\n')

        content = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`
      } else {
        // No existing sitemap — use AI + nav links to suggest pages
        const navHint =
          ctx.navLinks.length > 0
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
- Use the sitemap 0.9 schema: xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
- Include homepage (priority 1.0) and all inferred key pages (priority 0.6–0.9).
- Use real paths from the navigation links provided. Do not invent paths.
- If a path looks like a marketing/product page, set changefreq monthly. Blog/news: weekly.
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

        // Ensure it starts with XML declaration
        content = rawXml.trim().startsWith('<?xml')
          ? rawXml.trim()
          : `<?xml version="1.0" encoding="UTF-8"?>\n${rawXml.trim()}`
      }

    } else {
      return NextResponse.json({ error: 'Invalid file_type' }, { status: 400 })
    }
  }

  // ── Persist to Supabase ────────────────────────────────────────────────────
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
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd d:\test.design.4\visibly-next && npx tsc --noEmit
```
Expected: no errors

- [ ] **Step 3: Commit**

```bash
cd d:\test.design.4\visibly-next
git add src/lib/domain-analyzer.ts src/lib/openrouter.ts src/app/api/indexing/generate/route.ts src/app/api/domains/route.ts
git commit -m "feat: domain-crawling file generator with Gemini prompts"
```

---

## Manual Test Checklist

After starting dev server (`npm run dev`):

- [ ] Go to Dashboard → Technical → Indexing
- [ ] Select a domain (e.g. `getjobber.com`)
- [ ] Click **Generate** on `llms.txt` → wait ~5s → content appears, mentions real brand info from their live site
- [ ] Click **Generate** on `schema.json` → valid JSON array with Organization + WebSite schemas
- [ ] Click **Generate** on `sitemap.xml` → if getjobber.com has a sitemap, real URLs appear; if not, AI-suggested paths from nav
- [ ] Click **Generate** on `robots.txt` → template output, no AI call (fast)
- [ ] Click **Copy** on any file → clipboard receives full content
- [ ] Click **Download** on any file → file saves with correct filename
- [ ] Click **Regenerate** on llms.txt → new version appears in File History as active, old one as superseded
