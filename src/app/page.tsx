import { Header } from "@/components/layout/header";
import { HomeFooter } from "@/components/layout/home-footer";
import { KeyboardBento } from "@/components/home/keyboard-bento";
import { LandingHero } from "@/components/home/landing-hero";
import { HeroDemo } from "@/components/home/hero-demo";
import {
  LIVE_COUNT,
  CATEGORY_COUNT,
  LANDING_FAQ,
  SHOWCASE_TOOLS_V2,
} from "@/components/home/landing-data";
import {
  ClosingSection,
  InstallSection,
  LandingFaq,
  ShippingSection,
  SpeedSentence,
} from "@/components/home/landing-sections";
import { ToolCards } from "@/components/home/tool-cards";
import { WhySection } from "@/components/home/why-section";
import { HomepageJsonLd } from "@/components/shared/tool-jsonld";

export default function Home() {
  return (
    // overflow-x-clip: the hero glyph field is 1400px wide by design.
    <div className="flex min-h-dvh flex-col overflow-x-clip text-base leading-[1.55]">
      <HomepageJsonLd faqs={LANDING_FAQ} />
      <Header variant="landing" />

      <main id="main" className="flex-1">
        <LandingHero />

        {/* Product window: the "Paste anything" demo. */}
        <section id="tools" className="relative z-[1] flex flex-col items-center gap-10 px-6 pt-10">
          <div className="flex flex-col gap-0.5 text-center">
            <h2 className="m-0 font-sans text-[22px]">Paste anything</h2>
            <p className="m-0 text-[22px] font-semibold tracking-[-0.02em] text-text-faint">We&apos;ll work out what it is and open the right tool</p>
          </div>
          <HeroDemo />
        </section>

        <SpeedSentence />
        <KeyboardBento />
        <WhySection />
        <ToolCards tools={SHOWCASE_TOOLS_V2} categoryCount={CATEGORY_COUNT} toolCount={LIVE_COUNT} />
        <ShippingSection />
        <InstallSection />
        <LandingFaq />
        <ClosingSection />
      </main>
      <HomeFooter />
    </div>
  );
}
