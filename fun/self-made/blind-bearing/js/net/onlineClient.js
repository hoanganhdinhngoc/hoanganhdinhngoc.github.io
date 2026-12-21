(function (BB) {
  'use strict';

  var DEFAULT_SERVER_HTTP = 'https://blind-bearing-ws.hoanganhdinhngoc.io.vn';
  var SERVER_STORAGE_KEY = 'bb_online_server';
  var NAME_STORAGE_KEY = 'bb_player_name';
  var RECONNECT_DELAYS = [1000, 2000, 3500, 5000, 5000];

  var ws = null;
  var pingTimer = null;
  var reconnectTimer = null;
  var reconnectAttempt = 0;
  var manualClose = false;
  var handlers = {};

  var session = {
    active: false,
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
    mapPresetId: null,
    mapSeed: null,
    status: 'idle',
    connected: false,
    battleStarted: false
  };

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
    session.active = false;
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
    session.mapPresetId = null;
    session.mapSeed = null;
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
    session.connected = false;
  }

  function sendJson(obj) {
    if (!ws || ws.readyState !== 1) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch (e) {
      return false;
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
      session.status = st.status || 'waiting';
      session.mapPresetId = st.mapPresetId || session.mapPresetId;
      session.mapSeed = st.mapSeed || session.mapSeed;
      var oppSide = session.yourSide === 'BLUE' ? 'RED' : 'BLUE';
      var opp = st.players && st.players[oppSide];
      session.opponentConnected = !!(opp && opp.connected);
      session.opponentName = (opp && opp.name) || '';
      session.opponentFaction = (opp && opp.faction) || null;
      if (handlers.onRoomState) handlers.onRoomState(msg);
      return;
    }

    if (msg.type === 'guest_joined') {
      var stG = msg.state || {};
      session.status = stG.status || 'setup';
      var oppSideG = session.yourSide === 'BLUE' ? 'RED' : 'BLUE';
      var oppG = stG.players && stG.players[oppSideG];
      session.opponentConnected = !!(oppG && oppG.connected);
      session.opponentName = (oppG && oppG.name) || '';
      session.opponentFaction = (oppG && oppG.faction) || null;
      if (handlers.onGuestJoined) handlers.onGuestJoined(msg);
      return;
    }

    if (msg.type === 'deploy_start') {
      session.status = 'deploy';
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
    return Object.assign({}, session);
  }

  function createRoom(opts) {
    opts = opts || {};
    var http = getServerUrl();
    var name = setSavedPlayerName(opts.name || 'Admiral');
    return fetch(http + '/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name || 'Admiral',
        faction: opts.faction || 'UFN',
        mapPresetId: opts.mapPresetId || 'ARCHIPELAGO_CLASSIC',
        mapSeed: opts.mapSeed || BB.randomSeedCode()
      })
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok || !data || !data.ok) {
          throw new Error((data && data.error) || 'server_unreachable');
        }
        session.active = true;
        session.roomId = data.roomId;
        session.inviteUrl = buildInviteUrl(data.roomId);
        session.role = 'host';
        session.token = data.hostToken;
        session.yourSide = data.hostSide || 'BLUE';
        session.yourFaction = data.hostFaction || opts.faction || 'UFN';
        session.name = name || 'Admiral';
        session.mapPresetId = data.mapPresetId || opts.mapPresetId;
        session.mapSeed = data.mapSeed || opts.mapSeed;
        session.status = 'waiting';
        session.battleStarted = false;
        connectSocket();
        return getSession();
      });
    }).catch(function (err) {
      var code = err && err.message ? err.message : 'server_unreachable';
      if (/fetch|network|failed|load/i.test(code)) code = 'server_unreachable';
      throw new Error(code);
    });
  }

  function joinRoom(rawInput, opts) {
    opts = opts || {};
    var roomId = extractRoomId(rawInput);
    if (!roomId) return Promise.reject(new Error('invalid_room'));
    var http = getServerUrl();
    var name = setSavedPlayerName(opts.name || 'Commander');
    return fetch(http + '/api/rooms/' + encodeURIComponent(roomId), { method: 'GET' })
      .then(function (res) {
        return res.json().then(function (data) {
          if (res.status === 404 || (data && data.error === 'room_not_found')) throw new Error('room_not_found');
          if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || 'server_unreachable');
          if (data.full) throw new Error('room_full');
          session.active = true;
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
        if (/fetch|network|failed|load/i.test(code)) code = 'server_unreachable';
        throw new Error(code);
      });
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
    sendFleetReady: function (draftIds) { return sendJson({ type: 'fleet_ready', draft: draftIds }); },
    sendDeployReady: function (positions) { return sendJson({ type: 'deploy_ready', positions: positions }); },
    sendTurnCommit: function (turnPayload) { return sendJson({ type: 'turn_commit', payload: turnPayload }); },
    sendResign: function () { return sendJson({ type: 'resign' }); },
    requestRematch: function () { return sendJson({ type: 'rematch_request' }); },
    acceptRematch: function () { return sendJson({ type: 'rematch_accept' }); },
    declineRematch: function () { return sendJson({ type: 'rematch_decline' }); },
    leaveRoom: function (silent) {
      manualClose = true;
      if (!silent && ws && ws.readyState === 1) sendJson({ type: 'leave' });
      closeSocketOnly();
      resetSession();
    },
    setHandlers: function (cbs) { handlers = cbs || {}; },
    getSession: getSession,
    isActive: function () { return !!session.active; },
    isConnected: function () { return !!session.connected; },
    opponentConnected: function () { return !!session.opponentConnected; }
  };
})(window.BB = window.BB || {});
