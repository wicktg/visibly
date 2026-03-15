'use client'

import { useState } from 'react'

const faqs = [
  {
    q: 'What exactly does Visibly do?',
    a: 'Visibly gets your SaaS product recommended by ChatGPT, Claude, Perplexity, and Gemini. It checks your citation score, generates your llms.txt, unblocks AI crawlers, submits you to every index AI engines pull from, and reverse-engineers why your competitors are getting mentioned instead of you — then tells you exactly what to fix.',
  },
  {
    q: 'Why does it matter if AI recommends me or not?',
    a: "When someone asks ChatGPT \"what's the best tool for X,\" they use whatever it says. No googling. No comparing. Just trust and click. If you're not in that answer, you don't exist to that buyer. That's happening thousands of times a day in your category right now.",
  },
  {
    q: 'How is this different from SEO?',
    a: "SEO gets you ranked on Google. Visibly gets you cited by AI. They pull from different sources, reward different signals, and require different fixes. Most SEO-optimized sites are still completely invisible to AI engines. We fix the part SEO doesn't touch.",
  },
  {
    q: "What's a citation score and why should I care?",
    a: "It's how often AI engines mention or recommend your product when someone asks a relevant question. A score of zero means you're never the answer. Visibly shows you your score, tracks it monthly, and moves it up — not just reports it.",
  },
  {
    q: "What's an llms.txt and do I really need one?",
    a: "It's a file that tells AI engines what your product does, who it's for, and why it should be recommended. Without it, AI is guessing — and usually guessing wrong. We generate it for you automatically, correctly formatted and ready to deploy.",
  },
  {
    q: 'My site is already live. Am I probably blocking AI crawlers?',
    a: "Most SaaS sites are, yes — without knowing it. Certain rules in your robots.txt accidentally block the bots that feed ChatGPT and Perplexity. We detect exactly what's blocked and give you the fix. It usually takes under ten minutes.",
  },
  {
    q: "How do you reverse-engineer my competitors' citations?",
    a: "We look at which sources AI engines are pulling from when they recommend your competitors — the directories, articles, backlinks, and content. Then we map the gap between where they are and where you aren't. You get a clear list of what to do next, not a report to interpret.",
  },
  {
    q: 'How long before I see results?',
    a: 'Some fixes — like unblocking crawlers and submitting to indexes — take effect within weeks as AI engines re-crawl. Citation scores typically start moving within 60–90 days. This isn\'t ads. It\'s infrastructure. But once it works, it compounds.',
  },
  {
    q: "What's included in the free plan?",
    a: "Your citation score, a crawler check, a preview of your llms.txt, and a snapshot of one competitor's citations. Enough to show you exactly what's broken — and why it's costing you.",
  },
  {
    q: 'Can I cancel anytime?',
    a: "Yes. Monthly plans cancel anytime, no questions. Yearly plans are billed upfront and don't auto-renew without warning.",
  },
]

const ChevronIcon = () => (
  <svg className="faq-chevron text-[23px] flex-shrink-0 text-[#0a0a0a]" stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M256 48C141.125 48 48 141.125 48 256s93.125 208 208 208 208-93.125 208-208S370.875 48 256 48zm0 272l-96-96h192l-96 96z" />
  </svg>
)

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section id="FAQ" className="flex flex-col items-center w-[90%] max-w-[1600px] mx-auto mt-20 mb-5 gap-10 max-[1023px]:w-[95%] max-[639px]:gap-5">
      <h2 className="font-bricolage text-[50px] font-bold text-center text-[#0a0a0a] max-[1023px]:text-[35px] max-[639px]:text-[23px] max-[639px]:w-[95%]">
        Frequently Asked Questions
      </h2>

      <ul className="w-[800px] list-none p-0 m-0 max-[1023px]:w-[70%] max-[639px]:w-[90%]">
        {faqs.map((faq, i) => (
          <li
            key={i}
            className={`faq-item ${openIndex === i ? 'faq-item--open' : ''}`}
          >
            <button
              className="w-full flex justify-between items-center py-4 bg-transparent border-none cursor-pointer text-[#0a0a0a] font-bricolage text-left"
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
            >
              <h3 className="text-lg font-bold text-[#0a0a0a] m-0 max-[1023px]:text-[15px]">{faq.q}</h3>
              <ChevronIcon />
            </button>
            <div className="text-base pb-4 mt-2 text-[#374151] leading-relaxed max-[1023px]:text-sm">
              {faq.a}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
