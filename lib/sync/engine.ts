import type { MurobbiDB } from "@/lib/db";
import { getClientId } from "@/lib/db/ids";
import type { Absensi, OutboxEntry, Sesi } from "@/lib/domain/absensi";
import {
  MAX_PUSH_WRITES,
  type AbsensiRecord,
  type PulledRecord,
  type PullResponse,
  type PushRequest,
  type PushResponse,
  type PushWrite,
  type SesiRecord,
  type WriteResult,
} from "@/lib/sync/protocol";

/**
 * Device side of sync. Runs in the foreground only (on save, app focus, reconnect, and a slow
 * timer while the app is visible), never through the Background Sync API.
 *
 * 1. Push the outbox in order. Each write carries its idempotency key, so a push that is cut
 *    off and sent again is applied once.
 * 2. Pull changes after the saved cursor. A pulled row never overwrites a local change that is
 *    still waiting in the outbox; the push answer for that change decides.
 */

export interface SyncTransport {
  push(req: PushRequest): Promise<PushResponse>;
  pull(cursor: number, limit: number): Promise<PullResponse>;
}

export const httpTransport: SyncTransport = {
  async push(req) {
    const res = await fetch("/api/sync/push", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
    });
    if (!res.ok) throw new Error(`Push gagal (${res.status})`);
    return res.json();
  },
  async pull(cursor, limit) {
    const res = await fetch(`/api/sync/pull?cursor=${cursor}&limit=${limit}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Pull gagal (${res.status})`);
    return res.json();
  },
};

export interface SyncResult {
  pushed: number;
  pulled: number;
  rejected: number;
  conflicts: number;
  error?: string;
}

const PULL_LIMIT = 200;
const CURSOR_KEY = "pullCursor";

const running = new WeakMap<MurobbiDB, Promise<SyncResult>>();

/** Runs one sync. If one is already running for this device DB, returns that one. */
export function syncNow(db: MurobbiDB, transport: SyncTransport = httpTransport): Promise<SyncResult> {
  const current = running.get(db);
  if (current) return current;
  const run = runSync(db, transport).finally(() => running.delete(db));
  running.set(db, run);
  return run;
}

