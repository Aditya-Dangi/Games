import { inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Fisher-Yates, so every order is equally likely. Returns a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function pickRandom<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function formatTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** True when a key press is meant for a dialog, a field or the browser, not the game. */
export function isKeyTaken(event: KeyboardEvent): boolean {
  return (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.target instanceof HTMLInputElement ||
    document.querySelector('dialog[open]') !== null
  );
}

/** Links can open a game straight against the AI with `?vs=ai`. Needs an injection context. */
export function openedAgainstAi(): boolean {
  return inject(ActivatedRoute).snapshot.queryParamMap.get('vs') === 'ai';
}
