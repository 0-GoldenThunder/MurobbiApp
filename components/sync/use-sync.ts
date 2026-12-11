"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { MurobbiDB } from "@/lib/db";
import { syncNow, type SyncResult } from "@/lib/sync/engine";

/** While the app is open and visible, check for other devices' changes this often. */
const VISIBLE_INTERVAL_MS = 60_000;

export interface SyncState {
  syncing: boolean;
  lastSyncedAt: number | null;
  lastError: string | null;
  lastResult: SyncResult | null;
}

/**
 * Foreground sync (design rule 4): on open, on demand (after save), when the app comes back
 * into view or regains focus, when the connection returns, and on a slow timer while visible.
 * No Background Sync API.
 */
export function useSync(db: MurobbiDB, onFirstSync?: (result: SyncResult) => void) {
  const [state, setState] = useState<SyncState>({ syncing: false, lastSyncedAt: null, lastError: null, lastResult: null });
  const firstDone = useRef(false);
  const onFirst = useRef(onFirstSync);

  useEffect(() => {
    onFirst.current = onFirstSync;
  });

  const run = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (!firstDone.current) {
        firstDone.current = true;
        onFirst.current?.({ pushed: 0, pulled: 0, rejected: 0, conflicts: 0, error: "offline" });
      }
      return;
    }
    setState((s) => ({ ...s, syncing: true }));
    const result = await syncNow(db);
    setState({
      syncing: false,
      lastResult: result,
      lastError: result.error ?? null,
      lastSyncedAt: result.error ? null : Date.now(),
    });
    if (!firstDone.current) {
      firstDone.current = true;
      onFirst.current?.(result);
    }
  }, [db]);

  useEffect(() => {
    const kick = () => void run();
    const onVisible = () => document.visibilityState === "visible" && kick();
    // First sync right after mount (scheduled, so no state update runs inside the effect body).
    const first = setTimeout(kick, 0);
    const timer = setInterval(() => document.visibilityState === "visible" && kick(), VISIBLE_INTERVAL_MS);
    window.addEventListener("online", kick);
    window.addEventListener("focus", kick);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("online", kick);
      window.removeEventListener("focus", kick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [run]);

  return { ...state, run };
}
