'use client'

const CheckSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#111827]"><path d="M20 6 9 17l-5-5"/></svg>
)
const CircleSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[#9ca3af]"><circle cx="12" cy="12" r="10"/></svg>
)

const competitors = [
  { rank: '#1', domain: 'buffer.com',          name: 'Buffer',             score: 84 },
  { rank: '#2', domain: 'sonardyne.com',        name: 'Sonardyne',          score: 78 },
  { rank: '#3', domain: 'kongsberg.com',        name: 'Kongsberg Maritime', score: 74 },
  { rank: '#4', domain: 'teledynemarine.com',   name: 'Teledyne RESON',     score: 71 },
]

const visibilityItems = [
  { done: true,  label: 'llms.txt present' },
  { done: true,  label: 'Crawler access enabled' },
  { done: true,  label: 'XML sitemap submitted' },
  { done: true,  label: 'robots.txt configured' },
  { done: false, label: 'Structured data markup' },
  { done: false, label: 'OpenGraph tags complete' },
  { done: false, label: 'Canonical URLs set' },
  { done: false, label: 'Indexing verified' },
  { done: false, label: 'Schema.org markup' },
]

function CardHeader({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return (
    <>
      <header className="shrink-0 flex items-center gap-1 pl-3 pr-1.5 min-h-[40px]">
        <span className="mr-1">{icon}</span>
        <h1 className="font-medium text-sm text-[#111827] truncate">
          {title}<span className="text-[#6b7280] font-medium"><span className="mx-1">·</span>{subtitle}</span>
        </h1>
        <div className="flex-1" />
      </header>
      <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
    </>
  )
}

export default function OverviewSection() {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar bg-[#f9fafb]" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 8px 72px' }}>

      {/* Row 1: Citation Score + Competitors Ahead */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">

        {/* Citation Score Card */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] overflow-hidden flex flex-col" style={{ height: 396 }}>
          <CardHeader
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/></svg>}
            title="Citation Score"
            subtitle="Single score summarising your AI presence"
          />
          <div className="grow flex flex-col items-center justify-center gap-6 px-8">
            <div className="flex flex-col items-center gap-1">
              <span className="font-semibold leading-none tracking-tighter text-[#111827]" style={{ fontSize: 84, fontVariantNumeric: 'tabular-nums' }}>67</span>
              <span className="text-xs text-[#6b7280]">out of 100</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-md bg-[#f3f4f6] px-2 py-1 text-xs font-medium text-[#111827]">
                <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
                +4 this week
              </div>
              <span className="text-xs text-[#6b7280]">vs last week</span>
            </div>
            <div className="w-full flex flex-col gap-1.5" style={{ maxWidth: 260 }}>
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#e5e7eb]">
                <div className="h-full rounded-full bg-[#111827]" style={{ width: '67%' }} />
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#6b7280]">0</span>
                <span className="text-xs text-[#6b7280]">100</span>
              </div>
            </div>
            <svg width="260" height="36" viewBox="0 0 260 36" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ overflow: 'visible' }}>
              <path d="M0 28 C22 24 43 20 65 18 C87 16 108 22 130 19 C152 16 173 9 195 7 C217 5 238 10 260 8" stroke="#e5e7eb" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
              <path d="M195 7 C217 5 238 10 260 8" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
              <circle cx="260" cy="8" r="2.5" fill="#111827"/>
            </svg>
          </div>
          <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
          <div className="flex items-center pl-4 pr-1.5 py-1.5">
            <p className="text-[#6b7280] text-sm">Updated today at 9:41 AM</p>
          </div>
        </div>

        {/* Competitors Ahead */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] overflow-hidden flex flex-col" style={{ height: 396 }}>
          <CardHeader
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/></svg>}
            title="Competitors Ahead"
            subtitle="Brands ranked above you right now"
          />
          <div className="grow flex flex-col overflow-hidden">
            <div className="flex flex-col items-center justify-center py-5 border-b border-[#e5e7eb] shrink-0">
              <span className="font-semibold leading-none tracking-tighter text-[#111827]" style={{ fontSize: 64, fontVariantNumeric: 'tabular-nums' }}>4</span>
              <span className="text-xs text-[#6b7280] mt-2">brands ranked above you</span>
            </div>
            <div className="flex flex-col overflow-y-auto flex-1 divide-y divide-[#e5e7eb] no-scrollbar">
              {competitors.map((c) => (
                <div key={c.rank} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[rgba(243,244,246,0.35)] transition-colors cursor-pointer">
                  <span className="text-xs text-[#6b7280] w-5 text-right shrink-0">{c.rank}</span>
                  <span className="relative flex shrink-0 overflow-hidden rounded-sm w-4 h-4">
                    <img className="aspect-square h-full w-full" alt={c.domain} src={`https://img.logo.dev/${c.domain}?format=png&token=pk_AVQ085F0QcOVwbX7HOMcUA`} />
                  </span>
                  <span className="text-sm text-[#111827] font-medium flex-1 truncate">{c.name}</span>
                  <span className="text-xs font-medium text-[#111827] tabular-nums">{c.score}</span>
                </div>
              ))}
              <div className="flex items-center gap-3 px-4 py-2.5 bg-[#f9fafb]">
                <span className="text-xs text-[#6b7280] w-5 text-right shrink-0">#5</span>
                <span className="relative flex shrink-0 overflow-hidden rounded-sm w-4 h-4 bg-[#e5e7eb]" />
                <span className="text-sm font-medium flex-1 truncate text-[#6b7280]">You</span>
                <span className="text-xs font-semibold text-[#111827] tabular-nums">67</span>
              </div>
            </div>
          </div>
          <div className="shrink-0 h-px w-full bg-[#e5e7eb]" />
          <div className="flex items-center pl-4 pr-1.5 py-1.5">
            <p className="text-[#6b7280] text-sm">As of today</p>
          </div>
        </div>

      </div>

      {/* Row 2: Prompts You Own + Visibility Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">

        {/* Prompts You Own */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] overflow-hidden flex flex-col" style={{ minHeight: 272 }}>
          <CardHeader
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/></svg>}
            title="Prompts You Own"
            subtitle="Queries where you appear first"
          />
          <div className="grow flex flex-col items-center justify-center gap-4 px-8 py-6">
            <div className="flex items-baseline gap-2">
              <span className="font-semibold leading-none tracking-tighter text-[#111827]" style={{ fontSize: 56, fontVariantNumeric: 'tabular-nums' }}>3</span>
              <span className="font-light text-[#6b7280]" style={{ fontSize: 24 }}>of 47</span>
            </div>
            <span className="text-xs text-[#6b7280] text-center">queries where you rank first across all LLMs</span>
            <div className="w-full flex flex-col gap-1.5" style={{ maxWidth: 220 }}>
              <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#e5e7eb]">
                <div className="h-full rounded-full bg-[#111827]" style={{ width: '6.4%' }} />
              </div>
              <div className="flex justify-between">
                <span className="text-xs text-[#6b7280]">6.4% owned</span>
                <span className="text-xs text-[#6b7280]">47 total</span>
              </div>
            </div>
          </div>
        </div>

        {/* Visibility Coverage */}
        <div className="rounded-xl bg-white border border-[#e5e7eb] overflow-hidden flex flex-col" style={{ minHeight: 272 }}>
          <CardHeader
            icon={<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[#6b7280]"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>}
            title="Visibility Coverage"
            subtitle="Technical fixes completed"
          />
          <div className="grow flex flex-col px-4 py-4 gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-1.5">
                <span className="font-semibold leading-none text-[#111827]" style={{ fontSize: 36, fontVariantNumeric: 'tabular-nums' }}>4</span>
                <span className="text-sm font-light text-[#6b7280]">of 9 done</span>
              </div>
              <div className="flex flex-col gap-1" style={{ width: 96 }}>
                <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#e5e7eb]">
                  <div className="h-full rounded-full bg-[#111827]" style={{ width: '44%' }} />
                </div>
                <span className="text-xs text-[#6b7280] text-right">44%</span>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {visibilityItems.map((item) => (
                <div key={item.label} className="flex items-center gap-2.5">
                  {item.done ? <CheckSvg /> : <CircleSvg />}
                  <span className={`text-xs ${item.done ? 'text-[#111827]' : 'text-[#6b7280]'}`}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
