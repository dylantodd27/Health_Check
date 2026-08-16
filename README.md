# Health Check

A private, single-user instrument panel that overlays periodic lab results (hs-CRP,
ApoB, HbA1c, etc.) against continuous recovery data from Whoop/Apple Health (HRV,
resting heart rate, respiratory rate, sleep, steps).

It is **descriptive, not diagnostic**: it charts trends, computes rolling averages,
flags noisy readings and out-of-range values, and reminds you to retest. It never
interprets a result or assigns risk — that's for you and a physician.

## Stack

- **Backend:** Node/Express + SQLite (`better-sqlite3`)
- **Frontend:** React + Vite + Recharts + react-router
- **Deployment:** local only, single user, no auth (add a reverse proxy with auth
  in front if you ever expose this beyond localhost)

**Why SQLite over Supabase:** this is a single-user app that only needs to run on
your machine. SQLite is one file, no network hop, no external account, trivial to
back up (`server/data/health.db`). Supabase buys you multi-user auth and a hosted
Postgres — infrastructure this app doesn't need. If you later want to check your
dashboard from your phone, put the SQLite-backed API behind a small authenticated
reverse proxy (e.g. Tailscale + Caddy) rather than migrating databases.

**Why Apple Health export over Whoop OAuth:** you said Whoop already writes into
Apple Health, so one XML export already carries HRV, resting HR, respiratory rate,
sleep, and steps — no OAuth app registration, redirect flow, or token refresh to
build and secure. The tradeoff: Whoop's proprietary **Strain** and **Recovery
Score** are not standard HealthKit types, so they don't come through the export.
Those two columns exist in the schema and dashboard but stay empty unless you
backfill them by hand or add the Whoop API later.

## Project layout

```
server/   Express API + SQLite (data model, ingestion, dashboard aggregation)
client/   React app (dashboard, entry forms, charts)
```

## Setup

```bash
cd server && npm install
cd ../client && npm install
```

Run both (two terminals):

```bash
cd server && npm run dev   # http://localhost:4000
cd client && npm run dev   # http://localhost:5173 (proxies /api to :4000)
```

The SQLite file is created automatically at `server/data/health.db` on first run,
seeded with marker definitions (hs-CRP, ApoB, HbA1c, lipids, HRV, resting HR,
respiratory rate, steps, sleep, strain, recovery score) and your recent recovery
baseline (HRV 32–52 ms, resting HR 52–75 bpm, respiratory rate 17.5–18.3/min).

## Data model

- **`lab_results`** — id, date, marker, value, units, lab_source, notes
- **`daily_metrics`** — id, date (unique), hrv_ms, resting_hr, respiratory_rate,
  sleep_total_min, sleep_efficiency, strain, recovery_score, steps
- **`context_flags`** — id, date, flag_type (illness/hard_workout/travel/poor_sleep),
  note
- **`marker_settings`** — per-marker config: display name, category (lab/recovery),
  units, retest cadence (labs only), baseline low/high (used for the reference band
  and out-of-range flag)

## Views

- **Dashboard** — latest value per marker, direction vs. prior reading, out-of-range
  and noisy badges, retest-due badge
- **Lab Entry** — fast manual entry form + editable history table
- **Trends** — per-marker line chart, 7-day/30-day rolling average toggle, shaded
  baseline band, noisy readings ringed distinctly
- **Overlay** — a lab trend and a recovery trend on one timeline. Both series are
  indexed to their own first reading (=100) so they share a single y-axis instead
  of the visual distortion of a dual-axis chart — this is a side-by-side view, not
  a statistical correlation claim
- **Context Flags** — log illness/hard workout/travel/poor sleep; any lab reading
  within a few days of a flag is automatically marked "noisy" everywhere it's shown
- **Import** — Apple Health `export.xml` upload (recovery data) and CSV upload (lab
  results, e.g. a Rhythm export)
- **Settings** — edit baseline ranges and retest cadence per marker, add new lab
  markers

## Ingesting your data

**Apple Health:** Health app → your profile icon → Export All Health Data → unzip
the download → upload the `export.xml` inside it on the Import page. Large exports
are streamed (not loaded fully into memory) so multi-hundred-MB files are fine.

**Labs:** use the Lab Entry form directly, or export a CSV from Rhythm with columns
`date, marker, value, units, lab_source, notes` and upload it on the Import page.
Marker names should match the keys in Settings (e.g. `hs_CRP`) — add a new marker
there first if you're tracking something not seeded by default.

## Known limitations

- Step counts sum all `HKQuantityTypeIdentifierStepCount` records for a day; if
  multiple sources (iPhone + Watch) both logged overlapping steps, this can
  overcount. Apple's own dedup logic isn't replicated here.
- Sleep is grouped by the calendar day of the sleep session's *start* time, which
  is an approximation for sessions that start after midnight.
- No auth. This is meant to run on localhost or behind your own private network.
