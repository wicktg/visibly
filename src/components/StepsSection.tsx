import MediaPlaceholder from './MediaPlaceholder'

const steps = [
  {
    title: '1. Your AI Visibility Score — Instantly',
    desc: 'Paste your URL. In seconds, see exactly how visible you are to ChatGPT, Claude, and Perplexity. Most founders discover they\'re at zero. Now you know what you\'re fixing.',
  },
  {
    title: '2. Your llms.txt — Generated and Done',
    desc: 'AI engines need a roadmap to recommend you. We build it, format it, and tell you exactly where to put it. One less thing between you and your first citation.',
  },
  {
    title: '3. AI Crawlers Are Probably Blocked on Your Site Right Now',
    desc: 'Most SaaS sites accidentally block the bots that feed ChatGPT and Perplexity. We detect it, tell you what\'s broken, and give you the fix. Takes minutes.',
  },
  {
    title: '4. We Submit You to Every Index AI Pulls From',
    desc: 'There are directories, indexes, and databases that AI engines trust. We find them. We submit you to all of them. You don\'t touch a thing.',
  },
  {
    title: '5. See Exactly Why Your Competitor Gets Recommended Instead of You',
    desc: 'We reverse-engineer their citations — the sources, the content, the queries. You get a list of exactly what to do next. No guessing. No googling. Just a clear gap to close.',
  },
  {
    title: '6. Monthly Content Briefs That Tell You What to Write',
    desc: 'Every month, we surface the exact queries where AI is recommending your competitors and not you. You write one piece of content. Your citation score moves.',
  },
]

export default function StepsSection() {
  return (
    <section id="steps" className="flex flex-col items-center w-4/5 max-w-[1600px] mx-auto mb-10 pt-10 gap-10 max-[1023px]:w-[95%]">
      <div className="flex flex-col items-center gap-0">
        <h2 className="font-bricolage text-[50px] font-bold text-center text-[#0a0a0a] max-[1023px]:text-[35px] max-[639px]:text-[28px]">
          What Visibly does
        </h2>
        <p className="text-lg leading-7 text-[#737373] text-center max-[639px]:text-base">Your full Reddit command center</p>
      </div>

      <div className="w-full flex flex-col">
        {[0, 2, 4].map((rowStart) => (
          <div key={rowStart} className="w-full flex max-[767px]:flex-col">
            {steps.slice(rowStart, rowStart + 2).map((step, i) => {
              const isRight = i === 1
              const isNotFirst = rowStart > 0
              const classes = [
                'w-1/2 bg-white border border-[#0a0a0a] p-10 flex flex-col gap-5 relative overflow-hidden',
                isRight && 'border-l-0',
                isNotFirst && 'border-t-0',
                !isRight && isNotFirst && 'border-r-0',
                'max-[767px]:w-full max-[767px]:p-5 max-[767px]:gap-3',
              ].filter(Boolean).join(' ')
              return (
                <div key={step.title} className={classes}>
                  <MediaPlaceholder variant="steps" />
                  <h4 className="font-bricolage text-[30px] font-bold text-[#0a0a0a] max-[767px]:text-[23px] max-[639px]:text-[23px]">{step.title}</h4>
                  <p className="text-base leading-6 text-[#374151] max-[767px]:text-[15px]">{step.desc}</p>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
