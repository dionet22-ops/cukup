/**
 * Shared Needs_List query (superapp-v1 task 3.2; read by Daftar in task 4.1).
 *
 * The key is `["needs", slot, savedAt, household inputs, saved slots]`. It has no draft part, so a
 * draft edit can never change it. After "Simpan jadwal" the aggregation step writes the Engine
 * response into this key with `setQueryData`. `staleTime: Infinity` keeps what was written (for
 * example a list after a confirmed stock subtraction) until the Saved_Schedule changes the key.
 */

import { postScheduleNeeds } from "../../lib/api";
import type { Profile } from "../../state/profile";
import type { ScheduleSlot } from "../../state/schedule";

export type NeedsSlotId = "personal" | "demo";

export const needsQueryKey = (
  slot: NeedsSlotId,
  savedAt: string | null,
  profile: Profile,
  saved: readonly ScheduleSlot[],
) =>
  [
    "needs",
    slot,
    savedAt,
    profile.province,
    profile.periodNow,
    profile.adults,
    profile.children,
    profile.childFactorPermille,
    profile.overrides,
    saved,
  ] as const;

/** Options for `useQuery` of the Needs_List of the Saved_Schedule (no `owned`). */
export const needsQueryOptions = (
  slot: NeedsSlotId,
  savedAt: string | null,
  profile: Profile,
  saved: readonly ScheduleSlot[],
  /**
   * Commodity ids of a stock subtraction the user confirmed for this Saved_Schedule. They are not
   * part of the key: the aggregation step writes the confirmed list under the same key, and after
   * a reload the request is repeated with them.
   */
  owned?: readonly string[],
) => ({
  queryKey: needsQueryKey(slot, savedAt, profile, saved),
  queryFn: () => postScheduleNeeds(profile, saved, owned && owned.length > 0 ? owned : undefined),
  enabled: saved.length > 0,
  staleTime: Infinity,
});
