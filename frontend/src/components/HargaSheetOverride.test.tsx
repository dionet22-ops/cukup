import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { rupiahFromApi } from "../lib/money";
import { profileStore } from "../state/profile";
import { demoProfile } from "../test/bundle";
import { HargaSheet } from "./HargaSheet";

const COMMODITY = "kecap_manis";

function setup(opts: { overrides?: Record<string, number>; unit?: "g" | "ml" | "pcs"; recompute?: () => Promise<unknown> }) {
  profileStore.set({ ...demoProfile(), overrides: opts.overrides ?? {} });
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HargaSheet
        commodityId={COMMODITY}
        name="Kecap manis"
        officialPrice={rupiahFromApi(25000)}
        unit={opts.unit}
        recompute={opts.recompute ?? (() => Promise.resolve())}
        onClose={onClose}
      />
    </QueryClientProvider>,
  );
  return { onClose };
}

const saveButton = () => screen.getByRole("button", { name: "Simpan" });

describe("HargaSheet price override rules", () => {
  it("rejects a missing unit with a field error and keeps the saved price", async () => {
    setup({ overrides: { [COMMODITY]: 28000 } });
    await userEvent.clear(screen.getByRole("textbox"));
    await userEvent.type(screen.getByRole("textbox"), "30000");
    const select = screen.getByRole("combobox");
    expect(select).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Pilih satuan: g, ml, atau pcs.")).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    await userEvent.click(saveButton());
    expect(profileStore.get()?.overrides).toEqual({ [COMMODITY]: 28000 });
  });

  it("shows ingredient, unit, original badge and period for a saved override", () => {
    setup({ overrides: { [COMMODITY]: 28000 }, unit: "ml" });
    expect(screen.getByText("Bahan: Kecap manis")).toBeInTheDocument();
    expect(screen.getByText("Satuan: ml")).toBeInTheDocument();
    expect(screen.getByText("Sumber asli: resmi")).toBeInTheDocument();
    expect(screen.getByText(/^Periode asli: \S+ \d{4}$/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pakai harga resmi" })).toBeInTheDocument();
  });

  it("restores the previous overrides, shows an error and retries when the recompute fails", async () => {
    const recompute = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    const { onClose } = setup({ unit: "ml", recompute });
    await userEvent.type(screen.getByRole("textbox"), "28000");
    await userEvent.click(saveButton());

    expect(await screen.findByText("Pembaruan gagal. Angka sebelumnya tetap dipakai.")).toBeInTheDocument();
    expect(profileStore.get()?.overrides).toEqual({});
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(profileStore.get()?.overrides).toEqual({ [COMMODITY]: 28000 });
    expect(recompute).toHaveBeenCalledTimes(2);
  });

  it("keeps the override when a reset recompute fails", async () => {
    const recompute = vi.fn().mockRejectedValue(new Error("down"));
    setup({ overrides: { [COMMODITY]: 28000 }, unit: "ml", recompute });
    await userEvent.click(screen.getByRole("button", { name: "Pakai harga resmi" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(profileStore.get()?.overrides).toEqual({ [COMMODITY]: 28000 });
  });
});
