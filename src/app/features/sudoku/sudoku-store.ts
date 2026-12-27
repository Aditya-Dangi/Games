import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { formatTime } from '../../core/util/util';
import { SudokuHint, coach } from './sudoku-coach';
import { carvePuzzle, generateSolvedGrid } from './sudoku-generator';
import {
  CellPosition,
  GROUPS,
  SUDOKU_CLUES,
  SudokuCell,
  SudokuDifficulty,
  arePeers,
  cellKey,
} from './sudoku.model';

@Injectable()
export class SudokuStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private solution: number[][] = [];
  private timerSub?: Subscription;

  readonly difficulty = signal<SudokuDifficulty>('easy');
  readonly board = signal<SudokuCell[][]>([]);
  readonly selected = signal<CellPosition | null>(null);
  readonly elapsedSeconds = signal(0);
  readonly isComplete = signal(false);
  readonly noteMode = signal(false);
  readonly hint = signal<SudokuHint | null>(null);
  readonly hintsUsed = signal(0);
  private readonly history = signal<readonly SudokuCell[][][]>([]);

  readonly canUndo = computed(() => this.history().length > 0 && !this.isComplete());

  readonly filled = computed(
    () =>
      this.board()
        .flat()
        .filter((cell) => cell.value !== null).length,
  );

  /** How often each digit is on the board, by digit. Nine means it is done. */
  readonly placed = computed(() => {
    const counts: number[] = Array(10).fill(0);
    for (const { value } of this.board().flat()) if (value) counts[value]++;
    return counts;
  });

  readonly invalidCells = computed(() => {
    const board = this.board();
    const invalid = new Set<string>();
    if (!board.length) return invalid;

    for (const { cells } of GROUPS) {
      const seen = new Map<number, string>();
      for (const { row, col } of cells) {
        const value = board[row][col].value;
        if (value === null) continue;
        const earlier = seen.get(value);
        if (earlier) invalid.add(earlier).add(cellKey(row, col));
        else seen.set(value, cellKey(row, col));
      }
    }
    return invalid;
  });

  constructor() {
    this.newPuzzle('easy');
  }

  ngOnDestroy(): void {
    this.timerSub?.unsubscribe();
  }

  newPuzzle(difficulty: SudokuDifficulty = this.difficulty()): void {
    this.difficulty.set(difficulty);
    this.solution = generateSolvedGrid();
    const puzzle = carvePuzzle(this.solution, SUDOKU_CLUES[difficulty]);
    this.board.set(
      puzzle.map((row) =>
        row.map((value) => ({ value: value || null, given: value !== 0, notes: [] })),
      ),
    );
    this.begin();
  }

  reset(): void {
    this.board.update((board) =>
      board.map((row) =>
        row.map((cell) => (cell.given ? cell : { value: null, given: false, notes: [] })),
      ),
    );
    this.begin();
  }

  selectCell(row: number, col: number): void {
    if (!this.isComplete()) this.selected.set({ row, col });
  }

  moveSelection(down: number, right: number): void {
    const from = this.selected() ?? { row: 4, col: 4 };
    this.selectCell((from.row + down + 9) % 9, (from.col + right + 9) % 9);
  }

  setValue(value: number | null): void {
    const at = this.selected();
    if (!at || this.isComplete()) return;
    const cell = this.board()[at.row][at.col];
    if (cell.given) {
      this.sound.play('bad');
      return;
    }

    if (value !== null && this.noteMode()) {
      if (cell.value !== null) return;
      const notes = cell.notes.includes(value)
        ? cell.notes.filter((note) => note !== value)
        : [...cell.notes, value];
      this.change(at, { ...cell, notes });
      this.sound.play('tap');
      return;
    }
    if (value === cell.value && !cell.notes.length) return;

    this.change(at, { value, given: false, notes: [] });
    this.hint.set(null);
    this.sound.play(this.invalidCells().has(cellKey(at.row, at.col)) ? 'bad' : 'place');
    this.checkCompletion();
  }

  undo(): void {
    const previous = this.history().at(-1);
    if (!previous || !this.canUndo()) return;
    this.board.set(previous);
    this.history.update((history) => history.slice(0, -1));
    this.hint.set(null);
    this.sound.play('tap');
  }

  askCoach(): void {
    if (this.isComplete()) return;
    const hint = coach(this.board(), this.solution);
    this.hint.set(hint);
    if (!hint) return;
    this.hintsUsed.update((count) => count + 1);
    this.selected.set({ row: hint.row, col: hint.col });
    this.sound.play('flip');
  }

  acceptHint(): void {
    const hint = this.hint();
    if (!hint) return;
    this.noteMode.set(false);
    this.selected.set({ row: hint.row, col: hint.col });
    this.setValue(hint.value);
  }

  private begin(): void {
    this.selected.set(null);
    this.isComplete.set(false);
    this.hint.set(null);
    this.hintsUsed.set(0);
    this.history.set([]);
    this.elapsedSeconds.set(0);
    this.timerSub?.unsubscribe();
    this.timerSub = interval(1000).subscribe(() => this.elapsedSeconds.update((s) => s + 1));
  }

  private change(at: CellPosition, changed: SudokuCell): void {
    const board = this.board();
    this.history.update((history) => [...history, board]);
    this.board.set(
      board.map((cells, row) =>
        cells.map((cell, col) => {
          if (row === at.row && col === at.col) return changed;
          // Placing a digit rules it out nearby, so its pencil marks go too.
          if (
            changed.value !== null &&
            cell.notes.includes(changed.value) &&
            arePeers(at, { row, col })
          ) {
            return { ...cell, notes: cell.notes.filter((note) => note !== changed.value) };
          }
          return cell;
        }),
      ),
    );
  }

  private checkCompletion(): void {
    if (this.filled() < 81 || this.invalidCells().size > 0) return;
    this.isComplete.set(true);
    this.selected.set(null);
    this.timerSub?.unsubscribe();
    this.sound.play('win');
    this.celebration.fire();
    this.scorekeeper.solo(
      'sudoku',
      `Solved in ${formatTime(this.elapsedSeconds())}, ${this.difficulty()}`,
    );
  }
}
