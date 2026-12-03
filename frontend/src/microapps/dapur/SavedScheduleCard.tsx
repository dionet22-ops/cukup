/**
 * "Jadwal tersimpan" summary on Rencana (superapp-v1 task 4.2 part B, carried over from task 2.9;
 * Requirements 3.1, 19.3).
 *
 * Additive and read-only: it shows the Engine estimate of the Saved_Schedule (`/schedule/cost`), the
 * number of cooking events and the portions, and a link to `/app/dapur`. It never edits the schedule.
 * The request is the same one Beranda and Dapur send, so in the demo it is answered from the bundle
 * and an unbundled request shows the offline message. The frontend only formats integers.
 */

import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { Card, EmptyState, ErrorState, Skeleton } from "../../components/layout";
import { EngineLabel, MoneyText } from "../../components/money";
import { useT } from "../../i18n";
import { postScheduleCost } from "../../lib/api";
import { useActiveSchedule } from "../../state/activeSlot";
import type { Profile } from "../../state/profile";

const LINK =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-brand-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2";

export function SavedScheduleCard({ profile }: { profile: Profile }) {
  const t = useT();
  const { saved } = useActiveSchedule();
  const cost = useQuery({
    queryKey: [
      "scheduleCost",
      profile.province,
      profile.periodNow,
      profile.adults,
      profile.children,
      profile.childFactorPermille,
      profile.overrides,
      saved,
    ],
    queryFn: () => postScheduleCost(profile, saved),
    enabled: saved.length > 0,
  });

  let portions = 0;
  for (const s of saved) portions += s.portions;
  const data = cost.isError ? undefined : cost.data?.data;

  return (
    <div data-testid="saved-schedule-card">
      <Card
        title={t("rencana.saved.title")}
        headingLevel={2}
        action={saved.length > 0 ? <EngineLabel /> : undefined}
        className="space-y-3"
      >
        {saved.length === 0 ? (
          <div className="space-y-3" data-testid="saved-schedule-empty">
            <EmptyState>{t("rencana.saved.empty")}</EmptyState>
            <Link to="/app/dapur?tab=jadwal" className={LINK}>
              {t("rencana.saved.open")}
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {cost.isPending ? <Skeleton lines={1} /> : null}
            {cost.isError ? <ErrorState error={cost.error} onRetry={() => void cost.refetch()} /> : null}
            {data ? (
              <p className="text-2xl font-bold" data-testid="saved-schedule-total">
                {data.complete ? (
                  <MoneyText value={data.total} />
                ) : (
                  <span className="text-base" data-testid="saved-schedule-incomplete">
                    {t("rencana.saved.incomplete")}
                  </span>
                )}
              </p>
            ) : null}
            <p className="text-sm text-ink-soft" data-testid="saved-schedule-note">
              {t("rencana.saved.note", { events: String(saved.length), portions: String(portions) })}
            </p>
            <Link to="/app/dapur?tab=jadwal" className={LINK}>
              {t("rencana.saved.open")}
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
