import { Component, computed, input, output } from '@angular/core';
import { SudokuCell as SudokuCellModel } from '../sudoku.model';

@Component({
  selector: 'app-sudoku-cell',
  imports: [],
  templateUrl: './sudoku-cell.html',
  styleUrl: './sudoku-cell.scss',
})
export class SudokuCellComponent {
  readonly cell = input.required<SudokuCellModel>();
  readonly row = input.required<number>();
  readonly col = input.required<number>();
  readonly selected = input(false);
  readonly peer = input(false);
  /** Holds the same digit as the selected cell. */
  readonly same = input(false);
  readonly invalid = input(false);
  /** Part of the coach's reasoning. */
  readonly clue = input(false);
  readonly cellClick = output<void>();

  protected readonly digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  protected readonly label = computed(() => {
    const { value, given } = this.cell();
    const place = `Row ${this.row() + 1}, column ${this.col() + 1}`;
    return `${place}, ${value ?? 'empty'}${given ? ', fixed' : ''}${this.invalid() ? ', clashes' : ''}`;
  });
}
