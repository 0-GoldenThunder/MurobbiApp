/**
 * Attendance domain types, shared by the device (Dexie) and, later, the server (Prisma).
 *
 * Design rules (see AGENTS.md):
 * - Attendance belongs to a Sesi instance (date + lesson period + rombel), never a bare date.
 * - No Absensi row for a santri in a sesi means "belum diabsen" (unmarked). It is never hadir.
 * - Every write carries an ID made on the device and an idempotency key.
 */

export const STATUSES = ["H", "S", "I", "A", "T"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  H: "Hadir",
  S: "Sakit",
  I: "Izin",
  A: "Alpa",
  T: "Terlambat",
};

/** Fields every synced row carries. */
export interface SyncedRow {
  id: string; // UUID v7, made on the device
  updatedAt: number; // ms epoch, used for last-write-wins
  deleted: boolean; // tombstone instead of hard delete
}

export interface Jenjang extends SyncedRow {
  nama: string;
}

export interface Kelas extends SyncedRow {
  nama: string;
  jenjangId: string;
}

export interface Rombel extends SyncedRow {
  nama: string;
  kelasId: string;
  waliKelasUserId?: string;
}

export interface Santri extends SyncedRow {
  nis: string;
  namaLengkap: string;
  jenisKelamin: "L" | "P";
  rombelId: string;
  aktif: boolean;
}

/** A lesson period, e.g. "Jam ke-1, 07:00-07:40". Sessions are per lesson start. */
export interface JenisSesi extends SyncedRow {
  nama: string;
  urutan: number;
  jamMulai: string; // "HH:MM"
  jamSelesai: string; // "HH:MM"
}

/** One session INSTANCE. Attendance attaches here. Unique on (tanggal, jenisSesiId, rombelId). */
export interface Sesi extends SyncedRow {
  tanggal: string; // "YYYY-MM-DD", local date
  jenisSesiId: string;
  rombelId: string;
  guruId?: string;
  version?: number; // server version; missing until the server has accepted the row
}

export interface Absensi extends SyncedRow {
  sesiId: string;
  santriId: string;
  status: Status;
  keterangan?: string;
  markedBy: string;
  markedAt: number;
  clientId: string; // device that made the write
  idempotencyKey: string; // new for every write, so a replayed push is applied once
  version?: number; // server version; missing until the server has accepted the row
  /** Two devices changed this mark without seeing each other's change. Shown as a badge. */
  conflict?: boolean;
}

export type SyncedTable = "sesi" | "absensi";

/** Device-only queue of writes waiting to be pushed to the server. */
export interface OutboxEntry {
  seq?: number; // auto-increment, keeps push order
  table: SyncedTable;
  recordId: string;
  op: "upsert";
  payload: Sesi | Absensi;
  idempotencyKey: string;
  /** Server version this write was based on (null for a new row). Lets the server spot conflicts. */
  baseVersion: number | null;
  createdAt: number;
  attempts: number;
  lastError?: string;
  /** The server refused this write (bad data). It is kept for review and not sent again. */
  rejected?: boolean;
}
