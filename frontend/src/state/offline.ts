import { createStore } from "./store";

/** True while answers come from the offline demo bundle (in memory, not persisted). */
export const offlineStore = createStore<boolean>({ initial: false });

export const useOffline = () => offlineStore.use();
