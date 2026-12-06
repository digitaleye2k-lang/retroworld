import { Checkpoint, Enemy, EnemyKind, LevelData, Pickup, Platform, Signpost } from './types';

function plat(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: Platform['style'],
  opts: Partial<Platform> = {}
): Platform {
  return {
    id,
    x,
    y,
    w,
    h,
    style,
    baseX: x,
    baseY: y,
    prevX: x,
    prevY: y,
    currentShift: 0,
    ...opts,
  };
}

function makeEnemy(
  id: string,
  kind: EnemyKind,
  x: number,
  surfaceY: number,
  patrolMinX: number,
  patrolMaxX: number,
  gravityDir: 1 | -1 = 1
): Enemy {
  const dims: Record<EnemyKind, { w: number; h: number; hp: number }> = {
    drone: { w: 42, h: 36, hp: 45 },
    security: { w: 38, h: 62, hp: 70 },
    enforcer: { w: 56, h: 78, hp: 145 },
    glitch_hunter: { w: 40, h: 58, hp: 90 },
  };
  const d = dims[kind];
  const y = kind === 'drone' ? surfaceY : gravityDir === 1 ? surfaceY - d.h : surfaceY;
  return {
    id,
    kind,
    x,
    y,
    w: d.w,
    h: d.h,
    vx: kind === 'drone' ? 60 : 75,
    vy: 0,
    facing: -1,
    gravityDir,
    hp: d.hp,
    maxHp: d.hp,
    patrolMinX,
    patrolMaxX,
    state: 'patrol',
    stateTimer: 0,
    attackCooldown: 0.6 + Math.random() * 0.6,
    hitFlashTimer: 0,
    deathTimer: 0,
    animTime: Math.random() * 10,
    hasDealtAttackDamage: false,
    baseY: y,
  };
}

