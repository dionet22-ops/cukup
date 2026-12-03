/**
 * Engine facts behind the money-first Beranda (money-first R2). One hook feeds the money hero and
 * the check-up rows, using the same requests (and query keys) as Dompet and the money cards, so the
 * figures match the Uang screen and the demo bundle answers them. Nothing is computed here: every
 * value is an Engine integer, and a failed request leaves the field unavailable (never a number).
 */

import { useQuery } from "@tanstack/react-query";

import { postBreathingRoom, postBudgetImpact, postPlan } from "../lib/api";
import { type ActivePlanView, deriveActivePlan } from "../state/activePlan";
import { useActiveSwaps } from "../state/activeSlot";
import type { Profile } from "../state/profile";

export function useMoneySnapshot(profile: Profile | null) {
  const swaps = useActiveSwaps();
  const plan = useQuery({
    queryKey: [
      "plan",
      profile?.province,
      profile?.periodPrev,
      profile?.periodNow,
      profile?.favoriteRecipeIds,
      profile?.overrides,
      profile?.adults,
      profile?.children,
      profile?.childFactorPermille,
      profile?.foodBudget,
      profile?.laukSayurEnvelope,
      profile?.plan,
    ],
    queryFn: () => postPlan(profile as Profile),
    enabled: profile !== null,
    placeholderData: (previous) => previous,
  });
  const data = plan.isError ? undefined : plan.data?.data;
  const active: ActivePlanView | null = data ? deriveActivePlan(data, [], swaps) : null;
  const planTotal = active?.totalForDisplay;

  const hasIncome = Boolean(profile?.income && profile?.installments);
  const room = useQuery({
    queryKey: [
      "breathing-room",
      profile?.income,
      profile?.installments,
      profile?.foodBudget,
      profile?.laukSayurEnvelope,
      planTotal,
    ],
    queryFn: () => postBreathingRoom(profile as Profile, planTotal as NonNullable<typeof planTotal>),
    enabled: profile !== null && hasIncome && planTotal !== undefined,
  });
  const impact = useQuery({
    queryKey: ["budget-impact", profile?.laukSayurEnvelope, planTotal],
    queryFn: () => postBudgetImpact(profile as Profile, planTotal as NonNullable<typeof planTotal>),
    enabled: profile !== null && planTotal !== undefined,
  });

  return { plan, data, active, room, impact, hasIncome };
}
