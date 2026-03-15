'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

// ─── Types ─────────────────────────────────────────────────────────────────
interface SitemapInfo { exists: boolean; page_count?: number; url: string }
interface FileInfo { exists: boolean; url: string }
interface StatusData {
  domain: string
  brand_name: string
  sitemap: SitemapInfo
  llms_txt: FileInfo
  robots_txt: FileInfo
  robots_crawlers: Record<string, 'allowed' | 'blocked' | 'unknown'>
  indexed_pages: { url: string; lastmod: string | null; status: string }[]
}

type Severity = 'critical' | 'warning' | 'attention' | 'fixed'
interface ErrorEntry {
  id: string
  severity: Severity
  title: string
  impact: string
  impactPts: number
  detected: string
  fixAction?: string
  fixed?: boolean
  fixedAt?: string
}

// ─── Strict monochrome palette ──────────────────────────────────────────────
const M = {
  ink:    '#111827',
  dark:   '#374151',
  mid:    '#6b7280',
  muted:  '#9ca3af',
  line:   '#e5e7eb',
  soft:   '#f3f4f6',
  paper:  '#f9fafb',
  white:  '#ffffff',
}

const ALL_BOTS = [
  { name: 'GPTBot',           company: 'OpenAI' },
  { name: 'ClaudeBot',        company: 'Anthropic' },
  { name: 'PerplexityBot',    company: 'Perplexity' },
  { name: 'Google-Extended',  company: 'Google' },
  { name: 'ChatGPT-User',     company: 'OpenAI' },
  { name: 'anthropic-ai',     company: 'Anthropic' },
  { name: 'cohere-ai',        company: 'Cohere' },
  { name: 'ia_archiver',      company: 'Internet Archive' },
]

// ─── Doodle / hand-drawn SVG icons ────────────────────────────────────────
// Thick strokes, rounded linecaps, slightly imperfect bezier curves — Excalidraw style
const Doodle = {
  check: (sz = 13, color = M.dark) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 8 C3 10.5 4 12 5 12 C6.5 12 8 9 12.5 2" />
    </svg>
  ),
  cross: (sz = 13, color = M.dark) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round">
      <path d="M2.5 2.5 L11.5 11.5 M11.5 2.5 L2.5 11.5" />
    </svg>
  ),
  dash: (sz = 13, color = M.muted) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round">
      <path d="M3 7 Q7 5.5 11 7" />
    </svg>
  ),
  bang: (sz = 13, color = M.dark) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round">
      <path d="M7 2.5 Q7.1 5 7 8.5" />
      <circle cx="7" cy="11.5" r="0.8" fill={color} stroke="none" />
    </svg>
  ),
  warn: (sz = 13, color = M.mid) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 1.5 C8.5 4 11.5 9 12.5 11.5 C11 11.8 3 11.8 1.5 11.5 C2.5 9 5.5 4 7 1.5Z" />
      <path d="M7 5.5 Q7.1 7.5 7 8.8" />
    </svg>
  ),
  resolved: (sz = 13, color = M.mid) => (
    <svg width={sz} height={sz} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 8 C3 10.5 4 12 5 12 C6.5 12 8 9 12.5 2" />
    </svg>
  ),
}

type BotStatus = 'allowed' | 'blocked' | 'unknown'

const PILL_COLORS = {
  allowed: { fg: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  blocked: { fg: '#dc2626', bg: '#fff7f7', border: '#fecaca' },
  unknown: { fg: '#d97706', bg: '#fffbeb', border: '#fef08a' },
}

function StatusPill({ s }: { s: BotStatus }) {
  const c = PILL_COLORS[s]
  const icon = s === 'allowed' ? Doodle.check(10, c.fg) : s === 'blocked' ? Doodle.cross(10, c.fg) : Doodle.dash(10, c.fg)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600, color: c.fg, background: c.bg, border: `1.5px solid ${c.border}`, borderRadius: 20, padding: '2px 8px' }}>
      {icon}
      {s === 'allowed' ? 'Allowed' : s === 'blocked' ? 'Blocked' : 'Unknown'}
    </span>
  )
}

