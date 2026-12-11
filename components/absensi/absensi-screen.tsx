"use client";

import { use, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCheck, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { MarkingSheet } from "@/components/absensi/marking-sheet";
import { SyncStatus } from "@/components/sync/sync-status";
import { useSync } from "@/components/sync/use-sync";
import {
  changedDrafts,
  countRows,
  markRestHadir,
  pruneSaved,
  setKeterangan,
  tapStatus,
  type DraftMap,
  type SavedMap,
} from "@/lib/absensi/marking";
import { findSesi, saveMarking } from "@/lib/absensi/repo";
import { currentJenisSesi, localDate } from "@/lib/absensi/time";
import { getDb } from "@/lib/db";
import { seedIfEmpty } from "@/lib/db/seed";

// TODO(auth): replace with the signed-in guru once login exists.
const CURRENT_USER = "guru-demo";

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function AbsensiScreen() {
  // Everything here lives on the device (IndexedDB, local date and clock), so never render on the server.
  use(browser("Attendance data is stored on the device in IndexedDB."));
  const db = getDb();
  const online = useOnline();
  const [seeded, setSeeded] = useState(false);

  // First sync gets the roster from the server. Only if that fails on an empty phone
  // (no server yet, or offline on first use) does the phone fill itself with the demo data.
  const sync = useSync(db, () => {
    void seedIfEmpty(db).then(() => setSeeded(true));
  });

  const rombelList = useLiveQuery(() => db.rombel.filter((r) => !r.deleted).sortBy("nama"), [seeded]);
  const jenisSesiList = useLiveQuery(() => db.jenisSesi.orderBy("urutan").toArray(), [seeded]);

  const [tanggal, setTanggal] = useState(() => localDate());
  const [chosenRombelId, setRombelId] = useState("");
  const [chosenJenisSesiId, setJenisSesiId] = useState("");
  const [drafts, setDrafts] = useState<DraftMap>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Until the user picks, default to the first rombel and the lesson period running now.
  const rombelId = chosenRombelId || rombelList?.[0]?.id || "";
  const jenisSesiId = chosenJenisSesiId || (jenisSesiList && currentJenisSesi(jenisSesiList)?.id) || "";

  const santri = useLiveQuery(
    async () =>
      rombelId
        ? (await db.santri.where("rombelId").equals(rombelId).toArray())
            .filter((s) => s.aktif && !s.deleted)
            .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, "id"))
        : [],
    [rombelId],
  );

  const saved = useLiveQuery(async (): Promise<SavedMap> => {
    if (!rombelId || !jenisSesiId) return {};
    const sesi = await findSesi(db, { tanggal, jenisSesiId, rombelId });
    if (!sesi) return {};
    const rows = await db.absensi.where("sesiId").equals(sesi.id).toArray();
    return Object.fromEntries(
      rows
        .filter((r) => !r.deleted)
        .map((r) => [r.santriId, { status: r.status, keterangan: r.keterangan, conflict: r.conflict }]),
    );
  }, [tanggal, rombelId, jenisSesiId]);

  const outbox = useLiveQuery(async () => {
    const all = await db.outbox.toArray();
    const rejected = all.filter((e) => e.rejected).length;
    return { pending: all.length - rejected, rejected };
  }, []);

  const ids = useMemo(() => (santri ?? []).map((s) => s.id), [santri]);
  const savedMap = saved ?? {};
  const counts = countRows(ids, savedMap, drafts);
  const changes = changedDrafts(ids, savedMap, drafts);

  // When the saved rows change (after a save), drop on-screen choices that now match them.
  // Done during render, not in an effect, so the screen never flashes the old state.
  const [lastSaved, setLastSaved] = useState(saved);
  if (saved !== lastSaved) {
    setLastSaved(saved);
    if (saved) setDrafts(pruneSaved(drafts, saved));
  }

  // Warn before leaving the page with unsaved marks.
  useEffect(() => {
    if (changes.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [changes.length]);

  /** Switching class, date or period throws away on-screen changes, so ask first. */
  const changeSelection = (apply: () => void) => {
    if (changes.length > 0 && !window.confirm(`${changes.length} perubahan belum disimpan. Buang perubahan?`)) {
      return;
    }
    setDrafts({});
    setMessage(null);
    apply();
  };

  const handleSave = async () => {
    if (changes.length === 0) return;
    setSaving(true);
    try {
      const result = await saveMarking(db, { tanggal, jenisSesiId, rombelId }, changes, CURRENT_USER);
      // Drafts are dropped below once the saved rows match them, so there is no flash.
      setMessage(`${result.saved} absensi tersimpan di perangkat.`);
      void sync.run();
    } catch (err) {
      console.error(err);
      setMessage("Gagal menyimpan. Coba lagi.");
    } finally {
      setSaving(false);
    }
  };

  /** "Sudah benar": save the mark unchanged, so the server knows it was checked and clears the conflict. */
  const handleConfirm = async (santriId: string) => {
    const mark = savedMap[santriId];
    if (!mark) return;
    await saveMarking(
      db,
      { tanggal, jenisSesiId, rombelId },
      [{ santriId, status: mark.status, keterangan: mark.keterangan ?? "" }],
      CURRENT_USER,
    );
    void sync.run();
  };

  const ready = santri !== undefined && saved !== undefined && rombelList !== undefined;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-3 pt-4 pb-40 sm:px-6">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Absensi</h1>
          <p className="text-sm text-muted-foreground">MurobbiApp</p>
        </div>
        <SyncStatus
          online={online}
          sync={sync}
          pending={outbox?.pending ?? 0}
          rejected={outbox?.rejected ?? 0}
          onSyncNow={() => void sync.run()}
        />
      </header>

      <section aria-label="Pilih sesi" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          Tanggal
          <Input
            type="date"
            value={tanggal}
            onChange={(e) => {
              const value = e.target.value;
              if (value) changeSelection(() => setTanggal(value));
            }}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Rombel
          <NativeSelect
            value={rombelId}
            onChange={(e) => {
              const value = e.target.value;
              changeSelection(() => setRombelId(value));
            }}
          >
            {rombelList?.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nama}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Jam pelajaran
          <NativeSelect
            value={jenisSesiId}
            onChange={(e) => {
              const value = e.target.value;
              changeSelection(() => setJenisSesiId(value));
            }}
          >
            {jenisSesiList?.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nama} ({j.jamMulai}–{j.jamSelesai})
              </option>
            ))}
          </NativeSelect>
        </label>
      </section>

      {!ready ? (
        <p className="py-10 text-center text-muted-foreground">Memuat…</p>
      ) : santri.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Tidak ada santri aktif di rombel ini.</p>
      ) : (
        <MarkingSheet
          santri={santri}
          saved={savedMap}
          drafts={drafts}
          onTap={(id, status) => {
            setMessage(null);
            setDrafts((d) => tapStatus(d, savedMap, id, status));
          }}
          onKeterangan={(id, text) => setDrafts((d) => setKeterangan(d, savedMap, id, text))}
          onConfirm={(id) => void handleConfirm(id)}
        />
      )}

      <footer className="fixed inset-x-0 bottom-0 border-t bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 px-3 py-3 sm:px-6">
          <p aria-live="polite" className="text-sm">
            <span className="font-semibold">{counts.ditandai}</span> ditandai ·{" "}
            <span className={counts.belumDisimpan ? "font-semibold text-amber-700" : ""}>
              {counts.belumDisimpan} belum disimpan
            </span>{" "}
            · <span className="text-muted-foreground">{counts.belumDiabsen} belum diabsen</span>
            {message && <span className="block text-emerald-700">{message}</span>}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              disabled={!ready || counts.belumDiabsen === 0}
              onClick={() => setDrafts((d) => markRestHadir(ids, savedMap, d))}
            >
              <CheckCheck /> Sisanya hadir ({counts.belumDiabsen})
            </Button>
            <Button disabled={!ready || saving || changes.length === 0} onClick={handleSave}>
              <Save /> {saving ? "Menyimpan…" : `Simpan (${changes.length})`}
            </Button>
          </div>
        </div>
      </footer>
    </main>
  );
}
