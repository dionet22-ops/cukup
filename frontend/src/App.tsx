import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";

import { Onboarding } from "./app/onboarding/Onboarding";
import { Belanja } from "./app/Belanja";
import { Beranda } from "./app/Beranda";
import { Settings } from "./app/Settings";
import { RequireProfile } from "./app/Shell";
import { Landing } from "./landing/Landing";
import { Barangku } from "./microapps/barangku/Barangku";
import { Jual } from "./microapps/barangku/Jual";
import { BulanIni } from "./microapps/dapur/BulanIni";
import { Daftar } from "./microapps/dapur/Daftar";
import { Dapur } from "./microapps/dapur/Dapur";
import { DetailHidangan } from "./microapps/dapur/DetailHidangan";
import { ModeMasak } from "./microapps/dapur/ModeMasak";
import { Rencana } from "./microapps/dapur/Rencana";
import { Dompet } from "./microapps/dompet/Dompet";
import { Pasar } from "./microapps/radar/Pasar";
import { Tunda } from "./microapps/tunda/Tunda";
import { OfflineMiss, TimeoutApiError } from "./lib/api";
import { type SlotId, useActiveSlot } from "./state/activeSlot";
import { useLanguage } from "./state/language";

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Offline misses and timeouts are shown at once (Requirement 13.2, 13.5): no silent retry delay.
        retry: (count, error) => !(error instanceof OfflineMiss || error instanceof TimeoutApiError) && count < 1,
        staleTime: 5 * 60 * 1000,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/** PWA layout: keeps <html lang> in sync with the app language toggle (default `id`). */
function HtmlLang() {
  const lang = useLanguage();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

function AppLayout() {
  return (
    <>
      <HtmlLang />
      <Outlet />
    </>
  );
}

/** Closed shop paths under /app (superapp-v1 R15.4): all render the static Belanja page. */
const CLOSED_BELANJA_PATHS = ["belanja", "keranjang", "cart", "checkout", "bayar"] as const;

/** Landing at `/`, PWA under `/app/*` (bento-ui Requirement 3). */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app" element={<AppLayout />}>
        <Route path="mulai" element={<Onboarding />} />
        <Route element={<RequireProfile />}>
          <Route index element={<Beranda />} />
          <Route path="dapur" element={<Dapur />} />
          <Route path="bulan-ini" element={<BulanIni />} />
          <Route path="daftar" element={<Daftar />} />
          {CLOSED_BELANJA_PATHS.flatMap((p) => [
            <Route key={p} path={p} element={<Belanja />} />,
            <Route key={`${p}/*`} path={`${p}/*`} element={<Belanja />} />,
          ])}
          <Route path="barangku" element={<Barangku />} />
          <Route path="jual" element={<Jual />} />
          <Route path="rencana" element={<Rencana />} />
          {/* buku-resep R3.2: the week view lives in Dapur > Jadwal. */}
          <Route path="minggu" element={<Navigate to="/app/dapur?tab=jadwal" replace />} />
          <Route path="hidangan/:recipeId" element={<DetailHidangan />} />
          <Route path="hidangan/:recipeId/masak" element={<ModeMasak />} />
          <Route path="pasar" element={<Pasar />} />
          <Route path="dompet" element={<Dompet />} />
          <Route path="tunda" element={<Tunda />} />
          <Route path="pengaturan" element={<Settings />} />
          <Route path="*" element={<Beranda />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  // One query cache per slot, so demo results never appear under the personal profile and vice versa.
  const slot = useActiveSlot();
  const [clients] = useState<Record<SlotId, QueryClient>>(() => ({
    personal: makeQueryClient(),
    demo: makeQueryClient(),
  }));
  const queryClient = clients[slot];
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
