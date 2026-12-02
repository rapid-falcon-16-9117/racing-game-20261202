// Ember Ridge Grand Prix — sound: everything synthesised with WebAudio, no audio files.
// An engine hum whose pitch follows speed, a skid hiss when the car drifts, and short blips for
// the countdown, lap chimes and the chequered flag. Silent until the player first interacts,
// so the game never needs a gesture to load.

export class SoundEngine {
  constructor() {
    this.context = null;
    this.engineOscillator = null;
    this.engineGain = null;
    this.skidSource = null;
    this.skidGain = null;
    this.muted = false;
  }

  /** Create the audio graph on first user gesture; safe to call repeatedly. */
  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    this.context = new AudioContextClass();
    this.engineOscillator = this.context.createOscillator();
    this.engineOscillator.type = 'sawtooth';
    this.engineOscillator.frequency.value = 55;
    const engineFilter = this.context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 620;
    this.engineGain = this.context.createGain();
    this.engineGain.gain.value = 0;
    this.engineOscillator.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.context.destination);
    this.engineOscillator.start();

    // Skid: looped white noise through a band-pass, silent until the car drifts.
    const noiseLength = this.context.sampleRate;
    const noiseBuffer = this.context.createBuffer(1, noiseLength, this.context.sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i += 1) noiseData[i] = Math.random() * 2 - 1;
    this.skidSource = this.context.createBufferSource();
    this.skidSource.buffer = noiseBuffer;
    this.skidSource.loop = true;
    const skidFilter = this.context.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1100;
    this.skidGain = this.context.createGain();
    this.skidGain.gain.value = 0;
    this.skidSource.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(this.context.destination);
    this.skidSource.start();
  }

  /** Called every frame: engine pitch follows speed, skid follows drifting. */
  update(speedKmh, drifting, racing) {
    if (!this.context || this.muted) return;
    const t = this.context.currentTime;
    const targetGain = racing ? 0.05 + Math.min(0.06, speedKmh / 4000) : 0;
    this.engineGain.gain.setTargetAtTime(targetGain, t, 0.08);
    this.engineOscillator.frequency.setTargetAtTime(52 + speedKmh * 0.9, t, 0.06);
    this.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.05);
  }

  /** A short blip at a given pitch and length. */
  blip(frequency, durationSeconds, volume) {
    if (!this.context || this.muted) return;
    const osc = this.context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.context.currentTime + durationSeconds);
    osc.connect(gain);
    gain.connect(this.context.destination);
    osc.start();
    osc.stop(this.context.currentTime + durationSeconds);
  }

  countdownBeep(final) {
    this.blip(final ? 880 : 440, final ? 0.35 : 0.15, 0.12);
  }

  lapChime() {
    this.blip(660, 0.12, 0.1);
    window.setTimeout(() => this.blip(990, 0.2, 0.1), 120);
  }

  finishFanfare() {
    [523, 659, 784, 1047].forEach((freq, i) => {
      window.setTimeout(() => this.blip(freq, 0.25, 0.12), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.context) {
      const t = this.context.currentTime;
      this.engineGain.gain.setTargetAtTime(0, t, 0.05);
      this.skidGain.gain.setTargetAtTime(0, t, 0.05);
    }
    return this.muted;
  }
}
