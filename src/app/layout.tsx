import type { Metadata } from 'next'
import { Bricolage_Grotesque, Lato, Geist } from 'next/font/google'
import './globals.css'
import { cn } from "@/lib/utils"
import { TooltipProvider } from "@/components/ui/tooltip"

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['400', '600', '700', '800'],
  variable: '--font-bricolage',
  display: 'swap',
})

const lato = Lato({
  subsets: ['latin'],
  weight: ['400', '700', '900'],
  variable: '--font-lato',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Visibly',
  description: 'Get your SaaS cited and recommended by ChatGPT, Claude, Perplexity, and Gemini.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn(bricolage.variable, lato.variable, "font-sans", geist.variable)}>
      <body className="bg-white font-lato leading-normal text-[#0a0a0a]">
        <TooltipProvider delay={0}>{children}</TooltipProvider>
      </body>
    </html>
  )
}
