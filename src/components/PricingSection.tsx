'use client'

import { useState } from 'react'

const CheckIcon = () => (
  <svg className="w-[18px] h-[18px] opacity-80 flex-shrink-0 text-[#374151]" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
    <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
  </svg>
)

const XIcon = () => (
  <svg className="w-5 h-5 text-[#d4d4d4] flex-shrink-0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
    <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
  </svg>
)

const freeFeatures = [
  { check: true,  label: 'AI visibility score check' },
  { check: true,  label: 'See if your crawlers are blocked' },
  { check: true,  label: 'One-time llms.txt preview' },
  { check: true,  label: 'Competitor citation snapshot (1 competitor)' },
  { check: false, label: 'llms.txt generation + deployment' },
  { check: false, label: 'AI crawler unblocking fix' },
  { check: false, label: 'Monthly content gap briefs' },
]

const growthFeatures = [
  'Everything in Free',
  'Full llms.txt generation + deployment guide',
  'AI crawler unblocking fix',
  'Submission to all major AI indexes',
  '1 competitor reverse-engineered monthly',
  'Monthly content gap brief (3 queries)',
  'Email support',
]

const superFeatures = [
  'Everything in Growth',
  '5 competitors reverse-engineered monthly',
  'Monthly content gap brief (10 queries)',
  'Priority index submissions',
  'Slack / chat support',
  'Early access to new features',
]

