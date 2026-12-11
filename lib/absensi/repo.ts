import type { MurobbiDB } from "@/lib/db";
import { getClientId, newId } from "@/lib/db/ids";
import type { Absensi, Sesi, Status } from "@/lib/domain/absensi";

export interface SesiKey {
  tanggal: string;
  jenisSesiId: string;
  rombelId: string;
}

export function findSesi(db: MurobbiDB, key: SesiKey): Promise<Sesi | undefined> {
  return db.sesi
    .where("[tanggal+jenisSesiId+rombelId]")
    .equals([key.tanggal, key.jenisSesiId, key.rombelId])
    .first();
}

export interface MarkChange {
  santriId: string;
  status: Status;
  keterangan: string;
}

export interface SaveResult {
  sesiId: string;
  saved: number;
}

/**
 * Saves the changed marks of one session in a single device transaction:
 * creates the Sesi instance on first save, upserts one Absensi row per santri,
 * and queues every write in the outbox with its own idempotency key.
 *
 * The session row is only created when something is saved, so just browsing
 * dates and periods leaves no empty sessions behind.
 */
export async function saveMarking(
  db: MurobbiDB,
  key: SesiKey,
  changes: MarkChange[],
  markedBy: string,
): Promise<SaveResult> {
  const clientId = await getClientId(db);

  return db.transaction("rw", [db.sesi, db.absensi, db.outbox], async () => {
    const now = Date.now();
    let sesi = await findSesi(db, key);

    if (!sesi) {
      sesi = { id: newId(), ...key, guruId: markedBy, updatedAt: now, deleted: false };
      await db.sesi.add(sesi);
      await db.outbox.add({
        table: "sesi",
        recordId: sesi.id,
        op: "upsert",
        payload: sesi,
        idempotencyKey: newId(),
        baseVersion: null,
        createdAt: now,
        attempts: 0,
      });
    }

    if (changes.length === 0) return { sesiId: sesi.id, saved: 0 };

    const existing = await db.absensi.where("sesiId").equals(sesi.id).toArray();
    const bySantri = new Map(existing.map((row) => [row.santriId, row]));

    for (const change of changes) {
      const idempotencyKey = newId();
      const current = bySantri.get(change.santriId);
      const row: Absensi = {
        // Keep the row ID stable per (sesi, santri); only the idempotency key is new.
        id: current?.id ?? newId(),
        sesiId: sesi.id,
        santriId: change.santriId,
        status: change.status,
        keterangan: change.keterangan.trim() || undefined,
        markedBy,
        markedAt: now,
        clientId,
        idempotencyKey,
        updatedAt: now,
        deleted: false,
        // Keep the last server version; the user has now seen this mark, so drop the conflict badge.
        version: current?.version,
        conflict: false,
      };
      await db.absensi.put(row);
      await db.outbox.add({
        table: "absensi",
        recordId: row.id,
        op: "upsert",
        payload: row,
        idempotencyKey,
        baseVersion: current?.version ?? null,
        createdAt: now,
        attempts: 0,
      });
    }

    return { sesiId: sesi.id, saved: changes.length };
  });
}
