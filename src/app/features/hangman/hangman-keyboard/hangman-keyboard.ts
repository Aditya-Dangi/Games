import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-hangman-keyboard',
  imports: [],
  templateUrl: './hangman-keyboard.html',
  styleUrl: './hangman-keyboard.scss',
})
export class HangmanKeyboard {
  readonly guessedLetters = input.required<ReadonlySet<string>>();
  /** The guessed letters that are in the word. */
  readonly hits = input.required<ReadonlySet<string>>();
  readonly suggested = input<string | null>(null);
  readonly disabled = input(false);
  readonly letterSelected = output<string>();

  protected readonly rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((row) => [...row]);
}
