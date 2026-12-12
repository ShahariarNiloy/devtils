import { Header } from "@/components/layout/header";
import { HomeFooter } from "@/components/layout/home-footer";
import { KeyboardHero } from "@/components/home/keyboard-hero";
import { SentenceBuilder } from "@/components/home/sentence-builder";
import { LIVE_COUNT, LANDING_FAQ } from "@/components/home/landing-data";
import { DEFAULT_SENTENCE, KEY_SLOTS, KEY_TOOLS, toolName, VERBS } from "@/components/home/landing-v3.data";
import { DirectorySection, HowItWorksSection, NumbersSection, OneKeySection, PasteSection } from "@/components/home/landing-v3-sections";
import { ClosingSection, LandingFaq } from "@/components/home/landing-sections";
import { HomepageJsonLd } from "@/components/shared/tool-jsonld";

/** Tool names for every slug the sentence can end on (the client gets names, not the registry). */
const SENTENCE_NAMES: Record<string, string> = Object.fromEntries(
  VERBS.flatMap((v) => v.things.flatMap((t) => t.targets.map((g) => [g.slug, toolName(g.slug)]))),
);

export default function Home() {
  return (
    // overflow-x-clip: the tilted keyboard is wider than small screens.
    <div className="flex min-h-dvh flex-col overflow-x-clip text-base leading-[1.55]">
      <HomepageJsonLd faqs={LANDING_FAQ} />
      <Header variant="landing" />

      <main id="main" className="flex-1">
        <KeyboardHero keys={KEY_TOOLS} slots={KEY_SLOTS} toolCount={LIVE_COUNT} />
        <SentenceBuilder verbs={VERBS} names={SENTENCE_NAMES} initial={DEFAULT_SENTENCE} />
        <PasteSection />
        <NumbersSection toolCount={LIVE_COUNT} />
        <HowItWorksSection toolCount={LIVE_COUNT} />
        <DirectorySection />
        <OneKeySection />
        <div className="border-t border-border-subtle pt-14">
          <LandingFaq />
        </div>
        <div className="border-t border-border-subtle bg-toolbar">
          <ClosingSection />
        </div>
      </main>
      <HomeFooter />
    </div>
  );
}
