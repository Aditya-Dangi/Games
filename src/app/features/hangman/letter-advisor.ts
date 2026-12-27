import { pickRandom } from '../../core/util/util';
import { HANGMAN_WORD_LIST } from './hangman-word-list.data';
import { HangmanLetter } from './hangman.model';

export type HangmanLevel = 'casual' | 'sharp';

export interface LetterAdvice {
  letter: string;
  /** Words in the list that still fit what is on the board. */
  fitting: number;
  /** How many of those contain the letter. */
  containing: number;
}

/** English letters, most common first. */
const COMMON_LETTERS = 'etaoinshrdlucmfwypvbgkjqxz';

/** Rules out every word that clashes with a letter shown, or with one already tried. */
function fittingWords(letters: readonly HangmanLetter[], guessed: ReadonlySet<string>): string[] {
  return HANGMAN_WORD_LIST.map(({ word }) => word).filter(
    (word) =>
      word.length === letters.length &&
      letters.every(({ char, revealed }, index) =>
        revealed ? word[index] === char : !guessed.has(word[index]),
      ),
  );
}

export function adviseLetter(
  letters: readonly HangmanLetter[],
  guessed: ReadonlySet<string>,
): LetterAdvice {
  const words = fittingWords(letters, guessed);
  const untried = [...COMMON_LETTERS].filter((letter) => !guessed.has(letter));
  const count = (letter: string) => words.filter((word) => word.includes(letter)).length;
  // Letters come most common first, so a tie goes to the likelier one in English.
  const letter = untried.reduce((best, next) => (count(next) > count(best) ? next : best));
  return { letter, fitting: words.length, containing: count(letter) };
}

export function chooseLetter(
  letters: readonly HangmanLetter[],
  guessed: ReadonlySet<string>,
  level: HangmanLevel,
): string {
  if (level === 'sharp') return adviseLetter(letters, guessed).letter;
  // A casual player just tries common letters.
  return pickRandom([...COMMON_LETTERS].filter((letter) => !guessed.has(letter)).slice(0, 5));
}
