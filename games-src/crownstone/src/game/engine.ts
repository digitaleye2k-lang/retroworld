import {
  BOARD_SIZE,
  BlastEvent,
  BoardGrid,
  GEM_COLOR_COUNT,
  GameMode,
  Gem,
  GemColor,
  GemSpecial,
  GravityDrop,
  GridCoord,
  MatchGroup,
  MovePair,
} from './types';

export type RngFn = () => number;

let globalGemIdCounter = 1;

export function createIdFactory(startAt = 1): () => number {
  let id = startAt;
  return () => id++;
}

export function nextGlobalGemId(): number {
  return globalGemIdCounter++;
}

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function inBounds(row: number, col: number, size = BOARD_SIZE): boolean {
  return row >= 0 && row < size && col >= 0 && col < size;
}

export function areAdjacent(a: GridCoord, b: GridCoord): boolean {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
}

export function cloneBoard(board: BoardGrid): BoardGrid {
  return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function randomGemColor(rng: RngFn = Math.random): GemColor {
  return Math.floor(rng() * GEM_COLOR_COUNT) as GemColor;
}

/**
 * Generates an 8x8 board with zero initial 3-in-a-row matches and at least one legal move.
 */
export function createInitialBoard(
  rng: RngFn = Math.random,
  nextId: () => number = nextGlobalGemId,
  size = BOARD_SIZE,
): BoardGrid {
  for (let attempt = 0; attempt < 60; attempt++) {
    const board: BoardGrid = Array.from({ length: size }, () => Array<Gem | null>(size).fill(null));

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const forbidden = new Set<GemColor>();
        if (c >= 2) {
          const g1 = board[r][c - 1];
          const g2 = board[r][c - 2];
          if (g1 && g2 && g1.color === g2.color) {
            forbidden.add(g1.color);
          }
        }
        if (r >= 2) {
          const g1 = board[r - 1][c];
          const g2 = board[r - 2][c];
          if (g1 && g2 && g1.color === g2.color) {
            forbidden.add(g1.color);
          }
        }
        const candidates: GemColor[] = [];
        for (let color = 0; color < GEM_COLOR_COUNT; color++) {
          if (!forbidden.has(color as GemColor)) {
            candidates.push(color as GemColor);
          }
        }
        const picked = candidates[Math.floor(rng() * candidates.length)];
        board[r][c] = {
          id: nextId(),
          color: picked,
          special: 'none',
          row: r,
          col: c,
        };
      }
    }

    if (findValidMoves(board).length >= 3) {
      return board;
    }
  }

  // Fallback: guarantee at least one matchable swap by crafting a legal pattern cleanly
  const fallback = createPatternedPlayableBoard(rng, nextId, size);
  return fallback;
}

function createPatternedPlayableBoard(
  rng: RngFn,
  nextId: () => number,
  size: number,
): BoardGrid {
  const board: BoardGrid = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => ({
      id: nextId(),
      color: ((r * 2 + c) % GEM_COLOR_COUNT) as GemColor,
      special: 'none' as GemSpecial,
      row: r,
      col: c,
    })),
  );
  // Guarantee a swap at (3,2) <-> (3,3) forming vertical match of color 0 in col 3
  const targetColor = randomGemColor(rng);
  const altColor = ((targetColor + 1) % GEM_COLOR_COUNT) as GemColor;
  board[2][3]!.color = targetColor;
  board[4][3]!.color = targetColor;
  board[3][3]!.color = altColor;
  board[3][2]!.color = targetColor;
  return board;
}

interface RawRun {
  color: GemColor;
  orientation: 'h' | 'v';
  cells: GridCoord[];
}

