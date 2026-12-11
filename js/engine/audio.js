class ArcadeAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration, type = 'square', gainValue = 0.08, delay = 0, endFreq) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainValue, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(520, 0.05, 'square', 0.05, 0, 660);
  }

  whistle() {
    this.tone(2400, 0.12, 'sine', 0.05, 0, 2650);
    this.tone(2550, 0.2, 'sine', 0.05, 0.14, 2380);
  }

  kick() {
    this.tone(180, 0.12, 'triangle', 0.18, 0, 48);
  }

  shotOutcome(tier) {
    // Sync audio to slow-mo kick (~0.65s) + suspense heartbeat + goal/miss impact (~1.85s)
    const kickDelay = tier === 'rabona' ? 0.75 : 0.62;
    const impactDelay =
      tier === 'rabona'
        ? 2.25
        : tier === 'upper90'
        ? 1.92
        : tier === 'lowdrive'
        ? 1.55
        : 1.75;

    // Tense pre-kick heartbeat
    this.tone(72, 0.09, 'sine', 0.09, 0.12, 52);
    this.tone(76, 0.09, 'sine', 0.1, 0.36, 54);

    // Slow-mo kick thump
    this.tone(175, 0.16, 'triangle', 0.2, kickDelay, 44);

    // Rising slow-mo tension sweep while ball is in the air
    this.tone(140, Math.max(0.4, impactDelay - kickDelay - 0.1), 'sine', 0.035, kickDelay + 0.08, 320);

    if (tier === 'miss') {
      this.tone(220, 0.18, 'sawtooth', 0.08, impactDelay, 130);
      this.tone(160, 0.26, 'sawtooth', 0.07, impactDelay + 0.18, 95);
      return;
    }

    const chords = {
      sidefoot: [440, 554.37],
      lowdrive: [440, 554.37, 659.25],
      volley: [523.25, 659.25, 783.99],
      rabona: [587.33, 739.99, 880, 1174.66],
      upper90: [523.25, 659.25, 783.99, 1046.5, 1318.5],
    };
    const notes = chords[tier] || chords.sidefoot;
    notes.forEach((n, idx) => {
      this.tone(n, 0.2, 'square', 0.065, impactDelay + idx * 0.075);
    });
  }

  coin() {
    this.tone(987.77, 0.07, 'square', 0.06, 0);
    this.tone(1318.51, 0.16, 'square', 0.06, 0.07);
  }

  spinTick() {
    this.tone(760, 0.03, 'triangle', 0.05, 0, 420);
  }

  packOpen(isLegend) {
    const seq = isLegend
      ? [392, 493.88, 587.33, 783.99, 987.77, 1174.66]
      : [392, 493.88, 587.33, 783.99];
    seq.forEach((f, idx) => {
      this.tone(f, 0.16, 'square', 0.065, idx * 0.065);
    });
  }
}

export const arcadeAudio = new ArcadeAudio();
