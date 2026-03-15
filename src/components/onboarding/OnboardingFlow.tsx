'use client'

import { useState, useEffect, CSSProperties } from 'react'
import Image from 'next/image'

interface Props {
  userEmail: string
  userMeta: Record<string, unknown>
  onComplete: (domainId: string) => void
  onDismiss: () => void
}

const ROLES = [
  'Founder / CEO',
  'Marketer',
  'Developer',
  'SEO Specialist',
  'Growth Manager',
  'Other',
]

const SOURCES = [
  { id: 'twitter',  label: 'Twitter / X'   },
  { id: 'reddit',   label: 'Reddit'         },
  { id: 'google',   label: 'Google Search'  },
  { id: 'youtube',  label: 'YouTube'        },
  { id: 'friend',   label: 'Word of mouth'  },
  { id: 'other',    label: 'Other'          },
]

const PURPOSES = [
  { id: 'crawls',      label: 'Track AI crawler behavior'     },
  { id: 'citations',   label: 'Improve LLM citation score'    },
  { id: 'visibility',  label: 'Monitor search visibility'     },
  { id: 'competitors', label: 'Competitive analysis'          },
  { id: 'content',     label: 'Optimize content for AI'       },
  { id: 'other',       label: 'Other'                         },
]

const STEP_LABELS = ['Your profile', 'Your goals', 'Your domain']

function deriveUsername(email: string): string {
  return email.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase()
}

// ── Style helpers ────────────────────────────────────────────────────────────

const label: CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.07em',
  textTransform: 'uppercase',
  color: '#374151',
  marginBottom: 8,
  fontFamily: 'var(--font-lato)',
}

const input: CSSProperties = {
  width: '100%',
  height: 40,
  padding: '0 12px',
  borderRadius: 10,
  background: '#ffffff',
  border: '1.5px solid #e5e7eb',
  color: '#111827',
  fontSize: 13,
  outline: 'none',
  fontFamily: 'var(--font-lato)',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
}

function pill(selected: boolean): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingInline: 14,
    borderRadius: 8,
    border: `1.5px solid ${selected ? '#0a0a0a' : '#e5e7eb'}`,
    background: selected ? '#0a0a0a' : '#ffffff',
    color: selected ? '#ffffff' : '#374151',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    fontFamily: 'var(--font-lato)',
    whiteSpace: 'nowrap',
  }
}

function primaryBtn(disabled: boolean): CSSProperties {
  return {
    height: 40,
    paddingInline: 24,
    borderRadius: 10,
    background: disabled ? '#e5e7eb' : '#0a0a0a',
    color: disabled ? '#9ca3af' : '#ffffff',
    fontSize: 13,
    fontWeight: 600,
    border: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    transition: 'background 0.15s ease',
    fontFamily: 'var(--font-lato)',
  }
}

const backBtn: CSSProperties = {
  height: 40,
  paddingInline: 16,
  borderRadius: 10,
  background: 'transparent',
  color: '#6b7280',
  fontSize: 13,
  fontWeight: 500,
  border: 'none',
  cursor: 'pointer',
  fontFamily: 'var(--font-lato)',
}

const ghostBtn: CSSProperties = {
  height: 40,
  paddingInline: 16,
  borderRadius: 10,
  background: 'transparent',
  color: '#6b7280',
  fontSize: 13,
  fontWeight: 500,
  border: '1.5px solid #e5e7eb',
  cursor: 'pointer',
  fontFamily: 'var(--font-lato)',
}

// ── Checkmark SVG ────────────────────────────────────────────────────────────

function Check({ size = 12, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 7 L5.5 10.5 L12 3.5" />
    </svg>
  )
}

// ── Main Component ───────────────────────────────────────────────────────────

