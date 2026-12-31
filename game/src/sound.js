// The game's one door to audio. Everything is synthesised locally; the context starts on a gesture.
import { computeEngineTelemetry, createEngineState, resolveEngineProfile } from "./engine_audio.js";
import { createGraph, clamp } from "./audio/core.js";
import { createEngineVoice } from "./audio/engine.js";
import { createDriveLoops } from "./audio/loops.js";
import { createAmbience } from "./audio/ambience.js";
import { createMusic } from "./audio/music.js";
import { play, hornKind, DUCK } from "./audio/sfx.js";
import { districtFor } from "./world.js";

export const FX_SCALE = 1.25;
export const MUSIC_SCALE = 1;
const HEAVY = /truck|semi|bus|fire|tow|forklift|tractor/;

export class Sound {
  constructor(settings) {
    this.s = settings;
    this.g = null;
    this.active = true;
    this.engine = null;
    this.loops = null;
    this.ambience = null;
    this.place = null; // wanted ambience: { district, night, rain }
    this.track = "menu";
    this.timer = 0;
    this.sleeper = 0;
    this.cooldowns = {};
    this.state = createEngineState();
    this.last = {};
    this.auditionFrame = 0;
  }

  /** Call from any user gesture. iOS only allows this from touchend / click / keydown. */
  unlock() {
    try {
      if (!this.g) {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        const ctx = new A({ latencyHint: "interactive" });
        this.g = createGraph(ctx);
        this.music = createMusic(this.g);
        // Old iOS stays muted until a buffer has been started inside the gesture. One blip per graph is
        // enough: unlock() runs on every gesture and used to leave a source running each time.
        if (!this.blip) {
          const blip = ctx.createBufferSource();
          blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
          blip.connect(ctx.destination);
          blip.start();
          this.blip = blip;
        }
        this.apply();
      }
      // "suspended" after autoplay rules, "interrupted" on iOS after a call or app switch.
      if (this.active && this.g.ctx.state !== "running") this.g.ctx.resume().catch(() => {});
    } catch (e) {
      console.warn("Ses açılamadı.", e);
    }
  }

  /** Volumes, mute and tab visibility. */
  apply() {
    const g = this.g;
    if (!g) return;
    const s = this.s,
      t = g.ctx.currentTime;
    const set = (param, v) => {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(v, t, 0.04);
    };
    set(g.master.gain, this.active && !s.muted ? 1 : 0);
    set(g.fx.gain, s.sfx ? s.volume * FX_SCALE : 0);
    set(g.musicVol.gain, s.music ? s.musicVolume * MUSIC_SCALE : 0);
    clearTimeout(this.sleeper);
    if (this.active) {
      if (g.ctx.state !== "running") g.ctx.resume().catch(() => {});
      this.timer ||= setInterval(() => this.tick(), 100);
    } else {
      clearInterval(this.timer);
      this.timer = 0;
      // Let the fade finish, then stop the audio clock altogether.
      this.sleeper = setTimeout(() => !this.active && g.ctx.suspend().catch(() => {}), 200);
    }
  }

  tick() {
    const g = this.g;
    if (!g || g.ctx.state !== "running") return;
    const wantMusic = this.s.music && !this.s.muted && this.s.musicVolume > 0;
    this.music.set(wantMusic ? this.track : null);
    this.music.tick(g.ctx.currentTime + 0.35);
    const want = this.s.sfx && !this.s.muted && this.s.volume > 0 ? this.place : null;
    const key = want ? `${want.district}|${want.night}|${want.rain}` : "";
    if (key !== (this.ambienceKey || "")) {
      this.ambience?.dispose();
      this.ambience = want ? createAmbience(g, want.district, want) : null;
      this.ambienceKey = key;
    }
    this.ambience?.tick();
  }

  /** The course being driven (ambience and music), or null for the menus. */
  scene(course) {
    this.releaseDrive();
    this.state = createEngineState();
    this.last = {};
    this.place = course
      ? { district: districtFor(course).key, night: /night/.test(course.weather || ""), rain: /rain/.test(course.weather || "") }
      : null;
    this.setTrack(course ? course.mode || "park" : "menu");
  }
  setTrack(name) {
    this.track = name;
  }
  /** Menus and popups thin the music out. */
  muffle(on) {
    this.music?.muffle(on);
  }

