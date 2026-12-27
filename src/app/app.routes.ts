import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    title: 'Games 4 Fun',
  },
  {
    path: 'scores',
    loadComponent: () => import('./features/scores/scores').then((m) => m.Scores),
    title: 'Scores · Games 4 Fun',
  },
  {
    path: 'sudoku',
    loadComponent: () => import('./features/sudoku/sudoku').then((m) => m.Sudoku),
    title: 'Sudoku · Games 4 Fun',
  },
  {
    path: 'hangman',
    loadComponent: () => import('./features/hangman/hangman').then((m) => m.Hangman),
    title: 'Hangman · Games 4 Fun',
  },
  {
    path: 'bubble-game',
    loadComponent: () => import('./features/bubble-game/bubble-game').then((m) => m.BubbleGame),
    title: 'Bubble Game · Games 4 Fun',
  },
  {
    path: 'memory-matcher',
    loadComponent: () =>
      import('./features/memory-matcher/memory-matcher').then((m) => m.MemoryMatcher),
    title: 'Memory Matcher · Games 4 Fun',
  },
  {
    path: 'stone-paper-scissors',
    loadComponent: () =>
      import('./features/stone-paper-scissors/rps-play/rps-play').then((m) => m.RpsPlay),
    title: 'Stone Paper Scissors · Games 4 Fun',
  },
  // The game used to sit behind a start page; old links still work.
  { path: 'stone-paper-scissors/play', redirectTo: 'stone-paper-scissors' },
  {
    path: 'tic-tac-toe',
    loadComponent: () => import('./features/tic-tac-toe/tic-tac-toe').then((m) => m.TicTacToe),
    title: 'Tic-Tac-Toe · Games 4 Fun',
  },
  {
    path: 'snake-ladder',
    loadComponent: () => import('./features/snake-ladder/snake-ladder').then((m) => m.SnakeLadder),
    title: 'Snake & Ladder · Games 4 Fun',
  },
  {
    path: 'block-fit',
    loadComponent: () => import('./features/block-fit/block-fit').then((m) => m.BlockFit),
    title: 'Block Fit · Games 4 Fun',
  },
  {
    path: 'fruit-merge',
    loadComponent: () => import('./features/fruit-merge/fruit-merge').then((m) => m.FruitMerge),
    title: 'Fruit Merge · Games 4 Fun',
  },
  {
    path: '2048',
    loadComponent: () => import('./features/twenty-48/twenty-48').then((m) => m.Twenty48),
    title: '2048 · Games 4 Fun',
  },
  {
    path: 'queens',
    loadComponent: () => import('./features/queens/queens').then((m) => m.Queens),
    title: 'Queens · Games 4 Fun',
  },
  {
    path: 'water-sort',
    loadComponent: () => import('./features/water-sort/water-sort').then((m) => m.WaterSort),
    title: 'Water Sort · Games 4 Fun',
  },
  {
    path: 'word-groups',
    loadComponent: () => import('./features/word-groups/word-groups').then((m) => m.WordGroups),
    title: 'Word Groups · Games 4 Fun',
  },
  {
    path: 'chess',
    loadComponent: () => import('./features/chess/chess').then((m) => m.Chess),
    title: 'Chess · Games 4 Fun',
  },
  {
    path: 'ludo',
    loadComponent: () => import('./features/ludo/ludo').then((m) => m.Ludo),
    title: 'Ludo · Games 4 Fun',
  },
  {
    path: 'four-in-a-row',
    loadComponent: () => import('./features/four-in-a-row/four-in-a-row').then((m) => m.FourInARow),
    title: 'Four in a Row · Games 4 Fun',
  },
  {
    path: 'snake',
    loadComponent: () => import('./features/snake/snake').then((m) => m.Snake),
    title: 'Snake · Games 4 Fun',
  },
  {
    path: 'falling-blocks',
    loadComponent: () =>
      import('./features/falling-blocks/falling-blocks').then((m) => m.FallingBlocks),
    title: 'Falling Blocks · Games 4 Fun',
  },
  {
    path: 'minesweeper',
    loadComponent: () => import('./features/minesweeper/minesweeper').then((m) => m.Minesweeper),
    title: 'Minesweeper · Games 4 Fun',
  },
  {
    path: 'sky-hop',
    loadComponent: () => import('./features/sky-hop/sky-hop').then((m) => m.SkyHop),
    title: 'Sky Hop · Games 4 Fun',
  },
  {
    path: '**',
    loadComponent: () => import('./shared/not-found/not-found').then((m) => m.NotFound),
    title: 'Page not found · Games 4 Fun',
  },
];
