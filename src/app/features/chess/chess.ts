import { Component, computed, inject, signal } from '@angular/core';
import { PLAY_MODES, seatUp } from '../../core/models/player.model';
import { Players } from '../../core/services/players';
import { GamePageHeader } from '../../shared/game-page-header/game-page-header';
import { GameResult } from '../../shared/game-result/game-result';
import { PlayerBar } from '../../shared/player-bar/player-bar';
import { SegmentOption, Segmented } from '../../shared/segmented/segmented';
import { ChessPiece } from './chess-piece/chess-piece';
import { BISHOP, ChessMove, Ending, KNIGHT, QUEEN, ROOK, squareName } from './chess-rules';
import { ChessLevel, ChessStore } from './chess-store';

const DRAWS: Record<Exclude<Ending, 'checkmate'>, string> = {
  stalemate: 'Stalemate: no legal move, but no check either.',
  repetition: 'The same position came up three times.',
  'fifty-move': 'Fifty moves without a capture or a pawn move.',
  'too-few-pieces': 'Neither side has enough left to checkmate.',
};
const PIECE_NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
/** A lead this many pawns wide fills the whole bar. */
const FULL_LEAD = 10;

@Component({
  selector: 'app-chess',
  imports: [ChessPiece, GamePageHeader, GameResult, PlayerBar, Segmented],
  providers: [ChessStore],
  templateUrl: './chess.html',
  styleUrl: './chess.scss',
})
export class Chess {
  protected readonly store = inject(ChessStore);
  private readonly players = inject(Players);
  protected readonly modes = PLAY_MODES;
  protected readonly levels: readonly SegmentOption<ChessLevel>[] = [
    { value: 'easy', label: 'Easy' },
    { value: 'medium', label: 'Medium' },
    { value: 'hard', label: 'Hard' },
  ];
  protected readonly promotions = [QUEEN, ROOK, BISHOP, KNIGHT];
  protected readonly pieceNames = PIECE_NAMES;
  protected readonly squares = Array.from({ length: 64 }, (_, index) => ({
    index,
    dark: ((index >> 3) + (index & 7)) % 2 === 1,
    rank: (index & 7) === 0 ? 8 - (index >> 3) : null,
    file: index > 55 ? 'abcdefgh'[index & 7] : null,
  }));

  protected readonly selected = signal<number | null>(null);
  /** A pawn move waiting for the player to choose what it becomes. */
  protected readonly promoting = signal<ChessMove | null>(null);

  protected readonly active = computed(() => {
    if (this.store.ending()) return null;
    // How often the side to move has moved already.
    const played = Math.floor(this.store.texts().length / 2);
    return seatUp(this.store.mode(), this.store.player(), played);
  });
  protected readonly targets = computed(
    () =>
      new Set(
        this.store
          .moves()
          .filter((move) => move.from === this.selected())
          .map((move) => move.to),
      ),
  );
  protected readonly verdict = computed(() => {
    const ending = this.store.ending();
    if (!ending) return null;
    if (ending !== 'checkmate') return { heading: 'A draw', detail: DRAWS[ending] };
    const winner = this.store.player() === 1 ? 2 : 1;
    return { heading: 'Checkmate', detail: this.players.winText(winner, this.store.mode()) + '.' };
  });

  protected readonly turns = computed(() => {
    const texts = this.store.texts();
    return Array.from({ length: Math.ceil(texts.length / 2) }, (_, index) => ({
      number: index + 1,
      white: texts[index * 2],
      black: texts[index * 2 + 1] ?? '',
    })).reverse();
  });

  /** White's share of the bar, from 0 to 1. */
  protected readonly whiteShare = computed(() =>
    Math.min(Math.max(0.5 + this.store.score() / (FULL_LEAD * 2), 0.03), 0.97),
  );
  protected readonly scoreText = computed(() => {
    const score = this.store.score();
    if (Math.abs(score) > 500)
      return score > 0 ? 'White can force checkmate.' : 'Black can force checkmate.';
    if (Math.abs(score) < 0.5) return 'About level.';
    const lead = Math.abs(score).toFixed(1);
    return `${score > 0 ? 'White' : 'Black'} is ahead by about ${lead} ${lead === '1.0' ? 'pawn' : 'pawns'}.`;
  });

  protected choose(square: number): void {
    if (this.store.aiToMove() || this.store.ending() || this.promoting()) return;
    const from = this.selected();
    if (from !== null && this.targets().has(square)) {
      const move = this.store
        .moves()
        .find((option) => option.from === from && option.to === square)!;
      this.selected.set(null);
      if (move.promotion) this.promoting.set({ from, to: square });
      else this.store.play(move);
      return;
    }
    const { board, turn } = this.store.position();
    this.selected.set(board[square] * turn > 0 && square !== from ? square : null);
  }

  protected promote(promotion: number): void {
    const move = this.promoting();
    this.promoting.set(null);
    if (move) this.store.play({ ...move, promotion });
  }

  protected reset(action: () => void): void {
    this.selected.set(null);
    this.promoting.set(null);
    action();
  }

  protected label(square: number): string {
    const code = this.store.position().board[square];
    const piece = code ? `${code > 0 ? 'white' : 'black'} ${PIECE_NAMES[Math.abs(code)]}` : 'empty';
    return `${squareName(square)}, ${piece}${this.targets().has(square) ? ', can move here' : ''}`;
  }
}
