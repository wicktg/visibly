'use client'

import { useState, useRef } from 'react'
import { Moji, MOJI } from '@/components/ui/Moji'

type SubmitStatus = 'pending' | 'submitted' | 'success' | 'failed'

interface SubmissionRecord {
  id: string
  url: string
  service: 'indexnow' | 'bing' | 'both'
  status: SubmitStatus
  timestamp: Date
  message?: string
}

const M = {
  ink: '#111827',
  dark: '#374151',
  mid: '#6b7280',
  muted: '#9ca3af',
  line: '#e5e7eb',
  soft: '#f3f4f6',
  paper: '#f9fafb',
  white: '#ffffff',
  success: '#16a34a',
  warning: '#d97706',
  error: '#dc2626',
}

export default function IndexingSection({ domainId }: { domainId: string | null }) {
  const [urls, setUrls] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [selectedService] = useState<'indexnow' | 'bing' | 'both'>('both')
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const parseUrls = (input: string): string[] => {
    return input
      .split(/\n/)
      .map(u => u.trim())
      .filter(u => u.length > 0)
      .map(u => {
        if (!u.startsWith('http')) return `https://${u}`
        return u
      })
  }

  const handleSubmit = async () => {
    if (!domainId || isSubmitting) return

    const urlList = parseUrls(urls)
    if (urlList.length === 0) return

    setIsSubmitting(true)

    const newSubmissions: SubmissionRecord[] = urlList.map(url => ({
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      url,
      service: selectedService,
      status: 'pending',
      timestamp: new Date(),
    }))

    setSubmissions(prev => [...newSubmissions, ...prev].slice(0, 100))

    for (const sub of newSubmissions) {
      try {
        setSubmissions(prev => prev.map(s =>
          s.id === sub.id ? { ...s, status: 'submitted' } : s
        ))

        const res = await fetch('/api/indexing/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            domain_id: domainId,
            service: sub.service,
            url: sub.url
          }),
        })

        const data = await res.json()

        setSubmissions(prev => prev.map(s =>
          s.id === sub.id
            ? {
                ...s,
                status: res.ok ? 'success' : 'failed',
                message: data.message || (res.ok ? 'Submitted successfully' : 'Submission failed')
              }
            : s
        ))
      } catch {
        setSubmissions(prev => prev.map(s =>
          s.id === sub.id
            ? { ...s, status: 'failed', message: 'Network error' }
            : s
        ))
      }
    }

    setIsSubmitting(false)
  }

  const handleClear = () => {
    setUrls('')
    textareaRef.current?.focus()
  }

  const getStatusIcon = (status: SubmitStatus) => {
    switch (status) {
      case 'pending':
        return <Moji hex={MOJI.pending} size={14} label="pending" />
      case 'submitted':
        // keep animated spinner for the in-progress state
        return (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={M.warning} strokeWidth="2" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
          </svg>
        )
      case 'success':
        return <Moji hex={MOJI.check} size={14} label="success" />
      case 'failed':
        return <Moji hex={MOJI.cross} size={14} label="failed" />
    }
  }

  const getStatusLabel = (status: SubmitStatus): string => {
    const labels: Record<SubmitStatus, string> = {
      pending: 'Pending',
      submitted: 'Submitting…',
      success: 'Success',
      failed: 'Failed',
    }
    return labels[status]
  }

  const getStatusColor = (status: SubmitStatus): string => {
    const colors: Record<SubmitStatus, string> = {
      pending: M.muted,
      submitted: M.warning,
      success: M.success,
      failed: M.error,
    }
    return colors[status]
  }

  const urlCount = parseUrls(urls).length

  if (!domainId) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: M.muted, fontSize: 13 }}>
        Select a domain to access Rapid Indexing
      </div>
    )
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Header */}
      <div>
        <h2 style={{ fontSize: 14, fontWeight: 600, color: M.ink, margin: 0, marginBottom: 4 }}>Rapid Indexing</h2>
        <p style={{ fontSize: 12, color: M.mid, margin: 0 }}>Submit URLs to search engines for instant indexing</p>
      </div>

      {/* Input Card */}
      <div style={{ background: M.white, border: `1px solid ${M.line}`, borderRadius: 12, padding: '16px' }}>
        <div style={{ position: 'relative' }}>
          <textarea
            ref={textareaRef}
            value={urls}
            onChange={(e) => setUrls(e.target.value)}
            placeholder={'Enter URLs to index...\nhttps://example.com/page-1\nhttps://example.com/page-2\nOr paste multiple URLs, one per line'}
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            style={{
              width: '100%',
              minHeight: 160,
              padding: '12px',
              paddingBottom: '32px',
              border: `1px solid ${M.line}`,
              borderRadius: 8,
              fontSize: 13,
              lineHeight: 1.6,
              color: M.ink,
              background: M.paper,
              resize: 'vertical',
              fontFamily: 'inherit',
              outline: 'none',
              transition: 'border-color 0.15s ease',
              boxSizing: 'border-box',
            }}
            onFocus={(e) => { e.target.style.borderColor = M.mid }}
            onBlur={(e) => { e.target.style.borderColor = M.line }}
          />
          <div style={{
            position: 'absolute',
            bottom: 8,
            left: 12,
            fontSize: 11,
            color: urlCount > 0 ? M.dark : M.muted,
            fontWeight: urlCount > 0 ? 500 : 400,
          }}>
            {urlCount} URL{urlCount !== 1 ? 's' : ''} detected
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || urlCount === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: isSubmitting || urlCount === 0 ? M.soft : M.ink,
              color: isSubmitting || urlCount === 0 ? M.muted : M.white,
              fontSize: 13,
              fontWeight: 600,
              cursor: isSubmitting || urlCount === 0 ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {isSubmitting ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ animation: 'spin 1s linear infinite' }}>
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                Submitting…
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                </svg>
                Submit URLs
              </>
            )}
          </button>
          <button
            onClick={handleClear}
            disabled={isSubmitting || urls.length === 0}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: `1px solid ${M.line}`,
              background: M.white,
              color: urls.length === 0 ? M.muted : M.dark,
              fontSize: 13,
              fontWeight: 500,
              cursor: urls.length === 0 ? 'not-allowed' : 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Status Log */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ fontSize: 12, fontWeight: 600, color: M.ink, margin: 0 }}>Submission Log</h3>
          {submissions.length > 0 && (
            <button
              onClick={() => setSubmissions([])}
              style={{ fontSize: 11, color: M.mid, background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 4 }}
            >
              Clear history
            </button>
          )}
        </div>

        {submissions.length === 0 ? (
          <div style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px',
            background: M.paper,
            border: `1px dashed ${M.line}`,
            borderRadius: 12,
            color: M.muted,
          }}>
            <Moji hex={MOJI.indexing} size={32} label="no submissions" style={{ marginBottom: 12, opacity: 0.4 }} />
            <span style={{ fontSize: 13 }}>No submissions yet</span>
            <span style={{ fontSize: 11, marginTop: 4 }}>Enter URLs above to start indexing</span>
          </div>
        ) : (
          <div style={{ flex: 1, overflow: 'auto', background: M.white, border: `1px solid ${M.line}`, borderRadius: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead style={{ position: 'sticky', top: 0, background: M.paper, zIndex: 1 }}>
                <tr>
                  <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: M.mid, borderBottom: `1px solid ${M.line}`, width: '40%' }}>URL</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: M.mid, borderBottom: `1px solid ${M.line}` }}>Service</th>
                  <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: M.mid, borderBottom: `1px solid ${M.line}` }}>Status</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right', fontSize: 11, fontWeight: 600, color: M.mid, borderBottom: `1px solid ${M.line}` }}>Time</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((sub, index) => (
                  <tr key={sub.id} style={{ background: index % 2 === 0 ? M.white : M.paper, opacity: sub.status === 'pending' ? 0.7 : 1 }}>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${M.soft}`, maxWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {getStatusIcon(sub.status)}
                        <span style={{ fontSize: 12, color: M.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={sub.url}>
                          {sub.url.replace(/^https?:\/\//, '')}
                        </span>
                      </div>
                      {sub.message && sub.status === 'failed' && (
                        <div style={{ fontSize: 10, color: M.error, marginTop: 2, marginLeft: 22 }}>{sub.message}</div>
                      )}
                    </td>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${M.soft}` }}>
                      <span style={{ fontSize: 11, color: M.dark, background: M.soft, padding: '2px 8px', borderRadius: 4, textTransform: 'capitalize' }}>
                        {sub.service === 'both' ? 'IndexNow + Bing' : sub.service}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${M.soft}` }}>
                      <span style={{ fontSize: 11, fontWeight: 500, color: getStatusColor(sub.status) }}>
                        {getStatusLabel(sub.status)}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', borderBottom: `1px solid ${M.soft}`, textAlign: 'right' }}>
                      <span style={{ fontSize: 11, color: M.muted }}>
                        {sub.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
