"use client";

import { CloudOff, RefreshCw, TriangleAlert, CloudCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SyncState } from "@/components/sync/use-sync";

const time = (ms: number) => new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export function SyncStatus({
  online,
  sync,
  pending,
  rejected,
  onSyncNow,
}: {
  online: boolean;
  sync: SyncState;
  pending: number;
  rejected: number;
  onSyncNow: () => void;
}) {
  return (
    <div className="flex flex-col items-end gap-1 text-right">
      <button
        type="button"
        onClick={onSyncNow}
        disabled={!online || sync.syncing}
        className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Sinkronkan sekarang"
      >
        {!online ? (
          <Badge variant="warning">
            <CloudOff /> Offline
          </Badge>
        ) : sync.syncing ? (
          <Badge variant="outline">
            <RefreshCw className="animate-spin" /> Sinkron…
          </Badge>
        ) : sync.lastError ? (
          <Badge variant="warning">
            <CloudOff /> Server tidak terjangkau
          </Badge>
        ) : (
          <Badge variant="success">
            <CloudCheck /> {sync.lastSyncedAt ? `Sinkron ${time(sync.lastSyncedAt)}` : "Online"}
          </Badge>
        )}
      </button>
      {pending > 0 && (
        <Badge variant="outline" className={cn(!online && "border-amber-200")}>
          {pending} menunggu sinkron
        </Badge>
      )}
      {rejected > 0 && (
        <Badge variant="danger">
          <TriangleAlert /> {rejected} ditolak server
        </Badge>
      )}
    </div>
  );
}
