'use client'

import { useState, useEffect, CSSProperties } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Moji } from '@/components/ui/Moji'

// ── Constants ─────────────────────────────────────────────────────────────────

const ROLES = [
  { label: 'Founder / CEO',   emoji: '1F680' },
  { label: 'Marketer',        emoji: '1F4E2' },
  { label: 'Developer',       emoji: '1F4BB' },
  { label: 'SEO Specialist',  emoji: '1F50D' },
  { label: 'Growth Manager',  emoji: '1F4C8' },
  { label: 'Other',           emoji: '2728'  },
]

const SOURCES = [
  { id: 'twitter',  label: 'Twitter / X',   emoji: '1F426' },
  { id: 'reddit',   label: 'Reddit',        emoji: '1F4AC' },
  { id: 'google',   label: 'Google Search', emoji: '1F310' },
  { id: 'youtube',  label: 'YouTube',       emoji: '1F3AC' },
  { id: 'friend',   label: 'Word of mouth', emoji: '1F442' },
  { id: 'other',    label: 'Other',         emoji: '2728'  },
]

const PURPOSES = [
  { id: 'crawls',      label: 'Track AI crawler behavior',  emoji: '1F916' },
  { id: 'citations',   label: 'Improve LLM citation score', emoji: '1F3AF' },
  { id: 'visibility',  label: 'Monitor search visibility',  emoji: '1F441' },
  { id: 'competitors', label: 'Competitive analysis',       emoji: '1F3C6' },
  { id: 'content',     label: 'Optimize content for AI',    emoji: '1F4DD' },
  { id: 'other',       label: 'Other',                      emoji: '2728'  },
]

const STEP_LABELS = [
  { num: 1, title: 'Your profile',  desc: 'Name & role'        },
  { num: 2, title: 'Your goals',    desc: 'Purpose & discovery' },
  { num: 3, title: 'Your domain',   desc: 'Start tracking'      },
]

function deriveUsername(email: string): string {
  return email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase()
}

// ── Style helpers ─────────────────────────────────────────────────────────────

const labelStyle: CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
  color: '#374151',
  marginBottom: 8,
  fontFamily: 'var(--font-lato)',
}

const inputStyle: CSSProperties = {
  width: '100%',
  height: 42,
  padding: '0 14px',
  borderRadius: 10,
  background: '#ffffff',
  border: '1.5px solid #e5e7eb',
  color: '#111827',
  fontSize: 14,
  outline: 'none',
  fontFamily: 'var(--font-lato)',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
}

function pillStyle(selected: boolean): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingInline: 16,
    borderRadius: 8,
    border: `1.5px solid ${selected ? '#9ca3af' : '#e5e7eb'}`,
    background: selected ? '#f3f4f6' : '#ffffff',
    color: selected ? '#111827' : '#6b7280',
    fontSize: 13,
    fontWeight: selected ? 600 : 400,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    fontFamily: 'var(--font-lato)',
    whiteSpace: 'nowrap',
  }
}

function primaryBtnStyle(disabled: boolean): CSSProperties {
  return {
    height: 44,
    paddingInline: 32,
    borderRadius: 10,
    background: disabled ? '#e5e7eb' : '#0a0a0a',
    color: disabled ? '#9ca3af' : '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'background 0.15s ease',
    fontFamily: 'var(--font-lato)',
  }
}

// ── Check icon ────────────────────────────────────────────────────────────────

