/* =========================================================
   KINETIX OVERDRIVE // PROCEDURAL WEB AUDIO SYNTHESIZER
   Generates dynamic SFX & adaptive synthwave beat without external files
   ========================================================= */

class CyberAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;

    this.isMuted = false;
    this.isInitialized = false;

    // Adaptive Sequencer State
    this.isPlayingMusic = false;
    this.bpm = 124;
    this.stepIndex = 0;
    this.beatTimer = null;

    // Cyberpunk Bassline & Arp Pattern (MIDI Note Numbers)
    this.bassPattern = [
      36, 36, 48, 36,
      39, 39, 51, 39,
      41, 41, 53, 41,
      43, 43, 46, 43
    ];

    this.arpPattern = [
      60, 63, 67, 72,
      63, 67, 70, 75,
      65, 68, 72, 77,
      67, 70, 74, 79
    ];
  }

  /**
   * Must be triggered by a user gesture (tap/click) on iPadOS
   */
  init() {
    if (this.isInitialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContextClass();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0.0 : 0.85;
    this.masterGain.connect(this.ctx.destination);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.masterGain);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.28;
    this.musicGain.connect(this.masterGain);

    this.isInitialized = true;
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isMuted ? 0.0 : 0.85,
        this.ctx.currentTime,
        0.02
      );
    }
    return this.isMuted;
  }

  midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  /* =========================================================
     SOUND EFFECTS (SFX)
     ========================================================= */

  /**
   * Punch / Target Smash Sound — pitch scales up with combo & punch speed
   */
  playHit(combo = 1, punchSpeed = 1.0) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass thump (impact body)
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    const baseFreq = Math.min(180 + combo * 4, 340);
    subOsc.frequency.setValueAtTime(baseFreq, now);
    subOsc.frequency.exponentialRampToValueAtTime(42, now + 0.16);

    subGain.gain.setValueAtTime(0.75, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.19);

    // 2. Cyber harmonic ping (scales with combo)
    const pingOsc = this.ctx.createOscillator();
    const pingGain = this.ctx.createGain();
    pingOsc.type = 'triangle';
    const noteOffset = Math.min(combo, 24);
    const pingFreq = this.midiToFreq(60 + noteOffset);

    pingOsc.frequency.setValueAtTime(pingFreq, now);
    pingOsc.frequency.exponentialRampToValueAtTime(pingFreq * 1.5, now + 0.12);

    const powerGain = Math.min(0.45 + punchSpeed * 0.15, 0.7);
    pingGain.gain.setValueAtTime(powerGain, now);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    pingOsc.connect(pingGain);
    pingGain.connect(this.sfxGain);
    pingOsc.start(now);
    pingOsc.stop(now + 0.16);

    // 3. Crisp white-noise transient burst
    this.playNoiseBurst(0.07, 1800, 0.25);
  }

  /**
   * Critical / Heavy Power Punch Sound
   */
  playCriticalHit(combo = 1) {
    if (!this.isInitialized || this.isMuted) return;
    this.playHit(combo + 4, 1.5);

    const now = this.ctx.currentTime;
    const chime = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    chime.type = 'sawtooth';
    chime.frequency.setValueAtTime(880, now);
    chime.frequency.exponentialRampToValueAtTime(1760, now + 0.22);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    chime.connect(gain);
    gain.connect(this.sfxGain);
    chime.start(now);
    chime.stop(now + 0.25);
  }

  /**
   * Whoosh sound when dodging an incoming laser beam or barrier
   */
  playDodge() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.26);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  /**
   * Incoming Obstacle Warning Alarm
   */
  playWarning() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    [0, 0.11].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(920, now + offset);
      osc.frequency.setValueAtTime(680, now + offset + 0.05);

      gain.gain.setValueAtTime(0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  /**
   * Player Damage / Shield Hit Sound
   */
  playDamage() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(48, now + 0.35);

    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);

    this.playNoiseBurst(0.25, 650, 0.45);
  }

  /**
   * Wave Up / Level Up Fanfare
   */
  playWaveUp() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    const notes = [60, 64, 67, 72, 76];

    notes.forEach((midi, idx) => {
      const start = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(this.midiToFreq(midi), start);

      gain.gain.setValueAtTime(0.28, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  /**
   * Game Over Descending Synth
   */
  playGameOver() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    const notes = [60, 58, 55, 51, 48];

    notes.forEach((midi, idx) => {
      const start = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.midiToFreq(midi), start);

      gain.gain.setValueAtTime(0.26, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /**
   * UI Button Click
   */
  playClick() {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1100, now + 0.05);

    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /**
   * Filtered Noise Helper for Percussion & Hits
   */
  playNoiseBurst(duration, filterFreq, volume) {
    if (!this.isInitialized || this.isMuted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(now);
    noise.stop(now + duration);
  }

  /* =========================================================
     ADAPTIVE CYBERPUNK SEQUENCER (BACKGROUND BEAT)
     ========================================================= */

  startMusic(bpm = 124) {
    if (!this.isInitialized) this.init();
    this.stopMusic();
    this.bpm = bpm;
    this.stepIndex = 0;
    this.isPlayingMusic = true;

    const stepIntervalMs = (60 / this.bpm / 4) * 1000;
    this.beatTimer = setInterval(() => {
      if (!this.isPlayingMusic || this.isMuted) return;
      this.triggerSequencerStep(this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % 16;
    }, stepIntervalMs);
  }

  setTempo(newBpm) {
    if (this.bpm === newBpm) return;
    if (this.isPlayingMusic) {
      this.startMusic(newBpm);
    } else {
      this.bpm = newBpm;
    }
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.beatTimer) {
      clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
  }

  triggerSequencerStep(step) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Four-on-the-floor Kick on steps 0, 4, 8, 12
    if (step % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const kGain = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(135, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.14);

      kGain.gain.setValueAtTime(0.55, now);
      kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      kick.connect(kGain);
      kGain.connect(this.musicGain);
      kick.start(now);
      kick.stop(now + 0.17);
    }

    // 2. Off-beat Hi-Hat on steps 2, 6, 10, 14
    if (step % 4 === 2) {
      this.playNoiseBurst(0.045, 7500, 0.08);
    }

    // 3. Driving Synthwave Bassline
    const bassMidi = this.bassPattern[step];
    if (bassMidi) {
      const bass = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();

      bass.type = 'sawtooth';
      bass.frequency.setValueAtTime(this.midiToFreq(bassMidi), now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.14);

      bGain.gain.setValueAtTime(0.28, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      bass.connect(filter);
      filter.connect(bGain);
      bGain.connect(this.musicGain);

      bass.start(now);
      bass.stop(now + 0.16);
    }

    // 4. Subtle Cyber Arpeggio on even steps
    if (step % 2 === 0) {
      const arpMidi = this.arpPattern[step];
      const arp = this.ctx.createOscillator();
      const aGain = this.ctx.createGain();

      arp.type = 'triangle';
      arp.frequency.setValueAtTime(this.midiToFreq(arpMidi), now);

      aGain.gain.setValueAtTime(0.11, now);
      aGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      arp.connect(aGain);
      aGain.connect(this.musicGain);

      arp.start(now);
      arp.stop(now + 0.13);
    }
  }
}

// Global singleton instance
window.cyberAudio = new CyberAudioEngine();
