// js/audioManager.js — Procedural Web Audio Synthesizer for Music & Survival SFX
window.FloodEscape = window.FloodEscape || {};

(function (FE) {
  class AudioManager {
    constructor(storage) {
      this.storage = storage;
      this.ctx = null;
      this.masterGain = null;
      this.musicGain = null;
      this.musicFilter = null;
      this.sfxGain = null;
      this.noiseBuffer = null;

      this.currentTrack = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicPaused = false;
      this.warningCooldown = 0;
      this.zapCooldown = 0;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 950;
      this.musicFilter.Q.value = 0.9;
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.musicFilter);
      this.musicFilter.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this._createNoiseBuffer();
      this.applySettings();
    }

    _createNoiseBuffer() {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.0;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    applySettings() {
      if (!this.ctx) return;
      const s = this.storage.getSettings();
      const now = this.ctx.currentTime;
      this.masterGain.gain.setTargetAtTime(s.muted ? 0 : 1, now, 0.02);
      const musicTarget = this.musicPaused ? 0 : s.musicVolume * 0.45;
      this.musicGain.gain.setTargetAtTime(musicTarget, now, 0.03);
      this.sfxGain.gain.setTargetAtTime(s.sfxVolume * 0.75, now, 0.03);
    }

    setMusicPaused(paused) {
      this.musicPaused = Boolean(paused);
      this.applySettings();
    }

    _tone(freq, dur, type = 'sine', vol = 0.25, dest = 'sfx', endFreq = null, delay = 0) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.015, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      osc.connect(gain);
      gain.connect(dest === 'music' ? this.musicGain : this.sfxGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    _noise(dur, filterFreq, vol = 0.2, q = 1.0) {
      if (!this.ctx || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    }

    playUiClick() {
      this.init();
      this._tone(640, 0.06, 'triangle', 0.16, 'sfx', 880);
    }

    playFootstep() {
      if (!this.ctx) return;
      this._noise(0.055, 520 + Math.random() * 160, 0.08, 1.4);
    }

    playJump() {
      this.init();
      this._tone(210, 0.15, 'triangle', 0.22, 'sfx', 470);
    }

    playLand() {
      if (!this.ctx) return;
      this._tone(120, 0.09, 'sine', 0.2, 'sfx', 55);
      this._noise(0.08, 340, 0.12, 1.0);
    }

    playSplash() {
      if (!this.ctx) return;
      this._noise(0.28, 820, 0.28, 0.8);
      this._tone(240, 0.18, 'sine', 0.15, 'sfx', 110);
    }

    playWarningBeep(critical = false) {
      if (!this.ctx || this.warningCooldown > 0) return;
      this.warningCooldown = critical ? 0.55 : 1.15;
      const f = critical ? 920 : 680;
      this._tone(f, 0.11, 'square', critical ? 0.16 : 0.1, 'sfx');
    }

    playObjective() {
      this.init();
      this._tone(523.25, 0.12, 'triangle', 0.26, 'sfx', null, 0);
      this._tone(659.25, 0.12, 'triangle', 0.26, 'sfx', null, 0.09);
      this._tone(783.99, 0.22, 'triangle', 0.28, 'sfx', null, 0.18);
    }

    playCheckpoint() {
      this._tone(440, 0.1, 'sine', 0.2, 'sfx', null, 0);
      this._tone(660, 0.16, 'sine', 0.22, 'sfx', null, 0.08);
    }

    playHazardHit() {
      this._tone(160, 0.26, 'sawtooth', 0.3, 'sfx', 45);
      this._noise(0.22, 1100, 0.25, 1.2);
    }

    playDrown() {
      this._noise(0.45, 420, 0.3, 1.5);
      this._tone(300, 0.18, 'sine', 0.2, 'sfx', 140, 0);
      this._tone(220, 0.22, 'sine', 0.18, 'sfx', 95, 0.18);
    }

    playLevelComplete() {
      this.init();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this._tone(n, 0.22, 'triangle', 0.26, 'sfx', null, idx * 0.1);
      });
    }

    playBarrierZap(proximity = 1) {
      if (!this.ctx || this.zapCooldown > 0) return;
      const gain = Math.max(0.15, Math.min(1, proximity));
      this.zapCooldown = 0.25;
      this._noise(0.11, 2100, 0.12 * gain, 2.0);
      this._tone(310, 0.09, 'sawtooth', 0.08 * gain, 'sfx', 140);
    }

    playShutterUnlock() {
      if (!this.ctx) return;
      this._noise(0.24, 900, 0.16, 1.3);
      this._tone(160, 0.16, 'triangle', 0.2, 'sfx', 240, 0.04);
    }

    update(dt) {
      if (this.warningCooldown > 0) {
        this.warningCooldown = Math.max(0, this.warningCooldown - dt);
      }
      if (this.zapCooldown > 0) {
        this.zapCooldown = Math.max(0, this.zapCooldown - dt);
      }
    }

    startMusic(track) {
      this.init();
      if (this.currentTrack === track && this.musicTimer !== null) return;
      this.stopMusic();
      if (!this.ctx) return;

      this.currentTrack = track;
      this.musicStep = 0;

      const intervalMs = track === 'level2' ? 210 : track === 'level1' ? 275 : 420;
      const bassL1 = [110, 0, 110, 130.8, 146.8, 0, 130.8, 98];
      const bassL2 = [110, 110, 146.8, 130.8, 164.8, 110, 196, 146.8];
      const menuNotes = [110, 0, 164.8, 0, 130.8, 0, 146.8, 0];

      this.musicTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this.musicPaused) return;
        const step = this.musicStep % 8;
        this.musicStep++;

        if (track === 'menu') {
          const note = menuNotes[step];
          if (note) this._tone(note, 0.45, 'sine', 0.22, 'music');
        } else if (track === 'level1') {
          const note = bassL1[step];
          if (note) this._tone(note, 0.22, 'triangle', 0.26, 'music');
          if (step === 0 || step === 4) {
            this._tone(note * 2, 0.14, 'sine', 0.1, 'music');
          }
        } else if (track === 'level2') {
          const note = bassL2[step];
          this._tone(note, 0.17, 'sawtooth', 0.15, 'music');
          if (step % 2 === 0) {
            this._tone(note * 2, 0.1, 'square', 0.08, 'music');
          }
        }
      }, intervalMs);
    }

    stopMusic() {
      if (this.musicTimer !== null) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this.currentTrack = null;
    }
  }

  FE.AudioManager = AudioManager;
})(window.FloodEscape);
