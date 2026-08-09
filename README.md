# Realtime Chat — React Native (Expo) + Node/Express + Socket.io + SQLite

A single-room chat application. Messages are delivered instantly over Socket.io, persisted in
SQLite so they survive a refresh or a server restart, and every message shows a timestamp.

```
assignment/
├── server/     Node + Express + Socket.io + SQLite backend
└── mobile/     Expo React Native client (runs on Android, iOS and web)
```

---

## Quick start

Two terminals. Backend first — the app shows a clear error if the API is unreachable.

### 1. Backend

```bash
cd server
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npm run dev               # or: npm start
```

The server prints `HTTP + Socket.io listening on http://localhost:4000`.
Verify it: <http://localhost:4000/api/health>

### 2. Frontend

```bash
cd mobile
npm install
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
npx expo start
```

Then choose a target:

| Target | How |
|---|---|
| **Web browser** | press `w`, or `npx expo start --web` |
| **Physical phone** | install **Expo Go**, scan the QR code — see the LAN IP note below |
| **Android emulator** | press `a` |
| **iOS simulator** (macOS) | press `i` |

To see real-time delivery, open the app **twice** — two browser tabs, or a browser tab and a
phone — and sign in with two different usernames.

### The one setup gotcha: `localhost` on a physical device

`localhost` inside Expo Go resolves to the **phone**, not your computer, so the default value only
works for web and simulators. For a real device, set your machine's LAN IP in `mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:4000
```

Expo prints the right IP when it starts (`exp://192.168.x.x:8081`). Use that host with port `4000`.
Android emulators reach the host machine at `http://10.0.2.2:4000`.

Env vars are inlined into the JS bundle at build time, so **restart `expo start` after editing
`.env`**.

---

## Environment variables

### `server/.env`

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | Port for HTTP + Socket.io |
| `CLIENT_ORIGIN` | `*` | Allowed CORS origin. Comma-separate several; use exact origins in production |
| `DB_PATH` | `./data/chat.db` | SQLite file, relative to `server/` |
| `MESSAGE_MAX_LENGTH` | `1000` | Max characters per message |
| `USERNAME_MAX_LENGTH` | `24` | Max characters per username |
| `HISTORY_PAGE_SIZE` | `50` | Default page size for `GET /api/messages` |
| `HISTORY_MAX_PAGE_SIZE` | `200` | Upper bound a client may request |

### `mobile/.env`

| Variable | Default | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:4000` | Backend base URL for **both** REST and the socket |

Only the `EXPO_PUBLIC_` prefix is exposed to client code, and only via static dot notation —
`process.env['EXPO_PUBLIC_API_URL']` would not be replaced by Metro.

---

## REST API

All responses are JSON. Every error uses the same envelope:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "message cannot be empty" } }
```

### `GET /api/health`

```json
{ "status": "ok", "uptimeSeconds": 42, "messageCount": 12, "onlineUsers": 2,
  "limits": { "messageMaxLength": 1000, "usernameMaxLength": 24 }, "timestamp": 1786269034428 }
```

### `GET /api/messages?limit=50&before=<epochMs>`

Chat history, returned **oldest → newest**. `before` is a cursor for paging backwards.

```json
{
  "messages": [
    { "id": "jai0VoVpD5", "username": "alice", "text": "hi bob", "createdAt": 1786269028438 }
  ],
  "nextCursor": null,
  "limit": 50,
  "hasMore": false
}
```

### `POST /api/messages`

```json
{ "username": "alice", "text": "hello", "clientId": "optional-echo-token" }
```

Returns `201` with `{ "message": { ... } }`. **It also broadcasts over Socket.io**, so a message
created with `curl` appears instantly in every open client:

```bash
curl -X POST http://localhost:4000/api/messages \
  -H "Content-Type: application/json" \
  -d '{"username":"curl","text":"sent over HTTP"}'
```

### `GET /api/users`

`{ "users": ["alice", "bob"], "count": 2 }` — usernames with at least one live socket.

---

## Socket.io events

| Direction | Event | Payload |
|---|---|---|
| client → server | `user:join` | `{ username }` |
| client → server | `message:send` | `{ text, clientId }` |
| client → server | `typing:start` / `typing:stop` | — |
| server → client | `message:new` | `{ id, username, text, createdAt, clientId? }` |
| server → client | `users:online` | `string[]` |
| server → client | `typing:update` | `string[]` (excludes the recipient) |
| server → client | `error:app` | `{ code, message }` |

The event names live in one file per side (`server/src/sockets/events.js`,
`mobile/src/socket/events.js`) so a typo becomes an undefined import rather than a silent no-op.

---

## Features

**Required**
- Send messages, receive them instantly via Socket.io (no refresh, no polling)
- History persists across refresh *and* across server restarts (SQLite)
- Per-message timestamps, plus `Today` / `Yesterday` / date separators
- REST endpoints for sending and for fetching history
- Graceful connection handling — auto-reconnect, presence cleanup on disconnect

**Bonus implemented**
- Username-based dummy login, persisted with AsyncStorage
- Typing indicator (`alice is typing…`, and `alice and 2 others are typing…`)
- Online/offline presence with a live roster in the header
- SQLite persistence via `better-sqlite3`

