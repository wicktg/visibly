import Link from 'next/link'
import Image from 'next/image'
import AuthModal from './AuthModal'

export default function Navbar() {
  return (
    <header className="fixed top-0 left-0 w-full z-[9999] flex flex-col items-center bg-[rgba(255,255,255,0.90)] backdrop-blur-[12px] border-b border-[#e5e5e5]">
      <div className="w-4/5 max-w-[1600px] flex items-center justify-between py-5">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 cursor-pointer flex-shrink-0">
          <Image src="/logo.png" alt="Visibly Logo" width={40} height={40} className="rounded-lg" />
          <h3 className="font-bricolage text-xl font-bold text-[#0a0a0a]">Visibly</h3>
        </Link>

        {/* Desktop Nav Links */}
        <ul className="hidden md:flex items-center gap-10">
          <li><Link href="#price" className="text-base font-medium text-[#0a0a0a] hover:underline underline-offset-2">Pricing</Link></li>
          <li><Link href="#FAQ" className="text-base font-medium text-[#0a0a0a] hover:underline underline-offset-2">FAQ</Link></li>
        </ul>

        {/* Desktop CTA */}
        <ul className="hidden md:flex items-center gap-2">
          <li><AuthModal /></li>
        </ul>

        {/* Mobile CTA */}
        <div className="md:hidden">
          <AuthModal />
        </div>
      </div>
    </header>
  )
}
