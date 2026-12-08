import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { MurobbiDB } from "@/lib/db";
import { findSesi, saveMarking } from "./repo";

const key = { tanggal: "2026-12-08", jenisSesiId: "jam-1", rombelId: "7a" };
let db: MurobbiDB;

beforeEach(() => {
  db = new MurobbiDB(`test-${Math.random()}`);
});
afterEach(async () => {
  await db.delete();
});

describe("saveMarking", () => {
  it("creates the session instance on first save and queues every write", async () => {
    expect(await findSesi(db, key)).toBeUndefined();

    const result = await saveMarking(
      db,
      key,
      [
        { santriId: "s1", status: "H", keterangan: "" },
        { santriId: "s2", status: "S", keterangan: " demam " },
      ],
      "guru-1",
    );

    const sesi = await findSesi(db, key);
    expect(sesi?.id).toBe(result.sesiId);
    const rows = await db.absensi.where("sesiId").equals(result.sesiId).toArray();
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.santriId === "s2")?.keterangan).toBe("demam");
    expect(rows.find((r) => r.santriId === "s1")?.keterangan).toBeUndefined();

    const outbox = await db.outbox.orderBy("seq").toArray();
    expect(outbox.map((o) => o.table)).toEqual(["sesi", "absensi", "absensi"]);
    // Every queued write has its own idempotency key, and the device ID is stamped on each mark.
    expect(new Set(outbox.map((o) => o.idempotencyKey)).size).toBe(3);
    expect(new Set(rows.map((r) => r.clientId)).size).toBe(1);
  });

  it("re-saving a santri keeps the row ID, changes the idempotency key, and reuses the session", async () => {
    await saveMarking(db, key, [{ santriId: "s1", status: "A", keterangan: "" }], "guru-1");
    const first = await db.absensi.toArray();

    await saveMarking(db, key, [{ santriId: "s1", status: "S", keterangan: "surat dokter" }], "guru-1");
    const second = await db.absensi.toArray();

    expect(await db.sesi.count()).toBe(1);
    expect(second).toHaveLength(1);
    expect(second[0].id).toBe(first[0].id);
    expect(second[0].status).toBe("S");
    expect(second[0].idempotencyKey).not.toBe(first[0].idempotencyKey);
    expect(await db.outbox.count()).toBe(3); // sesi + two absensi writes
  });

  it("keeps sessions for different periods separate", async () => {
    await saveMarking(db, key, [{ santriId: "s1", status: "H", keterangan: "" }], "guru-1");
    await saveMarking(db, { ...key, jenisSesiId: "jam-2" }, [{ santriId: "s1", status: "T", keterangan: "" }], "guru-1");
    expect(await db.sesi.count()).toBe(2);
    expect(await db.absensi.count()).toBe(2);
  });
});
