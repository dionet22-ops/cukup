/** Onboarding in five steps (dapur-app task 17, Requirement 3). */

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";

import { DishIcon } from "../../components/DishIcon";
import { ErrorState, Skeleton } from "../../components/layout";
import { MissingPriceSheet } from "../../components/MissingPriceSheet";
import { SourceScope } from "../../components/SourceScope";
import { type MessageKey, nameOf, useT } from "../../i18n";
import { getCommodities, getDemoHousehold, getPrices, getRecipes } from "../../lib/api";
import { useLanguage } from "../../state/language";
import { activeProfileStore } from "../../state/activeSlot";
import { type Profile, periodOfSnapshot } from "../../state/profile";
import { LangToggle } from "../Shell";
import { changedAreas, type Draft, draftFromDemo, draftFromProfile, emptyDraft, MAX_PEOPLE, PROVINCES, STEP_COUNT, toProfile, validateStep } from "./draft";
import { AmountField, Stepper, Toggle } from "./fields";

const QUESTIONS: MessageKey[] = [
  "onb.province.q",
  "onb.household.q",
  "onb.budget.q",
  "onb.dishes.q",
  "onb.money.q",
];

export function Onboarding() {
  const t = useT();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft>(() => {
    const existing = activeProfileStore().get();
    return existing ? draftFromProfile(existing) : emptyDraft();
  });
  // The profile being edited (null on first onboarding). Captured once so the list below compares
  // against what is stored now, not against the draft.
  const [existing] = useState<Profile | null>(() => activeProfileStore().get());
  const [step, setStep] = useState(0);
  const [error, setError] = useState<MessageKey | null>(null);

  const demo = useQuery({ queryKey: ["demo-household"], queryFn: getDemoHousehold });
  const periods = demo.data
    ? {
        prev: periodOfSnapshot(demo.data.data.household.demo_snapshot_prev),
        now: periodOfSnapshot(demo.data.data.household.demo_snapshot_now),
      }
    : null;

  const update = (patch: Partial<Draft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const finish = (skipMoney: boolean) => {
    if (!periods) return;
    if (!skipMoney) {
      const problem = validateStep(4, draft);
      if (problem) {
        setError(problem);
        return;
      }
    }
    activeProfileStore().set(toProfile(draft, periods, skipMoney));
    navigate("/app", { replace: true });
  };

  const next = () => {
    const problem = validateStep(step, draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (step === STEP_COUNT - 1) finish(false);
    else setStep(step + 1);
  };

  const useDemo = () => {
    if (!demo.data) return;
    setDraft(draftFromDemo(demo.data.data.household));
    setError(null);
    setStep(STEP_COUNT - 1);
  };

  const questionId = "onb-question";

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-32 pt-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xl font-bold text-brand">{t("app.name")}</p>
          <p className="text-sm text-ink-soft">{t("app.tagline")}</p>
        </div>
        <LangToggle />
      </header>

      <div className="mt-4 rounded-2xl bg-brand-soft p-4">
        <button
          type="button"
          onClick={useDemo}
          disabled={!demo.data}
          className="min-h-12 w-full rounded-xl bg-brand px-4 font-semibold text-brand-ink disabled:opacity-50"
        >
          {t("onb.demo")}
        </button>
        <p className="mt-2 text-sm text-ink">{t("onb.demoNote")}</p>
      </div>

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {t("onb.step", { n: String(step + 1), total: String(STEP_COUNT) })}
      </p>
      <ol className="mt-2 flex gap-1" aria-hidden="true">
        {QUESTIONS.map((q, i) => (
          <li key={q} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand" : "bg-line"}`} />
        ))}
      </ol>

      <section aria-labelledby={questionId} className="mt-4 flex-1">
        <h1 id={questionId} className="text-2xl font-bold">
          {t(QUESTIONS[step] as MessageKey)}
        </h1>
        <div className="mt-4">
          {step === 0 ? <ProvinceStep draft={draft} update={update} /> : null}
          {step === 1 ? <HouseholdStep draft={draft} update={update} /> : null}
          {step === 2 ? <BudgetStep draft={draft} update={update} /> : null}
          {step === 3 ? <DishesStep draft={draft} update={update} period={periods?.now ?? null} /> : null}
          {step === 4 ? <MoneyStep draft={draft} update={update} onSkip={() => finish(true)} /> : null}
        </div>
        {existing && step === STEP_COUNT - 1 ? <RecalcList existing={existing} draft={draft} /> : null}
        {error ? (
          <p role="alert" className="mt-4 rounded-xl bg-up-soft p-3 text-up">
            {t(error)}
          </p>
        ) : null}
        <p className="mt-6 text-sm text-ink-soft">{t("onb.privacy")}</p>
      </section>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-card px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md gap-3">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep(step - 1);
            }}
            disabled={step === 0}
            className="min-h-12 flex-1 rounded-xl border border-line font-medium disabled:opacity-40"
          >
            {t("onb.back")}
          </button>
          <button
            type="button"
            onClick={next}
            disabled={step === STEP_COUNT - 1 && !periods}
            className="min-h-12 flex-[2] rounded-xl bg-brand font-semibold text-brand-ink disabled:opacity-50"
          >
            {step === STEP_COUNT - 1 ? t("onb.finish") : t("onb.next")}
          </button>
        </div>
      </div>
    </div>
  );
}

