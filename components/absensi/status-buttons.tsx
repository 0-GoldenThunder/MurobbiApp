"use client";

import { cn } from "@/lib/utils";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/domain/absensi";

export const STATUS_STYLE: Record<Status, { on: string; off: string }> = {
  H: { on: "bg-emerald-600 text-white border-emerald-600", off: "text-emerald-700 border-emerald-200" },
  S: { on: "bg-amber-500 text-white border-amber-500", off: "text-amber-700 border-amber-200" },
  I: { on: "bg-sky-600 text-white border-sky-600", off: "text-sky-700 border-sky-200" },
  A: { on: "bg-red-600 text-white border-red-600", off: "text-red-700 border-red-200" },
  T: { on: "bg-violet-600 text-white border-violet-600", off: "text-violet-700 border-violet-200" },
};

export function StatusButtons({
  value,
  onTap,
  namaSantri,
}: {
  value: Status | undefined;
  onTap: (status: Status) => void;
  namaSantri: string;
}) {
  return (
    <div role="radiogroup" aria-label={`Status ${namaSantri}`} className="flex gap-1.5">
      {STATUSES.map((status) => {
        const selected = value === status;
        return (
          <button
            key={status}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={STATUS_LABEL[status]}
            title={STATUS_LABEL[status]}
            onClick={() => onTap(status)}
            className={cn(
              "size-11 rounded-lg border-2 text-base font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? STATUS_STYLE[status].on : cn("bg-background", STATUS_STYLE[status].off),
            )}
          >
            {status}
          </button>
        );
      })}
    </div>
  );
}
