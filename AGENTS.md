# Laboratory — Project Memory

> Working notes for this folder. Read this first, then the linked docs.
> Last updated: 2026-12-08

## Active project

**Student / santri attendance system — web + Android.**
Full research, shortlist, and architecture options: [`attendance-system-research.md`](./attendance-system-research.md)
Build blueprint (eSantri-Web mapped onto our stack): [`murobbi-blueprint.md`](./murobbi-blueprint.md)

Status: **build step 1 done** (marking screen, device-only, no server). Next: step 2 (outbox
sync + API) from `murobbi-blueprint.md` section 6, when the user asks.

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
  - Notifications: WhatsApp Cloud API to wali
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

## Answered questions (2026-12-08)

- Wali notifications: **WhatsApp** (per-message cost + template approval: plan for both).
- Who marks: **both** a guru per lesson session and the wali kelas once a day.
- Existing student data: **yes, Excel**, to import in step 3.
- Session types: **per lesson start** (jam pelajaran), modelled as `JenisSesi`.

## Working in this repo

- `npm run dev` / `npm run build` / `npm test` (vitest) / `npm run lint` / `npm run typecheck`.
- shadcn components are hand-written in `components/ui/` because `ui.shadcn.com` is blocked in
  the cloud environment; `components.json` is set up so the shadcn CLI works where it is reachable.
- Fonts are system fonts (no Google Fonts fetch), so the build works offline.

## Next step (when approved)

Step 2: outbox push/pull to an API (Next route handlers + Prisma + Postgres), idempotent upserts
keyed on `idempotencyKey`, unique `(tanggal, jenisSesiId, rombelId)` merge for sessions made
on two devices, conflict badge. See `murobbi-blueprint.md` section 6.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