export function createLevel1(): LevelData {
  const platforms: Platform[] = [
    // =========================================================
    // ZONE 1: ROOFTOP AWAKENING (0 - 1550)
    // =========================================================
    plat('z1_start_roof', -80, 560, 740, 260, 'rooftop', { neonColor: '#22d3ee', billboardText: 'SECTOR 07' }),
    plat('z1_step_bridge', 760, 510, 240, 32, 'skybridge', { neonColor: '#f43f8e' }),
    plat('z1_high_deck', 1090, 440, 390, 360, 'rooftop', { neonColor: '#22d3ee', billboardText: 'KAI COURIER' }),
    // Bonus upper catwalk reachable with Double Jump
    plat('z1_bonus_upper', 940, 310, 210, 24, 'skybridge', { neonColor: '#a855f7' }),

    // =========================================================
    // ZONE 2: SKYSCRAPER ALLEY & WALL-RUN SHAFTS (1550 - 3200)
    // =========================================================
    plat('z2_floor_a', 1590, 540, 360, 280, 'rooftop', { neonColor: '#f43f8e' }),
    // Tall wall-runnable tower 1
    plat('z2_wall_tower_1', 2010, 250, 90, 420, 'wall_tower', {
      wallRunnable: true,
      neonColor: '#22d3ee',
      billboardText: 'VANTEX',
    }),
    // Elevated landing deck after wall jump
    plat('z2_mid_deck', 2160, 320, 330, 36, 'skybridge', { neonColor: '#a855f7' }),
    // Lower recovery safety bridge beneath tower shaft
    plat('z2_low_safety', 1970, 620, 610, 180, 'industrial', { neonColor: '#6366f1' }),
    plat('z2_recovery_step', 2380, 470, 130, 26, 'skybridge', { neonColor: '#22d3ee' }),

    // Twin wall-jump chimney
    plat('z2_chute_left', 2580, 180, 72, 340, 'wall_tower', { wallRunnable: true, neonColor: '#f43f8e' }),
    plat('z2_chute_right', 2790, 130, 72, 400, 'wall_tower', { wallRunnable: true, neonColor: '#22d3ee' }),
    plat('z2_chute_base', 2580, 600, 350, 200, 'rooftop', { neonColor: '#22d3ee' }),
    // Upper exit rooftop from chimney
    plat('z2_exit_roof', 2862, 260, 410, 540, 'rooftop', { neonColor: '#a855f7', billboardText: 'RIFT ZONE' }),

    // =========================================================
    // ZONE 3: GRAVITY FRACTURE SECTOR (3200 - 5450)
    // =========================================================
    // Continuous upper ceiling canopies so gravity flip feels awesome & fair
    plat('z3_ceiling_1', 3180, 70, 1180, 62, 'ceiling', { neonColor: '#22d3ee', billboardText: 'INVERT SKYWAY' }),
    plat('z3_floor_1', 3320, 540, 480, 260, 'industrial', { neonColor: '#f43f8e' }),
    // Laser barrier on floor forcing Kai to flip up to the ceiling
    plat('z3_laser_1', 3820, 515, 210, 26, 'hazard_laser', { neonColor: '#fb7185' }),
    plat('z3_floor_2', 4050, 540, 360, 260, 'industrial', { neonColor: '#22d3ee' }),

    // Gravity-reactive floating block that rises/lowers when gravity flips!
    plat('z3_grav_block_1', 4470, 430, 180, 34, 'gravity_block', {
      neonColor: '#22d3ee',
      gravityShiftY: -220,
    }),

    // Second ceiling & lower abyss gap
    plat('z3_ceiling_2', 4430, 70, 960, 62, 'ceiling', { neonColor: '#f43f8e' }),
    plat('z3_ceiling_obstacle', 4850, 132, 65, 110, 'wall_tower', { wallRunnable: true, neonColor: '#a855f7' }),
    plat('z3_floor_3', 4740, 520, 680, 280, 'rooftop', { neonColor: '#22d3ee', billboardText: 'TRANSIT 09' }),

    // =========================================================
    // ZONE 4: VANTEX COMBAT GAUNTLET & PARKOUR (5450 - 7500)
    // =========================================================
    plat('z4_arena_deck', 5480, 520, 640, 280, 'rooftop', { neonColor: '#f43f8e', billboardText: 'VANTEX LABS' }),
    plat('z4_upper_catwalk', 5580, 300, 440, 26, 'skybridge', { neonColor: '#22d3ee' }),

    // Moving horizontal sky-tram
    plat('z4_moving_tram', 6210, 460, 190, 28, 'skybridge', {
      neonColor: '#a855f7',
      moveAxis: 'x',
      moveRange: 130,
      moveSpeed: 1.5,
    }),

    // Wall-run canyon with inverted ceiling shortcut
    plat('z4_parkour_wall', 6570, 220, 76, 380, 'wall_tower', { wallRunnable: true, neonColor: '#22d3ee' }),
    plat('z4_parkour_ceiling', 6480, 70, 680, 55, 'ceiling', { neonColor: '#f43f8e' }),
    plat('z4_parkour_mid', 6720, 460, 320, 34, 'skybridge', { neonColor: '#22d3ee' }),
    plat('z4_checkpoint_roof', 7110, 500, 460, 300, 'rooftop', { neonColor: '#22d3ee', billboardText: 'SPIRE GATE' }),

    // =========================================================
    // ZONE 5: THE SENTINEL ARENA (7570 - 8920)
    // =========================================================
    plat('z5_boss_floor', 7570, 560, 1380, 260, 'industrial', { neonColor: '#f43f8e', billboardText: 'VANTEX CORE' }),
    // Arena left & right wall-run pillars
    plat('z5_pillar_left', 7570, 130, 48, 430, 'wall_tower', { wallRunnable: true, neonColor: '#22d3ee' }),
    plat('z5_pillar_right', 8902, 130, 48, 430, 'wall_tower', { wallRunnable: true, neonColor: '#f43f8e' }),
    // Arena ceiling skyways for dodging ground shockwaves & attacking Sentinel from above!
    plat('z5_boss_ceiling_l', 7620, 82, 460, 52, 'ceiling', { neonColor: '#22d3ee' }),
    plat('z5_boss_ceiling_r', 8420, 82, 480, 52, 'ceiling', { neonColor: '#22d3ee' }),
    plat('z5_boss_mid_bridge_l', 7760, 370, 210, 24, 'skybridge', { neonColor: '#a855f7' }),
    plat('z5_boss_mid_bridge_r', 8530, 370, 210, 24, 'skybridge', { neonColor: '#a855f7' }),
    // Gravity-reactive central platform inside boss arena
    plat('z5_boss_center_grav', 8150, 410, 210, 26, 'gravity_block', {
      neonColor: '#22d3ee',
      gravityShiftY: -180,
    }),
  ];

  const signposts: Signpost[] = [
    {
      x: 110,
      y: 560,
      title: 'COURIER BASICS',
      keyHint: 'A / D + SPACE',
      description: 'Run & Jump. Press SPACE twice to Double Jump.',
    },
    {
      x: 520,
      y: 560,
      title: 'PHASE DASH',
      keyHint: 'SHIFT',
      description: 'Dash across wide gaps & dodge attacks.',
    },
    {
      x: 1680,
      y: 540,
      title: 'WALL RUNNER',
      keyHint: 'WALL + UP / SPACE',
      description: 'Hold toward cyan walls to wall-run, SPACE to leap off.',
    },
    {
      x: 2940,
      y: 260,
      title: 'COMBAT CORE',
      keyHint: 'J / K / L / F',
      description: 'J Combo · K Kick · W+J Uppercut · S+K Slam · L Slash.',
    },
    {
      x: 3440,
      y: 540,
      title: 'GRAVITY CORE',
      keyHint: 'PRESS E',
      description: 'Flip gravity to walk on ceilings & bypass hazards!',
    },
  ];

  const checkpoints: Checkpoint[] = [
    { id: 'cp_1', x: 1260, y: 440, activated: false },
    { id: 'cp_2', x: 2930, y: 260, activated: false },
    { id: 'cp_3', x: 5150, y: 520, activated: false },
    { id: 'cp_4', x: 7330, y: 500, activated: false },
  ];

  const pickups: Pickup[] = [
    // Zone 1 shards
    { id: 'pk_1', x: 420, y: 510, kind: 'core_shard', collected: false, bobPhase: 0.2 },
    { id: 'pk_2', x: 880, y: 450, kind: 'core_shard', collected: false, bobPhase: 1.0 },
    { id: 'pk_3', x: 1030, y: 255, kind: 'core_shard', collected: false, bobPhase: 1.8 },
    // Zone 2 shards
    { id: 'pk_4', x: 1760, y: 485, kind: 'core_shard', collected: false, bobPhase: 2.3 },
    { id: 'pk_5', x: 2290, y: 265, kind: 'core_shard', collected: false, bobPhase: 0.7 },
    { id: 'pk_6', x: 2685, y: 340, kind: 'core_shard', collected: false, bobPhase: 1.5 },
    { id: 'pk_hp_1', x: 2980, y: 215, kind: 'health_cell', collected: false, bobPhase: 0.4 },
    // Zone 3 inverted shards
    { id: 'pk_7', x: 3860, y: 185, kind: 'core_shard', collected: false, bobPhase: 2.0 },
    { id: 'pk_8', x: 3940, y: 185, kind: 'core_shard', collected: false, bobPhase: 2.6 },
    { id: 'pk_9', x: 4560, y: 190, kind: 'core_shard', collected: false, bobPhase: 0.9 },
    { id: 'pk_hp_2', x: 5220, y: 470, kind: 'health_cell', collected: false, bobPhase: 1.2 },
    // Zone 4 shards & heal before boss
    { id: 'pk_10', x: 5790, y: 250, kind: 'core_shard', collected: false, bobPhase: 1.4 },
    { id: 'pk_11', x: 6320, y: 390, kind: 'core_shard', collected: false, bobPhase: 2.2 },
    { id: 'pk_12', x: 6880, y: 405, kind: 'core_shard', collected: false, bobPhase: 0.5 },
    { id: 'pk_hp_3', x: 7420, y: 450, kind: 'health_cell', collected: false, bobPhase: 1.7 },
  ];

  const enemies: Enemy[] = [
    // Zone 1-2 intro combat
    makeEnemy('e_sec_1', 'security', 1360, 440, 1140, 1440),
    makeEnemy('e_drone_1', 'drone', 1770, 390, 1620, 1930),
    makeEnemy('e_sec_2', 'security', 2350, 320, 2180, 2450),
    makeEnemy('e_drone_2', 'drone', 3100, 140, 2940, 3230),

    // Zone 3 gravity fracture enemies (some on ceiling!)
    makeEnemy('e_sec_3', 'security', 3640, 540, 3400, 3760),
    makeEnemy('e_glitch_1', 'glitch_hunter', 3980, 132, 3720, 4280, -1),
    makeEnemy('e_drone_3', 'drone', 4220, 340, 4050, 4390),
    makeEnemy('e_sec_4', 'security', 5020, 520, 4790, 5350),

    // Zone 4 VANTEX combat gauntlet
    makeEnemy('e_sec_5', 'security', 5720, 520, 5520, 6060),
    makeEnemy('e_enforcer_1', 'enforcer', 5950, 520, 5600, 6070),
    makeEnemy('e_drone_4', 'drone', 5800, 190, 5600, 6000),
    makeEnemy('e_glitch_2', 'glitch_hunter', 6880, 460, 6730, 7010),
    makeEnemy('e_drone_5', 'drone', 7010, 240, 6750, 7150),
  ];

  return {
    name: 'LEVEL 01: THE NEON DISTRICT',
    width: 9050,
    height: 760,
    platforms,
    signposts,
    checkpoints,
    pickups,
    enemies,
    bossSpawn: {
      x: 8480,
      y: 560 - 156,
      arenaMinX: 7620,
      arenaMaxX: 8890,
      floorY: 560,
      ceilingY: 134,
    },
    portal: {
      x: 8740,
      y: 410,
      w: 76,
      h: 150,
    },
  };
}