function findRawRuns(board: BoardGrid): RawRun[] {
  const size = board.length;
  const runs: RawRun[] = [];

  // Horizontal runs
  for (let r = 0; r < size; r++) {
    let c = 0;
    while (c < size) {
      const startGem = board[r][c];
      if (!startGem || startGem.special === 'hypercube') {
        c++;
        continue;
      }
      let end = c + 1;
      while (
        end < size &&
        board[r][end] &&
        board[r][end]!.special !== 'hypercube' &&
        board[r][end]!.color === startGem.color
      ) {
        end++;
      }
      const len = end - c;
      if (len >= 3) {
        const cells: GridCoord[] = [];
        for (let k = c; k < end; k++) {
          cells.push({ row: r, col: k });
        }
        runs.push({ color: startGem.color, orientation: 'h', cells });
      }
      c = end;
    }
  }

  // Vertical runs
  for (let c = 0; c < size; c++) {
    let r = 0;
    while (r < size) {
      const startGem = board[r][c];
      if (!startGem || startGem.special === 'hypercube') {
        r++;
        continue;
      }
      let end = r + 1;
      while (
        end < size &&
        board[end][c] &&
        board[end][c]!.special !== 'hypercube' &&
        board[end][c]!.color === startGem.color
      ) {
        end++;
      }
      const len = end - r;
      if (len >= 3) {
        const cells: GridCoord[] = [];
        for (let k = r; k < end; k++) {
          cells.push({ row: k, col: c });
        }
        runs.push({ color: startGem.color, orientation: 'v', cells });
      }
      r = end;
    }
  }

  return runs;
}

/**
 * Finds all match groups on the board, merging intersecting same-color runs
 * into L/T shapes and calculating authentic Bejeweled special gem creations.
 */
export function findMatchGroups(
  board: BoardGrid,
  preferredAnchors: GridCoord[] = [],
): MatchGroup[] {
  const runs = findRawRuns(board);
  if (runs.length === 0) return [];

  // Map each cell key to indices of runs containing it
  const cellToRuns = new Map<string, number[]>();
  runs.forEach((run, idx) => {
    for (const cell of run.cells) {
      const key = coordKey(cell.row, cell.col);
      const list = cellToRuns.get(key);
      if (list) list.push(idx);
      else cellToRuns.set(key, [idx]);
    }
  });

  // Connected components among runs of the same color sharing at least one cell
  const visited = new Array<boolean>(runs.length).fill(false);
  const groups: MatchGroup[] = [];

  for (let i = 0; i < runs.length; i++) {
    if (visited[i]) continue;
    const queue = [i];
    visited[i] = true;
    const componentRuns: RawRun[] = [];
    const color = runs[i].color;

    while (queue.length > 0) {
      const currentIdx = queue.shift()!;
      const run = runs[currentIdx];
      componentRuns.push(run);
      for (const cell of run.cells) {
        const neighbors = cellToRuns.get(coordKey(cell.row, cell.col)) ?? [];
        for (const nIdx of neighbors) {
          if (!visited[nIdx] && runs[nIdx].color === color) {
            visited[nIdx] = true;
            queue.push(nIdx);
          }
        }
      }
    }

    const cellMap = new Map<string, GridCoord>();
    const cellRunCount = new Map<string, number>();
    let maxH = 0;
    let maxV = 0;

    for (const run of componentRuns) {
      if (run.orientation === 'h') maxH = Math.max(maxH, run.cells.length);
      if (run.orientation === 'v') maxV = Math.max(maxV, run.cells.length);
      for (const cell of run.cells) {
        const key = coordKey(cell.row, cell.col);
        cellMap.set(key, cell);
        cellRunCount.set(key, (cellRunCount.get(key) ?? 0) + 1);
      }
    }

    const cells = Array.from(cellMap.values());
    const maxLine = Math.max(maxH, maxV);
    const isIntersection = maxH >= 3 && maxV >= 3;

    // Authentic Bejeweled 3 special gem hierarchy:
    // 6+ straight -> Supernova
    // 5 straight  -> Hypercube
    // L or T intersection -> Star Gem
    // 4 straight  -> Flame Gem
    let spawnSpecial: GemSpecial = 'none';
    if (maxLine >= 6) {
      spawnSpecial = 'supernova';
    } else if (maxLine === 5) {
      spawnSpecial = 'hypercube';
    } else if (isIntersection) {
      spawnSpecial = 'star';
    } else if (maxLine === 4) {
      spawnSpecial = 'flame';
    }

    let spawnAt: GridCoord | null = null;
    if (spawnSpecial !== 'none') {
      // 1. Prefer an anchor moved by the player that belongs to this match group
      for (const anchor of preferredAnchors) {
        if (cellMap.has(coordKey(anchor.row, anchor.col))) {
          spawnAt = { row: anchor.row, col: anchor.col };
          break;
        }
      }
      // 2. For L/T intersections, spawn at the intersection vertex
      if (!spawnAt && isIntersection) {
        for (const cell of cells) {
          if ((cellRunCount.get(coordKey(cell.row, cell.col)) ?? 0) >= 2) {
            spawnAt = { row: cell.row, col: cell.col };
            break;
          }
        }
      }
      // 3. Otherwise spawn near the center of the longest run
      if (!spawnAt) {
        const longest = componentRuns.reduce((best, r) =>
          r.cells.length > best.cells.length ? r : best,
        );
        const mid = longest.cells[Math.floor(longest.cells.length / 2)];
        spawnAt = { row: mid.row, col: mid.col };
      }
    }

    groups.push({
      color,
      cells,
      maxHorizontal: maxH,
      maxVertical: maxV,
      isIntersection,
      spawnSpecial,
      spawnAt,
    });
  }

  return groups;
}

