/** Soon_Sheet (superapp-v1 Requirement 2.5): a short honest note for a module that is not built yet. */

import { useEffect, useId, useRef } from "react";

import { type MessageKey, useT } from "../i18n";

export function SoonSheet({
  labelKey,
  soonKey,
  onClose,
}: {
  labelKey: MessageKey;
  soonKey: MessageKey;
  onClose: () => void;
}) {
  const t = useT();
  const titleId = useId();
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-t-3xl bg-card p-5 shadow-lg"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {t(labelKey)}
        </h2>
        <span className="mt-1 inline-block rounded-full bg-tile px-2 py-0.5 text-xs font-medium">
          {t("modules.soonBadge")}
        </span>
        <p className="mt-3 text-sm text-ink-soft">{t(soonKey)}</p>
        <button
          ref={close}
          type="button"
          onClick={onClose}
          className="mt-4 min-h-11 w-full rounded-xl bg-brand px-4 font-medium text-brand-ink"
        >
          {t("modules.soonClose")}
        </button>
      </div>
    </div>
  );
}
