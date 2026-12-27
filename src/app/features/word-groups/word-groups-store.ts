import { Injectable, computed, inject, signal } from '@angular/core';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { shuffle } from '../../core/util/util';
import { PUZZLES, WordGroup } from './word-groups.data';

export interface FoundGroup extends WordGroup {
  /** 0 is the easiest group. */
  level: number;
}

type Status = 'playing' | 'won' | 'lost';

const GROUP_SIZE = 4;
export const LIVES = 4;

@Injectable()
export class WordGroupsStore {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  /** Every puzzle comes up once before any repeats. */
  private queue: number[] = [];
  private puzzle: readonly WordGroup[] = PUZZLES[0];
  private guesses = new Set<string>();

  readonly words = signal<readonly string[]>([]);
  readonly found = signal<readonly FoundGroup[]>([]);
  readonly picked = signal<readonly string[]>([]);
  readonly lives = signal(LIVES);
  readonly status = signal<Status>('playing');
  readonly message = signal('');
  /** Goes up with every wrong guess, so the shake plays again. */
  readonly misses = signal(0);
  readonly canSubmit = computed(
    () => this.picked().length === GROUP_SIZE && this.status() === 'playing',
  );

  constructor() {
    this.next();
  }

  next(): void {
    if (!this.queue.length) this.queue = shuffle(PUZZLES.map((_, index) => index));
    this.puzzle = PUZZLES[this.queue.pop()!];
    this.guesses.clear();
    this.words.set(shuffle(this.puzzle.flatMap((group) => group.words)));
    this.found.set([]);
    this.picked.set([]);
    this.lives.set(LIVES);
    this.status.set('playing');
    this.message.set('');
    this.misses.set(0);
  }

  toggle(word: string): void {
    if (this.status() !== 'playing') return;
    this.message.set('');
    if (this.picked().includes(word)) {
      this.picked.update((picked) => picked.filter((other) => other !== word));
    } else if (this.picked().length < GROUP_SIZE) {
      this.picked.update((picked) => [...picked, word]);
    } else return;
    this.sound.play('tap');
  }

  clearPicked(): void {
    this.picked.set([]);
  }

  mix(): void {
    this.words.update((words) => shuffle(words));
    this.sound.play('flip');
  }

  submit(): void {
    if (!this.canSubmit()) return;
    const picked = this.picked();
    const guess = [...picked].sort().join('|');
    if (this.guesses.has(guess)) {
      this.message.set('You already tried those four.');
      return;
    }
    this.guesses.add(guess);

    const matches = this.puzzle.map(
      (group) => group.words.filter((word) => picked.includes(word)).length,
    );
    const level = matches.indexOf(GROUP_SIZE);
    if (level >= 0) return this.solve(level);

    this.lives.update((lives) => lives - 1);
    this.misses.update((misses) => misses + 1);
    this.message.set(
      matches.includes(GROUP_SIZE - 1) ? 'So close. One word is wrong.' : 'Not a group.',
    );
    this.sound.play('bad');
    if (!this.lives()) this.lose();
  }

  private solve(level: number): void {
    this.reveal(level);
    this.picked.set([]);
    this.message.set('');
    if (this.found().length < this.puzzle.length) {
      this.sound.play('good');
      return;
    }
    this.status.set('won');
    const misses = this.misses();
    const note = misses
      ? `Solved with ${misses} wrong ${misses === 1 ? 'guess' : 'guesses'}`
      : 'Solved without a mistake';
    this.scorekeeper.solo('word-groups', note);
    this.sound.play('win');
    this.celebration.fire();
  }

  private lose(): void {
    this.status.set('lost');
    this.picked.set([]);
    this.message.set('Out of guesses. Here is how they went together.');
    this.puzzle.forEach((_, level) => {
      if (!this.found().some((group) => group.level === level)) this.reveal(level);
    });
    this.scorekeeper.solo('word-groups', 'Ran out of guesses');
    this.sound.play('lose');
  }

  private reveal(level: number): void {
    const group = this.puzzle[level];
    this.found.update((found) => [...found, { ...group, level }]);
    this.words.update((words) => words.filter((word) => !group.words.includes(word)));
  }
}
