/** Landing hero (polish-v2 task 8.1, Requirements 10.1, 10.2, 7.3). English only, static copy. */

import { useState } from "react";
import { useNavigate } from "react-router";

import { getDemoHousehold } from "../lib/api";
import { demoExtrasFromHousehold, enterDemo } from "../state/demoSlot";
import { profileFromDemo } from "../state/profile";

export const HERO_HEADLINE = "Make your family's money enough.";
export const HERO_SUBHEADLINE =
  "Cukup is a money check-up and home assistant: it finds where the month leaks — food prices, impulse buys, things you no longer use — and fixes it at home.";
export const HERO_TAGLINE = "Downgrade the bill, not your life.";
export const HERO_PRIMARY_CTA = "Try the demo family";
export const HERO_SECONDARY_CTA = "See how it works";

/** Target of the secondary CTA: the "Understand → Choose → Shop" line (TrustSections.tsx). */
export const HOW_IT_WORKS_HREF = "#steps";

export const DEMO_START_ERROR = "The demo family could not be opened. Please try again.";

export function Hero() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  /** Load the fictional household into the Demo_Slot (never the personal keys), then open the app. */
  async function startDemo() {
    setBusy(true);
    setFailed(false);
    try {
      const demo = await getDemoHousehold();
      const result = enterDemo(profileFromDemo(demo.data.household), demoExtrasFromHousehold(demo.data.household));
      if (!result.ok) throw new Error(result.errorKey);
      navigate("/app");
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="hero-title" data-testid="hero" className="flex min-w-0 flex-col justify-center gap-5 py-8 min-[1024px]:py-12">
      <h1 id="hero-title" className="text-4xl font-extrabold leading-tight wrap-break-word min-[760px]:text-5xl">
        {HERO_HEADLINE}
      </h1>
      <p className="max-w-xl text-lg text-ink-soft">{HERO_SUBHEADLINE}</p>
      <p data-testid="hero-tagline" className="text-base font-semibold text-ink">
        {HERO_TAGLINE}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void startDemo()}
          className="inline-flex min-h-11 items-center rounded-full bg-island px-6 font-semibold text-white disabled:opacity-60"
        >
          {HERO_PRIMARY_CTA}
        </button>
        <a
          href={HOW_IT_WORKS_HREF}
          className="inline-flex min-h-11 items-center rounded-full border border-ink/20 px-6 font-semibold text-ink"
        >
          {HERO_SECONDARY_CTA}
        </a>
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-ink-soft">
          {DEMO_START_ERROR}
        </p>
      ) : null}
    </section>
  );
}
