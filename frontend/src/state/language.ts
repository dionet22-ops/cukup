import type { Lang } from "../lib/format";
import { createStore } from "./store";

export const languageStore = createStore<Lang>({
  key: "cukup.lang.v1",
  initial: "id",
  validate: (raw) => (raw === "id" || raw === "en" ? raw : null),
});

export const useLanguage = () => languageStore.use();
