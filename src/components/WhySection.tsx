import React from 'react'
import MediaPlaceholder from './MediaPlaceholder'

const cards = [
  {
    color: 'red' as const,
    stat: '1B+',
    title: 'monthly AI searches',
    desc: 'Your customers are asking AI which tool to use. Right now. Today.',
  },
  {
    color: 'orange' as const,
    stat: 'Every query',
    title: 'your customers',
    desc: 'are typing into ChatGPT is a sale going to someone else right now.',
  },
  {
    color: 'green' as const,
    stat: '$0',
    title: 'spent on ads',
    desc: 'One citation in ChatGPT sends buyers directly to you. Nothing gets in between.',
  },
]

const colorMap = {
  red:    { border: 'border-[#ef4444]', stat: 'text-[#ef4444]', dividerBg: 'bg-[#ef4444]' },
  orange: { border: 'border-[#0a0a0a]', stat: 'text-[#0a0a0a]', dividerBg: 'bg-[#0a0a0a]' },
  green:  { border: 'border-[#16a34a]', stat: 'text-[#16a34a]', dividerBg: 'bg-[#16a34a]' },
}

const ArrowIcon = () => (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 448 512" className="text-[30px] text-[#0a0a0a] flex-shrink-0" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M313.941 216H12c-6.627 0-12 5.373-12 12v56c0 6.627 5.373 12 12 12h301.941v46.059c0 21.382 25.851 32.09 40.971 16.971l86.059-86.059c9.373-9.373 9.373-24.569 0-33.941l-86.059-86.059c-15.119-15.119-40.971-4.411-40.971 16.971V216z" />
  </svg>
)

export default function WhySection() {
  return (
    <section className="flex justify-center px-6 py-24 pt-24 pb-16">
      <div className="w-4/5 max-w-[1600px] flex flex-col items-center gap-10 max-[1023px]:w-[95%]">
        <h2 className="font-bricolage font-bold text-[50px] text-center text-[#0a0a0a] max-[1023px]:text-[35px] max-[639px]:text-[28px]">
          Why AI visibility matters
        </h2>

        <div className="w-full flex items-center flex-nowrap gap-3 relative z-20 max-[1023px]:overflow-x-auto max-[1023px]:scroll-snap-x max-[1023px]:pb-2">
          {cards.map((card, i) => (
            <React.Fragment key={card.title}>
              <div className={`flex-1 min-w-0 flex flex-col flex-shrink-0 border-[7px] ${colorMap[card.color].border} rounded-[14px] overflow-hidden max-[1023px]:min-w-[330px]`}>
                <div className="w-full h-[150px] overflow-hidden">
                  <MediaPlaceholder variant="card" />
                </div>
                <div className={`w-full h-[4px] flex-shrink-0 ${colorMap[card.color].dividerBg}`} />
                <div className="bg-white p-5 flex flex-col gap-2 rounded-b-[7px]">
                  <p className={`font-bold text-[32px] leading-none ${colorMap[card.color].stat} max-[639px]:text-[26px]`}>{card.stat}</p>
                  <h5 className="font-bricolage font-bold text-lg text-[#0a0a0a]">{card.title}</h5>
                  <p className="text-sm text-[#737373]">{card.desc}</p>
                </div>
              </div>
              {i < cards.length - 1 && <ArrowIcon />}
            </React.Fragment>
          ))}
        </div>
      </div>
    </section>
  )
}
