import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi } from "../../lib/api";
import { profileStore } from "../../state/profile";
import { demoProfile, liveFetch } from "../../test/bundle";
import { renderApp } from "../../test/render";
import { draftFromDemo, emptyDraft, toProfile, validateStep } from "./draft";

const next = () => userEvent.click(screen.getByRole("button", { name: "Lanjut" }));

describe("onboarding flow", () => {
  it("demo household prefill finishes with the demo profile and opens Bulan ini", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/app/mulai");
    await userEvent.click(await screen.findByRole("button", { name: "Pakai keluarga demo" }));
    expect(screen.getByText("Langkah 5 dari 5")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(profileStore.get()).toEqual(demoProfile());
    expect(await screen.findByTestId("dish-telur_balado")).toBeInTheDocument();
  });

  it("requires steps 1 to 4 and allows skipping step 5", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/app/mulai");
    await screen.findByRole("button", { name: "Pakai keluarga demo" });

    await next();
    expect(screen.getByRole("alert")).toHaveTextContent("Pilih satu provinsi.");
    await userEvent.click(screen.getByLabelText("Rata-rata nasional"));
    await next();

    expect(screen.getByRole("heading", { name: "Siapa saja yang makan di rumah?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tambah Anak" }));
    await next();

    await userEvent.type(screen.getByLabelText("Anggaran makan per bulan (Rp)"), "3000000");
    await userEvent.type(screen.getByLabelText("Amplop lauk & sayur per bulan (Rp)"), "3500000");
    await next();
    expect(screen.getByRole("alert")).toHaveTextContent("tidak boleh lebih besar");
    const envelope = screen.getByLabelText("Amplop lauk & sayur per bulan (Rp)");
    await userEvent.clear(envelope);
    await userEvent.type(envelope, "1.300.000");
    expect(screen.getByText("Kamu isi: Rp 1.300.000")).toBeInTheDocument();
    await next();

    await screen.findByRole("button", { name: "Telur Balado" });
    await next();
    expect(screen.getByRole("alert")).toHaveTextContent("Pilih minimal satu masakan.");
    await userEvent.click(screen.getByRole("button", { name: "Telur Balado" }));
    await next();

    await userEvent.click(screen.getByRole("button", { name: "Lewati langkah ini" }));
    const profile = profileStore.get();
    expect(profile).toMatchObject({
      province: "nasional",
      adults: 2,
      children: 1,
      foodBudget: 3000000,
      laukSayurEnvelope: 1300000,
      favoriteRecipeIds: ["telur_balado"],
      income: null,
      installments: null,
      workHoursPerMonth: 173,
      periodPrev: "2026-10",
      periodNow: "2026-11",
    });
  });

  it("marks dishes that need a price and stores the user's price", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    renderApp("/app/mulai");
    await userEvent.click(await screen.findByRole("button", { name: "Pakai keluarga demo" }));
    await userEvent.click(screen.getByRole("button", { name: "Kembali" }));
    expect((await screen.findAllByText("perlu harga: Kecap Manis")).length).toBeGreaterThan(0);
    await userEvent.click(screen.getAllByRole("button", { name: "Isi harga" })[0]!);
    await userEvent.type(screen.getByLabelText("Harga Kecap Manis per liter (Rp)"), "28000");
    await userEvent.click(screen.getByRole("button", { name: "Simpan harga" }));
    expect(screen.queryByText("perlu harga: Kecap Manis")).toBeNull();
  });

  it("asks for no bank details or passwords", async () => {
    configureApi({ fetch: liveFetch(), offlineOnly: false });
    const { container } = renderApp("/app/mulai");
    await userEvent.click(await screen.findByRole("button", { name: "Pakai keluarga demo" }));
    expect(container.querySelectorAll('input[type="password"]')).toHaveLength(0);
    const labels = [...container.querySelectorAll("label")].map((l) => l.textContent ?? "");
    expect(labels.filter((l) => /rekening|password|kata sandi|pin/i.test(l))).toEqual([]);
  });
});

describe("draft validation", () => {
  it("money step: pair, range order and working hours", () => {
    const d = { ...emptyDraft(), province: "nasional" };
    expect(validateStep(4, d)).toBeNull();
    expect(validateStep(4, { ...d, incomeLow: "20000000" })).toBe("onb.money.pairError");
    expect(
      validateStep(4, { ...d, incomeRange: true, incomeLow: "22000000", incomeHigh: "18000000", installmentsLow: "1" }),
    ).toBe("onb.money.rangeError");
    expect(validateStep(4, { ...d, workHours: "0" })).toBe("onb.workHours.error");
  });

  it("round-trips the demo household", () => {
    const profile = demoProfile();
    const draft = draftFromDemo({
      id: "demo_sari",
      name: "Sari (Demo)",
      province: profile.province,
      adults: profile.adults,
      children: profile.children,
      child_factor_permille: profile.childFactorPermille,
      food_budget: profile.foodBudget,
      lauk_sayur_envelope: profile.laukSayurEnvelope,
      income: profile.income!,
      fixed_installments: profile.installments!,
      work_hours_per_month: profile.workHoursPerMonth,
      plan: {
        days: profile.plan.days,
        slots_per_day: profile.plan.slotsPerDay,
        max_per_week: profile.plan.maxPerWeek,
        staples: profile.plan.staples.map((s) => ({ commodity_id: s.commodityId, qty_base_per_portion_per_day: s.qtyBasePerPortionPerDay })),
      },
      favorite_recipe_ids: profile.favoriteRecipeIds,
      demo_snapshot_prev: "nasional:2026-10:0e2e236f",
      demo_snapshot_now: "nasional:2026-11:d85ed97f",
    });
    expect(toProfile(draft, { prev: "2026-10", now: "2026-11" }, false)).toEqual(profile);
  });
});
