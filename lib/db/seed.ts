import type { MurobbiDB } from "@/lib/db";
import { newId } from "@/lib/db/ids";
import type { JenisSesi, Santri } from "@/lib/domain/absensi";

/**
 * Demo data for step 1 (no server, no master-data screens yet).
 * Replaced by the Excel import in step 3.
 */
const NAMA_7A = [
  "Ahmad Fauzi", "Muhammad Rizki", "Abdullah Hanif", "Fatih Al Ghifari", "Hasan Basri",
  "Ilham Maulana", "Khoirul Anam", "Luthfi Hakim", "Muhammad Iqbal", "Nur Hidayat",
  "Rafi Ramadhan", "Syahrul Ikhsan", "Umar Faruq", "Yusuf Habibi", "Zaki Mubarak",
];
const NAMA_7B = [
  "Aisyah Putri", "Bilqis Nur Azizah", "Fatimah Az Zahra", "Hafsah Rahmawati", "Khadijah Salsabila",
  "Maryam Ulfa", "Nabila Khairunnisa", "Qonita Zahira", "Ruqayyah Amalia", "Salma Hanifah",
  "Ummu Kultsum", "Zainab Mardhiyah",
];

const JAM: Array<[string, string]> = [
  ["07:00", "07:40"], ["07:40", "08:20"], ["08:20", "09:00"],
  ["09:15", "09:55"], ["09:55", "10:35"], ["10:35", "11:15"],
];

export async function seedIfEmpty(db: MurobbiDB): Promise<void> {
  if ((await db.rombel.count()) > 0) return;

  const now = Date.now();
  const base = { updatedAt: now, deleted: false };
  const jenjangId = newId();
  const kelasId = newId();
  const rombel7A = newId();
  const rombel7B = newId();

  const santri: Santri[] = [];
  const addSantri = (names: string[], rombelId: string, jk: "L" | "P", nisStart: number) =>
    names.forEach((namaLengkap, i) =>
      santri.push({
        ...base,
        id: newId(),
        nis: String(nisStart + i),
        namaLengkap,
        jenisKelamin: jk,
        rombelId,
        aktif: true,
      }),
    );
  addSantri(NAMA_7A, rombel7A, "L", 25001);
  addSantri(NAMA_7B, rombel7B, "P", 25101);

  const jenisSesi: JenisSesi[] = JAM.map(([jamMulai, jamSelesai], i) => ({
    ...base,
    id: newId(),
    nama: `Jam ke-${i + 1}`,
    urutan: i + 1,
    jamMulai,
    jamSelesai,
  }));

  await db.transaction("rw", [db.jenjang, db.kelas, db.rombel, db.santri, db.jenisSesi], async () => {
    // Re-check inside the transaction so two tabs can't both seed.
    if ((await db.rombel.count()) > 0) return;
    await db.jenjang.add({ ...base, id: jenjangId, nama: "SMP" });
    await db.kelas.add({ ...base, id: kelasId, nama: "Kelas 7", jenjangId });
    await db.rombel.bulkAdd([
      { ...base, id: rombel7A, nama: "7A Putra", kelasId },
      { ...base, id: rombel7B, nama: "7B Putri", kelasId },
    ]);
    await db.santri.bulkAdd(santri);
    await db.jenisSesi.bulkAdd(jenisSesi);
  });
}
