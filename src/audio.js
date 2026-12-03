// Multi-stem 128 BPM procedural Web Audio engine for SHATTERBAR
class ShatterAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.75;
    this.muted = false;
    this.musicPlaying = false;
    this.stepIndex = 0;
    this.stepTimer = null;
    this.lastBeatTime = 0;
    this.bpm = 128;

    // Reactive stem flags controlled by game state
    this.stems = {
      bass: true,
      drums: true,
      lead: false,
      audioDetached: false,
      critical: false,
    };
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this._syncGain();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this._syncGain();
  }

  setMuted(m) {
    this.muted = Boolean(m);
    this._syncGain();
  }

  _syncGain() {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
  }

  setReactiveState({ audioDetached, critical, highEnergy }) {
    this.stems.audioDetached = audioDetached;
    this.stems.critical = critical;
    this.stems.lead = highEnergy;
  }

  startMusic() {
    this.unlock();
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    const stepMs = (60 / this.bpm / 4) * 1000; // 16th notes
    this.stepTimer = window.setInterval(() => this._tickSequencer(), stepMs);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  getBeatPulse() {
    if (!this.musicPlaying) return 0;
    const beatDur = 60 / this.bpm;
    const elapsed = (performance.now() - this.lastBeatTime) / 1000;
    return Math.max(0, 1 - elapsed / (beatDur * 0.65));
  }

  _tickSequencer() {
    if (!this.ctx || this.muted || this.ctx.state !== "running") return;
    const step = this.stepIndex % 16;
    this.stepIndex += 1;

    if (step % 4 === 0) {
      this.lastBeatTime = performance.now();
    }

    // If audio HUD shard is detached, drop out drums & lead leaving eerie low pulse
    const detached = this.stems.audioDetached;

    // Bass stem (A minor / cyber scale)
    const bassNotes = [110, 0, 110, 0, 130.81, 0, 146.83, 0, 110, 0, 164.81, 0, 146.83, 130.81, 98, 0];
    const bf = bassNotes[step];
    if (bf > 0 && (!detached || step % 4 === 0)) {
      this._tone({
        freq: bf,
        endFreq: bf * 0.98,
        duration: 0.11,
        type: detached ? "sine" : "sawtooth",
        gain: detached ? 0.06 : 0.08,
        filterFreq: detached ? 220 : 580,
      });
    }

    if (detached) return;

    // Drums stem
    if (!this.stems.critical || step % 4 === 0) {
      if (step === 0 || step === 4 || step === 8 || step === 12) {
        this._tone({ freq: 115, endFreq: 42, duration: 0.11, type: "sine", gain: 0.15 });
      }
      if (step === 4 || step === 12) {
        this._noise({ duration: 0.08, gain: 0.075, filterFreq: 1800, type: "highpass" });
      }
      if (step % 2 === 1) {
        this._noise({ duration: 0.03, gain: 0.03, filterFreq: 5200, type: "highpass" });
      }
    }

    // Lead arpeggio stem (active in Overdrive, Bosses, or High Combo)
    if (this.stems.lead) {
      const leadNotes = [440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25];
      if (step % 2 === 0) {
        const lf = leadNotes[(step / 2) % leadNotes.length];
        this._tone({
          freq: lf,
          endFreq: lf,
          duration: 0.09,
          type: "triangle",
          gain: 0.055,
          filterFreq: 2400,
        });
      }
    }
  }

  _tone({ freq, endFreq, duration = 0.12, type = "sine", gain = 0.16, delay = 0, filterFreq = 0 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq > 0) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({ duration = 0.1, gain = 0.12, filterFreq = 1200, type = "bandpass", delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playShoot(tier = 1, overdrive = false) {
    this.unlock();
    const base = overdrive ? 640 : 420 + tier * 45;
    this._tone({ freq: base, endFreq: 190, duration: 0.075, type: overdrive ? "sawtooth" : "triangle", gain: 0.1 });
  }

  playRicochet() {
    this.unlock();
    this._tone({ freq: 880, endFreq: 1240, duration: 0.06, type: "sine", gain: 0.07 });
  }

  playDash() {
    this.unlock();
    this._noise({ duration: 0.11, gain: 0.14, filterFreq: 1500, type: "bandpass" });
    this._tone({ freq: 260, endFreq: 540, duration: 0.1, type: "triangle", gain: 0.12 });
  }

  playParry() {
    this.unlock();
    this._tone({ freq: 740, endFreq: 1480, duration: 0.18, type: "triangle", gain: 0.24 });
    this._tone({ freq: 1110, endFreq: 1660, duration: 0.22, type: "sine", gain: 0.16, delay: 0.02 });
    this._noise({ duration: 0.08, gain: 0.14, filterFreq: 3200, type: "highpass" });
  }

  playKill(isBig = false) {
    this.unlock();
    this._tone({ freq: isBig ? 160 : 240, endFreq: 55, duration: isBig ? 0.24 : 0.12, type: "sawtooth", gain: isBig ? 0.2 : 0.12 });
    this._noise({ duration: isBig ? 0.2 : 0.09, gain: isBig ? 0.2 : 0.11, filterFreq: 900, type: "lowpass" });
  }

  playShatter() {
    this.unlock();
    this._noise({ duration: 0.26, gain: 0.25, filterFreq: 2400, type: "highpass" });
    this._tone({ freq: 320, endFreq: 75, duration: 0.28, type: "sawtooth", gain: 0.22 });
  }

  playReclaim(mult = 1) {
    this.unlock();
    const root = 440 * Math.pow(1.12, Math.min(mult, 4));
    this._tone({ freq: root, endFreq: root * 1.25, duration: 0.16, type: "triangle", gain: 0.2 });
    this._tone({ freq: root * 1.5, endFreq: root * 2, duration: 0.24, type: "sine", gain: 0.18, delay: 0.05 });
  }

  playBuild() {
    this.unlock();
    this._tone({ freq: 330, endFreq: 495, duration: 0.1, type: "triangle", gain: 0.16 });
    this._tone({ freq: 660, endFreq: 660, duration: 0.12, type: "sine", gain: 0.13, delay: 0.06 });
  }

  playHarvest() {
    this._tone({ freq: 587.33, endFreq: 783.99, duration: 0.1, type: "sine", gain: 0.07 });
  }

  playPickup(kind = "loot") {
    this.unlock();
    if (kind === "overdrive") {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this._tone({ freq: f, endFreq: f, duration: 0.22, type: "triangle", gain: 0.18, delay: idx * 0.05 });
      });
    } else if (kind === "heal") {
      this._tone({ freq: 523.25, endFreq: 783.99, duration: 0.16, type: "sine", gain: 0.15 });
    } else {
      this._tone({ freq: 720, endFreq: 960, duration: 0.06, type: "sine", gain: 0.08 });
    }
  }

  playBossAlarm() {
    this.unlock();
    this._tone({ freq: 220, endFreq: 190, duration: 0.22, type: "sawtooth", gain: 0.2 });
    this._tone({ freq: 220, endFreq: 190, duration: 0.22, type: "sawtooth", gain: 0.2, delay: 0.28 });
  }

  playVictory() {
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this._tone({ freq: f, endFreq: f, duration: 0.45, type: "triangle", gain: 0.16, delay: i * 0.07 });
    });
  }

  playDefeat() {
    this.unlock();
    [293.66, 246.94, 196, 146.83].forEach((f, i) => {
      this._tone({ freq: f, endFreq: f * 0.94, duration: 0.34, type: "sawtooth", gain: 0.13, delay: i * 0.12 });
    });
  }
}

window.ShatterAudio = ShatterAudio;
