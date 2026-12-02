/**
 * Aggregation step after "Simpan jadwal" (superapp-v1 task 3.2, Requirements 12.1-12.7).
 *
 * 1. Request `/schedule/needs` for the Saved_Schedule only (never the draft) and write the answer
 *    into the shared Needs_List query (`needsQueryKey`).
 * 2. When an ingredient of the saved schedule is marked "Sudah punya", show the Stock_Confirmation
 *    dialog with the Engine quantities. Only "Kurangi dari daftar" sends `owned`.
 * 3. "Jangan kurangi" (or Escape) leaves the list and the marks unchanged.
 * 4. When a request fails the previous list stays in the query cache and a retry is offered.
 *
 * The frontend only formats the quantities it receives.
 */

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router";

import { ErrorState, Skeleton } from "../../components/layout";
import { nameOf, useT } from "../../i18n";
import { getCommodities, postScheduleNeeds } from "../../lib/api";
import { groupDigits } from "../../lib/format";
import type { NeedsLine } from "../../lib/schemas";
import {
  activeNeedsConfirmStore,
  activeOwnedStore,
  activeScheduleStore,
  activeSlot,
} from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import type { Profile } from "../../state/profile";
import type { ScheduleSlot } from "../../state/schedule";
import { needsQueryKey, type NeedsSlotId } from "./needsQuery";
import { buildNeedsRequest, linesToSubtract, ownedCommodityIds } from "./stockConfirm";

interface Ctx {
  saved: ScheduleSlot[];
  savedAt: string | null;
  slot: NeedsSlotId;
}

type Phase =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done" }
  | { kind: "demo"; owned: string[] }
  | { kind: "error"; error: unknown; retry: () => void }
  | { kind: "confirm"; ctx: Ctx; owned: string[]; lines: NeedsLine[] };

const BUTTON =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";
const BUTTON_PLAIN =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-edge px-4 font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function useNeedsAggregation(profile: Profile): { run: () => void; panel: ReactNode } {
  const client = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const latest = useRef(0);

  const write = useCallback(
    (ctx: Ctx, result: Awaited<ReturnType<typeof postScheduleNeeds>>) =>
      client.setQueryData(needsQueryKey(ctx.slot, ctx.savedAt, profile, ctx.saved), result),
    [client, profile],
  );

  /** Step 2 of the flow: the request with `owned`, sent only after the user confirmed. */
  const apply = useCallback(
    async (ctx: Ctx, ticket: number) => {
      // Demo_Slot: the offline bundle has no `owned` request. Show a clear note, invent no numbers.
      if (ctx.slot === "demo") {
        setPhase({ kind: "demo", owned: ownedCommodityIds(ctx.saved, activeOwnedStore().get()) });
        return;
      }
      setPhase({ kind: "loading" });
      try {
        const request = buildNeedsRequest(ctx.saved, activeOwnedStore().get(), true);
        const result = await postScheduleNeeds(profile, request.slots, request.owned);
        if (ticket !== latest.current) return;
        write(ctx, result);
        // Keep the confirmation for this Saved_Schedule so a reload repeats the subtraction.
        if (ctx.savedAt !== null && request.owned) {
          activeNeedsConfirmStore().set({ savedAt: ctx.savedAt, confirmed: true, owned: request.owned });
        }
        setPhase({ kind: "done" });
      } catch (error) {
        if (ticket !== latest.current) return;
        setPhase({ kind: "error", error, retry: () => void apply(ctx, ticket) });
      }
    },
    [profile, write],
  );

  /** Step 1: the list of the Saved_Schedule without `owned`. */
  const load = useCallback(
    async (ctx: Ctx, ticket: number) => {
      setPhase({ kind: "loading" });
      try {
        const marks = activeOwnedStore().get();
        const request = buildNeedsRequest(ctx.saved, marks, false);
        const result = await postScheduleNeeds(profile, request.slots, request.owned);
        if (ticket !== latest.current) return;
        write(ctx, result);
        const owned = ownedCommodityIds(ctx.saved, marks);
        if (owned.length > 0) {
          setPhase({ kind: "confirm", ctx, owned, lines: linesToSubtract(result.data.shopping_list.lines, owned) });
        } else {
          setPhase({ kind: "done" });
        }
      } catch (error) {
        if (ticket !== latest.current) return;
        setPhase({ kind: "error", error, retry: () => void load(ctx, ticket) });
      }
    },
    [profile, write],
  );

  const run = useCallback(() => {
    const { saved, savedAt } = activeScheduleStore().get();
    latest.current += 1;
    // A new Saved_Schedule starts without a confirmed subtraction.
    if (activeNeedsConfirmStore().get() !== null) activeNeedsConfirmStore().set(null);
    if (saved.length === 0) {
      setPhase({ kind: "idle" });
      return;
    }
    void load({ saved, savedAt, slot: activeSlot() }, latest.current);
  }, [load]);

  const panel = (
    <NeedsStatus
      phase={phase}
      onConfirm={(ctx) => {
        latest.current += 1;
        void apply(ctx, latest.current);
      }}
      onDecline={() => setPhase({ kind: "idle" })}
    />
  );
  return { run, panel };
}

