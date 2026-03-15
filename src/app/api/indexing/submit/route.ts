import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { domain_id, service } = await req.json()
  if (!domain_id || !service) return NextResponse.json({ error: 'domain_id and service required' }, { status: 400 })

  const { data: domain } = await supabase
    .from('domains')
    .select('domain')
    .eq('id', domain_id)
    .eq('user_id', user.id)
    .single()

  if (!domain) return NextResponse.json({ error: 'Domain not found' }, { status: 404 })

  const url = `https://${domain.domain}`
  const sitemapUrl = `${url}/sitemap.xml`
  const timestamp = new Date().toISOString()

  type SubmitResult = { service: string; endpoint: string; status: 'success' | 'failed'; timestamp: string; detail?: string }
  const results: SubmitResult[] = []

  async function trySubmit(name: string, endpoint: string, fetchFn: () => Promise<Response>): Promise<void> {
    try {
      const res = await fetchFn()
      results.push({ service: name, endpoint, status: res.ok || res.status === 202 ? 'success' : 'failed', timestamp, detail: `HTTP ${res.status}` })
    } catch (e: any) {
      results.push({ service: name, endpoint, status: 'failed', timestamp, detail: e?.message ?? 'Network error' })
    }
  }

  if (service === 'indexnow' || service === 'all') {
    const indexNowKey = process.env.INDEXNOW_KEY ?? 'visibly-indexnow-key'
    const body = { host: domain.domain, key: indexNowKey, urlList: [url] }
    await trySubmit('IndexNow', 'https://api.indexnow.org/indexnow', () =>
      fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      })
    )
    await trySubmit('Bing IndexNow', 'https://www.bing.com/indexnow', () =>
      fetch('https://www.bing.com/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, host: domain.domain }),
        signal: AbortSignal.timeout(10000),
      })
    )
  }

  if (service === 'brave' || service === 'all') {
    const indexNowKey = process.env.INDEXNOW_KEY ?? 'visibly-indexnow-key'
    await trySubmit('Brave Search', 'https://api.search.brave.com/indexnow', () =>
      fetch('https://api.search.brave.com/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ host: domain.domain, key: indexNowKey, urlList: [url] }),
        signal: AbortSignal.timeout(10000),
      })
    )
  }

  if (service === 'wayback' || service === 'all') {
    await trySubmit('Wayback Machine', `https://web.archive.org/save/${url}`, () =>
      fetch(`https://web.archive.org/save/${url}`, {
        method: 'GET',
        headers: { 'User-Agent': 'Visibly/1.0' },
        signal: AbortSignal.timeout(15000),
        redirect: 'follow',
      })
    )
    await trySubmit('Wayback Sitemap', `https://web.archive.org/save/${sitemapUrl}`, () =>
      fetch(`https://web.archive.org/save/${sitemapUrl}`, {
        method: 'GET',
        headers: { 'User-Agent': 'Visibly/1.0' },
        signal: AbortSignal.timeout(15000),
        redirect: 'follow',
      })
    )
  }

  return NextResponse.json({ results })
}
