/**
 * Let the user enter their own market price for unpriced ingredients (Requirements 3.8, 13.4).
 * The typed price is stored on the device and sent to the API as a user override (badge "yours").
 */

import { useEffect, useId, useRef, useState } from "react";

import { nameOf, useT } from "../i18n";
import { parseAmount } from "../lib/input";
import type { CommodityInfo } from "../lib/schemas";
import { useLanguage } from "../state/language";

export function MissingPriceSheet({
  commodityIds,
  commodities,
  onSave,
  onClose,
}: {
  commodityIds: string[];
  commodities: CommodityInfo[];
  onSave: (overrides: Record<string, number>) => void;
  onClose: () => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const titleId = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);
  const byId = new Map(commodities.map((c) => [c.id, c]));

  useEffect(() => {
    firstInput.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = () => {
    const parsed: Record<string, number> = {};
    for (const id of commodityIds) {
      const value = parseAmount(values[id] ?? "");
      if (value === null || value === 0) {
        setError(true);
        return;
      }
      parsed[id] = value;
    }
    onSave(parsed);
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
          {t("missing.title")}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">{t("missing.intro")}</p>
        <div className="mt-4 space-y-3">
          {commodityIds.map((id, index) => {
            const commodity = byId.get(id);
            const name = commodity ? nameOf(lang, commodity) : id;
            const unit = t(`unit.${commodity?.base_unit ?? "g"}`);
            const inputId = `price-${id}`;
            return (
              <div key={id} className="flex flex-col gap-1">
                <label htmlFor={inputId} className="text-sm font-medium">
                  {t("missing.priceFor", { name, unit })}
                </label>
                <input
                  id={inputId}
                  ref={index === 0 ? firstInput : undefined}
                  inputMode="numeric"
                  autoComplete="off"
                  className="min-h-11 rounded-xl border border-line px-3 text-base"
                  value={values[id] ?? ""}
                  onChange={(e) => {
                    setError(false);
                    setValues((v) => ({ ...v, [id]: e.target.value }));
                  }}
                />
              </div>
            );
          })}
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-sm text-up">
            {t("missing.invalid")}
          </p>
        ) : null}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-xl border border-line px-4 font-medium"
          >
            {t("missing.cancel")}
          </button>
          <button
            type="button"
            onClick={save}
            className="min-h-11 flex-1 rounded-xl bg-brand px-4 font-medium text-brand-ink"
          >
            {t("missing.save")}
          </button>
        </div>
      </div>
    </div>
  );
}