function NeedsStatus({
  phase,
  onConfirm,
  onDecline,
}: {
  phase: Phase;
  onConfirm: (ctx: Ctx) => void;
  onDecline: () => void;
}) {
  const t = useT();
  if (phase.kind === "idle") return null;
  if (phase.kind === "loading") {
    return (
      <div data-testid="needs-status">
        <p className="mb-1 text-sm">{t("dapur.needs.loading")}</p>
        <Skeleton lines={1} />
      </div>
    );
  }
  if (phase.kind === "demo") return <DemoStockNote owned={phase.owned} />;
  if (phase.kind === "done") {
    return (
      <div className="flex flex-wrap items-center gap-x-3" data-testid="needs-status">
        <p role="status" className="text-sm text-ink-soft">
          {t("dapur.needs.updated")}
        </p>
        <Link
          to="/app/daftar"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline"
          data-testid="needs-view-list"
        >
          {t("dapur.needs.viewList")}
        </Link>
      </div>
    );
  }
  if (phase.kind === "error") {
    return (
      <div className="space-y-2" data-testid="needs-status">
        <p className="text-sm font-semibold">{t("dapur.needs.kept")}</p>
        <ErrorState error={phase.error} onRetry={phase.retry} />
      </div>
    );
  }
  return <StockConfirmDialog phase={phase} onConfirm={() => onConfirm(phase.ctx)} onDecline={onDecline} />;
}

/** Demo mode: the stock subtraction is an example only, so no quantity is shown. */
function DemoStockNote({ owned }: { owned: string[] }) {
  const t = useT();
  const lang = useLanguage();
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const list = commodities.data?.data.commodities ?? [];
  const items = owned.map((id) => nameOf(lang, list.find((c) => c.id === id) ?? { id })).join(", ");
  return (
    <p role="status" className="text-sm text-ink-soft" data-testid="needs-demo-stock">
      {t("dapur.stock.demo", { items })}
    </p>
  );
}

function StockConfirmDialog({
  phase,
  onConfirm,
  onDecline,
}: {
  phase: Extract<Phase, { kind: "confirm" }>;
  onConfirm: () => void;
  onDecline: () => void;
}) {
  const t = useT();
  const lang = useLanguage();
  const titleId = useId();
  const bodyId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const declineRef = useRef(onDecline);
  declineRef.current = onDecline;
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const list = commodities.data?.data.commodities ?? [];
  const name = (id: string) => nameOf(lang, list.find((c) => c.id === id) ?? { id });

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        declineRef.current();
      } else if (e.key === "Tab" && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled])")];
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-ink/40">
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="flex max-h-[85vh] w-full max-w-md flex-col gap-3 overflow-y-auto rounded-t-3xl bg-card p-4 shadow-lg focus:outline-none"
        style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        data-testid="stock-confirm"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {t("dapur.stock.title")}
        </h2>
        <p id={bodyId} className="text-sm text-ink-soft">
          {t("dapur.stock.body")}
        </p>
        <ul className="divide-y divide-line" data-testid="stock-lines">
          {phase.lines.length > 0
            ? phase.lines.map((l) => (
                <li key={l.commodity_id} className="flex items-center justify-between gap-2 py-2">
                  <span className="font-medium">{name(l.commodity_id)}</span>
                  <span className="tabular whitespace-nowrap text-sm">
                    {groupDigits(l.qty_family_base)} {l.unit}
                  </span>
                </li>
              ))
            : phase.owned.map((id) => (
                <li key={id} className="py-2 font-medium">
                  {name(id)}
                </li>
              ))}
        </ul>
        <p className="text-sm text-ink-soft">{t("dapur.stock.keep")}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BUTTON} onClick={onConfirm}>
            {t("dapur.stock.confirm")}
          </button>
          <button type="button" className={BUTTON_PLAIN} onClick={onDecline}>
            {t("dapur.stock.decline")}
          </button>
        </div>
      </div>
    </div>
  );
}
