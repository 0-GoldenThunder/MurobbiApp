import { Suspense } from "react";
import type { Metadata } from "next";

import { AbsensiScreen } from "@/components/absensi/absensi-screen";

export const metadata: Metadata = { title: "Absensi · MurobbiApp" };

export default function AbsensiPage() {
  return (
    <Suspense fallback={<p className="py-16 text-center text-muted-foreground">Memuat…</p>}>
      <AbsensiScreen />
    </Suspense>
  );
}
