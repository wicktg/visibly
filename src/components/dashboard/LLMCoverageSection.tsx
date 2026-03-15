'use client'

import { useState, useEffect, useCallback } from 'react'
import { Moji, MOJI } from '@/components/ui/Moji'

type BotStatus = 'allowed' | 'blocked' | 'unknown'

const M = {
  ink:   '#111827',
  dark:  '#374151',
  mid:   '#6b7280',
  muted: '#9ca3af',
  line:  '#e5e7eb',
  soft:  '#f3f4f6',
  paper: '#f9fafb',
  white: '#ffffff',
}

const PILL_COLORS = {
  allowed: { fg: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  blocked: { fg: '#dc2626', bg: '#fff7f7', border: '#fecaca' },
  unknown: { fg: '#d97706', bg: '#fffbeb', border: '#fef08a' },
}

function StatusPill({ s }: { s: BotStatus }) {
  const c   = PILL_COLORS[s]
  const hex = s === 'allowed' ? MOJI.check : s === 'blocked' ? MOJI.cross : MOJI.warn
  // Per-state irregular border-radius — gives the hand-drawn blob shape matching OpenMoji's bold outline aesthetic
  const radius =
    s === 'allowed' ? '4px 7px 5px 6px / 6px 5px 7px 4px' :
    s === 'blocked'  ? '6px 4px 7px 5px / 5px 7px 4px 6px' :
                       '5px 6px 4px 7px / 7px 4px 6px 5px'
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: 11,
      fontWeight: 700,
      color: c.fg,
      background: c.bg,
      border: `2px solid ${c.fg}`,
      borderRadius: radius,
      padding: '2px 9px 2px 7px',
      whiteSpace: 'nowrap',
      letterSpacing: '0.01em',
    }}>
      <Moji hex={hex} size={12} label={s} />
      {s === 'allowed' ? 'Allowed' : s === 'blocked' ? 'Blocked' : 'Unknown'}
    </span>
  )
}

const MODELS = [
  { name: 'ChatGPT',    company: 'OpenAI',     bots: ['GPTBot', 'ChatGPT-User'],    logo: '/logo.gpt.webp'       },
  { name: 'Claude',     company: 'Anthropic',  bots: ['ClaudeBot', 'anthropic-ai'], logo: '/logo.claude.jfif'    },
  { name: 'Perplexity', company: 'Perplexity', bots: ['PerplexityBot'],             logo: '/logo.perplexity.avif'},
  { name: 'Gemini',     company: 'Google',     bots: ['Google-Extended'],           logo: '/logo.gemini.jpg'     },
]

// Mock data for mentions and coverage (replaced with real data in a future iteration)
const MOCK: Record<string, { mentions: number; coverage: number }> = {
  ChatGPT:    { mentions: 24, coverage: 68 },
  Claude:     { mentions: 18, coverage: 52 },
  Perplexity: { mentions:  3, coverage: 12 },
  Gemini:     { mentions: 31, coverage: 74 },
}

const MODEL_TO_LLM: Record<string, string> = {
  ChatGPT:    'chatgpt',
  Claude:     'claude',
  Perplexity: 'perplexity',
  Gemini:     'gemini',
}

