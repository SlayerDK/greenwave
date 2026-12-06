# MQTT broker

Mosquitto 2.1.2 (Alpine image), run locally with Docker Compose.

## Start

Fill in the root `.env` as the main README describes, including `MQTT_ADAPTER_PASSWORD` and `MQTT_BACKEND_PASSWORD` (for example `openssl rand -hex 16` for each). Compose checks every service's required variables, even when it only starts some of them. Then:

```sh
pnpm db:up
```

This starts Postgres and the broker. Before the broker starts, `mosquitto-init` writes the password file into a volume. It fails if a password is missing or empty, and the old file is kept.

## Clients

| Client             | Connection              | Permissions                                       |
| ------------------ | ----------------------- | ------------------------------------------------- |
| Host tools         | `mqtt://localhost:1883` | Use the relevant role below                       |
| Compose services   | `mqtt://mosquitto:1883` | Use the relevant role below                       |
| Anonymous browsers | `ws://localhost:9001`   | Read state, adapter status and broker uptime only |
| `adapter-aarhus`   | `MQTT_ADAPTER_PASSWORD` | Write Aarhus observations and adapter status only |
| `backend`          | `MQTT_BACKEND_PASSWORD` | Read observations, write state only               |

TCP and WebSocket use the same logins and ACL; the topics are in [`acl`](acl). The MQTT ports only bind to `127.0.0.1` and there is no TLS, so this setup is for local use only.

## Test

```sh
pnpm broker:verify
```

Needs Docker Compose 2.24.4+ and Node 24. It starts Postgres, `mosquitto-init` and the broker in a separate Compose project with fresh volumes and random passwords. [`verify.compose.yaml`](verify.compose.yaml) drops the fixed container name and uses random host ports, so your own containers and data are not touched. It checks both logins, anonymous reads, the ACL denials, WebSocket access, retained messages, a persistent session across a restart, and the init script's handling of missing passwords. Then it removes everything it started.

## Changing things

- After editing `mosquitto.conf` or `acl`, run `docker compose restart mosquitto` and then `docker compose up -d --wait mosquitto`, which fails if the broker doesn't come back healthy.
- After changing a password in `.env`, run `docker compose run --rm --no-deps mosquitto-init`, `docker compose restart mosquitto` and `docker compose up -d --wait mosquitto`, then recreate the adapter and backend containers so they get the new password.
- `pnpm db:down` (`docker compose down`) stops and removes all of the project's containers, including the app services, and keeps the volumes.

The backend has a persistent session (client id `backend-1`, one hour expiry). Once it has subscribed, readings published while it is down are queued for it for up to an hour, up to Mosquitto's default limit of 1000 messages. Readings from before its first subscription are not. Retained messages and sessions survive a normal restart. After a crash, up to 60 seconds of changes can be lost.
