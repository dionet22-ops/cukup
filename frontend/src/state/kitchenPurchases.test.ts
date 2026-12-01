import { describe, expect, it } from "vitest";

import { activeKitchenBudgetStore, activePurchasesStore } from "./activeSlot";
import { DEMO_KEYS, enterDemo, exitDemo } from "./demoSlot";
import { demoKitchenBudgetStore, kitchenBudgetStore, parseBudget } from "./kitchenBudget";
import { addPurchase, demoPurchasesStore, purchasesStore, removePurchase } from "./purchases";
import { demoProfile } from "../test/bundle";

describe("kitchen budget", () => {
  it("accepts a real date and a non-negative integer", () => {
    expect(parseBudget("2026-11-01", 3_000_000)).toEqual({
      ok: true,
      budget: { periodStart: "2026-11-01", amountRp: 3_000_000 },
    });
    expect(parseBudget("2026-11-01", 0).ok).toBe(true);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60])("rejects amount %s", (amount) => {
    expect(parseBudget("2026-11-01", amount)).toEqual({ ok: false, error: "invalid_amount" });
  });

  it("rejects an impossible date", () => {
    expect(parseBudget("2026-02-30", 100)).toEqual({ ok: false, error: "invalid_date" });
  });

  it("persists, reloads and drops invalid stored data", () => {
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 3_000_000 });
    kitchenBudgetStore.reload();
    expect(kitchenBudgetStore.get()?.amountRp).toBe(3_000_000);
    localStorage.setItem("cukup.kitchenBudget.v1", JSON.stringify({ periodStart: "2026-11-01", amountRp: -5 }));
    kitchenBudgetStore.reload();
    expect(kitchenBudgetStore.get()).toBeNull();
  });
});

describe("purchases", () => {
  const p = { id: "a", date: "2026-11-24", amountRp: 45_000 };

  it("adds a valid purchase without changing the input list", () => {
    const list = [] as never[];
    const result = addPurchase(list, p);
    expect(result).toEqual({ ok: true, purchases: [p] });
    expect(list).toEqual([]);
  });

  it("validates date, amount and id", () => {
    expect(addPurchase([], { ...p, date: "2026-13-01" })).toEqual({ ok: false, error: "invalid_date" });
    expect(addPurchase([], { ...p, amountRp: -1 })).toEqual({ ok: false, error: "invalid_amount" });
    expect(addPurchase([], { ...p, amountRp: 10.5 })).toEqual({ ok: false, error: "invalid_amount" });
    expect(addPurchase([], { ...p, id: "" })).toEqual({ ok: false, error: "invalid_id" });
    expect(addPurchase([p], p)).toEqual({ ok: false, error: "duplicate_id" });
  });

  it("removes by id", () => {
    expect(removePurchase([p, { ...p, id: "b" }], "a")).toEqual([{ ...p, id: "b" }]);
  });

  it("persists and drops invalid stored data", () => {
    purchasesStore.set([p]);
    purchasesStore.reload();
    expect(purchasesStore.get()).toEqual([p]);
    localStorage.setItem("cukup.purchases.v1", JSON.stringify([{ ...p, amountRp: 1.5 }]));
    purchasesStore.reload();
    expect(purchasesStore.get()).toEqual([]);
  });
});

describe("demo isolation of budget and purchases", () => {
  it("never writes demo values to personal keys and clears them on exit", () => {
    kitchenBudgetStore.set({ periodStart: "2026-11-01", amountRp: 1_000_000 });
    purchasesStore.set([{ id: "p", date: "2026-11-02", amountRp: 1000 }]);
    const budgetBefore = localStorage.getItem("cukup.kitchenBudget.v1");
    const purchasesBefore = localStorage.getItem("cukup.purchases.v1");

    expect(enterDemo(demoProfile()).ok).toBe(true);
    expect(activeKitchenBudgetStore()).toBe(demoKitchenBudgetStore);
    expect(activePurchasesStore()).toBe(demoPurchasesStore);
    activeKitchenBudgetStore().set({ periodStart: "2026-11-01", amountRp: 3_000_000 });
    activePurchasesStore().set([{ id: "d", date: "2026-11-03", amountRp: 2000 }]);
    expect(localStorage.getItem(DEMO_KEYS.kitchenBudget)).not.toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.purchases)).not.toBeNull();
    expect(localStorage.getItem("cukup.kitchenBudget.v1")).toBe(budgetBefore);
    expect(localStorage.getItem("cukup.purchases.v1")).toBe(purchasesBefore);

    exitDemo();
    expect(localStorage.getItem(DEMO_KEYS.kitchenBudget)).toBeNull();
    expect(localStorage.getItem(DEMO_KEYS.purchases)).toBeNull();
    expect(kitchenBudgetStore.get()?.amountRp).toBe(1_000_000);
  });
});
