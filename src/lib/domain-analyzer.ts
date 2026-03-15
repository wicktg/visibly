import { XMLParser } from 'fast-xml-parser'

export interface DomainContext {
  fetchedUrl: string
  title: string
  metaDesc: string
  ogDesc: string
  ogTitle: string
  bodyText: string      // stripped, max 3000 chars
  navLinks: string[]    // same-origin paths from nav/header anchors
  sitemapUrls: string[] // URLs from existing /sitemap.xml (max 50), empty if none
}

// ─── HTML fetch ───────────────────────────────────────────────────────────────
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

// ─── Extract nav/header links ─────────────────────────────────────────────────
export function extractNavLinks(html: string, baseUrl: string): string[] {
  const navBlock =
    html.match(/<(?:nav|header)[\s\S]*?<\/(?:nav|header)>/gi)?.join(' ') ?? ''
  const allHrefs = [...navBlock.matchAll(/href=["']([^"'#?]+)["']/gi)].map(
    m => m[1].trim()
  )

  const base = new URL(baseUrl)
  const paths = allHrefs
    .map(h => {
      try {
        const u = new URL(h, base.origin)
        if (u.origin !== base.origin) return null
        return u.pathname
      } catch {
        return null
      }
    })
    .filter((p): p is string => !!p && p !== '/')

  return [...new Set(paths)].slice(0, 20)
}

// ─── Parse Sitemap: directives from robots.txt content ───────────────────────
export function parseSitemapDirectives(robotsTxt: string): string[] {
  return robotsTxt
    .split('\n')
    .map(l => l.trim())
    .filter(l => /^sitemap:/i.test(l))
    .map(l => l.replace(/^sitemap:\s*/i, '').trim())
    .filter(Boolean)
}

// ─── Decompress .gz response body if needed ───────────────────────────────────
async function readBody(res: Response): Promise<string> {
  const buf = Buffer.from(await res.arrayBuffer())
  const isGzip =
    res.headers.get('content-encoding') === 'gzip' ||
    res.url.endsWith('.gz') ||
    (buf[0] === 0x1f && buf[1] === 0x8b) // gzip magic bytes
  if (isGzip) {
    const { gunzipSync } = await import('zlib')
    return gunzipSync(buf).toString('utf-8')
  }
  return buf.toString('utf-8')
}

// ─── Parse XML into a JS object (fast-xml-parser) ────────────────────────────
function parseXml(xml: string): Record<string, unknown> {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
  try {
    return parser.parse(xml)
  } catch {
    return {}
  }
}

export interface SitemapEntry {
  url: string
  lastmod: string | null
}

// ─── Extract entries from a parsed urlset or sitemapindex ─────────────────────
function extractEntries(
  parsed: Record<string, unknown>
): { locs: SitemapEntry[]; isIndex: boolean } {
  const toArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : v != null ? [v] : [])
  const str = (v: unknown): string | null =>
    v != null && String(v).trim() ? String(v).trim() : null

  // urlset → page entries with optional lastmod
  const urlset = parsed['urlset'] as Record<string, unknown> | undefined
  if (urlset) {
    const locs = toArr(urlset['url'])
      .map(u => {
        const entry = u as Record<string, unknown>
        const loc = str(entry['loc'])
        return loc ? { url: loc, lastmod: str(entry['lastmod']) } : null
      })
      .filter((e): e is SitemapEntry => e !== null)
    return { locs, isIndex: false }
  }

  // sitemapindex → child sitemap URLs
  const idx = parsed['sitemapindex'] as Record<string, unknown> | undefined
  if (idx) {
    const locs = toArr(idx['sitemap'])
      .map(s => {
        const entry = s as Record<string, unknown>
        const loc = str(entry['loc'])
        return loc ? { url: loc, lastmod: str(entry['lastmod']) } : null
      })
      .filter((e): e is SitemapEntry => e !== null)
    return { locs, isIndex: true }
  }

  return { locs: [], isIndex: false }
}