async function runSync(db: MurobbiDB, transport: SyncTransport): Promise<SyncResult> {
  const result: SyncResult = { pushed: 0, pulled: 0, rejected: 0, conflicts: 0 };
  const clientId = await getClientId(db);

  // 1. Push.
  for (;;) {
    const batch = await db.outbox
      .orderBy("seq")
      .filter((e) => !e.rejected)
      .limit(MAX_PUSH_WRITES)
      .toArray();
    if (batch.length === 0) break;

    let response: PushResponse;
    try {
      response = await transport.push({ clientId, writes: batch.map(toWrite) });
    } catch (err) {
      await noteFailedAttempt(db, batch, err);
      return { ...result, error: errorText(err) };
    }
    const counts = await applyPushResults(db, batch, response.results);
    result.pushed += counts.applied;
    result.rejected += counts.rejected;
    result.conflicts += counts.conflicts;
    if (batch.length < MAX_PUSH_WRITES) break;
  }

  // 2. Pull.
  let cursor = Number((await db.meta.get(CURSOR_KEY))?.value ?? 0);
  for (;;) {
    let page: PullResponse;
    try {
      page = await transport.pull(cursor, PULL_LIMIT);
    } catch (err) {
      return { ...result, error: errorText(err) };
    }
    await applyPulled(db, page.records, page.cursor);
    result.pulled += page.records.length;
    cursor = page.cursor;
    if (!page.hasMore) break;
  }

  return result;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

function toWrite(entry: OutboxEntry): PushWrite {
  const base = { idempotencyKey: entry.idempotencyKey, op: "upsert" as const, baseVersion: entry.baseVersion };
  return entry.table === "sesi"
    ? { ...base, table: "sesi", record: entry.payload as SesiRecord }
    : { ...base, table: "absensi", record: entry.payload as AbsensiRecord };
}

async function noteFailedAttempt(db: MurobbiDB, batch: OutboxEntry[], err: unknown) {
  const lastError = errorText(err);
  await db.transaction("rw", db.outbox, async () => {
    for (const e of batch) await db.outbox.update(e.seq!, { attempts: e.attempts + 1, lastError });
  });
}

/** Stores a mark from the server. (sesiId, santriId) is the identity; the server's row ID wins. */
async function putAbsensiFromServer(db: MurobbiDB, rec: AbsensiRecord) {
  const local = await db.absensi.where("[sesiId+santriId]").equals([rec.sesiId, rec.santriId]).first();
  if (local && local.id !== rec.id) await db.absensi.delete(local.id);
  await db.absensi.put(rec as Absensi);
}

/**
 * The server merged our session into one another device made first. Move our marks to that
 * session. If both sessions hold a mark for the same santri, keep ours when it is still waiting
 * to be pushed (the server decides when it arrives), otherwise keep the server's.
 */
async function remapSesi(db: MurobbiDB, oldId: string, canonical: SesiRecord, pending: Set<string>) {
  if (oldId === canonical.id) return;
  const ours = await db.absensi.where("sesiId").equals(oldId).toArray();
  await db.sesi.delete(oldId);
  await db.sesi.put(canonical as Sesi);
  for (const row of ours) {
    const theirs = await db.absensi.where("[sesiId+santriId]").equals([canonical.id, row.santriId]).first();
    await db.absensi.delete(row.id);
    if (theirs && !pending.has(row.id)) continue;
    if (theirs) await db.absensi.delete(theirs.id);
    await db.absensi.put({ ...row, sesiId: canonical.id });
  }
}

async function pendingRecordIds(db: MurobbiDB): Promise<Set<string>> {
  const entries = await db.outbox.toArray();
  return new Set(entries.map((e) => e.recordId));
}

async function applyPushResults(db: MurobbiDB, batch: OutboxEntry[], results: WriteResult[]) {
  const counts = { applied: 0, rejected: 0, conflicts: 0 };
  const byKey = new Map(results.map((r) => [r.idempotencyKey, r]));

  await db.transaction("rw", [db.sesi, db.absensi, db.outbox], async () => {
    for (const entry of batch) {
      const res = byKey.get(entry.idempotencyKey);
      if (!res) continue; // not answered: stays in the outbox for the next sync

      if (res.status === "rejected") {
        counts.rejected++;
        await db.outbox.update(entry.seq!, { rejected: true, lastError: res.error });
        continue;
      }

      await db.outbox.delete(entry.seq!);
      counts.applied++;
      const pending = await pendingRecordIds(db);

      if (res.table === "sesi") {
        if (res.status === "merged") await remapSesi(db, entry.recordId, res.record, pending);
        else if (!pending.has(res.record.id)) await db.sesi.put(res.record as Sesi);
        continue;
      }

      if (res.status === "conflict") counts.conflicts++;
      // A newer local change for this mark is still queued: it will be pushed next and answered then.
      if (pending.has(res.record.id) || pending.has(entry.recordId)) continue;
      await putAbsensiFromServer(db, res.record);
    }
  });
  return counts;
}

async function applyPulled(db: MurobbiDB, records: PulledRecord[], cursor: number) {
  await db.transaction(
    "rw",
    [db.jenjang, db.kelas, db.rombel, db.santri, db.jenisSesi, db.sesi, db.absensi, db.outbox, db.meta],
    async () => {
      const pending = await pendingRecordIds(db);
      for (const { table, record } of records) {
        switch (table) {
          case "jenjang":
            await db.jenjang.put(record);
            break;
          case "kelas":
            await db.kelas.put(record);
            break;
          case "rombel":
            await db.rombel.put(record);
            break;
          case "santri":
            await db.santri.put(record);
            break;
          case "jenisSesi":
            await db.jenisSesi.put(record);
            break;
          case "sesi": {
            const sameKey = await db.sesi
              .where("[tanggal+jenisSesiId+rombelId]")
              .equals([record.tanggal, record.jenisSesiId, record.rombelId])
              .first();
            if (sameKey && sameKey.id !== record.id) {
              // Our own copy of this session is not on the server yet: the push will merge it.
              if (pending.has(sameKey.id)) break;
              await remapSesi(db, sameKey.id, record, pending);
              break;
            }
            await db.sesi.put(record as Sesi);
            break;
          }
          case "absensi": {
            const local = await db.absensi.where("[sesiId+santriId]").equals([record.sesiId, record.santriId]).first();
            if (pending.has(record.id) || (local && pending.has(local.id))) break;
            await putAbsensiFromServer(db, record);
            break;
          }
        }
      }
      await db.meta.put({ key: CURSOR_KEY, value: String(cursor) });
    },
  );
}
