import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

import { resetApi } from "../lib/api";
import { reloadAllStores } from "../state/store";

afterEach(() => {
  cleanup();
  localStorage.clear();
  reloadAllStores();
  resetApi();
});