export default function OnboardingFlow({ userEmail, userMeta, onComplete, onDismiss }: Props) {
  const [step, setStep]             = useState<1 | 2 | 3>(1)
  const [visible, setVisible]       = useState(true)
  const [mounted, setMounted]       = useState(false)

  // Step 1
  const [firstName, setFirstName]   = useState((userMeta?.first_name as string) || '')
  const [lastName, setLastName]     = useState((userMeta?.last_name as string) || '')
  const username                    = (userMeta?.username as string) || deriveUsername(userEmail)
  const [role, setRole]             = useState('')

  // Step 2
  const [source, setSource]         = useState('')
  const [sourceOther, setSourceOther] = useState('')
  const [purposes, setPurposes]     = useState<string[]>([])

  // Step 3
  const [domain, setDomain]         = useState('')
  const [adding, setAdding]         = useState(false)
  const [domainError, setDomainError] = useState('')
  const [domainId, setDomainId]     = useState('')
  const [domainAdded, setDomainAdded] = useState(false)
  const [copied, setCopied]         = useState(false)

  useEffect(() => {
    // Trigger entrance animation
    const t = setTimeout(() => setMounted(true), 30)
    return () => clearTimeout(t)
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

      // Auto-save prompts so user doesn't have to review during onboarding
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

  async function saveProfile() {
    await fetch('/api/onboarding', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name:        firstName,
        last_name:         lastName,
        role,
        hear_about:        source,
        hear_about_other:  sourceOther,
        purposes,
      }),
    })
  }

  async function handleFinish() {
    await saveProfile()
    onComplete(domainId)
  }

  async function handleDismiss() {
    await saveProfile()
    onDismiss()
  }

  function copyCommand() {
    navigator.clipboard.writeText(`npx visibly-cli setup --domain-id ${domainId}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }

  const step1Valid = !!role && firstName.trim().length > 0
  const step2Valid = purposes.length > 0 && !!source

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        background: mounted ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0)',
        backdropFilter: mounted ? 'blur(6px)' : 'blur(0px)',
        transition: 'background 0.35s ease, backdrop-filter 0.35s ease',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 880,
          maxHeight: '92vh',
          display: 'flex',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 32px 80px rgba(0,0,0,0.35)',
          transform: mounted ? 'translateY(0) scale(1)' : 'translateY(24px) scale(0.98)',
          opacity: mounted ? 1 : 0,
          transition: 'transform 0.4s cubic-bezier(0.34,1.26,0.64,1), opacity 0.35s ease',
        }}
      >

        {/* ── Left Panel ── */}
        <div
          style={{
            width: 268,
            flexShrink: 0,
            background: '#ffffff',
            borderRight: '1px solid #f0f0f0',
            display: 'flex',
            flexDirection: 'column',
            padding: '32px 28px',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Subtle dot grid texture */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.06) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
              pointerEvents: 'none',
            }}
          />

          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 44, position: 'relative' }}>
            <Image src="/logo.png" alt="Visibly" width={30} height={30} style={{ borderRadius: 7 }} />
            <span style={{ fontFamily: 'var(--font-bricolage)', fontSize: 16, fontWeight: 700, color: '#0a0a0a' }}>
              Visibly
            </span>
          </div>

          {/* Step indicators */}
          <div style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
            {STEP_LABELS.map((lbl, i) => {
              const n        = i + 1
              const isActive = step === n
              const isDone   = step > n
              return (
                <div key={n} style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                  {/* Circle + line */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background:  isDone   ? '#966fd6' : isActive ? '#0a0a0a' : 'transparent',
                        border:      isDone   ? '2px solid #966fd6'
                                   : isActive ? '2px solid #0a0a0a'
                                   : '2px solid #d1d5db',
                        transition: 'all 0.35s ease',
                      }}
                    >
                      {isDone ? (
                        <Check size={11} color="#fff" />
                      ) : (
                        <span style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: isActive ? '#ffffff' : '#9ca3af',
                          fontFamily: 'var(--font-lato)',
                        }}>
                          {String(n).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    {i < STEP_LABELS.length - 1 && (
                      <div
                        style={{
                          width: 2,
                          height: 42,
                          background: step > n ? '#966fd6' : '#e5e7eb',
                          transition: 'background 0.35s ease',
                          margin: '4px 0',
                          borderRadius: 1,
                        }}
                      />
                    )}
                  </div>

                  {/* Label */}
                  <div style={{ paddingTop: 5 }}>
                    <span
                      style={{
                        fontSize: 13,
                        fontWeight: isActive ? 600 : 400,
                        color: isActive ? '#111827'
                             : isDone   ? '#6b7280'
                             : '#9ca3af',
                        fontFamily: 'var(--font-lato)',
                        transition: 'color 0.3s ease',
                        display: 'block',
                        marginBottom: i < STEP_LABELS.length - 1 ? 42 : 0,
                      }}
                    >
                      {lbl}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Bottom tagline */}
          <div style={{ marginTop: 'auto', position: 'relative', paddingTop: 24 }}>
            <p style={{
              fontSize: 11,
              color: '#9ca3af',
              lineHeight: 1.7,
              fontFamily: 'var(--font-lato)',
            }}>
              Get your SaaS cited and<br />recommended by AI.
            </p>
          </div>
        </div>

        {/* ── Right Panel ── */}
        <div
          style={{
            flex: 1,
            background: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            minWidth: 0,
          }}
        >
          {/* Dismiss button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 20px 0', flexShrink: 0 }}>
            <button
              onClick={handleDismiss}
              title="Skip setup"
              style={{
                width: 28,
                height: 28,
                borderRadius: 7,
                background: 'transparent',
                border: '1.5px solid #e5e7eb',
                color: '#9ca3af',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
            >
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="2" y1="2" x2="12" y2="12" />
                <line x1="12" y1="2" x2="2" y2="12" />
              </svg>
            </button>
          </div>

          {/* Animated content area */}
          <div
            style={{
              flex: 1,
              padding: '24px 44px 20px',
              opacity:    visible ? 1 : 0,
              transform:  visible ? 'translateY(0)' : 'translateY(10px)',
              transition: 'opacity 0.22s ease, transform 0.22s ease',
            }}
          >
            {/* Step counter */}
            <div style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#9ca3af',
              textTransform: 'uppercase',
              marginBottom: 10,
              fontFamily: 'var(--font-lato)',
            }}>
              Step {step} of 3
            </div>

            {/* ── Step 1 ── */}
            {step === 1 && (
              <>
                <h2 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 26, fontWeight: 800, color: '#0a0a0a', margin: '0 0 6px', lineHeight: 1.2 }}>
                  Welcome to Visibly
                </h2>
                <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 28, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                  Tell us a bit about yourself so we can personalize your experience.
                </p>

                {/* Name row */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                  <div>
                    <label style={label}>First Name</label>
                    <input
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      placeholder="Alex"
                      style={input}
                    />
                  </div>
                  <div>
                    <label style={label}>Last Name</label>
                    <input
                      value={lastName}
                      onChange={e => setLastName(e.target.value)}
                      placeholder="Johnson"
                      style={input}
                    />
                  </div>
                </div>

                {/* Username */}
                <div style={{ marginBottom: 26 }}>
                  <label style={label}>Username</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      value={username}
                      readOnly
                      style={{ ...input, background: '#f9fafb', color: '#6b7280', cursor: 'default', paddingRight: 110 }}
                    />
                    <span style={{
                      position: 'absolute',
                      right: 12,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      fontSize: 9,
                      fontWeight: 700,
                      letterSpacing: '0.08em',
                      color: '#9ca3af',
                      textTransform: 'uppercase',
                      fontFamily: 'var(--font-lato)',
                    }}>
                      Auto-generated
                    </span>
                  </div>
                </div>

                {/* Role */}
                <div>
                  <label style={label}>What is your role?</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {ROLES.map(r => (
                      <button key={r} onClick={() => setRole(r)} style={pill(role === r)}>
                        {role === r && <Check size={10} color="#ffffff" />}
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ── Step 2 ── */}
            {step === 2 && (
              <>
                <h2 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 26, fontWeight: 800, color: '#0a0a0a', margin: '0 0 6px', lineHeight: 1.2 }}>
                  How can we help?
                </h2>
                <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 28, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                  Help us understand what you&apos;re looking to achieve.
                </p>

                {/* Source */}
                <div style={{ marginBottom: 26 }}>
                  <label style={label}>Where did you hear about us?</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {SOURCES.map(s => (
                      <button key={s.id} onClick={() => setSource(s.id)} style={pill(source === s.id)}>
                        {source === s.id && <Check size={10} color="#ffffff" />}
                        {s.label}
                      </button>
                    ))}
                  </div>
                  {source === 'other' && (
                    <input
                      value={sourceOther}
                      onChange={e => setSourceOther(e.target.value)}
                      placeholder="Tell us where…"
                      style={{ ...input, marginTop: 10 }}
                      autoFocus
                    />
                  )}
                </div>

                {/* Purposes */}
                <div>
                  <label style={label}>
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
                          style={pill(sel)}
                        >
                          {sel && <Check size={10} color="#ffffff" />}
                          {p.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ── Step 3 ── */}
            {step === 3 && (
              <>
                <h2 style={{ fontFamily: 'var(--font-bricolage)', fontSize: 26, fontWeight: 800, color: '#0a0a0a', margin: '0 0 6px', lineHeight: 1.2 }}>
                  {domainAdded ? 'You\'re all set!' : 'Add your first domain'}
                </h2>
                <p style={{ fontSize: 13, color: '#6b7280', marginBottom: 28, fontFamily: 'var(--font-lato)', lineHeight: 1.5 }}>
                  {domainAdded
                    ? 'Run this command in your server\'s project directory to install bot tracking.'
                    : 'Enter the domain you want to track. We\'ll generate AI search prompts and set up monitoring automatically.'}
                </p>

                {!domainAdded ? (
                  <>
                    <div style={{ marginBottom: domainError ? 8 : 0 }}>
                      <label style={label}>Your domain</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          value={domain}
                          onChange={e => { setDomain(e.target.value); setDomainError('') }}
                          placeholder="yoursite.com"
                          style={{ ...input, flex: 1 }}
                          onKeyDown={e => e.key === 'Enter' && handleAddDomain()}
                        />
                        <button
                          onClick={handleAddDomain}
                          disabled={adding || !domain.trim()}
                          style={{
                            height: 40,
                            paddingInline: 20,
                            borderRadius: 10,
                            background: adding || !domain.trim() ? '#e5e7eb' : '#0a0a0a',
                            color: adding || !domain.trim() ? '#9ca3af' : '#ffffff',
                            fontSize: 13,
                            fontWeight: 600,
                            border: 'none',
                            cursor: adding || !domain.trim() ? 'not-allowed' : 'pointer',
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s',
                            fontFamily: 'var(--font-lato)',
                          }}
                        >
                          {adding ? 'Adding…' : 'Start Tracking'}
                        </button>
                      </div>
                    </div>
                    {domainError && (
                      <p style={{ fontSize: 12, color: '#ef4444', marginTop: 8, fontFamily: 'var(--font-lato)' }}>
                        {domainError}
                      </p>
                    )}
                  </>
                ) : (
                  <div>
                    {/* Success badge */}
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: 20,
                      padding: '10px 14px',
                      background: '#f0fdf4',
                      border: '1.5px solid #bbf7d0',
                      borderRadius: 10,
                    }}>
                      <div style={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        background: '#dcfce7',
                        border: '1.5px solid #86efac',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                        <Check size={11} color="#16a34a" />
                      </div>
                      <span style={{ fontSize: 13, color: '#15803d', fontWeight: 600, fontFamily: 'var(--font-lato)' }}>
                        Domain added — tracking will begin once the CLI is installed
                      </span>
                    </div>

                    {/* Terminal-style CLI command */}
                    <div style={{ background: '#0d0d0d', borderRadius: 12, overflow: 'hidden' }}>
                      {/* Traffic lights */}
                      <div style={{
                        padding: '9px 14px',
                        borderBottom: '1px solid rgba(255,255,255,0.07)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}>
                        {['#ff5f57', '#febc2e', '#28c840'].map(c => (
                          <div key={c} style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />
                        ))}
                        <span style={{
                          fontSize: 10,
                          color: 'rgba(255,255,255,0.3)',
                          marginLeft: 8,
                          fontFamily: 'monospace',
                          letterSpacing: '0.03em',
                        }}>
                          Terminal
                        </span>
                      </div>

                      {/* Command */}
                      <div style={{
                        padding: '14px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 14,
                      }}>
                        <code style={{
                          fontSize: 12,
                          color: '#a3e635',
                          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                          flex: 1,
                          wordBreak: 'break-all',
                          lineHeight: 1.5,
                        }}>
                          npx visibly-cli setup --domain-id {domainId}
                        </code>
                        <button
                          onClick={copyCommand}
                          style={{
                            flexShrink: 0,
                            height: 30,
                            paddingInline: 12,
                            background: copied ? 'rgba(22,163,74,0.3)' : 'rgba(255,255,255,0.08)',
                            border: `1px solid ${copied ? 'rgba(22,163,74,0.5)' : 'rgba(255,255,255,0.14)'}`,
                            borderRadius: 7,
                            color: copied ? '#86efac' : '#ffffff',
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            fontFamily: 'var(--font-lato)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          {copied ? <><Check size={10} color="#86efac" /> Copied</> : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <p style={{
                      fontSize: 11,
                      color: '#9ca3af',
                      marginTop: 10,
                      fontFamily: 'var(--font-lato)',
                      lineHeight: 1.5,
                    }}>
                      Run this in your server&apos;s project directory. You can also find this command anytime in the LLM Coverage section.
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ── Footer nav ── */}
          <div style={{
            flexShrink: 0,
            borderTop: '1px solid #f3f4f6',
            padding: '16px 44px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            {step > 1 ? (
              <button onClick={() => transition((step - 1) as 1 | 2)} style={backBtn}>
                ← Back
              </button>
            ) : (
              <div />
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              {step === 3 && !domainAdded && (
                <button onClick={handleFinish} style={ghostBtn}>
                  Skip for now
                </button>
              )}

              {step < 3 ? (
                <button
                  onClick={() => transition((step + 1) as 2 | 3)}
                  disabled={step === 1 ? !step1Valid : !step2Valid}
                  style={primaryBtn(step === 1 ? !step1Valid : !step2Valid)}
                >
                  Continue →
                </button>
              ) : domainAdded ? (
                <button onClick={handleFinish} style={primaryBtn(false)}>
                  Go to Dashboard →
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
