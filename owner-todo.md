# Owner to-do: things only the school / project owner can do

Updated 2026-12-11. Ordered by how long they take to come through: start the slow ones first.

## Start now (slow: days to weeks)

1. **WhatsApp Cloud API (wali notifications)**
   - Create a Meta Business account and get the business **verified** (needs legal documents of
     the yayasan; can take days to weeks).
   - Get a dedicated phone number for the bot. It must not be in use on normal WhatsApp.
   - Write the message templates in Bahasa Indonesia, category "Utility", and submit them for approval.
     Example: "Assalamu'alaikum, {{1}} tidak hadir pada {{2}} ({{3}}). Keterangan: {{4}}."
   - Check the per-message price for Indonesia and agree a monthly budget.
2. **Google Play developer account** (one-time fee), and decide the app name and icon.
3. **Hosting and domain**: the server needs a domain with HTTPS (required for the installable
   app and the Play Store wrapper). Choose either a VPS that can run Postgres 16 and Node 22
   (an Indonesian region is better), or a server at the pondok with a public domain.
   Budget for daily backups too.
4. **Student data privacy** (UU No. 27/2022, Pelindungan Data Pribadi): this app stores minors'
   names and attendance, and sends them to wali by WhatsApp. Prepare a short privacy notice and
   consent wording for wali. A privacy policy URL is also required by the Play Store.

## Needed for the next build steps

5. **Login decisions** (next step): who creates accounts (admin only?), and how guru sign in.
   My recommendation: the admin creates each account; guru sign in with username + password
   once per phone and stay signed in for 30 days so marking works offline.
   Are any phones shared between guru?
6. **A sample of the real Excel file** (5-10 rows is enough; names can be anonymised) with the
   real column headers, for the import step.
7. **The real schedule**: jam pelajaran times (Jam ke-1 ... ke-n, with breaks), rombel names,
   guru and wali kelas per rombel, and the school days (is Friday off?).
8. **Branding**: logo and main colour for MurobbiApp.

## Rollout habits (cheap, but important)

9. **Phone clocks on automatic.** When two phones change the same mark offline, the newest
   change wins, judged by the phone's clock. A phone with a wrong clock can win wrongly.
10. **Pilot first**: one rombel and one or two guru for 1-2 weeks before the whole school.
11. **Teach the three row states and the red "Konflik" badge**: it means another phone changed
    the same santri at the same time. Check it with the other guru, then tap "Sudah benar" or
    pick the right status and save.

## Pending answer

- `attendance-system-research.md` was replaced by a fragment of the blueprint in commit
  `6b9fe8d`. The original research is in commit `8bb1860`. Restore it? (yes / no)
