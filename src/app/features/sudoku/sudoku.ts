import { Component, computed, inject } from '@angular/core';
import { formatTime, isKeyTaken } from '../../core/util/util';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { SudokuCellComponent } from './sudoku-cell/sudoku-cell';
import { SudokuStore } from './sudoku-store';
import { SudokuDifficulty, arePeers, cellKey } from './sudoku.model';

const ARROWS: Partial<Record<string, readonly [number, number]>> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

@Component({
  selector: 'app-sudoku',
  imports: [GamePageHeader, GameResult, Segmented, SudokuCellComponent],
  providers: [SudokuStore],
  templateUrl: './sudoku.html',
  styleUrl: './sudoku.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class Sudoku {
  protected readonly store = inject(SudokuStore);
  protected readonly digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly formatTime = formatTime;
  protected readonly difficulties: readonly SegmentOption<SudokuDifficulty>[] = [
    { value: 'easy', label: 'Easy' },
    { value: 'medium', label: 'Medium' },
    { value: 'hard', label: 'Hard' },
  ];

  protected readonly selectedValue = computed(() => {
    const at = this.store.selected();
    return at ? this.store.board()[at.row][at.col].value : null;
  });

  protected readonly resultDetail = computed(() => {
    const hints = this.store.hintsUsed();
    const help =
      hints === 0 ? 'without help' : hints === 1 ? 'with one hint' : `with ${hints} hints`;
    return `${formatTime(this.store.elapsedSeconds())}, ${help}.`;
  });

  protected isPeer(row: number, col: number): boolean {
    const at = this.store.selected();
    return !!at && arePeers(at, { row, col });
  }

  protected isSelected(row: number, col: number): boolean {
    const at = this.store.selected();
    return !!at && at.row === row && at.col === col;
  }

  protected isInvalid(row: number, col: number): boolean {
    return this.store.invalidCells().has(cellKey(row, col));
  }

  protected isClue(row: number, col: number): boolean {
    return this.store.hint()?.related.has(cellKey(row, col)) ?? false;
  }

  protected onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'z') {
      event.preventDefault();
      this.store.undo();
      return;
    }
    if (isKeyTaken(event)) return;

    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      this.store.moveSelection(...arrow);
    } else if (/^[1-9]$/.test(event.key)) {
      this.store.setValue(Number(event.key));
    } else if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
      this.store.setValue(null);
    } else if (event.key.toLowerCase() === 'n') {
      this.store.noteMode.update((on) => !on);
    } else if (event.key.toLowerCase() === 'h') {
      this.store.askCoach();
    }
  }
}
