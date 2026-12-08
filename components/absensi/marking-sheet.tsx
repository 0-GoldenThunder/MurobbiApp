"use client";

import { CircleDashed, CircleDot, CircleCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { StatusButtons } from "@/components/absensi/status-buttons";
import {
  rowState,
  shownKeterangan,
  shownStatus,
  type DraftMap,
  type RowState,
  type SavedMap,
} from "@/lib/absensi/marking";
import type { Santri, Status } from "@/lib/domain/absensi";
import { cn } from "@/lib/utils";

const STATE_BADGE: Record<RowState, React.ReactNode> = {
  unmarked: (
    <Badge variant="outline">
      <CircleDashed /> Belum diabsen
    </Badge>
  ),
  unsaved: (
    <Badge variant="warning">
      <CircleDot /> Belum disimpan
    </Badge>
  ),
  marked: (
    <Badge variant="success">
      <CircleCheck /> Tersimpan
    </Badge>
  ),
};

export function MarkingSheet({
  santri,
  saved,
  drafts,
  onTap,
  onKeterangan,
}: {
  santri: Santri[];
  saved: SavedMap;
  drafts: DraftMap;
  onTap: (santriId: string, status: Status) => void;
  onKeterangan: (santriId: string, keterangan: string) => void;
}) {
  return (
    <ol className="divide-y rounded-xl border bg-background">
      {santri.map((s, i) => {
        const state = rowState(s.id, saved, drafts);
        const status = shownStatus(s.id, saved, drafts);
        return (
          <li
            key={s.id}
            data-state={state}
            className={cn(
              "flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between",
              state === "unsaved" && "bg-amber-50/60",
            )}
          >
            <div className="flex min-w-0 items-start justify-between gap-2 sm:block">
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="mr-2 text-muted-foreground tabular-nums">{i + 1}.</span>
                  {s.namaLengkap}
                </p>
                <p className="text-xs text-muted-foreground">NIS {s.nis}</p>
              </div>
              <div className="sm:mt-1">{STATE_BADGE[state]}</div>
            </div>
            <div className="flex flex-col gap-2 sm:items-end">
              <StatusButtons value={status} namaSantri={s.namaLengkap} onTap={(st) => onTap(s.id, st)} />
              {status && status !== "H" && (
                <Input
                  aria-label={`Keterangan ${s.namaLengkap}`}
                  placeholder="Keterangan (opsional)"
                  value={shownKeterangan(s.id, saved, drafts)}
                  onChange={(e) => onKeterangan(s.id, e.target.value)}
                  className="h-9 sm:w-64"
                />
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
