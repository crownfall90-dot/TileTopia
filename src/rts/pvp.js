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
    close() {
      if (closed) return;
      closed = true;
      bc?.close?.();
      for (const off of listeners) off();
    },
  };
}
