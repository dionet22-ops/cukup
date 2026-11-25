/** Form controls used by onboarding. */

import { IconMinus, IconPlus } from "../../components/icons";
import { useT } from "../../i18n";
import { groupDigits } from "../../lib/format";
import { parseAmount } from "../../lib/input";

export function AmountField({
  id,
  label,
  value,
  onChange,
  help,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  help?: string;
}) {
  const t = useT();
  const parsed = parseAmount(value);
  const helpId = `${id}-help`;
  const echoId = `${id}-echo`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={[help ? helpId : "", echoId].filter(Boolean).join(" ")}
        className="min-h-12 rounded-xl border border-line bg-card px-3 text-base"
      />
      {help ? (
        <p id={helpId} className="text-sm text-ink-soft">
          {help}
        </p>
      ) : null}
      <p id={echoId} className="min-h-5 text-sm text-ink-soft" aria-live="polite">
        {parsed !== null && value.trim() !== "" ? t("onb.youTyped", { amount: groupDigits(parsed) }) : ""}
      </p>
    </div>
  );
}

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
}) {
  const t = useT();
  const labelId = `stepper-${label}`;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card p-3">
      <span id={labelId} className="font-medium">
        {label}
      </span>
      <div className="flex items-center gap-3" role="group" aria-labelledby={labelId}>
        <button
          type="button"
          onClick={() => onChange(value - 1)}
          disabled={value <= min}
          aria-label={t("onb.decrease", { who: label })}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line disabled:opacity-40"
        >
          <IconMinus />
        </button>
        <output aria-live="polite" className="tabular w-8 text-center text-xl font-semibold">
          {value}
        </output>
        <button
          type="button"
          onClick={() => onChange(value + 1)}
          disabled={value >= max}
          aria-label={t("onb.increase", { who: label })}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-line disabled:opacity-40"
        >
          <IconPlus />
        </button>
      </div>
    </div>
  );
}

export function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-brand"
      />
      <label htmlFor={id}>{label}</label>
    </div>
  );
}
