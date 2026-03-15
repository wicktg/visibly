'use client'

import { useState } from 'react'

const UpSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/></svg>
)
const CheckSvg = ({ size = 13 }: { size?: number }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
)
const PlusSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>
)
const ArrowSvg = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
)

type Filter = 'all' | 'owned' | 'untapped' | 'competitors' | 'trending' | 'demand'

const rows = [
  {
    id: 'row1',
    type: 'owned' as const,
    prompt: 'best social media scheduling tool',
    demand: '9,400',
    trend: '+18%',
    competition: 'Medium',
    youOwn: true,
    detail: {
      fired: '"What\'s the best social media scheduling tool for small teams?"',
      response: 'Buffer is frequently cited as the top pick for small teams — clean UI, affordable plans, and solid scheduling across channels.',
      owner: 'You (#1)',
      ownerGood: true,
      gap: 'None — you\'re ranking first. Maintain with fresh content.',
    },
  },
  {
    id: 'row2',
    type: 'untapped' as const,
    prompt: 'social media tools for agencies',
    demand: '7,200',
    trend: '+31%',
    competition: 'High',
    youOwn: false,
    detail: {
      fired: '"Best social media management tools for marketing agencies?"',
      response: 'Hootsuite and Sprout Social are the dominant answers. Buffer is occasionally mentioned but not in the top position.',
      owner: 'Hootsuite (#1), Sprout Social (#2)',
      ownerGood: false,
      gap: 'No agency-focused landing page or case studies. Missing the "team collaboration" keyword cluster.',
    },
    ownThis: {
      write: 'A dedicated "Buffer for Agencies" page with multi-client management, white-label reporting, and team permissions highlighted.',
      where: 'New landing page at /agencies + 2 blog posts targeting "social media for agencies" + agency case studies section.',
      impact: '+8–12 citation score points. Potential #1 ranking for this prompt cluster within 6–10 weeks.',
      time: '6–10 weeks after publishing, assuming crawl + LLM training cycle.',
    },
  },
  {
    id: 'row3',
    type: 'competitor' as const,
    prompt: 'instagram scheduling tools comparison',
    demand: '5,800',
    trend: '—',
    competition: 'High',
    youOwn: false,
    detail: {
      fired: '"Compare Instagram scheduling tools — which is most reliable?"',
      response: 'Later and Planoly are most cited for Instagram-first workflows. Buffer is mentioned but not as the primary recommendation.',
      owner: 'Later (#1), Planoly (#2)',
      ownerGood: false,
      gap: 'Missing Instagram-specific comparison content and visual planning feature documentation.',
    },
    ownThis: {
      write: 'An in-depth "Buffer vs Later vs Planoly for Instagram" comparison page with feature tables and real posting accuracy data.',
      where: 'Blog comparison post + Instagram scheduling feature page update. Target long-tail keyword cluster.',
      impact: '+5–9 citation score points. Shift from #3 to #1 possible within 8–12 weeks.',
      time: '8–12 weeks. Instagram-specific content is well-crawled by AI models.',
    },
  },
  {
    id: 'row4',
    type: 'owned' as const,
    prompt: 'free social media scheduler',
    demand: '12,100',
    trend: '—',
    competition: 'Low',
    youOwn: true,
    detail: {
      fired: '"Is there a good free social media scheduler?"',
      response: 'Buffer\'s free plan is consistently the top answer — 3 channels, 10 posts per channel, no credit card required.',
      owner: 'You (#1)',
      ownerGood: true,
      gap: 'None. Strong position. Low competition keeps this stable.',
    },
  },
  {
    id: 'row5',
    type: 'untapped' as const,
    prompt: 'how to grow LinkedIn following fast',
    demand: '8,300',
    trend: '+44%',
    competition: 'Medium',
    youOwn: false,
    detail: {
      fired: '"What\'s the fastest way to grow a LinkedIn following?"',
      response: 'Consistency and native content are most cited. No scheduling tool is prominently mentioned in the current AI responses.',
      owner: 'Generic content — no brand owns it',
      ownerGood: false,
      gap: 'No LinkedIn-specific growth guide tied to scheduling. First mover wins here.',
    },
    ownThis: {
      write: 'A "LinkedIn Growth Playbook" guide showing how consistent scheduling with Buffer leads to measurable follower growth — include real data.',
      where: 'Blog post + LinkedIn-specific feature page. Share via Buffer\'s own LinkedIn to generate authentic engagement signals.',
      impact: 'First mover advantage — no brand owns this yet. Potential top citation within 4–8 weeks given low competition.',
      time: '4–8 weeks. Low competition means faster LLM pickup.',
    },
  },
]

