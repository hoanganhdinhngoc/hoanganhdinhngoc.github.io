# Blind Bearing Online Relay (Cloudflare Workers + Durable Objects)

Modeled directly after the NieR Chess online architecture (`chess/worker/`).

## Deploy
```bash
cd fun/self-made/blind-bearing/cloudflare-worker
npx wrangler deploy
```

Default custom domain route:
- HTTP: `https://blind-bearing-ws.hoanganhdinhngoc.io.vn`
- WebSocket: `wss://blind-bearing-ws.hoanganhdinhngoc.io.vn/ws/:ROOM_CODE`

Users can also override the relay URL directly in **Settings → Game & Assets** or via `?server=https://...` query parameter.

## Privacy & Fog of War
- Private fleet drafts and secret deployment coordinates are persisted in SQLite inside `BlindBearingRoom` until both players confirm ready.
- `battle_start` sends each player **only** their own ship deployment coordinates; opponent coordinates stay concealed under Fog of War.
- Rooms auto-clean 6 hours after the last active WebSocket disconnects.