export function isSpecialPairSwap(a: Gem | null, b: Gem | null): boolean {
  if (!a || !b) return false;
  if (a.special === 'hypercube' || b.special === 'hypercube') return true;
  if (a.special !== 'none' && b.special !== 'none') return true;
  return false;
}

export function swapOnBoard(board: BoardGrid, a: GridCoord, b: GridCoord): void {
  const gemA = board[a.row][a.col];
  const gemB = board[b.row][b.col];
  board[a.row][a.col] = gemB;
  board[b.row][b.col] = gemA;
  if (gemB) {
    gemB.row = a.row;
    gemB.col = a.col;
  }
  if (gemA) {
    gemA.row = b.row;
    gemA.col = b.col;
  }
}

export function isValidSwap(board: BoardGrid, a: GridCoord, b: GridCoord): boolean {
  const size = board.length;
  if (!inBounds(a.row, a.col, size) || !inBounds(b.row, b.col, size)) return false;
  if (!areAdjacent(a, b)) return false;
  const gemA = board[a.row][a.col];
  const gemB = board[b.row][b.col];
  if (!gemA || !gemB) return false;

  if (isSpecialPairSwap(gemA, gemB)) return true;
  if (gemA.color === gemB.color) return false;

  const copy = cloneBoard(board);
  swapOnBoard(copy, a, b);
  return findMatchGroups(copy).length > 0;
}

function collect3x3(origin: GridCoord, radius: number, size: number): GridCoord[] {
  const list: GridCoord[] = [];
  for (let r = origin.row - radius; r <= origin.row + radius; r++) {
    for (let c = origin.col - radius; c <= origin.col + radius; c++) {
      if (inBounds(r, c, size)) {
        list.push({ row: r, col: c });
      }
    }
  }
  return list;
}

function collectCross(origin: GridCoord, halfWidth: number, size: number): GridCoord[] {
  const seen = new Set<string>();
  const list: GridCoord[] = [];
  const push = (r: number, c: number) => {
    if (!inBounds(r, c, size)) return;
    const k = coordKey(r, c);
    if (!seen.has(k)) {
      seen.add(k);
      list.push({ row: r, col: c });
    }
  };
  for (let dr = -halfWidth; dr <= halfWidth; dr++) {
    for (let c = 0; c < size; c++) push(origin.row + dr, c);
  }
  for (let dc = -halfWidth; dc <= halfWidth; dc++) {
    for (let r = 0; r < size; r++) push(r, origin.col + dc);
  }
  return list;
}

