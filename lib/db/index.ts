import Dexie, { type EntityTable } from "dexie";

import type {
  Absensi,
  Jenjang,
  JenisSesi,
  Kelas,
  OutboxEntry,
  Rombel,
  Santri,
  Sesi,
} from "@/lib/domain/absensi";

export interface MetaRow {
  key: string;
  value: string;
}

/** The device database. It is the source of truth on the device; the server is a sync target. */
export class MurobbiDB extends Dexie {
  jenjang!: EntityTable<Jenjang, "id">;
  kelas!: EntityTable<Kelas, "id">;
  rombel!: EntityTable<Rombel, "id">;
  santri!: EntityTable<Santri, "id">;
  jenisSesi!: EntityTable<JenisSesi, "id">;
  sesi!: EntityTable<Sesi, "id">;
  absensi!: EntityTable<Absensi, "id">;
  outbox!: EntityTable<OutboxEntry, "seq">;
  meta!: EntityTable<MetaRow, "key">;

  constructor(name = "murobbi") {
    super(name);
    this.version(1).stores({
      jenjang: "id",
      kelas: "id, jenjangId",
      rombel: "id, kelasId",
      santri: "id, nis, rombelId",
      jenisSesi: "id, urutan",
      sesi: "id, &[tanggal+jenisSesiId+rombelId], tanggal",
      absensi: "id, &[sesiId+santriId], sesiId, santriId",
      outbox: "++seq, table, recordId",
      meta: "key",
    });
  }
}

let instance: MurobbiDB | null = null;

/** Lazily opened so server rendering never touches IndexedDB. */
export function getDb(): MurobbiDB {
  if (!instance) instance = new MurobbiDB();
  return instance;
}
