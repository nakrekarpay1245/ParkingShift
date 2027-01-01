// The parking relay as the host sees it. No network and no DOM here: the host feeds events in and
// broadcasts snapshot() out, so every rule can be tested in Node.

export const PROTO = 3; // 3: live ghosts only, no recorded runs
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const MAX_COURSES = 33;
export const RULES = ["same", "diff"];
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const CODE_LENGTH = 5;

export const TIMES = {
  countdown: 5000,
  lobbyGrace: 30000, // a silent player keeps their lobby seat this long
  raceGrace: 45000, // and is waited for this long during a race
};

export const makeCode = (rng = Math.random) =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)]).join("");

/** What the player typed, as a code; "" when it cannot be one. ASCII upper-casing on purpose (not tr-TR). */
export function readCode(text) {
  const code = String(text ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  return code.length === CODE_LENGTH && [...code].every((ch) => CODE_ALPHABET.includes(ch)) ? code : "";
}

export const cleanNick = (text) =>
  [...String(text ?? "").replace(/[\p{C}\s]+/gu, " ").trim()].slice(0, 12).join("").trim() || "Oyuncu";

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** A snapshot as received from the host, with every field forced to its type before it is drawn. */
export function readState(raw) {
  const int = (v) => (Number.isFinite(v) ? v : 0);
  const list = (v, max, read) => (Array.isArray(v) ? v.slice(0, max).map(read) : []);
  const id = (v) => String(v).replace(/[^\w-]/g, "").slice(0, 32);
  return {
    phase: ["lobby", "race", "results"].includes(raw?.phase) ? raw.phase : "lobby",
    matchId: int(raw?.matchId),
    count: int(raw?.count),
    rule: raw?.rule === "diff" ? "diff" : "same",
    courses: list(raw?.courses, MAX_COURSES, id),
    startAt: int(raw?.startAt),
    players: list(raw?.players, MAX_PLAYERS, (p) => ({
      id: int(p?.id),
      nick: cleanNick(p?.nick),
      on: Boolean(p?.on),
      left: Boolean(p?.left),
      gone: Boolean(p?.gone),
      done: list(p?.done, MAX_COURSES, int),
      cars: list(p?.cars, MAX_COURSES, id),
    })),
  };
}

/**
 * Finished players by total time; then the others by courses done, then by who got there first;
 * players who left go last. Works on snapshot players, so every device ranks the same way.
 */
export function standings(players, total) {
  const last = (p) => p.done[p.done.length - 1] ?? 0;
  const group = (p) => (p.done.length >= total && total > 0 ? 0 : p.left ? 2 : 1);
  return [...players].sort((a, b) => group(a) - group(b) || b.done.length - a.done.length || last(a) - last(b) || a.id - b.id);
}

export class Room {
  /** courseIds: the whole campaign in order. carIds: the whole catalog. */
  constructor({ code, build, courseIds, carIds, now = Date.now, rng = Math.random, times = TIMES }) {
    Object.assign(this, { code, build, courseIds, carIds, now, rng, times });
    this.players = [];
    this.phase = "lobby";
    this.count = 3;
    this.rule = "same";
    this.matchId = 0;
    this.courses = [];
    this.startAt = 0;
    this.nextId = 1;
  }

  player(id) {
    return this.players.find((p) => p.id === id);
  }

  join({ token, nick, build, proto }) {
    if (proto !== PROTO || build !== this.build) return { ok: false, reason: "version" };
    if (typeof token !== "string" || token.length < 8 || token.length > 64) return { ok: false, reason: "bad" };
    const known = this.players.find((p) => p.token === token);
    if (known) {
      Object.assign(known, { on: true, left: false, gone: false, awaySince: 0 });
      return { ok: true, player: known, again: true };
    }
    if (this.phase === "race") return { ok: false, reason: "running" };
    if (this.players.length >= MAX_PLAYERS) return { ok: false, reason: "full" };
    let name = cleanNick(nick);
    const taken = (n) => this.players.some((p) => p.nick.toLocaleLowerCase("tr-TR") === n.toLocaleLowerCase("tr-TR"));
    for (let n = 2; taken(name); n++) name = `${[...cleanNick(nick)].slice(0, 10).join("")} ${n}`;
    const player = { id: this.nextId++, token, nick: name, on: true, left: false, gone: false, awaySince: 0, done: [], cars: [] };
    this.players.push(player);
    return { ok: true, player };
  }

  /** The connection went quiet. */
  drop(id) {
    const p = this.player(id);
    if (!p || !p.on) return false;
    p.on = false;
    p.awaySince = this.now();
    return true;
  }

  /** The player chose to go. */
  leave(id) {
    const p = this.player(id);
    if (!p) return false;
    if (this.phase === "lobby") this.players = this.players.filter((x) => x !== p);
    else {
      Object.assign(p, { on: false, left: true, awaySince: this.now() });
      this.settle();
    }
    return true;
  }

  /** Grace periods run out here. Returns true when something changed. */
  tick() {
    let changed = false;
    const t = this.now();
    for (const p of [...this.players]) {
      if (p.on || p.left || p.gone) continue;
      if (this.phase === "lobby" && t - p.awaySince > this.times.lobbyGrace) {
        this.players = this.players.filter((x) => x !== p);
        changed = true;
      } else if (this.phase !== "lobby" && t - p.awaySince > this.times.raceGrace) {
        p.gone = true;
        changed = true;
      }
    }
    return this.settle() || changed;
  }

  setSettings({ count, rule }) {
    if (this.phase !== "lobby") return false;
    if (Number.isInteger(count)) this.count = Math.min(MAX_COURSES, this.courseIds.length, Math.max(1, count));
    if (RULES.includes(rule)) this.rule = rule;
    return true;
  }

  canStart() {
    return this.phase === "lobby" && this.players.filter((p) => p.on).length >= MIN_PLAYERS;
  }

  /** Draws courses and cars once; everyone gets the same courses in campaign order. */
  start() {
    if (!this.canStart()) return false;
    // Someone who dropped a moment ago keeps the seat and gets the full race grace to return.
    for (const p of this.players) if (!p.on) p.awaySince = this.now();
    const picked = new Set(shuffle(this.courseIds, this.rng).slice(0, this.count));
    this.courses = this.courseIds.filter((id) => picked.has(id));
    const car = () => this.carIds[Math.floor(this.rng() * this.carIds.length)];
    const shared = this.courses.map(car);
    for (const p of this.players) {
      p.done = [];
      p.cars = this.rule === "same" ? [...shared] : this.courses.map(car);
    }
    this.phase = "race";
    this.matchId++;
    this.startAt = this.now() + this.times.countdown;
    return true;
  }

  /** Player `id` parked course number k (0-based) at host time `at`. Repeats and skips are ignored. */
  done(id, k, at, matchId = this.matchId) {
    const p = this.player(id);
    if (this.phase !== "race" || matchId !== this.matchId || !p || p.left) return false;
    if (k !== p.done.length || k >= this.courses.length) return false;
    const floor = (p.done[k - 1] ?? 0) + 1000;
    const elapsed = (Number.isFinite(at) ? Math.min(at, this.now()) : this.now()) - this.startAt;
    if (this.now() - this.startAt < floor) return false; // nobody parks in under a second
    p.done.push(Math.round(Math.max(floor, elapsed)));
    p.gone = false;
    this.settle();
    return true;
  }

  /** The race is over when nobody is left to wait for. */
  settle() {
    if (this.phase !== "race") return false;
    if (this.players.some((p) => !p.left && !p.gone && p.done.length < this.courses.length)) return false;
    this.phase = "results";
    return true;
  }

  /** The host stops waiting. */
  endRace() {
    if (this.phase !== "race") return false;
    this.phase = "results";
    return true;
  }

  toLobby() {
    if (this.phase !== "results") return false;
    this.players = this.players.filter((p) => !p.left && !p.gone);
    for (const p of this.players) p.done = [];
    this.phase = "lobby";
    return true;
  }

  snapshot() {
    return {
      code: this.code,
      build: this.build,
      phase: this.phase,
      matchId: this.matchId,
      count: this.count,
      rule: this.rule,
      courses: [...this.courses],
      startAt: this.startAt,
      players: this.players.map(({ id, nick, on, left, gone, done, cars }) => ({ id, nick, on, left, gone, done: [...done], cars: [...cars] })),
    };
  }
}
