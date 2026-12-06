export type GameScreenState = 'TITLE' | 'INTRO' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type PlayerAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'land'
  | 'wall_run'
  | 'wall_jump'
  | 'slide'
  | 'punch'
  | 'kick'
  | 'aerial_attack'
  | 'dash_attack'
  | 'uppercut'
  | 'spin_sweep'
  | 'meteor_slam'
  | 'crescent_slash'
  | 'gravity_flip'
  | 'gravity_blast'
  | 'hurt'
  | 'dead';

export type AttackType =
  | 'light1'
  | 'light2'
  | 'light3'
  | 'heavy'
  | 'aerial'
  | 'dash'
  | 'uppercut'
  | 'spin_sweep'
  | 'meteor_slam'
  | 'crescent_slash'
  | 'gravity_blast';

export type EnemyKind = 'drone' | 'security' | 'enforcer' | 'glitch_hunter';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformStyle =
  | 'rooftop'
  | 'skybridge'
  | 'ceiling'
  | 'wall_tower'
  | 'gravity_block'
  | 'industrial'
  | 'hazard_laser';

export interface Platform extends Rect {
  id: string;
  style: PlatformStyle;
  wallRunnable?: boolean;
  neonColor?: string;
  billboardText?: string;
  // Moving or gravity-reactive platform properties
  baseX: number;
  baseY: number;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  phaseOffset?: number;
  // Gravity-reactive platform shifts smoothly between normalY and invertedY when gravity flips
  gravityShiftY?: number;
  currentShift?: number;
  prevX?: number;
  prevY?: number;
}

export interface Signpost {
  x: number;
  y: number;
  title: string;
  keyHint: string;
  description: string;
  inverted?: boolean;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  inverted?: boolean;
}

export interface Pickup {
  id: string;
  x: number;
  y: number;
  kind: 'core_shard' | 'health_cell';
  collected: boolean;
  bobPhase: number;
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  gravityDir: 1 | -1; // 1 = normal down, -1 = inverted up
  onGround: boolean;
  onWall: -1 | 0 | 1; // -1 wall on left, 1 wall on right
  wallRunTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  maxJumps: number;
  hp: number;
  maxHp: number;
  gravityEnergy: number;
  maxGravityEnergy: number;
  gravityFlipCooldown: number;
  dashTimer: number;
  dashCooldown: number;
  slideTimer: number;
  invulnTimer: number;
  landTimer: number;
  flipAnimTimer: number;
  // Combat state
  attackType: AttackType | null;
  attackTimer: number;
  attackDuration: number;
  attackHasHit: Set<string>;
  comboStep: number;
  comboWindowTimer: number;
  hitComboCount: number;
  hitComboResetTimer: number;
  // Visual animation state
  anim: PlayerAnimState;
  animTime: number;
  afterimages: Array<{
    x: number;
    y: number;
    facing: 1 | -1;
    gravityDir: 1 | -1;
    anim: PlayerAnimState;
    alpha: number;
    tint: string;
  }>;
  spawnX: number;
  spawnY: number;
  spawnGravity: 1 | -1;
}

export interface Enemy {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  gravityDir: 1 | -1;
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'hurt' | 'dead';
  stateTimer: number;
  attackCooldown: number;
  hitFlashTimer: number;
  deathTimer: number;
  animTime: number;
  hasDealtAttackDamage: boolean;
  baseY: number;
}

export interface BossState {
  active: boolean;
  defeated: boolean;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  pattern: 'idle' | 'barrage' | 'charge' | 'shockwave_jump' | 'gravity_pulse' | 'stunned';
  patternTimer: number;
  cooldownTimer: number;
  hitFlashTimer: number;
  animTime: number;
  arenaMinX: number;
  arenaMaxX: number;
  floorY: number;
  ceilingY: number;
  gravityFieldActive: boolean;
  gravityFieldTimer: number;
  deathTimer: number;
}

export interface Projectile {
  id: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  isShockwave?: boolean;
  gravityDir?: 1 | -1;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  outline?: boolean;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'spark' | 'square' | 'ring';
  gravityFactor?: number;
}

export interface ComicCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  rotation: number;
}

export interface LevelData {
  name: string;
  width: number;
  height: number;
  platforms: Platform[];
  signposts: Signpost[];
  checkpoints: Checkpoint[];
  pickups: Pickup[];
  enemies: Enemy[];
  bossSpawn: {
    x: number;
    y: number;
    arenaMinX: number;
    arenaMaxX: number;
    floorY: number;
    ceilingY: number;
  };
  portal: Rect;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  screenShake: boolean;
  showTouchControls: boolean;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  gravityEnergy: number;
  maxGravityEnergy: number;
  gravityDir: 1 | -1;
  comboCount: number;
  score: number;
  shardsCollected: number;
  totalShards: number;
  enemiesDefeated: number;
  elapsedTime: number;
  maxCombo: number;
  zoneTitle: string;
  boss: {
    active: boolean;
    defeated: boolean;
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2;
    gravityFieldActive: boolean;
  } | null;
  checkpointNotice: string | null;
}
