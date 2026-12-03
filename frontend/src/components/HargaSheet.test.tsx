import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { configureApi, postRanking } from "../lib/api";
import { rupiahFromApi } from "../lib/money";
import { profileStore, useProfile } from "../state/profile";
import { demoProfile, liveFetch } from "../test/bundle";
import { HargaSheet } from "./HargaSheet";

const COMMODITY = "kecap_manis";

/** Runs the ranking query the way screens do: key and request body both carry the profile overrides. */
function RankingProbe() {
  const profile = useProfile();
  useQuery({
    queryKey: ["ranking", profile?.overrides],
    queryFn: () => postRanking(profile!),
    enabled: profile !== null,
  });
  return null;
}

function setup(overrides: Record<string, number> = {}, recompute?: () => Promise<unknown>) {
  const inner = liveFetch();
  const bodies: Record<string, unknown>[] = [];
  const spy = async (url: string, init?: RequestInit) => {
    if (typeof init?.body === "string" && url.endsWith("/dishes/ranking")) {
      bodies.push(JSON.parse(init.body) as Record<string, unknown>);
    }
    return inner(url, init);
  };
  configureApi({ fetch: spy, offlineOnly: false });
  profileStore.set({ ...demoProfile(), overrides });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RankingProbe />
      <HargaSheet commodityId={COMMODITY} name="Kecap manis" officialPrice={rupiahFromApi(25000)} unit="ml" recompute={recompute} onClose={() => {}} />
    </QueryClientProvider>,
  );
  return { bodies };
}

const field = () => screen.getByRole("textbox");
const saveButton = () => screen.getByRole("button", { name: "Simpan" });

describe("HargaSheet", () => {
  it("accepts digits without an error and enables Save", async () => {
    setup();
    await userEvent.type(field(), "28000");
    expect(field()).toHaveValue("28000");
    expect(field()).toHaveAttribute("aria-invalid", "false");
    expect(saveButton()).toBeEnabled();
  });

  it("rejects non-digits with a live error and stores nothing", async () => {
    setup();
    for (const bad of ["28.000", "28,000", "abc", "12a", "-5", "0"]) {
      await userEvent.clear(field());
      await userEvent.type(field(), bad);
      expect(saveButton()).toBeDisabled();
      await userEvent.click(saveButton());
      expect(profileStore.get()?.overrides).toEqual({});
    }
    await userEvent.clear(field());
    await userEvent.type(field(), "12a");
    const error = screen.getByText("Isi harga rupiah bulat lebih dari 0, tanpa titik, koma, atau huruf.");
    expect(error).toHaveAttribute("aria-live", "polite");
    expect(field()).toHaveAttribute("aria-invalid", "true");
    expect(field()).toHaveAttribute("aria-describedby", error.id);
  });

  it("save re-queries with user_overrides and shows the Yours badge", async () => {
    // The offline bundle has no Engine answer for this override, so the recompute wait is stubbed;
    // the request body below still proves the Engine is asked with the new override.
    const { bodies } = setup({}, () => Promise.resolve());
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.user_overrides).toEqual({});
    expect(screen.getByText("resmi")).toBeInTheDocument();

    await userEvent.type(field(), "28000");
    await userEvent.click(saveButton());

    expect(profileStore.get()?.overrides).toEqual({ [COMMODITY]: 28000 });
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.user_overrides).toEqual({ [COMMODITY]: 28000 });
    expect(await screen.findByText("Punyamu")).toBeInTheDocument();
    expect(screen.queryByText("resmi")).not.toBeInTheDocument();
  });

  it("reset removes the override, re-queries and restores the official badge", async () => {
    const { bodies } = setup({ [COMMODITY]: 28000 });
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]?.user_overrides).toEqual({ [COMMODITY]: 28000 });
    expect(screen.getByText("Punyamu")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Pakai harga resmi" }));

    expect(profileStore.get()?.overrides).toEqual({});
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]?.user_overrides).toEqual({});
    expect(await screen.findByText("resmi")).toBeInTheDocument();
    expect(screen.queryByText("Punyamu")).not.toBeInTheDocument();
  });
});
