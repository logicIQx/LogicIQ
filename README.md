<p align="center">
  <img src="docs/logo.svg" alt="Logic.IQ" width="420" />
</p>

<p align="center">
  <a href="https://github.com/logicIQx/LogicIQ/actions/workflows/ci.yml"><img src="https://github.com/logicIQx/LogicIQ/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/frontend-React%2019-61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/backend-FastAPI-009688" alt="FastAPI" />
  <img src="https://img.shields.io/badge/database-MongoDB-47A248" alt="MongoDB" />
</p>

# Logic.IQ

Logic.IQ is a full-stack verification and safety toolkit. A signed-in user can run domain, email, website, crypto-address, and related checks from a React dashboard, review scan history, keep a watchlist, and submit community scam reports.

The product name in the UI is **Logic.IQ**. This repository is the source for the web app, FastAPI backend, and browser-extension scaffolds.

## What it does

- **Domain checker** — DNS, SSL, and HTTP checks for one or more domains
- **Email verifier** — format, disposable-domain, MX, and free-provider checks
- **Website safety** — SSL, security headers, and simple content heuristics
- **Crypto address checker** — format detection for several chains, plus optional public explorer links
- **Social scanner** — looks up a username on a fixed list of public profile URLs
- **E-commerce / supplier tools** — page heuristics and directory search lookups
- **Price checker** — attempts to extract prices from public search pages
- **Optional AI analysis** — plagiarism, authenticity, pricing, supplier, and threat notes when `EMERGENT_LLM_KEY` is set
- **Accounts** — JWT auth, bcrypt password hashing, monthly usage counters, watchlist, API keys for Pro/Enterprise tiers

Paid checkout is **not** implemented. New accounts start on the Free tier. The Settings page lists Pro and Enterprise limits, but there is no payment flow.

The “dark web” screens do **not** crawl onion services. They apply URL/email heuristics, show curated safety tips, and can request optional AI commentary. There is no live breach feed.

## Architecture

```mermaid
flowchart LR
  Browser[React dashboard] -->|JWT or API key| API[FastAPI]
  Extension[Chrome / Safari extension] -->|JWT| API
  API --> Mongo[(MongoDB)]
  API --> DNS[DNS / TLS / HTTP checks]
  API --> LLM[Optional LLM provider]
```

| Path | Role |
| --- | --- |
| `frontend/` | React 19 + CRACO + Tailwind UI |
| `backend/` | FastAPI app, validation helpers, pytest suite |
| `extension/chrome/` | Manifest V3 side panel aimed at a local API |
| `extension/safari/` | Safari source scaffold; needs Xcode to package |
| `docs/logo.svg` | README mark |

## Screenshots

These images are from the running local app.

![Landing page](docs/screenshots/landing.png)

![Login page](docs/screenshots/login.png)

![Dashboard](docs/screenshots/dashboard.png)

![Email verifier results](docs/screenshots/email-verifier.png)

## Quick start

### Prerequisites

- Node.js 20+
- Yarn 1.x
- Python 3.12
- MongoDB 7 running locally

### 1. Database

```bash
# Example with a local mongod already installed
mongod --dbpath /tmp/mongo-data --bind_ip 127.0.0.1 --port 27017
```

### 2. Backend

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn server:app --reload --host 0.0.0.0 --port 8000
```

Health check: [http://localhost:8000/api/health](http://localhost:8000/api/health)

### 3. Frontend

```bash
cd frontend
cp .env.example .env
yarn install
yarn start
```

Open [http://localhost:3000](http://localhost:3000), create an account, and run a scan.

## Environment variables

Copy the example files. Do not commit real secrets.

### Backend (`backend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGO_URL` | Yes | MongoDB connection string |
| `DB_NAME` | Yes | Database name |
| `JWT_SECRET` | Yes | HMAC secret for login tokens; at least 16 characters |
| `CORS_ORIGINS` | No | Comma-separated browser origins; defaults to `http://localhost:3000` |
| `EMERGENT_LLM_KEY` | No | Enables optional AI analysis endpoints |

### Frontend (`frontend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `REACT_APP_BACKEND_URL` | Yes for production builds | FastAPI origin, e.g. `http://localhost:8000` |

## Tests and lint

```bash
# Backend
cd backend
source .venv/bin/activate
ruff check .
pytest -q

# Frontend
cd frontend
yarn lint
yarn test --watchAll=false
yarn build
```

GitHub Actions runs the same install, lint, and test steps on pull requests.

## Browser extension

See [extension/README.md](extension/README.md). The Chrome extension can be loaded unpacked against a local API. Safari still needs an Xcode wrapper.

## Security notes

- Passwords are stored with bcrypt.
- API keys are stored as SHA-256 hashes; the raw key is returned only at creation.
- Scan tools that fetch user-supplied hosts reject localhost and private/reserved addresses.
- JWTs require `JWT_SECRET` from the environment; the server no longer invents a secret at startup.

This is a portfolio project, not a production security service. Heuristic scores can be wrong, public profile checks can be blocked by the target site, and price scraping depends on third-party HTML.

## License

[MIT](LICENSE)