// ─── USP-equivalent: fetch + parse one sitemap URL, recurse into indexes ─────
async function resolveSitemapUrl(
  url: string,
  seen: Set<string>,
  depth: number
): Promise<SitemapEntry[]> {
  if (depth > 5 || seen.has(url)) return []
  seen.add(url)

  const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip, deflate' },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
    })
    if (!res.ok || res.status >= 400) return []

    const text = await readBody(res)
    const parsed = parseXml(text)
    const { locs, isIndex } = extractEntries(parsed)

    if (locs.length === 0) return []

    // sitemapindex: recurse into all child sitemaps
    if (isIndex) {
      const pageEntries: SitemapEntry[] = []
      for (const child of locs) {
        const childPages = await resolveSitemapUrl(child.url, seen, depth + 1)
        pageEntries.push(...childPages)
        if (pageEntries.length >= 50000) break
      }
      return pageEntries
    }

    // urlset: these are page entries — return directly
    return locs
  } catch {
    return []
  }
}

// ─── Call crawl4ai microservice (bypasses Cloudflare / JS challenges) ─────────
const CRAWLER_URL = process.env.SITEMAP_CRAWLER_URL ?? 'http://localhost:8789'

async function fetchViaCrawler(domain: string): Promise<SitemapEntry[] | null> {
  try {
    const res = await fetch(`${CRAWLER_URL}/parse-sitemap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain }),
      signal: AbortSignal.timeout(120000), // browser crawl can take time
    })
    if (!res.ok) return null
    const data = await res.json() as { pages: SitemapEntry[]; total: number }
    return data.pages ?? null
  } catch {
    return null // service not running — fall back to Node fetch
  }
}

// ─── Sitemap discovery: crawl4ai first, Node fetch as fallback ─────────────
export async function fetchExistingSitemapUrls(domain: string): Promise<SitemapEntry[]> {
  // Primary: crawl4ai microservice (bypasses bot protection)
  const crawlerEntries = await fetchViaCrawler(domain)
  if (crawlerEntries && crawlerEntries.length > 0) return crawlerEntries

  // Fallback: direct Node fetch (works for unprotected sites)
  const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
  const seen = new Set<string>()

  // 1. Parse robots.txt for Sitemap: directives
  const robotsSitemaps: string[] = []
  try {
    const robotsRes = await fetch(`https://${domain}/robots.txt`, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(6000),
      redirect: 'follow',
    })
    if (robotsRes.ok && robotsRes.status < 400) {
      const robotsTxt = await robotsRes.text()
      robotsSitemaps.push(...parseSitemapDirectives(robotsTxt))
    }
  } catch {
    // robots.txt unavailable — fall through to common paths
  }

  // 2. Candidates: robots.txt directives first, then common fallback paths
  const fallbackPaths = [
    '/sitemap.xml',
    '/sitemap.xml.gz',
    '/sitemap_index.xml',
    '/sitemap-index.xml',
    '/sitemap/',
    '/sitemap',
  ]
  const fallbackUrls = fallbackPaths.map(p => `https://${domain}${p}`)
  const candidates = [
    ...robotsSitemaps,
    ...fallbackUrls.filter(u => !robotsSitemaps.includes(u)),
  ]

  // 3. Try each candidate — stop at first one that yields entries
  for (const candidate of candidates) {
    if (seen.has(candidate)) continue
    const entries = await resolveSitemapUrl(candidate, seen, 0)
    if (entries.length > 0) {
      const seen2 = new Set<string>()
      return entries.filter(e => {
        if (seen2.has(e.url)) return false
        seen2.add(e.url)
        return true
      }).slice(0, 50000)
    }
  }

  return []
}

// ─── Full domain analysis (single entry point) ────────────────────────────────
export async function analyzeDomain(domain: string): Promise<DomainContext> {
  const [fetched, sitemapEntries] = await Promise.all([
    fetchDomainHtml(domain),
    fetchExistingSitemapUrls(domain),
  ])
  const sitemapUrls = sitemapEntries.map(e => e.url)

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

  const { title, metaDesc, ogDesc, ogTitle, bodyText } = extractPageContent(fetched.html)
  const navLinks = extractNavLinks(fetched.html, fetched.fetchedUrl)

  return { fetchedUrl: fetched.fetchedUrl, title, metaDesc, ogDesc, ogTitle, bodyText, navLinks, sitemapUrls }
}
