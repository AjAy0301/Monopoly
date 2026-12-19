# Changelog

## Unreleased

### 2026-12-19

- Fixed the new lobby, room and API import paths and Next.js route parameter types.
- Switched the web build from static export to a server build so API routes compile and run; the standalone offline builder remains available through `npm run offline`.
- Added multiplayer lobby at `/lobby` with room creation, join-by-code and public room listing.
- Added room page at `/room/[id]` with Supabase Realtime Broadcast for state sync and Presence for online indicators.
- Added Supabase PostgreSQL schema (rooms, actions, room_presence tables) with RLS policies and broadcast triggers.
- Added Zustand multiplayer store for connection state, room management and bot control.
- Added `/api/rooms` and `/api/rooms/[id]` and `/api/rooms/[id]/actions` REST endpoints.
- Added visual effects layer: particle bursts on actions, screen shake on big payments, toast notifications, turn timer, expanded sound effects.
- Added Supabase client library, multiplayer helpers (createRoom, joinRoom, submitAction, fetchLobby, leaveRoom).
- Added Deno Edge Function scaffold for authoritative server-side game engine.
- Local game page now links to the multiplayer lobby via a players icon in the header.

## Unreleased

### 2026-12-19

- Initialized Git and added collaboration instructions.
- Added the extracted project brief, context, dependency graph and maintenance guidelines.
- Added the 40-space Metro India configuration and reproducible economy generator using Section 8 prices.
- Implemented movement, doubles, Compliance Hold entry and rent calculations. Added four Node tests.
- Made Metro India playable in the browser with two to four seats, same-device turns, bots, saved matches and rematches. Added a standalone offline HTML build.
- Added purchases, auctions, trading, development, mortgages, liquidation, bankruptcy, Compliance Hold, tax choices and two 16-card decks.
- Added an eight-round Sprint and net-worth tiebreaks after 40 rounds in Quick Game or 60 in Classic to avoid stalled matches.
- Added a responsive board, group list, portfolios, game log, sound toggle, optional fast bot turns, reduced motion and original Mumbai and animal art.
- Added strict TypeScript checks, 54 seeded match cases, engine tests and a Chrome test covering turn restoration, mobile play and rematches.
- Expanded the README with private repository setup, local launch, restart and offline play instructions.
