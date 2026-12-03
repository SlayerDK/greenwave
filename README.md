# GreenWave

Live traffic for Aarhus. An adapter reads 13 of the city's main routes from TomTom every minute and publishes them over MQTT. A backend classifies each road segment's congestion, stores it in Postgres and publishes the result. A Next.js app draws every segment on a Mapbox map that updates live, next to a forecast for the rest of the day.

GreenWave is a group project in _Internet of Things – Software Perspective_ (SWIoT) at Aarhus University, autumn 2026.

```text
TomTom ─HTTPS─► adapter-aarhus ─MQTT─► mosquitto ◄─MQTT─► backend ─► Postgres ◄─► predictor
                                           │                            │
                                           │ MQTT over WebSocket        │
                                           ▼                            ▼
                                        browser ◄────── HTTP ─────── frontend
```

The design and the reasons behind it are in [ARCHITECTURE.md](ARCHITECTURE.md).

## What you need

- **Docker with Compose v2:** Docker Desktop, or [colima](https://github.com/abiosoft/colima) on macOS. Give it at least **4 GB of memory**, or the frontend build is killed; colima's default is 2 GB, so start it with `colima start --memory 4`. The images take up to about 6 GB of disk.
- **Node.js 24 or newer and pnpm 12.6**, to load the data, run the tests and develop. The running system itself needs only Docker. On Node 24, `corepack enable` provides the pinned pnpm; on newer Node, run `npm install -g pnpm@12.6.0`.
- **A Mapbox access token** (`pk.…`) for the base map. A free account at [mapbox.com](https://www.mapbox.com) has one.
- **Optional: a TomTom API key** for live data. The 13 routes are Route Monitoring routes set up for Aarhus, so the key needs access to them. Without a key, the adapter replays recorded TomTom responses.
- **Internet access** for the build and the map tiles, and for TomTom in live mode.
- **A Unix shell** for the commands below: macOS, Linux, or WSL or Git Bash on Windows.

## Run it

### 1. Configure

```bash
cp .env.example .env
```

Then set these in `.env`. The other values can stay as they are.

| Variable                                         | Value                                                         |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `MQTT_ADAPTER_PASSWORD`, `MQTT_BACKEND_PASSWORD` | Two different random strings: `openssl rand -hex 16` for each |
| `BETTER_AUTH_SECRET`                             | `openssl rand -base64 32`                                     |
| `MAPBOX_PUBLIC_TOKEN`                            | Your Mapbox token                                             |
| `ADAPTER_SOURCE`                                 | `fixture` or `tomtom`, see below                              |
| `TOMTOM_API_KEY`                                 | Your TomTom key, for `tomtom` only                            |

- **`fixture`** (the default) replays one recorded TomTom response per route every minute. Everything works without a key, but the traffic never changes, and replayed readings are kept out of the history.
- **`tomtom`** reads live data every minute and adds it to the history.

`.env` holds secrets and is git-ignored, so never commit it. Compose hands the containers the values they need, and the host commands below read the same file and reach the database at `localhost:5432`.

### 2. Build and start

```bash
docker compose up -d --build
```

This builds the images and starts everything. The first build downloads all dependencies once and takes several minutes; later builds reuse them. `docker compose build` builds without starting. Check the result with `docker compose ps -a`:

| Service          | What it does                                                            | Host port                 |
| ---------------- | ----------------------------------------------------------------------- | ------------------------- |
| `postgres`       | PostgreSQL 18: routes, latest state, history, forecasts and accounts    | 5432                      |
| `mosquitto-init` | Writes the broker's password file, then exits                           |                           |
| `mosquitto`      | The MQTT broker, Mosquitto 2                                            | 1883 MQTT, 9001 WebSocket |
| `migrate`        | Applies the database migrations, then exits                             |                           |
| `adapter-aarhus` | Reads the 13 routes every minute and publishes them as observations     |                           |
| `backend`        | Classifies congestion, writes Postgres and publishes each route's state |                           |
| `predictor`      | Every 15 minutes, forecasts each quarter hour until midnight            |                           |
| `frontend`       | The web app                                                             | 3000                      |

`mosquitto-init` and `migrate` are meant to show `Exited (0)`. To watch the pipeline work:

```bash
docker compose logs -f adapter-aarhus backend
```

At second 0 of every minute the adapter logs a `poll` line with `"published":13`, and within seconds the backend's `metrics` lines count the readings as `processed` and `published`.

### 3. Open the map

Go to <http://localhost:3000/signup> and create an account with any email address and a password of at least 8 characters. Nothing is sent: the account exists only in your database. Use `localhost`, not `127.0.0.1`, because sign-in trusts only `BETTER_AUTH_URL`.

Then open <http://localhost:3000/map>. Within a minute it shows the 13 routes with each segment coloured by its current speed, and it updates every minute without a reload. The **Predicted traffic** map beside it stays empty until the predictor has history to learn from, which step 4 loads.

The home page and `/devices` are left over from the app template. The traffic is on `/map` and `/history`.

### 4. Load the traffic data

Run these on the host, from the repository root, while the stack is up:

```bash
pnpm install
pnpm db:import-history
pnpm db:import-traffic-stats
pnpm --filter @greenwave/predictor link-routes
docker compose restart predictor
```

- **`db:import-history`** loads [`data/traffic-history/traffic-history.csv.gz`](data/traffic-history/README.md), which is in the repository: 2.1 million real TomTom readings for the 13 routes, every 15 minutes from 2 to 23 November 2026. The predictor learns each segment's typical speed at each time of day from them. Rows already present are skipped, so it is safe to run again.
- **`db:import-traffic-stats`** loads TomTom's Traffic Stats export: 20 routes, each with one typical weekday from 06:00 to 18:00, averaged over 199 school-term weekdays. It fills `/history`, and the predictor uses its daily shape where its own history is thin. Running it again replaces the earlier import. The export is not in Git: it is the folder of 20 `.geojson` files at `frontend/traffic-history.geojson/`, or another folder you pass as an argument. If your copy has no export, skip this command and the next: `/history` then stays empty, and the forecasts do without the daily shape.
- **`link-routes`** pairs each live route with the Traffic Stats route of the same name and prints the pairs. It needs the routes the backend creates from its first readings, so run it once the map shows them.
- **Restarting the predictor** makes it forecast at once instead of at its next run, at minutes 2, 17, 32 and 47.

Reload `/map`. The **Prediction horizon** slider now moves the predicted map from the next quarter hour to midnight.

**Running it after 20 December 2026.** The predictor learns from the last 28 days only, and the recorded history ends on 23 November 2026. From 21 December none of it is inside that window, so the predicted map stays empty unless the stack has recorded newer readings in `tomtom` mode. To use the recorded history later, run the predictor on the host with a longer window instead of in Docker:

```bash
docker compose stop predictor
HISTORY_DAYS=400 pnpm --filter @greenwave/predictor dev
```

## See the MQTT messages

Load the passwords into your shell, then subscribe from inside the broker container. Raw observations need the `backend` login:

```bash
set -a; . ./.env; set +a
docker compose exec mosquitto mosquitto_sub -v -u backend -P "$MQTT_BACKEND_PASSWORD" -t 'greenwave/v1/+/routes/+/observations'
```

The processed state and the adapter's status are readable anonymously, as the browser reads them:

```bash
docker compose exec mosquitto mosquitto_sub -v -t 'greenwave/v1/+/routes/+/state' -t 'greenwave/v1/+/adapter/status'
```

The state is retained for 5 minutes, so it appears at once; observations arrive at the next whole minute. `docker compose stop adapter-aarhus` turns the adapter's status `offline` and puts a banner on the map, and `docker compose start adapter-aarhus` brings it back. The access rules are in [broker/README.md](broker/README.md).

## Develop

For work on the code, Docker runs only Postgres and the broker, and the services run on the host. The adapter, the backend and the app reload when you save.

```bash
pnpm install
pnpm db:up                               # Postgres and the broker
pnpm db:migrate                          # apply the migrations
pnpm --filter @greenwave/adapter dev     # each in its own terminal
pnpm --filter @greenwave/backend dev
pnpm --filter @greenwave/predictor dev
pnpm dev                                 # the app, on http://localhost:3000
```

If the whole stack is up, first stop the containers you replace: `docker compose stop adapter-aarhus backend predictor frontend`. Never run two adapters or two backends at once: each pair shares an MQTT client ID, and the two would keep taking the session from each other. [CLAUDE.md](CLAUDE.md) has the repository's conventions and commands, and [`docs/implementation-plans/`](docs/implementation-plans/README.md) has one plan per container.

## Check

```bash
pnpm lint && pnpm typecheck && pnpm test --run && pnpm analyze
pnpm broker:verify
```

`broker:verify` runs the broker's acceptance checks in a throwaway Compose project and removes it afterwards, leaving your stack alone. The backend's database tests are skipped unless `TEST_DATABASE_URL` is set. They empty the database they use, so it must be called `greenwave_test`:

```bash
docker compose exec postgres createdb -U greenwave greenwave_test
```

Then set `TEST_DATABASE_URL="postgresql://greenwave:greenwave@localhost:5432/greenwave_test"` in `.env`.

On a database the stack has run against, with the history imported, this reproduces the report's backtest of 16–22 November in [`docs/report/backtest-2026-11-23.csv`](docs/report/backtest-2026-11-23.csv). It overwrites that file; `--out <file>` writes elsewhere.

```bash
pnpm --filter @greenwave/predictor backtest --days 7 --until 2026-11-23
```

## Stop and start again

```bash
docker compose stop             # stop everything; docker compose start resumes
docker compose down             # remove the containers; the data stays
docker compose up -d            # start again, with --build after code changes
docker compose down --volumes   # also delete the database and the broker's state
```

After `down --volumes`, start again from step 2: the accounts, imports and history are gone. After you change `.env`, run `docker compose up -d`, which recreates the containers that use the changed values; `restart` keeps the old ones. To change an MQTT password, follow [broker/README.md](broker/README.md#operate).

## Troubleshooting

| Problem                                                           | Fix                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `required variable … is missing a value: set it in .env`          | Fill in `.env` as in step 1. Compose checks every service's variables, even when it starts only some of them.                                                                                                                                     |
| The frontend build fails with `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL` | Docker ran out of memory. Give it 4 GB: `colima stop && colima start --memory 4`, or Docker Desktop → Settings → Resources.                                                                                                                       |
| `port is already allocated`                                       | Another program uses port 5432, 1883, 9001 or 3000, such as a local Postgres or `pnpm dev`. Stop it.                                                                                                                                              |
| Signing up or in fails                                            | Use `http://localhost:3000`, not `127.0.0.1`.                                                                                                                                                                                                     |
| The map has no streets                                            | `MAPBOX_PUBLIC_TOKEN` is missing or restricted to other URLs. Fix it in `.env`, then run `docker compose up -d`.                                                                                                                                  |
| "No live data yet", or grey routes                                | No fresh readings arrive: check `docker compose logs adapter-aarhus`. `unauthorized … (check TOMTOM_API_KEY)` means the key cannot read the routes; use `ADAPTER_SOURCE=fixture`. A route with no reading in the last 5 minutes shows as no data. |
| "No current prediction is available"                              | The predictor has no history from the last 28 days. Do step 4, or see "Running it after 20 December 2026".                                                                                                                                        |
| `link-routes` asks for live routes and Traffic Stats              | Import the Traffic Stats and wait until the map shows the routes, then run it again.                                                                                                                                                              |
| `.git can't be found` during `pnpm install`                       | Harmless in a copy without Git: only the commit hooks are skipped.                                                                                                                                                                                |

## Where things are

| Path                    | Contents                                                                         |
| ----------------------- | -------------------------------------------------------------------------------- |
| `adapter/`              | Reads TomTom and publishes observations; recorded responses in `fixtures/`       |
| `broker/`               | Mosquitto's configuration, access rules and acceptance checks                    |
| `backend/`              | Classification, storage and state publishing                                     |
| `predictor/`            | The forecast job, the backtest, and the history import and route linking         |
| `frontend/`             | The Next.js app and the Traffic Stats import                                     |
| `shared/`               | MQTT topics, message schemas and congestion thresholds, shared by the containers |
| `database/`             | Prisma schema, migrations and client                                             |
| `data/traffic-history/` | The recorded history                                                             |
| `docs/`                 | Work plan, implementation plans, designs, report drafts and verification runs    |

## The Vercel recorder

The history in `data/traffic-history/` was recorded before this pipeline existed, by the proof of concept on Vercel, which a GitHub Actions workflow (`.github/workflows/traffic-history.yml`) called every 15 minutes from 2 November 2026. That deployment is frozen, because `vercel.json` skips every build, and it keeps recording until after the hand-in, when it is removed. Running GreenWave locally does not use it; [CLAUDE.md](CLAUDE.md#deployment-vercel) has the details.
