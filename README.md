# Mats Fiske PB

*Every catch tells a story. Every PB makes history.*

A mobile-first sport fishing app (installable PWA) built around personal bests: log catches, track your PBs per species, analyse your fishing, find and run competitions, and share it with friends. Swedish by default, English available. Dark and light mode.

## Run it

Requires **Node 22.5 or newer**, because the database is Node's built-in SQLite.

```bash
npm install
npm run build
npm start            # http://localhost:8787
```

For development with hot reload, run the API on port 8787 and Vite on port 5173:

```bash
npm run dev
```

Run the tests (they use a throw-away database):

```bash
npm test
```

## Demo data

On first start the database is filled with realistic Swedish demo data: about 500 catches from 7 anglers, plus competitions, groups, challenges and spots. Every demo row is marked with a **DEMO** badge, and you can hide demo data under *Inställningar → Visa demodata*.

- Demo login: `mats@demo.matsfiske.se` / `fiskepb2026` (admin when running locally), or use the "Logga in som demo" button.
- `npm run seed` removes the demo rows and creates them again. Real data is not touched.
- `NO_DEMO=1 npm start` starts with an empty database.

## Configuration (environment variables)

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default 8787) |
| `DATA_DIR` | Where the database, uploads and generated keys live (default `./data`) |
| `JWT_SECRET` | Token signing secret. If not set, one is generated and saved in `data/secret.key` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web push keys. If not set, keys are generated and saved in `data/vapid.json` |
| `NO_DEMO=1` | Don't create demo data |
| `ADMIN_EMAILS` | Comma-separated emails whose accounts get admin rights |
| `DEMO_ADMIN` | `1` makes the demo account an admin, also in production. Default: admin only outside production |

## Hosting

The app is one Node server with a SQLite database, so it needs a host that runs a container **with a persistent disk** mounted on `/data`. Without that disk, every catch and account is lost when the server restarts.

**Render (easiest):** the repository includes a `render.yaml` Blueprint.

1. In Render, choose *New → Blueprint* and pick this repository.
2. Enter your own email in `ADMIN_EMAILS`, then create.
3. When it is live, register with that email: that account becomes admin.

The Blueprint uses the *Starter* instance type, because the free type has no persistent disk.

**Elsewhere (Fly.io, Railway, a VPS…):** build the `Dockerfile`, mount a volume on `/data`, and set `NODE_ENV=production` and `ADMIN_EMAILS`.

On a public server the shared demo login is never an admin, and it cannot change its password or delete itself. Set `NO_DEMO=1` to start without demo data, or `DEMO_ADMIN=1` to make the demo account an admin anyway (not recommended on a public server).

## Notes

- **Weather:** catches get historical weather automatically from Open-Meteo (free, no key needed). Moon phase is calculated locally. The "conditions score" is a heuristic and is labelled as such.
- **Maps:** OpenStreetMap, CARTO and Esri tiles. Locations are private by default, and every catch can be *hidden*, *approximate* (about 10 km) or *exact*. The server applies this before any data leaves it.
- **Offline:** catches logged without a connection are queued on the device and synced automatically. Each queued catch has a client id, so a retry never creates a duplicate.
- **Push notifications** need HTTPS (or localhost).
- **External competitions:** an admin adds iCal or JSON feeds under *Admin*. They are synced every 6 hours and show their source and a link to it.
- **Fiskeassistenten** runs locally on your own data, keeps observations and predictions apart, and never promises a catch.
