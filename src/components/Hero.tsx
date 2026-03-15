'use client'

import { useEffect, useRef } from 'react'
import Image from 'next/image'

const logos = [
  { src: '/gpt-logo.webp', alt: 'ChatGPT', mod: '' },
  { src: '/claude-logo.png', alt: 'Claude', mod: 'logo-swap-img--sm' },
  { src: '/gemini.webp', alt: 'Gemini', mod: 'logo-swap-img--sm-md' },
  { src: '/perplexity.png', alt: 'Perplexity', mod: 'logo-swap-img--sm-px' },
]

export default function Hero() {
  const imgRefs = useRef<(HTMLImageElement | null)[]>([])
  const currentRef = useRef(0)

  useEffect(() => {
    const dur = 450
    const id = setInterval(() => {
      const imgs = imgRefs.current
      const current = currentRef.current
      const next = (current + 1) % imgs.length
      const exiting = imgs[current]
      const entering = imgs[next]
      if (!exiting || !entering) return
      exiting.classList.remove('logo-swap-img--active')
      exiting.classList.add('logo-swap-img--exit')
      entering.classList.add('logo-swap-img--active')
      setTimeout(() => {
        exiting.style.transition = 'none'
        exiting.classList.remove('logo-swap-img--exit')
        void exiting.offsetHeight
        exiting.style.transition = ''
      }, dur + 20)
      currentRef.current = next
    }, 2000)
    return () => clearInterval(id)
  }, [])

  return (
    <section className="flex flex-col justify-center items-center px-6 pt-16 pb-8">
      <h1 className="font-bricolage font-bold text-[68px] leading-[85px] text-center text-[#0a0a0a] max-[1023px]:text-[55px] max-[639px]:text-[26px] max-[639px]:leading-9">
        Get mentioned by{' '}
        <span className="inline-block relative top-[0.2rem] w-[5.8rem] h-[5.8rem] rounded-[22px] overflow-hidden rotate-3 hover:rotate-0 hover:scale-110 transition-transform duration-200 cursor-pointer align-middle max-[767px]:hidden">
          {logos.map((logo, i) => (
            <Image
              key={logo.alt}
              ref={el => { imgRefs.current[i] = el }}
              src={logo.src}
              alt={logo.alt}
              fill
              className={`logo-swap-img ${logo.mod} ${i === 0 ? 'logo-swap-img--active' : ''}`}
            />
          ))}
        </span>
        <br className="block max-[1023px]:hidden max-[639px]:block" />
        better than your{' '}
        competitors
      </h1>

      <p className="font-lato text-xl leading-[30px] text-[#737373] text-center w-4/5 mt-4 max-[1023px]:text-lg max-[639px]:w-full max-[639px]:text-sm">
        AI answers are the new distribution. Show up when users ask for tools like yours, capture the users, outrank competitors, and turn AI recommendations into unstoppable growth.
      </p>

      <div className="w-full flex justify-center items-center mt-8">
        <div className="flex items-center w-full max-w-[460px] bg-[#f5f5f5] border border-[#e5e5e5] rounded-full p-[0.375rem] max-[639px]:max-w-[95%]">
          <div className="flex items-center gap-2 flex-1 pl-4">
            <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 496 512" className="text-[#a3a3a3] flex-shrink-0" height="18" width="18" xmlns="http://www.w3.org/2000/svg">
              <path d="M336.5 160C322 70.7 287.8 8 248 8s-74 62.7-88.5 152h177zM152 256c0 22.2 1.2 43.5 3.3 64h185.3c2.1-20.5 3.3-41.8 3.3-64s-1.2-43.5-3.3-64H155.3c-2.1 20.5-3.3 41.8-3.3 64zm324.7-96c-28.6-67.9-86.5-120.4-158-141.6 24.4 33.8 41.2 84.7 50 141.6h108zM177.2 18.4C105.8 39.6 47.8 92.1 19.3 160h108c8.7-56.9 25.5-107.8 49.9-141.6zM487.4 192H372.7c2.1 21 3.3 42.5 3.3 64s-1.2 43-3.3 64h114.6c5.5-20.5 8.6-41.8 8.6-64s-3.1-43.5-8.5-64zM120 256c0-21.5 1.2-43 3.3-64H8.6C3.2 212.5 0 233.8 0 256s3.2 43.5 8.6 64h114.6c-2-21-3.2-42.5-3.2-64zm39.5 96c14.5 89.3 48.7 152 88.5 152s74-62.7 88.5-152h-177zm159.3 141.6c71.4-21.2 129.4-73.7 158-141.6h-108c-8.8 56.9-25.6 107.8-50 141.6zM19.3 352c28.6 67.9 86.5 120.4 158 141.6-24.4-33.8-41.2-84.7-50-141.6h-108z" />
            </svg>
            <input type="text" placeholder="website.com" className="flex-1 bg-transparent border-none outline-none text-[#0a0a0a] text-base font-lato py-3 placeholder:text-[#a3a3a3] max-[639px]:text-sm" />
          </div>
          <button className="inline-block font-lato font-bold text-[19px] text-white bg-brand rounded-full px-6 py-3 cursor-pointer hover:bg-[#333] hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:shadow-none transition-all duration-200 max-[1023px]:text-base max-[639px]:text-base max-[639px]:px-5 max-[639px]:py-2">
            <span className="inline-flex items-center gap-2">
              Check Now
              <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 448 512" height="14" width="14" xmlns="http://www.w3.org/2000/svg">
                <path d="M190.5 66.9l22.2-22.2c9.4-9.4 24.6-9.4 33.9 0L441 239c9.4 9.4 9.4 24.6 0 33.9L246.6 467.3c-9.4 9.4-24.6 9.4-33.9 0l-22.2-22.2c-9.5-9.5-9.3-25 .4-34.3L311.4 296H24c-13.3 0-24-10.7-24-24v-32c0-13.3 10.7-24 24-24h287.4L190.9 101.2c-9.8-9.3-10-24.8-.4-34.3z" />
              </svg>
            </span>
          </button>
        </div>
      </div>
    </section>
  )
}
