# Radius Chat

Simple, scalable real‑time chat built with Node.js + React. It supports group rooms and direct messages, shows presence and typing indicators, and is designed with availability as the primary goal while maintaining practical consistency for users.

## Intent and Product Decisions
- Core goals
  - Send messages in real time without page refresh.
  - Show who sent each message and who is online.
  - Keep recent history so users have context on load.
- Deliberate choices
  - Availability over strict consistency: the system stays responsive during partial failures and across nodes. Presence/typing are eventually consistent; messages are written durably.
  - Multiple rooms by default (lobby/tech/random) to avoid crowding.
  - Lightweight identity: anonymous by default with user‑set nickname. Clients keep a stable userId locally.
  - Direct messages: private one‑to‑one channels in addition to rooms.

## Architecture (High Level)
- Client (React + Vite)
  - Connects via Socket.IO.
  - Screens: room chat; direct message thread.
  - Features: nickname, presence list, typing indicator, message composer, history fetch.
- Server (Node.js)
  - HTTP: Express app with health endpoint.
  - Realtime: Socket.IO; Redis adapter enabled when `REDIS_URL` is set to support multi‑server pub/sub.
  - Persistence: MongoDB for users/rooms/messages (optional dev fallback to in‑memory if Mongo is not reachable).
  - Presence/typing service: in‑memory for single node; Redis‑backed for multi‑node.

Key source files
- Server
  - Entry: [server/src/index.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/index.js)
  - Config: [server/src/config.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/config.js)
  - HTTP: [server/src/server.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/server.js)
  - Socket.IO + adapter: [server/src/realtime/socket.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/realtime/socket.js)
  - Chat handlers: [server/src/handlers/chatHandlers.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/handlers/chatHandlers.js)
  - Persistence: [server/src/db.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/db.js)
  - Presence services:
    - Aggregator: [server/src/services/presence.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/services/presence.js)
    - Memory: [server/src/services/presence.memory.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/services/presence.memory.js)
    - Redis: [server/src/services/presence.redis.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/server/src/services/presence.redis.js)
