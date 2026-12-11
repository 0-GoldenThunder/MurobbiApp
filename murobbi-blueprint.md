# MurobbiApp Blueprint: eSantri-Web structure, our stack, attendance only

Date: 2026-12-08
Status: blueprint. No code yet. Build starts only when the user asks.

## 1. Decisions behind this doc

- **Main reference:** `aiprojek/eSantri-Web` (GPL-3.0). We take its concept, module layout,
  sync design and Absensi feature set, under the MurobbiApp brand.
- **Open source.** License: **GPL-3.0**. This is required if any eSantri code is copied or
  adapted, so we pick it from day one. To do:
  - add a `LICENSE` file;
  - keep an eSantri credit in the README;
  - keep their copyright notice at the top of any file adapted from theirs.
- **Scope v1: attendance only.** eSantri has 30+ modules (Tahfizh, Rapor, Keuangan,
  Koperasi, PSB, ...). We build Absensi plus only the master data it needs.
- **Stack stays as locked in `AGENTS.md`:** Next.js 16 + shadcn/ui PWA, Dexie, TWA for Android,
  Postgres + Prisma, pg-boss. eSantri uses React 18 + Vite + Tauri + Firebase/Supabase/D1.
  We port ideas and logic, not its build setup.

## 2. What eSantri-Web gives us (studied 2026-12-08)

| eSantri piece | Where | What we take |
|---|---|---|
| One component per module + subfolder | `components/Absensi.tsx`, `components/absensi/*` | Same feature-folder layout |
| Single Dexie DB + all types in one file | `db.ts`, `types.ts` | Same idea, but split types per module |
| Master data: Jenjang -> Kelas -> Rombel, Santri | `types.ts` | Same names (school vocabulary the users know) |
| Sessions: KBM Pagi, Sholat Subuh, Maghrib-Isya, Halaqah Asrama, Ekstrakurikuler | `absensiConstants.ts` | Pesantren session types, adapted into real session instances |
| Record-store sync engine | `services/recordStoreSync.ts`, `docs/sync-provider-contract.md` | Pending-ops queue merged per record, batched push, cursor-based pull, sync on focus/online, tombstones, `lastModified` LWW |
| Conflict UI | `components/sync/ConflictResolver.tsx` | Conflict badge + resolver |
| Absensi features | `components/absensi/*` | Input, Rekap, Analitik (at-risk santri), Dispensasi, Surat Peringatan, WA to wali, Excel import |
| Role matrix | `services/firebaseRolePolicy.ts` | Same owner/admin/staff/viewer split, trimmed |

## 3. Where we deliberately differ

| eSantri-Web | MurobbiApp | Why |
|---|---|---|
| Opens with everyone pre-filled `H` | Nothing pre-marked; unmarked is a stored state | Rule 2 |
| "Set Semua Hadir" overwrites every row | "Tandai sisanya hadir" fills **only unmarked** rows | Rule 2, classsync UX |
| Record keyed by `rombelId + tanggal`, `sesi` is an optional label | Record belongs to a `Sesi` instance (date + session type/period + rombel) | Rule 1 |
| Status `H/S/I/A` | `H/S/I/A/T` (hadir, sakit, izin, alpa, terlambat) | Locked statuses |
| Numeric IDs (`generateSyncSafeId`) | UUID v7 made on the device + idempotency key per write | Rule 3 |
| Polls every 5 s while open | Sync on save, focus, reconnect (+ light polling while open) | Rule 4 |
| 6 cloud providers, E2EE, Hub & Spoke files | One provider: our own API + Postgres | Single school, keep it small |
| Manual WhatsApp send from a modal | pg-boss job sends to wali automatically on absence | "Notify on absence only" |

## 4. v1 data model (attendance only)

Device (Dexie) and server (Prisma) share these shapes. Every row has
`id` (UUID), `updatedAt`, `deleted` (tombstone), `version`.

    Jenjang(id, nama)
    Kelas(id, nama, jenjangId)
    Rombel(id, nama, kelasId, waliKelasUserId)
    Santri(id, nis, namaLengkap, jenisKelamin, rombelId, aktif)
    Wali(id, santriId, nama, telegramChatId?, waPhone?)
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

1. **Marking screen on Dexie only** (done 2026-12-08).
2. **Outbox + sync API** (done 2026-12-11).
3. **Login + roles** (moved up: the sync API must not be public without it).
4. **Master data**: santri/rombel CRUD + Excel import (eSantri `AbsensiImportModal` idea).
5. **Rekap + analitik**: per santri/rombel %, at-risk list (eSantri `AtRiskSantriInfo`).
6. **Wali notification** on A (and optionally S/I/T) via pg-boss -> Telegram/WhatsApp.
7. **Izin/dispensasi** that auto-fills matching sessions as S/I.
8. **PWA + TWA** packaging for Play Store.
9. Later modules from eSantri (Tahfizh, Rapor, ...) only after attendance is live.

## 7. Answers (2026-12-08)

- Wali notifications: WhatsApp.
- Who marks: both, guru per lesson session and wali kelas once a day.
- Existing student data: yes, Excel.
- Sessions: per lesson start (`JenisSesi` = jam pelajaran).

## 8. Step 1 status (done 2026-12-08)

- `/absensi`: pick date + rombel + jam pelajaran, mark H/S/I/A/T, "Sisanya hadir" fills only
  unmarked rows, counter "ditandai / belum disimpan / belum diabsen", save to Dexie.
- Save is one Dexie transaction: Sesi created on first save, Absensi upserted with a stable
  row ID and a new idempotency key, every write queued in `outbox`.
- Rendered only in the browser (`use(browser())`): the data, date and clock are on the device.
- Known gaps for later steps: no login yet (`markedBy` is `guru-demo`); unsaved on-screen
  choices are lost if the phone kills the tab (a warning is shown on leave); no un-marking
  of a saved row; seed data instead of import.

## 9. Step 2 status (done 2026-12-11)

- Postgres 16 + Prisma 7 schema (`prisma/schema.prisma`): master data, `sesi` unique on
  (tanggal, jenisSesiId, rombelId), `absensi` unique on (sesiId, santriId) with `version` and
  `conflict`, `sesi_alias`, `applied_write` (idempotency), `change_log` (pull cursor).
- `POST /api/sync/push`: each write applied once by idempotency key. Same session made on two
  phones -> merged, the second ID kept as an alias. Same mark changed on two phones without
  seeing each other -> newest `updatedAt` wins, `conflict = true` on server and both phones,
  cleared when someone saves the mark again ("Sudah benar" button). Bad data -> rejected,
  kept on the phone, not resent.
- `GET /api/sync/pull?cursor=`: change feed; one advisory lock on all writes so the cursor never
  skips a late commit. A pulled row never overwrites a change still queued on the phone.
- Phone syncs on open, after save, on focus/visible, on reconnect, and every 60 s while visible.
- Demo master data has fixed IDs (`lib/domain/seed-data.ts`), shared by phone and server seed.
- Tests: `lib/sync/sync.db.test.ts` runs two simulated phones against real Postgres.
- Known gaps: **no auth on the API**; no un-marking/deleting; rejected writes only shown as a
  count (no review screen); last-write-wins trusts the phone clock; pull sends full history to a
  new phone (fine for one school, revisit per semester).
