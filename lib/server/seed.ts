import type { PrismaClient } from "@/lib/generated/prisma/client";
import { demoSeedData } from "@/lib/domain/seed-data";

/** Writes the demo master data (fixed IDs) and logs new rows so devices pull them. Safe to re-run. */
export async function seedDemo(prisma: PrismaClient): Promise<number> {
  const data = demoSeedData();
  const at = (ms: number) => new Date(ms);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(${7_201_501})::text`;
    let created = 0;
    const log = async (table: string, recordId: string) => {
      created++;
      await tx.changeLog.create({ data: { table, recordId } });
    };

    for (const j of data.jenjang) {
      if (await tx.jenjang.findUnique({ where: { id: j.id } })) continue;
      await tx.jenjang.create({ data: { id: j.id, nama: j.nama, updatedAt: at(j.updatedAt) } });
      await log("jenjang", j.id);
    }
    for (const k of data.kelas) {
      if (await tx.kelas.findUnique({ where: { id: k.id } })) continue;
      await tx.kelas.create({ data: { id: k.id, nama: k.nama, jenjangId: k.jenjangId, updatedAt: at(k.updatedAt) } });
      await log("kelas", k.id);
    }
    for (const r of data.rombel) {
      if (await tx.rombel.findUnique({ where: { id: r.id } })) continue;
      await tx.rombel.create({ data: { id: r.id, nama: r.nama, kelasId: r.kelasId, updatedAt: at(r.updatedAt) } });
      await log("rombel", r.id);
    }
    for (const s of data.santri) {
      if (await tx.santri.findUnique({ where: { id: s.id } })) continue;
      await tx.santri.create({
        data: {
          id: s.id,
          nis: s.nis,
          namaLengkap: s.namaLengkap,
          jenisKelamin: s.jenisKelamin,
          rombelId: s.rombelId,
          aktif: s.aktif,
          updatedAt: at(s.updatedAt),
        },
      });
      await log("santri", s.id);
    }
    for (const j of data.jenisSesi) {
      if (await tx.jenisSesi.findUnique({ where: { id: j.id } })) continue;
      await tx.jenisSesi.create({
        data: {
          id: j.id,
          nama: j.nama,
          urutan: j.urutan,
          jamMulai: j.jamMulai,
          jamSelesai: j.jamSelesai,
          updatedAt: at(j.updatedAt),
        },
      });
      await log("jenisSesi", j.id);
    }
    return created;
  });
}
