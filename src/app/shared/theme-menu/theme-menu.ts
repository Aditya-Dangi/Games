import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  afterRenderEffect,
  inject,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { THEMES, Theme, ThemeChoice } from '../../core/services/theme';

/** The palette button in the header, and the list of themes it opens. */
@Component({
  selector: 'app-theme-menu',
  imports: [NgTemplateOutlet],
  templateUrl: './theme-menu.html',
  styleUrl: './theme-menu.scss',
  host: {
    '(document:pointerdown)': 'onPointerDown($event)',
    '(focusout)': 'onFocusOut($event)',
    '(keydown)': 'onKeydown($event)',
  },
})
export class ThemeMenu {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly items = viewChildren<ElementRef<HTMLButtonElement>>('item');

  protected readonly theme = inject(Theme);
  protected readonly themes = THEMES;
  protected readonly open = signal(false);

  constructor() {
    // Opening the menu moves the focus to the theme in use.
    afterRenderEffect(() => {
      if (!this.open()) return;
      const items = this.items().map((item) => item.nativeElement);
      (items.find((item) => item.getAttribute('aria-checked') === 'true') ?? items[0])?.focus();
    });
  }

  protected choose(choice: ThemeChoice): void {
    const box = this.trigger().nativeElement.getBoundingClientRect();
    this.close();
    this.theme.choose(choice, box.left + box.width / 2, box.top + box.height / 2);
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.target instanceof Node && !this.host.contains(event.target)) this.open.set(false);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (event.relatedTarget instanceof Node && !this.host.contains(event.relatedTarget))
      this.open.set(false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.open()) return;
    // The games listen for arrow keys too, and must not hear these.
    event.stopPropagation();
    if (event.key === 'Escape') return this.close();

    const items = this.items().map((item) => item.nativeElement);
    const at = items.findIndex((item) => item === document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[(next + items.length) % items.length].focus();
  }

  private close(): void {
    this.open.set(false);
    this.trigger().nativeElement.focus();
  }
}