function Check({ size = 12, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 7 L5.5 10.5 L12 3.5" />
    </svg>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function OnboardingPage() {
  const router  = useRouter()
  const supabase = createClient()

  const [mounted, setMounted]   = useState(false)
  const [step, setStep]         = useState<1 | 2 | 3>(1)
  const [visible, setVisible]   = useState(true)
  const [userEmail, setUserEmail] = useState('')
  const [userMeta, setUserMeta]   = useState<Record<string, unknown>>({})

  // Step 1
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName]   = useState('')
  const [role, setRole]           = useState('')

  // Step 2
  const [source, setSource]           = useState('')
  const [sourceOther, setSourceOther] = useState('')
  const [purposes, setPurposes]       = useState<string[]>([])

  // Step 3
  const [domain, setDomain]         = useState('')
  const [adding, setAdding]         = useState(false)
  const [domainError, setDomainError] = useState('')
  const [domainId, setDomainId]     = useState('')
  const [domainAdded, setDomainAdded] = useState(false)
  const [copied, setCopied]         = useState(false)
  const [finishing, setFinishing]   = useState(false)

  const username = (userMeta?.username as string) || deriveUsername(userEmail)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUserEmail(user.email ?? '')
      const meta = user.user_metadata ?? {}
      setUserMeta(meta)
      setFirstName((meta.first_name as string) || '')
      setLastName((meta.last_name as string) || '')
    })
    const t = setTimeout(() => setMounted(true), 30)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function transition(next: 1 | 2 | 3) {
    setVisible(false)
    setTimeout(() => { setStep(next); setVisible(true) }, 220)
  }

  async function handleAddDomain() {
    if (!domain.trim()) return
    setAdding(true)
    setDomainError('')
    try {
      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domain.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to add domain')
      await fetch('/api/prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: data.domain_id, prompts: data.prompts }),
      })
      setDomainId(data.domain_id)
      setDomainAdded(true)
    } catch (e: unknown) {
      setDomainError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setAdding(false)
    }
  }

  async function handleFinish() {
    setFinishing(true)
    await fetch('/api/onboarding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ first_name: firstName, last_name: lastName, role, hear_about: source, hear_about_other: sourceOther, purposes }),
    })
    router.push('/dashboard')
  }

  function copyCommand() {
    navigator.clipboard.writeText(`npx visibly-cli setup --domain-id ${domainId}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  const step1Valid = !!role && firstName.trim().length > 0
  const step2Valid = purposes.length > 0 && !!source

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        background: '#f9fafb',
        opacity: mounted ? 1 : 0,
        transition: 'opacity 0.4s ease',
      }}
    >
      {/* ── Left Panel ────────────────────────────────────────────────────── */}
      <div
        style={{
          width: 320,
          flexShrink: 0,
          background: '#ffffff',
          borderRight: '1px solid #f0f0f0',
          display: 'flex',
          flexDirection: 'column',
          padding: '40px 36px',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Subtle dot grid */}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.055) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
          pointerEvents: 'none',
        }} />

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 64, position: 'relative' }}>
          <Image src="/logo.png" alt="Visibly" width={32} height={32} style={{ borderRadius: 8 }} />
          <span style={{ fontFamily: 'var(--font-bricolage)', fontSize: 17, fontWeight: 700, color: '#0a0a0a' }}>
            Visibly
          </span>
        </div>

        {/* Step indicators */}
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
          {STEP_LABELS.map(({ num, title, desc }, i) => {
            const isActive = step === num
            const isDone   = step > num
            return (
              <div key={num} style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                {/* Circle + connector */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background:  isDone   ? '#f3f4f6' : isActive ? '#0a0a0a' : 'transparent',
                      border:      isDone   ? '2px solid #d1d5db'
                                 : isActive ? '2px solid #0a0a0a'
                                 : '2px solid #e5e7eb',
                      transition: 'all 0.35s ease',
                    }}
                  >
                    {isDone ? (
                      <Check size={12} color="#9ca3af" />
                    ) : (
                      <span style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: isActive ? '#ffffff' : '#9ca3af',
                        fontFamily: 'var(--font-lato)',
                      }}>
                        {String(num).padStart(2, '0')}
                      </span>
                    )}
                  </div>

                  {i < STEP_LABELS.length - 1 && (
                    <div style={{
                      width: 2,
                      height: 52,
                      background: step > num ? '#e5e7eb' : '#f3f4f6',
                      transition: 'background 0.35s ease',
                      margin: '5px 0',
                      borderRadius: 1,
                    }} />
                  )}
                </div>

                {/* Labels */}
                <div style={{ paddingTop: 4 }}>
                  <span style={{
                    fontSize: 14,
                    fontWeight: isActive ? 600 : 400,
                    color: isActive ? '#111827' : isDone ? '#6b7280' : '#9ca3af',
                    fontFamily: 'var(--font-lato)',
                    transition: 'color 0.3s ease',
                    display: 'block',
                    lineHeight: 1.2,
                  }}>
                    {title}
                  </span>
                  <span style={{
                    fontSize: 12,
                    color: isActive ? '#6b7280' : '#d1d5db',
                    fontFamily: 'var(--font-lato)',
                    transition: 'color 0.3s ease',
                    display: 'block',
                    marginTop: 2,
                    marginBottom: i < STEP_LABELS.length - 1 ? 52 : 0,
                  }}>
                    {desc}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        {/* Bottom tagline */}
        <div style={{ marginTop: 'auto', position: 'relative', paddingTop: 32 }}>
          <p style={{ fontSize: 12, color: '#9ca3af', lineHeight: 1.7, fontFamily: 'var(--font-lato)' }}>
            Get your SaaS cited and<br />recommended by AI.
          </p>
        </div>
      </div>

      {/* ── Right Panel ───────────────────────────────────────────────────── */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflowY: 'auto',
          padding: '48px 32px',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 520,
            opacity:   visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(12px)',
            transition: 'opacity 0.22s ease, transform 0.22s ease',
          }}
        >
          {/* Step badge */}
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            height: 24,
            paddingInline: 10,
            borderRadius: 6,
            background: '#f3f4f6',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#6b7280',
            marginBottom: 20,
            fontFamily: 'var(--font-lato)',
          }}>
            Step {step} of 3
          </div>

          {/* ── Step 1 ── */}
          {step === 1 && (
            <>
              <div style={{ marginBottom: 12 }}>
                <Moji hex="1F44B" size={36} label="wave" />
              </div>
              <h1 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 32, fontWeight: 800, color: '#0a0a0a', margin: '0 0 8px', lineHeight: 1.15 }}>
                Welcome to Visibly
              </h1>
              <p style={{ fontSize: 15, color: '#6b7280', marginBottom: 36, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                Tell us a bit about yourself so we can personalize your experience.
              </p>

              {/* Name row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 18 }}>
                <div>
                  <label style={labelStyle}>First Name</label>
                  <input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Alex" style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Last Name</label>
                  <input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Johnson" style={inputStyle} />
                </div>
              </div>

              {/* Username */}
              <div style={{ marginBottom: 30 }}>
                <label style={labelStyle}>Username</label>
                <div style={{ position: 'relative' }}>
                  <input
                    value={username}
                    readOnly
                    style={{ ...inputStyle, background: '#f9fafb', color: '#6b7280', cursor: 'default', paddingRight: 120 }}
                  />
                  <span style={{
                    position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                    fontSize: 9, fontWeight: 700, letterSpacing: '0.08em', color: '#9ca3af',
                    textTransform: 'uppercase', fontFamily: 'var(--font-lato)',
                  }}>
                    Auto-generated
                  </span>
                </div>
              </div>

              {/* Role */}
              <div style={{ marginBottom: 40 }}>
                <label style={labelStyle}>What is your role?</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ROLES.map(r => (
                    <button key={r.label} onClick={() => setRole(r.label)} style={pillStyle(role === r.label)}>
                      <Moji hex={r.emoji} size={14} label={r.label} />
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button onClick={() => transition(2)} disabled={!step1Valid} style={primaryBtnStyle(!step1Valid)}>
                  Continue →
                </button>
              </div>
            </>
          )}

          {/* ── Step 2 ── */}
          {step === 2 && (
            <>
              <div style={{ marginBottom: 12 }}>
                <Moji hex="1F4A1" size={36} label="lightbulb" />
              </div>
              <h1 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 32, fontWeight: 800, color: '#0a0a0a', margin: '0 0 8px', lineHeight: 1.15 }}>
                How can we help?
              </h1>
              <p style={{ fontSize: 15, color: '#6b7280', marginBottom: 36, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                Help us understand what you&apos;re looking to achieve.
              </p>

              {/* Source */}
              <div style={{ marginBottom: 30 }}>
                <label style={labelStyle}>Where did you hear about us?</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {SOURCES.map(s => (
                    <button key={s.id} onClick={() => setSource(s.id)} style={pillStyle(source === s.id)}>
                      <Moji hex={s.emoji} size={14} label={s.label} />
                      {s.label}
                    </button>
                  ))}
                </div>
                {source === 'other' && (
                  <input
                    value={sourceOther}
                    onChange={e => setSourceOther(e.target.value)}
                    placeholder="Tell us where…"
                    style={{ ...inputStyle, marginTop: 12 }}
                    autoFocus
                  />
                )}
              </div>

              {/* Purposes */}
              <div style={{ marginBottom: 40 }}>
                <label style={labelStyle}>
                  What are you here to do?{' '}
                  <span style={{ color: '#9ca3af', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
                    (select all that apply)
                  </span>
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {PURPOSES.map(p => {
                    const sel = purposes.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        onClick={() => setPurposes(prev => sel ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                        style={pillStyle(sel)}
                      >
                        <Moji hex={p.emoji} size={14} label={p.label} />
                        {p.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Footer */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <button onClick={() => transition(1)} style={{ height: 44, paddingInline: 16, background: 'transparent', border: 'none', color: '#6b7280', fontSize: 14, cursor: 'pointer', fontFamily: 'var(--font-lato)' }}>
                  ← Back
                </button>
                <button onClick={() => transition(3)} disabled={!step2Valid} style={primaryBtnStyle(!step2Valid)}>
                  Continue →
                </button>
              </div>
            </>
          )}

          {/* ── Step 3 ── */}
          {step === 3 && (
            <>
              <div style={{ marginBottom: 12 }}>
                <Moji hex={domainAdded ? '1F389' : '1F310'} size={36} label={domainAdded ? 'celebrate' : 'globe'} />
              </div>
              <h1 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 32, fontWeight: 800, color: '#0a0a0a', margin: '0 0 8px', lineHeight: 1.15 }}>
                {domainAdded ? 'You\'re all set!' : 'Add your first domain'}
              </h1>
              <p style={{ fontSize: 15, color: '#6b7280', marginBottom: 36, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                {domainAdded
                  ? 'Run this command in your project directory to activate bot tracking.'
                  : 'Enter the domain you want to track. We\'ll generate AI search prompts and set up monitoring automatically.'}
              </p>

              {!domainAdded ? (
                <>
                  <div style={{ marginBottom: 8 }}>
                    <label style={labelStyle}>Your domain</label>
                    <div style={{ display: 'flex', gap: 10 }}>
                      <input
                        value={domain}
                        onChange={e => { setDomain(e.target.value); setDomainError('') }}
                        placeholder="yoursite.com"
                        style={{ ...inputStyle, flex: 1 }}
                        onKeyDown={e => e.key === 'Enter' && handleAddDomain()}
                      />
                      <button
                        onClick={handleAddDomain}
                        disabled={adding || !domain.trim()}
                        style={{
                          height: 42, paddingInline: 22, borderRadius: 10,
                          background: adding || !domain.trim() ? '#e5e7eb' : '#0a0a0a',
                          color: adding || !domain.trim() ? '#9ca3af' : '#ffffff',
                          fontSize: 14, fontWeight: 600, border: 'none',
                          cursor: adding || !domain.trim() ? 'not-allowed' : 'pointer',
                          whiteSpace: 'nowrap', transition: 'all 0.15s',
                          fontFamily: 'var(--font-lato)',
                        }}
                      >
                        {adding ? 'Adding…' : 'Start Tracking'}
                      </button>
                    </div>
                  </div>
                  {domainError && (
                    <p style={{ fontSize: 12, color: '#ef4444', marginBottom: 8, fontFamily: 'var(--font-lato)' }}>{domainError}</p>
                  )}

                  <div style={{ marginTop: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <button onClick={() => transition(2)} style={{ height: 44, paddingInline: 16, background: 'transparent', border: 'none', color: '#6b7280', fontSize: 14, cursor: 'pointer', fontFamily: 'var(--font-lato)' }}>
                      ← Back
                    </button>
                    <button
                      onClick={handleFinish}
                      disabled={finishing}
                      style={{ height: 44, paddingInline: 20, borderRadius: 10, background: 'transparent', border: '1.5px solid #e5e7eb', color: '#6b7280', fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'var(--font-lato)' }}
                    >
                      Skip for now
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Success badge */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24,
                    padding: '12px 16px', background: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: 10,
                  }}>
                    <div style={{
                      width: 26, height: 26, borderRadius: '50%', background: '#dcfce7',
                      border: '1.5px solid #86efac', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                    }}>
                      <Check size={12} color="#16a34a" />
                    </div>
                    <span style={{ fontSize: 14, color: '#15803d', fontWeight: 600, fontFamily: 'var(--font-lato)' }}>
                      Domain added — tracking begins once the CLI is installed
                    </span>
                  </div>

                  {/* Terminal block */}
                  <div style={{ background: '#0d0d0d', borderRadius: 14, overflow: 'hidden', marginBottom: 12 }}>
                    <div style={{
                      padding: '10px 16px', borderBottom: '1px solid rgba(255,255,255,0.07)',
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      {['#ff5f57', '#febc2e', '#28c840'].map(c => (
                        <div key={c} style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />
                      ))}
                      <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', marginLeft: 8, fontFamily: 'monospace', letterSpacing: '0.03em' }}>
                        Terminal
                      </span>
                    </div>
                    <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                      <code style={{ fontSize: 13, color: '#a3e635', fontFamily: 'ui-monospace, SFMono-Regular, monospace', flex: 1, wordBreak: 'break-all', lineHeight: 1.5 }}>
                        npx visibly-cli setup --domain-id {domainId}
                      </code>
                      <button
                        onClick={copyCommand}
                        style={{
                          flexShrink: 0, height: 32, paddingInline: 14,
                          background: copied ? 'rgba(22,163,74,0.3)' : 'rgba(255,255,255,0.08)',
                          border: `1px solid ${copied ? 'rgba(22,163,74,0.5)' : 'rgba(255,255,255,0.14)'}`,
                          borderRadius: 7, color: copied ? '#86efac' : '#ffffff',
                          fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
                          fontFamily: 'var(--font-lato)', display: 'flex', alignItems: 'center', gap: 5,
                        }}
                      >
                        {copied ? <><Check size={10} color="#86efac" /> Copied</> : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <p style={{ fontSize: 12, color: '#9ca3af', marginBottom: 40, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                    Run this in your server&apos;s project directory. You can also find this command anytime in the LLM Coverage section.
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      onClick={handleFinish}
                      disabled={finishing}
                      style={primaryBtnStyle(finishing)}
                    >
                      {finishing ? 'Setting up…' : 'Go to Dashboard →'}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