**Not implemented** — read/delivered receipts, and backend deployment. Both were explicitly
descoped; see *Assumptions*.

---

## Design decisions

**One write path for REST and sockets.** Both `POST /api/messages` and the `message:send` socket
event call the same `messageService.createMessage()`, which validates, persists, then broadcasts.
The alternative — a socket handler that writes to the DB directly — would mean two code paths that
can drift on validation or ordering. This is why an HTTP-created message still arrives live.

**Layered backend.** `routes → controllers → services → repository → SQLite`. Controllers know
about HTTP but not SQL; the repository knows about SQL but not HTTP; the service is shared by the
HTTP and socket entry points. Validation is one `zod` module used by both, so the two entry points
cannot disagree about what a valid message is.

**Optimistic sending with `clientId` reconciliation.** The client draws a message immediately with
a locally generated `clientId` and marks it *sending*. The server echoes that `clientId` on
`message:new`, and the client swaps the optimistic bubble for the authoritative copy instead of
rendering it twice. If no echo arrives within 8s the bubble is marked failed with tap-to-retry.
Without the `clientId` there is no way to distinguish "my message came back" from "a new message
arrived", and every send would render twice.

**REST seeds, sockets stream.** A socket only carries what happens while you are connected, so the
client always loads history over `GET /api/messages` on mount — that is what makes messages survive
a refresh. On **re**connect it silently re-fetches to fill whatever was broadcast while offline.

**Typing is throttled on the client and expiring on the server.** The client announces on the first
keystroke, re-announces at most every 2.5s, and stops after 1.5s idle. The server independently
expires a typing flag after 4s, so a client that disconnects mid-keystroke cannot leave a stuck
"… is typing" on everyone else's screen. Each socket also receives a list filtered to exclude
itself — you never see yourself typing.

**Presence is per-socket, reported per-user.** One person may have two tabs open; presence is
tracked by socket id and de-duplicated by username when broadcast, so closing one tab does not
show them as offline while the other is still connected.

**SQLite over MongoDB.** `better-sqlite3` needs no server, no cluster and no connection string —
`npm install && npm run dev` gives you a working, persistent database. For a single-room chat with
one table, a document store would add setup friction for no benefit. WAL mode is enabled so reads
are not blocked by concurrent writes.

**No navigation library.** There are exactly two screens and auth state alone selects between them,
so React Navigation would be a dependency that buys nothing.

**Errors are shaped, not swallowed.** Every REST failure exits through one error middleware in
`{ error: { code, message } }` form. Every socket handler is wrapped so a bad payload emits
`error:app` to that one client rather than throwing — Socket.io does not catch handler throws, so
without the wrapper a single malformed message would take down the server for everyone.

---

## Assumptions

- **One global chat room.** The brief describes no DMs, rooms or channels.
- **Dummy auth only.** A username with no password, no token and no server-side account. Usernames
  are not unique or reserved — two people can pick `alex`. This is explicitly not production auth.
- **Presence and typing are ephemeral.** They live in memory and reset when the server restarts.
  Only messages are durable. Who was online ten minutes ago is not meaningful state.
- **History is paged, not loaded whole.** 50 messages per request with a `before` cursor and a
  "Load earlier messages" control, rather than sending the entire table on every launch.
- **`CLIENT_ORIGIN=*` is a development default.** Fine for a local demo; a deployment should pin it
  to the real client origin.
- **No unit test suite is committed.** Within the 24-hour scope, verification was done by driving
  the real app rather than writing unit tests: REST endpoints via `curl`, the socket contract via a
  two-client Node script (join guard, broadcast, typing expiry, validation rejection, disconnect
  cleanup, REST→socket bridge), and the UI via two headless-browser clients covering live delivery,
  typing, presence, timestamps, refresh persistence, server-restart persistence, disconnect
  banner, failed-send retry, and automatic reconnection. A production version would encode these
  as an automated suite.

---

## Building an APK

The repo includes an `eas.json` with an APK-producing `preview` profile:

```bash
cd mobile
npx eas login          # free Expo account
npx eas build -p android --profile preview
```

EAS returns a download link when the cloud build finishes. Set `EXPO_PUBLIC_API_URL` in the
`preview` profile's `env` block to a URL the phone can actually reach — a LAN IP for local testing,
or a deployed backend URL. A build pointing at `localhost` will install fine and then fail to
connect.

If you would rather not build, the app runs in **Expo Go** by scanning the QR code from
`npx expo start`, which is enough for a screen recording.

---

## Troubleshooting

| Symptom | Cause |
|---|---|
| "Could not reach the server at …" | Backend not running, or `EXPO_PUBLIC_API_URL` points at `localhost` from a physical device |
| Banner stuck on "Connecting…" | REST reachable but the socket is not — check `CLIENT_ORIGIN` and that no proxy is blocking WebSockets |
| `.env` change had no effect | Metro inlines env vars at build time — restart `npx expo start` |
| `Port 4000 is already in use` | Set a different `PORT` in `server/.env` |
| History empty after restart | Check `server/data/chat.db` exists; `DB_PATH` is resolved relative to `server/` |
