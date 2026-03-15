'use client'

import { useState, useEffect, useCallback } from 'react'

interface GeneratedFile {
  id: string
  file_type: string
  filename: string
  content: string
  status: 'active' | 'superseded'
  created_at: string
}

const FILE_DEFS = [
  { key: 'llms_txt',    label: 'llms.txt',    filename: 'llms.txt',    path: '/llms.txt',    desc: 'Brand description, products and use cases formatted for AI ingestion' },
  { key: 'robots_txt',  label: 'robots.txt',  filename: 'robots.txt',  path: '/robots.txt',  desc: 'Grants explicit access to GPTBot, ClaudeBot, PerplexityBot and Google-Extended' },
  { key: 'schema_json', label: 'schema.json', filename: 'schema.json', path: '/schema.json', desc: 'JSON-LD structured data for AI understanding of your organization' },
  { key: 'sitemap_xml', label: 'sitemap.xml', filename: 'sitemap.xml', path: '/sitemap.xml', desc: 'Crawlable pages with priority and last-modified timestamps' },
]

export default function AiFilesSection({ domainId }: { domainId: string | null }) {
  const [files, setFiles] = useState<GeneratedFile[]>([])
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [expandedFile, setExpandedFile] = useState<string | null>(null)

  const fetchFiles = useCallback(async () => {
    if (!domainId) return
    const res = await fetch(`/api/indexing/files?domain_id=${domainId}`)
    if (res.ok) setFiles((await res.json()).files || [])
  }, [domainId])

  useEffect(() => {
    if (!domainId) return
    setLoading(true)
    fetchFiles().finally(() => setLoading(false))
  }, [domainId, fetchFiles])

  async function handleGenerate(fileType: string) {
    if (!domainId || generating) return
    setGenerating(fileType)
    try {
      const res = await fetch('/api/indexing/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain_id: domainId, file_type: fileType }),
      })
      if (res.ok) {
        await fetchFiles()
        setExpandedFile(fileType)
      }
    } finally {
      setGenerating(null)
    }
  }

  function handleCopy(file: GeneratedFile) {
    navigator.clipboard.writeText(file.content)
    setCopiedId(file.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  function handleDownload(file: GeneratedFile) {
    const blob = new Blob([file.content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = file.filename; a.click()
    URL.revokeObjectURL(url)
  }

  const activeFiles: Record<string, GeneratedFile | undefined> = {}
  for (const def of FILE_DEFS) {
    activeFiles[def.key] = files.find(f => f.file_type === def.key && f.status === 'active')
  }

  if (!domainId) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: 13 }}>
        Select a domain to view AI Files
      </div>
    )
  }

  if (loading) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af', fontSize: 13 }}>
        Loading…
      </div>
    )
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* File Generator */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 10 }}>File Generator</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {FILE_DEFS.map((def) => {
            const active = activeFiles[def.key]
            const isGen = generating === def.key
            const isExpanded = expandedFile === def.key
            return (
              <div key={def.key} style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 10, display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '12px 14px', flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#111827', marginBottom: 4 }}>{def.label}</div>
                  <div style={{ fontSize: 11, color: '#9ca3af', lineHeight: 1.5, marginBottom: 12 }}>{def.desc}</div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => handleGenerate(def.key)}
                      disabled={!!generating}
                      style={{
                        fontSize: 11,
                        padding: '4px 10px',
                        borderRadius: 5,
                        border: `1px solid ${active ? '#e5e7eb' : '#111827'}`,
                        background: active ? 'transparent' : '#111827',
                        color: active ? '#374151' : '#ffffff',
                        cursor: generating ? 'not-allowed' : 'pointer',
                        opacity: generating && !isGen ? 0.5 : 1,
                        transition: 'all 0.12s ease',
                      }}
                    >
                      {isGen ? 'Generating…' : active ? 'Regenerate' : 'Generate'}
                    </button>
                    {active && (
                      <button
                        onClick={() => setExpandedFile(isExpanded ? null : def.key)}
                        style={{
                          fontSize: 11,
                          padding: '4px 10px',
                          borderRadius: 5,
                          border: '1px solid #e5e7eb',
                          background: isExpanded ? '#f3f4f6' : 'transparent',
                          color: '#6b7280',
                          cursor: 'pointer',
                        }}
                      >
                        {isExpanded ? 'Hide' : 'View'}
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && active && (
                  <div style={{ borderTop: '1px solid #e5e7eb', padding: '10px 14px', background: '#f9fafb', borderRadius: '0 0 10px 10px' }}>
                    <pre style={{
                      margin: '0 0 8px',
                      fontSize: 11,
                      lineHeight: 1.65,
                      color: '#374151',
                      background: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: 6,
                      padding: '10px 12px',
                      overflowX: 'auto',
                      maxHeight: 200,
                      overflowY: 'auto',
                      fontFamily: 'inherit',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}>
                      {active.content}
                    </pre>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        onClick={() => handleCopy(active)}
                        style={{
                          fontSize: 11,
                          padding: '3px 9px',
                          borderRadius: 4,
                          border: '1px solid #e5e7eb',
                          background: copiedId === active.id ? '#f0fdf4' : '#ffffff',
                          color: copiedId === active.id ? '#16a34a' : '#374151',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                        {copiedId === active.id ? 'Copied!' : 'Copy'}
                      </button>
                      <button
                        onClick={() => handleDownload(active)}
                        style={{
                          fontSize: 11,
                          padding: '3px 9px',
                          borderRadius: 4,
                          border: '1px solid #e5e7eb',
                          background: '#ffffff',
                          color: '#374151',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        Download
                      </button>
                      <span style={{ marginLeft: 'auto', fontSize: 10, color: '#9ca3af' }}>
                        <code style={{ fontSize: 10, background: '#f3f4f6', padding: '1px 3px', borderRadius: 3 }}>{def.path}</code>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* File History */}
      {files.length > 0 && (
        <div style={{ background: '#ffffff', border: '1px solid #e5e7eb', borderRadius: 10 }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid #e5e7eb' }}>
            <span style={{ fontSize: 12, fontWeight: 500, color: '#111827' }}>File History</span>
          </div>
          <div>
            {[...files]
              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              .map((file, i, arr) => (
                <div key={file.id} style={{ padding: '10px 14px', borderBottom: i < arr.length - 1 ? '1px solid #f3f4f6' : 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 500, color: '#111827' }}>{file.filename}</span>
                      {file.status === 'superseded' && (
                        <span style={{ fontSize: 10, padding: '1px 5px', borderRadius: 3, background: '#f9fafb', color: '#9ca3af', fontWeight: 500 }}>Superseded</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
                      {new Date(file.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => handleCopy(file)}
                      style={{ fontSize: 11, padding: '3px 8px', borderRadius: 4, border: '1px solid #e5e7eb', background: copiedId === file.id ? '#f0fdf4' : '#ffffff', color: copiedId === file.id ? '#16a34a' : '#374151', cursor: 'pointer' }}
                    >
                      {copiedId === file.id ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      onClick={() => handleDownload(file)}
                      style={{ fontSize: 11, padding: '3px 8px', borderRadius: 4, border: '1px solid #e5e7eb', background: '#ffffff', color: '#374151', cursor: 'pointer' }}
                    >
                      Download
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg) } to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
