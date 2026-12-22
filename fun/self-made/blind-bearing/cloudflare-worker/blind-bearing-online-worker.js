import { DurableObject } from "cloudflare:workers";

const ROOM_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RESERVED_CLOSE_CODES = new Set([1004, 1005, 1006, 1015]);

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS },
  });
}

function cleanName(raw, fallback) {
  return String(raw == null ? "" : raw).trim().slice(0, 24) || fallback;
}

function randomToken(len = 24) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").slice(0, len);
}

function randomRoomId(len = 6) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += ROOM_CHARS[bytes[i] % ROOM_CHARS.length];
  return out;
}

function publicState(st) {
  if (!st) return null;
  return {
    roomId: st.roomId,
    status: st.status,
    mapPresetId: st.mapPresetId,
    mapSeed: st.mapSeed,
    turn: st.turn,
    activeSide: st.activeSide,
    drafts: {
      BLUE: Array.isArray(st.secretDrafts && st.secretDrafts.BLUE) ? st.secretDrafts.BLUE : [],
      RED: Array.isArray(st.secretDrafts && st.secretDrafts.RED) ? st.secretDrafts.RED : [],
    },
    players: {
      BLUE: st.players.BLUE ? {
        name: st.players.BLUE.name,
        faction: st.players.BLUE.faction,
        connected: !!st.players.BLUE.connected,
        fleetReady: !!st.players.BLUE.fleetReady,
        deployReady: !!st.players.BLUE.deployReady,
      } : null,
      RED: st.players.RED ? {
        name: st.players.RED.name,
        faction: st.players.RED.faction,
        connected: !!st.players.RED.connected,
        fleetReady: !!st.players.RED.fleetReady,
        deployReady: !!st.players.RED.deployReady,
      } : null,
    },
    createdAt: st.createdAt,
    updatedAt: st.updatedAt,
  };
}

