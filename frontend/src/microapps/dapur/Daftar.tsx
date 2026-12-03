/**
 * Needs_List screen (`/app/daftar`, superapp-v1 task 4.1, Requirements 13.1-13.5, 13.7, 17.1).
 *
 * Shows the lines of `/schedule/needs` for the Saved_Schedule only (a draft is never an input),
 * per calendar week and grouped by commodity category, with the Engine total. The list is read
 * through `needsQueryOptions`, the key the post-save aggregation writes, so a confirmed stock
 * subtraction is not overwritten. After a reload the request is repeated with `owned` only when
 * the user confirmed the subtraction for this very Saved_Schedule.
 *
 * Ticks are manual markers kept on the device. They are not purchases and never touch Actual_Spend.
 * The frontend only formats the integers it receives.
 */

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { Card, EmptyState, ErrorState, SavedNote, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { Badge } from "../../components/SourceBadge";
import { type MessageKey, nameOf, useT } from "../../i18n";
import { getCommodities } from "../../lib/api";
import { groupDigits } from "../../lib/format";
import { formatDayTitle } from "../../lib/minggu";
import type { NeedsLine } from "../../lib/schemas";
import {
  activeNeedsChecksStore,
  useActiveNeedsChecks,
  useActiveNeedsConfirm,
  useActiveProfile,
  useActiveSchedule,
  useActiveSlot,
} from "../../state/activeSlot";
import { useLanguage } from "../../state/language";
import { checkKey, confirmFor, setChecked } from "../../state/needsChecks";
import type { Profile } from "../../state/profile";
import { needsQueryOptions } from "./needsQuery";

/** Display order of the catalogue categories; anything else falls under "other". */
const CATEGORY_ORDER = ["vegetable", "protein_animal", "protein_plant", "grain", "spice", "condiment", "oil"] as const;
type Category = (typeof CATEGORY_ORDER)[number] | "other";

interface CommodityInfo {
  id: string;
  name_id: string;
  name_en: string;
  base_unit?: string;
  category?: string | undefined;
}

const categoryOf = (c: CommodityInfo | undefined): Category =>
  (CATEGORY_ORDER as readonly string[]).includes(c?.category ?? "") ? (c?.category as Category) : "other";

/** Lines grouped by category in display order; empty groups are left out. */
function groupByCategory(lines: readonly NeedsLine[], info: (id: string) => CommodityInfo | undefined) {
  const groups = new Map<Category, NeedsLine[]>();
  for (const line of lines) {
    const cat = categoryOf(info(line.commodity_id));
    groups.set(cat, [...(groups.get(cat) ?? []), line]);
  }
  return ([...CATEGORY_ORDER, "other"] as const)
    .filter((c) => groups.has(c))
    .map((c) => ({ category: c, lines: groups.get(c) ?? [] }));
}

export function Daftar() {
  const profile = useActiveProfile();
  if (!profile) return null;
  return <DaftarFor profile={profile} />;
}

function DaftarFor({ profile }: { profile: Profile }) {
  const t = useT();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h1 className="text-2xl font-bold">{t("daftar.title")}</h1>
        <Link
          to="/app/dapur?tab=jadwal"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline"
          data-testid="daftar-edit-schedule"
        >
          {t("daftar.editSchedule")}
        </Link>
      </div>
      <NeedsListBody profile={profile} />
    </div>
  );
}

/**
 * The Needs_List content without a page heading. `/app/daftar` and the shopping view of
 * `/app/minggu` (task 4.2, Requirement 13.6) both render it, so they read the same query
 * (`needsQueryOptions`) and show the same numbers.
 */
