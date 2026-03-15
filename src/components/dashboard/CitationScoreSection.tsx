'use client'

import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react'
import { Moji, MOJI } from '@/components/ui/Moji'

type Period = 1 | 7 | 30 | 90

interface LlmResult { position: string; raw_response: string | null }
interface PromptRow {
  id: string
  text: string
  llms: Record<string, LlmResult>
}
interface ScoreData {
  score: number
  delta: number
  breakdown: Record<string, number>
  total_prompts: number
  history: { week_start: string; score: number }[]
  issues: { dot: string; text: string; pts: string }[]
  prompts: PromptRow[]
  last_checked: string | null
  next_refresh: string | null
}

const LLM_NAMES = ['chatgpt', 'perplexity', 'claude', 'gemini'] as const
const LLM_LABELS: Record<string, string> = {
  chatgpt: 'ChatGPT', perplexity: 'Perplexity', claude: 'Claude', gemini: 'Gemini',
}

// ─── Inline markdown parser ───────────────────────────────────────────────────
function parseInline(text: string): ReactNode {
  // Split on **bold**, *italic*, `code` — bold must be checked before italic
  const parts = text.split(/(\*\*[\s\S]+?\*\*|\*[^*\n]+?\*|`[^`]+`)/)
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
          return <strong key={i} style={{ fontWeight: 600, color: '#111827' }}>{part.slice(2, -2)}</strong>
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
          return <em key={i}>{part.slice(1, -1)}</em>
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
          return <code key={i} style={{ background: '#f3f4f6', borderRadius: 3, padding: '1px 4px', fontFamily: 'monospace', fontSize: '0.88em', color: '#111827' }}>{part.slice(1, -1)}</code>
        return part
      })}
    </>
  )
}

function hasMarkdownMarkers(line: string): boolean {
  return (
    line.startsWith('#') ||
    line.startsWith('- ') ||
    line.startsWith('* ') ||
    /^\d+\.\s/.test(line) ||
    line.startsWith('|') ||
    line.startsWith('```') ||
    line.includes('**') ||
    line.includes('`')
  )
}

