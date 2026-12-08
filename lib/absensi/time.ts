import type { JenisSesi } from "@/lib/domain/absensi";

/** Local date as "YYYY-MM-DD" (not UTC: a 06:30 WIB session must land on today). */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The lesson period running now, or the next one today, or the first one. */
export function currentJenisSesi(list: JenisSesi[], d = new Date()): JenisSesi | undefined {
  const sorted = [...list].sort((a, b) => a.urutan - b.urutan);
  const pad = (n: number) => String(n).padStart(2, "0");
  const now = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return (
    sorted.find((j) => j.jamMulai <= now && now < j.jamSelesai) ??
    sorted.find((j) => now < j.jamMulai) ??
    sorted[0]
  );
}
