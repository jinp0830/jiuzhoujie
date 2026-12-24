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
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.04;
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.12);
    osc.stop(this.ctx.currentTime + 0.14);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.current = null;
  }
}
