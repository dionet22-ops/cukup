/**
 * "Harga di pasarku" sheet (bento-ui Requirement 13, polish-v2 Requirements 8.6, 8.7, 8.8, 8.11).
 * Shows the official price with its Badge and lets the user store, or remove, their own price for
 * one commodity. Integers only; the frontend never computes money. Saving updates
 * `profile.overrides`, which is part of every query key and of every `user_overrides` request body,
 * so the Engine recomputes. If the recompute fails the previous overrides are restored.
 */

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";

import { periodLabel, type MessageKey, useT } from "../i18n";
import { rupiahFromApi, type Rupiah } from "../lib/money";
import { OVERRIDE_UNITS, validateOverride } from "../lib/priceOverride";
import type { Badge as BadgeSource, BaseUnit } from "../lib/schemas";
import { updateActiveOverrides, useActiveProfile } from "../state/activeSlot";
import { useLanguage } from "../state/language";
import { resetOverride, setOverride } from "../state/profile";
import { MoneyText } from "./money";
import { Badge } from "./SourceBadge";

type Action = "save" | "reset";

export function HargaSheet({
  commodityId,
  name,
  officialPrice,
  officialSource = "official",
  officialPeriod,
  unit: unitProp,
  recompute,
  onClose,
}: {
  commodityId: string;
  name: string;
  /** Official price in rupiah per reference unit, as received from the engine. */
  officialPrice: Rupiah | null;
  officialSource?: Exclude<BadgeSource, "yours">;
  /** Period ("YYYY-MM") of the original price. Defaults to the profile's current period. */
  officialPeriod?: string;
  /** Reference unit of the commodity; preselected in the unit field. */
  unit?: BaseUnit;
  /** Re-runs the Engine queries after an override change. Rejects when the Engine fails. */
  recompute?: () => Promise<unknown>;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const queryClient = useQueryClient();
  const profile = useActiveProfile();
  const titleId = useId();
  const errorId = useId();
  const unitErrorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const override = profile?.overrides[commodityId] ?? null;
  const [text, setText] = useState(override === null ? "" : String(override));
  const [unit, setUnit] = useState<string>(unitProp ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Action | null>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const check = validateOverride(unit, text);
  const unitError = !check.ok && check.errors.unit ? check.errors.unit : null;
  const priceError = !check.ok && check.errors.price && text !== "" ? "priceInvalid" : null;
  const shown: Rupiah | null = override !== null ? rupiahFromApi(override) : officialPrice;
  const source: BadgeSource = override !== null ? "yours" : officialSource;
  const period = officialPeriod ?? profile?.periodNow ?? "";

  /**
   * The new overrides are part of every Engine query key, so the active queries re-run on their own.
   * Wait until they settle and fail if any of them ended in an error.
   */
  const defaultRecompute = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    const cache = queryClient.getQueryCache();
    await new Promise<void>((resolve) => {
      if (queryClient.isFetching() === 0) return resolve();
      const unsubscribe = cache.subscribe(() => {
        if (queryClient.isFetching() === 0) {
          unsubscribe();
          resolve();
        }
      });
    });
    if (cache.findAll({ type: "active" }).some((q) => q.state.status === "error")) {
      throw new Error("recompute failed");
    }
  };

  const apply = async (action: Action) => {
    if (!profile) return;
    if (action === "save" && !check.ok) return;
    const previous = { ...profile.overrides };
    setFailed(null);
    setBusy(true);
    if (action === "save" && check.ok) {
      updateActiveOverrides((current) => setOverride(current, commodityId, check.price));
    } else {
      updateActiveOverrides((current) => resetOverride(current, commodityId));
    }
    try {
      await (recompute ?? defaultRecompute)();
      if (action === "save") onClose();
      else setText("");
    } catch {
      updateActiveOverrides(() => previous);
      setFailed(action);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-5 shadow-lg"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {t("harga.title")}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{t("harga.official", { name })}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {shown !== null ? (
            <span className="text-xl font-semibold">
              <MoneyText value={shown} /> <span className="text-sm text-ink-soft">{t("harga.perKg")}</span>
            </span>
          ) : null}
          <Badge source={source} />
        </div>

        {override !== null ? (
          <section aria-label={t("harga.savedTitle")} className="mt-3 rounded-xl bg-tile p-3 text-sm">
            <h3 className="font-medium">{t("harga.savedTitle")}</h3>
            <p>{t("harga.savedIngredient", { name })}</p>
            <p>{t("harga.savedUnit", { unit: unitProp ?? (unit || "-") })}</p>
            <p>{t("harga.originalSource", { source: t(`badge.${officialSource}` as MessageKey) })}</p>
            <p>{t("harga.originalPeriod", { period: period ? periodLabel(lang, period) : "-" })}</p>
          </section>
        ) : null}

        <div className="mt-4 flex flex-col gap-1">
          <label htmlFor={`${titleId}-unit`} className="text-sm font-medium">
            {t("harga.unit")}
          </label>
          <select
            id={`${titleId}-unit`}
            aria-invalid={unitError !== null}
            aria-describedby={unitErrorId}
            className="min-h-11 rounded-xl border border-line px-3 text-base"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          >
            <option value="">{t("harga.unitChoose")}</option>
            {OVERRIDE_UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <p id={unitErrorId} aria-live="polite" className="min-h-5 text-sm text-up">
            {unitError ? t(`harga.${unitError}` as MessageKey) : ""}
          </p>

          <label htmlFor={`${titleId}-input`} className="text-sm font-medium">
            {t("harga.input")}
          </label>
          <input
            id={`${titleId}-input`}
            ref={input}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={priceError !== null}
            aria-describedby={errorId}
            className="min-h-11 rounded-xl border border-line px-3 text-base"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="text-xs text-ink-soft">{t("harga.help")}</p>
          <p id={errorId} aria-live="polite" className="min-h-5 text-sm text-up">
            {priceError ? t("harga.priceInvalid") : ""}
          </p>
        </div>

        {busy ? (
          <p role="status" className="text-sm text-ink-soft">
            {t("harga.updating")}
          </p>
        ) : null}
        {failed ? (
          <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm text-up">
            <span>{t("harga.updateFailed")}</span>
            <button
              type="button"
              onClick={() => void apply(failed)}
              className="min-h-11 rounded-xl border border-line px-4 font-medium text-ink"
            >
              {t("harga.retry")}
            </button>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line px-4 font-medium">
            {t("harga.close")}
          </button>
          {override !== null ? (
            <button
              type="button"
              onClick={() => void apply("reset")}
              disabled={busy}
              className="min-h-11 rounded-xl border border-line px-4 font-medium"
            >
              {t("harga.reset")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void apply("save")}
            disabled={!check.ok || busy}
            className="min-h-11 flex-1 rounded-xl bg-brand px-4 font-medium text-brand-ink disabled:opacity-50"
          >
            {t("harga.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
