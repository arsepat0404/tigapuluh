# Plan — Game "30" (Tiga Puluhan / Telung Puluh) PWA

A multiplayer card game PWA with Arsepat branding, realtime sync, and leaderboard.

## Scope & approach

This is a large build. I'll deliver it in **3 phases** so you can review progress and we don't end up with a half-broken giant change. After each phase the app is runnable.

### Phase 1 — Foundation (this turn)

- Enable Lovable Cloud (Supabase) — needed for realtime, DB, leaderboard.
- Design system in `src/styles.css` (Arsepat royal noir tokens, fonts, button variants).
- PWA setup: manifest, theme color, 30 icon, `overscroll-behavior: none` (disable pull-to-refresh).
- Shared components: `ArsepatLogo`, `Footer` (sticky non-overlap via flex), `GameHubCard`, `CardFace`, `CardBack` (with diagonal ARSEPAT watermark).
- Routes (TanStack file-based):
  - `/` → Gateway (kode akses `akusayangarsepat`, stored in localStorage)
  - `/lobby` → Create/Join room + Leaderboard + GameHub card
  - `/room/$code` → Waiting room + chat + GameHub card
  - `/game/$code` → Game board + reveal/result (same route, phase-switched)
- Database schema (migration): `rooms`, `players`, `game_rounds`, `player_hands`, `chat_messages` + RLS + GRANTs. Anon access (no auth, nickname only) with narrow policies keyed by room code.
- Pure game logic module (`gameLogic.ts`, `cardUtils.ts`) with unit-testable functions: deck/shuffle, card values (A=1, J/Q/K=10), score → condition (menang murni 30 / 5+ kartu <20, menang biasa, kalah biasa, kobong), points (+5/+2/0/−1), tie handling.

### Phase 2 — Multiplayer realtime

- `useRoom`, `useGame`, `useChat`, `useReconnect` hooks on Supabase Realtime channels.
- Server-authoritative actions via `createServerFn` (draw card, pass, start round, reveal). Other players' hands never sent to client until reveal phase — server only broadcasts card counts.
- Turn order: random round 1; kobong-first next rounds (random among multiple kobong).
- Edge cases: deck exhaustion → auto-pass remaining → reveal; disconnect 60s grace → auto-pass; host migration on host leave.
- Lobby leaderboard (top 5 by `poin_total`).
- Chat with quick emoji bar, sender color (host=lime, others=cyan/rotate).

### Phase 3 — Polish & integrations

- Reveal screen: 3-2-1-BUKA! countdown, simultaneous flip animation, ranked result cards (🥇🥈🥉💀), "Main Lagi" (host-only).
- Desktop layout (≥768px): 2-column with permanent chat sidebar, larger cards, hover lift, keyboard shortcuts (Space=draw, Enter=pass/send).
- Offline banner + reconnect indicator (Page Visibility heartbeat).
- Google Sheets sync via server route `/api/public/sheets-sync` (HMAC-verified, triggered on round end). Will request Google service account credentials when we reach this step.

## Technical notes

- TanStack Start + React 19 + Tailwind v4 (CSS-first tokens in `src/styles.css`).
- No auth — identity is `player_id` (uuid in localStorage) + nickname. RLS policies allow anon read/write scoped to room membership via the client's player_id passed as a header/param and verified server-side in server functions.
- Card secrecy enforced server-side: client subscribes to a public room channel (counts/turn/phase) and a private per-player channel (own hand). Other hands only land in `player_hands` rows the client can read after `round.status = 'revealed'`.
- Footer kept on-screen via app shell: `min-h-dvh flex flex-col`, footer is last flex child (not `fixed`), inner scroll area is `flex-1 overflow-auto`.
- ARSEPAT watermark on card backs: SVG `<text>` rotated 35°, fill `#2a4a2a`.

## Open questions before I start

1. **Google Sheets sync**: this needs a Google service account + spreadsheet ID you control. OK to defer to Phase 3 and stub the edge call until you provide credentials?
2. **Gateway code**: hardcoding `akusayangarsepat` in client code means anyone can read it via devtools. Acceptable for this use case (informal gate), or want it server-validated? I'll go with client-side as specified unless you say otherwise.
3. **Confirm phased delivery** (Foundation → Multiplayer → Polish) vs. one giant attempt. Phased is safer; I recommend phased.

Reply with answers (or just "go" to proceed with phased + defer Sheets + client-side gate) and I'll start Phase 1.