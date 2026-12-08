    User(id, username, nama, role: owner|admin|guru|viewer)

    JenisSesi(id, nama, jamMulai, jamSelesai)          -- KBM Pagi, Sholat Subuh, Halaqah Asrama...
    Sesi(id, tanggal, jenisSesiId, rombelId, guruId)   -- the session INSTANCE; attendance hangs here
        unique (tanggal, jenisSesiId, rombelId)
    Absensi(id, sesiId, santriId, status: H|S|I|A|T, keterangan?, markedBy, markedAt,
            clientId, idempotencyKey)
        unique (sesiId, santriId)
        no row = "belum diabsen" (unmarked); unmarked is never counted as hadir
    Izin(id, santriId, dari, sampai, jenis: S|I, alasan, disetujuiOleh?)  -- eSantri "Dispensasi"

    -- device only
    Outbox(id, table, recordId, op, payload, idempotencyKey, attempts, lastError)
    SyncState(key, cursor)

## 5. Folder layout (eSantri shape, Next.js form)

    app/
      (auth)/login/
      (app)/absensi/               -- pick rombel + sesi -> marking screen
      (app)/absensi/rekap/
      (app)/absensi/analitik/
      (app)/data/{santri,rombel,sesi}/
      api/sync/{push,pull}/route.ts
    components/
      absensi/                     -- MarkingSheet, StatusButtons, MarkedCounter, RekapTable...
      sync/                        -- SyncStatus, ConflictBadge, ConflictResolver
      ui/                          -- shadcn
    lib/
      db/                          -- Dexie schema (eSantri db.ts equivalent)
      sync/                        -- outbox, push, pull, cursor (eSantri recordStoreSync equivalent)
      domain/                      -- types + zod schemas per module
    prisma/schema.prisma
    jobs/notify-wali.ts            -- pg-boss worker

## 6. Build order (attendance first)

1. **Marking screen on Dexie only**, no server: unmarked -> marked -> unsaved, H/S/I/A/T,
   "tandai sisanya hadir", "12 ditandai / 3 belum disimpan" counter. Seed data in Dexie.
2. **Outbox + sync API**: push/pull route handlers, Prisma schema, idempotent upserts, conflict badge.
3. **Master data**: santri/rombel CRUD + Excel import (eSantri `AbsensiImportModal` idea).
4. **Rekap + analitik**: per santri/rombel %, at-risk list (eSantri `AtRiskSantriInfo`).
5. **Wali notification** on A (and optionally S/I/T) via pg-boss -> Telegram/WhatsApp.
6. **Izin/dispensasi** that auto-fills matching sessions as S/I.
7. **PWA + TWA** packaging for Play Store.
8. Later modules from eSantri (Tahfizh, Rapor, ...) only after attendance is live.

## 7. Still open

- Telegram or WhatsApp for wali notifications? whatsapp
- Who marks: guru per sesi, or wali kelas once per day? (Our `Sesi` model supports both.) both
- Existing student data (Excel) to import? yup
- Which eSantri session types does this pondok actually use, and are dorm (asrama)
  sessions per rombel or per kamar? per lesson start
  