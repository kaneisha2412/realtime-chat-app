# Relay — production real-time collaboration

Relay is a portfolio-grade team collaboration product built as a complete vertical slice: secure
sessions, role-aware workspaces, real-time channels and direct messages, search, reactions,
read receipts, durable PostgreSQL data, automated verification and containerized delivery.

This repository intentionally keeps the original Expo/SQLite prototype in `mobile/` as a visible
before/after record. The v2 product lives in `web/` and `server/`.

## What it demonstrates

- **Product engineering:** polished responsive workspace, empty/loading/error states and isolated guest demos
- **Frontend:** Next.js 16 App Router, React 19, strict TypeScript and Socket.io reconciliation
- **Backend:** Express 5, typed validation, secure cookie sessions, RBAC and structured errors/logging
- **Data modeling:** PostgreSQL + Prisma migrations for users, workspaces, channels, DMs, messages,
  reactions and receipts
- **Real-time systems:** authenticated sockets, room authorization, presence, typing and optimistic sends
- **Delivery:** multi-stage Docker builds, Docker Compose, GitHub Actions, lint, tests and type checks

## Core flows

1. Register, sign in, or open an isolated 24-hour guest workspace with an HTTP-only session cookie.
2. Create workspaces and channels; owners/admins can add existing Relay users.
3. Send channel or direct messages in real time with optimistic reconciliation.
4. Edit or soft-delete your own messages, add reactions and search everything you can access.
5. See live presence and typing state without persisting meaningless ephemeral data.

Authorization is checked again on every REST and socket room operation. Knowing an object ID never
grants access to it.

## Architecture

```text
Next.js web client (3000)
   ├── cookie-authenticated REST ──► Express API (4000) ──► Prisma ──► PostgreSQL
   └── authenticated Socket.io ────► channel/DM rooms
                                            ├── messages + updates
                                            └── ephemeral presence + typing
```

The API is the authoritative write path. Socket and HTTP message creation use the same database
model and serialized event shape. A client-generated ID reconciles optimistic messages with the
server copy rather than drawing duplicates.

## Run with Docker

```bash
cp .env.example .env
# Replace JWT_SECRET with a random 32+ character value.
docker compose up --build
```

Open <http://localhost:3000>. The API health endpoint is
<http://localhost:4000/api/health>.

Use **Explore a private 24-hour guest workspace** for the public portfolio flow. It creates a
rate-limited, isolated workspace with no shared password or access to another visitor's data.
Expired guest workspaces are removed automatically when new guest sessions are created.

## Run locally

Requirements: Node 22+, pnpm 11+, PostgreSQL 17+.

```bash
pnpm install
cp .env.example .env
pnpm db:generate
pnpm db:migrate
pnpm dev
```

The optional local team seed never contains or prints a password. Run it only when needed:

```bash
DEMO_PASSWORD='choose-a-local-password' pnpm db:seed
```

The web client reads `NEXT_PUBLIC_API_URL`; the API allows the comma-separated origins in
`CLIENT_ORIGIN`. Set `COOKIE_SECURE=true` behind HTTPS.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

GitHub Actions runs the same checks against a PostgreSQL service for every pull request.

## Deploy

The production container serves the statically exported Next.js client and the Express/Socket.io
API from one HTTPS origin, with PostgreSQL as a managed service. This keeps secure cookies and
WebSockets straightforward in production.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fkaneisha2412%2Frealtime-chat-app%2Ftree%2Fcodex%2Frealtime-chat-production)

The included `render.yaml` generates `JWT_SECRET` inside Render and injects the managed database
connection without committing either value. The Free plan is suitable for a portfolio demo but
the web service sleeps when idle and the Free PostgreSQL database expires after 30 days.

## API surface

| Area | Routes |
| --- | --- |
| Sessions | register, login, isolated guest access, current session and logout under `/api/auth/*` |
| Workspaces | `GET/POST /api/workspaces`, members, channels and workspace search |
| Messages | paginated channel/DM history, create, edit, soft-delete, react and mark-read |
| Direct messages | list/create workspace conversations and read/send conversation messages |
| Operations | `GET /api/health`, structured logs, graceful shutdown and rate-limited auth |

Every failure returns `{ "error": { "code", "message" } }`; validation failures also include
field-level issues.

## Deliberate tradeoffs

- Presence and typing stay in memory because they are ephemeral. Redis is included in Compose as
  the documented scale-out seam for a Socket.io adapter when multiple API replicas are introduced.
- Files are not accepted yet. A production file feature should use signed object-storage uploads,
  malware scanning and metadata rows—not push binaries through the chat API.
- Direct conversations are limited to two participants in the UI. The schema supports more, leaving
  group DMs as a product extension without rewriting message storage.
- The v1 Expo client is preserved but excluded from the v2 workspace because username-only auth is
  intentionally incompatible with the secure API.

## Repository map

```text
web/                 Next.js client and component tests
server/              Express/Socket.io API, Prisma schema, seed and tests
server/prisma/       versioned PostgreSQL migration
mobile/              archived v1 Expo prototype
.github/workflows/   pull-request verification
docker-compose.yml   complete local stack
```
