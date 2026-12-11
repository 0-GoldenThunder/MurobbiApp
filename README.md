# MurobbiApp

Offline-first santri attendance (absensi) for one pesantren or school: web + Android.
Teachers mark attendance on a phone with or without internet; data syncs to the server later,
and wali get a WhatsApp message when their child is absent.

Status: build steps 1-2 (offline marking screen + sync API on Postgres). See
[`murobbi-blueprint.md`](./murobbi-blueprint.md) and [`AGENTS.md`](./AGENTS.md).

## Run

Needs Node 22 and Postgres 16.

```bash
cp .env.example .env          # then edit DATABASE_URL / TEST_DATABASE_URL
npm install                   # also generates the Prisma client
npm run db:deploy             # create the tables
npm run db:seed               # demo rombel, santri and jam pelajaran
npm run dev                   # http://localhost:3000/absensi
npm test                      # unit tests + two-device sync tests (if TEST_DATABASE_URL is set)
```

The app also works with no server: a phone that cannot reach the API fills itself with the
same demo data and keeps every mark queued until the server is back.

## Credits and license

The concept and module structure follow [eSantri-Web](https://github.com/aiprojek/eSantri-Web)
by aiprojek (GPL-3.0). MurobbiApp is open source under GPL-3.0.