  fx(kind, value) {
    const g = this.g;
    if (!g || !this.active || !this.s.sfx || this.s.muted) return;
    const now = g.ctx.currentTime;
    // The same sound cannot machine-gun.
    if (now - (this.cooldowns[kind] ?? -1) < 0.035) return;
    this.cooldowns[kind] = now;
    if (play(g, kind, value) && DUCK[kind]) this.duck(...DUCK[kind]);
  }

  duck(level, secs) {
    const g = this.g,
      p = g.duck.gain,
      t = g.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(level, t, 0.03);
    p.setTargetAtTime(1, t + secs, 0.35);
  }

  releaseDrive() {
    this.engine?.dispose();
    this.loops?.dispose();
    this.engine = this.loops = null;
  }

  stopAudition() {
    if (!this.auditionFrame) return;
    cancelAnimationFrame(this.auditionFrame);
    this.auditionFrame = 0;
    this.releaseDrive();
  }

  /** Rev the engine of a car in the garage. */
  audition(car) {
    this.unlock();
    if (!this.g || !this.s.sfx || this.s.muted) return false;
    this.stopAudition();
    this.releaseDrive();
    this.fx("horn", hornKind(car));
    const state = createEngineState();
    this.engine = createEngineVoice(this.g, resolveEngineProfile(car));
    const start = performance.now();
    let prev = start;
    const step = (now) => {
      const age = (now - start) / 1000,
        dt = clamp((now - prev) / 1000, 0.001, 0.1);
      prev = now;
      if (age > 3.4 || !this.engine) return this.stopAudition();
      // idle, blip, idle, long rev
      const gas = (age > 0.7 && age < 1.1) || (age > 1.6 && age < 2.7);
      const m = computeEngineTelemetry(state, dt, car, { gas, gearSelect: "N", v: 0 });
      this.engine.update(m);
      this.exhaust(m);
      this.auditionFrame = requestAnimationFrame(step);
    };
    this.auditionFrame = requestAnimationFrame(step);
    return true;
  }

  exhaust(m) {
    if (m.triggerBov) this.fx("bov", m.profile.bovLevel);
    if (m.triggerPop) this.fx("backfire", m.profile.popLevel);
    if (m.triggerAirBrake) this.fx("airBrake", m.profile.airBrake);
  }

  /** Called every frame while driving; running = false (pause, finish) releases the voices. */
  drive(v, gas, running, car = null, squeal = 0, extra = {}) {
    const g = this.g;
    if (!running || !car) {
      if (!this.auditionFrame) this.releaseDrive();
      this.last = {};
      return;
    }
    this.stopAudition();
    if (!g || g.ctx.state !== "running" || !this.s.sfx || this.s.muted) return this.releaseDrive();
    const profile = resolveEngineProfile(car);
    this.engine ||= createEngineVoice(g, profile);
    this.loops ||= createDriveLoops(g);
    const m = computeEngineTelemetry(this.state, extra.dt, car, { ...extra, v, gas });
    this.engine.update(m);
    this.loops.update({ speed: v, squeal, surface: extra.surface, rain: extra.rain, nitro: extra.nitroActive });
    this.exhaust(m);
    const last = this.last,
      now = g.ctx.currentTime,
      speed = Math.abs(v);
    // Drag and manual gearboxes announce their own shifts.
    if (m.shiftEvent && !extra.ownShifts) this.fx(m.shiftEvent > 0 ? "shiftUp" : "shiftDown");
    if (extra.braking && !last.braking && speed > 3 && !profile.airBrake && now - (last.squeak || 0) > 1.2) {
      this.fx("brake", speed);
      last.squeak = now;
    }
    if (last.airborne && !extra.airborne) this.fx("land");
    if (HEAVY.test(car.model) && v < -0.4 && now - (last.beep || 0) > 0.6) {
      this.fx("reverseBeep");
      last.beep = now;
    }
    last.braking = extra.braking;
    last.airborne = extra.airborne;
  }
}