const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'owned', label: 'You Own' },
  { key: 'untapped', label: 'Untapped' },
  { key: 'competitors', label: 'Competitors Own' },
  { key: 'trending', label: 'Trending' },
  { key: 'demand', label: 'High Demand' },
]

export default function PromptVolumeSection() {
  const [activeFilter, setActiveFilter] = useState<Filter>('all')
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({})
  const [openOwnThis, setOpenOwnThis] = useState<Record<string, boolean>>({})

  const toggleRow = (id: string) => setOpenRows(p => ({ ...p, [id]: !p[id] }))
  const toggleOwnThis = (id: string) => setOpenOwnThis(p => ({ ...p, [id]: !p[id] }))

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar bg-[#f9fafb]" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 8px 72px' }}>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col px-4 py-4 gap-1.5">
          <span className="text-xs text-[#6b7280]">Prompts You Own</span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#111827] leading-none" style={{ fontSize: 40, fontVariantNumeric: 'tabular-nums' }}>3</span>
            <span className="text-sm font-light text-[#6b7280]">of 47</span>
          </div>
          <div className="h-1 w-full rounded-full overflow-hidden mt-1 bg-[#e5e7eb]">
            <div className="h-full rounded-full bg-[#111827]" style={{ width: '6.4%' }} />
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col px-4 py-4 gap-1.5">
          <span className="text-xs text-[#6b7280]">Untapped Opportunities</span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#111827] leading-none" style={{ fontSize: 40, fontVariantNumeric: 'tabular-nums' }}>12</span>
            <span className="text-sm font-light text-[#6b7280]">prompts</span>
          </div>
          <div className="h-1 w-full rounded-full overflow-hidden mt-1 bg-[#e5e7eb]">
            <div className="h-full rounded-full bg-[#111827]" style={{ width: '25.5%' }} />
          </div>
        </div>
        <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col px-4 py-4 gap-1.5">
          <span className="text-xs text-[#6b7280]">Competitor Owned</span>
          <div className="flex items-baseline gap-1.5">
            <span className="font-semibold text-[#111827] leading-none" style={{ fontSize: 40, fontVariantNumeric: 'tabular-nums' }}>28</span>
            <span className="text-sm font-light text-[#6b7280]">prompts</span>
          </div>
          <div className="h-1 w-full rounded-full overflow-hidden mt-1 bg-[#e5e7eb]">
            <div className="h-full rounded-full bg-[#e5e7eb]" style={{ width: '59.6%' }} />
          </div>
        </div>
      </div>

      {/* Main table card */}
      <div className="rounded-xl bg-white border border-[#e5e7eb] flex flex-col overflow-hidden">

        {/* Filter bar */}
        <div className="flex items-center gap-1 px-3 py-2.5 border-b border-[#e5e7eb] overflow-x-auto no-scrollbar">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              className="shrink-0 px-3 py-1 rounded-md text-xs font-medium transition-colors"
              style={activeFilter === f.key ? { background: '#111827', color: '#ffffff' } : { color: '#6b7280' }}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Table header */}
        <div className="grid px-4 py-2 border-b border-[#e5e7eb]" style={{ gridTemplateColumns: '1fr 80px 72px 88px 80px' }}>
          <span className="text-xs font-medium text-[#6b7280]">Prompt</span>
          <span className="text-xs font-medium text-[#6b7280] text-right">Demand</span>
          <span className="text-xs font-medium text-[#6b7280] text-right">Trend</span>
          <span className="text-xs font-medium text-[#6b7280] text-right">Competition</span>
          <span className="text-xs font-medium text-[#6b7280] text-right">You Own</span>
        </div>

        {/* Table rows */}
        <div className="flex flex-col divide-y divide-[#e5e7eb]">
          {rows.map(row => {
            const expanded = openRows[row.id]
            const ownThisOpen = openOwnThis[row.id]
            const isOwned = row.type === 'owned'
            const trendUp = row.trend.startsWith('+')

            return (
              <div key={row.id}>
                <div
                  className="grid items-center px-4 py-2.5 cursor-pointer hover:bg-[rgba(243,244,246,0.35)] transition-colors"
                  style={{ gridTemplateColumns: '1fr 80px 72px 88px 80px' }}
                  onClick={() => toggleRow(row.id)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOwned ? (
                      <span className="shrink-0 text-[#111827]"><CheckSvg /></span>
                    ) : (
                      <span className="shrink-0 text-[#9ca3af]"><PlusSvg /></span>
                    )}
                    <span className="text-sm text-[#111827] truncate">{row.prompt}</span>
                  </div>
                  <span className="text-xs text-[#6b7280] text-right tabular-nums">{row.demand}</span>
                  <span className="text-xs text-right">
                    {trendUp ? (
                      <span className="inline-flex items-center gap-0.5 text-[#22c55e] font-medium">
                        <UpSvg />{row.trend}
                      </span>
                    ) : (
                      <span className="text-[#111827] font-medium">{row.trend}</span>
                    )}
                  </span>
                  <span className="text-xs text-[#6b7280] text-right">{row.competition}</span>
                  <span className="text-xs text-right">
                    {row.youOwn ? (
                      <span className="inline-flex items-center justify-end gap-1 text-[#22c55e] font-medium">
                        <CheckSvg />Yes
                      </span>
                    ) : (
                      <span className="text-[#6b7280]">No</span>
                    )}
                  </span>
                </div>

                {expanded && (
                  <div className="border-t border-[#e5e7eb] bg-[#f9fafb]">
                    <div className="px-6 py-4 flex flex-col gap-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wide">Prompt Fired</span>
                          <span className="text-sm text-[#111827]">{row.detail.fired}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wide">AI Response</span>
                          <span className="text-sm text-[#111827]">{row.detail.response}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wide">Who Owns It</span>
                          <span className={`text-sm font-medium ${row.detail.ownerGood ? 'text-[#22c55e]' : 'text-[#111827]'}`}>{row.detail.owner}</span>
                        </div>
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wide">Your Gap</span>
                          <span className="text-sm text-[#6b7280]">{row.detail.gap}</span>
                        </div>
                      </div>

                      {'ownThis' in row && row.ownThis && (
                        <>
                          <div className="flex">
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleOwnThis(row.id) }}
                              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
                              style={{ background: '#111827', color: '#ffffff' }}
                            >
                              Own This <ArrowSvg />
                            </button>
                          </div>
                          {ownThisOpen && (
                            <div className="rounded-lg border border-[#e5e7eb] p-4 flex flex-col gap-3 bg-white">
                              <span className="text-xs font-semibold text-[#111827] uppercase tracking-wide">Own This Prompt</span>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs font-medium text-[#6b7280]">What to write</span>
                                  <span className="text-xs text-[#111827]">{row.ownThis.write}</span>
                                </div>
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs font-medium text-[#6b7280]">Where to publish</span>
                                  <span className="text-xs text-[#111827]">{row.ownThis.where}</span>
                                </div>
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs font-medium text-[#6b7280]">Estimated impact</span>
                                  <span className="text-xs text-[#111827]">{row.ownThis.impact}</span>
                                </div>
                                <div className="flex flex-col gap-1">
                                  <span className="text-xs font-medium text-[#6b7280]">Time to result</span>
                                  <span className="text-xs text-[#111827]">{row.ownThis.time}</span>
                                </div>
                              </div>
                              <div className="flex pt-1">
                                <button className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#f3f4f6] transition-colors">
                                  Add to Content Queue <ArrowSvg />
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Trending strip */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 px-0.5">
          <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wide">Trending This Week</span>
          <div className="flex-1 h-px bg-[#e5e7eb]" />
        </div>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { title: 'AI content calendar tools', pct: '+67%', desc: 'Spiked in the last 7 days. Currently unowned — first brand to rank wins this cluster.', searches: '3,100 searches', comp: 'Low competition' },
            { title: 'Threads post scheduler', pct: '+112%', desc: 'Emerging fast as Threads grows. Buffer supports it — publish a dedicated page now.', searches: '2,400 searches', comp: 'Very low competition' },
            { title: 'social media ROI tracking', pct: '+39%', desc: 'Driven by tightening marketing budgets. Sprout owns it now — gap is achievable with analytics content.', searches: '5,600 searches', comp: 'Medium competition' },
          ].map(card => (
            <div key={card.title} className="shrink-0 rounded-xl bg-white border border-[#e5e7eb] flex flex-col gap-2 px-4 py-3.5" style={{ minWidth: 220 }}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm text-[#111827] font-medium leading-snug">{card.title}</span>
                <span className="shrink-0 inline-flex items-center gap-0.5 text-xs font-medium text-[#22c55e]">
                  <UpSvg />{card.pct}
                </span>
              </div>
              <span className="text-xs text-[#6b7280]">{card.desc}</span>
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-xs text-[#6b7280] tabular-nums">{card.searches}</span>
                <span className="text-xs text-[#6b7280]">·</span>
                <span className="text-xs text-[#6b7280]">{card.comp}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  )
}
