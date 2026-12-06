import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGravityAndRefill,
  calculateMatchScore,
  createIdFactory,
  createInitialBoard,
  expandDetonations,
  findMatchGroups,
  findRemainingSpecials,
  findValidMoves,
  getCalloutForEvent,
  getLevelTargetScore,
  isValidSwap,
  pickBestHint,
  reshuffleBoard,
  resolveSpecialPairSwap,
  swapOnBoard,
} from './engine';
import { BOARD_SIZE, BoardGrid, GemColor, GemSpecial } from './types';

function makeSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function buildBoardFromRows(
  rows: number[][],
  specials: Array<{ row: number; col: number; special: GemSpecial }> = [],
): BoardGrid {
  const nextId = createIdFactory(1);
  const grid: BoardGrid = rows.map((row, r) =>
    row.map((color, c) => ({
      id: nextId(),
      color: color as GemColor,
      special: 'none',
      row: r,
      col: c,
    })),
  );
  for (const sp of specials) {
    grid[sp.row][sp.col]!.special = sp.special;
  }
  return grid;
}

function makeNoMatchBoard(): BoardGrid {
  const rows: number[][] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    const row: number[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      row.push((r * 2 + c) % 7);
    }
    rows.push(row);
  }
  return buildBoardFromRows(rows);
}

test('createInitialBoard produces 8x8 board with zero matches and valid moves', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = makeSeededRng(seed * 97);
    const board = createInitialBoard(rng, createIdFactory(1));
    assert.equal(board.length, BOARD_SIZE);
    assert.equal(board[0].length, BOARD_SIZE);
    assert.equal(findMatchGroups(board).length, 0, `seed ${seed} had initial match`);
    assert.ok(findValidMoves(board).length > 0, `seed ${seed} had zero valid moves`);
  }
});

test('findMatchGroups identifies 3, 4 (Flame), 5 (Hypercube), 6 (Supernova), and L/T (Star)', () => {
  // Match 4 horizontal -> Flame at preferred player anchor
  const b4 = makeNoMatchBoard();
  b4[2][1]!.color = 0;
  b4[2][2]!.color = 0;
  b4[2][3]!.color = 0;
  b4[2][4]!.color = 0;
  const g4 = findMatchGroups(b4, [{ row: 2, col: 3 }]);
  assert.equal(g4.length, 1);
  assert.equal(g4[0].spawnSpecial, 'flame');
  assert.deepEqual(g4[0].spawnAt, { row: 2, col: 3 });

  // Match 5 vertical -> Hypercube
  const b5 = makeNoMatchBoard();
  b5[0][4]!.color = 1;
  b5[6][4]!.color = 1;
  for (let r = 1; r <= 5; r++) b5[r][4]!.color = 2;
  const g5 = findMatchGroups(b5);
  assert.equal(g5.length, 1);
  assert.equal(g5[0].spawnSpecial, 'hypercube');

  // Match 6 horizontal -> Supernova
  const b6 = makeNoMatchBoard();
  for (let c = 1; c <= 6; c++) b6[5][c]!.color = 3;
  const g6 = findMatchGroups(b6);
  assert.equal(g6.length, 1);
  assert.equal(g6[0].spawnSpecial, 'supernova');

  // T-shape intersection -> Star Gem at vertex
  const bt = makeNoMatchBoard();
  bt[3][2]!.color = 4;
  bt[3][3]!.color = 4;
  bt[3][4]!.color = 4;
  bt[4][3]!.color = 4;
  bt[5][3]!.color = 4;
  const gt = findMatchGroups(bt);
  assert.equal(gt.length, 1);
  assert.equal(gt[0].isIntersection, true);
  assert.equal(gt[0].spawnSpecial, 'star');
  assert.deepEqual(gt[0].spawnAt, { row: 3, col: 3 });
});

test('isValidSwap enforces adjacency, rejects non-matching swaps, allows hypercube wildcard', () => {
  const board = makeNoMatchBoard();
  // Create a single legal swap: (2,2) <-> (2,3) gives color 0 vertical at col 3
  board[1][3]!.color = 0;
  board[3][3]!.color = 0;
  board[2][3]!.color = 1;
  board[2][2]!.color = 0;

  assert.equal(isValidSwap(board, { row: 2, col: 2 }, { row: 2, col: 3 }), true);
  assert.equal(isValidSwap(board, { row: 0, col: 0 }, { row: 0, col: 2 }), false); // non-adjacent
  assert.equal(isValidSwap(board, { row: 7, col: 0 }, { row: 7, col: 1 }), false); // no match

  // Hypercube swaps with any adjacent gem
  board[7][0]!.special = 'hypercube';
  assert.equal(isValidSwap(board, { row: 7, col: 0 }, { row: 7, col: 1 }), true);
});

test('expandDetonations recursively chains Flame -> Star -> Hypercube', () => {
  const board = makeNoMatchBoard();
  board[3][3]!.special = 'flame';
  board[4][4]!.special = 'star'; // inside 3x3 of (3,3)

  const res = expandDetonations(board, [{ row: 3, col: 3 }]);
  assert.equal(res.triggeredSpecialsCount, 2);
  assert.equal(res.blasts.length, 2);
  assert.equal(res.blasts[0].kind, 'flame');
  assert.equal(res.blasts[1].kind, 'star');
  // Row 4 and Col 4 should all be cleared by the chained Star gem
  const keys = new Set(res.clearedCells.map((c) => `${c.row},${c.col}`));
  assert.equal(keys.has('4,0'), true);
  assert.equal(keys.has('4,7'), true);
  assert.equal(keys.has('0,4'), true);
  assert.equal(keys.has('7,4'), true);
});

