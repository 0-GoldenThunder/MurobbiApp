import "dotenv/config";
import "fake-indexeddb/auto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { saveMarking, findSesi } from "@/lib/absensi/repo";
import { MurobbiDB } from "@/lib/db";
import { seedIfEmpty } from "@/lib/db/seed";
import { demoSeedData } from "@/lib/domain/seed-data";
import type { PrismaClient } from "@/lib/generated/prisma/client";
import { createPrisma } from "@/lib/server/prisma";
import { seedDemo } from "@/lib/server/seed";
import { applyPush, pullChanges } from "@/lib/server/sync";
import { syncNow, type SyncTransport } from "@/lib/sync/engine";
import { pushRequest } from "@/lib/sync/protocol";

/**
 * Two simulated phones (separate fake IndexedDB databases) syncing through the real server
 * logic and a real Postgres. Runs only when TEST_DATABASE_URL is set (it wipes that database).
 */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("sync between two devices and Postgres", () => {
  let prisma: PrismaClient;
  let phoneA: MurobbiDB;
  let phoneB: MurobbiDB;
  const seed = demoSeedData();
  const santri = seed.santri.filter((s) => s.rombelId === seed.rombel[0].id);
  const key = { tanggal: "2026-12-08", jenisSesiId: seed.jenisSesi[0].id, rombelId: seed.rombel[0].id };

  /** In-process transport with a JSON round trip and the same validation as the route. */
  const transport = (opts: { dropPushAnswer?: boolean } = {}): SyncTransport => ({
    async push(req) {
      const parsed = pushRequest.parse(JSON.parse(JSON.stringify(req)));
      const results = await applyPush(prisma, parsed);
      if (opts.dropPushAnswer) throw new Error("connection lost after the server applied the push");
      return JSON.parse(JSON.stringify({ results }));
    },
    async pull(cursor, limit) {
      return JSON.parse(JSON.stringify(await pullChanges(prisma, cursor, limit)));
    },
  });

  const marksOf = async (db: MurobbiDB) => {
    const sesi = await findSesi(db, key);
    if (!sesi) return {};
    const rows = await db.absensi.where("sesiId").equals(sesi.id).toArray();
    return Object.fromEntries(rows.map((r) => [r.santriId, r]));
  };

  beforeAll(() => {
    prisma = createPrisma(url!);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      `TRUNCATE change_log, applied_write, absensi, sesi_alias, sesi, santri, rombel, kelas, jenjang, jenis_sesi RESTART IDENTITY CASCADE`,
    );
    await seedDemo(prisma);
    phoneA = new MurobbiDB(`phoneA-${Math.random()}`);
    phoneB = new MurobbiDB(`phoneB-${Math.random()}`);
  });
  afterEach(async () => {
    await phoneA.delete();
    await phoneB.delete();
  });

  it("a fresh phone gets the master data from the server", async () => {
    const res = await syncNow(phoneA, transport());
    expect(res.error).toBeUndefined();
    expect(await phoneA.santri.count()).toBe(seed.santri.length);
    expect(await phoneA.jenisSesi.count()).toBe(seed.jenisSesi.length);
  });

  it("marks saved on one phone reach the other phone", async () => {
    await seedIfEmpty(phoneA);
    await saveMarking(phoneA, key, [
      { santriId: santri[0].id, status: "A", keterangan: "" },
      { santriId: santri[1].id, status: "S", keterangan: "demam" },
    ], "guru-a");

    const res = await syncNow(phoneA, transport());
    expect(res).toMatchObject({ pushed: 3, rejected: 0, conflicts: 0 });
    expect(await phoneA.outbox.count()).toBe(0);
    expect((await marksOf(phoneA))[santri[0].id].version).toBe(1);

    await syncNow(phoneB, transport());
    const onB = await marksOf(phoneB);
    expect(onB[santri[0].id].status).toBe("A");
    expect(onB[santri[1].id].keterangan).toBe("demam");
    expect(onB[santri[2].id]).toBeUndefined(); // unmarked stays unmarked
  });

  it("a push sent twice (answer lost) is applied once", async () => {
    await seedIfEmpty(phoneA);
    await saveMarking(phoneA, key, [{ santriId: santri[0].id, status: "H", keterangan: "" }], "guru-a");

    const lost = await syncNow(phoneA, transport({ dropPushAnswer: true }));
    expect(lost.error).toMatch(/connection lost/);
    expect(await phoneA.outbox.count()).toBe(2); // still queued, attempts counted
    expect((await phoneA.outbox.toArray())[0].attempts).toBe(1);

    const retry = await syncNow(phoneA, transport());
    expect(retry.error).toBeUndefined();
    expect(await phoneA.outbox.count()).toBe(0);
    expect(await prisma.absensi.count()).toBe(1);
    expect(await prisma.sesi.count()).toBe(1);
    expect((await prisma.absensi.findFirstOrThrow()).version).toBe(1);
  });

  it("two phones create the same session offline: one session, conflict badge on both", async () => {
    await seedIfEmpty(phoneA);
    await seedIfEmpty(phoneB);
    // Both phones offline: each creates its own session row for the same lesson.
    await saveMarking(phoneA, key, [
      { santriId: santri[0].id, status: "A", keterangan: "" },
      { santriId: santri[1].id, status: "H", keterangan: "" },
    ], "guru-a");
    await new Promise((r) => setTimeout(r, 5)); // phone B saves a little later
    await saveMarking(phoneB, key, [
      { santriId: santri[0].id, status: "S", keterangan: "surat dokter" }, // disagrees with A
      { santriId: santri[2].id, status: "T", keterangan: "" },
    ], "wali-kelas-b");

    await syncNow(phoneA, transport());
    const resB = await syncNow(phoneB, transport());
    expect(resB.conflicts).toBe(1);
    await syncNow(phoneA, transport());

    // Server: one session, one mark per santri, the newest mark won and is flagged.
    expect(await prisma.sesi.count()).toBe(1);
    expect(await prisma.absensi.count()).toBe(3);
    const disputed = await prisma.absensi.findFirstOrThrow({ where: { santriId: santri[0].id } });
    expect(disputed).toMatchObject({ status: "S", conflict: true });

    // Both phones: same single session, same three marks, and the conflict badge.
    for (const phone of [phoneA, phoneB]) {
      expect(await phone.sesi.count()).toBe(1);
      const marks = await marksOf(phone);
      expect(Object.keys(marks)).toHaveLength(3);
      expect(marks[santri[0].id]).toMatchObject({ status: "S", conflict: true });
      expect(marks[santri[1].id].status).toBe("H");
      expect(marks[santri[2].id].status).toBe("T");
    }

    // Phone A looks again and confirms Alpa: the conflict clears everywhere.
    await saveMarking(phoneA, key, [{ santriId: santri[0].id, status: "A", keterangan: "" }], "guru-a");
    expect((await syncNow(phoneA, transport())).conflicts).toBe(0);
    await syncNow(phoneB, transport());
    for (const phone of [phoneA, phoneB]) {
      expect((await marksOf(phone))[santri[0].id]).toMatchObject({ status: "A", conflict: false });
    }
  });

  it("an older offline change loses to a newer one, but is flagged, not silently dropped", async () => {
    await seedIfEmpty(phoneA);
    await syncNow(phoneB, transport());
    // A marks first (older), B marks later (newer); B reaches the server first.
    await saveMarking(phoneA, key, [{ santriId: santri[0].id, status: "A", keterangan: "" }], "guru-a");
    await new Promise((r) => setTimeout(r, 5));
    await saveMarking(phoneB, key, [{ santriId: santri[0].id, status: "I", keterangan: "pulang" }], "wali-kelas-b");
    await syncNow(phoneB, transport());

    const resA = await syncNow(phoneA, transport());
    expect(resA.conflicts).toBe(1);
    expect((await marksOf(phoneA))[santri[0].id]).toMatchObject({ status: "I", conflict: true });
  });

  it("a write the server refuses is kept, marked rejected, and not sent again", async () => {
    await seedIfEmpty(phoneA);
    const stranger = "0190f4d1-0000-7000-8000-000000000000";
    await saveMarking(phoneA, key, [{ santriId: stranger, status: "H", keterangan: "" }], "guru-a");

    const res = await syncNow(phoneA, transport());
    expect(res.rejected).toBe(1);
    const [entry] = await phoneA.outbox.toArray();
    expect(entry).toMatchObject({ table: "absensi", rejected: true, lastError: "Santri tidak dikenal" });

    const again = await syncNow(phoneA, transport());
    expect(again).toMatchObject({ pushed: 0, rejected: 0 });
  });
});
