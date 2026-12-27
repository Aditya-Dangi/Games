import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { PlayMode, PlayerId } from '../../core/models/player.model';
import { Celebration } from '../../core/services/celebration';
import { Scorekeeper } from '../../core/services/scorekeeper';
import { Sound } from '../../core/services/sound';
import { openedAgainstAi, pickRandom } from '../../core/util/util';
import { ThinkRequest, Verdict } from './chess-engine';
import {
  ChessMove,
  Ending,
  KING,
  PAWN,
  Position,
  applyMove,
  endingOf,
  inCheck,
  kingSquare,
  legalMoves,
  notation,
  positionKey,
  startPosition,
} from './chess-rules';

export type ChessLevel = 'easy' | 'medium' | 'hard';

/** A piece keeps its id as it moves, so it can glide across the board. */
export interface Piece {
  id: number;
  code: number;
  square: number;
}

interface Turn {
  position: Position;
  pieces: readonly Piece[];
  move: ChessMove | null;
  text: string;
}

const STRENGTH: Record<ChessLevel, { depth: number; milliseconds: number; careless: number }> = {
  easy: { depth: 1, milliseconds: 200, careless: 0.3 },
  medium: { depth: 3, milliseconds: 700, careless: 0 },
  hard: { depth: 20, milliseconds: 1800, careless: 0 },
};
const ADVICE = { depth: 20, milliseconds: 700 };
/** Even an instant reply waits this long, so the move can be followed. */
const SHORTEST_THINK_MS = 550;

const ENDING_NOTES: Record<Ending, string> = {
  checkmate: 'checkmate',
  stalemate: 'stalemate',
  repetition: 'repeated position',
  'fifty-move': 'fifty-move rule',
  'too-few-pieces': 'too few pieces',
};

@Injectable()
export class ChessStore implements OnDestroy {
  private readonly sound = inject(Sound);
  private readonly celebration = inject(Celebration);
  private readonly scorekeeper = inject(Scorekeeper);
  private readonly worker = new Worker(new URL('./chess.worker', import.meta.url), {
    type: 'module',
  });
  private requestId = 0;
  private onVerdict: ((verdict: Verdict) => void) | null = null;
  private wait?: Subscription;

  private readonly turns = signal<readonly Turn[]>([firstTurn()]);
  private readonly now = computed(() => this.turns().at(-1)!);

  readonly mode = signal<PlayMode>(openedAgainstAi() ? 'ai' : 'friend');
  readonly level = signal<ChessLevel>('medium');
  readonly wins = signal<Record<PlayerId, number>>({ 1: 0, 2: 0 });
  readonly showScore = signal(false);
  /** In pawns, positive when White is ahead. */
  readonly score = signal(0);
  readonly hint = signal<ChessMove | null>(null);
  readonly advising = signal(false);

  readonly position = computed(() => this.now().position);
  readonly pieces = computed(() => this.now().pieces);
  readonly lastMove = computed(() => this.now().move);
  readonly moves = computed(() => legalMoves(this.position()));
  readonly texts = computed(() =>
    this.turns()
      .slice(1)
      .map((turn) => turn.text),
  );
  readonly ending = computed<Ending | null>(() => {
    const key = positionKey(this.position());
    return endingOf(
      this.position(),
      this.turns().filter((turn) => positionKey(turn.position) === key).length,
    );
  });
  /** The square of a king in check, or -1. */
  readonly checked = computed(() => {
    const position = this.position();
    return inCheck(position, position.turn) ? kingSquare(position.board, position.turn) : -1;
  });
  readonly player = computed<PlayerId>(() => (this.position().turn === 1 ? 1 : 2));
  readonly aiToMove = computed(() => this.mode() === 'ai' && !this.ending() && this.player() === 2);
  /** Not once it is over: the result has been recorded. */
  readonly canUndo = computed(
    () => !this.ending() && this.turns().length > (this.mode() === 'ai' ? 2 : 1),
  );

  constructor() {
    this.worker.onmessage = ({ data }: MessageEvent<Verdict & { id: number }>) => {
      if (data.id === this.requestId) this.onVerdict?.(data);
    };
  }

  ngOnDestroy(): void {
    this.wait?.unsubscribe();
    this.worker.terminate();
  }

  play(move: ChessMove): void {
    if (!this.ending() && !this.aiToMove()) this.makeMove(move);
  }

  setMode(mode: PlayMode): void {
    this.mode.set(mode);
    this.wins.set({ 1: 0, 2: 0 });
    this.restart();
  }

  setLevel(level: ChessLevel): void {
    this.level.set(level);
    this.wins.set({ 1: 0, 2: 0 });
    this.restart();
  }

