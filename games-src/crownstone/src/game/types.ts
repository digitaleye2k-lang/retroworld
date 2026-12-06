export const BOARD_SIZE = 8;
export const GEM_COLOR_COUNT = 7;

export type GemColor = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type GemSpecial = 'none' | 'flame' | 'star' | 'hypercube' | 'supernova';

export type GameMode = 'classic' | 'blitz' | 'zen';

export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOverReason = 'no-moves' | 'time-up';

export interface GridCoord {
  row: number;
  col: number;
}

export interface Gem {
  id: number;
  color: GemColor;
  special: GemSpecial;
  /** Row in logical grid (0 = top) */
  row: number;
  /** Col in logical grid (0 = left) */
  col: number;
  /** Optional Blitz multiplier value (1 normally, 2..8 on special bonus gems) */
  multiplier?: number;
}

export type BoardGrid = (Gem | null)[][];

export interface MovePair {
  a: GridCoord;
  b: GridCoord;
  priority: number;
}

export interface MatchGroup {
  color: GemColor;
  cells: GridCoord[];
  maxHorizontal: number;
  maxVertical: number;
  isIntersection: boolean;
  spawnSpecial: GemSpecial;
  spawnAt: GridCoord | null;
}

export type BlastKind =
  | 'match'
  | 'flame'
  | 'flame-mega'
  | 'star'
  | 'star-double'
  | 'supernova'
  | 'hypercube-color'
  | 'hypercube-all'
  | 'hypercube-convert'
  | 'blazing-splash';

export interface BlastEvent {
  kind: BlastKind;
  origin: GridCoord;
  color: GemColor;
  targets: GridCoord[];
  /** For hypercube-convert: specials created before firing */
  convertTo?: 'flame' | 'star';
  wave: number;
}

export interface GravityDrop {
  gemId: number;
  fromRow: number;
  toRow: number;
  col: number;
  isNew: boolean;
}

export interface GemPalette {
  id: GemColor;
  name: string;
  cut: string;
  deep: string;
  dark: string;
  mid: string;
  bright: string;
  highlight: string;
  spark: string;
  glowRgba: string;
}

export const GEM_PALETTES: readonly GemPalette[] = [
  {
    id: 0,
    name: 'Ruby',
    cut: 'Princess Square',
    deep: '#450410',
    dark: '#88081e',
    mid: '#cc102f',
    bright: '#ef2b48',
    highlight: '#ffd6dd',
    spark: '#ff667e',
    glowRgba: 'rgba(220, 20, 60, 0.58)',
  },
  {
    id: 1,
    name: 'Sapphire',
    cut: 'Royal Teardrop',
    deep: '#0b1c54',
    dark: '#163c9e',
    mid: '#2563eb',
    bright: '#59a6ff',
    highlight: '#dcf2ff',
    spark: '#7cc4ff',
    glowRgba: 'rgba(59, 130, 246, 0.55)',
  },
  {
    id: 2,
    name: 'Emerald',
    cut: 'Octagon Step',
    deep: '#033223',
    dark: '#066d4a',
    mid: '#10b981',
    bright: '#4be3a9',
    highlight: '#d4ffef',
    spark: '#6ee7b7',
    glowRgba: 'rgba(16, 185, 129, 0.55)',
  },
  {
    id: 3,
    name: 'Topaz',
    cut: 'Marquise Diamond',
    deep: '#572f03',
    dark: '#a86008',
    mid: '#f59e0b',
    bright: '#fcd34d',
    highlight: '#fff9d6',
    spark: '#fde68a',
    glowRgba: 'rgba(245, 158, 11, 0.58)',
  },
  {
    id: 4,
    name: 'Amethyst',
    cut: 'Trillion Crown',
    deep: '#2d0b4f',
    dark: '#6b1fa8',
    mid: '#a855f7',
    bright: '#d38eff',
    highlight: '#f5e6ff',
    spark: '#e0aaff',
    glowRgba: 'rgba(168, 85, 247, 0.55)',
  },
  {
    id: 5,
    name: 'Diamond',
    cut: 'Brilliant Round',
    deep: '#2c384a',
    dark: '#6f829c',
    mid: '#cfdce9',
    bright: '#f4f9ff',
    highlight: '#ffffff',
    spark: '#e0f2fe',
    glowRgba: 'rgba(226, 240, 255, 0.65)',
  },
  {
    id: 6,
    name: 'Citrine',
    cut: 'Imperial Hexagon',
    deep: '#531b04',
    dark: '#a93a09',
    mid: '#f97316',
    bright: '#ffaa55',
    highlight: '#ffedd5',
    spark: '#fdba74',
    glowRgba: 'rgba(249, 115, 22, 0.56)',
  },
] as const;

