/** Trust strip, three-step line and roadmap (polish-v2 task 8.3, Requirements 10.12 to 10.15). Static copy only. */

export const TRUST_STATEMENTS = [
  "Official prices, clearly sourced",
  "Calculated by code. Explained by AI.",
  "Your local prices can override estimates",
] as const;

export const STEPS_LINE = "Understand \u2192 Choose \u2192 Shop";

export const ROADMAP_ITEMS = [
  { name: "Kartu", body: "Credit card bill check." },
  { name: "Langganan", body: "Subscriptions in one place." },
  { name: "Peta Utang", body: "Your installments mapped." },
  { name: "Energi", body: "Electricity and gas costs." },
  { name: "Rak Swap", body: "Household goods per ml and kg." },
] as const;

/**
 * Privacy claim gate (polish-v2 task 8.4, Requirements 10.5, 10.6).
 * Stays false while any frontend request sends household data off-device.
 * privacyClaim.test.ts fails if this value disagrees with the source scan.
 */
export const PRIVACY_CLAIM_VERIFIED = false;

export const PRIVACY_CLAIM = "No bank login. Your household data stays on your device.";

export function TrustStrip() {
  return (
    <section aria-label="Trust" data-testid="trust-strip" className="py-4">
      <ul className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-3">
        {TRUST_STATEMENTS.map((s) => (
          <li key={s} className="rounded-2xl border border-ink-soft/20 px-4 py-3 text-sm font-semibold">
            {s}
          </li>
        ))}
      </ul>
      {PRIVACY_CLAIM_VERIFIED ? (
        <p data-testid="privacy-claim" className="mt-3 text-sm text-ink-soft">
          {PRIVACY_CLAIM}
        </p>
      ) : null}
    </section>
  );
}

export function StepsLine() {
  return (
    <section id="steps" aria-label="Three steps" className="py-4">
      <p data-testid="steps-line" className="text-xl font-extrabold">
        {STEPS_LINE}
      </p>
    </section>
  );
}

export function Roadmap() {
  return (
    <section id="roadmap" aria-labelledby="roadmap-title" data-testid="roadmap" className="py-8">
      <h2 id="roadmap-title" className="mb-3 text-xl font-extrabold">
        Roadmap
      </h2>
      <ul className="grid grid-cols-1 gap-3 min-[760px]:grid-cols-3">
        {ROADMAP_ITEMS.map((i) => (
          <li key={i.name} className="rounded-2xl border border-ink-soft/20 px-4 py-3">
            <p className="font-bold">{i.name}</p>
            <p className="text-sm text-ink-soft">{i.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
