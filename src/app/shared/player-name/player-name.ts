import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { MOST_LETTERS, Players } from '../../core/services/players';

/** Someone's name, which turns into a text field when clicked. */
@Component({
  selector: 'app-player-name',
  templateUrl: './player-name.html',
  styleUrl: './player-name.scss',
})
export class PlayerName {
  private readonly players = inject(Players);
  private readonly injector = inject(Injector);
  private readonly field = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly button = viewChild<ElementRef<HTMLButtonElement>>('button');

  /** 0 to 3. */
  readonly seat = input.required<number>();

  protected readonly name = computed(() => this.players.all()[this.seat()]);
  protected readonly editing = signal(false);
  protected readonly problem = signal('');
  protected readonly mostLetters = MOST_LETTERS;

  protected edit(): void {
    this.problem.set('');
    this.editing.set(true);
    this.afterRender(() => this.field()?.nativeElement.select());
  }

  protected submit(name: string): void {
    const problem = this.players.rename(this.seat(), name);
    if (problem) this.problem.set(problem);
    else this.close();
  }

  protected close(): void {
    this.editing.set(false);
    this.afterRender(() => this.button()?.nativeElement.focus());
  }

  /** Clicking away keeps a name that works and drops one that doesn't. */
  protected leave(name: string): void {
    if (!this.editing()) return;
    this.players.rename(this.seat(), name);
    this.editing.set(false);
  }

  private afterRender(action: () => void): void {
    afterNextRender(action, { injector: this.injector });
  }
}
