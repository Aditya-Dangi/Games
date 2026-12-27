import { Injectable, signal } from '@angular/core';

interface Note {
  from: number;
  to?: number;
  /** Seconds after the sound starts. */
  at?: number;
  length: number;
  wave?: OscillatorType;
  volume?: number;
}

const SOUNDS = {
  tap: [{ from: 420, to: 520, length: 0.06, volume: 0.5 }],
  place: [{ from: 240, to: 130, length: 0.12, wave: 'triangle' }],
  reply: [{ from: 180, to: 110, length: 0.14, wave: 'triangle' }],
  hop: [{ from: 330, to: 470, length: 0.07, volume: 0.6 }],
  climb: [
    { from: 392, length: 0.09 },
    { from: 494, at: 0.1, length: 0.09 },
    { from: 587, at: 0.2, length: 0.09 },
    { from: 784, at: 0.3, length: 0.16 },
  ],
  slide: [{ from: 620, to: 120, length: 0.7, wave: 'sawtooth', volume: 0.25 }],
  roll: [
    { from: 200, to: 150, length: 0.04, wave: 'square', volume: 0.25 },
    { from: 240, to: 160, at: 0.12, length: 0.04, wave: 'square', volume: 0.25 },
    { from: 180, to: 140, at: 0.27, length: 0.04, wave: 'square', volume: 0.25 },
    { from: 220, to: 120, at: 0.46, length: 0.05, wave: 'square', volume: 0.25 },
  ],
  flip: [{ from: 520, to: 700, length: 0.05, wave: 'triangle', volume: 0.6 }],
  good: [
    { from: 587, length: 0.09 },
    { from: 880, at: 0.09, length: 0.16 },
  ],
  bad: [{ from: 190, to: 130, length: 0.18, wave: 'triangle' }],
  pop: [{ from: 480, to: 980, length: 0.07 }],
  win: [
    { from: 523, length: 0.12 },
    { from: 659, at: 0.11, length: 0.12 },
    { from: 784, at: 0.22, length: 0.12 },
    { from: 1047, at: 0.33, length: 0.34 },
  ],
  lose: [
    { from: 392, length: 0.16, wave: 'triangle' },
    { from: 330, at: 0.16, length: 0.16, wave: 'triangle' },
    { from: 247, at: 0.32, length: 0.36, wave: 'triangle' },
  ],
} satisfies Record<string, Note[]>;

export type SoundName = keyof typeof SOUNDS;

const STORAGE_KEY = 'g4f.sound';
const LOUDNESS = 0.14;

/** Every sound is synthesised, so there are no audio files to download. */
@Injectable({ providedIn: 'root' })
export class Sound {
  private context?: AudioContext;
  readonly enabled = signal(localStorage.getItem(STORAGE_KEY) !== 'off');

  toggle(): void {
    this.enabled.update((on) => !on);
    localStorage.setItem(STORAGE_KEY, this.enabled() ? 'on' : 'off');
    this.play('tap');
  }

  play(name: SoundName): void {
    // Browsers only allow audio once the page has been clicked or typed in.
    if (!this.enabled() || !navigator.userActivation?.hasBeenActive) return;

    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') void this.context.resume();
    const notes: readonly Note[] = SOUNDS[name];
    for (const note of notes) this.playNote(this.context, note);
  }

  private playNote(context: AudioContext, note: Note): void {
    const start = context.currentTime + (note.at ?? 0);
    const end = start + note.length;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = note.wave ?? 'sine';
    oscillator.frequency.setValueAtTime(note.from, start);
    if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, end);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(LOUDNESS * (note.volume ?? 1), start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);

    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }
}
