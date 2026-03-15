import Image from 'next/image'
import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="bg-white border-t border-[#e5e5e5] py-12 px-6">
      <div className="max-w-[640px] mx-auto flex flex-col items-center gap-4 text-center">
        <Link href="/" className="flex items-center gap-[0.6rem] no-underline">
          <Image src="/logo.png" alt="Visibly logo" width={36} height={36} className="rounded-lg object-contain" />
          <span className="font-bricolage text-[1.1rem] font-bold text-[#0a0a0a] tracking-[-0.01em]">Visibly</span>
        </Link>
        <p className="font-lato text-[0.9rem] leading-relaxed text-[#a3a3a3] max-w-[420px]">
          Get your SaaS cited and recommended by ChatGPT, Claude, Perplexity, and Gemini — so when someone asks AI what tool to use, your product is the answer.
        </p>
        <p className="font-lato text-[0.8rem] text-[#6b6b6b] mt-2">
          &copy; 2026 Visibly. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