- Client
  - App shell: [client/src/App.jsx](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/client/src/App.jsx)
  - Hook: [client/src/hooks/useChat.js](file:///c:/Users/shubh/OneDrive/Desktop/PersonalProjects/Radius/client/src/hooks/useChat.js)
  - Components: Header, RoomSelector, PresenceList, MessageList, Composer

## Availability > Consistency (Trade‑off)
- Why availability first
  - Chat should feel responsive even if some nodes or links are impaired. Users should keep sending/receiving messages and seeing active users with minimal disruption.
- Where we relax consistency
  - Presence and typing are eventually consistent. Minor delays or brief staleness may appear during node failover or transient network issues.
  - Message ordering across nodes may vary slightly if events race; clients rely on server timestamps for ordering at render time.
- Where we enforce consistency
  - Messages are durably written to MongoDB before broadcast. Each message includes a server timestamp and unique ID returned to the client.
  - Client sends `clientMessageId` for idempotency; the server deduplicates per‑client sends to avoid duplicates on retries.

## Scaling and High Throughput
- Horizontal scale
  - Multiple Node servers behind a load balancer share a single Redis for pub/sub and a MongoDB cluster for storage.
  - Socket.IO Redis adapter ensures room and DM events reach users across instances.
- Efficient room fanout
  - Uses Socket.IO rooms; a single emit is fanned out to all sockets in that room by the adapter.
- Redis presence
  - Per‑room member sets and per‑user refcounts; stable across nodes; fast membership queries.
  - Typing tracked with short TTL per user; brief staleness is acceptable.
- MongoDB
  - Message index on `{ room, ts }` for fast “last N” fetch (50 by default). Users get quick context without heavy queries.
- Backpressure and resilience
  - Client acks prevent duplicate UI messages and provide delivery confirmation.
  - Minimal payloads (no oversized histories by default). Pagination can be added without changing the protocol.

## Data Model (MongoDB)
- Users: `{ _id: userId, name, createdAt, updatedAt, lastSeenAt }`
- Rooms: `{ id, name, type, createdAt }` (upserted on join)
- Messages:
  - Group: `{ _id, room, type: 'group', senderId, senderName, text, ts }`
  - DM: `{ _id, room: sortedKey(u1,u2), type: 'dm', senderId, senderName, text, ts, participants: [u1,u2] }`
- Indexes
  - `messages(room, ts)` for ordered retrieval by room/channel.

## Socket Events (Contract)
- Client → Server
  - `set_nickname` `{ name }` → ack `{ ok, name? }`
  - `join` `{ room }` → ack `{ ok, room, messages: [...] }`
  - `send_message` `{ text, clientMessageId }` → ack `{ ok, id }`
  - `typing` `{ isTyping }` (room context)
  - `dm_history` `{ userId }` → ack `{ ok, messages: [...] }`
  - `send_dm` `{ toUserId, text, clientMessageId }` → ack `{ ok, id }`
- Server → Client
  - `presence` `[{ userId, name }]`
  - `typing` `["name1","name2", ...]`
  - `message` `{ id, userId, name, text, ts }`
  - `dm_message` `{ id, fromId, toId, name, text, ts }`

## Setup (Single Instance)
Prerequisites
- Node 18+
- MongoDB (local or remote)
- Optional Redis (not required for single node; required for multi‑node)

Server
1. `cd server`
2. `npm install`
3. Set environment variables (PowerShell examples):
   - `$env:MONGO_URL="mongodb://127.0.0.1:27017"`
   - `$env:MONGO_DB_NAME="radius_chat"`
   - `$env:CLIENT_ORIGIN="http://localhost:5173"`
   - `$env:PORT="4010"`
   - Optional: `$env:REDIS_URL="redis://127.0.0.1:6379"`
4. `npm run dev`

Client
1. `cd client`
2. `npm install`
3. Set environment variables:
   - `$env:VITE_SERVER_URL="http://localhost:4010"`
4. `npm run dev` → open http://localhost:5173/

## Multi‑Server (Scale‑Out)
- Start two server instances with the same `MONGO_URL`, `MONGO_DB_NAME`, and `REDIS_URL` but different ports:
  - Instance A: `PORT=4010`
  - Instance B: `PORT=4011`
- Put both behind a load balancer:
  - For WebSocket/WebTransport, enable sticky sessions (affinity) at the LB for best performance.
  - CORS `CLIENT_ORIGIN` must include the client origin.
- Client `VITE_SERVER_URL` can point to either instance or to an LB URL.

## Operational Notes
- Health endpoint: `GET /healthz` returns `{ status: "ok" }`.
- Logging/metrics can be added around joins/leaves and message rates to support SLOs.
- For production:
  - Use managed Redis and MongoDB.
  - Configure LB with sticky sessions and idle timeouts appropriate for WebSocket.
  - Add rate limiting and auth (JWT/OAuth) if needed.

## Known Limitations and Future Work
- Pagination for older history (rooms and DMs) is not yet exposed.
- Presence may briefly lag across nodes; Redis design favors availability.
- No authentication included; identities are anonymous by default.
- Enhancements to consider
  - Read receipts and per‑message delivery status.
  - Message edits/deletes with event sourcing.
  - Full observability: structured logs, metrics, tracing.
  - Redis‑backed presence per‑connection keys for stronger crash recovery.

## Why This Works at Scale
- Availability: chat remains usable under partial failures; Redis adapter keeps rooms in sync across nodes; Mongo persists messages durably.
- Practical consistency: message writes are acknowledged and uniquely identified; presence/typing are eventually consistent with short TTLs to minimize staleness.
- Throughput: horizontal servers + room fanout + indexed reads; minimal payloads and idempotent sends reduce work per message.
