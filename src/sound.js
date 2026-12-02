// All sounds are synthesized locally. Audio is only unlocked by a user gesture.
export class Sound {
  constructor(settings) {
    this.s = settings;
    this.ctx = null;
    this.musicTimer = 0;
    this.beat = 0;
    this.active = true;
    this.driving = false;
  }
  unlock() {
    try {
      if (!this.ctx) {
        const A = window.AudioContext || window.webkitAudioContext;
        if (!A) return;
        this.ctx = new A();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.engine = this.ctx.createOscillator();
        this.engine.type = "sawtooth";
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = "lowpass";
        this.filter.frequency.value = 180;
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0;
        this.engine
          .connect(this.filter)
          .connect(this.engineGain)
          .connect(this.master);
        this.engine.start();
        const len = Math.floor(this.ctx.sampleRate * 1.5),
          buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate),
          ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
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
          .connect(this.master);
        this.screechSrc.start();
      }
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      this.apply();
    } catch {}
  }
  apply() {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(
      this.active ? this.s.volume * 0.65 : 0,
      this.ctx.currentTime,
      0.06,
    );
    if (!this.s.sfx || !this.driving) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      if (this.screechGain)
        this.screechGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    if (this.s.music && this.active && !this.musicTimer) {
      this.musicTimer = setInterval(() => this.music(), 300);
    } else if ((!this.s.music || !this.active) && this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
  }
  tone(f, d, vol = 0.15, type = "sine", delay = 0, to = 0) {
    if (!this.ctx || !this.active) return;
    let t = this.ctx.currentTime + delay,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + d + 0.02);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  music() {
    if (!this.s.music || !this.active) return;
    let seq = [
        110, 0, 164.81, 220, 130.81, 0, 196, 261.63, 98, 0, 146.83, 196, 123.47,
        0, 185, 246.94,
      ],
      n = seq[this.beat % 16];
    if (n) this.tone(n, 0.43, 0.048, "triangle");
    if (this.beat % 4 === 0) this.tone(83, 0.15, 0.065, "sine", 0, 38);
    this.beat++;
  }
  fx(kind) {
    if (!this.s.sfx) return;
    switch (kind) {
      case "tap":
        this.tone(520, 0.07, 0.075, "sine", 0, 720);
        break;
      case "start":
        this.tone(180, 0.13, 0.12, "triangle");
        this.tone(360, 0.2, 0.12, "triangle", 0.09);
        break;
      case "hit":
        this.tone(95, 0.23, 0.31, "sawtooth", 0, 28);
        this.tone(160, 0.09, 0.12, "square", 0.01, 48);
        break;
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
    }
  }
  drive(v = 0, gas = false, run = false, car = null, squeal = 0) {
    this.driving = run;
    if (!this.ctx) return;
    let t = this.ctx.currentTime;
    const snd = car?.sound || {};
    const wave = snd.wave || "sawtooth";
    if (this.engine.type !== wave) this.engine.type = wave;
    const base = snd.base ?? 34;
    const scale = snd.scale ?? 7.8;
    const cutoff = snd.cutoff ?? 140;
    this.engine.frequency.setTargetAtTime(
      base + Math.abs(v) * scale + (gas ? 7 : 0),
      t,
      0.08,
    );
    this.filter.frequency.setTargetAtTime(cutoff + Math.abs(v) * 20, t, 0.1);
    this.engineGain.gain.setTargetAtTime(
      this.s.sfx && run && this.active ? 0.046 + (gas ? 0.035 : 0) : 0,
      t,
      0.08,
    );
    if (this.screechGain) {
      const sq = this.s.sfx && run && this.active ? Math.max(0, Math.min(1, squeal)) : 0;
      this.screechFilter.frequency.setTargetAtTime(980 + sq * 520, t, 0.05);
      this.screechGain.gain.setTargetAtTime(sq * 0.08, t, 0.05);
    }
  }
}
