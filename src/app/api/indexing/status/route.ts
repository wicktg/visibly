import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { parseSitemapDirectives, fetchExistingSitemapUrls, type SitemapEntry } from '@/lib/domain-analyzer'
import robotsParser from 'robots-parser'

export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const domain_id = searchParams.get('domain_id')
  if (!domain_id) return NextResponse.json({ error: 'domain_id required' }, { status: 400 })

  const { data: domain } = await supabase
    .from('domains')
    .select('domain, brand_name')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  const base = `https://${domain.domain}`
  const results: Record<string, any> = {}

  const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'

  // Fetch llms.txt and robots.txt in parallel
  await Promise.all([
    { key: 'llms_txt', url: `${base}/llms.txt` },
    { key: 'robots_txt', url: `${base}/robots.txt` },
  ].map(async ({ key, url }) => {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      })
      results[key] = { exists: res.ok && res.status < 400, status: res.status, url }
      if (key === 'robots_txt' && res.ok && res.status < 400) {
        results[key].content = (await res.text()).slice(0, 3000)
      }
    } catch {
      results[key] = { exists: false, status: null, url }
    }
  }))

  // Parse AI bot access from robots.txt content
  const bots = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'ChatGPT-User', 'anthropic-ai', 'cohere-ai', 'ia_archiver']
  const robotsAnalysis: Record<string, 'allowed' | 'blocked' | 'unknown'> = {}

  if (results.robots_txt?.content) {
    const robots = robotsParser(`${base}/robots.txt`, results.robots_txt.content)
    for (const bot of bots) {
      const allowed = robots.isAllowed('/', bot)
      // isAllowed: false = explicitly Disallowed, true = explicitly Allowed,
      // undefined = no matching rule (robots.txt spec default = allow)
      robotsAnalysis[bot] = allowed === false ? 'blocked' : 'allowed'
    }
  } else {
    // No content: file exists but unreadable = unknown; doesn't exist = implicitly allowed
    for (const bot of bots) {
      robotsAnalysis[bot] = results.robots_txt?.exists ? 'allowed' : 'unknown'
    }
  }

  // Discover sitemap: check robots.txt directives first, then fallback paths
  const robotsSitemaps = results.robots_txt?.content
    ? parseSitemapDirectives(results.robots_txt.content)
    : []

  const fallbackPaths = ['/sitemap.xml', '/sitemap_index.xml', '/sitemap-index.xml', '/sitemap']
  const fallbackUrls = fallbackPaths.map(p => `${base}${p}`)
  const sitemapCandidates = [
    ...robotsSitemaps,
    ...fallbackUrls.filter(u => !robotsSitemaps.includes(u)),
  ]

  // robots.txt Sitemap: directive is authoritative — trust it even if we can't fetch the file
  results['sitemap'] = robotsSitemaps.length > 0
    ? { exists: true, status: null, url: robotsSitemaps[0] }
    : { exists: false, status: null, url: `${base}/sitemap.xml` }

  // Try to confirm with a live fetch (gets us the status code + content)
  for (const candidate of sitemapCandidates) {
    try {
      const res = await fetch(candidate, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(8000),
        redirect: 'follow',
      })
      if (res.ok && res.status < 400) {
        results['sitemap'] = { exists: true, status: res.status, url: candidate }
        break
      }
    } catch {
      continue
    }
  }

  // Fetch all indexed pages via USP-equivalent recursive discovery
  let indexedPages: { url: string; lastmod: string | null; status: string }[] = []
  if (results.sitemap.exists) {
    try {
      const entries: SitemapEntry[] = await fetchExistingSitemapUrls(domain.domain)
      if (entries.length > 0) {
        indexedPages = entries.map(e => ({ url: e.url, lastmod: e.lastmod, status: 'indexed' }))
        results.sitemap.page_count = entries.length
      }
      // If entries is empty (e.g. bot-protected), page_count stays undefined
    } catch {
      // page_count stays undefined — sitemap exists but content inaccessible
    }
  }

  return NextResponse.json({
    domain: domain.domain,
    brand_name: domain.brand_name,
    sitemap: results.sitemap,
    llms_txt: results.llms_txt,
    robots_txt: results.robots_txt,
    robots_crawlers: robotsAnalysis,
    indexed_pages: indexedPages,
  })
}
