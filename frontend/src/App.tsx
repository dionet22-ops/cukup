import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";

import { Onboarding } from "./app/onboarding/Onboarding";
import { Settings } from "./app/Settings";
import { RequireProfile } from "./app/Shell";
import { Landing } from "./landing/Landing";
import { BulanIni } from "./microapps/dapur/BulanIni";
import { DetailHidangan } from "./microapps/dapur/DetailHidangan";
import { Minggu } from "./microapps/dapur/Minggu";
import { Rencana } from "./microapps/dapur/Rencana";
import { Dompet } from "./microapps/dompet/Dompet";
import { Pasar } from "./microapps/radar/Pasar";
import { Tunda } from "./microapps/tunda/Tunda";
import { useLanguage } from "./state/language";

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false },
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

/** Landing at `/`, PWA under `/app/*` (bento-ui Requirement 3). */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/app" element={<AppLayout />}>
        <Route path="mulai" element={<Onboarding />} />
        <Route element={<RequireProfile />}>
          <Route index element={<BulanIni />} />
          <Route path="rencana" element={<Rencana />} />
          <Route path="minggu" element={<Minggu />} />
          <Route path="hidangan/:recipeId" element={<DetailHidangan />} />
          <Route path="pasar" element={<Pasar />} />
          <Route path="dompet" element={<Dompet />} />
          <Route path="tunda" element={<Tunda />} />
          <Route path="pengaturan" element={<Settings />} />
          <Route path="*" element={<BulanIni />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
