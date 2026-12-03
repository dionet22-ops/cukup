/**
 * Mode masak `/app/hidangan/:recipeId/masak` (spec buku-resep R5, design `ModeMasak.dc.html`).
 *
 * One step per screen, "Langkah n dari N", N progress segments and big text. The step number lives in
 * `?step=` (1-based) so browser back/forward work. Arrow keys move between steps; the step heading
 * takes focus on each change so screen readers read the new step. No timer, no money, no photos.
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { ErrorState, Skeleton } from "../../components/layout";
import { nameOf, useT } from "../../i18n";
import { getRecipes } from "../../lib/api";
import { useLanguage } from "../../state/language";
import { stepsFor } from "./recipeBook";

const BTN_BASE =
  "flex min-h-14 items-center justify-center gap-2 rounded-[18px] text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

/** `?step=` as 1..total, else 1. */
function stepFromParam(raw: string | null, total: number): number {
  const n = raw !== null && /^\d{1,2}$/.test(raw) ? Number(raw) : 1;
  return n >= 1 && n <= total ? n : 1;
}

export function ModeMasak() {
  const t = useT();
  const lang = useLanguage();
  const navigate = useNavigate();
  const { recipeId = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });
  const recipe = recipes.data?.data.recipes.find((r) => r.id === recipeId);
  const steps = stepsFor(lang, recipe);
  const total = steps.length;
  const n = stepFromParam(params.get("step"), total);
  const step = steps[n - 1];
  const next = steps[n];
  const detailPath = `/app/hidangan/${encodeURIComponent(recipeId)}?view=cara`;

  const go = (target: number) => {
    if (target < 1 || target > total) return;
    const copy = new URLSearchParams(params);
    copy.set("step", String(target));
    setParams(copy);
  };

  useEffect(() => {
    // Move focus to the new step (not on first paint, where the page itself is announced).
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowRight") go(n + 1);
      else if (e.key === "ArrowLeft") go(n - 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  const stepLabel = t("masak.stepOf", { n: String(n), total: String(total) });

  return (
    <div className="flex min-h-[70vh] flex-col gap-3.5" data-testid="mode-masak">
      <header className="flex items-center gap-2.5">
        <Link
          to={detailPath}
          aria-label={t("masak.close")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span aria-hidden="true" className="text-lg">
            {"\u00D7"}
          </span>
        </Link>
        <div className="flex flex-1 flex-col gap-0.5">
          <span className="text-base font-extrabold">{recipe ? nameOf(lang, recipe) : ""}</span>
          {total > 0 ? (
            <span className="text-sm text-ink-muted" aria-live="polite" data-testid="masak-step-label">
              {stepLabel}
            </span>
          ) : null}
        </div>
      </header>

      {recipes.isPending ? <Skeleton lines={3} /> : null}
      {recipes.isError ? <ErrorState error={recipes.error} onRetry={() => void recipes.refetch()} /> : null}
      {recipes.data && total === 0 ? <p className="text-sm text-ink-soft">{t("detail.steps.none")}</p> : null}

      {step ? (
        <>
          <div
            role="progressbar"
            aria-label={stepLabel}
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={n}
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
          >
            {steps.map((s, i) => (
              <span key={s.title} className={`h-1.5 rounded-full ${i < n ? "bg-brand" : "bg-line"}`} />
            ))}
          </div>

          <section className="flex flex-col gap-3.5 rounded-3xl bg-brand-soft p-4" aria-labelledby="masak-step-title">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-tile-coral text-lg font-extrabold text-white"
              >
                {n}
              </span>
              <h1
                id="masak-step-title"
                ref={heading}
                tabIndex={-1}
                className="text-[26px] font-extrabold leading-tight tracking-tight focus:outline-none"
                data-testid="masak-step-title"
              >
                {step.title}
              </h1>
            </div>
            <p className="text-[19px] leading-normal" data-testid="masak-step-text">
              {step.text}
            </p>
          </section>

          {next ? (
            <button
              type="button"
              onClick={() => go(n + 1)}
              className="grid min-h-14 grid-cols-[minmax(0,1fr)_24px] items-center gap-3 rounded-[20px] bg-card px-4 py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span className="flex flex-col gap-0.5">
                <span className="text-xs text-ink-muted">{t("masak.upNext", { n: String(n + 1) })}</span>
                <span className="text-[15px] font-extrabold">{next.title}</span>
              </span>
              <span aria-hidden="true">{"\u203A"}</span>
            </button>
          ) : null}

          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] mt-auto grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-2.5 bg-paper py-3">
            <button
              type="button"
              onClick={() => go(n - 1)}
              disabled={n <= 1}
              className={`${BTN_BASE} border border-line bg-card font-bold text-ink disabled:text-ink-muted disabled:opacity-60`}
            >
              {t("masak.prev")}
            </button>
            {n < total ? (
              <button type="button" onClick={() => go(n + 1)} className={`${BTN_BASE} bg-brand font-extrabold text-brand-ink`}>
                {t("masak.next")}
                <span aria-hidden="true">{"\u203A"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(detailPath)}
                className={`${BTN_BASE} bg-brand font-extrabold text-brand-ink`}
              >
                {t("masak.done")}
              </button>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