function timeAgoText(iso: string | null): string {
  if (!iso) return 'Never'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1)  return 'Just now'
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs} hour${hrs === 1 ? '' : 's'} ago`
  const days = Math.floor(hrs / 24)
  return `${days} day${days === 1 ? '' : 's'} ago`
}

function mostRecentVisit(botVisits: Record<string, string | null>): { model: typeof MODELS[0]; iso: string } | null {
  let bestIso: string | null = null
  let bestModel: typeof MODELS[0] | null = null
  for (const model of MODELS) {
    const iso = model.bots
      .map(bot => botVisits[bot] ?? null)
      .filter((v): v is string => v !== null)
      .sort()
      .pop() ?? null
    if (iso && (!bestIso || iso > bestIso)) {
      bestIso = iso
      bestModel = model
    }
  }
  return bestModel && bestIso ? { model: bestModel, iso: bestIso } : null
}

// Card header — shared between both top cards
function CardHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div style={{ padding: '12px 16px', borderBottom: `1px solid ${M.soft}` }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: M.ink }}>{title}</div>
      <div style={{ fontSize: 11, color: M.muted, marginTop: 2 }}>{subtitle}</div>
    </div>
  )
}

export default function LLMCoverageSection({ domainId }: { domainId: string | null }) {
  const [crawlers, setCrawlers] = useState<Record<string, BotStatus>>({})
  const [loading, setLoading]   = useState(false)

  const [botVisits, setBotVisits]             = useState<Record<string, string | null>>({})
  const [botVisitsLoaded, setBotVisitsLoaded] = useState(false)
  const [avgRanks, setAvgRanks]               = useState<Record<string, number | null>>({})

  const fetchStatus = useCallback(async () => {
    if (!domainId) return
    setLoading(true)
    try {
      const res = await fetch(`/api/indexing/status?domain_id=${domainId}`)
      if (res.ok) {
        const data: { robots_crawlers?: Record<string, BotStatus> } = await res.json()
        setCrawlers(data.robots_crawlers ?? {})
      }
    } finally {
      setLoading(false)
    }
  }, [domainId])

  useEffect(() => { fetchStatus() }, [fetchStatus])

  useEffect(() => {
    if (!domainId) return

    fetch(`/api/bot-visit?domain_id=${domainId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        setBotVisits(data?.visits ?? {})
        setBotVisitsLoaded(true)
      })

    fetch(`/api/citation/score?domain_id=${domainId}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data?.avg_rank) setAvgRanks(data.avg_rank) })
  }, [domainId])

  function modelStatus(bots: string[]): BotStatus {
    const ss = bots.map(b => crawlers[b] ?? 'unknown')
    if (ss.some(s => s === 'blocked'))  return 'blocked'
    if (ss.every(s => s === 'allowed')) return 'allowed'
    return 'unknown'
  }

  if (!domainId) return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: M.muted, fontSize: 13 }}>
      Select a domain to view LLM coverage.
    </div>
  )

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Top row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

        {/* Card 1 — Crawler Access */}
        <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12, overflow: 'hidden' }}>
          <CardHeader title="Crawler Access" subtitle="Which AI crawlers can index your site" />
          {MODELS.map((m, i) => {
            const s = loading ? 'unknown' as BotStatus : modelStatus(m.bots)
            return (
              <div key={m.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 16px', borderBottom: i < MODELS.length - 1 ? `1px solid ${M.soft}` : 'none' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.logo} alt={m.name} style={{ width: 22, height: 22, borderRadius: 5, objectFit: 'cover', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: M.ink }}>{m.name}</div>
                    <div style={{ fontSize: 10, color: M.muted }}>{m.company}</div>
                  </div>
                </div>
                <StatusPill s={s} />
              </div>
            )
          })}
        </div>

        {/* Card 2 — Last Crawled, single most-recent model */}
        <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <CardHeader title="Last Crawled" subtitle="Most recently detected AI crawler" />

          {(() => {
            const recent = botVisitsLoaded ? mostRecentVisit(botVisits) : null

            if (!botVisitsLoaded) {
              // loading skeleton
              return (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '28px 20px' }}>
                  <div style={{ width: 52, height: 52, borderRadius: 12, background: M.soft }} />
                  <div style={{ width: 80, height: 10, borderRadius: 4, background: M.soft }} />
                  <div style={{ width: 110, height: 8, borderRadius: 4, background: M.soft }} />
                </div>
              )
            }

            if (!recent) {
              return (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '28px 20px' }}>
                  <Moji hex="1F578" size={60} label="no crawlers detected" />
                  <span style={{ fontSize: 12, color: M.muted }}>No crawlers detected yet</span>
                </div>
              )
            }

            return (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '28px 20px' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={recent.model.logo}
                  alt={recent.model.name}
                  style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
                />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: 14, fontWeight: 700, color: M.ink }}>{recent.model.name}</span>
                  <span style={{ fontSize: 12, color: M.muted }}>crawled {timeAgoText(recent.iso)}</span>
                </div>
              </div>
            )
          })()}
        </div>

      </div>

      {/* Card 3 — Visibility Table */}
      <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12, overflow: 'hidden' }}>
        <CardHeader title="Visibility Breakdown" subtitle="Citation and crawl data from your last scan" />
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Model', 'Mentions', 'Coverage', 'Avg. Rank'].map(h => (
                <th key={h} style={{ padding: '8px 16px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: M.muted, textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: `1px solid ${M.soft}`, background: M.white }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODELS.map((m, i) => {
              const s       = loading ? 'unknown' as BotStatus : modelStatus(m.bots)
              const blocked = s === 'blocked'
              const mock    = MOCK[m.name]
              const isLast  = i === MODELS.length - 1
              const rowBorder = isLast ? 'none' : `1px solid ${M.soft}`
              return (
                <tr key={m.name}>

                  {/* Model */}
                  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: M.ink }}>{m.name}</span>
                  </td>

                  {/* Mentions */}
                  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
                    <span style={{ fontSize: 13, color: blocked ? M.muted : M.dark }}>
                      {blocked ? '—' : mock.mentions}
                    </span>
                  </td>

                  {/* Coverage */}
                  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
                    <span style={{ fontSize: 13, color: blocked ? M.muted : M.dark }}>
                      {blocked ? '—' : `${mock.coverage}%`}
                    </span>
                  </td>

                  {/* Avg. Rank */}
                  <td style={{ padding: '11px 16px', borderBottom: rowBorder }}>
                    {(() => {
                      if (blocked) return <span style={{ fontSize: 13, color: M.muted }}>—</span>
                      const rank = avgRanks[MODEL_TO_LLM[m.name]] ?? null
                      if (rank === null) return <span style={{ fontSize: 13, color: M.muted }}>—</span>
                      const color = rank <= 1.5 ? '#16a34a' : rank <= 2.5 ? '#d97706' : M.dark
                      return <span style={{ fontSize: 13, color }}>{rank.toFixed(1)}</span>
                    })()}
                  </td>

                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

    </div>
  )
}
