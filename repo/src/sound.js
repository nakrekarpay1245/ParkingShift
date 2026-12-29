import {
  computeEngineTelemetry,
  createEngineState,
  resolveEngineProfile,
} from "./engine_audio.js";

// All sounds are synthesized locally via Web Audio API. Audio unlocks on user gesture.
export class Sound {
  constructor(settings) {
    this.s = settings;
    this.ctx = null;
    this.musicTimer = 0;
    this.beat = 0;
    this.active = true;
    this.driving = false;
    this.auditioning = false;
    this._auditionAnim = 0;
    this._lastDriveTs = 0;
    this._lastCarId = null;
    this._lastDriveTier = -1;
    this._curves = new Map();
    this._engState = createEngineState();
  }

  _getCurve(driveAmount) {
    const tier = Math.max(0, Math.min(12, Math.round(driveAmount * 20)));
    if (this._curves.has(tier)) return this._curves.get(tier);
    const n = 512;
    const curve = new Float32Array(n);
    const k = tier === 0 ? 0.2 : tier * 2.2;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      // Subtle asymmetry creates authentic even/odd exhaust harmonics
      const asym = x + (x > 0 ? 0.06 * (tier / 12) * x * x : 0);
      curve[i] = ((1 + k) * asym) / (1 + k * Math.abs(asym));
    }
    this._curves.set(tier, curve);
    return curve;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        this.ctx = new A();

        this.master = this.ctx.createGain();
        this.master.gain.value = this.active ? this.s.volume * 0.65 : 0;
        this.master.connect(this.ctx.destination);

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -13;
        this.compressor.knee.value = 10;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;
        this.compressor.connect(this.master);

        // Shared white noise buffer (zero per-frame allocation)
        const len = Math.floor(this.ctx.sampleRate * 1.5);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        this._noiseBuf = buf;

        // Multi-layer engine harmonic stack -> saturation -> exhaust throat EQ -> lowpass -> out
        this.shaper = this.ctx.createWaveShaper();
        this.shaper.curve = this._getCurve(0.25);
        this.shaper.oversample = "2x";

        this.throatFilter = this.ctx.createBiquadFilter();
        this.throatFilter.type = "peaking";
        this.throatFilter.frequency.value = 420;
        this.throatFilter.Q.value = 1.6;
        this.throatFilter.gain.value = 4;

        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 220;
        this.filter.Q.value = 1.4;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;

        this.shaper
          .connect(this.throatFilter)
          .connect(this.filter)
          .connect(this.engineGain)
          .connect(this.compressor);

        this.osc1 = this.ctx.createOscillator();
        this.osc1.type = "sawtooth";
        this.osc1.frequency.value = 34;
        this.gain1 = this.ctx.createGain();
        this.gain1.gain.value = 0.56;
        this.osc1.connect(this.gain1).connect(this.shaper);
        this.osc1.start();

        this.osc2 = this.ctx.createOscillator();
        this.osc2.type = "triangle";
        this.osc2.frequency.value = 68;
        this.gain2 = this.ctx.createGain();
        this.gain2.gain.value = 0.28;
        this.osc2.connect(this.gain2).connect(this.shaper);
        this.osc2.start();

        this.osc3 = this.ctx.createOscillator();
        this.osc3.type = "sine";
        this.osc3.frequency.value = 17;
        this.gain3 = this.ctx.createGain();
        this.gain3.gain.value = 0.24;
        this.osc3.connect(this.gain3).connect(this.shaper);
        this.osc3.start();

        // Cam lope LFO modulating fundamental pitch & subtle amplitude chop
        this.lfo = this.ctx.createOscillator();
        this.lfo.type = "sine";
        this.lfo.frequency.value = 7;
        this.lfoPitchGain = this.ctx.createGain();
        this.lfoPitchGain.gain.value = 0;
        this.lfo.connect(this.lfoPitchGain).connect(this.osc1.frequency);
        this.lfo.start();

        // Forced induction / EV inverter / hydraulic / straight-cut gear whine layer
        this.oscWhine = this.ctx.createOscillator();
        this.oscWhine.type = "sine";
        this.oscWhine.frequency.value = 420;
        this.whineGain = this.ctx.createGain();
        this.whineGain.gain.value = 0;
        this.oscWhine.connect(this.whineGain).connect(this.compressor);
        this.oscWhine.start();

