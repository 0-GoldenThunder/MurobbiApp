import { v5 as uuidv5 } from "uuid";

import type { Jenjang, JenisSesi, Kelas, Rombel, Santri } from "@/lib/domain/absensi";

/**
 * Demo master data shared by the device and the server seed.
 * IDs are fixed (UUID v5 from a name), so a phone that seeded itself offline and a server
 * seeded with `npm run db:seed` agree on every santri, rombel and lesson period.
 * Replaced by the Excel import in step 3.
 */
const NAMESPACE = "6f1d2b8e-3c1a-4c55-9a59-6d3f0b9a7e21";
const id = (name: string) => uuidv5(name, NAMESPACE);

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

/** A fixed timestamp, so seeding twice never makes the demo data look "changed". */
const SEEDED_AT = Date.UTC(2026, 0, 1);

export interface SeedData {
  jenjang: Jenjang[];
  kelas: Kelas[];
  rombel: Rombel[];
  santri: Santri[];
  jenisSesi: JenisSesi[];
}

export function demoSeedData(): SeedData {
  const base = { updatedAt: SEEDED_AT, deleted: false };
  const jenjangId = id("jenjang:SMP");
  const kelasId = id("kelas:7");
  const rombel7A = id("rombel:7A");
  const rombel7B = id("rombel:7B");

  const santri = (names: string[], rombelId: string, jenisKelamin: "L" | "P", nisStart: number): Santri[] =>
    names.map((namaLengkap, i) => {
      const nis = String(nisStart + i);
      return { ...base, id: id(`santri:${nis}`), nis, namaLengkap, jenisKelamin, rombelId, aktif: true };
    });

  return {
    jenjang: [{ ...base, id: jenjangId, nama: "SMP" }],
    kelas: [{ ...base, id: kelasId, nama: "Kelas 7", jenjangId }],
    rombel: [
      { ...base, id: rombel7A, nama: "7A Putra", kelasId },
      { ...base, id: rombel7B, nama: "7B Putri", kelasId },
    ],
    santri: [...santri(NAMA_7A, rombel7A, "L", 25001), ...santri(NAMA_7B, rombel7B, "P", 25101)],
    jenisSesi: JAM.map(([jamMulai, jamSelesai], i) => ({
      ...base,
      id: id(`jam:${i + 1}`),
      nama: `Jam ke-${i + 1}`,
      urutan: i + 1,
      jamMulai,
      jamSelesai,
    })),
  };
}
