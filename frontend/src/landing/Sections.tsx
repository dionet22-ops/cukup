/** Content sections below the bento grid (bento-ui Requirements 7.1 to 7.7). Static copy only. */

import { Link } from "react-router";

import { BentoGrid } from "../components/bento/BentoGrid";
import { Tile } from "../components/bento/Tile";
import { SectionHeading } from "./parts";

const POINTS = [
  { title: "Save without downgrading", body: "Swap one ingredient, keep the dish your family knows." },
  { title: "Real prices, not guesses", body: "Official food prices for your province, re-priced against your own menu." },
  { title: "No bank login, no ads", body: "Two minutes of setup. Nothing to connect, nothing to sell." },
  { title: "Answers in 10 seconds", body: "Open the app and see what changed and what to do about it." },
  { title: "Money you can see as time", body: "A wishlist price shown as hours of your work." },
  { title: "Numbers you can audit", body: "Every figure is computed by code and shows its price snapshot." },
] as const;

export function WhyFamilies() {
  return (
    <section id="why" aria-labelledby="why-title" className="py-10">
      <SectionHeading id="why-title">Why families keep Cukup</SectionHeading>
      <ul className="grid grid-cols-1 gap-tile-gap min-[760px]:grid-cols-3">
        {POINTS.map((p) => (
          <li key={p.title}>
            <Tile className="h-full">
              <h3 className="text-lg font-extrabold">{p.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{p.body}</p>
            </Tile>
          </li>
        ))}
      </ul>
    </section>
  );
}

const LIVE = [
  { name: "Dapur", body: "Re-price your dishes, swap, plan the month." },
  { name: "Pasar", body: "Weekly price movers for your menu." },
  { name: "Dompet", body: "Free money left after the plan." },
  { name: "Tunda Dulu", body: "Seven days to decide, priced in hours." },
] as const;

const NEXT = [
  { name: "Kartu", body: "Credit card bill check." },
  { name: "Langganan", body: "Subscriptions in one place." },
  { name: "Peta Utang", body: "Your installments mapped." },
  { name: "Energi", body: "Electricity and gas costs." },
  { name: "Rak Swap", body: "Household goods per ml and kg." },
  { name: "Lungsuran", body: "Another small app for living on enough." },
  { name: "Siaga", body: "Another small app for living on enough." },
] as const;

export function MicroApps() {
  return (
    <section id="apps" aria-labelledby="apps-title" className="py-10">
      <SectionHeading id="apps-title" sub="Four apps work in the demo today. Seven more are coming next.">
        One app for living on enough
      </SectionHeading>
      <BentoGrid>
        {LIVE.map((app) => (
          <Tile key={app.name} variant="colored" color="graphite" className="bg-island! flex flex-col gap-1" as="article">
            <h3 className="text-lg font-extrabold">{app.name}</h3>
            <p className="text-sm">{app.body}</p>
            <p className="mt-2 text-xs font-bold uppercase tracking-wide">Live in the demo</p>
          </Tile>
        ))}
        {NEXT.map((app) => (
          <Tile key={app.name} className="flex flex-col gap-1" as="article">
            <h3 className="text-lg font-extrabold">{app.name}</h3>
            <p className="text-sm text-ink-soft">{app.body}</p>
            <p className="mt-2 text-xs font-bold uppercase tracking-wide text-ink-soft">Coming next</p>
          </Tile>
        ))}
      </BentoGrid>
    </section>
  );
}

const STEPS = [
  { title: "Tell us your household", body: "Province, family size, food budget and a few favorite dishes." },
  { title: "We re-price your dishes", body: "Each dish is costed ingredient by ingredient from current prices." },
  { title: "Pick smart swaps", body: "Accept the swaps that keep the taste. Decline the rest." },
  { title: "Shop the week", body: "A weekly menu and a shopping list that match the plan." },
] as const;

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="py-10">
      <SectionHeading id="how-title">How it works</SectionHeading>
      <ol className="grid grid-cols-1 gap-tile-gap min-[760px]:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <Tile className="h-full">
              <p className="text-sm font-bold text-ink-soft">Step {i + 1}</p>
              <h3 className="text-lg font-extrabold">{s.title}</h3>
              <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
            </Tile>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function TryDemo() {
  return (
    <section aria-labelledby="demo-title" className="py-6">
      <Tile variant="brand" className="flex flex-col items-start gap-4 p-8">
        <h2 id="demo-title" className="text-3xl font-extrabold min-[760px]:text-4xl">
          Try the demo family
        </h2>
        <p className="max-w-xl">Meet a fictional family in Tangerang and see their month re-priced in under three minutes.</p>
        <Link
          to="/app"
          className="inline-flex min-h-11 items-center rounded-full bg-island px-6 font-semibold text-white"
        >
          Start with the demo family
        </Link>
      </Tile>
    </section>
  );
}

export function Footer({ snapshotId }: { snapshotId: string | null }) {
  return (
    <footer className="space-y-2 py-8 text-sm text-ink-soft">
      <p>
        Data sources: Indonesian government monthly consumer food prices by province (data.go.id) and Bank Indonesia PIHPS.
        Ingredients without official data use a reference estimate, always labelled.
      </p>
      {snapshotId ? <p>Price snapshot: {snapshotId}</p> : null}
      <p className="font-semibold text-ink">Demo household is fictional.</p>
      <p>Cukup shows computed prices and plans. It does not give medical, nutrition or investment advice.</p>
    </footer>
  );
}