export default function PricingSection() {
  const [yearly, setYearly] = useState(false)

  return (
    <section className="px-8 pt-24 pb-0 max-w-[80rem] mx-auto max-[767px]:px-4 max-[767px]:pt-16" id="price">
      {/* Header */}
      <div className="flex flex-col items-center text-center w-full mb-20">
        <h2 className="font-bricolage text-[1.875rem] font-bold tracking-tight mb-8 text-[#0a0a0a] lg:text-5xl">Pricing</h2>
        <div className="flex items-center gap-3 mt-3">
          <span className={`text-[0.9rem] font-lato transition-colors ${!yearly ? 'text-[#0a0a0a] font-bold' : 'text-[#a3a3a3]'}`}>Monthly</span>
          <button
            onClick={() => setYearly(v => !v)}
            aria-pressed={yearly}
            aria-label="Switch to yearly billing"
            className={`pricing-toggle relative w-11 h-6 rounded-xl cursor-pointer border-none outline-none flex-shrink-0 transition-colors ${yearly ? 'is-yearly bg-brand' : 'bg-[#e5e5e5]'}`}
          />
          <span className={`text-[0.9rem] font-lato transition-colors ${yearly ? 'text-[#0a0a0a] font-bold' : 'text-[#a3a3a3]'}`}>
            Yearly{' '}
            <span className="bg-[rgba(0,0,0,0.07)] text-[#0a0a0a] text-[0.72rem] font-bold tracking-wide px-2 py-0.5 rounded-full ml-1">Save ~20%</span>
          </span>
        </div>
      </div>

      {/* Cards */}
      <div className="relative flex flex-col gap-8 lg:flex-row lg:items-stretch">

        {/* Free Forever */}
        <div className="relative w-full">
          <div className="h-full relative flex flex-col gap-5 z-[1] p-8 rounded-lg bg-white border border-[#0a0a0a] lg:gap-8">
            <div className="flex flex-col items-center gap-1">
              <p className="text-[1.125rem] font-bold text-[#737373] text-center lg:text-xl">Free Forever</p>
            </div>
            <div className="flex gap-2 items-end">
              <p className="text-5xl font-extrabold tracking-tight leading-none text-[#0a0a0a]">$0</p>
              <div className="flex flex-col justify-end mb-1">
                <p className="text-xs uppercase font-semibold opacity-60 text-[#737373]">forever</p>
              </div>
            </div>
            <p className="text-[0.875rem] text-[#737373] leading-relaxed font-lato">For founders who want to see where they stand before they fix it. Most upgrade within 2 weeks of seeing their score.</p>
            <ul className="flex-1 flex flex-col gap-2.5 text-base leading-relaxed">
              {freeFeatures.map(f => (
                <li key={f.label} className={`flex items-center gap-2 ${f.check ? 'text-[#374151]' : 'text-[#d4d4d4]'}`}>
                  {f.check ? <CheckIcon /> : <XIcon />}
                  <span>{f.label}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <button className="inline-flex items-center justify-center w-full h-12 px-4 text-[0.875rem] font-semibold rounded-lg cursor-pointer transition-all bg-transparent border border-[#d4d4d4] text-[#737373] hover:border-[#0a0a0a] hover:text-[#0a0a0a]">
                Start Free — no card needed
              </button>
            </div>
          </div>
        </div>

        {/* Growth (featured) */}
        <div className="relative w-full border border-[#0a0a0a] rounded-lg overflow-visible mt-4">
          <div className="absolute top-[-0.75rem] left-1/2 -translate-x-1/2 bg-[#0a0a0a] text-white text-[0.68rem] font-extrabold tracking-[0.12em] px-4 py-1 rounded-full whitespace-nowrap font-lato z-10">
            MOST POPULAR
          </div>
          <div className="h-full relative flex flex-col gap-5 z-[1] p-8 rounded-lg bg-white lg:gap-8">
            <div className="flex flex-col items-center gap-1">
              <p className="text-[1.125rem] font-bold text-[#737373] text-center lg:text-xl">Growth</p>
            </div>
            <div className="flex gap-2 items-end">
              <p className="text-5xl font-extrabold tracking-tight leading-none text-[#0a0a0a]">
                {yearly ? '$15' : '$19'}
              </p>
              <div className="flex flex-col justify-end mb-1">
                <p className="text-xs uppercase font-semibold opacity-60 text-[#737373]">/ mo</p>
              </div>
            </div>
            <p className="text-[0.875rem] text-[#737373] leading-relaxed font-lato">Everything in Free, plus the tools that actually move your citation score. One mention in ChatGPT pays for months of this.</p>
            <ul className="flex-1 flex flex-col gap-2.5 text-base leading-relaxed">
              {growthFeatures.map(f => (
                <li key={f} className="flex items-center gap-2 text-[#374151]">
                  <CheckIcon />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <button className="inline-flex items-center justify-center w-full h-12 px-4 text-[0.875rem] font-semibold rounded-lg cursor-pointer bg-[#0a0a0a] text-white border border-[#0a0a0a] hover:bg-[#333] hover:border-[#333] transition-all">
                Get Growth
              </button>
            </div>
          </div>
        </div>

        {/* Super Growth */}
        <div className="relative w-full border border-[#0a0a0a] rounded-lg">
          <div className="h-full relative flex flex-col gap-5 z-[1] p-8 rounded-lg bg-white lg:gap-8">
            <div className="flex flex-col items-center gap-1">
              <p className="text-[1.125rem] font-bold text-[#737373] text-center lg:text-xl">Super Growth</p>
            </div>
            <div className="flex gap-2 items-end">
              <p className="text-5xl font-extrabold tracking-tight leading-none text-[#0a0a0a]">
                {yearly ? '$37' : '$41'}
              </p>
              <div className="flex flex-col justify-end mb-1">
                <p className="text-xs uppercase font-semibold opacity-60 text-[#737373]">/ mo</p>
              </div>
            </div>
            <p className="text-[0.875rem] text-[#737373] leading-relaxed font-lato">Everything in Growth, plus deep competitor intelligence and the content strategy to close the gap — fast.</p>
            <ul className="flex-1 flex flex-col gap-2.5 text-base leading-relaxed">
              {superFeatures.map(f => (
                <li key={f} className="flex items-center gap-2 text-[#374151]">
                  <CheckIcon />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2">
              <button className="inline-flex items-center justify-center w-full h-12 px-4 text-[0.875rem] font-semibold rounded-lg cursor-pointer bg-[#0a0a0a] text-white border border-[#0a0a0a] hover:bg-[#333] hover:border-[#333] transition-all">
                Get Super Growth
              </button>
            </div>
          </div>
        </div>

      </div>
    </section>
  )
}