test('resolveSpecialPairSwap handles Hypercube+Hypercube, Hypercube+Flame, Flame+Flame, Flame+Star', () => {
  const b1 = makeNoMatchBoard();
  b1[2][2]!.special = 'hypercube';
  b1[2][3]!.special = 'hypercube';
  const r1 = resolveSpecialPairSwap(b1, { row: 2, col: 2 }, { row: 2, col: 3 });
  assert.equal(r1?.initialBlast.kind, 'hypercube-all');
  assert.equal(r1?.seedCells.length, 64);

  const b2 = makeNoMatchBoard();
  b2[2][2]!.special = 'hypercube';
  b2[2][3]!.special = 'flame';
  b2[2][3]!.color = 1;
  const r2 = resolveSpecialPairSwap(b2, { row: 2, col: 2 }, { row: 2, col: 3 });
  assert.equal(r2?.initialBlast.kind, 'hypercube-convert');
  assert.equal(r2?.initialBlast.convertTo, 'flame');
  assert.ok((r2?.convertedSpecials.length ?? 0) >= 6);

  const b3 = makeNoMatchBoard();
  b3[4][4]!.special = 'flame';
  b3[4][5]!.special = 'flame';
  const r3 = resolveSpecialPairSwap(b3, { row: 4, col: 4 }, { row: 4, col: 5 });
  assert.equal(r3?.initialBlast.kind, 'flame-mega');
  assert.equal(r3?.initialBlast.targets.length, 25);

  const b4 = makeNoMatchBoard();
  b4[4][4]!.special = 'flame';
  b4[4][5]!.special = 'star';
  const r4 = resolveSpecialPairSwap(b4, { row: 4, col: 4 }, { row: 4, col: 5 });
  assert.equal(r4?.initialBlast.kind, 'supernova');
  // 3 full rows + 3 full cols = 24 + 24 - 9 = 39
  assert.equal(r4?.initialBlast.targets.length, 39);
});

test('applyGravityAndRefill preserves falling gem IDs and fills all empty slots', () => {
  const board = makeNoMatchBoard();
  const topGemId = board[0][2]!.id;
  board[5][2] = null;
  board[6][2] = null;
  board[7][2] = null;

  const drops = applyGravityAndRefill(board, makeSeededRng(42), createIdFactory(900));
  // Original (0,2) should have dropped 3 rows down to (3,2)
  assert.equal(board[3][2]?.id, topGemId);
  assert.equal(board[3][2]?.row, 3);
  assert.ok(drops.some((d) => d.gemId === topGemId && d.fromRow === 0 && d.toRow === 3 && !d.isNew));

  // No nulls should remain anywhere
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      assert.ok(board[r][c] !== null, `cell (${r},${c}) remained null`);
    }
  }
});

test('pickBestHint prioritizes high-value Hypercube moves and returns null on deadlock', () => {
  const dead = makeNoMatchBoard();
  assert.equal(pickBestHint(dead), null);

  dead[6][6]!.special = 'hypercube';
  const hint = pickBestHint(dead);
  assert.ok(hint !== null);
  assert.ok(hint.priority >= 140);
});

test('reshuffleBoard keeps special gems intact and guarantees playable moves', () => {
  const dead = makeNoMatchBoard();
  dead[1][1]!.special = 'star';
  const shuffled = reshuffleBoard(dead, makeSeededRng(101));
  assert.equal(findRemainingSpecials(shuffled).length, 1);
  assert.equal(shuffled[1][1]!.special, 'star');
  assert.ok(findValidMoves(shuffled).length > 0);
});

test('scoring, level targets, and callouts scale cleanly', () => {
  const s1 = calculateMatchScore({
    gemsCleared: 3,
    cascade: 1,
    level: 1,
    multiplier: 1,
    specialsCreated: 0,
    specialsDetonated: 0,
    speedBonus: 0,
    blazingActive: false,
  });
  const s2 = calculateMatchScore({
    gemsCleared: 3,
    cascade: 3,
    level: 1,
    multiplier: 2,
    specialsCreated: 1,
    specialsDetonated: 0,
    speedBonus: 200,
    blazingActive: true,
  });
  assert.equal(s1, 150);
  assert.ok(s2 > s1 * 5);

  assert.ok(getLevelTargetScore(3, 'classic') > getLevelTargetScore(2, 'classic'));
  assert.equal(getCalloutForEvent(1, 3, false, false), null);
  assert.equal(getCalloutForEvent(2, 3, false, false), 'GREAT!');
  assert.equal(getCalloutForEvent(5, 3, false, false), 'SPECTACULAR!');
  assert.equal(getCalloutForEvent(1, 6, false, true), 'SUPERNOVA!');

  // Swap mutates coordinates properly
  const b = makeNoMatchBoard();
  const idA = b[0][0]!.id;
  const idB = b[0][1]!.id;
  swapOnBoard(b, { row: 0, col: 0 }, { row: 0, col: 1 });
  assert.equal(b[0][0]!.id, idB);
  assert.equal(b[0][1]!.id, idA);
  assert.equal(b[0][0]!.col, 0);
  assert.equal(b[0][1]!.col, 1);
});
