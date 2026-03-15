'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import DashboardSidebar from '@/components/dashboard/DashboardSidebar'
import OverviewSection from '@/components/dashboard/OverviewSection'
import PromptVolumeSection from '@/components/dashboard/PromptVolumeSection'
import CitationScoreSection from '@/components/dashboard/CitationScoreSection'
import IndexingSection from '@/components/dashboard/IndexingSection'
import AiFilesSection from '@/components/dashboard/AiFilesSection'
import LLMCoverageSection from '@/components/dashboard/LLMCoverageSection'
import AddDomainModal from '@/components/dashboard/AddDomainModal'

type Section =
  | 'overview'
  | 'citation'
  | 'prompts'
  | 'opportunities'
  | 'content-queue'
  | 'ai-articles'
  | 'competitor-gap'
  | 'llm-coverage'
  | 'submissions'
  | 'indexing'
  | 'ai-files'

interface DomainOption { id: string; domain: string }

const sectionTitles: Record<Section, string> = {
  overview: 'Home',
  citation: 'Citation Score',
  prompts: 'Prompt Volume',
  opportunities: 'Opportunities',
  'content-queue': 'Content Queue',
  'ai-articles': 'AI Articles',
  'competitor-gap': 'Competitor Gap',
  'llm-coverage': 'LLM Coverage',
  submissions: 'Submissions',
  indexing: 'Indexing',
  'ai-files': 'AI Files',
}

export default function DashboardPage() {
  const supabase = createClient()
  const [activeSection, setActiveSection] = useState<Section>('overview')
  const [domains, setDomains] = useState<DomainOption[]>([])
  const [activeDomainId, setActiveDomainId] = useState<string | null>(null)
  const [addDomainOpen, setAddDomainOpen] = useState(false)

  useEffect(() => {
    fetchDomains()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function fetchDomains() {
    const res = await fetch('/api/domains')
    if (!res.ok) return
    const data = await res.json()
    const list: DomainOption[] = data.domains ?? []
    setDomains(list)
    if (list.length > 0 && !activeDomainId) {
      setActiveDomainId(list[0].id)
    }
  }

  function handleDomainAdded(domainId: string) {
    fetchDomains()
    setActiveDomainId(domainId)
  }

  return (
    <div className="db-shell" style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden', background: '#f9fafb' }}>
      <DashboardSidebar
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        domains={domains}
        activeDomainId={activeDomainId}
        onDomainChange={setActiveDomainId}
        onAddDomain={() => setAddDomainOpen(true)}
      />

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <header style={{ height: 48, flexShrink: 0, borderBottom: '1px solid #e5e7eb', background: '#ffffff', display: 'flex', alignItems: 'center', paddingLeft: 20, paddingRight: 16 }}>
          <span style={{ fontSize: 14, fontWeight: 500, color: '#111827' }}>{sectionTitles[activeSection]}</span>
        </header>

        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {activeSection === 'overview' && <OverviewSection />}
          {activeSection === 'citation' && <CitationScoreSection domainId={activeDomainId} />}
          {activeSection === 'prompts' && <PromptVolumeSection />}
          {activeSection === 'llm-coverage' && <LLMCoverageSection domainId={activeDomainId} />}
          {activeSection === 'indexing' && <IndexingSection domainId={activeDomainId} />}
          {activeSection === 'ai-files' && <AiFilesSection domainId={activeDomainId} />}
        </div>
      </div>

      <AddDomainModal
        open={addDomainOpen}
        onClose={() => setAddDomainOpen(false)}
        onDomainAdded={handleDomainAdded}
      />

    </div>
  )
}
