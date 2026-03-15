const withoutLines = [
  { hours: '∞ hrs', text: 'wondering why ChatGPT never mentions you' },
  { hours: '4 hrs', text: 'Googling "how to rank in AI search"' },
  { hours: '3 hrs', text: 'building llms.txt from scratch' },
  { hours: '2 hrs', text: 'figuring out which crawlers to allow' },
  { hours: '3 hrs', text: 'writing content that still gets ignored' },
  { hours: '2 hrs', text: 'staring at your competitor\'s citations' },
  { hours: '1 hr',  text: "convincing yourself it doesn't matter" },
  { hours: '∞ hrs', text: 'watching competitors get recommended instead' },
]

const withLines = [
  { win: 'Citation score', text: 'checked in 15 seconds' },
  { win: 'llms.txt',       text: 'generated and live instantly' },
  { win: 'AI crawlers',    text: 'unblocked automatically' },
  { win: 'Submitted',      text: 'to every index ChatGPT pulls from' },
  { win: 'Content gap brief', text: 'delivered in 48 hours' },
  { win: 'Competitor citations', text: 'reverse engineered for you' },
  { win: 'Citation score', text: 'climbing week over week' },
  { win: 'Zero',           text: 'guesswork required' },
]

export default function ComparisonSection() {
  return (
    <section className="flex flex-col items-center px-6 py-20 gap-12 lg:flex-row lg:items-stretch lg:justify-center lg:gap-8 lg:py-20 lg:px-8">
      {/* Without Visibly */}
      <div className="flex flex-col items-center gap-6 w-full max-w-[32rem]">
        <h2 className="font-bricolage text-[2.25rem] font-bold text-center text-[#0a0a0a]">Without Visibly</h2>
        <div className="bg-[#fff1f2] border border-[#fecdd3] rounded-lg p-8 w-full h-full md:p-16">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1 text-lg leading-7 text-[#4b1c1c]">
              {withoutLines.map((l, i) => (
                <p key={i}>
                  {i === 0 ? '' : '+ '}
                  <span className="text-red-600 font-semibold">{l.hours}</span>{' '}{l.text}
                </p>
              ))}
            </div>
            <div className="flex flex-col gap-3 text-xl font-semibold leading-[1.625] text-[#7f1d1d] md:flex-row md:items-center">
              <p>= Your customers finding someone else. Every day.</p>
            </div>
          </div>
        </div>
      </div>

      {/* With Visibly */}
      <div className="flex flex-col items-center gap-6 w-full max-w-[32rem]">
        <h2 className="font-bricolage text-[2.25rem] font-bold text-center text-[#0a0a0a]">With Visibly</h2>
        <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-lg p-8 w-full h-full md:p-16">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1 text-lg leading-7 text-[#14532d]">
              {withLines.map((l, i) => (
                <p key={i}>
                  {i === 0 ? '' : '+ '}
                  <span className="text-green-700 font-semibold">{l.win}</span>{' '}{l.text}
                </p>
              ))}
            </div>
            <div className="flex flex-col gap-3 text-xl font-semibold leading-[1.625] text-[#166534] md:flex-row md:items-center">
              <p>= Your SaaS showing up where your customers are asking.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