export class BlindBearingRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(
        "CREATE TABLE IF NOT EXISTS room_state (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)"
      );
    });
  }

  loadState() {
    const rows = this.ctx.storage.sql.exec("SELECT data FROM room_state WHERE id = 1").toArray();
    if (!rows.length) return null;
    try { return JSON.parse(rows[0].data); } catch { return null; }
  }

  saveState(st) {
    st.updatedAt = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO room_state (id, data) VALUES (1, ?)",
      JSON.stringify(st)
    );
  }

  async scheduleCleanup() {
    await this.ctx.storage.setAlarm(Date.now() + 6 * 3600 * 1000);
  }

  async alarm() {
    if (this.ctx.getWebSockets().length === 0) {
      this.ctx.storage.sql.exec("DELETE FROM room_state WHERE id = 1");
    } else {
      await this.scheduleCleanup();
    }
  }

  sendTo(ws, msg) {
    try { ws.send(JSON.stringify(msg)); } catch { /* ignore */ }
  }

  broadcast(msg, excludeWs = null) {
    const payload = JSON.stringify(msg);
    for (const sock of this.ctx.getWebSockets()) {
      if (excludeWs && sock === excludeWs) continue;
      try { sock.send(payload); } catch { /* ignore */ }
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "POST" && url.pathname === "/init") {
      const body = await request.json();
      let hostFaction = body.faction === "CRN" ? "CRN" : (body.faction === "UFN" ? "UFN" : "random");
      if (hostFaction === "random") {
        const b = new Uint8Array(1);
        crypto.getRandomValues(b);
        hostFaction = b[0] % 2 === 0 ? "UFN" : "CRN";
      }
      const guestFaction = hostFaction === "UFN" ? "CRN" : "UFN";
      const now = new Date().toISOString();

      const st = {
        roomId: String(body.roomId || ""),
        status: "waiting",
        mapPresetId: String(body.mapPresetId || "ARCHIPELAGO_CLASSIC"),
        mapSeed: String(body.mapSeed || "BB-ONLINE"),
        hostToken: String(body.hostToken || randomToken()),
        guestToken: null,
        hostSide: "BLUE",
        turn: 1,
        activeSide: "BLUE",
        players: {
          BLUE: { name: cleanName(body.name, "Admiral"), faction: hostFaction, connected: false, fleetReady: false, deployReady: false },
          RED: { name: "", faction: guestFaction, connected: false, fleetReady: false, deployReady: false },
        },
        secretDrafts: { BLUE: null, RED: null },
        secretDeploys: { BLUE: null, RED: null },
        createdAt: now,
        updatedAt: now,
      };
      this.saveState(st);
      await this.scheduleCleanup();
      return jsonResponse({
        ok: true,
        roomId: st.roomId,
        hostSide: "BLUE",
        hostFaction,
        mapPresetId: st.mapPresetId,
        mapSeed: st.mapSeed,
      });
    }

    if (request.method === "GET" && url.pathname === "/status") {
      const st = this.loadState();
      if (!st) return jsonResponse({ ok: false, error: "room_not_found" }, 404);
      return jsonResponse({
        ok: true,
        roomId: st.roomId,
        status: st.status,
        mapPresetId: st.mapPresetId,
        mapSeed: st.mapSeed,
        full: !!(st.hostToken && st.guestToken),
      });
    }

    if (url.pathname === "/ws") {
      if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") {
        return jsonResponse({ ok: false, error: "upgrade_required" }, 426);
      }
      const st = this.loadState();
      if (!st) return jsonResponse({ ok: false, error: "room_not_found" }, 404);

      const tokenParam = url.searchParams.get("token") || "";
      const nameParam = cleanName(url.searchParams.get("name"), "Commander");

      let side = null;
      let token = tokenParam;
      if (tokenParam && tokenParam === st.hostToken) {
        side = "BLUE";
      } else if (tokenParam && st.guestToken && tokenParam === st.guestToken) {
        side = "RED";
      } else if (!st.guestToken) {
        side = "RED";
        token = randomToken();
        st.guestToken = token;
        st.players.RED.name = nameParam;
        if (st.status === "waiting") st.status = "setup";
      } else {
        return jsonResponse({ ok: false, error: "room_full" }, 403);
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      server.serializeAttachment({ side, token });
      this.ctx.acceptWebSocket(server);

      if (st.players[side]) {
        st.players[side].connected = true;
        if (nameParam) st.players[side].name = nameParam;
      }
      this.saveState(st);

      const pub = publicState(st);
      this.sendTo(server, {
        type: "room_state",
        yourToken: token,
        yourSide: side,
        yourFaction: st.players[side].faction,
        state: pub,
      });

      if (side === "RED" && st.players.BLUE.connected) {
        this.broadcast({ type: "guest_joined", state: pub }, server);
      } else {
        this.broadcast({ type: "opponent_status", side, connected: true, name: st.players[side].name }, server);
      }
      await this.scheduleCleanup();

      return new Response(null, { status: 101, webSocket: client });
    }

    return jsonResponse({ ok: false, error: "not_found" }, 404);
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(String(raw || "")); } catch { return; }
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "ping") { this.sendTo(ws, { type: "pong" }); return; }

    const att = ws.deserializeAttachment();
    if (!att || !att.side) return;
    const side = att.side;
    const st = this.loadState();
    if (!st) return;

    if (msg.type === "map_update") {
      if (side !== "BLUE" || (st.status !== "waiting" && st.status !== "setup")) return;
      if (typeof msg.mapPresetId === "string" && msg.mapPresetId.trim()) {
        st.mapPresetId = msg.mapPresetId.trim().slice(0, 48);
      }
      if (typeof msg.mapSeed === "string" && msg.mapSeed.trim()) {
        st.mapSeed = msg.mapSeed.trim().slice(0, 32);
      }
      this.saveState(st);
      this.broadcast({
        type: "map_update",
        mapPresetId: st.mapPresetId,
        mapSeed: st.mapSeed,
        state: publicState(st),
      }, ws);
      return;
    }

    if (msg.type === "draft_update") {
      if (st.status !== "waiting" && st.status !== "setup") return;
      if (!Array.isArray(msg.draft)) return;
      st.secretDrafts[side] = msg.draft.slice(0, 6);
      st.players[side].fleetReady = false;
      this.saveState(st);
      this.broadcast({
        type: "draft_update",
        side,
        draft: st.secretDrafts[side],
        state: publicState(st),
      }, ws);
      return;
    }

    if (msg.type === "fleet_ready") {
      if (!Array.isArray(msg.draft) || !msg.draft.length) return;
      st.secretDrafts[side] = msg.draft.slice(0, 6);
      st.players[side].fleetReady = true;
      if (st.players.BLUE.fleetReady && st.players.RED.fleetReady) {
        st.status = "deploy";
        this.saveState(st);
        for (const sock of this.ctx.getWebSockets()) {
          const sa = sock.deserializeAttachment();
          if (!sa) continue;
          // Send only the room's own confirmed drafts + public state until deployment finishes
          this.sendTo(sock, {
            type: "deploy_start",
            drafts: { BLUE: st.secretDrafts.BLUE, RED: st.secretDrafts.RED },
            state: publicState(st),
          });
        }
      } else {
        this.saveState(st);
        this.broadcast({ type: "room_state", state: publicState(st) });
      }
      return;
    }

    if (msg.type === "deploy_ready") {
      if (!Array.isArray(msg.positions)) return;
      st.secretDeploys[side] = msg.positions;
      st.players[side].deployReady = true;
      if (st.players.BLUE.deployReady && st.players.RED.deployReady) {
        st.status = "playing";
        st.activeSide = "BLUE";
        st.turn = 1;
        this.saveState(st);
        // Server-authoritative privacy: send each player ONLY their own ships' exact coords (opponent coords withheld via Fog of War)!
        for (const sock of this.ctx.getWebSockets()) {
          const sa = sock.deserializeAttachment();
          if (!sa) continue;
          this.sendTo(sock, {
            type: "battle_start",
            yourSide: sa.side,
            ownPositions: st.secretDeploys[sa.side],
            state: publicState(st),
          });
        }
      } else {
        this.saveState(st);
        this.broadcast({ type: "room_state", state: publicState(st) });
      }
      return;
    }

    if (msg.type === "turn_commit") {
      if (st.status !== "playing" || st.activeSide !== side) return;
      st.activeSide = side === "BLUE" ? "RED" : "BLUE";
      if (st.activeSide === "BLUE") st.turn += 1;
      this.saveState(st);
      this.broadcast({
        type: "turn_commit",
        fromSide: side,
        turn: st.turn,
        activeSide: st.activeSide,
        payload: msg.payload || {},
      }, ws);
      return;
    }

    if (msg.type === "resign") {
      st.status = "ended";
      this.saveState(st);
      this.broadcast({ type: "game_over", winner: side === "BLUE" ? "RED" : "BLUE", reason: "resign" });
      return;
    }

    if (msg.type === "leave") {
      if (st.players[side]) st.players[side].connected = false;
      this.saveState(st);
      this.broadcast({ type: "opponent_left", side, name: st.players[side].name }, ws);
      try { ws.close(1000, "left"); } catch { /* ignore */ }
    }
  }

  handleDisconnect(ws) {
    const att = ws.deserializeAttachment();
    if (!att || !att.side) return;
    const st = this.loadState();
    if (!st) return;
    if (st.players[att.side]) st.players[att.side].connected = false;
    this.saveState(st);
    this.broadcast({ type: "opponent_status", side: att.side, connected: false, name: st.players[att.side].name }, ws);
  }

  async webSocketClose(ws, code, reason) {
    this.handleDisconnect(ws);
    try {
      ws.close(code >= 1000 && code < 5000 && !RESERVED_CLOSE_CODES.has(code) ? code : 1000, reason || "");
    } catch { /* ignore */ }
  }

  async webSocketError(ws) {
    this.handleDisconnect(ws);
  }
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({ ok: true, service: "blind-bearing-online", ts: Date.now() });
    }

    if (request.method === "POST" && url.pathname === "/api/rooms") {
      let body = {};
      try { body = await request.json(); } catch { body = {}; }
      const roomId = randomRoomId(6);
      const hostToken = randomToken(24);
      const id = env.BB_ROOMS.idFromName(roomId);
      const stub = env.BB_ROOMS.get(id);
      const initRes = await stub.fetch("https://room/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          hostToken,
          name: body.name,
          faction: body.faction,
          mapPresetId: body.mapPresetId,
          mapSeed: body.mapSeed,
        }),
      });
      if (!initRes.ok) return jsonResponse({ ok: false, error: "room_init_failed" }, 500);
      const info = await initRes.json();
      return jsonResponse({ ...info, hostToken });
    }

    if (request.method === "GET" && url.pathname.startsWith("/api/rooms/")) {
      const roomId = url.pathname.slice(11).trim().toUpperCase();
      if (!/^[A-Z0-9]{4,16}$/.test(roomId)) return jsonResponse({ ok: false, error: "invalid_room" }, 400);
      const stub = env.BB_ROOMS.get(env.BB_ROOMS.idFromName(roomId));
      return stub.fetch(new Request("https://room/status", { method: "GET" }));
    }

    if (url.pathname.startsWith("/ws/")) {
      const roomId = url.pathname.slice(4).trim().toUpperCase();
      if (!/^[A-Z0-9]{4,16}$/.test(roomId)) return jsonResponse({ ok: false, error: "invalid_room" }, 400);
      const stub = env.BB_ROOMS.get(env.BB_ROOMS.idFromName(roomId));
      const doUrl = new URL("https://room/ws");
      doUrl.search = url.search;
      return stub.fetch(new Request(doUrl.toString(), request));
    }

    return jsonResponse({ ok: false, error: "not_found" }, 404);
  },
};
