/**
 * Draft bar (superapp-v1 task 2.8, Requirements 9.3-9.8).
 *
 * Shown only while the Draft_Schedule differs from the Saved_Schedule. It shows the Engine impact
 * (draft total, saved total, difference, missing prices) from one `/schedule/cost` request with
 * `compare_to`. The difference is the Engine `delta`; nothing is subtracted here. "Simpan jadwal"
 * appears only after the impact is known, and an Incomplete_Estimate still allows saving.
 */

import { DeltaText, MoneyText } from "../../components/money";
import { ErrorState, Skeleton } from "../../components/layout";
import { useT } from "../../i18n";
import type { ScheduleCostResult } from "../../lib/schemas";

export interface DraftImpact {
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data: ScheduleCostResult | undefined;
  refetch: () => void;
}

const BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BUTTON_PLAIN =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-edge px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function DraftBar({
  impact,
  dishName,
  onSave,
  onDiscard,
}: {
  impact: DraftImpact;
  /** Display name of a recipe id. */
  dishName: (recipeId: string) => string;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const t = useT();
  const data = impact.isError ? undefined : impact.data;
  const known = data !== undefined && data.delta !== undefined && data.compare_to_total !== undefined;

  const missingNames = data
    ? [...new Set(data.slots.filter((s) => !s.complete).map((s) => dishName(s.recipe_id)))]
    : [];

  return (
    <section
      aria-labelledby="draft-title"
      className="space-y-3 rounded-2xl border border-brand bg-brand-soft p-4"
      data-testid="draft-bar"
    >
      <div>
        <h2 id="draft-title" className="text-base font-bold">
          {t("dapur.draft.title")}
        </h2>
        <p className="text-sm text-ink-soft">{t("dapur.draft.body")}</p>
      </div>

      {impact.isError ? (
        <ErrorState error={impact.error} onRetry={impact.refetch} />
      ) : impact.isPending || !data ? (
        <div>
          <p className="mb-1 text-sm">{t("dapur.draft.loading")}</p>
          <Skeleton lines={1} />
        </div>
      ) : known ? (
        <dl className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3" data-testid="draft-impact">
          <div>
            <dt className="text-sm text-ink-soft">{t("dapur.draft.draftTotal")}</dt>
            <dd className="font-bold">
              {data.complete ? <MoneyText value={data.total} /> : t("dapur.numbers.incomplete")}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-soft">{t("dapur.draft.savedTotal")}</dt>
            <dd className="font-bold">
              {data.compare_to_complete === false || data.compare_to_total === undefined ? (
                t("dapur.numbers.incomplete")
              ) : (
                <MoneyText value={data.compare_to_total} />
              )}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-soft">{t("dapur.draft.delta")}</dt>
            <dd className="font-bold">
              {data.complete && data.compare_to_complete !== false && data.delta !== undefined ? (
                <DeltaText value={data.delta} kind="rupiah" />
              ) : (
                t("dapur.numbers.incomplete")
              )}
            </dd>
          </div>
        </dl>
      ) : null}

      {missingNames.length > 0 ? (
        <p className="text-sm font-semibold" data-testid="draft-missing">
          {t("dapur.numbers.incomplete")}. {t("dapur.draft.missing", { names: missingNames.join(", ") })}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {known ? (
          <button type="button" className={BUTTON} onClick={onSave}>
            {t("dapur.draft.save")}
          </button>
        ) : null}
        <button type="button" className={BUTTON_PLAIN} onClick={onDiscard}>
          {t("dapur.draft.discard")}
        </button>
      </div>
    </section>
  );
}
