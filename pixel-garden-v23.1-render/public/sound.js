/**
 * Pixel Garden - 8-bit Web Audio Synthesizer (v12)
 * Không cần file âm thanh ngoài; tự tổng hợp âm thanh chiptune nhẹ nhàng.
 */
class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = localStorage.getItem("pg_sound") !== "off";
    this.stepToggle = false;
  }

  ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem("pg_sound", this.enabled ? "on" : "off");
    if (this.enabled) this.playClick();
    return this.enabled;
  }

  tone(freq, duration, type = "square", gainVal = 0.06, delay = 0, freqEnd = null) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playStep(onRoad = false) {
    this.stepToggle = !this.stepToggle;
    const base = onRoad ? (this.stepToggle ? 190 : 220) : (this.stepToggle ? 135 : 155);
    this.tone(base, 0.035, "triangle", 0.025, 0, base * 0.72);
  }

  playClick() {
    this.tone(520, 0.05, "triangle", 0.05, 0, 660);
  }

  playWardrobe() {
    this.tone(587.33, 0.06, "triangle", 0.06, 0);
    this.tone(880.0, 0.11, "triangle", 0.06, 0.06);
  }

  playPlant() {
    this.tone(240, 0.07, "triangle", 0.08, 0, 360);
    this.tone(360, 0.08, "triangle", 0.06, 0.05, 480);
  }

  playWater() {
    this.tone(420, 0.07, "sine", 0.07, 0, 620);
    this.tone(540, 0.08, "sine", 0.06, 0.06, 780);
    this.tone(660, 0.09, "sine", 0.05, 0.12, 880);
  }

  playHarvest() {
    this.tone(523.25, 0.08, "square", 0.05, 0);      // C5
    this.tone(659.25, 0.08, "square", 0.05, 0.07);   // E5
    this.tone(783.99, 0.14, "square", 0.05, 0.14);   // G5
  }

  playCoin() {
    this.tone(987.77, 0.07, "square", 0.045, 0);     // B5
    this.tone(1318.51, 0.16, "square", 0.045, 0.07); // E6
  }

  playFertilize() {
    this.tone(440, 0.06, "triangle", 0.06, 0, 660);
    this.tone(660, 0.09, "triangle", 0.06, 0.06, 990);
  }

  playShovel() {
    this.tone(180, 0.07, "sawtooth", 0.05, 0, 110);
    this.tone(130, 0.06, "triangle", 0.05, 0.05, 90);
  }

  playUnlock() {
    this.tone(523.25, 0.09, "square", 0.05, 0);      // C5
    this.tone(659.25, 0.09, "square", 0.05, 0.08);   // E5
    this.tone(783.99, 0.09, "square", 0.05, 0.16);   // G5
    this.tone(1046.5, 0.22, "square", 0.055, 0.24);  // C6
  }

  playFeed() {
    this.tone(310, 0.05, "triangle", 0.06, 0, 420);
    this.tone(390, 0.06, "triangle", 0.06, 0.05, 520);
  }

  playAnimal(type) {
    if (type === "chicken") {
      this.tone(740, 0.05, "square", 0.04, 0, 920);
      this.tone(680, 0.07, "square", 0.04, 0.06, 520);
    } else if (type === "sheep") {
      this.tone(420, 0.14, "sawtooth", 0.035, 0, 380);
      this.tone(440, 0.12, "triangle", 0.04, 0.08, 360);
    } else if (type === "cow") {
      this.tone(175, 0.22, "sawtooth", 0.045, 0, 140);
      this.tone(140, 0.18, "triangle", 0.05, 0.12, 115);
    } else {
      this.playHarvest();
    }
  }

  playTruckHorn() {
    this.tone(440, 0.09, "square", 0.045, 0);
    this.tone(554.37, 0.09, "square", 0.04, 0);
    this.tone(440, 0.14, "square", 0.045, 0.12);
    this.tone(554.37, 0.14, "square", 0.04, 0.12);
  }

  playEngineStart() {
    this.tone(110, 0.10, "sawtooth", 0.045, 0, 150);
    this.tone(130, 0.14, "sawtooth", 0.04, 0.10, 95);
  }

  playComboHarvest(combo = 1) {
    const semitoneShift = Math.min(10, Math.max(0, combo - 1));
    const mult = Math.pow(2, semitoneShift / 12);
    this.tone(523.25 * mult, 0.07, "square", 0.05, 0);
    this.tone(659.25 * mult, 0.07, "square", 0.05, 0.06);
    this.tone(783.99 * mult, 0.13, "square", 0.05, 0.12);
  }

  playGolden() {
    this.tone(587.33, 0.08, "square", 0.05, 0);      // D5
    this.tone(739.99, 0.08, "square", 0.05, 0.07);   // F#5
    this.tone(880.00, 0.08, "square", 0.05, 0.14);   // A5
    this.tone(1174.66, 0.12, "square", 0.055, 0.21); // D6
    this.tone(1479.98, 0.22, "triangle", 0.06, 0.30);// F#6
  }

  playRainStart() {
    this.tone(330, 0.12, "sine", 0.04, 0, 260);
    this.tone(260, 0.16, "sine", 0.035, 0.10, 210);
  }

  playStartJingle() {
    this.tone(523.25, 0.08, "square", 0.05, 0);      // C5
    this.tone(659.25, 0.08, "square", 0.05, 0.08);   // E5
    this.tone(783.99, 0.08, "square", 0.05, 0.16);   // G5
    this.tone(1046.5, 0.14, "square", 0.055, 0.24);  // C6
    this.tone(783.99, 0.08, "triangle", 0.05, 0.36); // G5
    this.tone(1046.5, 0.24, "triangle", 0.06, 0.44); // C6
  }

  playCast() {
    this.tone(620, 0.08, "sine", 0.05, 0, 260);
    this.tone(220, 0.09, "triangle", 0.04, 0.09, 140);
  }

  playSplash() {
    this.tone(360, 0.05, "sine", 0.05, 0, 520);
    this.tone(480, 0.07, "sine", 0.045, 0.04, 720);
  }

  playBite() {
    this.tone(880, 0.06, "square", 0.06, 0);
    this.tone(1174.66, 0.07, "square", 0.06, 0.06);
    this.tone(880, 0.06, "square", 0.06, 0.12);
    this.tone(1318.51, 0.10, "square", 0.06, 0.18);
  }

  playTreasure() {
    this.tone(523.25, 0.07, "square", 0.05, 0);
    this.tone(659.25, 0.07, "square", 0.05, 0.07);
    this.tone(783.99, 0.07, "square", 0.05, 0.14);
    this.tone(1046.5, 0.10, "square", 0.055, 0.21);
    this.tone(1318.51, 0.22, "triangle", 0.06, 0.31);
  }

  playStamp() {
    // Punchy ink-stamp thud + victorious C-E-G-C chime!
    this.tone(140, 0.08, "sawtooth", 0.07, 0, 75);
    this.tone(523.25, 0.07, "square", 0.05, 0.08);
    this.tone(659.25, 0.07, "square", 0.05, 0.14);
    this.tone(783.99, 0.08, "square", 0.05, 0.20);
    this.tone(1046.5, 0.18, "triangle", 0.06, 0.27);
  }

  playGraduation() {
    const notes = [
      [523.25, 0.09, 0.00], // C5
      [659.25, 0.09, 0.09], // E5
      [783.99, 0.09, 0.18], // G5
      [1046.5, 0.14, 0.27], // C6
      [987.77, 0.09, 0.42], // B5
      [1046.5, 0.10, 0.51], // C6
      [1318.5, 0.28, 0.62], // E6
    ];
    for (const [f, d, dl] of notes) {
      this.tone(f, d, "square", 0.05, dl);
      this.tone(f * 0.5, d, "triangle", 0.04, dl);
    }
  }

  playCraftStart() {
    this.tone(280, 0.05, "triangle", 0.055, 0, 420);
    this.tone(420, 0.06, "square", 0.04, 0.06, 560);
    this.tone(350, 0.08, "triangle", 0.05, 0.13, 520);
  }

  playCraftReady() {
    // Cozy kitchen service bell!
    this.tone(1046.5, 0.08, "triangle", 0.06, 0);
    this.tone(1318.5, 0.20, "sine", 0.065, 0.07);
  }

  playEat() {
    // Cute munch-munch + energetic power-up!
    this.tone(260, 0.045, "triangle", 0.06, 0, 180);
    this.tone(280, 0.045, "triangle", 0.06, 0.07, 190);
    this.tone(523.25, 0.07, "square", 0.045, 0.15);
    this.tone(659.25, 0.07, "square", 0.045, 0.22);
    this.tone(880.00, 0.16, "triangle", 0.055, 0.29);
  }

  playBark() {
    this.tone(320, 0.055, "square", 0.045, 0, 520);
    this.tone(520, 0.055, "square", 0.04, 0.055, 290);
    this.tone(350, 0.06, "square", 0.045, 0.14, 560);
  }

  playMeow() {
    this.tone(620, 0.08, "triangle", 0.055, 0, 880);
    this.tone(880, 0.14, "sine", 0.05, 0.08, 540);
  }

  playOrderComplete() {
    this.tone(587.33, 0.07, "square", 0.05, 0);
    this.tone(783.99, 0.07, "square", 0.05, 0.07);
    this.tone(987.77, 0.08, "square", 0.05, 0.14);
    this.tone(1174.66, 0.18, "triangle", 0.06, 0.22);
  }

  playFestivalWin() {
    const seq = [
      [523.25, 0.08, 0.00],
      [659.25, 0.08, 0.08],
      [783.99, 0.08, 0.16],
      [1046.5, 0.12, 0.24],
      [1318.5, 0.24, 0.36],
    ];
    for (const [f, d, dl] of seq) {
      this.tone(f, d, "square", 0.05, dl);
      this.tone(f * 0.5, d, "triangle", 0.04, dl);
    }
  }

  playSprinkler() {
    this.tone(520, 0.05, "sine", 0.035, 0, 760);
    this.tone(680, 0.07, "sine", 0.03, 0.05, 920);
  }

  playSpray() {
    this.tone(920, 0.06, "sawtooth", 0.04, 0, 1320);
    this.tone(1180, 0.09, "triangle", 0.045, 0.05, 760);
  }

  playPestAlert() {
    this.tone(780, 0.07, "square", 0.05, 0);
    this.tone(620, 0.09, "square", 0.05, 0.08);
    this.tone(780, 0.09, "square", 0.05, 0.17);
  }

  playPestSquish() {
    this.tone(320, 0.06, "triangle", 0.06, 0, 480);
    this.tone(640, 0.10, "sine", 0.06, 0.06, 880);
  }

  playSeedDrop() {
    this.tone(880, 0.07, "sine", 0.055, 0);
    this.tone(1174.66, 0.08, "sine", 0.055, 0.07);
    this.tone(1567.98, 0.14, "triangle", 0.06, 0.14);
  }

  playEventAppear() {
    this.tone(659.25, 0.07, "triangle", 0.055, 0);
    this.tone(880.00, 0.07, "triangle", 0.055, 0.08);
    this.tone(1174.66, 0.14, "sine", 0.06, 0.16);
  }

  playStartupUpgrade() {
    const seq = [
      [523.25, 0.08, 0.00],
      [659.25, 0.08, 0.08],
      [783.99, 0.08, 0.16],
      [1046.5, 0.12, 0.24],
      [1318.5, 0.14, 0.36],
      [1567.98, 0.24, 0.48],
    ];
    for (const [f, d, dl] of seq) {
      this.tone(f, d, "square", 0.05, dl);
      this.tone(f * 0.5, d, "triangle", 0.04, dl);
    }
  }

  playError() {
    this.tone(190, 0.12, "sawtooth", 0.05, 0, 130);
  }
}

window.SoundFX = SoundFX;
