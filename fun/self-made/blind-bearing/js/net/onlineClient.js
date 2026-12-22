(function (BB) {
  'use strict';

  var DEFAULT_SERVER_HTTP = 'https://blind-bearing-ws.hoanganhdinhngoc.io.vn';
  var RELAY_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  var ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var SERVER_STORAGE_KEY = 'bb_online_server';
  var NAME_STORAGE_KEY = 'bb_player_name';
  var RECONNECT_DELAYS = [1000, 2000, 3500, 5000, 5000];
  var CF_TIMEOUT_MS = 1600;

  var ws = null;
  var mqttWs = null;
  var mqttBuf = new Uint8Array(0);
  var mqttPacketId = 1;
  var pingTimer = null;
  var reconnectTimer = null;
  var reconnectAttempt = 0;
  var manualClose = false;
  var handlers = {};
  var clientId = 'bb_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36).slice(-4);
  var relayMeta = null;
  var activeMetaCb = null;

  var utf8Enc = (typeof TextEncoder !== 'undefined') ? new TextEncoder() : null;
  var utf8Dec = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8') : null;

  var session = {
    active: false,
    transport: 'cloudflare', // 'cloudflare' | 'cloud-relay'
    roomId: null,
    inviteUrl: null,
    role: null,
    token: null,
    yourSide: null,
    yourFaction: null,
    name: '',
    opponentName: '',
    opponentFaction: null,
    opponentConnected: false,
    mapPresetId: 'ARCHIPELAGO_CLASSIC',
    mapSeed: null,
    drafts: { BLUE: [], RED: [] },
    fleetReady: { BLUE: false, RED: false },
    deployReady: { BLUE: false, RED: false },
    status: 'idle',
    connected: false,
    battleStarted: false
  };

  function encodeUtf8(str) {
    if (utf8Enc) return utf8Enc.encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | (c >> 6), 128 | (c & 63));
      else out.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63));
    }
    return new Uint8Array(out);
  }

  function decodeUtf8(bytes) {
    if (utf8Dec) return utf8Dec.decode(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return s;
  }

  function mqttEncodeLen(len) {
    var out = [];
    do {
      var b = len % 128;
      len = Math.floor(len / 128);
      if (len > 0) b |= 128;
      out.push(b);
    } while (len > 0);
    return out;
  }

  function mqttStrBytes(s) {
    var u = encodeUtf8(String(s || ''));
    var out = new Uint8Array(2 + u.length);
    out[0] = (u.length >> 8) & 0xff;
    out[1] = u.length & 0xff;
    out.set(u, 2);
    return out;
  }

  function mqttBuildPacket(headerByte, varHeader, payload) {
    var vh = varHeader || new Uint8Array(0);
    var pl = payload || new Uint8Array(0);
    var rem = mqttEncodeLen(vh.length + pl.length);
    var out = new Uint8Array(1 + rem.length + vh.length + pl.length);
    out[0] = headerByte;
    out.set(rem, 1);
    out.set(vh, 1 + rem.length);
    out.set(pl, 1 + rem.length + vh.length);
    return out;
  }

  function mqttConnectPacket(cid) {
    var proto = mqttStrBytes('MQTT');
    var vh = new Uint8Array(proto.length + 4);
    vh.set(proto, 0);
    vh[proto.length] = 4;     // MQTT 3.1.1
    vh[proto.length + 1] = 2; // Clean session
    vh[proto.length + 2] = 0;
    vh[proto.length + 3] = 45;// Keep-alive 45s
    return mqttBuildPacket(0x10, vh, mqttStrBytes(cid));
  }

  function mqttSubscribePacket(topics) {
    var pid = (mqttPacketId++) & 0xffff;
    if (pid === 0) pid = mqttPacketId++;
    var vh = new Uint8Array([(pid >> 8) & 0xff, pid & 0xff]);
    var chunks = [];
    var total = 0;
    for (var i = 0; i < topics.length; i++) {
      var tb = mqttStrBytes(topics[i]);
      chunks.push(tb);
      total += tb.length + 1;
    }
    var pl = new Uint8Array(total);
    var off = 0;
    for (var j = 0; j < chunks.length; j++) {
      pl.set(chunks[j], off);
      off += chunks[j].length;
      pl[off++] = 0; // QoS 0
    }
    return mqttBuildPacket(0x82, vh, pl);
  }

  function mqttPublishPacket(topic, strPayload, retain) {
    var vh = mqttStrBytes(topic);
    var pl = encodeUtf8(strPayload);
    return mqttBuildPacket(retain ? 0x31 : 0x30, vh, pl);
  }

  function appendBytes(a, b) {
    if (!a || !a.length) return b;
    var out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  function randomRoomCode(len) {
    var out = '';
    for (var i = 0; i < (len || 6); i++) {
      out += ROOM_CHARS.charAt(Math.floor(Math.random() * ROOM_CHARS.length));
    }
    return out;
  }

  function normalizeHttpUrl(raw) {
    var s = String(raw || '').trim().replace(/\/+$/, '');
    if (!s) return DEFAULT_SERVER_HTTP;
    if (/^wss?:\/\//i.test(s)) s = s.replace(/^ws/i, 'http');
    if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
    return s;
  }

  function toWsUrl(httpUrl) {
    return normalizeHttpUrl(httpUrl).replace(/^http/i, 'ws');
  }

  function fetchWithTimeout(url, opts, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) {} }
        reject(new Error('server_unreachable'));
      }, timeoutMs || CF_TIMEOUT_MS);
      var reqOpts = Object.assign({}, opts || {});
      if (ctrl) reqOpts.signal = ctrl.signal;
      fetch(url, reqOpts).then(function (res) {
        clearTimeout(timer);
        resolve(res);
      }).catch(function (err) {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function getServerUrl() {
    try {
      if (typeof window !== 'undefined' && window.location && window.location.search) {
        var sp = new URLSearchParams(window.location.search);
        var q = sp.get('server');
        if (q) return normalizeHttpUrl(q);
      }
      if (typeof localStorage !== 'undefined') {
        var saved = localStorage.getItem(SERVER_STORAGE_KEY);
        if (saved) return normalizeHttpUrl(saved);
      }
    } catch (e) { /* ignore */ }
    return DEFAULT_SERVER_HTTP;
  }

  function setServerUrl(url) {
    var clean = normalizeHttpUrl(url);
    try {
      if (typeof localStorage !== 'undefined') {
        if (!url || clean === DEFAULT_SERVER_HTTP) localStorage.removeItem(SERVER_STORAGE_KEY);
        else localStorage.setItem(SERVER_STORAGE_KEY, clean);
      }
    } catch (e) { /* ignore */ }
    return clean;
  }

  function getSavedPlayerName() {
    try {
      if (typeof localStorage !== 'undefined') {
        return String(localStorage.getItem(NAME_STORAGE_KEY) || '').trim().slice(0, 24);
      }
    } catch (e) { /* ignore */ }
    return '';
  }

  function setSavedPlayerName(name) {
    var clean = String(name || '').trim().slice(0, 24);
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(NAME_STORAGE_KEY, clean);
    } catch (e) { /* ignore */ }
    return clean;
  }

  function extractRoomId(raw) {
    var s = String(raw || '').trim();
    if (!s) return null;
    var candidate = s;
    if (/^https?:\/\//i.test(s) || s.indexOf('?') !== -1 || s.indexOf('=') !== -1 || s.indexOf('/') !== -1) {
      var q = null;
      try {
        var u = new URL(/^https?:\/\//i.test(s) ? s : ('https://dummy.local/' + s.replace(/^\?/, '?')));
        q = u.searchParams.get('room') || u.searchParams.get('join');
      } catch (e) {
        var m = s.match(/[?&](?:room|join)=([A-Za-z0-9]+)/i);
        if (m) q = m[1];
      }
      if (!q) return null;
      candidate = q;
    }
    var clean = String(candidate || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4 || clean.length > 16) return null;
    return clean;
  }

  function buildInviteUrl(roomId) {
    var id = encodeURIComponent(String(roomId || '').trim().toUpperCase());
    if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
      var path = window.location.pathname || '/';
      if (!path.endsWith('/') && !/\.html?$/i.test(path)) path += '/';
      return window.location.origin + path + '?room=' + id;
    }
    return 'https://hoanganhdinhngoc.github.io/fun/self-made/blind-bearing/?room=' + id;
  }

  function resetSession() {
    relayMeta = null;
    session.active = false;
    session.transport = 'cloudflare';
    session.roomId = null;
    session.inviteUrl = null;
    session.role = null;
    session.token = null;
    session.yourSide = null;
    session.yourFaction = null;
    session.name = '';
    session.opponentName = '';
    session.opponentFaction = null;
    session.opponentConnected = false;
    session.mapPresetId = 'ARCHIPELAGO_CLASSIC';
    session.mapSeed = null;
    session.drafts = { BLUE: [], RED: [] };
    session.fleetReady = { BLUE: false, RED: false };
    session.deployReady = { BLUE: false, RED: false };
    session.status = 'idle';
    session.connected = false;
    session.battleStarted = false;
  }

  function clearTimers() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  }

  function closeSocketOnly() {
    clearTimers();
    if (ws) {
      var cur = ws;
      ws = null;
      cur.onopen = null;
      cur.onmessage = null;
      cur.onerror = null;
      cur.onclose = null;
      try { cur.close(1000, 'close'); } catch (e) { /* ignore */ }
    }
    if (mqttWs) {
      var mcur = mqttWs;
      mqttWs = null;
      mcur.onopen = null;
      mcur.onmessage = null;
      mcur.onerror = null;
      mcur.onclose = null;
      try { mcur.close(1000, 'close'); } catch (e) { /* ignore */ }
    }
    mqttBuf = new Uint8Array(0);
    activeMetaCb = null;
    session.connected = false;
  }

  function roomTopicMeta(roomId) {
    return 'blind-bearing/v1/room/' + roomId + '/meta';
  }

  function roomTopicEvt(roomId) {
    return 'blind-bearing/v1/room/' + roomId + '/evt';
  }

  function publishRelayMeta(patch) {
    if (session.transport !== 'cloud-relay' || !mqttWs || mqttWs.readyState !== 1 || !session.roomId) return;
    relayMeta = Object.assign({}, relayMeta || {}, patch || {}, {
      roomId: session.roomId,
      updatedAt: Date.now()
    });
    mqttWs.send(mqttPublishPacket(roomTopicMeta(session.roomId), JSON.stringify(relayMeta), true));
  }

  function sendJson(obj) {
    if (session.transport === 'cloud-relay') {
      if (!mqttWs || mqttWs.readyState !== 1 || !session.roomId) return false;
      try {
        var payload = Object.assign({}, obj, {
          _sender: clientId,
          _side: session.yourSide,
          _ts: Date.now()
        });
        mqttWs.send(mqttPublishPacket(roomTopicEvt(session.roomId), JSON.stringify(payload), false));
        return true;
      } catch (e) {
        return false;
      }
    }
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
    }
  }

  function buildLocalPublicState() {
    return {
      roomId: session.roomId,
      status: session.status,
      mapPresetId: session.mapPresetId,
      mapSeed: session.mapSeed,
      drafts: {
        BLUE: (session.drafts.BLUE || []).slice(),
        RED: (session.drafts.RED || []).slice()
      },
      players: {
        BLUE: {
          name: session.yourSide === 'BLUE' ? session.name : session.opponentName,
          faction: session.yourSide === 'BLUE' ? session.yourFaction : session.opponentFaction,
          connected: session.yourSide === 'BLUE' ? session.connected : session.opponentConnected,
          fleetReady: !!session.fleetReady.BLUE,
          deployReady: !!session.deployReady.BLUE
        },
        RED: {
          name: session.yourSide === 'RED' ? session.name : session.opponentName,
          faction: session.yourSide === 'RED' ? session.yourFaction : session.opponentFaction,
          connected: session.yourSide === 'RED' ? session.connected : session.opponentConnected,
          fleetReady: !!session.fleetReady.RED,
          deployReady: !!session.deployReady.RED
        }
      }
    };
  }

  function syncDraftsFromState(st) {
    if (!st) return;
    if (st.drafts) {
      if (Array.isArray(st.drafts.BLUE)) session.drafts.BLUE = st.drafts.BLUE.slice(0, 6);
      if (Array.isArray(st.drafts.RED)) session.drafts.RED = st.drafts.RED.slice(0, 6);
    }
    if (st.players) {
      if (st.players.BLUE) {
        session.fleetReady.BLUE = !!st.players.BLUE.fleetReady;
        session.deployReady.BLUE = !!st.players.BLUE.deployReady;
      }
      if (st.players.RED) {
        session.fleetReady.RED = !!st.players.RED.fleetReady;
        session.deployReady.RED = !!st.players.RED.deployReady;
      }
    }
  }

  function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'pong') return;

    if (msg.type === 'room_state') {
      if (msg.yourToken) session.token = msg.yourToken;
      if (msg.yourSide) session.yourSide = msg.yourSide;
      if (msg.yourFaction) session.yourFaction = msg.yourFaction;
      var st = msg.state || {};
      session.status = st.status || session.status || 'waiting';
      session.mapPresetId = st.mapPresetId || session.mapPresetId;
      session.mapSeed = st.mapSeed || session.mapSeed;
      syncDraftsFromState(st);
      var oppSide = session.yourSide === 'BLUE' ? 'RED' : 'BLUE';
      var opp = st.players && st.players[oppSide];
      if (opp) {
        session.opponentConnected = !!opp.connected;
        if (opp.name) session.opponentName = opp.name;
        if (opp.faction) session.opponentFaction = opp.faction;
      }
      if (handlers.onRoomState) handlers.onRoomState(msg);
      return;
    }

    if (msg.type === 'guest_joined') {
      var stG = msg.state || {};
      session.status = stG.status || 'setup';
      session.mapPresetId = stG.mapPresetId || session.mapPresetId;
      session.mapSeed = stG.mapSeed || session.mapSeed;
      syncDraftsFromState(stG);
      var oppSideG = session.yourSide === 'BLUE' ? 'RED' : 'BLUE';
      var oppG = stG.players && stG.players[oppSideG];
      if (oppG) {
        session.opponentConnected = !!oppG.connected;
        if (oppG.name) session.opponentName = oppG.name;
        if (oppG.faction) session.opponentFaction = oppG.faction;
      }
      if (handlers.onGuestJoined) handlers.onGuestJoined(msg);
      return;
    }

    if (msg.type === 'map_update') {
      if (msg.mapPresetId) session.mapPresetId = msg.mapPresetId;
      if (msg.mapSeed) session.mapSeed = msg.mapSeed;
      if (msg.state) syncDraftsFromState(msg.state);
      if (handlers.onMapUpdate) handlers.onMapUpdate(msg);
      return;
    }

    if (msg.type === 'draft_update') {
      if (msg.side && Array.isArray(msg.draft)) {
        session.drafts[msg.side] = msg.draft.slice(0, 6);
        session.fleetReady[msg.side] = false;
      }
      if (msg.state) syncDraftsFromState(msg.state);
      if (handlers.onDraftUpdate) handlers.onDraftUpdate(msg);
      return;
    }

    if (msg.type === 'deploy_start') {
      session.status = 'deploy';
      if (msg.drafts) {
        if (Array.isArray(msg.drafts.BLUE)) session.drafts.BLUE = msg.drafts.BLUE.slice(0, 6);
        if (Array.isArray(msg.drafts.RED)) session.drafts.RED = msg.drafts.RED.slice(0, 6);
      }
      if (handlers.onDeployStart) handlers.onDeployStart(msg);
      return;
    }

    if (msg.type === 'battle_start') {
      session.status = 'playing';
      session.battleStarted = true;
      if (handlers.onBattleStart) handlers.onBattleStart(msg);
      return;
    }

    if (msg.type === 'turn_commit') {
      if (handlers.onRemoteTurn) handlers.onRemoteTurn(msg);
      return;
    }

    if (msg.type === 'opponent_status') {
      if (msg.side !== session.yourSide) {
        session.opponentConnected = !!msg.connected;
        if (msg.name) session.opponentName = msg.name;
      }
      if (handlers.onOpponentStatus) handlers.onOpponentStatus(msg);
      return;
    }

    if (msg.type === 'opponent_left') {
      if (msg.side !== session.yourSide) {
        session.opponentConnected = false;
      }
      if (handlers.onOpponentLeft) handlers.onOpponentLeft(msg);
      return;
    }

    if (msg.type === 'game_over') {
      session.status = 'ended';
      if (handlers.onGameOver) handlers.onGameOver(msg);
      return;
    }

    if (msg.type === 'rematch_offer' && handlers.onRematchOffer) handlers.onRematchOffer(msg);
    if (msg.type === 'rematch_start' && handlers.onRematchStart) handlers.onRematchStart(msg);
  }

  function handleRelayEvent(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg._sender === clientId) return;

    var fromSide = msg._side || (session.yourSide === 'BLUE' ? 'RED' : 'BLUE');

    if (msg.type === 'room_probe' && session.role === 'host' && relayMeta) {
      sendJson({ type: 'room_meta', meta: relayMeta });
      return;
    }

    if (msg.type === 'room_meta' && session.role === 'guest' && msg.meta && activeMetaCb) {
      activeMetaCb(msg.meta);
      return;
    }

    if (msg.type === 'guest_hello' && session.role === 'host') {
      if (session.opponentConnected && relayMeta && relayMeta.guestId && relayMeta.guestId !== msg._sender) {
        return;
      }
      session.opponentConnected = true;
      session.opponentName = String(msg.name || 'Commander').slice(0, 24);
      session.opponentFaction = session.yourFaction === 'UFN' ? 'CRN' : 'UFN';
      session.status = 'setup';
      publishRelayMeta({
        status: 'setup',
        guestId: msg._sender,
        guestName: session.opponentName,
        hostDraft: session.drafts.BLUE,
        hostReady: !!session.fleetReady.BLUE
      });
      sendJson({
        type: 'host_welcome',
        mapPresetId: session.mapPresetId,
        mapSeed: session.mapSeed,
        hostName: session.name,
        hostFaction: session.yourFaction,
        guestFaction: session.opponentFaction,
        hostDraft: session.drafts.BLUE,
        hostReady: !!session.fleetReady.BLUE
      });
      if (handlers.onGuestJoined) handlers.onGuestJoined({ state: buildLocalPublicState() });
      return;
    }

    if (msg.type === 'host_welcome' && session.role === 'guest') {
      session.opponentConnected = true;
      session.opponentName = String(msg.hostName || 'Admiral').slice(0, 24);
      session.opponentFaction = msg.hostFaction || 'UFN';
      session.yourFaction = msg.guestFaction || (session.opponentFaction === 'UFN' ? 'CRN' : 'UFN');
      if (msg.mapPresetId) session.mapPresetId = msg.mapPresetId;
      if (msg.mapSeed) session.mapSeed = msg.mapSeed;
      if (Array.isArray(msg.hostDraft)) session.drafts.BLUE = msg.hostDraft.slice(0, 6);
      session.fleetReady.BLUE = !!msg.hostReady;
      session.status = 'setup';
      if (handlers.onRoomState) handlers.onRoomState({ state: buildLocalPublicState() });
      return;
    }

    if (msg.type === 'map_update' && session.role === 'guest') {
      if (msg.mapPresetId) session.mapPresetId = msg.mapPresetId;
      if (msg.mapSeed) session.mapSeed = msg.mapSeed;
      if (handlers.onMapUpdate) handlers.onMapUpdate({ mapPresetId: session.mapPresetId, mapSeed: session.mapSeed, state: buildLocalPublicState() });
      return;
    }

    if (msg.type === 'draft_update') {
      if (Array.isArray(msg.draft)) {
        session.drafts[fromSide] = msg.draft.slice(0, 6);
        session.fleetReady[fromSide] = false;
        if (handlers.onDraftUpdate) handlers.onDraftUpdate({ side: fromSide, draft: session.drafts[fromSide], state: buildLocalPublicState() });
      }
      return;
    }

    if (msg.type === 'fleet_ready') {
      if (Array.isArray(msg.draft)) session.drafts[fromSide] = msg.draft.slice(0, 6);
      session.fleetReady[fromSide] = true;
      if (session.fleetReady.BLUE && session.fleetReady.RED) {
        session.status = 'deploy';
        if (handlers.onDeployStart) {
          handlers.onDeployStart({
            drafts: { BLUE: session.drafts.BLUE.slice(), RED: session.drafts.RED.slice() },
            state: buildLocalPublicState()
          });
        }
      } else if (handlers.onRoomState) {
        handlers.onRoomState({ state: buildLocalPublicState() });
      }
      return;
    }

    if (msg.type === 'deploy_ready') {
      session.deployReady[fromSide] = true;
      if (!session._remoteDeployPositions) session._remoteDeployPositions = {};
      if (Array.isArray(msg.positions)) session._remoteDeployPositions[fromSide] = msg.positions;
      if (session.deployReady.BLUE && session.deployReady.RED) {
        session.status = 'playing';
        session.battleStarted = true;
        if (handlers.onBattleStart) {
          handlers.onBattleStart({
            yourSide: session.yourSide,
            ownPositions: null,
            state: buildLocalPublicState()
          });
        }
      } else if (handlers.onRoomState) {
        handlers.onRoomState({ state: buildLocalPublicState() });
      }
      return;
    }

    if (msg.type === 'turn_commit') {
      if (handlers.onRemoteTurn) handlers.onRemoteTurn(msg);
      return;
    }

    if (msg.type === 'leave') {
      session.opponentConnected = false;
      if (handlers.onOpponentLeft) handlers.onOpponentLeft({ side: fromSide, name: session.opponentName });
    }
  }

  function connectMqttBroker(roomId, brokerIdx, onReady, onMetaMsg, onErr) {
    if (brokerIdx >= RELAY_BROKERS.length) {
      onErr(new Error('server_unreachable'));
      return;
    }
    var url = RELAY_BROKERS[brokerIdx];
    var sock;
    var opened = false;
    var settled = false;
    try {
      sock = new WebSocket(url, ['mqtt']);
    } catch (e) {
      connectMqttBroker(roomId, brokerIdx + 1, onReady, onMetaMsg, onErr);
      return;
    }
    sock.binaryType = 'arraybuffer';
    mqttWs = sock;
    mqttBuf = new Uint8Array(0);

    var openTimer = setTimeout(function () {
      if (!settled) {
        try { sock.close(); } catch (e) {}
        connectMqttBroker(roomId, brokerIdx + 1, onReady, onMetaMsg, onErr);
      }
    }, 5500);

    sock.onopen = function () {
      if (mqttWs !== sock) return;
      opened = true;
      sock.send(mqttConnectPacket(clientId + '_' + Math.floor(Math.random() * 999)));
    };

    sock.onmessage = function (ev) {
      if (mqttWs !== sock) return;
      var chunk = new Uint8Array(ev.data);
      mqttBuf = appendBytes(mqttBuf, chunk);

      while (mqttBuf.length >= 2) {
        var hdr = mqttBuf[0];
        var pktType = hdr >> 4;
        var pos = 1;
        var remLen = 0;
        var mult = 1;
        var doneLen = false;
        while (pos < mqttBuf.length) {
          var b = mqttBuf[pos++];
          remLen += (b & 127) * mult;
          if ((b & 128) === 0) { doneLen = true; break; }
          mult *= 128;
        }
        if (!doneLen || mqttBuf.length < pos + remLen) break;
        var body = mqttBuf.subarray(pos, pos + remLen);
        mqttBuf = mqttBuf.slice(pos + remLen);

        if (pktType === 2) { // CONNACK
          if (body[1] === 0) {
            sock.send(mqttSubscribePacket([roomTopicMeta(roomId), roomTopicEvt(roomId)]));
          } else {
            clearTimeout(openTimer);
            connectMqttBroker(roomId, brokerIdx + 1, onReady, onMetaMsg, onErr);
            return;
          }
        } else if (pktType === 9) { // SUBACK
          if (!settled) {
            settled = true;
            clearTimeout(openTimer);
            session.connected = true;
            clearTimers();
            pingTimer = setInterval(function () {
              if (mqttWs && mqttWs.readyState === 1) {
                try { mqttWs.send(new Uint8Array([0xC0, 0x00])); } catch (e) {}
              }
            }, 25000);
            onReady();
          }
        } else if (pktType === 3) { // PUBLISH
          var tLen = (body[0] << 8) | body[1];
          var topic = decodeUtf8(body.subarray(2, 2 + tLen));
          var pOff = 2 + tLen;
          var qos = (hdr >> 1) & 3;
          if (qos > 0) pOff += 2;
          var txt = decodeUtf8(body.subarray(pOff));
          if (!txt) continue;
          try {
            var parsed = JSON.parse(txt);
            if (topic.endsWith('/meta')) onMetaMsg(parsed);
            else if (topic.endsWith('/evt')) handleRelayEvent(parsed);
          } catch (e) { /* ignore malformed packet */ }
        }
      }
    };

    sock.onerror = function () { /* handled in onclose */ };

    sock.onclose = function () {
      if (mqttWs !== sock) return;
      clearTimeout(openTimer);
      clearTimers();
      session.connected = false;
      if (!settled) {
        connectMqttBroker(roomId, brokerIdx + 1, onReady, onMetaMsg, onErr);
      } else if (!manualClose && session.active && handlers.onError) {
        handlers.onError('disconnected');
      }
    };
  }

  function connectSocket() {
    closeSocketOnly();
    manualClose = false;
    var serverWs = toWsUrl(getServerUrl());
    var params = new URLSearchParams();
    params.set('role', session.role || 'guest');
    if (session.token) params.set('token', session.token);
    if (session.name) params.set('name', session.name);
    var wsUrl = serverWs + '/ws/' + encodeURIComponent(session.roomId) + '?' + params.toString();

    var sock;
    try {
      sock = new WebSocket(wsUrl);
    } catch (e) {
      if (handlers.onError) handlers.onError('server_unreachable');
      return;
    }
    ws = sock;

    sock.onopen = function () {
      if (ws !== sock) return;
      session.connected = true;
      reconnectAttempt = 0;
      pingTimer = setInterval(function () { sendJson({ type: 'ping' }); }, 25000);
      if (handlers.onConnect) handlers.onConnect(getSession());
    };

    sock.onmessage = function (ev) {
      if (ws !== sock) return;
      try {
        handleMessage(JSON.parse(String(ev.data || '')));
      } catch (e) { /* ignore */ }
    };

    sock.onerror = function () { /* handled in onclose */ };

    sock.onclose = function (ev) {
      if (ws !== sock) return;
      clearTimers();
      ws = null;
      session.connected = false;
      var code = ev && typeof ev.code === 'number' ? ev.code : 1006;
      if (manualClose || code === 1000 || code === 4000 || !session.active) {
        if (!manualClose && code !== 4000 && handlers.onError) handlers.onError('disconnected');
        return;
      }
      if (reconnectAttempt < RECONNECT_DELAYS.length) {
        var delay = RECONNECT_DELAYS[reconnectAttempt++];
        reconnectTimer = setTimeout(function () {
          if (session.active && !manualClose) connectSocket();
        }, delay);
      } else if (handlers.onError) {
        handlers.onError('server_unreachable');
      }
    };
  }

  function getSession() {
    return Object.assign({}, session, {
      drafts: {
        BLUE: (session.drafts.BLUE || []).slice(),
        RED: (session.drafts.RED || []).slice()
      },
      fleetReady: Object.assign({}, session.fleetReady),
      deployReady: Object.assign({}, session.deployReady)
    });
  }

  function createRoomViaRelay(name, opts) {
    return new Promise(function (resolve, reject) {
      closeSocketOnly();
      manualClose = false;
      var roomId = randomRoomCode(6);
      var hostFac = opts.faction === 'CRN' ? 'CRN' : (opts.faction === 'UFN' ? 'UFN' : (Math.random() < 0.5 ? 'UFN' : 'CRN'));
      var guestFac = hostFac === 'UFN' ? 'CRN' : 'UFN';
      var mapPresetId = opts.mapPresetId || 'ARCHIPELAGO_CLASSIC';
      var mapSeed = opts.mapSeed || (BB.randomSeedCode ? BB.randomSeedCode() : 'BB-ONLINE');

      session.active = true;
      session.transport = 'cloud-relay';
      session.roomId = roomId;
      session.inviteUrl = buildInviteUrl(roomId);
      session.role = 'host';
      session.token = clientId;
      session.yourSide = 'BLUE';
      session.yourFaction = hostFac;
      session.opponentFaction = guestFac;
      session.opponentName = '';
      session.opponentConnected = false;
      session.name = name || 'Admiral';
      session.mapPresetId = mapPresetId;
      session.mapSeed = mapSeed;
      session.drafts = { BLUE: Array.isArray(opts.draft) ? opts.draft.slice(0, 6) : [], RED: [] };
      session.fleetReady = { BLUE: false, RED: false };
      session.deployReady = { BLUE: false, RED: false };
      session.status = 'waiting';
      session.battleStarted = false;

      connectMqttBroker(
        roomId,
        0,
        function () {
          publishRelayMeta({
            hostId: clientId,
            hostName: session.name,
            hostFaction: hostFac,
            guestFaction: guestFac,
            guestId: null,
            guestName: '',
            mapPresetId: mapPresetId,
            mapSeed: mapSeed,
            hostDraft: session.drafts.BLUE,
            hostReady: false,
            status: 'waiting'
          });
          if (handlers.onConnect) handlers.onConnect(getSession());
          if (handlers.onRoomState) handlers.onRoomState({ state: buildLocalPublicState() });
          resolve(getSession());
        },
        function () { /* host owns meta */ },
        function (err) {
          resetSession();
          reject(err);
        }
      );
    });
  }

  function joinRoomViaRelay(roomId, name) {
    return new Promise(function (resolve, reject) {
      closeSocketOnly();
      manualClose = false;
      var gotMeta = false;
      var metaTimer = null;
      var probeRetryTimer = null;

      function clearJoinTimers() {
        if (metaTimer) { clearTimeout(metaTimer); metaTimer = null; }
        if (probeRetryTimer) { clearTimeout(probeRetryTimer); probeRetryTimer = null; }
      }

      session.active = true;
      session.transport = 'cloud-relay';
      session.roomId = roomId;
      session.inviteUrl = buildInviteUrl(roomId);
      session.role = 'guest';
      session.token = clientId;
      session.yourSide = 'RED';
      session.name = name || 'Commander';
      session.opponentConnected = false;
      session.status = 'waiting';
      session.battleStarted = false;

      function handleMeta(meta) {
        if (gotMeta) return;
        gotMeta = true;
        clearJoinTimers();
        activeMetaCb = null;
        if (!meta || !meta.hostId) {
          leaveRoom(true);
          reject(new Error('room_not_found'));
          return;
        }
        if (meta.guestId && meta.guestId !== clientId) {
          leaveRoom(true);
          reject(new Error('room_full'));
          return;
        }
        relayMeta = meta;
        session.opponentName = meta.hostName || 'Admiral';
        session.opponentFaction = meta.hostFaction || 'UFN';
        session.yourFaction = meta.guestFaction || (session.opponentFaction === 'UFN' ? 'CRN' : 'UFN');
        session.opponentConnected = true;
        session.mapPresetId = meta.mapPresetId || 'ARCHIPELAGO_CLASSIC';
        session.mapSeed = meta.mapSeed || 'BB-ONLINE';
        session.drafts = {
          BLUE: Array.isArray(meta.hostDraft) ? meta.hostDraft.slice(0, 6) : [],
          RED: []
        };
        session.fleetReady = { BLUE: !!meta.hostReady, RED: false };
        session.deployReady = { BLUE: false, RED: false };
        session.status = 'setup';
        sendJson({ type: 'guest_hello', name: session.name });
        if (handlers.onConnect) handlers.onConnect(getSession());
        resolve(getSession());
      }

      function tryJoinBroker(bIdx) {
        clearJoinTimers();
        if (bIdx >= RELAY_BROKERS.length) {
          leaveRoom(true);
          reject(new Error('room_not_found'));
          return;
        }
        activeMetaCb = handleMeta;
        connectMqttBroker(
          roomId,
          bIdx,
          function () {
            if (gotMeta) return;
            sendJson({ type: 'room_probe', name: session.name });
            probeRetryTimer = setTimeout(function () {
              if (!gotMeta) sendJson({ type: 'room_probe', name: session.name });
            }, 1100);
            metaTimer = setTimeout(function () {
              if (!gotMeta) {
                clearJoinTimers();
                if (bIdx + 1 < RELAY_BROKERS.length) {
                  closeSocketOnly();
                  tryJoinBroker(bIdx + 1);
                } else {
                  leaveRoom(true);
                  reject(new Error('room_not_found'));
                }
              }
            }, 3600);
          },
          handleMeta,
          function (err) {
            clearJoinTimers();
            if (!gotMeta) {
              activeMetaCb = null;
              resetSession();
              reject(err);
            }
          }
        );
      }

      tryJoinBroker(0);
    });
  }

  function createRoom(opts) {
    opts = opts || {};
    var http = getServerUrl();
    var name = setSavedPlayerName(opts.name || 'Admiral');
    return fetchWithTimeout(http + '/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name || 'Admiral',
        faction: opts.faction || 'UFN',
        mapPresetId: opts.mapPresetId || 'ARCHIPELAGO_CLASSIC',
        mapSeed: opts.mapSeed || (BB.randomSeedCode ? BB.randomSeedCode() : 'BB-ONLINE')
      })
    }, CF_TIMEOUT_MS).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || !data || !data.ok) {
          throw new Error((data && data.error) || 'server_unreachable');
        }
        session.active = true;
        session.transport = 'cloudflare';
        session.roomId = data.roomId;
        session.inviteUrl = buildInviteUrl(data.roomId);
        session.role = 'host';
        session.token = data.hostToken;
        session.yourSide = data.hostSide || 'BLUE';
        session.yourFaction = data.hostFaction || opts.faction || 'UFN';
        session.opponentFaction = session.yourFaction === 'UFN' ? 'CRN' : 'UFN';
        session.opponentConnected = false;
        session.opponentName = '';
        session.name = name || 'Admiral';
        session.mapPresetId = data.mapPresetId || opts.mapPresetId || 'ARCHIPELAGO_CLASSIC';
        session.mapSeed = data.mapSeed || opts.mapSeed;
        session.drafts = { BLUE: [], RED: [] };
        session.fleetReady = { BLUE: false, RED: false };
        session.deployReady = { BLUE: false, RED: false };
        session.status = 'waiting';
        session.battleStarted = false;
        connectSocket();
        return getSession();
      });
    }).catch(function () {
      // Seamless automatic fallback to built-in zero-config Cloud Relay (MQTT over WSS)!
      return createRoomViaRelay(name, opts);
    });
  }

  function joinRoom(rawInput, opts) {
    opts = opts || {};
    var roomId = extractRoomId(rawInput);
    if (!roomId) return Promise.reject(new Error('invalid_room'));
    var http = getServerUrl();
    var name = setSavedPlayerName(opts.name || 'Commander');
    return fetchWithTimeout(http + '/api/rooms/' + encodeURIComponent(roomId), { method: 'GET' }, CF_TIMEOUT_MS)
      .then(function (res) {
        return res.json().then(function (data) {
          if (res.status === 404 || (data && data.error === 'room_not_found')) throw new Error('room_not_found');
          if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || 'server_unreachable');
          if (data.full) throw new Error('room_full');
          session.active = true;
          session.transport = 'cloudflare';
          session.roomId = data.roomId;
          session.inviteUrl = buildInviteUrl(data.roomId);
          session.role = 'guest';
          session.token = null;
          session.name = name || 'Commander';
          session.mapPresetId = data.mapPresetId || 'ARCHIPELAGO_CLASSIC';
          session.mapSeed = data.mapSeed || null;
          session.status = data.status || 'waiting';
          session.battleStarted = false;
          connectSocket();
          return getSession();
        });
      }).catch(function (err) {
        var code = err && err.message ? err.message : 'server_unreachable';
        if (code === 'room_not_found' || code === 'room_full' || code === 'invalid_room') {
          throw new Error(code);
        }
        return joinRoomViaRelay(roomId, name);
      });
  }

  function leaveRoom(silent) {
    manualClose = true;
    if (!silent) {
      if (session.transport === 'cloud-relay' && mqttWs && mqttWs.readyState === 1) {
        sendJson({ type: 'leave' });
      } else if (ws && ws.readyState === 1) {
        sendJson({ type: 'leave' });
      }
    }
    closeSocketOnly();
    resetSession();
  }

  BB.OnlineClient = {
    DEFAULT_SERVER_HTTP: DEFAULT_SERVER_HTTP,
    getServerUrl: getServerUrl,
    setServerUrl: setServerUrl,
    getSavedPlayerName: getSavedPlayerName,
    setSavedPlayerName: setSavedPlayerName,
    extractRoomId: extractRoomId,
    buildInviteUrl: buildInviteUrl,
    createRoom: createRoom,
    joinRoom: joinRoom,
    sendMapUpdate: function (mapPresetId, mapSeed) {
      session.mapPresetId = mapPresetId;
      if (mapSeed) session.mapSeed = mapSeed;
      if (session.transport === 'cloud-relay' && session.role === 'host') {
        publishRelayMeta({ mapPresetId: mapPresetId, mapSeed: session.mapSeed });
      }
      return sendJson({ type: 'map_update', mapPresetId: mapPresetId, mapSeed: session.mapSeed });
    },
    sendDraftUpdate: function (draftIds) {
      var clean = Array.isArray(draftIds) ? draftIds.slice(0, 6) : [];
      if (session.yourSide) {
        session.drafts[session.yourSide] = clean;
        session.fleetReady[session.yourSide] = false;
      }
      if (session.transport === 'cloud-relay' && session.role === 'host') {
        publishRelayMeta({ hostDraft: clean, hostReady: false });
      }
      return sendJson({ type: 'draft_update', draft: clean });
    },
    sendFleetReady: function (draftIds) {
      var clean = Array.isArray(draftIds) ? draftIds.slice(0, 6) : [];
      if (session.yourSide) {
        session.drafts[session.yourSide] = clean;
        session.fleetReady[session.yourSide] = true;
      }
      if (session.transport === 'cloud-relay') {
        if (session.role === 'host') publishRelayMeta({ hostDraft: clean, hostReady: true });
        sendJson({ type: 'fleet_ready', draft: clean });
        if (session.fleetReady.BLUE && session.fleetReady.RED) {
          session.status = 'deploy';
          if (handlers.onDeployStart) {
            handlers.onDeployStart({
              drafts: { BLUE: session.drafts.BLUE.slice(), RED: session.drafts.RED.slice() },
              state: buildLocalPublicState()
            });
          }
        }
        return true;
      }
      return sendJson({ type: 'fleet_ready', draft: clean });
    },
    sendDeployReady: function (positions) {
      if (session.yourSide) session.deployReady[session.yourSide] = true;
      if (session.transport === 'cloud-relay') {
        sendJson({ type: 'deploy_ready', positions: positions });
        if (session.deployReady.BLUE && session.deployReady.RED) {
          session.status = 'playing';
          session.battleStarted = true;
          if (handlers.onBattleStart) {
            handlers.onBattleStart({ yourSide: session.yourSide, ownPositions: null, state: buildLocalPublicState() });
          }
        }
        return true;
      }
      return sendJson({ type: 'deploy_ready', positions: positions });
    },
    sendTurnCommit: function (turnPayload) { return sendJson({ type: 'turn_commit', payload: turnPayload }); },
    sendResign: function () { return sendJson({ type: 'resign' }); },
    requestRematch: function () { return sendJson({ type: 'rematch_request' }); },
    acceptRematch: function () { return sendJson({ type: 'rematch_accept' }); },
    declineRematch: function () { return sendJson({ type: 'rematch_decline' }); },
    leaveRoom: leaveRoom,
    setHandlers: function (cbs) { handlers = cbs || {}; },
    getSession: getSession,
    isActive: function () { return !!session.active; },
    isConnected: function () { return !!session.connected; },
    opponentConnected: function () { return !!session.opponentConnected; }
  };
})(typeof window !== 'undefined' ? (window.BB = window.BB || {}) : (globalThis.BB = globalThis.BB || {}));
