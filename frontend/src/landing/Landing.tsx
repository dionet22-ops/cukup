/** English marketing landing page at `/` (bento-ui task 6.2, Requirements 6 and 7). */

import { useEffect } from "react";

import { BentoCards } from "./BentoCards";
import { Header } from "./Header";
import { Hero } from "./Hero";
import { HeroGrid } from "./HeroGrid";
import { Footer, HowItWorks, MicroApps, TryDemo, WhyFamilies } from "./Sections";
import { Roadmap, StepsLine, TrustStrip } from "./TrustSections";
import { useLandingData } from "./useLandingData";

export function Landing() {
  useEffect(() => {
    document.documentElement.lang = "en";
  }, []);
  const data = useLandingData();

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 px-3 pb-8 min-[760px]:px-6">
      <Header />
      <main className="min-w-0">
        <div
          data-testid="landing-top"
          className="grid grid-cols-1 items-center gap-6 min-[1024px]:grid-cols-2 [&>*]:min-w-0"
        >
          <Hero />
          <BentoCards />
        </div>
        <section id="overview" aria-label="Overview" className="pt-2">
          <HeroGrid data={data} />
        </section>
        <TrustStrip />
        <StepsLine />
        <Roadmap />
        <WhyFamilies />
        <MicroApps />
        <HowItWorks />
        <TryDemo />
      </main>
      <Footer />
    </div>
  );
}