function SeverityMark({ s }: { s: Severity }) {
  if (s === 'fixed')    return <span style={{ display: 'flex', alignItems: 'center' }}>{Doodle.resolved(12, '#16a34a')}</span>
  if (s === 'critical') return <span style={{ display: 'flex', alignItems: 'center' }}>{Doodle.bang(12, '#dc2626')}</span>
  if (s === 'warning')  return <span style={{ display: 'flex', alignItems: 'center' }}>{Doodle.warn(12, '#d97706')}</span>
  return (
    <svg width={12} height={12} viewBox="0 0 14 14" fill="none" stroke="#d97706" strokeWidth="2.8" strokeLinecap="round">
      <circle cx="7" cy="7" r="3.5" />
    </svg>
  )
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1)  return 'Just now'
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr ago`
  return `${Math.floor(h / 24)}d ago`
}

// ─── Animated score counter — colored by tier ─────────────────────────────
function AnimatedScore({ target }: { target: number }) {
  const [val, setVal] = useState(0)
  useEffect(() => {
    let start = 0
    const step = Math.ceil(target / 40)
    const t = setInterval(() => {
      start = Math.min(start + step, target)
      setVal(start)
      if (start >= target) clearInterval(t)
    }, 25)
    return () => clearInterval(t)
  }, [target])
  return <span style={{ fontSize: 28, fontWeight: 700, color: scoreColor(target), lineHeight: 1 }}>{val}</span>
}

// ─── Score color by tier ───────────────────────────────────────────────────
function scoreColor(pct: number) {
  if (pct >= 70) return '#16a34a'
  if (pct >= 40) return '#d97706'
  return '#dc2626'
}

// ─── Doodle-hatched progress bar ───────────────────────────────────────────
// Uses a CSS repeating-gradient for diagonal sketch texture matching the SVG stroke aesthetic
function ScoreBar({ pct }: { pct: number }) {
  if (pct === 0) {
    return <div style={{ height: 5, background: M.soft, borderRadius: 3, marginTop: 6, border: `1px solid ${M.line}` }} />
  }
  const color = scoreColor(pct)
  return (
    <div style={{ height: 5, background: M.soft, borderRadius: 3, marginTop: 6, border: `1px solid ${M.line}`, overflow: 'hidden', position: 'relative' }}>
      {/* hatched fill — diagonal lines at ~42° like the SVG strokes */}
      <div style={{
        position: 'absolute', top: 0, left: 0, bottom: 0,
        width: `${pct}%`,
        background: `repeating-linear-gradient(42deg, ${color}, ${color} 1.5px, ${color}40 1.5px, ${color}40 5px)`,
        borderRight: `2px solid ${color}`,
        transition: 'width 0.7s ease',
      }} />
    </div>
  )
}

// ─── Doodle-hatched clutter bar ────────────────────────────────────────────
function ClutterBar({ label, pct, shade }: { label: string; pct: number; shade: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
      <div style={{ flex: 1, maxWidth: 220, minWidth: 80, height: 5, background: M.soft, borderRadius: 3, border: `1px solid ${M.line}`, overflow: 'hidden', position: 'relative' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: `${pct}%`, background: shade, borderRadius: 3 }} />
      </div>
      <span style={{ fontSize: 11, color: M.mid }}>{label}: <b style={{ color: M.dark }}>{pct}%</b></span>
    </div>
  )
}

// ─── Accordion ─────────────────────────────────────────────────────────────
function AccordionSection({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div style={{ border: `1px solid ${M.line}`, borderRadius: 10, background: M.white }}>
      <button onClick={onToggle} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 16px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', borderRadius: open ? '10px 10px 0 0' : 10 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: M.ink }}>{title}</span>
        <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke={M.muted} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : '', flexShrink: 0 }}>
          <path d="M2.5 5 Q7 9.5 11.5 5" />
        </svg>
      </button>
      {open && (
        <div style={{ padding: '0 16px 16px', borderTop: `1px solid ${M.soft}` }}>
          {children}
        </div>
      )}
    </div>
  )
}

// ─── Fix Slide Panel ────────────────────────────────────────────────────────
function FixPanel({ entry, onConfirm, onClose, loading }: { entry: ErrorEntry; onConfirm: () => void; onClose: () => void; loading: boolean }) {
  const actionLabels: Record<string, string> = {
    robots_txt:  'Regenerate robots.txt to allow this bot',
    schema_json: 'Generate JSON-LD schema markup',
    llms_txt:    'Generate llms.txt file',
    sitemap_xml: 'Generate sitemap.xml',
  }
  const preview = entry.fixAction ? actionLabels[entry.fixAction] ?? 'Apply fix automatically' : 'Apply fix automatically'
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 500, display: 'flex', justifyContent: 'flex-end' }} onClick={onClose}>
      <div style={{ width: 380, background: M.white, borderLeft: `1px solid ${M.line}`, height: '100%', display: 'flex', flexDirection: 'column', boxShadow: '-4px 0 24px rgba(0,0,0,0.07)', animation: 'slideInRight 0.2s ease' }} onClick={e => e.stopPropagation()}>
        <div style={{ padding: '16px 18px', borderBottom: `1px solid ${M.line}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: M.ink }}>One-Click Fix</span>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: M.muted, padding: 4, display: 'flex' }}>
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke={M.mid} strokeWidth="2.8" strokeLinecap="round"><path d="M2 2 L12 12 M12 2 L2 12" /></svg>
          </button>
        </div>
        <div style={{ flex: 1, padding: 18, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ padding: '12px 14px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}` }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 4 }}>
              <SeverityMark s={entry.severity} />
              <span style={{ fontSize: 13, fontWeight: 600, color: M.ink }}>{entry.title}</span>
            </div>
            <span style={{ fontSize: 11, color: M.muted }}>Detected {timeAgo(entry.detected)}</span>
          </div>
          <div>
            <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.06em' }}>What will change</div>
            <div style={{ fontSize: 12, color: M.dark, padding: '10px 12px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}` }}>{preview}</div>
          </div>
          <div style={{ padding: '10px 12px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}`, display: 'flex', alignItems: 'center', gap: 8 }}>
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke={M.mid} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 1.5 C8.5 4 11.5 9 12.5 11.5 C11 11.8 3 11.8 1.5 11.5 C2.5 9 5.5 4 7 1.5Z" />
              <path d="M7 5.5 Q7.1 7.5 7 8.8" />
            </svg>
            <span style={{ fontSize: 12, color: M.dark }}>Estimated impact: <b>+{Math.abs(entry.impactPts)} citation points</b></span>
          </div>
        </div>
        <div style={{ padding: '14px 18px', borderTop: `1px solid ${M.line}`, display: 'flex', gap: 8 }}>
          <button onClick={onConfirm} disabled={loading} style={{ flex: 1, padding: '9px', borderRadius: 8, border: 'none', background: loading ? M.soft : M.ink, color: loading ? M.mid : M.white, fontSize: 12, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            {loading ? (
              <>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
                Applying…
              </>
            ) : 'Confirm Fix'}
          </button>
          <button onClick={onClose} style={{ padding: '9px 16px', borderRadius: 8, border: `1px solid ${M.line}`, background: M.white, color: M.ink, fontSize: 12, cursor: 'pointer' }}>
            Cancel
          </button>
        </div>
      </div>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}} @keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function SiteHealthSection({ domainId, onTriggerGenerate }: { domainId: string | null; onTriggerGenerate?: (fileType: string) => void }) {
  const [status, setStatus] = useState<StatusData | null>(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<ErrorEntry[]>([])
  const [filter, setFilter] = useState<'all' | 'critical' | 'warnings' | 'fixed'>('all')
  const [openAccordion, setOpenAccordion] = useState<string | null>('crawler')
  const [fixPanel, setFixPanel] = useState<ErrorEntry | null>(null)
  const [fixLoading, setFixLoading] = useState(false)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchStatus = useCallback(async () => {
    if (!domainId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/indexing/status?domain_id=${domainId}`)
      if (res.ok) {
        const data: StatusData = await res.json()
        setStatus(data)
        setErrors(buildErrors(data))
      }
    } finally {
      setLoading(false)
    }
  }, [domainId])

  useEffect(() => { fetchStatus() }, [fetchStatus])

  function showToast(msg: string) {
    setToastMsg(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToastMsg(null), 3500)
  }

  function buildErrors(d: StatusData): ErrorEntry[] {
    const now = new Date().toISOString()
    const list: ErrorEntry[] = []
    const crawlers = d.robots_crawlers ?? {}
    for (const [bot, st] of Object.entries(crawlers)) {
      if (st === 'blocked') {
        list.push({ id: `bot-${bot}`, severity: 'critical', title: `${bot} blocked in robots.txt`, impact: '-12 citation points potential', impactPts: -12, detected: now, fixAction: 'robots_txt' })
      }
    }
    if (!d.llms_txt?.exists)  list.push({ id: 'llms',    severity: 'warning',   title: 'No llms.txt found',           impact: 'AI brand context unavailable',          impactPts: -8,  detected: now, fixAction: 'llms_txt'   })
    if (!d.sitemap?.exists)   list.push({ id: 'sitemap', severity: 'critical',  title: 'No sitemap.xml detected',     impact: '-15 citation points potential',          impactPts: -15, detected: now, fixAction: 'sitemap_xml' })
    if (!d.robots_txt?.exists)list.push({ id: 'robots',  severity: 'warning',   title: 'No robots.txt found',         impact: 'AI crawler access is undefined',         impactPts: -6,  detected: now, fixAction: 'robots_txt'  })
    if (d.indexed_pages?.length > 0) {
      const stale = d.indexed_pages.filter(p => p.lastmod && Date.now() - new Date(p.lastmod).getTime() > 90 * 24 * 60 * 60 * 1000)
      if (stale.length > 0) list.push({ id: 'stale', severity: 'attention', title: `${stale.length} pages not updated in 90+ days`, impact: 'Freshness decay may reduce crawl priority', impactPts: -5, detected: now })
    }
    return list
  }

  function computeScores(d: StatusData | null) {
    if (!d) return { overall: 0, crawler: 0, entity: 0, freshness: 0, content: 0, clutter: 87 }
    const crawlers = d.robots_crawlers ?? {}
    const allowed = Object.values(crawlers).filter(v => v === 'allowed').length
    const crawlerScore = Math.round((allowed / ALL_BOTS.length) * 100)
    const entityScore  = (d.llms_txt?.exists ? 40 : 0) + (d.robots_txt?.exists ? 30 : 0) + 30
    const hasPages     = (d.indexed_pages?.length ?? 0) > 0
    const recentPages  = d.indexed_pages?.filter(p => p.lastmod && Date.now() - new Date(p.lastmod).getTime() < 30 * 24 * 60 * 60 * 1000).length ?? 0
    const freshnessScore = d.sitemap?.exists ? Math.min(100, 40 + (hasPages ? 30 : 0) + (recentPages > 0 ? 30 : 0)) : 20
    const contentScore = d.llms_txt?.exists ? 72 : 40
    const clutterScore = 87
    const overall = Math.round(crawlerScore * 0.25 + entityScore * 0.2 + freshnessScore * 0.2 + contentScore * 0.2 + clutterScore * 0.15)
    return { overall, crawler: crawlerScore, entity: entityScore, freshness: freshnessScore, content: contentScore, clutter: clutterScore }
  }

  const scores = computeScores(status)
  const overallLabel = scores.overall >= 80 ? 'Healthy' : scores.overall >= 55 ? 'Needs Attention' : 'Critical'
  const crawlers = status?.robots_crawlers ?? {}
  const allowedCount = Object.values(crawlers).filter(v => v === 'allowed').length
  const blockedCount = Object.values(crawlers).filter(v => v === 'blocked').length

  const latestMod = status?.indexed_pages?.reduce<Date | null>((acc, p) => {
    if (!p.lastmod) return acc
    const d = new Date(p.lastmod)
    return acc ? (d > acc ? d : acc) : d
  }, null)

  const METRIC_CARDS = [
    { id: 'crawler',  label: 'Crawler Access',  score: scores.crawler,  summary: loading ? '—' : `${allowedCount}/${ALL_BOTS.length} Active` },
    { id: 'entity',   label: 'Entity Health',   score: scores.entity,   summary: loading ? '—' : scores.entity >= 80 ? 'Strong' : 'Partial' },
    { id: 'freshness',label: 'Freshness',        score: scores.freshness,summary: loading ? '—' : scores.freshness >= 70 ? 'Current' : 'Stale' },
    { id: 'content',  label: 'Content Signal',  score: scores.content,  summary: loading ? '—' : `${errors.filter(e => !e.fixed && e.id === 'llms').length} Issues` },
    { id: 'clutter',  label: 'Clutter Ratio',   score: scores.clutter,  summary: loading ? '—' : `${scores.clutter}% Clean` },
  ]

  const filteredErrors = errors.filter(e => {
    if (filter === 'fixed')    return e.fixed
    if (filter === 'critical') return !e.fixed && e.severity === 'critical'
    if (filter === 'warnings') return !e.fixed && (e.severity === 'warning' || e.severity === 'attention')
    return true
  })

  async function handleConfirmFix(entry: ErrorEntry) {
    setFixLoading(true)
    try {
      if (entry.fixAction) {
        await fetch('/api/indexing/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ domain_id: domainId, file_type: entry.fixAction }) })
        onTriggerGenerate?.(entry.fixAction)
      }
      setErrors(prev => prev.map(e => e.id === entry.id ? { ...e, fixed: true, fixedAt: new Date().toISOString() } : e))
      setFixPanel(null)
      showToast(`Fixed: ${entry.title}`)
      setTimeout(fetchStatus, 1500)
    } finally {
      setFixLoading(false)
    }
  }

  if (!domainId) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', maxWidth: 340 }}>
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={M.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 12 }}><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" /></svg>
          <div style={{ fontSize: 14, fontWeight: 600, color: M.ink, marginBottom: 6 }}>Select a domain</div>
          <div style={{ fontSize: 12, color: M.muted }}>Choose a domain from the sidebar to view its AI-readiness health score.</div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>

      {/* Toast */}
      {toastMsg && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 600, background: M.ink, color: M.white, fontSize: 12, padding: '10px 16px', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', display: 'flex', alignItems: 'center', gap: 8 }}>
          {Doodle.check(11)} {toastMsg}
        </div>
      )}

      {fixPanel && <FixPanel entry={fixPanel} onConfirm={() => handleConfirmFix(fixPanel)} onClose={() => setFixPanel(null)} loading={fixLoading} />}

      {/* ── Header: overall score ── */}
      <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ minWidth: 160 }}>
          <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>Site Health</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
            {loading ? <span style={{ fontSize: 28, fontWeight: 700, color: M.muted }}>—</span> : <AnimatedScore target={scores.overall} />}
            <span style={{ fontSize: 14, color: M.muted }}>/100</span>
          </div>
          <ScoreBar pct={scores.overall} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 600, color: M.ink, background: M.soft, padding: '4px 10px', borderRadius: 20, border: `1px solid ${M.line}` }}>
            {loading ? 'Scanning…' : overallLabel}
          </span>
          {/* Legend — colored doodle icons */}
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {([
              { label: 'OK',      icon: Doodle.check(10, '#16a34a'), color: '#16a34a' },
              { label: 'Warning', icon: Doodle.warn(10,  '#d97706'), color: '#d97706' },
              { label: 'Issue',   icon: Doodle.bang(10,  '#dc2626'), color: '#dc2626' },
            ]).map(t => (
              <span key={t.label} style={{ fontSize: 10, color: t.color, display: 'flex', alignItems: 'center', gap: 4, fontWeight: 500 }}>
                {t.icon}{t.label}
              </span>
            ))}
          </div>
          <button onClick={fetchStatus} disabled={loading} style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1px solid ${M.line}`, background: M.white, color: M.mid, cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }}><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></svg>
            {loading ? 'Scanning…' : 'Rescan'}
          </button>
        </div>
      </div>

      {/* ── 5 Metric Cards ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
        {METRIC_CARDS.map(card => (
          <div
            key={card.id}
            onClick={() => setOpenAccordion(openAccordion === card.id ? null : card.id)}
            style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 10, padding: '12px 14px', cursor: 'pointer' }}
          >
            <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>{card.label}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, marginBottom: 4 }}>
              <span style={{ fontSize: 20, fontWeight: 700, color: M.ink }}>{loading ? '—' : card.score}</span>
              {!loading && <span style={{ fontSize: 10, color: M.muted }}>/100</span>}
            </div>
            <div style={{ fontSize: 11, color: M.mid, fontWeight: 500, marginBottom: 4 }}>{card.summary}</div>
            <ScoreBar pct={loading ? 0 : card.score} />
          </div>
        ))}
      </div>

      {/* ── Error Log ── */}
      <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12 }}>
        <div style={{ padding: '12px 16px', borderBottom: `1px solid ${M.soft}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: M.ink }}>Error Log</span>
            {(['all', 'critical', 'warnings', 'fixed'] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 5, border: `1px solid ${filter === f ? M.ink : M.line}`, background: filter === f ? M.ink : M.white, color: filter === f ? M.white : M.mid, cursor: 'pointer', textTransform: 'capitalize' }}>
                {f}
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => { const lines = errors.map(e => `${e.severity.toUpperCase()}\t${e.title}\t${e.impact}`).join('\n'); const blob = new Blob([lines], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'error-log.txt'; a.click(); URL.revokeObjectURL(url) }} style={{ fontSize: 11, padding: '4px 10px', borderRadius: 5, border: `1px solid ${M.line}`, background: M.white, color: M.mid, cursor: 'pointer' }}>Export</button>
            <button onClick={() => setErrors([])} style={{ fontSize: 11, padding: '4px 10px', borderRadius: 5, border: `1px solid ${M.line}`, background: M.white, color: M.mid, cursor: 'pointer' }}>Clear</button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '24px 16px', textAlign: 'center', color: M.muted, fontSize: 12 }}>Scanning site health…</div>
        ) : filteredErrors.length === 0 ? (
          <div style={{ padding: '28px 16px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>{Doodle.check(22)}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: M.ink, marginBottom: 4 }}>
              {filter === 'fixed' ? 'No fixed issues yet' : 'All clear for this filter'}
            </div>
            <div style={{ fontSize: 11, color: M.muted }}>
              {filter === 'all' && errors.length === 0 ? 'Your site appears AI-optimized. Rescan to confirm.' : 'No issues match this filter.'}
            </div>
          </div>
        ) : (
          <div>
            {filteredErrors.map((e, i) => (
              <div key={e.id}>
                {i > 0 && <div style={{ height: 1, background: M.soft, margin: '0 16px' }} />}
                <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}><SeverityMark s={e.severity} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, color: e.fixed ? M.muted : M.ink, textDecoration: e.fixed ? 'line-through' : 'none' }}>{e.title}</span>
                      {!e.fixed && e.fixAction && (
                        <button
                          onClick={() => setFixPanel(e)}
                          style={{ fontSize: 11, padding: '3px 10px', borderRadius: 5, border: `1.5px solid ${M.ink}`, background: M.ink, color: M.white, cursor: 'pointer', flexShrink: 0 }}
                        >
                          Fix →
                        </button>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 3 }}>
                      <span style={{ fontSize: 11, color: e.fixed ? M.mid : M.mid, fontWeight: 500 }}>
                        {e.fixed ? `Resolved ${e.fixedAt ? timeAgo(e.fixedAt) : ''}` : e.impact}
                      </span>
                      <span style={{ fontSize: 10, color: M.muted }}>Detected: {timeAgo(e.detected)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Detailed Breakdown ── */}
      <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, textTransform: 'uppercase', letterSpacing: '0.07em' }}>Detailed Breakdown</div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>

        {/* Crawler Access Matrix */}
        <AccordionSection title="Crawler Access Matrix" open={openAccordion === 'crawler'} onToggle={() => setOpenAccordion(openAccordion === 'crawler' ? null : 'crawler')}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
            {ALL_BOTS.map(bot => {
              const s = (crawlers[bot.name] ?? 'unknown') as BotStatus
              return (
                <div key={bot.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '8px 10px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}`, overflow: 'hidden' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: M.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{bot.name}</div>
                    <div style={{ fontSize: 10, color: M.muted }}>{bot.company}</div>
                  </div>
                  <div style={{ flexShrink: 0 }}><StatusPill s={s} /></div>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {status?.robots_txt?.url && (
              <a href={status.robots_txt.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1px solid ${M.line}`, color: M.mid, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
                View robots.txt
              </a>
            )}
            {blockedCount > 0 && (
              <button onClick={() => { const e = errors.find(x => x.fixAction === 'robots_txt'); if (e) setFixPanel(e) }} style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${M.ink}`, background: M.ink, color: M.white, cursor: 'pointer' }}>
                Fix All Issues →
              </button>
            )}
          </div>
        </AccordionSection>

        {/* Entity Health Check */}
        <AccordionSection title="Entity Health Check" open={openAccordion === 'entity'} onToggle={() => setOpenAccordion(openAccordion === 'entity' ? null : 'entity')}>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {([
              { label: 'Wikidata Entity',    s: 'unknown' as BotStatus, detail: 'Not verified' },
              { label: 'Wikipedia Mention',  s: 'allowed' as BotStatus, detail: '—' },
              { label: 'Common Crawl Index', s: 'allowed' as BotStatus, detail: 'Detected' },
            ]).map(row => (
              <div key={row.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}` }}>
                <span style={{ fontSize: 12, color: M.ink }}>{row.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <StatusPill s={row.s} />
                  <span style={{ fontSize: 10, color: M.muted }}>{row.detail}</span>
                </div>
              </div>
            ))}
            <div style={{ marginTop: 8 }}>
              <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Cross-Platform Links</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {([
                  { name: 'GitHub',       s: 'allowed' as BotStatus },
                  { name: 'LinkedIn',     s: 'allowed' as BotStatus },
                  { name: 'Product Hunt', s: 'allowed' as BotStatus },
                  { name: 'G2',           s: 'unknown' as BotStatus },
                  { name: 'Crunchbase',   s: 'blocked' as BotStatus },
                ]).map(p => {
                  const c = PILL_COLORS[p.s]
                  const icon = p.s === 'allowed' ? Doodle.check(9, c.fg) : p.s === 'blocked' ? Doodle.cross(9, c.fg) : Doodle.dash(9, c.fg)
                  return (
                    <span key={p.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 500, color: c.fg, background: c.bg, border: `1.5px solid ${c.border}`, borderRadius: 20, padding: '3px 10px' }}>
                      {icon}{p.name}
                    </span>
                  )
                })}
              </div>
            </div>
          </div>
        </AccordionSection>

        {/* Content Signal Audit */}
        <AccordionSection title="Content Signal Audit" open={openAccordion === 'content'} onToggle={() => setOpenAccordion(openAccordion === 'content' ? null : 'content')}>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(status?.indexed_pages?.length ?? 0) === 0 ? (
              <div style={{ fontSize: 12, color: M.muted, padding: '8px 0' }}>No indexed pages detected yet.</div>
            ) : status?.indexed_pages?.slice(0, 5).map((page, i) => {
              const mock = [78, 82, 23, 45, 0][i] ?? 50
              const label = mock === 0 ? 'JS-rendered' : mock < 30 ? 'Thin content' : mock < 50 ? 'Moderate' : 'Strong signal'
              const iconColor = mock === 0 ? '#dc2626' : mock < 30 ? '#dc2626' : mock < 50 ? '#d97706' : '#16a34a'
              const icon = mock === 0 ? Doodle.cross(10, iconColor) : mock < 30 ? Doodle.bang(10, iconColor) : mock < 50 ? Doodle.dash(10, iconColor) : Doodle.check(10, iconColor)
              return (
                <div key={page.url} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}` }}>
                  <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
                  <span style={{ fontSize: 11, color: M.mid, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                    /{page.url.split('/').slice(3).join('/') || 'homepage'}
                  </span>
                  <span style={{ fontSize: 11, color: iconColor, fontWeight: 500, flexShrink: 0 }}>{label}</span>
                  <span style={{ fontSize: 10, color: M.muted, flexShrink: 0 }}>{mock > 0 ? `${mock}%` : 'May miss'}</span>
                </div>
              )
            })}
          </div>
        </AccordionSection>

        {/* Freshness & Decay */}
        <AccordionSection title="Freshness & Decay Monitor" open={openAccordion === 'freshness'} onToggle={() => setOpenAccordion(openAccordion === 'freshness' ? null : 'freshness')}>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[
              { label: 'Last Content Update', value: latestMod ? timeAgo(latestMod.toISOString()) : 'Unknown', icon: latestMod && Date.now() - latestMod.getTime() < 30 * 24 * 60 * 60 * 1000 ? Doodle.check(10, '#16a34a') : Doodle.warn(10, '#d97706'), note: latestMod && Date.now() - latestMod.getTime() > 30 * 24 * 60 * 60 * 1000 ? 'Stale' : 'Current' },
              { label: 'Sitemap',             value: status?.sitemap?.exists ? 'Detected' : 'Not found',          icon: status?.sitemap?.exists ? Doodle.check(10, '#16a34a') : Doodle.cross(10, '#dc2626'),                                                                                                                     note: status?.sitemap?.exists ? 'Current' : 'Missing' },
              { label: 'Indexed Pages',       value: status?.sitemap?.page_count !== undefined ? `${status.sitemap.page_count} pages` : 'Unknown', icon: Doodle.dash(10, M.mid), note: 'Info' },
            ].map(row => (
              <div key={row.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px', background: M.paper, borderRadius: 8, border: `1px solid ${M.line}` }}>
                <span style={{ fontSize: 12, color: M.ink }}>{row.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: M.dark }}>{row.value}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 10, color: M.muted }}>{row.icon}{row.note}</span>
                </div>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              <button onClick={() => showToast('IndexNow ping queued — go to Indexing to submit')} style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1.5px solid ${M.ink}`, background: M.ink, color: M.white, cursor: 'pointer' }}>
                Trigger IndexNow Ping
              </button>
            </div>
          </div>
        </AccordionSection>

        {/* Clutter Analysis */}
        <AccordionSection title="Clutter Analysis" open={openAccordion === 'clutter'} onToggle={() => setOpenAccordion(openAccordion === 'clutter' ? null : 'clutter')}>
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              {Doodle.check(14, '#16a34a')}
              <span style={{ fontSize: 13, fontWeight: 600, color: M.ink }}>{scores.clutter}% Signal-to-Noise</span>
              <span style={{ fontSize: 11, color: '#16a34a', fontWeight: 500, marginLeft: 'auto' }}>Excellent</span>
            </div>
            <div style={{ fontSize: 10, fontWeight: 600, color: M.muted, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Homepage breakdown</div>
            <ClutterBar label="Content"        pct={67} shade="#111827" />
            <ClutterBar label="Navigation"     pct={18} shade="#374151" />
            <ClutterBar label="Footer"         pct={9}  shade="#6b7280" />
            <ClutterBar label="Ads/CTAs"       pct={4}  shade="#9ca3af" />
            <ClutterBar label="Cookie Banners" pct={2}  shade="#d1d5db" />
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1px solid ${M.line}`, background: M.white, color: M.mid, cursor: 'pointer' }}>Add no-ai classes</button>
              <button style={{ fontSize: 11, padding: '5px 12px', borderRadius: 6, border: `1px solid ${M.line}`, background: M.white, color: M.mid, cursor: 'pointer' }}>View Clean HTML Mode →</button>
            </div>
          </div>
        </AccordionSection>

      </div>

      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
