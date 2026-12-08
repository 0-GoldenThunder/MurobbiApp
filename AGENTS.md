# Laboratory — Project Memory

> Working notes for this folder. Read this first, then the linked docs.
> Last updated: 2026-12-08

## Active project

**Student / santri attendance system — web + Android.**
Full research, shortlist, and architecture options: [`attendance-system-research.md`](./attendance-system-research.md)
Build blueprint (eSantri-Web mapped onto our stack): [`murobbi-blueprint.md`](./murobbi-blueprint.md)

Status: **research done, decisions locked, NO CODE WRITTEN YET.** Do not start building
until the user explicitly asks.

## Locked decisions

- **Main reference: `aiprojek/eSantri-Web`.** Take its concept, module layout, sync design and
  Absensi features under the MurobbiApp brand. Do NOT copy its marking flow: it pre-fills
  everyone as hadir, which breaks design rule 2.
- **Open source, GPL-3.0** (required because we may adapt eSantri-Web code). Credit eSantri-Web
  and keep its copyright notice at the top of any adapted file.
- **Scope v1: attendance only.** Other eSantri modules (Tahfizh, Rapor, ...) come later.
- **Scope: single school.** No multi-tenancy, no `org_id`, no Postgres RLS.
- **Offline marking is required.** Local-first is mandatory: IndexedDB (Dexie) is the
  source of truth on the device, the server is a sync target.
- **Stack:**
  - Web/admin + teacher app: Next.js 16 + shadcn/ui, single codebase
  - Local store: Dexie/IndexedDB + outbox queue
  - Android: TWA (Bubblewrap) wrap of the same PWA → Play Store
  - API: NestJS (or Next route handlers if the team is small) + Postgres 16 + Prisma
  - Jobs: `pg-boss` (Postgres-based) — not Redis/BullMQ, one less service
  - Notifications: Telegram bot or WhatsApp Cloud API to wali
- **Attendance statuses:** `hadir | sakit | izin | alpa | terlambat`
- **Notif on absence only**, never on presence.

## Design rules (non-negotiable)

1. Attendance attaches to a **session instance** (date + period + class), never a bare date.
2. **Never auto-mark present.** Unmarked is a real stored state, not "present".
3. Every write carries a **client-generated UUID + idempotency key** (safe offline replay).
4. Sync **in the foreground** (on save, on app focus, on reconnect) — not via the
   Background Sync API, which is unreliable on Android WebView/iOS.
5. Conflicts: last-write-wins per session, but surface a conflict badge instead of
   silently overwriting.

## Reference repos (what to borrow from each)

- `aiprojek/eSantri-Web` — local-first/offline-first PWA in the same domain (Dexie + PWA + Tauri, cloud sync)
- `husenEF/classsync` — the marking UX: nothing pre-marked, H/S/I/A, "mark the rest present" fills only unmarked, "12 marked / 3 unsaved" counter
- `azmifauzan/santriq` — QR absensi, Telegram wali notifications, magic-link wali portal, izin approval flow
- `cipansor/cipansor` — Apache-2.0 full-stack reference (Next 16 + Prisma + Postgres, real yayasan, `docs/MOBILE_API.md`)
- `biprodas/school-erp` — MIT architecture reference (NestJS modular monolith, migrations/seeders, Swagger)
- `frappe/education` — proven domain model (Student, Student Group, Course Schedule, Student Attendance, Student Leave Application)
- `Pankaj-Meharchandani/Lectro` — Android UI patterns (per-subject % cards, red/amber/green thresholds)

## Licensing constraints

- **GPL-3.0** — `Lectro`, `frappe/education`, `aiprojek/eSantri-Web`: copyleft. MurobbiApp is
  GPL-3.0 too, so adapting their code is allowed with attribution.
- **No license** — `Yogndrr/MERN-School-Management-System`, `ictinnovations/ICTSchool`,
  `husenEF/classsync`: reference only, do not copy code into the product.
- **Safe to reuse** — `biprodas/school-erp` (MIT), `azmifauzan/santriq` (MIT),
  `cipansor/cipansor` (Apache-2.0), `AhmadMuzayyin/digitren` (MIT).

## Open questions

- Telegram or WhatsApp for wali notifications? (WhatsApp has per-message cost + template approval)
- Who marks attendance: teacher per class, or a single wali kelas per day?
- Does the school already have student data (Excel export) to import?

## Next step (when approved)

Build the marking screen first — 3 states: unmarked → marked → unsaved. It is the riskiest
UX and it validates the schema. Do not scaffold the whole app before that works.