function MarkdownContent({ text }: { text: string }) {
  // Split into paragraph-level blocks on blank lines
  const rawBlocks = text.split(/\n{2,}/)
  const elements: ReactNode[] = []
  let key = 0

  for (const raw of rawBlocks) {
    const lines = raw.split('\n').map(l => l.trimEnd()).filter(l => l.trim() !== '')
    if (!lines.length) continue

    const first = lines[0].trim()

    // ── Horizontal rule ────────────────────────────────────────────
    if (/^[-*_]{3,}$/.test(first) && lines.length === 1) {
      elements.push(<hr key={key++} style={{ border: 'none', borderTop: '1px solid #e5e7eb', margin: '10px 0' }} />)
      continue
    }

    // ── Fenced code block ──────────────────────────────────────────
    if (first.startsWith('```')) {
      const code = lines.slice(1).filter(l => !l.trim().startsWith('```')).join('\n')
      elements.push(
        <pre key={key++} style={{ background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 6, padding: '10px 12px', margin: '6px 0 10px', overflowX: 'auto', fontSize: 12, lineHeight: 1.6, color: '#111827', fontFamily: 'monospace', whiteSpace: 'pre' }}>
          {code}
        </pre>
      )
      continue
    }

    // ── Table ──────────────────────────────────────────────────────
    if (first.startsWith('|') && lines.length >= 2 && /^\|[\s\-:|]+\|$/.test(lines[1].trim())) {
      const headers = first.split('|').slice(1, -1).map(c => c.trim())
      const rows: string[][] = lines.slice(2).map(l => l.split('|').slice(1, -1).map(c => c.trim()))
      elements.push(
        <div key={key++} style={{ overflowX: 'auto', margin: '8px 0 12px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>{headers.map((h, j) => (
                <th key={j} style={{ textAlign: 'left', padding: '6px 10px', borderBottom: '1px solid #e5e7eb', fontWeight: 600, color: '#111827', background: '#f9fafb', whiteSpace: 'nowrap' }}>{parseInline(h)}</th>
              ))}</tr>
            </thead>
            <tbody>
              {rows.map((row, j) => (
                <tr key={j} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  {row.map((cell, ci) => (
                    <td key={ci} style={{ padding: '5px 10px', color: '#374151' }}>{parseInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // ── Markdown heading ───────────────────────────────────────────
    if (first.startsWith('#')) {
      const level = first.match(/^(#+)/)?.[1].length ?? 1
      const content = first.replace(/^#+\s*/, '')
      const sz = [16, 14, 13][Math.min(level - 1, 2)]
      elements.push(
        <p key={key++} style={{ fontWeight: 700, fontSize: sz, color: '#111827', margin: '10px 0 4px' }}>{parseInline(content)}</p>
      )
      // Remaining lines in block (e.g. paragraph under heading)
      if (lines.length > 1) {
        elements.push(
          <p key={key++} style={{ margin: '0 0 8px', color: '#374151' }}>{parseInline(lines.slice(1).map(l => l.trim()).join(' '))}</p>
        )
      }
      continue
    }

    // ── List block (all lines are - / * / 1.) ──────────────────────
    const isListLine = (l: string) => /^[-*]\s/.test(l.trim()) || /^\d+\.\s/.test(l.trim())
    if (lines.every(l => isListLine(l))) {
      const ordered = /^\d+\.\s/.test(lines[0].trim())
      const Tag = ordered ? 'ol' : 'ul'
      elements.push(
        <Tag key={key++} style={{ margin: '4px 0 10px 18px', padding: 0 }}>
          {lines.map((l, j) => (
            <li key={j} style={{ marginBottom: 2, color: '#374151' }}>{parseInline(l.trim().replace(/^[-*\d.]+\s/, ''))}</li>
          ))}
        </Tag>
      )
      continue
    }

    // ── Bare block: no markdown markers anywhere ───────────────────
    // Handles Claude's "Term:\nitem\nitem\nTerm2:\nitem" plain-text style.
    const blockHasMarkers = lines.some(l => hasMarkdownMarkers(l.trim()))
    if (!blockHasMarkers && lines.length > 1) {
      const trimmed = lines.map(l => l.trim())
      // Check if any interior line ends with ":" — indicates multiple Term: groups
      const hasInnerColonHeadings = trimmed.slice(1).some(l => /^[^-*].+:$/.test(l))
      if (hasInnerColonHeadings) {
        // Split into groups wherever a "Term:" line appears
        const groups: { heading: string; items: string[] }[] = []
        let current: { heading: string; items: string[] } | null = null
        for (const line of trimmed) {
          if (/^.+:$/.test(line)) {
            if (current) groups.push(current)
            current = { heading: line, items: [] }
          } else if (current) {
            current.items.push(line)
          } else {
            // line before any heading — treat as lone paragraph
            groups.push({ heading: '', items: [line] })
          }
        }
        if (current) groups.push(current)
        elements.push(
          <div key={key++} style={{ marginBottom: 8 }}>
            {groups.map((g, gi) => (
              <div key={gi} style={{ marginBottom: 8 }}>
                {g.heading && <p style={{ fontWeight: 600, color: '#111827', margin: '0 0 3px', fontSize: 13 }}>{g.heading.replace(/:$/, '')}</p>}
                {g.items.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {g.items.map((item, j) => <li key={j} style={{ marginBottom: 2, color: '#374151' }}>{item}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )
      } else {
        const [heading, ...items] = trimmed
        elements.push(
          <div key={key++} style={{ marginBottom: 12 }}>
            <p style={{ fontWeight: 600, color: '#111827', margin: '0 0 3px', fontSize: 13 }}>{heading}</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {items.map((item, j) => (
                <li key={j} style={{ marginBottom: 2, color: '#374151' }}>{item}</li>
              ))}
            </ul>
          </div>
        )
      }
      continue
    }

    // ── Default: render lines with inline formatting ───────────────
    elements.push(
      <p key={key++} style={{ margin: '0 0 8px', color: '#374151' }}>
        {lines.map((l, i) => <span key={i}>{parseInline(l.trim())}{i < lines.length - 1 ? ' ' : ''}</span>)}
      </p>
    )
  }

  return <div style={{ lineHeight: 1.7, fontSize: 13 }}>{elements}</div>
}
// ─────────────────────────────────────────────────────────────────────────────

const XSvg = () => <Moji hex={MOJI.cross} size={13} label="not cited" />
const OkSvg = () => <Moji hex={MOJI.check} size={13} label="cited" />
const ChevronSvg = ({ open }: { open: boolean }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#9ca3af] transition-transform" style={{ transform: open ? 'rotate(180deg)' : '' }}><path d="m6 9 6 6 6-6"/></svg>
)
const ArrowSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
)
const TrashSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
)
const PlusSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
)
const CloseSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
)

function formatDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function filterHistory(history: { week_start: string; score: number }[], period: number) {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - period)
  return history.filter(h => new Date(h.week_start) >= cutoff)
}

function historyToSvgPath(
  filtered: { week_start: string; score: number }[],
  width = 600,
  height = 128
): string {
  if (filtered.length < 2) return ''

  const scores = filtered.map(h => Number(h.score))
  const minS = Math.max(0, Math.min(...scores) - 5)
  const maxS = Math.min(100, Math.max(...scores) + 5)
  const range = maxS - minS || 1

  const points = filtered.map((h, i) => ({
    x: (i / (filtered.length - 1)) * width,
    y: height - ((Number(h.score) - minS) / range) * (height - 10) - 5,
  }))

  let d = `M ${points[0].x},${points[0].y}`
  for (let i = 1; i < points.length; i++) {
    const cp1x = (points[i - 1].x + points[i].x) / 2
    d += ` C ${cp1x},${points[i - 1].y} ${cp1x},${points[i].y} ${points[i].x},${points[i].y}`
  }
  return d
}

function yAxisLabels(filtered: { score: number }[]): string[] {
  if (!filtered.length) return ['75', '50', '25', '0']
  const scores = filtered.map(h => Number(h.score))
  const minS = Math.max(0, Math.min(...scores) - 5)
  const maxS = Math.min(100, Math.max(...scores) + 5)
  const step = (maxS - minS) / 3
  return [
    Math.round(maxS).toString(),
    Math.round(maxS - step).toString(),
    Math.round(maxS - step * 2).toString(),
    Math.round(minS).toString(),
  ]
}

interface ViewModal {
  llm: string
  promptText: string
  response: string
}

export default function CitationScoreSection({ domainId }: { domainId: string | null }) {
  const [period, setPeriod]         = useState<Period>(7)
  const [barWidth, setBarWidth]     = useState(0)
  const [openCpr, setOpenCpr]       = useState<Record<string, boolean>>({})
  const [data, setData]             = useState<ScoreData | null>(null)
  const [loading, setLoading]       = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [viewModal, setViewModal]   = useState<ViewModal | null>(null)
  const [addingPrompt, setAddingPrompt]   = useState(false)
  const [newPromptText, setNewPromptText] = useState('')
  const [savingPrompt, setSavingPrompt]   = useState(false)
  const [deletingId, setDeletingId]       = useState<string | null>(null)
  const prevDomainId = useRef<string | null>(null)

  const toggleCpr = (id: string) => setOpenCpr(p => ({ ...p, [id]: !p[id] }))

  const fetchScore = useCallback(async () => {
    if (!domainId) return
    setLoading(true)
    setBarWidth(0)
    try {
      const res = await fetch(`/api/citation/score?domain_id=${domainId}`)
      if (!res.ok) throw new Error('Failed to load')
      const json = await res.json()
      setData(json)
      setTimeout(() => setBarWidth(Math.round(Number(json.score))), 80)
    } catch {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [domainId])

  useEffect(() => {
    if (domainId !== prevDomainId.current) {
      prevDomainId.current = domainId
      fetchScore()
    }
  }, [domainId, fetchScore])

  async function handleForceRefresh() {
    if (!domainId || refreshing) return
    setRefreshing(true)
    try {
      await fetch('/api/citation/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId }),
      })
      await fetchScore()
    } finally {
      setRefreshing(false)
    }
  }

  async function handleDeletePrompt(promptId: string) {
    if (deletingId) return
    setDeletingId(promptId)
    try {
      await fetch('/api/prompts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt_id: promptId }),
      })
      await fetchScore()
    } finally {
      setDeletingId(null)
    }
  }

  async function handleAddPrompt() {
    if (!newPromptText.trim() || !domainId || savingPrompt) return
    setSavingPrompt(true)
    try {
      await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId, prompts: [newPromptText.trim()] }),
      })
      setNewPromptText('')
      setAddingPrompt(false)
      await fetchScore()
    } finally {
      setSavingPrompt(false)
    }
  }

  if (!domainId) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f9fafb]">
        <div className="text-center flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#f3f4f6] border border-[#e5e7eb] flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
          </div>
          <p className="text-sm text-[#6b7280]">No domain selected.</p>
          <p className="text-xs text-[#9ca3af]">Add a domain using the switcher in the sidebar.</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#f9fafb]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#111827] border-t-transparent animate-spin" />
          <p className="text-sm text-[#6b7280]">Loading citation data...</p>
        </div>
      </div>
    )
  }

  const score        = Math.round(Number(data?.score ?? 0))
  const delta        = data?.delta ?? 0
  const breakdown    = data?.breakdown ?? {}
  const totalPrompts = data?.total_prompts ?? 0
  const history      = data?.history ?? []
  const issues       = data?.issues ?? []
  const cprRows      = data?.prompts ?? []

  const filteredHistory = filterHistory(history, period)
  const activePath = historyToSvgPath(filteredHistory)
  const yLabels = yAxisLabels(filteredHistory)

  const xLabel = (p: Period) => {
    const f = filterHistory(history, p)
    if (!f.length) {
      const d = new Date(); d.setDate(d.getDate() - p)
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    }
    return new Date(f[0].week_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }

  return (
    <>
      <style>{`
        .modal-scroll::-webkit-scrollbar { width: 5px; }
        .modal-scroll::-webkit-scrollbar-track { background: transparent; }
        .modal-scroll::-webkit-scrollbar-thumb { background: #111827; border-radius: 4px; }
        .modal-scroll { scrollbar-width: thin; scrollbar-color: #111827 transparent; }
      `}</style>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar bg-[#f9fafb]" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 8px 72px' }}>

        {/* Top Score */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col items-center justify-center py-10 gap-5">
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-semibold leading-none tracking-tighter text-[#111827]" style={{ fontSize: 80, fontVariantNumeric: 'tabular-nums' }}>{score}</span>
              <span className="font-light text-[#6b7280]" style={{ fontSize: 28 }}>/ 100</span>
            </div>
            {/* Hand-drawn delta badge */}
            {(() => {
              const pos = delta > 0
              const neg = delta < 0
              const fg     = pos ? '#16a34a' : neg ? '#dc2626' : '#6b7280'
              const bg     = pos ? '#f0fdf4' : neg ? '#fff7f7' : '#f3f4f6'
              const radius = pos
                ? '4px 7px 5px 6px / 6px 4px 7px 5px'
                : neg
                ? '6px 4px 7px 5px / 5px 7px 4px 6px'
                : '5px 7px 6px 4px / 7px 5px 4px 6px'
              const arrowHex = pos ? MOJI.arrowUp : neg ? MOJI.arrowDown : MOJI.arrowFlat
              return (
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '3px 10px 3px 8px',
                  background: bg,
                  border: `2px solid ${fg}`,
                  borderRadius: radius,
                  fontSize: 12,
                  fontWeight: 700,
                  color: fg,
                  letterSpacing: '0.01em',
                }}>
                  <span style={{ fontSize: 14, lineHeight: 1, fontWeight: 900 }}>{neg ? '−' : '+'}</span>
                  {Math.abs(delta)} from last week
                </div>
              )
            })()}
          </div>
          <div className="w-full flex flex-col gap-1.5" style={{ maxWidth: 320 }}>
            <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#e5e7eb]">
              <div className="h-full rounded-full bg-[#111827]" style={{ width: `${barWidth}%`, transition: 'width 0.9s cubic-bezier(0.4,0,0.2,1)' }} />
            </div>
            <div className="flex justify-between">
              <span className="text-xs text-[#6b7280]">0</span>
              <span className="text-xs text-[#6b7280]">{score} / 100</span>
              <span className="text-xs text-[#6b7280]">100</span>
            </div>
          </div>
        </div>

        {/* LLM Breakdown — 4 models */}
        <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
          {LLM_NAMES.map(llm => {
            const cited = breakdown[llm] ?? 0
            const ok = totalPrompts > 0 && cited >= Math.ceil(totalPrompts / 2)
            return (
              <div key={llm} className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col items-center gap-2.5 px-3 py-4">
                <span className="text-xs font-medium text-[#111827]">{LLM_LABELS[llm]}</span>
                {ok ? <OkSvg /> : <XSvg />}
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-sm font-semibold text-[#111827] tabular-nums">{cited} / {totalPrompts}</span>
                  <span className="text-xs text-[#6b7280]">prompts cited</span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Score History */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col">
          <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
            <span className="mr-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
            </span>
            <h1 className="font-medium text-sm text-[#111827] truncate">
              Score History<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Citation score over time</span>
            </h1>
            <div className="flex-1" />
            <div className="flex items-center gap-1 pr-1">
              {([1, 7, 30, 90] as Period[]).map(p => (
                <button key={p} onClick={() => setPeriod(p)} className="px-2.5 py-1 rounded-md text-xs font-medium transition-colors" style={period === p ? { background: '#111827', color: '#ffffff' } : { color: '#6b7280' }}>{p}d</button>
              ))}
            </div>
          </header>
          <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
          <div style={{ padding: '16px 16px 12px' }}>
            {activePath ? (
              <div style={{ display: 'flex', gap: 0, alignItems: 'stretch' }}>
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '4px 8px 0 0', minWidth: 26, textAlign: 'right' }}>
                  {yLabels.map((l, i) => <span key={i} style={{ fontSize: 9, color: '#6b7280', lineHeight: 1 }}>{l}</span>)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <svg viewBox="0 0 600 130" width="100%" height="130" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#111827" stopOpacity="0.06"/>
                        <stop offset="100%" stopColor="#111827" stopOpacity="0"/>
                      </linearGradient>
                    </defs>
                    <line x1="0" y1="5" x2="600" y2="5" stroke="#e5e7eb" strokeWidth="1"/>
                    <line x1="0" y1="47" x2="600" y2="47" stroke="#e5e7eb" strokeWidth="1"/>
                    <line x1="0" y1="89" x2="600" y2="89" stroke="#e5e7eb" strokeWidth="1"/>
                    <line x1="0" y1="125" x2="600" y2="125" stroke="#e5e7eb" strokeWidth="1"/>
                    <path d={activePath} stroke="#111827" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
                    <path d={`${activePath} L 600,128 L 0,128 Z`} fill="url(#chart-fill)"/>
                  </svg>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-[130px]">
                <p className="text-xs text-[#9ca3af]">No history yet — run your first refresh to see the chart.</p>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', paddingLeft: 34, marginTop: 4 }}>
              <span style={{ fontSize: 9, color: '#6b7280' }}>{xLabel(period)}</span>
              <span style={{ fontSize: 9, color: '#6b7280' }}>Now</span>
            </div>
          </div>
        </div>

        {/* What's Pulling Your Score Down */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col overflow-hidden">
          <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
            <span className="mr-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </span>
            <h1 className="font-medium text-sm text-[#111827] truncate">
              What&#39;s Pulling Your Score Down<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Ranked by impact</span>
            </h1>
            <div className="flex-1" />
          </header>
          <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
          {issues.length === 0 ? (
            <div className="px-4 py-6 text-center text-sm text-[#6b7280]">No issues detected — your domain health looks good.</div>
          ) : (
            <div className="flex flex-col divide-y divide-[#e5e7eb]">
              {issues.map(issue => (
                <div key={issue.text} className="flex items-center gap-3 px-4 py-3">
                  <span className="shrink-0 w-2 h-2 rounded-full" style={{ background: issue.dot }} />
                  <span className="flex-1 text-sm text-[#111827]">{issue.text}</span>
                  <span className="text-xs text-[#6b7280] tabular-nums shrink-0 w-28 text-right">{issue.pts}</span>
                  <button className="shrink-0 ml-2 px-2.5 py-1 rounded-md border border-[#e5e7eb] text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors">Fix</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Prompt Level Breakdown */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col">
          <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px] border-b border-transparent">
            <span className="mr-1">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>
            </span>
            <h1 className="font-medium text-sm text-[#111827] truncate">
              Prompt Level Breakdown<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>Every prompt fired, what the AI said, who got cited</span>
            </h1>
            <div className="flex-1" />
            <button
              onClick={() => { setAddingPrompt(true); setNewPromptText('') }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#e5e7eb] text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors mr-1"
            >
              <PlusSvg /> Add prompt
            </button>
          </header>
          <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />

          <div className="grid items-center px-4 py-2 border-b border-[#e5e7eb]" style={{ gridTemplateColumns: '1fr 80px 80px 80px 80px 32px 32px' }}>
            <span className="text-xs font-medium text-[#6b7280]">Prompt</span>
            {LLM_NAMES.map(llm => (
              <span key={llm} className="text-xs font-medium text-[#6b7280] text-center">{LLM_LABELS[llm]}</span>
            ))}
            <span />
            <span />
          </div>

          {cprRows.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm text-[#6b7280]">No citation data yet.</p>
              <p className="text-xs text-[#9ca3af] mt-1">Click Force Refresh below to run your first analysis.</p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[#e5e7eb]">
              {cprRows.map(row => {
                const open = openCpr[row.id]
                return (
                  <div key={row.id}>
                    <div
                      className="grid items-center px-4 py-2.5 cursor-pointer hover:bg-[rgba(243,244,246,0.35)] transition-colors"
                      style={{ gridTemplateColumns: '1fr 80px 80px 80px 80px 32px 32px' }}
                      onClick={() => toggleCpr(row.id)}
                    >
                      <span className="text-sm text-[#111827] truncate pr-2">{row.text}</span>
                      {LLM_NAMES.map(llm => {
                        const cited = row.llms[llm]?.position !== 'not_found'
                        return (
                          <span key={llm} className="flex justify-center">
                            {cited ? <OkSvg /> : <XSvg />}
                          </span>
                        )
                      })}
                      <span className="flex justify-center"><ChevronSvg open={open} /></span>
                      <span className="flex justify-center">
                        <button
                          onClick={e => { e.stopPropagation(); handleDeletePrompt(row.id) }}
                          disabled={deletingId === row.id}
                          className="text-[#9ca3af] hover:text-[#ef4444] transition-colors disabled:opacity-40"
                          title="Delete prompt"
                        >
                          <TrashSvg />
                        </button>
                      </span>
                    </div>

                    {open && (
                      <div className="border-t border-[#e5e7eb] bg-[#f9fafb]">
                        <div className="px-4 py-4 flex flex-col gap-3">
                          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
                            {LLM_NAMES.map(llm => {
                              const result = row.llms[llm]
                              const cited = result?.position !== 'not_found'
                              return (
                                <div
                                  key={llm}
                                  className="flex flex-col gap-1.5 rounded-lg border p-3"
                                  style={{ background: '#ffffff', borderColor: '#e5e7eb' }}
                                >
                                  <div className="flex items-center gap-1.5">
                                    {cited ? <OkSvg /> : <XSvg />}
                                    <span className="text-xs font-medium text-[#111827]">{LLM_LABELS[llm]}</span>
                                  </div>
                                  <div className="flex items-baseline gap-1 flex-wrap mt-0.5">
                                    <span className="text-xs text-[#6b7280] leading-relaxed" style={{ wordBreak: 'break-word' }}>
                                      {result?.raw_response
                                        ? result.raw_response.slice(0, 72) + (result.raw_response.length > 72 ? '…' : '')
                                        : 'No response data'}
                                    </span>
                                    {result?.raw_response && (
                                      <button
                                        onClick={e => { e.stopPropagation(); setViewModal({ llm, promptText: row.text, response: result.raw_response! }) }}
                                        className="text-xs font-medium text-[#6b7280] hover:text-[#111827] whitespace-nowrap transition-colors underline underline-offset-2"
                                      >
                                        view full response
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {/* Add prompt inline row */}
          {addingPrompt && (
            <div className="border-t border-[#e5e7eb] px-4 py-3 flex items-center gap-2 bg-[#f9fafb]">
              <input
                autoFocus
                type="text"
                value={newPromptText}
                onChange={e => setNewPromptText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleAddPrompt(); if (e.key === 'Escape') setAddingPrompt(false) }}
                placeholder="e.g. What's the best tool for managing field service teams?"
                className="flex-1 text-sm bg-white border border-[#e5e7eb] rounded-lg px-3 py-1.5 outline-none focus:border-[#111827] transition-colors placeholder:text-[#9ca3af]"
              />
              <button
                onClick={handleAddPrompt}
                disabled={savingPrompt || !newPromptText.trim()}
                className="px-3 py-1.5 rounded-lg bg-[#111827] text-white text-xs font-medium hover:bg-[#1f2937] transition-colors disabled:opacity-50"
              >
                {savingPrompt ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => setAddingPrompt(false)} className="text-[#9ca3af] hover:text-[#111827] transition-colors">
                <CloseSvg />
              </button>
            </div>
          )}
        </div>

        {/* Next Refresh */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex items-center justify-between px-4 py-3 gap-4">
          <div className="flex items-center gap-6">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-[#6b7280]">Last checked</span>
              <span className="text-xs font-medium text-[#111827]">{formatDate(data?.last_checked ?? null)}</span>
            </div>
            <div className="w-px h-6 bg-[#e5e7eb]" />
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-[#6b7280]">Next refresh</span>
              <span className="text-xs font-medium text-[#111827]">
                {data?.next_refresh ? formatDate(data.next_refresh) : 'Run a refresh to start'}
              </span>
            </div>
          </div>
          <button
            onClick={handleForceRefresh}
            disabled={refreshing}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors disabled:opacity-50"
          >
            {refreshing ? 'Running...' : <><span>Force Refresh</span><ArrowSvg /></>}
          </button>
        </div>

      </div>

      {/* Full Response Modal */}
      {viewModal && (
        <div
          style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.18)' }}
          onClick={() => setViewModal(null)}
        >
          <div
            style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 14, maxWidth: 600, width: '92%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: '1px solid #e5e7eb', background: '#f9fafb', flexShrink: 0 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{LLM_LABELS[viewModal.llm]}</span>
              <span style={{ width: 1, height: 12, background: '#e5e7eb' }} />
              <span style={{ fontSize: 11, color: '#6b7280', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {viewModal.promptText}
              </span>
              <button
                onClick={() => setViewModal(null)}
                style={{ color: '#9ca3af', display: 'flex', alignItems: 'center', flexShrink: 0, marginLeft: 4 }}
                className="hover:text-[#111827] transition-colors"
              >
                <CloseSvg />
              </button>
            </div>
            {/* Body — formatted response */}
            <div className="modal-scroll" style={{ flex: 1, overflowY: 'auto', padding: '14px 18px 18px' }}>
              <MarkdownContent text={viewModal.response} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
