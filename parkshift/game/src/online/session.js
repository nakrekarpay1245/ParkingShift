// A player's view of one room: the host owns the Room and is the only authority; clients mirror its
// snapshots. Both sides expose the same object to the UI. The transport is injected (see peer.js).
import { Room, readState, PROTO, TIMES as RULE_TIMES, makeCode, cleanNick } from "./match.js";
import { GHOST, GhostBook, GhostRelay, validPose, unpackRun, runChunks } from "./ghost.js";

const NET_TIMES = {
  ping: 2000,
  silence: 7000, // nothing heard for this long means the link is dead
  retry: 2000,
  hostGrace: 90000, // a client gives the host this long to come back
  join: 12000,
};
// Tests shorten the waits; the rules themselves are the same.
export const netTimes = () => ({ ...RULE_TIMES, ...NET_TIMES, ...(globalThis.PARKSHIFT_TIMES || {}) });

export const makeToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

function base(role, onChange) {
  return {
    role,
    status: "connecting", // connecting | ok | reconnecting | closed
    reason: "", // why it closed
    state: null,
    me: 0,
    code: "",
    hostBuild: "",
    ghosts: new GhostBook(), // what has been heard about the others' cars
    get self() {
      return this.state?.players.find((p) => p.id === this.me) || null;
    },
    emit: () => onChange(),
  };
}

export function hostSession({ nick, build, courseIds, carIds, transport, onChange, rng }) {
  const times = netTimes();
  const s = base("host", onChange);
  const links = new Map(); // link -> { id, rx }
  let server = null,
    timer = 0,
    lastTick = Date.now(),
    lastSent = 0,
    flusher = 0,
    room = null;
  const relay = new GhostRelay();
  // The host is a player too: the relay talks to it like to any link.
  const local = {
    send(m) {
      if (m.t === "gs") s.ghosts.poses(m.l, Date.now(), s.me);
      else if (m.t === "run") s.ghosts.run(m, s.me);
    },
  };

  s.now = () => Date.now();
  const broadcast = () => {
    s.state = room.snapshot();
    s.ghosts.sync(s.state.matchId);
    relay.sync(room);
    lastSent = Date.now();
    for (const [link, info] of links) if (info.id) link.send({ t: "state", state: s.state, now: lastSent });
    s.emit();
  };
  const changed = (ok) => (ok && broadcast(), ok);
  const forget = (link) => {
    const info = links.get(link);
    links.delete(link);
    if (info?.id && ![...links.values()].some((x) => x.id === info.id)) {
      relay.remove(info.id);
      changed(room.drop(info.id));
    }
  };

  function accept(link) {
    if (links.size >= 24) return link.close();
    const info = { id: 0, rx: Date.now() };
    links.set(link, info);
    link.onClose = () => forget(link);
    link.onData = (m) => {
      info.rx = Date.now();
      if (!info.id) {
        if (m.t !== "hello") return;
        const res = room.join({ token: m.token, nick: m.nick, build: m.build, proto: m.proto });
        if (!res.ok) {
          link.send({ t: "reject", reason: res.reason, build });
          links.delete(link);
          return link.close();
        }
        info.id = res.player.id;
        for (const [other, o] of links)
          if (other !== link && o.id === info.id) {
            links.delete(other);
            other.send({ t: "bye", reason: "replaced" });
            other.close();
          }
        link.send({ t: "welcome", you: info.id, state: room.snapshot(), now: Date.now() });
        broadcast();
        relay.add(info.id, link);
        return relay.welcome(info.id, room);
      }
      if (m.t === "ping") link.send({ t: "pong", echo: m.at, now: Date.now() });
      else if (m.t === "done") changed(room.done(info.id, m.k, m.at, m.m));
      else if (m.t === "g" || m.t === "run") relay.receive(info.id, m, room);
      else if (m.t === "bye") {
        relay.remove(info.id);
        links.delete(link);
        link.close();
        changed(room.leave(info.id));
      }
    };
  }

  function beat() {
    const t = Date.now();
    // Our own timers were frozen (locked phone, sleeping laptop): the others are not the silent ones.
    if (t - lastTick > 4000) {
      for (const info of links.values()) info.rx = t;
      server?.wake();
    }
    lastTick = t;
    for (const [link, info] of [...links])
      if (t - info.rx > (info.id ? times.silence : 10000)) {
        link.close();
        forget(link);
      }
    if (room.tick() || t - lastSent >= times.ping) broadcast();
  }

  s.ready = (async () => {
    for (let attempt = 0; ; attempt++) {
      const code = makeCode(rng);
      room = new Room({ code, build, courseIds, carIds, rng, times });
      s.me = room.join({ token: makeToken(), nick: cleanNick(nick), build, proto: PROTO }).player.id;
      try {
        server = await transport.listen(code, accept);
        break;
      } catch (e) {
        if (e.type === "taken" && attempt < 3) continue;
        s.status = "closed";
        s.reason = "network";
        return s.emit();
      }
    }
    if (s.status === "closed") return server.close(); // cancelled while opening
    s.code = room.code;
    s.status = "ok";
    relay.add(s.me, local);
    timer = setInterval(beat, Math.min(1000, times.ping));
    flusher = setInterval(() => relay.flush(room), GHOST.flush);
    broadcast();
  })();

  s.setSettings = (settings) => changed(room.setSettings(settings));
  s.start = () => changed(room.start());
  s.rematch = () => changed(room.toLobby());
  s.endRace = () => changed(room.endRace());
  s.finish = (k) => changed(room.done(s.me, k, Date.now()));
  s.sendPose = (p) => s.status === "ok" && relay.receive(s.me, { t: "g", p }, room);
  s.sendRun = (k, flat) => {
    if (s.status === "ok") for (const chunk of runChunks(room.matchId, k, flat)) relay.receive(s.me, chunk, room);
  };
  s.wake = () => {
    if (s.status !== "ok") return;
    server.wake();
    beat();
  };
  s.leave = () => {
    clearInterval(timer);
    clearInterval(flusher);
    for (const link of links.keys()) {
      link.send({ t: "bye", reason: "host-left" });
      link.close();
    }
    links.clear();
    server?.close();
    s.status = "closed";
    s.reason = "left";
  };
  return s;
}

