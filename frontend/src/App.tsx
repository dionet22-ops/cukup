import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router";

import { Onboarding } from "./app/onboarding/Onboarding";
import { Placeholder } from "./app/Placeholder";
import { Settings } from "./app/Settings";
import { RequireProfile } from "./app/Shell";
import { BulanIni } from "./microapps/dapur/BulanIni";
import { useLanguage } from "./state/language";

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false },
    },
  });
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/mulai" element={<Onboarding />} />
      <Route element={<RequireProfile />}>
        <Route index element={<BulanIni />} />
        <Route path="/hidangan/:recipeId" element={<Placeholder title="home.title" />} />
        <Route path="/rencana" element={<Placeholder title="nav.plan" />} />
        <Route path="/dompet" element={<Placeholder title="nav.wallet" />} />
        <Route path="/radar" element={<Placeholder title="nav.radar" />} />
        <Route path="/tunda" element={<Placeholder title="nav.wait" />} />
        <Route path="/pengaturan" element={<Settings />} />
        <Route path="*" element={<BulanIni />} />
      </Route>
    </Routes>
  );
}

function HtmlLang() {
  const lang = useLanguage();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return null;
}

export default function App() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <HtmlLang />
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
