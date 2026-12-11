"use client";

import { CircleDashed, CircleDot, CircleCheck, TriangleAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  onConfirm,
}: {
  santri: Santri[];
  saved: SavedMap;
  drafts: DraftMap;
  onTap: (santriId: string, status: Status) => void;
  onKeterangan: (santriId: string, keterangan: string) => void;
  /** Keep the saved mark as it is and clear its conflict badge. */
  onConfirm: (santriId: string) => void;
}) {
  return (
    <ol className="divide-y rounded-xl border bg-background">
      {santri.map((s, i) => {
        const state = rowState(s.id, saved, drafts);
        const status = shownStatus(s.id, saved, drafts);
        const conflict = state === "marked" && !!saved[s.id]?.conflict;
        return (
          <li
            key={s.id}
            data-state={state}
            className={cn(
              "flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between",
              state === "unsaved" && "bg-amber-50/60",
              conflict && "bg-red-50/60",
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
              <div className="sm:mt-1">
                {conflict ? (
                  <Badge variant="danger" title="Perangkat lain mengubah absensi ini di waktu yang sama">
                    <TriangleAlert /> Konflik
                  </Badge>
                ) : (
                  STATE_BADGE[state]
                )}
              </div>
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
              {conflict && (
                <div className="flex items-center gap-2 text-xs text-red-700">
                  <span>Diubah juga di perangkat lain. Periksa, lalu:</span>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => onConfirm(s.id)}>
                    Sudah benar
                  </Button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
