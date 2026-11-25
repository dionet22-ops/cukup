import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { bpsFromApi, rupiahFromApi } from "../lib/money";
import { languageStore } from "../state/language";
import { MissingPriceSheet } from "./MissingPriceSheet";
import { EngineLabel, MoneyText, PercentText } from "./money";
import { SourceBadge } from "./SourceBadge";

describe("money display", () => {
  it("formats rupiah and percent per language", () => {
    const { rerender } = render(
      <p>
        <MoneyText value={rupiahFromApi(1391358)} /> <PercentText value={bpsFromApi(608)} />
      </p>,
    );
    expect(screen.getByText("Rp 1.391.358")).toBeInTheDocument();
    expect(screen.getByText("6,08%")).toBeInTheDocument();
    languageStore.set("en");
    rerender(
      <p>
        <MoneyText value={rupiahFromApi(1391358)} /> <PercentText value={bpsFromApi(608)} />
      </p>,
    );
    expect(screen.getByText("6.08%")).toBeInTheDocument();
  });

  it("labels engine numbers", () => {
    render(<EngineLabel />);
    expect(screen.getByText("dihitung mesin")).toHaveAttribute("title", expect.stringContaining("mesin Cukup"));
  });
});

describe("SourceBadge", () => {
  it.each([
    ["official", "resmi"],
    ["reference_estimate", "perkiraan"],
    ["yours", "harga Anda"],
  ] as const)("%s", (badge, text) => {
    render(<SourceBadge badge={badge} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByText("data lama")).toBeNull();
  });

  it("shows a staleness badge", () => {
    render(<SourceBadge badge="reference_estimate" stale />);
    expect(screen.getByText("data lama")).toBeInTheDocument();
  });
});

describe("MissingPriceSheet", () => {
  const commodities = [{ id: "kecap_manis", name_id: "Kecap Manis", name_en: "Sweet Soy Sauce", base_unit: "ml" as const }];

  it("asks per reference unit and saves integers", async () => {
    const onSave = vi.fn();
    render(<MissingPriceSheet commodityIds={["kecap_manis"]} commodities={commodities} onSave={onSave} onClose={() => {}} />);
    const input = screen.getByLabelText("Harga Kecap Manis per liter (Rp)");
    expect(input).toHaveFocus();
    await userEvent.type(input, "28.000");
    await userEvent.click(screen.getByRole("button", { name: "Simpan harga" }));
    expect(onSave).toHaveBeenCalledWith({ kecap_manis: 28000 });
  });

  it("rejects empty or zero prices", async () => {
    const onSave = vi.fn();
    render(<MissingPriceSheet commodityIds={["kecap_manis"]} commodities={commodities} onSave={onSave} onClose={() => {}} />);
    await userEvent.type(screen.getByRole("textbox"), "0");
    await userEvent.click(screen.getByRole("button", { name: "Simpan harga" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Isi angka lebih dari 0.");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    render(<MissingPriceSheet commodityIds={["kecap_manis"]} commodities={commodities} onSave={() => {}} onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
