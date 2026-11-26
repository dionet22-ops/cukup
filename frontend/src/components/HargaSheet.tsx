/**
 * "Harga di pasarku" sheet (bento-ui Requirement 13): shows the official price with its Badge and
 * lets the user store, or remove, their own price per kilogram for one commodity.
 * Integers only; the frontend never computes money. Saving updates `profile.overrides`, which is
 * part of every query key and of every `user_overrides` request body, so queries re-run.
 */

import { useEffect, useId, useRef, useState } from "react";

import { useT } from "../i18n";
import { parseDigits } from "../lib/input";
import { rupiahFromApi, type Rupiah } from "../lib/money";
import type { Badge as BadgeSource } from "../lib/schemas";
import { profileStore, resetOverride, setOverride, useProfile } from "../state/profile";
import { MoneyText } from "./money";
import { Badge } from "./SourceBadge";

export function HargaSheet({
  commodityId,
  name,
  officialPrice,
  officialSource = "official",
  onClose,
}: {
  commodityId: string;
  name: string;
  /** Official price in rupiah per kg, as received from the engine. */
  officialPrice: Rupiah | null;
  officialSource?: Exclude<BadgeSource, "yours">;
  onClose: () => void;
}) {
  const t = useT();
  const profile = useProfile();
  const titleId = useId();
  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  const override = profile?.overrides[commodityId] ?? null;
  const [text, setText] = useState(override === null ? "" : String(override));

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const parsed = parseDigits(text);
  const valid = parsed !== null && parsed > 0;
  const showError = text !== "" && !valid;
  const shown: Rupiah | null = override !== null ? rupiahFromApi(override) : officialPrice;
  const source: BadgeSource = override !== null ? "yours" : officialSource;

  const save = () => {
    if (!valid || parsed === null) return;
    profileStore.update((p) => (p ? { ...p, overrides: setOverride(p.overrides, commodityId, parsed) } : p));
    onClose();
  };

  const reset = () => {
    profileStore.update((p) => (p ? { ...p, overrides: resetOverride(p.overrides, commodityId) } : p));
    setText("");
  };

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-t-3xl bg-card p-5 shadow-lg"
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

        <div className="mt-4 flex flex-col gap-1">
          <label htmlFor={`${titleId}-input`} className="text-sm font-medium">
            {t("harga.input")}
          </label>
          <input
            id={`${titleId}-input`}
            ref={input}
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={showError}
            aria-describedby={errorId}
            className="min-h-11 rounded-xl border border-line px-3 text-base"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="text-xs text-ink-soft">{t("harga.help")}</p>
          <p id={errorId} aria-live="polite" className="min-h-5 text-sm text-up">
            {showError ? t("harga.invalid") : ""}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-line px-4 font-medium">
            {t("harga.close")}
          </button>
          {override !== null ? (
            <button type="button" onClick={reset} className="min-h-11 rounded-xl border border-line px-4 font-medium">
              {t("harga.reset")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={save}
            disabled={!valid}
            className="min-h-11 flex-1 rounded-xl bg-brand px-4 font-medium text-brand-ink disabled:opacity-50"
          >
            {t("harga.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
