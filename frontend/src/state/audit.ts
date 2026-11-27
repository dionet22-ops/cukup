/**
 * Audit_View registry (polish-v2 7.7, Requirements 8.4 and 8.5).
 * Screens report the price snapshots behind their numbers here. Only the Audit_View
 * in Settings renders them, so no other screen shows a snapshot hash.
 */

import type { AuditItem } from "../components/layout";
import { createStore } from "./store";

export const auditStore = createStore<AuditItem[]>({ initial: [] });

/** Add the items that are not yet known, keeping insertion order. */
export function recordAudit(items: AuditItem[]): void {
  const known = new Set(auditStore.get().map((i) => `${i.label}|${i.snapshotId}`));
  const fresh = items.filter((i) => !known.has(`${i.label}|${i.snapshotId}`));
  if (fresh.length > 0) auditStore.set([...auditStore.get(), ...fresh]);
}