function collectDiagonals(origin: GridCoord, size: number): GridCoord[] {
  const list: GridCoord[] = [];
  for (let d = -size; d <= size; d++) {
    if (inBounds(origin.row + d, origin.col + d, size)) {
      list.push({ row: origin.row + d, col: origin.col + d });
    }
    if (d !== 0 && inBounds(origin.row + d, origin.col - d, size)) {
      list.push({ row: origin.row + d, col: origin.col - d });
    }
  }
  return list;
}

function collectColor(board: BoardGrid, color: GemColor): GridCoord[] {
  const list: GridCoord[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const g = board[r][c];
      if (g && g.special !== 'hypercube' && g.color === color) {
        list.push({ row: r, col: c });
      }
    }
  }
  return list;
}

function collectAll(size: number): GridCoord[] {
  const list: GridCoord[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      list.push({ row: r, col: c });
    }
  }
  return list;
}

export interface SpecialPairResolution {
  initialBlast: BlastEvent;
  /** Additional cells immediately included in removal (e.g. both swapped origins) */
  seedCells: GridCoord[];
  /** Gems transformed into flame/star before chain-detonation */
  convertedSpecials: Array<{ coord: GridCoord; special: 'flame' | 'star' }>;
}

/**
 * Resolves a direct swap involving a Hypercube or two special gems.
 * Assumes `a` and `b` are already at their post-swap positions on `board`.
 */
export function resolveSpecialPairSwap(
  board: BoardGrid,
  a: GridCoord,
  b: GridCoord,
): SpecialPairResolution | null {
  const size = board.length;
  const gemA = board[a.row][a.col];
  const gemB = board[b.row][b.col];
  if (!gemA || !gemB) return null;

  // Hypercube + Hypercube -> Full board supernova wipe!
  if (gemA.special === 'hypercube' && gemB.special === 'hypercube') {
    const all = collectAll(size);
    return {
      initialBlast: {
        kind: 'hypercube-all',
        origin: b,
        color: 5,
        targets: all,
        wave: 0,
      },
      seedCells: all,
      convertedSpecials: [],
    };
  }

  // Hypercube + any other gem
  if (gemA.special === 'hypercube' || gemB.special === 'hypercube') {
    const cubeCoord = gemA.special === 'hypercube' ? a : b;
    const otherGem = gemA.special === 'hypercube' ? gemB : gemA;
    const targets = collectColor(board, otherGem.color);

    if (otherGem.special === 'flame' || otherGem.special === 'star') {
      const convertType = otherGem.special;
      const converted = targets.map((coord) => ({ coord, special: convertType }));
      return {
        initialBlast: {
          kind: 'hypercube-convert',
          origin: cubeCoord,
          color: otherGem.color,
          targets,
          convertTo: convertType,
          wave: 0,
        },
        seedCells: [cubeCoord, ...targets],
        convertedSpecials: converted,
      };
    }

    if (otherGem.special === 'supernova') {
      const all = collectAll(size);
      return {
        initialBlast: {
          kind: 'hypercube-all',
          origin: cubeCoord,
          color: otherGem.color,
          targets: all,
          wave: 0,
        },
        seedCells: all,
        convertedSpecials: [],
      };
    }

    return {
      initialBlast: {
        kind: 'hypercube-color',
        origin: cubeCoord,
        color: otherGem.color,
        targets,
        wave: 0,
      },
      seedCells: [cubeCoord, ...targets],
      convertedSpecials: [],
    };
  }

  // Special + Special (both non-hypercube)
  if (gemA.special !== 'none' && gemB.special !== 'none') {
    const sA = gemA.special;
    const sB = gemB.special;

    if (sA === 'supernova' || sB === 'supernova') {
      const cross = collectCross(b, 2, size);
      return {
        initialBlast: {
          kind: 'supernova',
          origin: b,
          color: gemB.color,
          targets: cross,
          wave: 0,
        },
        seedCells: [a, b, ...cross],
        convertedSpecials: [],
      };
    }

    if (sA === 'flame' && sB === 'flame') {
      const blast = collect3x3(b, 2, size);
      return {
        initialBlast: {
          kind: 'flame-mega',
          origin: b,
          color: gemB.color,
          targets: blast,
          wave: 0,
        },
        seedCells: [a, b, ...blast],
        convertedSpecials: [],
      };
    }

    if ((sA === 'flame' && sB === 'star') || (sA === 'star' && sB === 'flame')) {
      const cross = collectCross(b, 1, size);
      return {
        initialBlast: {
          kind: 'supernova',
          origin: b,
          color: gemB.color,
          targets: cross,
          wave: 0,
        },
        seedCells: [a, b, ...cross],
        convertedSpecials: [],
      };
    }

    if (sA === 'star' && sB === 'star') {
      const cross = collectCross(b, 0, size);
      const diag = collectDiagonals(b, size);
      const merged = dedupeCoords([...cross, ...diag]);
      return {
        initialBlast: {
          kind: 'star-double',
          origin: b,
          color: gemB.color,
          targets: merged,
          wave: 0,
        },
        seedCells: [a, b, ...merged],
        convertedSpecials: [],
      };
    }
  }

  return null;
}

