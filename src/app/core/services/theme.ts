import { Injectable, computed, signal } from '@angular/core';
import { prefersReducedMotion } from '../util/util';

export type ThemeName = 'light' | 'dark' | 'beige' | 'brown' | 'nordic' | 'contrast';
export type ThemeChoice = ThemeName | 'system';

export interface ThemeOption {
  value: ThemeName;
  label: string;
  /** Page, main colour and second colour, for the swatch in the menu. */
  swatch: readonly [string, string, string];
}

export const THEMES: readonly ThemeOption[] = [
  { value: 'light', label: 'Light', swatch: ['#f6f7fb', '#7fa2ff', '#ff8d72'] },
  { value: 'dark', label: 'Dark', swatch: ['#0c0f14', '#c6ef4e', '#ff7f6b'] },
  { value: 'beige', label: 'Beige', swatch: ['#f3ebdc', '#a3b878', '#e2947a'] },
  { value: 'brown', label: 'Brown', swatch: ['#1b120d', '#f4a48c', '#ecb653'] },
  { value: 'nordic', label: 'Nordic', swatch: ['#111a27', '#7fe3c4', '#7fc4ef'] },
  { value: 'contrast', label: 'Contrast', swatch: ['#000000', '#ffe600', '#4fd8ff'] },
];

/** The script in index.html reads the same key before the first paint. */
const STORAGE_KEY = 'g4f.theme';
const WIPE_MS = 650;

/** Which colours the site wears. The colours themselves are in themes.scss. */
@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly systemQuery = window.matchMedia('(prefers-color-scheme: light)');
  private readonly systemIsLight = signal(this.systemQuery.matches);
  private readonly colours = new Map<string, string>();
  private wipe?: ViewTransition;

  readonly choice = signal<ThemeChoice>(readChoice());
  readonly active = computed<ThemeName>(() => {
    const choice = this.choice();
    if (choice !== 'system') return choice;
    return this.systemIsLight() ? 'light' : 'dark';
  });
  private readonly isLight = computed(() => this.active() === 'light' || this.active() === 'beige');

  constructor() {
    this.paint();
    this.systemQuery.addEventListener('change', ({ matches }) => {
      this.systemIsLight.set(matches);
      if (this.choice() === 'system') this.paint();
    });
  }

  /** Changes the theme, opening out from the given point on screen. */
  choose(choice: ThemeChoice, x = window.innerWidth, y = 0): void {
    const before = this.active();
    this.choice.set(choice);
    localStorage.setItem(STORAGE_KEY, choice);
    if (this.active() === before) return;
    if (prefersReducedMotion() || !document.startViewTransition) return this.paint();

    const root = document.documentElement;
    root.classList.add('theme-wipe');
    const wipe = document.startViewTransition(() => this.paint());
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    wipe.ready
      .then(() =>
        root.animate(
          { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          {
            duration: WIPE_MS,
            easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
            pseudoElement: '::view-transition-new(root)',
          },
        ),
      )
      // Skipped, for example in a hidden tab. The theme itself has still changed.
      .catch(() => undefined);
    this.wipe = wipe;
    void wipe.finished.finally(() => {
      // A newer change may already be opening out.
      if (this.wipe === wipe) root.classList.remove('theme-wipe');
    });
  }

  /** A theme colour as a canvas can use it, such as `--accent-snake`. */
  colour(name: string): string {
    let colour = this.colours.get(name);
    if (!colour) {
      const probe = document.createElement('i');
      probe.style.color = `var(${name})`;
      document.body.append(probe);
      colour = getComputedStyle(probe).color;
      probe.remove();
      this.colours.set(name, colour);
    }
    return colour;
  }

  /** A faint mark that shows up on this theme's surfaces: white on dark, black on light. */
  tint(strength: number): string {
    return this.isLight()
      ? `rgba(20, 16, 10, ${Math.min(1, strength * 1.5)})`
      : `rgba(255, 255, 255, ${strength})`;
  }

  private paint(): void {
    const theme = this.active();
    document.documentElement.dataset['theme'] = theme;
    this.colours.clear();
    const page = THEMES.find((option) => option.value === theme)!.swatch[0];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page);
  }
}

function readChoice(): ThemeChoice {
  const saved = localStorage.getItem(STORAGE_KEY);
  return THEMES.find((option) => option.value === saved)?.value ?? 'system';
}
