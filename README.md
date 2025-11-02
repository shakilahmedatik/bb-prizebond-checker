# BB Prizebond Checker

Service for mirroring the **Last 8 Prize Bond draws** published by Bangladesh Bank, harvesting the PDF winners lists, and exposing a local HTTP API for lookups.

## Why this exists

- Bypasses the CAPTCHA-protected search by scraping the public draw listings instead.
- Downloads each draw PDF and indexes the winner numbers locally for fast lookups.
- Persists results to disk so the service can reboot without hitting the bank every time.

## Features

- Staggered refresh cadence: daily full scrape plus lightweight HEAD probes in between.
- Manual refresh endpoints, including a dedicated `/api/refresh/force`.
- Rate-limited `GET /api/check` lookups to prevent abuse.
- JSON metadata endpoint for diagnostics.
- Vitest test suite and multi-stage Dockerfile.

## Requirements

- Node.js 20+
- npm 10+ (or any compatible package manager)

## Installation

```bash
npm install
cp .env.example .env   # adjust if needed
```

## Running locally

```bash
npm run dev
```

The development server starts at `http://localhost:3000` (configurable via `PORT`). On boot it loads any cached results, performs an initial scrape, and schedules background refreshes.

## Production build

```bash
npm run build   # emits JavaScript to dist/
npm start       # runs dist/src/index.js
```

Docker users can build the included image:

```bash
docker build -t bb-prizebond-checker .
docker run --rm -p 3000:3000 -v $(pwd)/cache:/app/cache bb-prizebond-checker
```

## Configuration

Environment variables (see `.env.example`):

| Key            | Description                            | Default                        |
| -------------- | -------------------------------------- | ------------------------------ |
| `PORT`         | HTTP server port                       | `3000`                         |
| `REFRESH_CRON` | Cron expression for full refresh       | `0 3 * * *`                    |
| `LIGHT_CHECK_CRON` | Cron expression for HEAD probes    | `0 */3 * * *`                  |
| `CACHE_PATH`   | Location of persisted draw cache       | `./cache/prizebond-cache.json` |
| `LOG_LEVEL`    | Pino log level (`info`, `debug`, …)    | `info`                         |

## API Overview

| Endpoint                    | Method | Description                                                                                  |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------- |
| `/api/check?numbers=…`      | GET    | Look up one or more numbers (comma/space separated or ranges via `start~end`). Rate limited. |
| `/api/meta`                 | GET    | Summary of cached draws and latest label.                                                    |
| `/api/debug`                | GET    | Raw scrape output (draw links + PDF URLs) for troubleshooting.                               |
| `/api/refresh`              | POST   | Triggers a refresh; accepts optional `?force=true`.                                          |
| `/api/refresh/force`        | POST   | Always performs a full refresh immediately.                                                 |
| `/health`                   | GET    | Simple health check.                                                                         |

Responses are JSON; see `src/server.ts` for exact shapes.

## Data & Caching

- Cached results are written to `CACHE_PATH` after every successful refresh.
- On boot the cache is loaded if present; otherwise the service performs a full harvest.

## Testing

```bash
npm run lint   # type-check
npm run test   # vitest suite
```

## Project structure

- `src/scrape.ts` — scrapes draw listings and discovers related PDF URLs.
- `src/harvest.ts` — downloads PDFs and extracts winning numbers.
- `src/refresh.ts` — orchestration logic for scraping, harvesting, caching.
- `src/server.ts` — Express app and HTTP routes.
- `test/` — unit & integration tests.

## Contributing

Issues and PRs are welcome. Please run the test suite and type-check before submitting changes.