export function dedupeCoords(coords: GridCoord[]): GridCoord[] {
  const seen = new Set<string>();
  const out: GridCoord[] = [];
  for (const c of coords) {
    const k = coordKey(c.row, c.col);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(c);
    }
  }
  return out;
}

export interface ExpandedResolution {
  clearedCells: GridCoord[];
  blasts: BlastEvent[];
  triggeredSpecialsCount: number;
}

/**
 * Given initial cells scheduled to clear, recursively expands any Flame, Star,
 * Supernova, or Hypercube gems caught inside those cells into ordered detonation waves.
 */
export function expandDetonations(
  board: BoardGrid,
  initialCells: GridCoord[],
  skipOriginKeys: Set<string> = new Set(),
  rng: RngFn = Math.random,
  initialWave = 1,
): ExpandedResolution {
  const size = board.length;
  const clearedSet = new Set<string>();
  const clearedCells: GridCoord[] = [];
  const detonatedSet = new Set<string>(skipOriginKeys);
  const blasts: BlastEvent[] = [];
  let triggeredSpecialsCount = 0;

  let frontier: GridCoord[] = [];
  for (const cell of initialCells) {
    if (!inBounds(cell.row, cell.col, size)) continue;
    const k = coordKey(cell.row, cell.col);
    if (!clearedSet.has(k) && board[cell.row][cell.col]) {
      clearedSet.add(k);
      clearedCells.push(cell);
      frontier.push(cell);
    }
  }

  let wave = initialWave;
  while (frontier.length > 0) {
    const nextFrontier: GridCoord[] = [];

    for (const cell of frontier) {
      const key = coordKey(cell.row, cell.col);
      if (detonatedSet.has(key)) continue;
      const gem = board[cell.row][cell.col];
      if (!gem || gem.special === 'none') continue;

      detonatedSet.add(key);
      triggeredSpecialsCount++;

      let targets: GridCoord[] = [];
      let kind: BlastEvent['kind'] = 'flame';

      if (gem.special === 'flame') {
        kind = 'flame';
        targets = collect3x3(cell, 1, size);
      } else if (gem.special === 'star') {
        kind = 'star';
        targets = collectCross(cell, 0, size);
      } else if (gem.special === 'supernova') {
        kind = 'supernova';
        targets = collectCross(cell, 1, size);
      } else if (gem.special === 'hypercube') {
        // Hypercube caught in an explosion zaps the most abundant color on board
        kind = 'hypercube-color';
        const dominantColor = findMostAbundantColor(board, rng);
        targets = collectColor(board, dominantColor);
      }

      blasts.push({
        kind,
        origin: cell,
        color: gem.color,
        targets,
        wave,
      });

      for (const t of targets) {
        const tk = coordKey(t.row, t.col);
        if (!clearedSet.has(tk) && board[t.row][t.col]) {
          clearedSet.add(tk);
          clearedCells.push(t);
          nextFrontier.push(t);
        }
      }
    }

    frontier = nextFrontier;
    wave++;
  }

  return { clearedCells, blasts, triggeredSpecialsCount };
}