  restart(): void {
    this.cancelThinking();
    this.turns.set([firstTurn()]);
    this.score.set(0);
  }

  /** Against the AI this takes back its reply as well. */
  undo(): void {
    if (!this.canUndo()) return;
    this.cancelThinking();
    const back = this.mode() === 'ai' && this.player() === 1 ? 2 : 1;
    this.turns.update((turns) => turns.slice(0, -back));
    this.refreshScore();
  }

  toggleScore(): void {
    this.showScore.update((on) => !on);
    this.refreshScore();
  }

  askForHint(): void {
    if (this.ending() || this.aiToMove()) return;
    this.advising.set(true);
    this.ask(ADVICE, ({ move, score }) => {
      this.advising.set(false);
      this.score.set(score);
      this.hint.set(move);
    });
  }

  private makeMove(move: ChessMove): void {
    this.cancelThinking();
    const { position, pieces } = this.now();
    const captured =
      position.board[move.to] !== 0 ||
      (Math.abs(position.board[move.from]) === PAWN && move.to === position.enPassant);
    this.turns.update((turns) => [
      ...turns,
      {
        position: applyMove(position, move),
        pieces: movePieces(pieces, position, move),
        move,
        text: notation(position, move),
      },
    ]);

    if (this.ending()) return this.finish();
    this.sound.play(
      this.checked() >= 0 ? 'flip' : captured ? 'pop' : position.turn === 1 ? 'place' : 'reply',
    );
    if (this.aiToMove()) this.letAiMove();
    else this.refreshScore();
  }

  private letAiMove(): void {
    const { careless, ...limits } = STRENGTH[this.level()];
    const started = performance.now();
    this.ask(limits, ({ move, score }) => {
      this.score.set(score);
      const choice = Math.random() < careless ? pickRandom(this.moves()) : move;
      const left = Math.max(0, SHORTEST_THINK_MS - (performance.now() - started));
      this.wait = timer(left).subscribe(() => choice && this.makeMove(choice));
    });
  }

  private refreshScore(): void {
    if (this.showScore() && !this.ending() && !this.aiToMove()) {
      this.ask(ADVICE, ({ score }) => this.score.set(score));
    }
  }

  private ask(
    limits: { depth: number; milliseconds: number },
    onVerdict: (verdict: Verdict) => void,
  ): void {
    this.onVerdict = onVerdict;
    const request: ThinkRequest = { id: ++this.requestId, position: this.position(), ...limits };
    this.worker.postMessage(request);
  }

  private cancelThinking(): void {
    this.requestId++;
    this.wait?.unsubscribe();
    this.hint.set(null);
    this.advising.set(false);
  }

  private finish(): void {
    const againstAi = this.mode() === 'ai';
    if (this.ending() !== 'checkmate') {
      this.sound.play('bad');
      this.record(null, ENDING_NOTES[this.ending()!]);
      return;
    }
    const winner: PlayerId = this.player() === 1 ? 2 : 1;
    this.wins.update((wins) => ({ ...wins, [winner]: wins[winner] + 1 }));
    const aiWon = againstAi && winner === 2;
    this.sound.play(aiWon ? 'lose' : 'win');
    if (!aiWon) this.celebration.fire();
    this.record(winner, 'checkmate');
  }

  private record(winner: PlayerId | null, how: string): void {
    const moves = Math.ceil(this.texts().length / 2);
    const note = `${how} in ${moves} moves`;
    const mode = this.mode();
    this.scorekeeper.duel('chess', {
      mode,
      winner,
      note: mode === 'ai' ? `${this.level()} AI, ${note}` : note,
    });
  }
}

function firstTurn(): Turn {
  const position = startPosition();
  const pieces = [...position.board].flatMap((code, square) =>
    code ? [{ id: square, code, square }] : [],
  );
  return { position, pieces, move: null, text: '' };
}

function movePieces(
  pieces: readonly Piece[],
  { board, turn, enPassant }: Position,
  move: ChessMove,
): Piece[] {
  const kind = Math.abs(board[move.from]);
  const taken = kind === PAWN && move.to === enPassant ? move.to + 8 * turn : move.to;
  const castles = kind === KING && Math.abs(move.to - move.from) === 2;
  const [rookFrom, rookTo] =
    move.to > move.from ? [move.to + 1, move.to - 1] : [move.to - 2, move.to + 1];

  return pieces
    .filter((piece) => piece.square !== taken)
    .map((piece) => {
      if (piece.square === move.from) {
        return {
          ...piece,
          square: move.to,
          code: move.promotion ? move.promotion * turn : piece.code,
        };
      }
      return castles && piece.square === rookFrom ? { ...piece, square: rookTo } : piece;
    });
}
