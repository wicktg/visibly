'use client'

import { useState } from 'react'
import { Moji } from '@/components/ui/Moji'

interface Props {
  open: boolean
  onClose: () => void
  onDomainAdded: (domainId: string, domain: string) => void
}

export default function AddDomainModal({ open, onClose, onDomainAdded }: Props) {
  const [view, setView]           = useState<'input' | 'review' | 'setup'>('input')
  const [domain, setDomain]       = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [saving, setSaving]       = useState(false)
  const [error, setError]         = useState('')
  const [domainId, setDomainId]   = useState('')
  const [brandName, setBrandName] = useState('')
  const [prompts, setPrompts]     = useState<string[]>([])
  const [newPrompt, setNewPrompt] = useState('')
  const [copied, setCopied]       = useState(false)

  if (!open) return null

  const cliCommand = `npx visibly-cli setup --domain-id ${domainId}`

  async function handleAnalyze() {
    if (!domain.trim()) return
    setAnalyzing(true)
    setError('')
    try {
      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domain.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to analyze domain')
      setDomainId(data.domain_id)
      setBrandName(data.brand_name)
      setPrompts(data.prompts)
      setView('review')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId, prompts }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to save prompts')
      }
      onDomainAdded(domainId, domain)
      setView('setup')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  function copyCommand() {
    navigator.clipboard.writeText(cliCommand)
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  function removePrompt(i: number) {
    setPrompts(p => p.filter((_, idx) => idx !== i))
  }

  function addPrompt() {
    if (!newPrompt.trim()) return
    setPrompts(p => [...p, newPrompt.trim()])
    setNewPrompt('')
  }

  function handleClose() {
    onClose()
    setView('input')
    setDomain('')
    setPrompts([])
    setError('')
    setCopied(false)
  }

  const STEPS = [
    { num: 1, label: 'Add domain'     },
    { num: 2, label: 'Review prompts' },
    { num: 3, label: 'Install CLI'    },
  ]
  const currentStep = view === 'input' ? 1 : view === 'review' ? 2 : 3

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4"
      onClick={handleClose}
    >
      <div
        className="relative w-full max-w-lg bg-white border border-[#e5e7eb] rounded-2xl flex flex-col overflow-hidden shadow-xl"
        style={{ maxHeight: '90vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e5e7eb] shrink-0">
          <div>
            <h2 className="font-semibold text-[#111827]" style={{ fontSize: 15 }}>
              {view === 'input'  ? 'Add Domain'
               : view === 'review' ? `Review prompts for ${brandName}`
               : 'Start tracking'}
            </h2>
            {view === 'review' && (
              <p className="text-xs text-[#6b7280] mt-0.5">{prompts.length} prompts · edit, delete, or add your own</p>
            )}
            {view === 'setup' && (
              <p className="text-xs text-[#6b7280] mt-0.5">Run the CLI on your server to enable monitoring</p>
            )}
          </div>
          <button onClick={handleClose} className="text-[#9ca3af] hover:text-[#111827] transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {/* Step progress */}
        <div className="flex items-center gap-0 px-6 py-3 border-b border-[#f3f4f6] shrink-0 bg-[#fafafa]">
          {STEPS.map((s, i) => {
            const done   = currentStep > s.num
            const active = currentStep === s.num
            return (
              <div key={s.num} className="flex items-center gap-0" style={{ flex: i < STEPS.length - 1 ? 1 : 'none' }}>
                <div className="flex items-center gap-1.5 shrink-0">
                  <div style={{
                    width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: done ? '#f3f4f6' : active ? '#111827' : 'transparent',
                    border: done ? '1.5px solid #d1d5db' : active ? '1.5px solid #111827' : '1.5px solid #e5e7eb',
                    transition: 'all 0.25s ease',
                  }}>
                    {done ? (
                      <svg width="10" height="10" viewBox="0 0 14 14" fill="none" stroke="#9ca3af" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7 L5.5 10.5 L12 3.5"/></svg>
                    ) : (
                      <span style={{ fontSize: 9, fontWeight: 700, color: active ? '#ffffff' : '#d1d5db', lineHeight: 1 }}>{s.num}</span>
                    )}
                  </div>
                  <span style={{
                    fontSize: 11, fontWeight: active ? 600 : 400,
                    color: active ? '#111827' : done ? '#9ca3af' : '#d1d5db',
                    whiteSpace: 'nowrap', transition: 'color 0.25s ease',
                  }}>
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div style={{ flex: 1, height: 1, background: currentStep > s.num ? '#e5e7eb' : '#f3f4f6', margin: '0 8px', transition: 'background 0.25s ease' }} />
                )}
              </div>
            )
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 no-scrollbar">

          {/* ── Step 1: Input ── */}
          {view === 'input' && (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-[#6b7280]">
                Enter any domain. We&apos;ll fetch the homepage and generate 15 prompts buyers would use to find your product in AI.
              </p>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-[#374151]">Domain</label>
                <input
                  type="text"
                  value={domain}
                  onChange={e => { setDomain(e.target.value); setError('') }}
                  placeholder="freshbooks.com"
                  className="w-full h-10 px-3 rounded-lg bg-white border border-[#d1d5db] text-[#111827] text-sm placeholder:text-[#9ca3af] outline-none focus:border-[#111827] transition-colors"
                  onKeyDown={e => e.key === 'Enter' && handleAnalyze()}
                  autoFocus
                />
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}

          {/* ── Step 2: Review prompts ── */}
          {view === 'review' && (
            <div className="flex flex-col gap-3">
              {prompts.map((p, i) => (
                <div key={i} className="flex items-center gap-2 group">
                  <input
                    type="text"
                    value={p}
                    onChange={e => setPrompts(prev => prev.map((x, idx) => idx === i ? e.target.value : x))}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#f9fafb] border border-[#e5e7eb] text-sm text-[#111827] outline-none focus:border-[#111827] focus:bg-white transition-colors"
                  />
                  <button
                    onClick={() => removePrompt(i)}
                    className="shrink-0 text-[#d1d5db] hover:text-[#ef4444] transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  value={newPrompt}
                  onChange={e => setNewPrompt(e.target.value)}
                  placeholder="Add a custom prompt..."
                  className="flex-1 h-9 px-3 rounded-lg bg-white border border-dashed border-[#d1d5db] text-sm text-[#111827] placeholder:text-[#9ca3af] outline-none focus:border-[#111827] transition-colors"
                  onKeyDown={e => e.key === 'Enter' && addPrompt()}
                />
                <button
                  onClick={addPrompt}
                  className="shrink-0 h-9 px-3 rounded-lg bg-[#f3f4f6] text-xs font-medium text-[#374151] hover:bg-[#e5e7eb] transition-colors"
                >
                  Add
                </button>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}

          {/* ── Step 3: CLI Setup ── */}
          {view === 'setup' && (
            <div className="flex flex-col gap-5">

              {/* Domain confirmed */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10 }}>
                <Moji hex="2714" size={14} label="check" />
                <span style={{ fontSize: 13, color: '#15803d', fontWeight: 500 }}>
                  <span style={{ fontWeight: 700 }}>{domain}</span> added — citation tracking is live
                </span>
              </div>

              {/* What happens next */}
              <div>
                <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.07em', textTransform: 'uppercase', color: '#374151', marginBottom: 12 }}>
                  To enable crawler monitoring &amp; verification
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    { emoji: '1F4E5', text: 'Run the command below in your server\'s project directory' },
                    { emoji: '1F916', text: 'The CLI injects tracking for AI crawler visits (GPTBot, ClaudeBot, etc.)' },
                    { emoji: '2714',  text: 'robots.txt compliance is verified automatically' },
                  ].map((item, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <Moji hex={item.emoji} size={15} label="" style={{ marginTop: 1, flexShrink: 0 }} />
                      <span style={{ fontSize: 13, color: '#374151', lineHeight: 1.5 }}>{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Terminal block */}
              <div style={{ background: '#0d0d0d', borderRadius: 12, overflow: 'hidden' }}>
                <div style={{
                  padding: '8px 14px', borderBottom: '1px solid rgba(255,255,255,0.07)',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  {['#ff5f57', '#febc2e', '#28c840'].map(c => (
                    <div key={c} style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />
                  ))}
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', marginLeft: 6, fontFamily: 'monospace', letterSpacing: '0.03em' }}>
                    Terminal
                  </span>
                </div>
                <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
                  <code style={{ fontSize: 12, color: '#a3e635', fontFamily: 'ui-monospace, SFMono-Regular, monospace', flex: 1, wordBreak: 'break-all', lineHeight: 1.6 }}>
                    {cliCommand}
                  </code>
                  <button
                    onClick={copyCommand}
                    style={{
                      flexShrink: 0, height: 30, paddingInline: 12,
                      background: copied ? 'rgba(22,163,74,0.25)' : 'rgba(255,255,255,0.08)',
                      border: `1px solid ${copied ? 'rgba(22,163,74,0.5)' : 'rgba(255,255,255,0.14)'}`,
                      borderRadius: 7, color: copied ? '#86efac' : '#e5e7eb',
                      fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                      display: 'flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap',
                    }}
                  >
                    {copied ? (
                      <>
                        <svg width="10" height="10" viewBox="0 0 14 14" fill="none" stroke="#86efac" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M2 7 L5.5 10.5 L12 3.5"/></svg>
                        Copied
                      </>
                    ) : 'Copy'}
                  </button>
                </div>
              </div>

              <p style={{ fontSize: 11, color: '#9ca3af', lineHeight: 1.6 }}>
                You can also find this command anytime in the <span style={{ color: '#6b7280', fontWeight: 500 }}>LLM Coverage</span> section of your dashboard.
              </p>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2 px-6 py-4 border-t border-[#e5e7eb]">
          {view === 'input' && (
            <button
              onClick={handleAnalyze}
              disabled={analyzing || !domain.trim()}
              className="h-9 px-4 rounded-lg bg-[#111827] text-sm font-medium text-white hover:bg-[#374151] transition-colors disabled:opacity-50"
            >
              {analyzing ? 'Analyzing...' : 'Analyze Domain'}
            </button>
          )}
          {view === 'review' && (
            <>
              <button
                onClick={() => setView('input')}
                className="h-9 px-4 rounded-lg border border-[#e5e7eb] text-sm font-medium text-[#374151] hover:bg-[#f3f4f6] transition-colors"
              >
                Back
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#111827] text-sm font-medium text-white hover:bg-[#374151] transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save & Start Tracking'}
              </button>
            </>
          )}
          {view === 'setup' && (
            <button
              onClick={handleClose}
              className="h-9 px-4 rounded-lg bg-[#111827] text-sm font-medium text-white hover:bg-[#374151] transition-colors"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