export interface ModeDefinition {
  id: GameMode;
  label: string;
  summary: string;
  durationSec: number | null;
  autoReshuffle: boolean;
}

export const MODE_DEFINITIONS: Record<GameMode, ModeDefinition> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    summary: 'Ascend realms until no legal moves remain',
    durationSec: null,
    autoReshuffle: false,
  },
  blitz: {
    id: 'blitz',
    label: 'Blitz',
    summary: '60-second rush with speed chains and Last Hurrah',
    durationSec: 60,
    autoReshuffle: true,
  },
  zen: {
    id: 'zen',
    label: 'Zen',
    summary: 'Endless restorative play with automatic reshuffles',
    durationSec: null,
    autoReshuffle: true,
  },
};

export interface RealmTheme {
  id: string;
  name: string;
  imageUrl: string;
  accentHex: string;
  fallbackGradient: string;
  /** Slight overscan scale to eliminate edge framing seams on wide viewports */
  imageScaleClass: string;
}

export const TITLE_BACKDROP_URL = './src/assets/images/title_bg_1796573007479.jpg';

export const REALM_THEMES: readonly RealmTheme[] = [
  {
    id: 'obsidian',
    name: 'Obsidian Observatory',
    imageUrl: './src/assets/images/realm_obsidian_1796573009601.jpg',
    accentHex: '#dfb867',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, #161d31 0%, #090c14 70%, #05070c 100%)',
    imageScaleClass: 'scale-[1.03]',
  },
  {
    id: 'emerald',
    name: 'Sunken Jade Sanctuary',
    imageUrl: './src/assets/images/realm_emerald_1796573010678.jpg',
    accentHex: '#5eead4',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, #0c2623 0%, #061211 70%, #030908 100%)',
    imageScaleClass: 'scale-[1.24]',
  },
  {
    id: 'imperial',
    name: 'Imperial Garnet Dome',
    imageUrl: './src/assets/images/realm_imperial_1796573011046.jpg',
    accentHex: '#f5b96b',
    fallbackGradient: 'radial-gradient(circle at 50% 45%, #2b1018 0%, #14070b 70%, #090305 100%)',
    imageScaleClass: 'scale-[1.04]',
  },
] as const;

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  bestScore: number;
  level: number;
  levelProgress: number; // 0..1
  levelScore: number;
  levelTarget: number;
  timeRemaining: number; // seconds, used in blitz
  multiplier: number; // 1..8
  cascade: number;
  maxCascade: number;
  gemsCleared: number;
  specialsCreated: number;
  speedStreak: number; // 0..10
  blazingActive: boolean;
  lastHurrah: boolean;
  realmIndex: number;
  realmName: string;
  hintAvailable: boolean;
  activeHint: { a: GridCoord; b: GridCoord } | null;
  movesMade: number;
  isBusy: boolean;
}

export interface RunSummary {
  mode: GameMode;
  reason: GameOverReason;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  level: number;
  maxCascade: number;
  gemsCleared: number;
  specialsCreated: number;
  movesMade: number;
  realmName: string;
}

export interface AudioState {
  muted: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
}

export const BEST_SCORE_STORAGE_KEY = 'crownstone_best_scores_v1';
export const AUDIO_STORAGE_KEY = 'crownstone_audio_prefs_v1';
