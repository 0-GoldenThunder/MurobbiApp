# Student Attendance System - Research & Architecture Plan

Status: research complete, architecture options drafted, decisions pending
Date: 2026-11-25
Final home: C:\Users\delig\Laboratory (write blocked while in Plan mode)

## 1. Goal

Find the best open-source UI/architecture on GitHub for a student/school attendance system
that serves web + Android, then define an architecture to build on.

"Best" = copy the design AND borrow the architecture.

## 2. Headline finding

No single repo is simultaneously great UI + web/Android + good architecture.
Recommendation: compose - UI from one, domain model from another, architecture from a third.
Do not fork a single repo wholesale.

## 3. Shortlist (verified via GitHub API, 2026-11-25)

### A. Full systems worth forking (web)

- frappe/education - 718 stars - Python/Frappe (ERPNext) - push 2026-11-23 - GPL-3.0 - no Android app (portal only)
- Yogndrr/MERN-School-Management-System - 649 stars - React + MUI + Redux + Express/Mongo - push 2026-06-07 - NO LICENSE (legally unusable)
- Premshaw23/Learnova - 96 stars - Next 15, React 19, shadcn, Framer, Firebase, Mongo, PWA, Vitest+Playwright - push 2026-11-13 - MIT - PWA only
- ictinnovations/ICTSchool - 73 stars - Laravel/Blade, SMS+voice, multi-branch - push 2026-11-25 - no license - mobile web
- biprodas/school-erp - 52 stars - Next 16 + shadcn/radix + TanStack + Recharts / NestJS 11 + Postgres RLS + Redis - push 2026-10-29 - MIT - web only

### B. Android UI references

- Pankaj-Meharchandani/Lectro - 36 stars - Kotlin, Compose + Material 3, GPL-3.0 - cleanest attendance UI: per-subject % cards, red/amber/green thresholds, goal slider
- MdFarhan0/Self-Attendance - 48 stars - Kotlin, M3 Expressive - student-side, "bunk" math
- WAHID-QANDIL/AttendanceHub - 6 stars - Kotlin, offline-first, QR + ML Kit + embedded Ktor - best offline/QR reference
- lambiengcode/cloudmate-classroom-flutter - 68 stars - Flutter (one codebase, web+Android) - MIT, stale since 2023

### C. Production SIS - domain model only

GibbonEdu/core (644, active daily), OS4ED/openSIS-Classic (353, active), RosarioSIS.
Dated Bootstrap UI; proven attendance schemas.

## 4. What to copy from where

- UI/UX: Lectro (Android patterns) + LearnovA (web role dashboards).
- Domain model: Frappe Education doctypes - Student, Student Group, Course Schedule,
  Student Attendance, Student Leave Application, Student Attendance Tool (bulk marking).
- Architecture: biprodas/school-erp - NestJS modular monolith, TypeORM migrations/seeders,
  multi-tenancy via org_id + Postgres RLS, Redis, MinIO, Mailpit, Swagger, Joi env validation. MIT.

Key UX gap to exploit: every repo does "mark all present, then tap exceptions".
An absence-first flow ("who is NOT here" -> excuse code -> guardian notification) is where they are weak.

License warnings:
- GPL-3.0 (Lectro, Frappe Education): fine for self-hosted school software, bad for closed SaaS.
- No license (MERN school mgmt, ICTSchool): legally unusable as a base.

## 5. Architecture options

### Option 1 - Next.js PWA + NestJS (recommended)

    Next.js 16 (App Router) + shadcn/ui + TanStack Query/Table
      - Web: admin + teacher dashboard
      - PWA: installable, offline marking (Dexie/IndexedDB + outbox queue)
      - Android: TWA (Bubblewrap) -> Play Store, same codebase
            HTTPS/JSON
    NestJS 11 modular monolith
      - Auth (JWT + refresh), RBAC (admin/teacher/student/guardian)
      - Modules: orgs, academics, enrollment, timetable, attendance, leave, notify, reports
      - BullMQ workers (SMS/email/guardian alerts, nightly aggregates)
    Postgres 17 (org_id + RLS) + Redis + MinIO + OpenAPI/Swagger

Best UI ceiling, one codebase, offline on cheap Android phones. PWA is about 95% native feel.

### Option 2 - Two clients, one API

Next.js web (admin) + Kotlin Compose app (teachers, Room + WorkManager sync) on shared NestJS API.
Best UX/battery/camera/QR; about 2x work. Precedent: Frappe HR pairs Vue/Ionic PWA + native app.

### Option 3 - Single Flutter / Ionic codebase

One codebase -> web + Android + iOS store apps. Precedents: cloudmate-classroom-flutter (Flutter),
frappe/hrms/frontend (Ionic Vue + Vite + PWA + frappe-ui, 9k stars, active). Fastest to both
platforms, weakest web polish/SEO.