        // Combustion / intake / diesel clatter noise layer
        this.engNoiseSrc = this.ctx.createBufferSource();
        this.engNoiseSrc.buffer = buf;
        this.engNoiseSrc.loop = true;
        this.engNoiseFilter = this.ctx.createBiquadFilter();
        this.engNoiseFilter.type = "bandpass";
        this.engNoiseFilter.frequency.value = 720;
        this.engNoiseFilter.Q.value = 1.4;
        this.engNoiseGain = this.ctx.createGain();
        this.engNoiseGain.gain.value = 0;
        this.engNoiseSrc
          .connect(this.engNoiseFilter)
          .connect(this.engNoiseGain)
          .connect(this.compressor);
        this.engNoiseSrc.start();

        // Tire screech layer
        this.screechSrc = this.ctx.createBufferSource();
        this.screechSrc.buffer = buf;
        this.screechSrc.loop = true;
        this.screechFilter = this.ctx.createBiquadFilter();
        this.screechFilter.type = "bandpass";
        this.screechFilter.frequency.value = 1150;
        this.screechFilter.Q.value = 3.2;
        this.screechGain = this.ctx.createGain();
        this.screechGain.gain.value = 0;
        this.screechSrc
          .connect(this.screechFilter)
          .connect(this.screechGain)
          .connect(this.compressor);
        this.screechSrc.start();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      this.apply();
    } catch {}
  }

  _silenceEngine(tc = 0.05) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.engineGain?.gain.setTargetAtTime(0, t, tc);
    this.whineGain?.gain.setTargetAtTime(0, t, tc);
    this.engNoiseGain?.gain.setTargetAtTime(0, t, tc);
    this.screechGain?.gain.setTargetAtTime(0, t, tc);
    this.lfoPitchGain?.gain.setTargetAtTime(0, t, tc);
  }

  stopAudition() {
    if (this._auditionAnim) {
      cancelAnimationFrame(this._auditionAnim);
      this._auditionAnim = 0;
    }
    this.auditioning = false;
    if (!this.driving) this._silenceEngine(0.05);
  }

  apply() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(
      this.active ? this.s.volume * 0.65 : 0,
      this.ctx.currentTime,
      0.06,
    );
    if (!this.musicGain) {
      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
    }
    // 0.6 (the default) plays at the original loudness.
    this.musicGain.gain.value = (this.s.musicVolume ?? 0.6) / 0.6;
    if (!this.s.sfx || (!this.driving && !this.auditioning)) {
      this._silenceEngine(0.05);
    }
    if (this.s.music && this.active && !this.musicTimer) {
      this.musicTimer = setInterval(() => this.music(), 300);
    } else if ((!this.s.music || !this.active) && this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
  }

  tone(f, d, vol = 0.15, type = "sine", delay = 0, to = 0, out = null) {
    if (!this.ctx || !this.active) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(18, to), t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out || this.master);
    o.start(t);
    o.stop(t + d + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }

  _playNoiseBurst({
    duration = 0.18,
    freq = 1600,
    freqTo = 700,
    q = 2.0,
    vol = 0.08,
    delay = 0,
    filterType = "bandpass",
  }) {
    if (!this.ctx || !this._noiseBuf || !this.active || !this.s.sfx) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    src.loop = true;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(freq, t);
    if (freqTo && freqTo !== freq) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(80, freqTo), t + duration);
    }
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(flt).connect(g).connect(this.compressor);
    src.start(t, Math.random() * 0.8);
    src.stop(t + duration + 0.02);
    src.onended = () => {
      src.disconnect();
      flt.disconnect();
      g.disconnect();
    };
  }

  _playBov(level) {
    if (!this.ctx || !this.active || !this.s.sfx) return;
    const pulses = level > 0.62 ? 3 : 1;
    for (let i = 0; i < pulses; i++) {
      const decay = Math.pow(0.64, i);
      this._playNoiseBurst({
        duration: pulses > 1 ? 0.075 : 0.14,
        freq: 2650 - i * 260,
        freqTo: 1200,
        q: 3.4,
        vol: 0.055 * level * decay,
        delay: i * 0.068,
      });
    }
  }

  _playPop(level, profile) {
    if (!this.ctx || !this.active || !this.s.sfx) return;
    const base = Math.max(48, Math.min(135, (profile?.idleHz || 35) * 2.1));
    const count = level > 0.6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const d = i * 0.095;
      this.tone(
        base * (1.2 - i * 0.15),
        0.075,
        0.065 * level * (i === 0 ? 1 : 0.7),
        "triangle",
        d,
        base * 0.48,
      );
      this._playNoiseBurst({
        duration: 0.065,
        freq: 460,
        freqTo: 180,
        q: 1.3,
        vol: 0.048 * level * (i === 0 ? 1 : 0.7),
        delay: d,
        filterType: "lowpass",
      });
    }
  }

  _playAirBrake(level) {
    this._playNoiseBurst({
      duration: 0.24 + level * 0.12,
      freq: 2900,
      freqTo: 1150,
      q: 1.5,
      vol: 0.068 * level,
      delay: 0,
    });
  }

  _playShift(isUp, profile) {
    if (!this.ctx || !this.active || !this.s.sfx) return;
    const f = profile?.arch?.startsWith("v") ? 135 : 105;
    this.tone(isUp ? f : f * 1.25, 0.04, 0.042, "triangle", 0, 52);
  }

  music() {
    if (!this.s.music || !this.active || !this.musicGain) return;
    // Am - F - C - G, one bar of eight steps each; the lead improvises on the chord.
    const chords = [
      [110, 220, 261.63, 329.63],
      [87.31, 174.61, 220, 261.63],
      [130.81, 196, 261.63, 329.63],
      [98, 196, 246.94, 293.66],
    ];
    const step = this.beat % 8;
    const chord = chords[Math.floor(this.beat / 8) % 4];
    const phrase = Math.floor(this.beat / 32) % 3;
    const out = this.musicGain;
    if (step % 4 === 0) this.tone(chord[0], 0.55, 0.11, "triangle", 0, 0, out);
    if (step === 0)
      for (const f of chord.slice(1)) this.tone(f, 1.9, 0.018, "sine", 0, 0, out);
    if (step % 2 === 0) this.tone(78, 0.14, 0.09, "sine", 0, 38, out);
    else this.tone(5200 + Math.random() * 900, 0.03, 0.006, "square", 0, 3000, out);
    if (phrase && (step % 2 === 1 || (phrase === 2 && step === 6)) && Math.random() < 0.7)
      this.tone(chord[1 + Math.floor(Math.random() * 3)] * 2, 0.32, 0.035, "triangle", 0.02, 0, out);
    this.beat++;
  }

  fx(kind, strength = 0.5) {
    if (!this.s.sfx) return;
    // Small random detune so repeated events never sound identical.
    const j = 0.92 + Math.random() * 0.16;
    switch (kind) {
      case "tap":
        this.tone(520 * j, 0.07, 0.075, "sine", 0, 720 * j);
        break;
      case "star":
        this.tone(660 * (1 + strength), 0.22, 0.12, "triangle");
        this.tone(990 * (1 + strength), 0.26, 0.07, "sine", 0.05);
        break;
      case "coin":
        this.tone(1320 * j, 0.06, 0.05, "square");
        this.tone(1760 * j, 0.12, 0.05, "square", 0.05);
        break;
      case "hold":
        this.tone(520 + strength * 520, 0.07, 0.07, "sine");
        break;
      case "start":
        this.tone(180, 0.13, 0.12, "triangle");
        this.tone(360, 0.2, 0.12, "triangle", 0.09);
        break;
      case "hit": {
        const k = 0.45 + Math.min(1, strength) * 0.55;
        this.tone(95 * j, 0.23, 0.31 * k, "sawtooth", 0, 28);
        this.tone(160 * j, 0.09, 0.12 * k, "square", 0.01, 48);
        this._playNoiseBurst({ duration: 0.12 + 0.2 * k, freq: 2400 * j, freqTo: 300, q: 0.8, vol: 0.22 * k });
        break;
      }
      case "win":
        [392, 493.88, 587.33, 783.99].forEach((n, i) =>
          this.tone(n, 0.32, 0.17, "triangle", i * 0.09),
        );
        break;
      case "lost":
        this.tone(230, 0.27, 0.14, "triangle", 0, 145);
        this.tone(130, 0.42, 0.13, "triangle", 0.22, 70);
        break;
      case "gate":
        this.tone(330, 0.12, 0.14, "triangle", 0, 520);
        this.tone(660, 0.16, 0.12, "sine", 0.08, 880);
        break;
      case "lift":
        this.tone(160, 0.36, 0.12, "sine", 0, 290);
        break;
      case "pop":
        this.tone(540, 0.09, 0.14, "sine", 0, 960);
        this.tone(820, 0.11, 0.1, "triangle", 0.04, 1180);
        break;
      case "spill":
        this.tone(240, 0.13, 0.15, "triangle", 0, 125);
        break;
      case "flash":
        this.tone(1120, 0.07, 0.11, "sine", 0, 640);
        this.tone(840, 0.14, 0.08, "triangle", 0.04, 1320);
        break;
      case "charge":
        this.tone(440, 0.16, 0.11, "sine", 0, 660);
        this.tone(660, 0.2, 0.12, "sine", 0.1, 990);
        break;
      case "wash":
        this.tone(310, 0.24, 0.1, "sine", 0, 460);
        break;
      case "sensor1":
        this.tone(980, 0.055, 0.055, "sine");
        break;
      case "sensor2":
        this.tone(1180, 0.055, 0.06, "sine");
        break;
      case "sensor3":
        this.tone(1450, 0.06, 0.07, "triangle");
        break;
      case "horn":
        this.tone(415, 0.23, 0.14, "sawtooth");
        this.tone(523.25, 0.23, 0.12, "triangle");
        break;
      case "gear":
        this.tone(250, 0.045, 0.08, "triangle", 0, 175);
        break;
      case "blink":
        this.tone(920, 0.018, 0.032, "sine");
        break;
      case "nitro":
        this._playNoiseBurst({
          duration: 0.42,
          freq: 620,
          freqTo: 2900,
          q: 1.4,
          vol: 0.15,
          filterType: "bandpass",
        });
        this.tone(190, 0.22, 0.14, "sawtooth", 0, 520);
        this.tone(420, 0.32, 0.11, "triangle", 0.04, 1180);
        break;
    }
  }

  _applyCarProfile(car) {
    const p = resolveEngineProfile(car);
    const engMod = car?.engineMod ?? car?.upgrades?.engine ?? 0;
    const carKey = `${car?.id || "default"}_${engMod}`;
    if (this._lastCarId === carKey) return p;
    this._lastCarId = carKey;

    if (this.osc1.type !== p.wave1) this.osc1.type = p.wave1;
    if (this.osc2.type !== p.wave2) this.osc2.type = p.wave2;
    if (this.osc3.type !== p.wave3) this.osc3.type = p.wave3;
    if (this.oscWhine.type !== p.whineWave) this.oscWhine.type = p.whineWave;
    if (this.engNoiseFilter.type !== p.noiseType)
      this.engNoiseFilter.type = p.noiseType;

    const t = this.ctx.currentTime;
    this.osc2.detune.setTargetAtTime(p.detune2, t, 0.04);
    this.gain1.gain.setTargetAtTime(p.mix[0], t, 0.04);
    this.gain2.gain.setTargetAtTime(p.mix[1], t, 0.04);
    this.gain3.gain.setTargetAtTime(p.mix[2], t, 0.04);

    this.throatFilter.frequency.setTargetAtTime(p.throatHz, t, 0.04);
    this.throatFilter.Q.setTargetAtTime(p.throatQ, t, 0.04);
    this.throatFilter.gain.setTargetAtTime(p.throatGain, t, 0.04);
    this.filter.Q.setTargetAtTime(p.filterQ, t, 0.04);

    this.engNoiseFilter.frequency.setTargetAtTime(p.noiseHz, t, 0.04);
    this.engNoiseFilter.Q.setTargetAtTime(p.noiseQ, t, 0.04);

    const driveTier = Math.round(p.drive * 20);
    if (this._lastDriveTier !== driveTier) {
      this._lastDriveTier = driveTier;
      this.shaper.curve = this._getCurve(p.drive);
    }
    return p;
  }

  _stepEngine(dt, car, input, activeAudio) {
    if (!this.ctx) return;
    if (car?.id !== this._engStateCarId) {
      this._engStateCarId = car?.id;
      this._engState = createEngineState();
      const prof = resolveEngineProfile(car);
      this._engState.rpm = prof.idleRpm;
    }
    const p = this._applyCarProfile(car);
    const out = computeEngineTelemetry(this._engState, dt, car, input);
    const t = this.ctx.currentTime;

    this.osc1.frequency.setTargetAtTime(Math.max(16, out.fundHz), t, 0.032);
    this.osc2.frequency.setTargetAtTime(Math.max(24, out.harmHz), t, 0.032);
    this.osc3.frequency.setTargetAtTime(Math.max(12, out.subHz), t, 0.032);

    if (out.lopeHz > 0) {
      this.lfo.frequency.setTargetAtTime(out.lopeHz, t, 0.04);
      this.lfoPitchGain.gain.setTargetAtTime(
        activeAudio ? out.lopeDepth * out.fundHz * 0.55 : 0,
        t,
        0.04,
      );
    } else {
      this.lfoPitchGain.gain.setTargetAtTime(0, t, 0.04);
    }

    if (out.whineHz > 0) {
      this.oscWhine.frequency.setTargetAtTime(Math.max(80, out.whineHz), t, 0.04);
    }

    this.filter.frequency.setTargetAtTime(Math.min(7200, out.cutoffHz), t, 0.05);
    this.engNoiseFilter.frequency.setTargetAtTime(
      out.nitroActive ? Math.max(1850, p.noiseHz * 1.45) : p.noiseHz,
      t,
      0.05,
    );

    this.engineGain.gain.setTargetAtTime(
      activeAudio ? out.engineGain : 0,
      t,
      0.045,
    );
    this.whineGain.gain.setTargetAtTime(
      activeAudio ? out.whineGain : 0,
      t,
      0.045,
    );
    this.engNoiseGain.gain.setTargetAtTime(
      activeAudio ? out.noiseGain : 0,
      t,
      0.045,
    );

    if (activeAudio) {
      if (out.triggerBov) this._playBov(p.bovLevel);
      if (out.triggerPop) this._playPop(p.popLevel, p);
      if (out.triggerAirBrake) this._playAirBrake(p.airBrake);
      if (out.shiftEvent !== 0) this._playShift(out.shiftEvent > 0, p);
    }
    return out;
  }

  // Interactive Garage audition (~1.6s idle -> rev-up -> throttle lift-off showcase)
  audition(car) {
    this.unlock();
    this.stopAudition();
    if (!this.ctx || !this.s.sfx || !this.active || !car) return;
    this.auditioning = true;
    const startTs = performance.now();
    let prev = startTs;
    const totalMs = 1650;
    const tick = (now) => {
      if (!this.auditioning || this.driving) {
        this.stopAudition();
        return;
      }
      const elapsed = now - startTs;
      const dt = Math.min(0.05, Math.max(0.004, (now - prev) / 1000));
      prev = now;
      if (elapsed >= totalMs) {
        this.stopAudition();
        return;
      }
      const phase = elapsed / totalMs;
      // 0..0.18 idle, 0.18..0.64 full-throttle rev in Neutral, 0.64..1.0 lift-off
      const gas = phase >= 0.18 && phase <= 0.64;
      const braking = phase >= 0.78 && phase <= 0.9;
      this._stepEngine(
        dt,
        car,
        {
          v: gas ? (car.top || 10) * 0.45 : 0,
          gas,
          braking,
          gearSelect: "N",
          countdown: 0,
          wheelSpin: 0,
          drift: 0,
        },
        this.s.sfx && this.active,
      );
      this._auditionAnim = requestAnimationFrame(tick);
    };
    this._auditionAnim = requestAnimationFrame(tick);
  }

  drive(v = 0, gas = false, run = false, car = null, squeal = 0, telemetry = {}) {
    if (run && this.auditioning) this.stopAudition();
    this.driving = run;
    if (!this.ctx) return;

    const now = performance.now();
    const dt =
      telemetry.dt ||
      (this._lastDriveTs ? Math.min(0.08, Math.max(0.004, (now - this._lastDriveTs) / 1000)) : 1 / 60);
    this._lastDriveTs = now;

    const activeAudio = Boolean(this.s.sfx && run && this.active);

    if (run && car) {
      this._stepEngine(
        dt,
        car,
        {
          v,
          gas,
          braking: Boolean(telemetry.braking),
          creepMode: Boolean(telemetry.creepMode),
          gearSelect: telemetry.gearSelect || "D",
          wheelSpin: telemetry.wheelSpin || 0,
          drift: telemetry.drift || 0,
          nitroActive: Boolean(telemetry.nitroActive),
          countdown: telemetry.countdown || 0,
        },
        activeAudio,
      );
    } else if (!this.auditioning) {
      this._silenceEngine(0.05);
    }

    if (this.screechGain) {
      const sq = activeAudio ? Math.max(0, Math.min(1, squeal)) : 0;
      const t = this.ctx.currentTime;
      this.screechFilter.frequency.setTargetAtTime(980 + sq * 520, t, 0.05);
      this.screechGain.gain.setTargetAtTime(sq * 0.08, t, 0.05);
    }
  }
}
