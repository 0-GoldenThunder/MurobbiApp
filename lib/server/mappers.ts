import type {
  Absensi as AbsensiRow,
  JenisSesi as JenisSesiRow,
  Jenjang as JenjangRow,
  Kelas as KelasRow,
  Rombel as RombelRow,
  Santri as SantriRow,
  Sesi as SesiRow,
} from "@/lib/generated/prisma/client";
import type { AbsensiRecord, PulledRecord, SesiRecord } from "@/lib/sync/protocol";

/** "YYYY-MM-DD" <-> Postgres DATE (Prisma gives it as UTC midnight). */
export const dateFromTanggal = (tanggal: string) => new Date(`${tanggal}T00:00:00.000Z`);
export const tanggalFromDate = (d: Date) => d.toISOString().slice(0, 10);

export function sesiToRecord(row: SesiRow): SesiRecord {
  return {
    id: row.id,
    tanggal: tanggalFromDate(row.tanggal),
    jenisSesiId: row.jenisSesiId,
    rombelId: row.rombelId,
    guruId: row.guruId ?? undefined,
    updatedAt: row.updatedAt.getTime(),
    deleted: row.deleted,
    version: row.version,
  };
}

export function absensiToRecord(row: AbsensiRow): AbsensiRecord {
  return {
    id: row.id,
    sesiId: row.sesiId,
    santriId: row.santriId,
    status: row.status,
    keterangan: row.keterangan ?? undefined,
    markedBy: row.markedBy,
    markedAt: row.markedAt.getTime(),
    clientId: row.clientId,
    idempotencyKey: row.idempotencyKey,
    updatedAt: row.updatedAt.getTime(),
    deleted: row.deleted,
    version: row.version,
    conflict: row.conflict,
  };
}

const base = (row: { id: string; updatedAt: Date; deleted: boolean }) => ({
  id: row.id,
  updatedAt: row.updatedAt.getTime(),
  deleted: row.deleted,
});

export const toPulled = {
  jenjang: (r: JenjangRow): PulledRecord => ({ table: "jenjang", record: { ...base(r), nama: r.nama } }),
  kelas: (r: KelasRow): PulledRecord => ({ table: "kelas", record: { ...base(r), nama: r.nama, jenjangId: r.jenjangId } }),
  rombel: (r: RombelRow): PulledRecord => ({
    table: "rombel",
    record: { ...base(r), nama: r.nama, kelasId: r.kelasId, waliKelasUserId: r.waliKelasUserId ?? undefined },
  }),
  santri: (r: SantriRow): PulledRecord => ({
    table: "santri",
    record: {
      ...base(r),
      nis: r.nis,
      namaLengkap: r.namaLengkap,
      jenisKelamin: r.jenisKelamin === "P" ? "P" : "L",
      rombelId: r.rombelId,
      aktif: r.aktif,
    },
  }),
  jenisSesi: (r: JenisSesiRow): PulledRecord => ({
    table: "jenisSesi",
    record: { ...base(r), nama: r.nama, urutan: r.urutan, jamMulai: r.jamMulai, jamSelesai: r.jamSelesai },
  }),
  sesi: (r: SesiRow): PulledRecord => ({ table: "sesi", record: sesiToRecord(r) }),
  absensi: (r: AbsensiRow): PulledRecord => ({ table: "absensi", record: absensiToRecord(r) }),
};

export type PulledTable = keyof typeof toPulled;
