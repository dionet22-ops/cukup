/** Numbered cooking-step cards (spec buku-resep R4.5, design `ResepCaraMasak.dc.html`). Text only. */

import { useT } from "../../i18n";
import type { RecipeStep } from "../../lib/schemas";

export function ResepSteps({ steps }: { steps: readonly RecipeStep[] }) {
  const t = useT();
  if (steps.length === 0) return <p className="text-sm text-ink-soft">{t("detail.steps.none")}</p>;
  return (
    <div className="space-y-3">
      <ol className="m-0 list-none space-y-2.5 p-0" data-testid="resep-steps">
        {steps.map((step, i) => (
          <li key={step.title} className="grid grid-cols-[36px_minmax(0,1fr)] gap-3 rounded-[20px] bg-card p-4">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-extrabold text-brand-ink"
            >
              {i + 1}
            </span>
            <div className="flex flex-col gap-1">
              <h3 className="text-base font-extrabold">
                <span className="sr-only">{t("masak.stepOf", { n: String(i + 1), total: String(steps.length) })}: </span>
                {step.title}
              </h3>
              <p className="text-sm leading-normal text-ink-soft">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-xs leading-normal text-ink-muted">{t("detail.steps.note")}</p>
    </div>
  );
}
