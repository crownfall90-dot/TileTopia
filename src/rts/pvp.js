// Deterministic Lockstep 1v1 PvP Channel for "Living Arteries" (Живые Артерии).
// Uses Firebase RTDB when `db` is provided, BroadcastChannel when available in browser,
// or an in-memory room bus for unit tests & local verification.

const inMemoryRooms = new Map();

export function newRtsRoomCode(length = 5) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += alphabet[(Math.random() * alphabet.length) | 0];
  }
  return out;
}

export function createRtsPvpChannel({
  roomCode = '',
  role = 'host', // 'host' | 'guest'
  seed = 123456,
  location = 'valley',
  commander = 'logist',
  db = null,
  onRemoteCommand = null,
  onRemoteEmote = null,
  onPeerReady = null,
  onStatus = null,
} = {}) {
  const code = String(roomCode || newRtsRoomCode()).trim().toUpperCase();
  const myOwner = role === 'host' ? 0 : 1;
  let closed = false;
  let seq = 0;
  const seen = new Set();
  const listeners = [];

  const emitStatus = (msg) => {
    if (!closed && typeof onStatus === 'function') onStatus(msg);
  };

  const handlePacket = (pkt) => {
    if (closed || !pkt || typeof pkt !== 'object') return;
    if (pkt.type === 'ready' && pkt.role !== role) {
      if (typeof onPeerReady === 'function') {
        onPeerReady({
          seed: pkt.seed ?? seed,
          location: pkt.location ?? location,
          commander: pkt.commander ?? 'logist',
          role: pkt.role,
        });
      }
      return;
    }
    if (pkt.type === 'emote' && pkt.owner !== myOwner) {
      if (typeof onRemoteEmote === 'function') {
        onRemoteEmote(pkt.emoteId);
      }
      return;
    }
    if (pkt.type === 'cmd' && pkt.owner !== myOwner) {
      const key = `${pkt.owner}:${pkt.seq}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (typeof onRemoteCommand === 'function') {
        onRemoteCommand(pkt.entry);
      }
    }
  };

  let bc = null;
  if (db && typeof db.ref === 'function') {
    const metaRef = db.ref(`rts_rooms/${code}/meta`);
    const cmdsRef = db.ref(`rts_rooms/${code}/cmds`);
    const onCmd = (snap) => handlePacket(snap?.val?.());
    const onMeta = (snap) => {
      const val = snap?.val?.();
      if (val && val.guestJoined && role === 'host') {
        handlePacket({ type: 'ready', role: 'guest', seed: val.seed, location: val.location, commander: val.guestCommander });
      }
      if (val && val.seed && role === 'guest') {
        handlePacket({ type: 'ready', role: 'host', seed: val.seed, location: val.location, commander: val.hostCommander });
      }
    };
    cmdsRef.on('child_added', onCmd);
    metaRef.on('value', onMeta);
    listeners.push(() => {
      cmdsRef.off?.('child_added', onCmd);
      metaRef.off?.('value', onMeta);
    });
  } else {
    if (typeof BroadcastChannel === 'function') {
      bc = new BroadcastChannel(`tiletopia_rts_${code}`);
      bc.onmessage = (ev) => handlePacket(ev.data);
    }
    if (!inMemoryRooms.has(code)) inMemoryRooms.set(code, new Set());
    const bus = inMemoryRooms.get(code);
    const sub = (pkt) => handlePacket(pkt);
    bus.add(sub);
    listeners.push(() => bus.delete(sub));
  }

  const dispatch = (pkt) => {
    if (closed) return;
    if (db && typeof db.ref === 'function') {
      if (pkt.type === 'cmd') {
        db.ref(`rts_rooms/${code}/cmds`).push(pkt);
      } else if (pkt.type === 'ready') {
        const patch = role === 'host'
          ? { seed: pkt.seed, location: pkt.location, hostCommander: pkt.commander }
          : { guestJoined: true, guestCommander: pkt.commander };
        db.ref(`rts_rooms/${code}/meta`).update(patch);
      }
      return;
    }
    if (bc) bc.postMessage(pkt);
    const bus = inMemoryRooms.get(code);
    if (bus) {
      for (const fn of bus) fn(pkt);
    }
  };

  return {
    code,
    role,
    myOwner,
    start() {
      emitStatus(role === 'host' ? `Комната ${code}: ждём соперника...` : `Подключение к ${code}...`);
      dispatch({ type: 'ready', role, seed, location, commander });
    },
    sendCommand(entry) {
      if (closed || !entry) return;
      seq += 1;
      dispatch({ type: 'cmd', owner: myOwner, seq, entry });
    },
    sendEmote(emoteId) {
      if (closed || !emoteId) return;
      dispatch({ type: 'emote', owner: myOwner, emoteId: String(emoteId) });
    },
    close() {
      if (closed) return;
      closed = true;
      bc?.close?.();
      for (const off of listeners) off();
    },
  };
}

export function startRtsMatchmaking({
  trophies = 0,
  location = 'valley',
  commander = 'logist',
  db = null,
  botFallbackMs = 10000,
  onMatched = null,
  onStatus = null,
} = {}) {
  let cancelled = false;
  let timer = 0;
  let queueRef = null;
  const myId = `q_${Date.now()}_${(Math.random() * 1e5) | 0}`;

  const emitStatus = (msg) => {
    if (!cancelled && typeof onStatus === 'function') onStatus(msg);
  };
  const finish = (match) => {
    if (cancelled) return;
    cancelled = true;
    clearTimeout(timer);
    if (queueRef) { try { queueRef.remove?.(); } catch {} }
    if (typeof onMatched === 'function') onMatched(match);
  };

  emitStatus('🔍 Поиск соперника...');

  if (db && typeof db.ref === 'function') {
    const qRoot = db.ref('rts_queue');
    qRoot.once?.('value')?.then?.(snap => {
      if (cancelled) return;
      const all = snap?.val?.() || {};
      const peerEntry = Object.entries(all).find(([k, v]) => (
        k !== myId && v && !v.matched && Math.abs((v.trophies || 0) - trophies) <= 200
      ));
      if (peerEntry) {
        const [peerId, peer] = peerEntry;
        const code = newRtsRoomCode();
        const seed = Date.now() & 0x7fffffff;
        db.ref(`rts_queue/${peerId}`).update({ matched: true, roomCode: code, seed, location: peer.location || location });
        finish({ mode: 'pvp', role: 'guest', roomCode: code, seed, location: peer.location || location });
      } else {
        queueRef = db.ref(`rts_queue/${myId}`);
        queueRef.set?.({ trophies, location, commander, ts: Date.now(), matched: false });
        const onVal = (s) => {
          const v = s?.val?.();
          if (v && v.matched && v.roomCode) {
            queueRef.off?.('value', onVal);
            finish({ mode: 'pvp', role: 'host', roomCode: v.roomCode, seed: v.seed, location: v.location || location });
          }
        };
        queueRef.on?.('value', onVal);
      }
    })?.catch?.(() => {});
  }

  timer = setTimeout(() => {
    const archetypes = ['imperial', 'raider', 'engineer'];
    const arch = archetypes[(Math.random() * archetypes.length) | 0];
    finish({
      mode: 'bot_fallback',
      seed: Date.now() & 0x7fffffff,
      location,
      aiArchetype: arch,
      difficulty: trophies >= 250 ? 'hard' : 'normal',
    });
  }, Math.max(10, Number(botFallbackMs) || 10000));

  return {
    cancel() {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timer);
      if (queueRef) { try { queueRef.remove?.(); } catch {} }
    },
  };
}
