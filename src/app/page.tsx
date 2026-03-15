import Navbar from '@/components/Navbar'
import Hero from '@/components/Hero'
import WhySection from '@/components/WhySection'
import ComparisonSection from '@/components/ComparisonSection'
import StepsSection from '@/components/StepsSection'
import PricingSection from '@/components/PricingSection'
import FaqSection from '@/components/FaqSection'
import FinalCta from '@/components/FinalCta'
import Footer from '@/components/Footer'

export default function Home() {
  return (
    <>
      <Navbar />
      <div className="h-20" />
      <main>
        <Hero />
        <WhySection />
        <ComparisonSection />
        <StepsSection />
        <PricingSection />
        <FaqSection />
      </main>
      <FinalCta />
      <Footer />
    </>
  )
}
