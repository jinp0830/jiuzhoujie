type ThemeName = 'menu' | 'town' | 'clinic' | 'wild' | 'battle' | 'boss' | 'shen';

const THEMES: Record<ThemeName, number[]> = {
  menu: [196, 247, 294, 330, 294, 247],
  town: [220, 262, 294, 330, 294, 262, 247, 220],
  clinic: [262, 311, 349, 330, 294, 262],
  wild: [174, 196, 220, 196, 165, 174],
  battle: [147, 165, 196, 220, 196, 165, 147, 131],
  boss: [131, 147, 156, 175, 156, 147, 131, 123],
  shen: [294, 330, 349, 392, 349, 330],
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private muted = false;
  private current: ThemeName | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) this.stop();
  }

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  play(theme: ThemeName): void {
    if (this.muted) return;
    this.unlock();
    if (this.current === theme && this.timer !== null) return;
    this.stop();
    this.current = theme;
    const notes = THEMES[theme];
    let step = 0;
    const tick = () => {
      if (!this.ctx || this.muted) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = theme === 'battle' || theme === 'boss' ? 'triangle' : 'sine';
      osc.frequency.value = notes[step % notes.length] ?? 220;
      gain.gain.value = 0.03;
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.7);
      osc.stop(this.ctx.currentTime + 0.75);
      step += 1;
    };
    tick();
    this.timer = window.setInterval(tick, theme === 'battle' || theme === 'boss' ? 280 : 520);
  }

  beep(freq = 520): void {
    this.tone(freq, 0.12, 0.04, 'sine');
  }

  step(): void {
    this.noise(0.05, 0.03, 420);
  }

  swing(): void {
    this.tone(180, 0.09, 0.035, 'triangle', 90);
    this.noise(0.07, 0.025, 900);
  }

  hit(): void {
    this.tone(140, 0.1, 0.05, 'square', 70);
    this.noise(0.08, 0.04, 280);
  }

  hurt(): void {
    this.tone(220, 0.14, 0.04, 'sawtooth', 110);
  }

  private tone(freq: number, dur: number, volume: number, type: OscillatorType, endFreq?: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), this.ctx.currentTime + dur);
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + dur + 0.02);
  }

  private noise(dur: number, volume: number, cutoff: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = this.ctx.createBufferSource();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.current = null;
  }
}
