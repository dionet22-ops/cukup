/**
 * Dish picker bottom sheet (superapp-v1 task 2.8, Requirements 9.1, 17.4).
 *
 * Opens at the bottom of the screen so it can be used with one thumb. Focus moves to the search
 * field on open, Tab stays inside the sheet, Escape and the close button close it, and focus
 * returns to the element that opened it. It lists dishes only; it shows no money.
 */

import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { DishImage } from "../../components/DishImage";
import { ErrorState, Skeleton } from "../../components/layout";
import { nameOf, useT } from "../../i18n";
import { getRecipes } from "../../lib/api";
import { useLanguage } from "../../state/language";

export function DishPickerSheet({
  title,
  currentRecipeId,
  onPick,
  onClose,
}: {
  /** Already-translated heading, for example "Pilih menu, Pagi, 23 November 2026". */
  title: string;
  currentRecipeId?: string;
  onPick: (recipeId: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const titleId = useId();
  const search = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const recipes = useQuery({ queryKey: ["recipes"], queryFn: getRecipes });

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    search.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "Tab") trapTab(e);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
    // Focus handling belongs to mount and unmount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Keeps Tab and Shift+Tab inside the sheet. */
  const trapTab = (e: KeyboardEvent) => {
    if (!panel.current) return;
    const items = [
      ...panel.current.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])"),
    ];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const list = useMemo(() => {
    const all = recipes.data?.data.recipes ?? [];
    const needle = query.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((r) => nameOf(lang, r).toLowerCase().includes(needle));
  }, [recipes.data, query, lang]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-card p-4 shadow-lg"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        data-testid="dish-picker"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <input
          ref={search}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t("dapur.picker.search")}
          placeholder={t("dapur.picker.search")}
          className="mt-3 min-h-11 w-full rounded-xl border border-edge bg-card px-3 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        />

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
          {recipes.isPending ? (
            <Skeleton lines={3} />
          ) : recipes.isError ? (
            <ErrorState error={recipes.error} onRetry={() => void recipes.refetch()} />
          ) : list.length === 0 ? (
            <p className="p-2 text-ink-soft">{t("dapur.picker.none")}</p>
          ) : (
            <ul className="space-y-2">
              {list.map((r) => {
                const name = nameOf(lang, r);
                const current = r.id === currentRecipeId;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-label={t("dapur.picker.choose", { dish: name })}
                      aria-current={current ? "true" : undefined}
                      onClick={() => onPick(r.id)}
                      data-testid={`pick-${r.id}`}
                      className={`flex min-h-14 w-full items-center gap-3 rounded-xl border px-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        current ? "border-brand bg-brand-soft" : "border-line bg-card"
                      }`}
                    >
                      <DishImage recipeId={r.id} tags={r.tags} className="h-10 w-10 shrink-0 rounded-lg" />
                      <span className="font-medium">{name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 min-h-11 w-full rounded-xl border border-edge px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {t("dapur.picker.close")}
        </button>
      </div>
    </div>
  );
}