function findMostAbundantColor(board: BoardGrid, rng: RngFn): GemColor {
  const counts = new Array<number>(GEM_COLOR_COUNT).fill(0);
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const g = board[r][c];
      if (g && g.special !== 'hypercube') counts[g.color]++;
    }
  }
  let bestCount = -1;
  let bestColors: GemColor[] = [];
  for (let i = 0; i < GEM_COLOR_COUNT; i++) {
    if (counts[i] > bestCount) {
      bestCount = counts[i];
      bestColors = [i as GemColor];
    } else if (counts[i] === bestCount) {
      bestColors.push(i as GemColor);
    }
  }
  return bestColors[Math.floor(rng() * bestColors.length)] ?? 0;
}

/**
 * Drops existing gems downward to fill null holes and spawns fresh gems above row 0.
 * Mutates `board` in place and returns exact drop descriptors for spring animations.
 */
export function applyGravityAndRefill(
  board: BoardGrid,
  rng: RngFn = Math.random,
  nextId: () => number = nextGlobalGemId,
): GravityDrop[] {
  const size = board.length;
  const drops: GravityDrop[] = [];

  for (let c = 0; c < size; c++) {
    let writeRow = size - 1;
    for (let r = size - 1; r >= 0; r--) {
      const gem = board[r][c];
      if (gem) {
        if (r !== writeRow) {
          board[writeRow][c] = gem;
          board[r][c] = null;
          gem.row = writeRow;
          gem.col = c;
          drops.push({
            gemId: gem.id,
            fromRow: r,
            toRow: writeRow,
            col: c,
            isNew: false,
          });
        }
        writeRow--;
      }
    }

    const emptyCount = writeRow + 1;
    for (let r = writeRow; r >= 0; r--) {
      const newGem: Gem = {
        id: nextId(),
        color: randomGemColor(rng),
        special: 'none',
        row: r,
        col: c,
      };
      board[r][c] = newGem;
      drops.push({
        gemId: newGem.id,
        fromRow: r - emptyCount - 0.35,
        toRow: r,
        col: c,
        isNew: true,
      });
    }
  }

  return drops;
}

/**
 * Finds all legal adjacent swaps and scores them by strategic priority.
 */
export function findValidMoves(board: BoardGrid): MovePair[] {
  const size = board.length;
  const moves: MovePair[] = [];

  const testPair = (r1: number, c1: number, r2: number, c2: number) => {
    const g1 = board[r1][c1];
    const g2 = board[r2][c2];
    if (!g1 || !g2) return;

    if (isSpecialPairSwap(g1, g2)) {
      let priority = 90;
      if (g1.special === 'hypercube' && g2.special === 'hypercube') priority = 200;
      else if (g1.special === 'hypercube' || g2.special === 'hypercube') priority = 140;
      else priority = 110;
      moves.push({ a: { row: r1, col: c1 }, b: { row: r2, col: c2 }, priority });
      return;
    }

    if (g1.color === g2.color) return;

    // Fast in-place swap & restore
    board[r1][c1] = g2;
    board[r2][c2] = g1;
    const groups = findMatchGroups(board);
    board[r1][c1] = g1;
    board[r2][c2] = g2;

    if (groups.length > 0) {
      let priority = 0;
      for (const grp of groups) {
        priority += grp.cells.length * 10;
        if (grp.spawnSpecial === 'supernova') priority += 120;
        else if (grp.spawnSpecial === 'hypercube') priority += 90;
        else if (grp.spawnSpecial === 'star') priority += 55;
        else if (grp.spawnSpecial === 'flame') priority += 30;
      }
      moves.push({ a: { row: r1, col: c1 }, b: { row: r2, col: c2 }, priority });
    }
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (c + 1 < size) testPair(r, c, r, c + 1);
      if (r + 1 < size) testPair(r, c, r + 1, c);
    }
  }

  return moves.sort((m1, m2) => m2.priority - m1.priority);
}