/**
 * `saved` = { token, matchId, times, runs } from an earlier visit to the same room (same tab), so a
 * reloaded page takes its own seat back with its unsent finishes. `onSave` receives that record.
 */
export function joinSession({ code, nick, build, transport, onChange, saved, onSave = () => {} }) {
  const times = netTimes();
  const s = base("client", onChange);
  const token = saved?.token || makeToken();
  let matchId = saved?.matchId || 0,
    finishes = Array.isArray(saved?.times) ? saved.times : [],
    // Recordings the host has not confirmed yet: k -> flat run.
    runs = new Map(Object.entries(saved?.runs || {}).filter(([, flat]) => unpackRun(flat)).map(([k, flat]) => [Number(k), flat])),
    sentRuns = new Set(), // already on their way over the current link
    link = null,
    timer = 0,
    rx = Date.now(),
    lastPing = 0,
    lastTry = 0,
    lastTick = Date.now(),
    trying = false,
    joined = false,
    offset = 0,
    best = { rtt: Infinity, at: 0 };
  s.code = code;
  s.now = () => Date.now() + offset;
  const save = () => onSave({ code, token, nick, matchId, times: finishes, runs: Object.fromEntries(runs) });
  save();

  const close = (reason) => {
    if (s.status === "closed") return;
    clearInterval(timer);
    s.status = "closed";
    s.reason = reason;
    link?.close();
    link = null;
    s.emit();
  };
  const lose = () => {
    link?.close();
    link = null;
    best = { rtt: Infinity, at: 0 };
    s.status = "reconnecting";
    s.emit();
  };

  const flushRuns = () => {
    const me = s.self;
    if (!link || !me || s.state.phase !== "race" || s.state.matchId !== matchId) return;
    for (const [k, flat] of runs)
      if (k < me.done.length && !sentRuns.has(k)) {
        sentRuns.add(k);
        for (const chunk of runChunks(matchId, k, flat)) link.send(chunk);
      }
  };
  const flush = () => {
    const me = s.self;
    if (!me || s.state.phase !== "race" || s.state.matchId !== matchId) return;
    const k = me.done.length;
    if (finishes[k] !== undefined) link?.send({ t: "done", m: matchId, k, at: finishes[k] });
  };
  const take = (raw) => {
    const state = (s.state = readState(raw));
    if (state.phase === "race" && state.matchId !== matchId) {
      matchId = state.matchId;
      finishes = [];
      runs.clear();
      sentRuns.clear();
      save();
    }
    s.ghosts.sync(state.matchId);
    flush();
    flushRuns();
  };

  async function dial() {
    trying = true;
    lastTry = Date.now();
    let next;
    try {
      next = await transport.connect(code, times.join);
    } catch (e) {
      trying = false;
      if (!joined) close(e.type || "network");
      return;
    }
    trying = false;
    if (s.status === "closed") return next.close();
    link = next;
    sentRuns.clear();
    const opened = Date.now();
    rx = opened;
    next.onClose = () => {
      if (link !== next || s.status === "closed") return;
      if (joined) lose();
      else close("network");
    };
    next.onData = (m) => {
      if (link !== next) return;
      rx = Date.now();
      if (m.t === "welcome") {
        joined = true;
        s.status = "ok";
        s.me = m.you;
        offset = m.now - (opened + rx) / 2;
        take(m.state);
        s.emit();
      } else if (m.t === "state") {
        if (best.rtt === Infinity) offset = m.now - rx;
        take(m.state);
        s.emit();
      } else if (m.t === "gs") s.ghosts.poses(m.l, rx, s.me);
      else if (m.t === "run") s.ghosts.run(m, s.me);
      else if (m.t === "run-ok") {
        if (m.m === matchId && runs.delete(m.k)) save();
      } else if (m.t === "pong") {
        const rtt = rx - m.echo;
        // Keep the sample with the shortest round trip; refresh it now and then.
        if (rtt <= best.rtt * 1.2 || rx - best.at > 20000) {
          best = { rtt, at: rx };
          offset = m.now + rtt / 2 - rx;
        }
      } else if (m.t === "reject") {
        s.hostBuild = String(m.build || "");
        close(String(m.reason || "bad"));
      } else if (m.t === "bye") close(m.reason === "replaced" ? "replaced" : "host-left");
    };
    next.send({ t: "hello", proto: PROTO, build, token, nick });
    lastPing = 0;
  }

  function beat() {
    const t = Date.now();
    if (t - lastTick > 4000) rx = Math.max(rx, t - times.silence + 3000); // just woke up: give it 3 s
    lastTick = t;
    if (link) {
      if (t - lastPing >= times.ping) {
        lastPing = t;
        link.send({ t: "ping", at: t });
      }
      if (t - rx > (joined ? times.silence : times.join)) {
        if (joined) lose();
        else close("timeout");
      }
    } else if (joined && !trying) {
      if (t - rx > times.hostGrace) close("lost");
      else if (t - lastTry >= times.retry) dial();
    }
  }

  s.parked = () => (s.state?.matchId === matchId ? finishes.length : 0);
  s.finish = (k) => {
    finishes[k] = s.now();
    save();
    flush();
  };
  s.sendPose = (p) => {
    if (s.status === "ok" && link && validPose(p) && !(link.buffered > GHOST.maxBuffered)) link.send({ t: "g", p });
  };
  s.sendRun = (k, flat) => {
    runs.set(k, flat);
    sentRuns.delete(k);
    save();
    flushRuns();
  };
  s.wake = () => {
    if (s.status === "ok") {
      lastPing = 0;
      rx = Math.max(rx, Date.now() - times.silence + 3000);
    } else if (s.status === "reconnecting") {
      lastTry = 0;
      rx = Math.max(rx, Date.now() - times.hostGrace + 20000);
    }
    beat();
  };
  s.leave = () => {
    link?.send({ t: "bye" });
    close("left");
  };
  timer = setInterval(beat, Math.min(500, times.ping));
  dial();
  return s;
}
