import type { MurobbiDB } from "@/lib/db";
import { demoSeedData } from "@/lib/domain/seed-data";

/**
 * Fills an empty device with the demo master data (same IDs as the server seed).
 * Only used when the device has no master data and could not get any from the server.
 */
export async function seedIfEmpty(db: MurobbiDB): Promise<void> {
  const data = demoSeedData();
  await db.transaction("rw", [db.jenjang, db.kelas, db.rombel, db.santri, db.jenisSesi], async () => {
    // Checked inside the transaction so two tabs can't both seed.
    if ((await db.rombel.count()) > 0) return;
    await db.jenjang.bulkPut(data.jenjang);
    await db.kelas.bulkPut(data.kelas);
    await db.rombel.bulkPut(data.rombel);
    await db.santri.bulkPut(data.santri);
    await db.jenisSesi.bulkPut(data.jenisSesi);
  });
}
