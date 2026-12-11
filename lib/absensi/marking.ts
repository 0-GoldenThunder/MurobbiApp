import type { Status } from "@/lib/domain/absensi";

/**
 * Pure state for the marking screen. Each santri row is in one of three states:
 *
 * - "unmarked": nothing saved and nothing chosen. Never counted as hadir.
 * - "unsaved":  a status was chosen on screen but is not saved to the device yet.
 * - "marked":   saved to the device DB (and queued for sync).
 */
export type RowState = "unmarked" | "unsaved" | "marked";

export interface SavedMark {
  status: Status;
  keterangan?: string;
  /** Another device changed this mark at the same time. Cleared by saving it again. */
  conflict?: boolean;
}

export interface DraftMark {
  status: Status;
  keterangan: string;
}

/** Saved marks from the device DB, keyed by santriId. */
export type SavedMap = Record<string, SavedMark | undefined>;
/** On-screen changes not saved yet, keyed by santriId. */
export type DraftMap = Record<string, DraftMark | undefined>;

const sameMark = (draft: DraftMark, saved: SavedMark | undefined) =>
  !!saved && saved.status === draft.status && (saved.keterangan ?? "") === draft.keterangan.trim();

export function rowState(santriId: string, saved: SavedMap, drafts: DraftMap): RowState {
  const draft = drafts[santriId];
  if (draft && !sameMark(draft, saved[santriId])) return "unsaved";
  if (saved[santriId]) return "marked";
  return "unmarked";
}

/** The status to show for a row: the draft if there is one, else the saved status. */
export function shownStatus(santriId: string, saved: SavedMap, drafts: DraftMap): Status | undefined {
  return drafts[santriId]?.status ?? saved[santriId]?.status;
}

export function shownKeterangan(santriId: string, saved: SavedMap, drafts: DraftMap): string {
  return drafts[santriId]?.keterangan ?? saved[santriId]?.keterangan ?? "";
}

export interface Counts {
  total: number;
  /** Rows that have a status, saved or not ("12 ditandai"). */
  ditandai: number;
  /** Rows with a change not saved yet ("3 belum disimpan"). */
  belumDisimpan: number;
  /** Rows with no status at all. */
  belumDiabsen: number;
}

export function countRows(santriIds: string[], saved: SavedMap, drafts: DraftMap): Counts {
  const counts: Counts = { total: santriIds.length, ditandai: 0, belumDisimpan: 0, belumDiabsen: 0 };
  for (const id of santriIds) {
    const state = rowState(id, saved, drafts);
    if (state === "unmarked") counts.belumDiabsen++;
    else counts.ditandai++;
    if (state === "unsaved") counts.belumDisimpan++;
  }
  return counts;
}

/**
 * Tap a status button. Tapping the status that is already shown clears the on-screen choice
 * (back to the saved status, or back to unmarked if nothing was saved).
 */
export function tapStatus(
  drafts: DraftMap,
  saved: SavedMap,
  santriId: string,
  status: Status,
): DraftMap {
  const next = { ...drafts };
  if (shownStatus(santriId, saved, drafts) === status && drafts[santriId]) {
    delete next[santriId];
    return next;
  }
  // Hadir needs no note; keep the note only when moving between absence statuses.
  const keterangan = status === "H" ? "" : shownKeterangan(santriId, saved, drafts);
  next[santriId] = { status, keterangan };
  return next;
}

export function setKeterangan(
  drafts: DraftMap,
  saved: SavedMap,
  santriId: string,
  keterangan: string,
): DraftMap {
  const status = shownStatus(santriId, saved, drafts);
  if (!status) return drafts;
  return { ...drafts, [santriId]: { status, keterangan } };
}

/** "Tandai sisanya hadir": sets H only on rows that are still unmarked. Never touches others. */
export function markRestHadir(santriIds: string[], saved: SavedMap, drafts: DraftMap): DraftMap {
  const next = { ...drafts };
  for (const id of santriIds) {
    if (rowState(id, saved, drafts) === "unmarked") next[id] = { status: "H", keterangan: "" };
  }
  return next;
}

/** The drafts that actually differ from what is saved: these get written on save. */
export function changedDrafts(santriIds: string[], saved: SavedMap, drafts: DraftMap) {
  return santriIds
    .filter((id) => rowState(id, saved, drafts) === "unsaved")
    .map((id) => ({ santriId: id, ...(drafts[id] as DraftMark) }));
}

/** Removes drafts that now equal the saved mark. Returns the same object if nothing changed. */
export function pruneSaved(drafts: DraftMap, saved: SavedMap): DraftMap {
  const stale = Object.keys(drafts).filter((id) => {
    const draft = drafts[id];
    return !draft || sameMark(draft, saved[id]);
  });
  if (stale.length === 0) return drafts;
  const next = { ...drafts };
  for (const id of stale) delete next[id];
  return next;
}
