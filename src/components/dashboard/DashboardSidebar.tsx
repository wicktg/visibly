'use client'

import { Moji, MOJI } from '@/components/ui/Moji'
import { useState, useEffect, useRef } from 'react'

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

interface Props {
  activeSection: Section
  onSectionChange: (s: Section) => void
  domains: DomainOption[]
  activeDomainId: string | null
  onDomainChange: (id: string) => void
  onAddDomain: () => void
}

export default function DashboardSidebar({ activeSection, onSectionChange, domains, activeDomainId, onDomainChange, onAddDomain }: Props) {
  const [domainMenuOpen, setDomainMenuOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const domainRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  const currentDomain = domains.find(d => d.id === activeDomainId)?.domain ?? 'Select domain'

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (domainRef.current && !domainRef.current.contains(e.target as Node)) setDomainMenuOpen(false)
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileMenuOpen(false)
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  return (
    <aside className="flex flex-col shrink-0 bg-white border-r border-[#e5e7eb] overflow-hidden" style={{ width: 220 }}>

      {/* Domain switcher header */}
      <div className="flex items-center h-12 border-b border-[#e5e7eb] shrink-0 relative" style={{ padding: '0 8px' }} ref={domainRef}>
        <button
          onClick={(e) => { e.stopPropagation(); setDomainMenuOpen(v => !v) }}
          className="flex items-center gap-2 w-full h-full rounded-md border-none cursor-pointer text-left transition-colors bg-transparent hover:bg-[#f3f4f6]"
          style={{ padding: '0 8px' }}
        >
          <div className="flex items-center justify-center shrink-0 rounded-[5px] bg-[#f3f4f6] border border-[#e5e7eb]" style={{ width: 20, height: 20 }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
          </div>
          <span className="flex-1 text-[#111827] whitespace-nowrap overflow-hidden text-ellipsis" style={{ fontSize: 13, fontWeight: 500 }}>{currentDomain}</span>
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transition: 'transform 0.15s ease', transform: domainMenuOpen ? 'rotate(180deg)' : '' }}><path d="m6 9 6 6 6-6"/></svg>
        </button>

        {domainMenuOpen && (
          <div className="absolute bg-white border border-[#e5e7eb] rounded-[10px] overflow-hidden z-[200]" style={{ top: 'calc(100% + 4px)', left: 8, right: 8, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1),0 2px 4px -1px rgba(0,0,0,0.06)' }}>
            <div className="p-1">
              <div className="text-[#6b7280]" style={{ padding: '4px 8px 6px', fontSize: 11 }}>Your domains</div>
              {domains.length === 0 && (
                <div className="text-[#9ca3af] px-2 py-1.5" style={{ fontSize: 12 }}>No domains yet</div>
              )}
              {domains.map((d) => (
                <button
                  key={d.id}
                  onClick={() => { onDomainChange(d.id); setDomainMenuOpen(false) }}
                  className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left transition-colors hover:bg-[#e5e7eb]"
                  style={{ padding: '6px 8px', background: activeDomainId === d.id ? '#f3f4f6' : 'transparent', fontSize: 12, fontWeight: 500, color: '#111827' }}
                >
                  <div className="flex items-center justify-center shrink-0 rounded-[4px] bg-[#f3f4f6] border border-[#e5e7eb]" style={{ width: 18, height: 18 }}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                  </div>
                  <span className="flex-1">{d.domain}</span>
                  {activeDomainId === d.id && <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#111827" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}
                </button>
              ))}
            </div>
            <div className="border-t border-[#e5e7eb] p-1">
              <button
                onClick={() => { setDomainMenuOpen(false); onAddDomain() }}
                className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left bg-transparent transition-colors hover:bg-[#f3f4f6]"
                style={{ padding: '6px 8px', fontSize: 12, color: '#6b7280' }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                Add domain
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <div data-sidebar="content">

        <div data-sidebar="group">
          <div data-sidebar="group-label"><span className="db-label-text">General</span></div>
          <ul data-sidebar="menu">
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'overview' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('overview') }}>
                <Moji hex={MOJI.home} size={15} label="Home" className="moji-nav" />
                <span className="nav-label">Home</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'citation' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('citation') }}>
                <Moji hex={MOJI.citation} size={15} label="Citation Score" className="moji-nav" />
                <span className="nav-label">Citation Score</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'prompts' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('prompts') }}>
                <Moji hex={MOJI.prompts} size={15} label="Prompt Volume" className="moji-nav" />
                <span className="nav-label">Prompt Volume</span>
              </a>
            </li>
          </ul>
        </div>

        <div data-sidebar="group">
          <div data-sidebar="group-label"><span className="db-label-text">Growth</span></div>
          <ul data-sidebar="menu">
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'opportunities' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('opportunities') }}>
                <Moji hex={MOJI.opps} size={15} label="Opportunities" className="moji-nav" />
                <span className="nav-label">Opportunities</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'content-queue' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('content-queue') }}>
                <Moji hex={MOJI.queue} size={15} label="Content Queue" className="moji-nav" />
                <span className="nav-label">Content Queue</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'ai-articles' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('ai-articles') }}>
                <Moji hex={MOJI.articles} size={15} label="AI Articles" className="moji-nav" />
                <span className="nav-label">AI Articles</span>
              </a>
            </li>
          </ul>
        </div>

        <div data-sidebar="group">
          <div data-sidebar="group-label"><span className="db-label-text">Competitive</span></div>
          <ul data-sidebar="menu">
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'competitor-gap' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('competitor-gap') }}>
                <Moji hex={MOJI.compete} size={15} label="Competitor Gap" className="moji-nav" />
                <span className="nav-label">Competitor Gap</span>
              </a>
            </li>
          </ul>
        </div>

        <div data-sidebar="group">
          <div data-sidebar="group-label"><span className="db-label-text">Visibility</span></div>
          <ul data-sidebar="menu">
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'llm-coverage' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('llm-coverage') }}>
                <Moji hex={MOJI.llm} size={15} label="LLM Coverage" className="moji-nav" />
                <span className="nav-label">LLM Coverage</span>
              </a>
            </li>
          </ul>
        </div>

        <div data-sidebar="group">
          <div data-sidebar="group-label"><span className="db-label-text">Distribution</span></div>
          <ul data-sidebar="menu">
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'submissions' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('submissions') }}>
                <Moji hex={MOJI.submit} size={15} label="Submissions" className="moji-nav" />
                <span className="nav-label">Submissions</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'indexing' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('indexing') }}>
                <Moji hex={MOJI.indexing} size={15} label="Indexing" className="moji-nav" />
                <span className="nav-label">Indexing</span>
              </a>
            </li>
            <li data-sidebar="menu-item">
              <a data-sidebar="menu-button" data-active={activeSection === 'ai-files' ? 'true' : 'false'} href="#" onClick={(e) => { e.preventDefault(); onSectionChange('ai-files') }}>
                <Moji hex={MOJI.aifiles} size={15} label="AI Files" className="moji-nav" />
                <span className="nav-label">AI Files</span>
              </a>
            </li>
          </ul>
        </div>

      </div>

      {/* Profile footer */}
      <div className="border-t border-[#e5e7eb] shrink-0 relative" style={{ padding: 8 }} ref={profileRef}>
        <button
          onClick={(e) => { e.stopPropagation(); setProfileMenuOpen(v => !v) }}
          className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left bg-transparent transition-colors hover:bg-[#f3f4f6]"
          style={{ padding: '6px 8px' }}
        >
          <div className="flex items-center justify-center shrink-0 rounded-full bg-[#111827]" style={{ width: 26, height: 26 }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
          </div>
          <div className="flex-1 min-w-0 flex flex-col" style={{ gap: 1 }}>
            <span className="text-[#111827] leading-[1.3] truncate" style={{ fontSize: 12, fontWeight: 500 }}>My Account</span>
            <span className="text-[#6b7280] leading-[1.3]" style={{ fontSize: 11 }}>Growth plan</span>
          </div>
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, transition: 'transform 0.15s ease', transform: profileMenuOpen ? 'rotate(180deg)' : '' }}><path d="m6 9 6 6 6-6"/></svg>
        </button>

        {profileMenuOpen && (
          <div className="absolute bg-white border border-[#e5e7eb] rounded-[10px] overflow-hidden z-[100]" style={{ bottom: 'calc(100% + 6px)', left: 8, right: 8, boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1),0 2px 4px -1px rgba(0,0,0,0.06)' }}>
            <div className="border-b border-[#e5e7eb]" style={{ padding: '10px 12px 8px' }}>
              <div style={{ fontSize: 12, fontWeight: 500, color: '#111827' }}>My Account</div>
              <div style={{ fontSize: 11, color: '#6b7280' }}>Growth plan</div>
            </div>
            <div style={{ padding: 4 }}>
              <button className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left bg-transparent transition-colors hover:bg-[#f3f4f6]" style={{ padding: '7px 8px', fontSize: 13, color: '#111827' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
                <span style={{ fontWeight: 500 }}>Upgrade Plan</span>
                <span className="ml-auto bg-[#f3f4f6] rounded text-[#6b7280]" style={{ fontSize: 11, padding: '1px 6px', fontWeight: 400 }}>Growth</span>
              </button>
              <button className="flex items-center gap-2 w-full rounded-md border-none cursor-pointer text-left bg-transparent transition-colors hover:bg-[#f3f4f6]" style={{ padding: '7px 8px', fontSize: 13, color: '#111827' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
                Settings
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}