export function NeedsListBody({ profile }: { profile: Profile }) {
  const t = useT();
  const lang = useLanguage();
  const slot = useActiveSlot();
  const { saved, savedAt } = useActiveSchedule();
  const confirm = confirmFor(useActiveNeedsConfirm(), savedAt);
  const checks = useActiveNeedsChecks();

  const needs = useQuery(needsQueryOptions(slot, savedAt, profile, saved, confirm?.owned));
  const commodities = useQuery({ queryKey: ["commodities"], queryFn: getCommodities });
  const list = commodities.data?.data.commodities ?? [];
  const info = (id: string) => list.find((c) => c.id === id);
  const name = (id: string) => nameOf(lang, info(id) ?? { id });

  const data = needs.data?.data;

  return (
    <div className="space-y-4">
      {saved.length === 0 ? (
        <div className="space-y-3" data-testid="daftar-empty">
          <EmptyState>{t("daftar.empty")}</EmptyState>
          <Link
            to="/app/dapur?tab=jadwal"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {t("daftar.emptyAction")}
          </Link>
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-soft" data-testid="daftar-manual">
            {t("daftar.manual")}
          </p>
          <p className="text-sm text-ink-soft">{t("daftar.checkNote")}</p>

          {needs.isPending ? (
            <div data-testid="daftar-loading">
              <p className="mb-1 text-sm">{t("daftar.loading")}</p>
              <Skeleton lines={4} />
            </div>
          ) : null}
          {needs.isError && !data ? <ErrorState error={needs.error} onRetry={() => void needs.refetch()} /> : null}
          {needs.isError && data ? (
            <div className="space-y-2">
              <SavedNote />
              <ErrorState error={needs.error} onRetry={() => void needs.refetch()} />
            </div>
          ) : null}

          {data ? (
            <>
              <Card title={t("daftar.total")} action={<EngineLabel />}>
                <p className="flex flex-wrap items-center justify-between gap-2 font-semibold" data-testid="daftar-total">
                  <MoneyText value={data.shopping_list.total} className="text-xl" />
                  {data.shopping_list.complete ? null : (
                    <span className="rounded-full bg-note px-2 py-0.5 text-sm" data-testid="daftar-incomplete">
                      {t("daftar.incomplete")}
                    </span>
                  )}
                </p>
                <p className="mt-2 text-sm text-ink-soft" data-testid="daftar-rounding-note">
                  {t("daftar.roundingNote")}
                </p>
                {data.subtracted.length > 0 ? (
                  <p className="mt-2 text-sm text-ink-soft" data-testid="daftar-subtracted">
                    {t("daftar.subtracted")} {data.subtracted.map((l) => name(l.commodity_id)).join(", ")}
                  </p>
                ) : null}
              </Card>

              {data.weeks.map((week) => (
                <Card
                  key={week.week_start}
                  title={t("daftar.weekOf", { date: formatDayTitle(week.week_start, lang) })}
                  headingLevel={3}
                >
                  <div data-testid={`daftar-week-${week.week_start}`} className="space-y-4">
                    {week.lines.length === 0 ? <p className="text-sm text-ink-soft">{t("daftar.noLines")}</p> : null}
                    {groupByCategory(week.lines, info).map((group) => (
                      <section key={group.category} data-testid={`daftar-cat-${group.category}`}>
                        <h4 className="mb-1 text-sm font-semibold text-ink-soft">
                          {t(`daftar.cat.${group.category}` as MessageKey)}
                        </h4>
                        <ul className="divide-y divide-line">
                          {group.lines.map((line) => (
                            <NeedsRow
                              key={line.commodity_id}
                              line={line}
                              name={name(line.commodity_id)}
                              checked={checks[checkKey(week.week_start, line.commodity_id)] === true}
                              onToggle={(on) =>
                                activeNeedsChecksStore().update((c) => setChecked(c, week.week_start, line.commodity_id, on))
                              }
                            />
                          ))}
                        </ul>
                      </section>
                    ))}
                    <p className="flex items-center justify-between border-t border-line pt-3 font-semibold">
                      <span>{t("daftar.weekTotal")}</span>
                      <MoneyText value={week.total} />
                    </p>
                    {week.complete ? null : <p className="text-sm">{t("daftar.incomplete")}</p>}
                  </div>
                </Card>
              ))}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

function NeedsRow({
  line,
  name,
  checked,
  onToggle,
}: {
  line: NeedsLine;
  name: string;
  checked: boolean;
  onToggle: (on: boolean) => void;
}) {
  const t = useT();
  return (
    <li className="flex items-center gap-3 py-2" data-testid={`daftar-line-${line.commodity_id}`}>
      <label className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          className="h-5 w-5"
          checked={checked}
          aria-label={t("daftar.checkAria", { name })}
          onChange={(e) => onToggle(e.target.checked)}
        />
      </label>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`font-medium ${checked ? "text-ink-soft line-through" : ""}`}>{name}</span>
        <span className="tabular text-sm text-ink-soft">
          {groupDigits(line.qty_family_base)} {line.unit}
        </span>
        <Badge source={line.badge} stale={line.is_stale} />
      </span>
      {line.cost === null ? (
        <span className="text-sm text-ink-soft" data-testid="daftar-noprice">
          {t("daftar.noPrice")}
        </span>
      ) : (
        <MoneyText value={line.cost} />
      )}
    </li>
  );
}
