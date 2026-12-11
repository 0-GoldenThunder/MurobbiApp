import type { Prisma, PrismaClient } from "@/lib/generated/prisma/client";
import {
  absensiToRecord,
  dateFromTanggal,
  sesiToRecord,
  toPulled,
  type PulledTable,
} from "@/lib/server/mappers";
import type {
  PulledRecord,
  PullResponse,
  PushRequest,
  PushWrite,
  WriteResult,
} from "@/lib/sync/protocol";

type Tx = Prisma.TransactionClient;

/**
 * Every write takes this lock for its transaction. Writes are then committed one at a time,
 * in the order of their change-log seq, so a pull cursor can never skip a change that
 * commits late. One school has little write traffic, so the lock costs nothing noticeable.
 */
const WRITE_LOCK_KEY = 7_201_501;

async function lockWrites(tx: Tx) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(${WRITE_LOCK_KEY})::text`;
}

async function logChange(tx: Tx, table: PulledTable, recordId: string) {
  await tx.changeLog.create({ data: { table, recordId } });
}

/** Applies the writes of one push in order. Each write is its own transaction. */
export async function applyPush(prisma: PrismaClient, req: PushRequest): Promise<WriteResult[]> {
  const results: WriteResult[] = [];
  for (const write of req.writes) {
    results.push(await applyWrite(prisma, write));
  }
  return results;
}

async function applyWrite(prisma: PrismaClient, write: PushWrite): Promise<WriteResult> {
  return prisma.$transaction(async (tx) => {
    await lockWrites(tx);

    // Idempotency: a write we already applied gets the same answer and changes nothing.
    const prior = await tx.appliedWrite.findUnique({ where: { idempotencyKey: write.idempotencyKey } });
    if (prior) return { ...(prior.result as unknown as WriteResult), replayed: true };

    const result = write.table === "sesi" ? await applySesi(tx, write) : await applyAbsensi(tx, write);

    await tx.appliedWrite.create({
      data: {
        idempotencyKey: write.idempotencyKey,
        table: write.table,
        recordId: write.record.id,
        result: result as unknown as Prisma.InputJsonValue,
      },
    });
    return result;
  });
}

const rejected = (write: PushWrite, error: string): WriteResult => ({
  idempotencyKey: write.idempotencyKey,
  table: write.table,
  status: "rejected",
  error,
});

async function applySesi(tx: Tx, write: Extract<PushWrite, { table: "sesi" }>): Promise<WriteResult> {
  const rec = write.record;
  const [rombel, jenisSesi] = await Promise.all([
    tx.rombel.findUnique({ where: { id: rec.rombelId } }),
    tx.jenisSesi.findUnique({ where: { id: rec.jenisSesiId } }),
  ]);
  if (!rombel) return rejected(write, "Rombel tidak dikenal");
  if (!jenisSesi) return rejected(write, "Jam pelajaran tidak dikenal");

  const tanggal = dateFromTanggal(rec.tanggal);
  const sameKey = await tx.sesi.findUnique({
    where: { tanggal_jenisSesiId_rombelId: { tanggal, jenisSesiId: rec.jenisSesiId, rombelId: rec.rombelId } },
  });

  if (sameKey && sameKey.id !== rec.id) {
    // Another device created this session first. Keep theirs; remember our ID as an alias
    // so absensi rows that still point at our ID land in the right session.
    await tx.sesiAlias.upsert({
      where: { aliasId: rec.id },
      create: { aliasId: rec.id, sesiId: sameKey.id },
      update: { sesiId: sameKey.id },
    });
    return {
      idempotencyKey: write.idempotencyKey,
      table: "sesi",
      status: "merged",
      canonicalId: sameKey.id,
      record: sesiToRecord(sameKey),
    };
  }

  if (sameKey) {
    return { idempotencyKey: write.idempotencyKey, table: "sesi", status: "applied", record: sesiToRecord(sameKey) };
  }

  const byId = await tx.sesi.findUnique({ where: { id: rec.id } });
  if (byId) return rejected(write, "Sesi ini sudah ada dengan tanggal/jam/rombel lain");

  const created = await tx.sesi.create({
    data: {
      id: rec.id,
      tanggal,
      jenisSesiId: rec.jenisSesiId,
      rombelId: rec.rombelId,
      guruId: rec.guruId,
      updatedAt: new Date(rec.updatedAt),
      deleted: rec.deleted,
    },
  });
  await logChange(tx, "sesi", created.id);
  return { idempotencyKey: write.idempotencyKey, table: "sesi", status: "applied", record: sesiToRecord(created) };
}

async function applyAbsensi(tx: Tx, write: Extract<PushWrite, { table: "absensi" }>): Promise<WriteResult> {
  const rec = write.record;

  // The device may still use its own session ID after the server merged it into another one.
  const sesi =
    (await tx.sesi.findUnique({ where: { id: rec.sesiId } })) ??
    (await tx.sesiAlias.findUnique({ where: { aliasId: rec.sesiId }, include: { sesi: true } }))?.sesi;
  if (!sesi) return rejected(write, "Sesi belum ada di server");

  const santri = await tx.santri.findUnique({ where: { id: rec.santriId } });
  if (!santri) return rejected(write, "Santri tidak dikenal");

  const data = {
    status: rec.status,
    keterangan: rec.keterangan ?? null,
    markedBy: rec.markedBy,
    markedAt: new Date(rec.markedAt),
    clientId: rec.clientId,
    idempotencyKey: rec.idempotencyKey,
    updatedAt: new Date(rec.updatedAt),
    deleted: rec.deleted,
  };

  // One mark per santri per session: (sesiId, santriId) is the identity, whatever ID the device chose.
  const existing = await tx.absensi.findUnique({
    where: { sesiId_santriId: { sesiId: sesi.id, santriId: rec.santriId } },
  });

  if (!existing) {
    const created = await tx.absensi.create({
      data: { ...data, id: rec.id, sesiId: sesi.id, santriId: rec.santriId, version: 1, conflict: false },
    });
    await logChange(tx, "absensi", created.id);
    return { idempotencyKey: write.idempotencyKey, table: "absensi", status: "applied", record: absensiToRecord(created) };
  }

  // Concurrent: the device had not seen the current server version, and it was another device that wrote it.
  const concurrent = write.baseVersion !== existing.version && existing.clientId !== rec.clientId;
  const sameValue =
    existing.status === rec.status &&
    (existing.keterangan ?? null) === (rec.keterangan ?? null) &&
    existing.deleted === rec.deleted;

  let status: "applied" | "conflict" = "applied";
  let update: Prisma.AbsensiUpdateInput;

  if (!concurrent || sameValue) {
    // Normal save (or both devices agree): take it, and clear any old conflict.
    update = { ...data, version: existing.version + 1, conflict: false };
  } else if (rec.updatedAt >= existing.updatedAt.getTime()) {
    // Last write wins, but both devices get a conflict badge instead of a silent overwrite.
    status = "conflict";
    update = { ...data, version: existing.version + 1, conflict: true };
  } else {
    // The server's mark is newer: keep it, and flag the conflict.
    status = "conflict";
    update = { version: existing.version + 1, conflict: true };
  }

  const saved = await tx.absensi.update({ where: { id: existing.id }, data: update });
  await logChange(tx, "absensi", saved.id);
  return { idempotencyKey: write.idempotencyKey, table: "absensi", status, record: absensiToRecord(saved) };
}

/** Changes after `cursor`, oldest first, one entry per row (its latest state). */
export async function pullChanges(prisma: PrismaClient, cursor: number, limit: number): Promise<PullResponse> {
  const logs = await prisma.changeLog.findMany({
    where: { seq: { gt: BigInt(cursor) } },
    orderBy: { seq: "asc" },
    take: limit,
  });
  if (logs.length === 0) return { records: [], cursor, hasMore: false };

  // Keep each row once, at the position of its last change in this page.
  const lastSeq = new Map<string, { table: PulledTable; recordId: string; seq: bigint }>();
  for (const log of logs) {
    lastSeq.set(`${log.table}:${log.recordId}`, { table: log.table as PulledTable, recordId: log.recordId, seq: log.seq });
  }
  const ordered = [...lastSeq.values()].sort((a, b) => (a.seq < b.seq ? -1 : 1));

  const idsBy = (table: PulledTable) => ordered.filter((e) => e.table === table).map((e) => e.recordId);
  const where = (table: PulledTable) => ({ where: { id: { in: idsBy(table) } } });
  const [jenjang, kelas, rombel, santri, jenisSesi, sesi, absensi] = await Promise.all([
    prisma.jenjang.findMany(where("jenjang")),
    prisma.kelas.findMany(where("kelas")),
    prisma.rombel.findMany(where("rombel")),
    prisma.santri.findMany(where("santri")),
    prisma.jenisSesi.findMany(where("jenisSesi")),
    prisma.sesi.findMany(where("sesi")),
    prisma.absensi.findMany(where("absensi")),
  ]);

  const rows = new Map<string, PulledRecord>();
  const add = <T extends { id: string }>(table: PulledTable, list: T[], map: (r: T) => PulledRecord) =>
    list.forEach((r) => rows.set(`${table}:${r.id}`, map(r)));
  add("jenjang", jenjang, toPulled.jenjang);
  add("kelas", kelas, toPulled.kelas);
  add("rombel", rombel, toPulled.rombel);
  add("santri", santri, toPulled.santri);
  add("jenisSesi", jenisSesi, toPulled.jenisSesi);
  add("sesi", sesi, toPulled.sesi);
  add("absensi", absensi, toPulled.absensi);

  const records = ordered
    .map((e) => rows.get(`${e.table}:${e.recordId}`))
    .filter((r): r is PulledRecord => r !== undefined);

  return { records, cursor: Number(logs[logs.length - 1].seq), hasMore: logs.length === limit };
}
