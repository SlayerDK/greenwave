## What you need

- **Docker with Compose v2:** Docker Desktop, or [colima](https://github.com/abiosoft/colima) on macOS. Give it at least **4 GB of memory**, or the frontend build is killed; colima's default is 2 GB, so start it with `colima start --memory 4`. The images take up to about 6 GB of disk.
- **Node.js 24 or newer and pnpm 12.6**, to load the data, run the tests and develop. The running system itself needs only Docker. On Node 24, `corepack enable` provides the pinned pnpm; on newer Node, run `npm install -g pnpm@12.6.0`.
- **A Mapbox access token** (`pk.…`) for the base map. A free account at [mapbox.com](https://www.mapbox.com) has one.
- **Optional: a TomTom API key** for live data. The 13 routes are Route Monitoring routes set up for Aarhus, so the key needs access to them. Without a key, the adapter replays recorded TomTom responses.
- **Internet access** for the build and the map tiles, and for TomTom in live mode.
- **A Unix shell** for the commands below: macOS, Linux, or WSL or Git Bash on Windows.

## Run it

### 1. Build

```bash
docker compose build
```

This builds the images and starts everything. The first build downloads all dependencies once and takes several minutes; later builds reuse them. `docker compose build` builds without starting.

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

### 2. Load the traffic data

Run these on the host, from the repository root:

```bash
pnpm install
pnpm db:import-history
pnpm db:import-traffic-stats
pnpm --filter @greenwave/predictor link-routes
```

- **`db:import-history`** loads [`data/traffic-history/traffic-history.csv.gz`](data/traffic-history/README.md), which is in the repository: 2.1 million real TomTom readings for the 13 routes, every 15 minutes from 2 to 23 November 2026. The predictor learns each segment's typical speed at each time of day from them. Rows already present are skipped, so it is safe to run again.
- **`db:import-traffic-stats`** loads TomTom's Traffic Stats export: 20 routes, each with one typical weekday from 06:00 to 18:00, averaged over 199 school-term weekdays. It fills `/history`, and the predictor uses its daily shape where its own history is thin. Running it again replaces the earlier import. The export is not in Git: it is the folder of 20 `.geojson` files at `frontend/traffic-history.geojson/`, or another folder you pass as an argument. If your copy has no export, skip this command and the next: `/history` then stays empty, and the forecasts do without the daily shape.
- **`link-routes`** pairs each live route with the Traffic Stats route of the same name and prints the pairs. It needs the routes the backend creates from its first readings, so run it once the map shows them.

### 3. up the project

in your bash terminal or WSL run:

```bash
docker compose up
```

### 3. Open the map

Go to <http://localhost:3000/signup> and create an account with any email address and a password of at least 8 characters. Nothing is sent: the account exists only in your database.

Then open <http://localhost:3000/map>. Within a minute it shows the 13 routes with each segment coloured by its current speed, and it updates every minute without a reload. The **Predicted traffic** map beside it stays empty until the predictor has history to learn from, which step 4 loads.

The traffic is on `/map` and `/history`.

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
