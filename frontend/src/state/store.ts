/** Tiny external store on useSyncExternalStore, optionally persisted to localStorage. */

import { useSyncExternalStore } from "react";

import { readJson, writeJson } from "../lib/storage";

export interface Store<T> {
  get(): T;
  set(value: T): void;
  update(fn: (value: T) => T): void;
  subscribe(listener: () => void): () => void;
  /** Re-read from storage (tests, reset). */
  reload(): void;
  use(): T;
}

const registry: Store<unknown>[] = [];

export function createStore<T>(options: {
  key?: string;
  initial: T;
  validate?: (raw: unknown) => T | null;
}): Store<T> {
  const { key, initial, validate } = options;
  const listeners = new Set<() => void>();

  const load = (): T => {
    if (!key) return initial;
    const raw = readJson(key);
    if (raw === null) return initial;
    const valid = validate ? validate(raw) : (raw as T);
    return valid ?? initial;
  };

  let state = load();
  const emit = () => listeners.forEach((listener) => listener());

  const store: Store<T> = {
    get: () => state,
    set(value) {
      state = value;
      if (key) writeJson(key, value);
      emit();
    },
    update(fn) {
      store.set(fn(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload() {
      state = load();
      emit();
    },
    use() {
      return useSyncExternalStore(store.subscribe, store.get, store.get);
    },
  };
  registry.push(store as Store<unknown>);
  return store;
}

/** Re-read every store from storage (after a reset or between tests). */
export function reloadAllStores(): void {
  registry.forEach((store) => store.reload());
}
