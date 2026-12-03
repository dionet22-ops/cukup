/** superapp-v1 tasks 7.1 and 7.2: the Barangku list and the Jual & Berbagi flow (Requirement 16). */

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { activeBarangkuStore, activeListingsStore } from "../../state/activeSlot";
import { enterDemo, exitDemo } from "../../state/demoSlot";
import { languageStore } from "../../state/language";
import { profileStore } from "../../state/profile";
import { demoProfile } from "../../test/bundle";
import { renderApp } from "../../test/render";
import { barangkuStore, listingsStore } from "./model";

const NOTICE = "Simulasi di perangkat ini — belum terlihat oleh orang lain";

beforeEach(() => {
  languageStore.set("id");
  profileStore.set(demoProfile());
});

describe("Barangku list", () => {
  it("shows the notice and an empty state, then adds an item by name", async () => {
    renderApp("/app/barangku");
    expect(await screen.findByTestId("simulation-notice")).toHaveTextContent(NOTICE);
    expect(screen.getByText(/Belum ada barang/)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Nama barang"), "  Stroller bayi ");
    await userEvent.click(screen.getByRole("button", { name: "Tambah" }));

    expect(await screen.findByText("Stroller bayi")).toBeInTheDocument();
    expect(screen.getByText("Belum ditawarkan")).toBeInTheDocument();
    expect(barangkuStore.get().map((i) => i.name)).toEqual(["Stroller bayi"]);
    expect((screen.getByLabelText("Nama barang") as HTMLInputElement).value).toBe("");
  });

  it("buku-resep B: each item is a card with a Tawarkan link; an offered item has none", async () => {
    barangkuStore.set([
      { id: "i1", name: "Stroller bayi", createdAt: "2026-11-01T00:00:00.000Z" },
      { id: "i2", name: "Sepeda anak", createdAt: "2026-11-01T00:00:00.000Z" },
    ]);
    listingsStore.set([
      { id: "l1", itemId: "i2", kind: "gratis", priceRp: null, condition: "baik", photoId: null, status: "terbit" },
    ]);
    renderApp("/app/barangku");
    const list = within(await screen.findByRole("region", { name: "Barang di perangkat ini" }));
    const first = within(list.getByText("Stroller bayi").closest("article") as HTMLElement);
    expect(first.getByRole("link", { name: "Tawarkan Stroller bayi" })).toHaveAttribute("href", "/app/jual?item=i1");
    expect(first.getByText("Belum ditawarkan")).toBeInTheDocument();
    const offered = within(list.getByText("Sepeda anak").closest("article") as HTMLElement);
    expect(offered.queryByRole("link")).toBeNull();
    expect(offered.getByText("Terbit (simulasi)")).toBeInTheDocument();
  });

  it("rejects an empty name with an inline error and stores nothing", async () => {
    renderApp("/app/barangku");
    await userEvent.click(await screen.findByRole("button", { name: "Tambah" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Isi nama barang");
    expect(barangkuStore.get()).toEqual([]);
  });

  it("asks for no address, location or child's name", async () => {
    renderApp("/app/barangku");
    await screen.findByTestId("barangku-page");
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByLabelText(/alamat|lokasi|nama anak/i)).toBeNull();
  });
});

describe("Jual & Berbagi flow", () => {
  const seed = () =>
    barangkuStore.set([{ id: "i1", name: "Stroller bayi", createdAt: "2026-11-01T00:00:00.000Z" }]);

  it("with no item shows the notice and a link to Barangku", async () => {
    renderApp("/app/jual");
    expect(await screen.findByTestId("simulation-notice")).toHaveTextContent(NOTICE);
    expect(screen.getByRole("link", { name: "Buka Barangku" })).toHaveAttribute("href", "/app/barangku");
  });

  it("walks Jual from pick to Diserahkan, with the notice on every step and no money recorded", async () => {
    seed();
    renderApp("/app/jual");
    const notice = async () => expect(await screen.findByTestId("simulation-notice")).toHaveTextContent(NOTICE);
    await notice();

    // Step 1: Next is disabled until an item is chosen.
    expect(screen.getByRole("button", { name: "Lanjut" })).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Stroller bayi" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));

    // Step 2: Jual needs a price; an invalid one blocks the step.
    await notice();
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Isi harga tawaran");
    await userEvent.type(screen.getByLabelText("Harga tawaran (Rp)"), "1.5");
    expect(screen.getByRole("alert")).toHaveTextContent("rupiah bulat");
    await userEvent.clear(screen.getByLabelText("Harga tawaran (Rp)"));
    await userEvent.type(screen.getByLabelText("Harga tawaran (Rp)"), "150000");
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));

    // Step 3: condition and a local photo field.
    await notice();
    await userEvent.click(screen.getByRole("radio", { name: "Seperti baru" }));
    expect(screen.getByText(/tidak diunggah/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));

    // Step 4: preview shows exactly the Listing fields.
    await notice();
    const preview = within(screen.getByTestId("listing-card"));
    expect(preview.getByText("Stroller bayi")).toBeInTheDocument();
    expect(preview.getByText("Dijual")).toBeInTheDocument();
    expect(preview.getByText(/150\.000/)).toBeInTheDocument();
    expect(preview.getByText("Seperti baru")).toBeInTheDocument();
    expect(preview.getByText(/bukan uang yang diterima/)).toBeInTheDocument();
    expect(listingsStore.get()).toEqual([]);

    await userEvent.click(screen.getByRole("button", { name: "Terbitkan" }));
    expect(listingsStore.get()).toEqual([
      expect.objectContaining({ itemId: "i1", kind: "jual", priceRp: 150000, condition: "baru", status: "terbit" }),
    ]);
    expect(await screen.findByTestId("jual-published")).toBeInTheDocument();

    // The user moves the status by hand.
    await userEvent.click(screen.getByRole("button", { name: "Tandai dipesan: Stroller bayi" }));
    expect(listingsStore.get()[0]?.status).toBe("dipesan");
    expect(screen.queryByRole("button", { name: "Tandai dipesan: Stroller bayi" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Tandai diserahkan: Stroller bayi" }));
    expect(listingsStore.get()[0]?.status).toBe("diserahkan");
    expect(screen.getByText(/Tidak ada uang atau pembayaran yang tercatat/)).toBeInTheDocument();
    expect(screen.queryByText(/diterima:|Rp\s?150\.000 diterima|pendapatan/i)).toBeNull();
  });

  it("buku-resep B: the preview and the published list show the Terbit → Dipesan → Diserahkan strip and no payment", async () => {
    seed();
    renderApp("/app/jual?item=i1");
    expect(await screen.findByText("Langkah 1 dari 4")).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("radio", { name: "Gratis" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));

    const previewFlow = within(screen.getByTestId("listing-flow"));
    expect(previewFlow.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Terbit", "Dipesan", "Diserahkan"]);
    expect(previewFlow.getByText("Terbit")).toHaveAttribute("aria-current", "step");
    expect(previewFlow.getByText("Tidak ada pembayaran yang tercatat di Cukup.")).toBeInTheDocument();
    expect(screen.getByText("Contoh · simulasi")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Terbitkan" }));
    await userEvent.click(await screen.findByRole("button", { name: "Tandai dipesan: Stroller bayi" }));
    const flow = within(screen.getByTestId("listing-flow"));
    expect(flow.getByText("Dipesan")).toHaveAttribute("aria-current", "step");
    expect(flow.getByText("Terbit")).not.toHaveAttribute("aria-current");
  });

  it("Gratis shows no price field and stores no price", async () => {
    seed();
    renderApp("/app/jual?item=i1");
    await userEvent.click(await screen.findByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("radio", { name: "Gratis" }));
    expect(screen.queryByLabelText("Harga tawaran (Rp)")).toBeNull();
    expect(screen.getByText("Gratis: tidak ada harga.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    expect(within(screen.getByTestId("listing-card")).queryByText("Harga tawaran")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Terbitkan" }));
    expect(listingsStore.get()[0]).toEqual(expect.objectContaining({ kind: "gratis", priceRp: null }));
  });

  it("does not offer an item that already has an active listing", async () => {
    seed();
    listingsStore.set([
      { id: "l1", itemId: "i1", kind: "gratis", priceRp: null, condition: "baik", photoId: null, status: "dipesan" },
    ]);
    renderApp("/app/jual?item=i1");
    expect(await screen.findByRole("radio", { name: /Stroller bayi/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Lanjut" })).toBeDisabled();
  });

  it("a chosen file that is not an image gets a message and no photo", async () => {
    seed();
    renderApp("/app/jual?item=i1");
    await userEvent.click(await screen.findByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("radio", { name: "Gratis" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    const input = screen.getByLabelText(/Foto dari perangkat/) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "a.txt", { type: "text/plain" })] } });
    expect(await screen.findByTestId("jual-photo-message")).toHaveTextContent("File harus berupa gambar");
    expect(screen.queryByRole("button", { name: "Hapus foto" })).toBeNull();
  });

  it("a chosen image is kept on the device (session fallback in jsdom) and can be removed", async () => {
    seed();
    renderApp("/app/jual?item=i1");
    await userEvent.click(await screen.findByRole("button", { name: "Lanjut" }));
    await userEvent.click(screen.getByRole("radio", { name: "Gratis" }));
    await userEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    const input = screen.getByLabelText(/Foto dari perangkat/) as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "foto.webp", { type: "image/webp" })] } });
    // IndexedDB is missing in jsdom: the screen says the photo is temporary and continues.
    expect(await screen.findByTestId("jual-photo-message")).toHaveTextContent("hanya ada selama aplikasi terbuka");
    await userEvent.click(await screen.findByRole("button", { name: "Hapus foto" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Hapus foto" })).toBeNull());
  });
});

describe("demo slot sample items (task 8.1)", () => {
  it("seeds three fictional Contoh items into the demo key only, never the personal store", () => {
    const beforeItems = localStorage.getItem("cukup.barangku.v1");
    const beforeListings = localStorage.getItem("cukup.listings.v1");
    expect(enterDemo(demoProfile()).ok).toBe(true);

    const demo = activeBarangkuStore().get();
    expect(demo.map((i) => i.name)).toEqual(["Kereta bayi", "Sepeda anak", "Penanak nasi"]);
    expect(demo.every((i) => i.sample === true)).toBe(true);
    expect(JSON.parse(localStorage.getItem("cukup.demo.barangku.v1") ?? "[]")).toHaveLength(3);

    expect(barangkuStore.get()).toEqual([]);
    expect(localStorage.getItem("cukup.barangku.v1")).toBe(beforeItems);
    expect(localStorage.getItem("cukup.listings.v1")).toBe(beforeListings);
  });

  it("labels each sample item Contoh on the Barangku screen and leaves the personal list empty", async () => {
    expect(enterDemo(demoProfile()).ok).toBe(true);
    renderApp("/app/barangku");
    expect(await screen.findByText("Kereta bayi")).toBeInTheDocument();
    expect(screen.getByText("Sepeda anak")).toBeInTheDocument();
    expect(screen.getByText("Penanak nasi")).toBeInTheDocument();
    expect(screen.getAllByTestId("sample-badge").map((b) => b.textContent)).toEqual(["Contoh", "Contoh", "Contoh"]);
    expect(screen.queryByText(/Belum ada barang/)).toBeNull();
  });

  it("offers a sample item in Jual & Berbagi in demo mode", async () => {
    expect(enterDemo(demoProfile()).ok).toBe(true);
    renderApp("/app/jual");
    expect(await screen.findByRole("radio", { name: /Kereta bayi/ })).toBeEnabled();
  });

  it("a new demo entry re-seeds the same three items and exit removes them", () => {
    expect(enterDemo(demoProfile()).ok).toBe(true);
    activeBarangkuStore().set([]);
    expect(enterDemo(demoProfile()).ok).toBe(true);
    expect(activeBarangkuStore().get()).toHaveLength(3);
    exitDemo();
    expect(localStorage.getItem("cukup.demo.barangku.v1")).toBeNull();
    expect(barangkuStore.get()).toEqual([]);
  });

  it("personal mode shows the empty state, not the samples", async () => {
    renderApp("/app/barangku");
    expect(await screen.findByText(/Belum ada barang/)).toBeInTheDocument();
    expect(screen.queryByTestId("sample-badge")).toBeNull();
  });
});

describe("demo slot", () => {
  it("writes items and listings to demo keys only", async () => {
    const before = [localStorage.getItem("cukup.barangku.v1"), localStorage.getItem("cukup.listings.v1")];
    expect(enterDemo(demoProfile()).ok).toBe(true);
    activeBarangkuStore().set([{ id: "d1", name: "Kursi", createdAt: "2026-11-01T00:00:00.000Z" }]);
    activeListingsStore().set([
      { id: "l1", itemId: "d1", kind: "gratis", priceRp: null, condition: "baik", photoId: null, status: "terbit" },
    ]);
    expect(localStorage.getItem("cukup.demo.barangku.v1")).not.toBeNull();
    expect(localStorage.getItem("cukup.demo.listings.v1")).not.toBeNull();
    expect([localStorage.getItem("cukup.barangku.v1"), localStorage.getItem("cukup.listings.v1")]).toEqual(before);
    renderApp("/app/barangku");
    expect(await screen.findByText("Kursi")).toBeInTheDocument();
  });
});