interface StepProps {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
}

/** Before saving an edit: which values will be recalculated, and what stays. */
function RecalcList({ existing, draft }: { existing: Profile; draft: Draft }) {
  const t = useT();
  const areas = changedAreas(existing, draft);
  return (
    <div className="mt-6 rounded-2xl border border-line bg-card p-3 text-sm" aria-live="polite">
      <p className="font-semibold">{t("settings.recalc.title")}</p>
      {areas.length > 0 ? (
        <ul className="mt-1 list-disc pl-5">
          {areas.map((area) => (
            <li key={area}>{t(`settings.recalc.${area}` as MessageKey)}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1">{t("settings.recalc.none")}</p>
      )}
      <p className="mt-2 text-ink-soft">{t("settings.recalc.kept")}</p>
    </div>
  );
}

function ProvinceStep({ draft, update }: StepProps) {
  const t = useT();
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm text-ink-soft">{t("onb.province.note")}</legend>
      {PROVINCES.map((province) => (
        <label
          key={province}
          className={`flex min-h-12 items-center gap-3 rounded-xl border px-3 ${
            draft.province === province ? "border-brand bg-brand-soft" : "border-line bg-card"
          }`}
        >
          <input
            type="radio"
            name="province"
            value={province}
            checked={draft.province === province}
            onChange={() => update({ province })}
            className="h-5 w-5 accent-brand"
          />
          {t(`province.${province}` as MessageKey)}
        </label>
      ))}
    </fieldset>
  );
}

function HouseholdStep({ draft, update }: StepProps) {
  const t = useT();
  return (
    <div className="space-y-3">
      <Stepper label={t("onb.adults")} value={draft.adults} max={MAX_PEOPLE} onChange={(adults) => update({ adults })} />
      <Stepper label={t("onb.children")} value={draft.children} max={MAX_PEOPLE} onChange={(children) => update({ children })} />
      <p className="text-sm text-ink-soft">{t("onb.childNote")}</p>
    </div>
  );
}

function BudgetStep({ draft, update }: StepProps) {
  const t = useT();
  return (
    <div className="space-y-4">
      <AmountField id="food-budget" label={t("onb.foodBudget")} value={draft.foodBudget} onChange={(foodBudget) => update({ foodBudget })} />
      <AmountField
        id="envelope"
        label={t("onb.envelope")}
        value={draft.envelope}
        onChange={(envelope) => update({ envelope })}
        help={t("onb.envelopeHelp")}
      />
    </div>
  );
}

function DishesStep({ draft, update, period }: StepProps & { period: string | null }) {
  const t = useT();
  const lang = useLanguage();
  const [sheetFor, setSheetFor] = useState<string[] | null>(null);
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const province = draft.province ?? "nasional";
  const prices = useQuery({
    queryKey: ["prices", province, period],
    queryFn: () => getPrices(province, period as string),
    enabled: period !== null,
  });

  if (recipes.isPending) return <Skeleton lines={4} />;
  if (recipes.isError) return <ErrorState error={recipes.error} onRetry={() => recipes.refetch()} />;

  const missing = new Set((prices.data?.data.missing ?? []).filter((id) => !(id in draft.overrides)));
  const commodityList = commodities.data?.data.commodities ?? [];
  const nameOfCommodity = (id: string) => {
    const c = commodityList.find((x) => x.id === id);
    return nameOf(lang, c ?? { id });
  };

  const toggle = (id: string) =>
    update({
      favorites: draft.favorites.includes(id) ? draft.favorites.filter((f) => f !== id) : [...draft.favorites, id],
    });

  return (
    <div>
      <p className="mb-3 text-sm text-ink-soft">{t("onb.dishes.note")}</p>
      {prices.data || period ? (
        <SourceScope
          scope={prices.data?.data.province ?? province}
          period={prices.data?.data.period ?? (period as string)}
          className="mb-3"
        />
      ) : null}
      <ul className="grid grid-cols-2 gap-3">
        {recipes.data.data.recipes.map((recipe) => {
          const selected = draft.favorites.includes(recipe.id);
          const needs = recipe.commodity_ids.filter((id) => missing.has(id));
          return (
            <li key={recipe.id} className="flex flex-col gap-1">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(recipe.id)}
                className={`flex min-h-24 flex-col items-start gap-2 rounded-2xl border p-3 text-left ${
                  selected ? "border-brand bg-brand-soft ring-2 ring-brand" : "border-line bg-card"
                }`}
              >
                <DishIcon tags={recipe.tags} />
                <span className="font-medium">{nameOf(lang, recipe)}</span>
              </button>
              {needs.length > 0 ? (
                <div className="flex flex-col gap-1 text-xs text-up">
                  <span>{t("onb.needsPrice", { names: needs.map(nameOfCommodity).join(", ") })}</span>
                  <button
                    type="button"
                    onClick={() => setSheetFor(needs)}
                    className="min-h-11 self-start rounded-lg border border-line px-2 text-ink underline"
                  >
                    {t("home.enterPrice")}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {sheetFor ? (
        <MissingPriceSheet
          commodityIds={sheetFor}
          commodities={commodityList}
          onClose={() => setSheetFor(null)}
          onSave={(overrides) => {
            update({ overrides: { ...draft.overrides, ...overrides } });
            setSheetFor(null);
          }}
        />
      ) : null}
    </div>
  );
}

function MoneyStep({ draft, update, onSkip }: StepProps & { onSkip: () => void }) {
  const t = useT();
  return (
    <div className="space-y-5">
      <p className="text-sm text-ink-soft">{t("onb.money.note")}</p>
      <fieldset className="space-y-2">
        <legend className="font-semibold">{t("onb.income")}</legend>
        <Toggle id="income-range" label={t("onb.useRange")} checked={draft.incomeRange} onChange={(incomeRange) => update({ incomeRange })} />
        <AmountField
          id="income-low"
          label={draft.incomeRange ? t("onb.low") : t("onb.amount")}
          value={draft.incomeLow}
          onChange={(incomeLow) => update({ incomeLow })}
        />
        {draft.incomeRange ? (
          <AmountField id="income-high" label={t("onb.high")} value={draft.incomeHigh} onChange={(incomeHigh) => update({ incomeHigh })} />
        ) : null}
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="font-semibold">{t("onb.installments")}</legend>
        <Toggle
          id="installments-range"
          label={t("onb.useRange")}
          checked={draft.installmentsRange}
          onChange={(installmentsRange) => update({ installmentsRange })}
        />
        <AmountField
          id="installments-low"
          label={draft.installmentsRange ? t("onb.low") : t("onb.amount")}
          value={draft.installmentsLow}
          onChange={(installmentsLow) => update({ installmentsLow })}
        />
        {draft.installmentsRange ? (
          <AmountField
            id="installments-high"
            label={t("onb.high")}
            value={draft.installmentsHigh}
            onChange={(installmentsHigh) => update({ installmentsHigh })}
          />
        ) : null}
      </fieldset>
      <div className="flex flex-col gap-1">
        <label htmlFor="work-hours" className="font-semibold">
          {t("onb.workHours")}
        </label>
        <input
          id="work-hours"
          inputMode="numeric"
          value={draft.workHours}
          onChange={(e) => update({ workHours: e.target.value })}
          aria-describedby="work-hours-note"
          className="min-h-12 rounded-xl border border-line bg-card px-3 text-base"
        />
        <p id="work-hours-note" className="text-sm text-ink-soft">
          {t("onb.workHoursNote")}
        </p>
      </div>
      <button type="button" onClick={onSkip} className="min-h-11 font-medium text-brand underline">
        {t("onb.skip")}
      </button>
    </div>
  );
}