## 6. Data model

    Organization -> AcademicYear -> Class -> Section (Student Group)
    Student -- enrollment(class, section, year) -- Guardian
    Subject -> TimetableSlot -> SessionInstance(date, period, teacher)   <- attendance attaches HERE
    AttendanceRecord(session_id, student_id, status, marked_by, marked_at, source, client_uuid)
       status in: present, absent, late, excused, half_day
    StudentLeave(student_id, from, to, reason, approved_by)  <- auto-reconciles absences

Non-negotiables:
1. Attendance hangs off a session instance, never a bare date.
2. Every write carries a client-generated UUID + idempotency key (safe offline replay).
3. Sync = outbox + last-write-wins per session; conflicts surfaced to the teacher, never dropped.

## 7. Next steps

1. Clone biprodas/school-erp + frappe/education, run both, screenshot attendance screens side by side.
2. Build a 3-screen UI spike from Lectro's patterns (subject cards, % thresholds, bulk-mark sheet) in shadcn.
3. Lock the schema from Frappe Education doctypes before writing API code.

## 8. Open decisions

- Single school vs multi-tenant SaaS -> decides org_id + RLS from day one.
- Teachers must mark attendance offline? -> decides Option 1 vs Option 2.

## 9. eSantri / pesantren ecosystem review (added 2026-11-25)

Searched: esantri, e-santri, santri, pesantren, absensi santri, santri attendance.

- aiprojek/eSantri-Web - 3 stars - React 18 + TS + Tailwind + PWA + Tauri, Dexie/IndexedDB,
  Firebase cloud sync + WebDAV backup - active 2026-11-21 - GPL-3.0 (per README)
  BEST MATCH: local-first/offline-first architecture in this exact domain. Absensi per rombel
  and asrama, monthly %, wali portal, rapor, 8-role RBAC. Caveat: AI-Studio origin, GPL, tiny community.
- husenEF/classsync - 0 stars - React 19 + Vite + Tailwind 4 + Dexie, vitest + playwright - 2026-11-23 - no license
  BEST OFFLINE UX MODEL: nothing pre-marked on open, H/S/I/A buttons, "mark the rest present"
  only fills unmarked rows, save shows "12 marked / 3 unsaved". Offline-only by design.
- cipansor/cipansor - 5 stars - Next 16 + React 19 + Prisma 7 + Express 5 + Postgres 16 + Turbo - 2026-11-25 - Apache-2.0
  BEST LICENSED FULL-STACK REFERENCE: real yayasan (TK/SD IT/SMP IT/SMA Qur'an/pesantren),
  daily absensi with automatic follow-up, wali PWA API contract (docs/MOBILE_API.md), visual QA gallery.
- azmifauzan/santriq - 1 star - PHP/Laravel - MIT - active 2026-11-25
  BEST FEATURE REFERENCE: QR absensi, Telegram bot notifications to wali, magic-link wali portal,
  self-service izin/sakit with approval, per-santri and per-institution reports.
- dibaliqaja/pesantren-cms (39 stars, Laravel 10 + JWT API) + pesantren-app (Kotlin client)
  Only true web + Android repo pair. But NO attendance module, app stale since 2024, license ambiguous.
- AhmadMuzayyin/digitren - 15 stars - Laravel - MIT - no attendance yet.

Conclusion: the eSantri ecosystem validates the offline-first PWA direction and the H/S/I/A
absence-first UX. Nothing there beats the earlier picks for UI polish or architecture, but
eSantri-Web + classsync + santriq are the best domain-specific references.

## 10. Decisions (updated)

- Scope: SINGLE SCHOOL. No multi-tenancy, no org_id, no Postgres RLS. Keep the schema simple.
- Offline marking: REQUIRED. Therefore local-first is mandatory, not optional.
- Revised recommendation: Option 1, simplified - Next.js 16 + shadcn PWA (admin + teacher),
  Dexie/IndexedDB local store + outbox sync, TWA (Bubblewrap) wrap for Play Store,
  NestJS API (or Next route handlers if the team is small) + Postgres + Prisma.
  Replace Redis/BullMQ with pg-boss for notifications (one less service for one school).
- Attendance statuses: Hadir / Sakit / Izin / Alpa / Terlambat (Indonesian school convention,
  as used by classsync and santriq).
- Guardian notifications: Telegram bot or WhatsApp Cloud API (santriq proves Telegram magic-link
  is cheap and effective). Send on absence, not on presence.
- Android fallback: if Play Store review or background sync becomes a problem, add a Kotlin
  Compose client later - the API contract is the boundary, so no rewrite is needed.
