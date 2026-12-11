import { z } from "zod";

import { STATUSES } from "@/lib/domain/absensi";

/**
 * Wire format of the sync API, shared by the device and the server.
 * Times are ms since epoch; dates are "YYYY-MM-DD".
 */

const uuid = z.uuid();
const ms = z.number().int().nonnegative();
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const sesiRecord = z.object({
  id: uuid,
  tanggal,
  jenisSesiId: uuid,
  rombelId: uuid,
  guruId: z.string().max(100).optional(),
  updatedAt: ms,
  deleted: z.boolean(),
  version: z.number().int().optional(),
});

export const absensiRecord = z.object({
  id: uuid,
  sesiId: uuid,
  santriId: uuid,
  status: z.enum(STATUSES),
  keterangan: z.string().max(500).optional(),
  markedBy: z.string().min(1).max(100),
  markedAt: ms,
  clientId: uuid,
  idempotencyKey: uuid,
  updatedAt: ms,
  deleted: z.boolean(),
  version: z.number().int().optional(),
  conflict: z.boolean().optional(),
});

const writeBase = {
  idempotencyKey: uuid,
  op: z.literal("upsert"),
  baseVersion: z.number().int().nullable(),
};

export const pushWrite = z.discriminatedUnion("table", [
  z.object({ ...writeBase, table: z.literal("sesi"), record: sesiRecord }),
  z.object({ ...writeBase, table: z.literal("absensi"), record: absensiRecord }),
]);

export const MAX_PUSH_WRITES = 100;

export const pushRequest = z.object({
  clientId: uuid,
  writes: z.array(pushWrite).max(MAX_PUSH_WRITES),
});

export type PushWrite = z.infer<typeof pushWrite>;
export type PushRequest = z.infer<typeof pushRequest>;
export type SesiRecord = z.infer<typeof sesiRecord>;
export type AbsensiRecord = z.infer<typeof absensiRecord>;

/**
 * - applied:  saved as sent.
 * - merged:   (sesi) another device already made this session; use canonicalId instead.
 * - conflict: (absensi) another device changed the same mark at the same time. Newest wins,
 *             `record` is the winner, and the mark carries conflict=true until someone re-saves it.
 * - rejected: bad data (unknown santri, ...). Not retried.
 */
export type WriteStatus = "applied" | "merged" | "conflict" | "rejected";

export type WriteResult =
  | { idempotencyKey: string; table: "sesi"; status: "applied"; record: SesiRecord; replayed?: boolean }
  | { idempotencyKey: string; table: "sesi"; status: "merged"; canonicalId: string; record: SesiRecord; replayed?: boolean }
  | { idempotencyKey: string; table: "absensi"; status: "applied" | "conflict"; record: AbsensiRecord; replayed?: boolean }
  | { idempotencyKey: string; table: "sesi" | "absensi"; status: "rejected"; error: string; replayed?: boolean };

export interface PushResponse {
  results: WriteResult[];
}

export type PulledRecord =
  | { table: "jenjang"; record: { id: string; nama: string; updatedAt: number; deleted: boolean } }
  | { table: "kelas"; record: { id: string; nama: string; jenjangId: string; updatedAt: number; deleted: boolean } }
  | {
      table: "rombel";
      record: { id: string; nama: string; kelasId: string; waliKelasUserId?: string; updatedAt: number; deleted: boolean };
    }
  | {
      table: "santri";
      record: {
        id: string;
        nis: string;
        namaLengkap: string;
        jenisKelamin: "L" | "P";
        rombelId: string;
        aktif: boolean;
        updatedAt: number;
        deleted: boolean;
      };
    }
  | {
      table: "jenisSesi";
      record: {
        id: string;
        nama: string;
        urutan: number;
        jamMulai: string;
        jamSelesai: string;
        updatedAt: number;
        deleted: boolean;
      };
    }
  | { table: "sesi"; record: SesiRecord }
  | { table: "absensi"; record: AbsensiRecord };

export interface PullResponse {
  records: PulledRecord[];
  /** Pass back as `cursor` on the next pull. */
  cursor: number;
  hasMore: boolean;
}

export const MAX_PULL_LIMIT = 500;
