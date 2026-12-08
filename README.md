# MurobbiApp

Offline-first santri attendance (absensi) for one pesantren or school: web + Android.
Teachers mark attendance on a phone with or without internet; data syncs to the server later,
and wali get a WhatsApp message when their child is absent.

Status: build step 1 (marking screen, stored on the device only). See
[`murobbi-blueprint.md`](./murobbi-blueprint.md) and [`AGENTS.md`](./AGENTS.md).

## Run

```bash
npm install
npm run dev     # http://localhost:3000/absensi
npm test        # unit tests (vitest)
npm run build
```

## Credits and license

The concept and module structure follow [eSantri-Web](https://github.com/aiprojek/eSantri-Web)
by aiprojek (GPL-3.0). MurobbiApp is open source under GPL-3.0.