export function pickBestHint(board: BoardGrid): MovePair | null {
  const moves = findValidMoves(board);
  return moves.length > 0 ? moves[0] : null;
}

/**
 * Reshuffles gem colors while keeping existing special gems intact (for Zen & Blitz modes).
 */
export function reshuffleBoard(board: BoardGrid, rng: RngFn = Math.random): BoardGrid {
  const size = board.length;
  const specials: Array<{ row: number; col: number; special: GemSpecial; id: number }> = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const g = board[r][c];
      if (g && g.special !== 'none') {
        specials.push({ row: r, col: c, special: g.special, id: g.id });
      }
    }
  }

  const fresh = createInitialBoard(rng, nextGlobalGemId, size);
  for (const sp of specials) {
    const cell = fresh[sp.row][sp.col];
    if (cell) {
      cell.special = sp.special;
      cell.id = sp.id;
    }
  }
  return fresh;
}

export function findRemainingSpecials(board: BoardGrid): GridCoord[] {
  const coords: GridCoord[] = [];
  for (let r = 0; r < board.length; r++) {
    for (let c = 0; c < board[r].length; c++) {
      const g = board[r][c];
      if (g && g.special !== 'none') {
        coords.push({ row: r, col: c });
      }
    }
  }
  return coords;
}

export function getLevelTargetScore(level: number, mode: GameMode): number {
  if (mode === 'blitz') return 2500 * level;
  if (mode === 'zen') return Math.round(1800 + (level - 1) * 1400);
  // Classic Bejeweled smooth exponential curve
  return Math.round(1500 + (level - 1) * 1250 + Math.pow(Math.max(0, level - 1), 1.45) * 450);
}

export function calculateMatchScore(params: {
  gemsCleared: number;
  cascade: number;
  level: number;
  multiplier: number;
  specialsCreated: number;
  specialsDetonated: number;
  speedBonus: number;
  blazingActive: boolean;
}): number {
  const {
    gemsCleared,
    cascade,
    level,
    multiplier,
    specialsCreated,
    specialsDetonated,
    speedBonus,
    blazingActive,
  } = params;

  const basePerGem = 50 + Math.min(level - 1, 10) * 10;
  const extraSizeBonus = gemsCleared > 3 ? (gemsCleared - 3) * 45 : 0;
  const specialBonus = specialsCreated * 150 + specialsDetonated * 220;
  const cascadeMult = Math.max(1, cascade);
  const blazingMult = blazingActive ? 1.5 : 1;

  const total =
    (gemsCleared * basePerGem + extraSizeBonus + specialBonus) *
      cascadeMult *
      Math.max(1, multiplier) *
      blazingMult +
    speedBonus;

  return Math.round(total / 10) * 10;
}

export function getCalloutForEvent(
  cascade: number,
  gemsCleared: number,
  hadHypercube: boolean,
  hadSupernova: boolean,
): string | null {
  if (hadSupernova) return 'SUPERNOVA!';
  if (cascade >= 7 || gemsCleared >= 28) return 'UNBELIEVABLE!';
  if (cascade === 6 || gemsCleared >= 22) return 'EXTRAORDINARY!';
  if (cascade === 5 || hadHypercube || gemsCleared >= 16) return 'SPECTACULAR!';
  if (cascade === 4 || gemsCleared >= 12) return 'AWESOME!';
  if (cascade === 3 || gemsCleared >= 9) return 'EXCELLENT!';
  if (cascade === 2 || gemsCleared >= 6) return 'GREAT!';
  if (gemsCleared >= 4) return 'GOOD!';
  return null;
}
