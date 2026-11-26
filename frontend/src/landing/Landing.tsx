/** English marketing landing page at `/` (bento-ui task 6.2, Requirements 6 and 7). */

import { useEffect } from "react";

import { Header } from "./Header";
import { HeroGrid } from "./HeroGrid";
import { Footer, HowItWorks, MicroApps, TryDemo, WhyFamilies } from "./Sections";
import { useLandingData } from "./useLandingData";

export function Landing() {
  useEffect(() => {
    document.documentElement.lang = "en";
  }, []);
  const data = useLandingData();

  return (
    <div className="mx-auto max-w-5xl px-3 pb-8 min-[760px]:px-6">
      <Header />
      <main>
        <section id="overview" aria-label="Overview" className="pt-2">
          <HeroGrid data={data} />
        </section>
        <WhyFamilies />
        <MicroApps />
        <HowItWorks />
        <TryDemo />
      </main>
      <Footer snapshotId={data.plan?.price_snapshot_id ?? null} />
    </div>
  );
}
