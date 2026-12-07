/**
 * Core Resonance: permanent unlocks for Kai, rooted in his origin as a Sector 07
 * rooftop courier whose wrist bonded with a stolen VANTEX dimensional gravity core.
 * Progress is saved on the device and carries across every run.
 */
export interface UnlockDef {
  id: 'stride' | 'satchel' | 'reserve' | 'riftstep' | 'flow' | 'resonance';
  name: string;
  origin: string;
  effect: string;
  need: { shards?: number; bossDefeats?: number; clears?: number };
}

export const UNLOCKS: UnlockDef[] = [
  { id: 'stride', name: "COURIER'S STRIDE", origin: 'Years of sprinting Sector 07 rooftops to beat delivery deadlines.', effect: '+12% run speed', need: { shards: 4 } },
  { id: 'satchel', name: 'DELIVERY SATCHEL', origin: 'His battered courier bag always has room for one more med-cell.', effect: '+25 max health', need: { shards: 10 } },
  { id: 'reserve', name: 'CORE RESERVE', origin: 'The stolen gravity core learns to hold more charge in Kai’s wrist.', effect: '+30% gravity energy and faster recharge', need: { shards: 18 } },
  { id: 'riftstep', name: 'RIFT STEP', origin: 'The core lets Kai push off the air itself, like a rooftop that isn’t there.', effect: 'Triple jump', need: { shards: 26 } },
  { id: 'flow', name: 'PARKOUR FLOW', origin: 'Courier shortcuts become pure instinct.', effect: 'Dash recharges 40% faster', need: { clears: 1 } },
  { id: 'resonance', name: 'DIMENSIONAL RESONANCE', origin: 'After shattering the Sentinel, the core hums in tune with the rift.', effect: '+25% damage on every attack', need: { bossDefeats: 1 } },
];

export interface Progress { totalShards: number; bossDefeats: number; clears: number; unlocked: string[] }
const KEY = 'neonrunner_progress_v1';

export function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && typeof p === 'object') {
      return { totalShards: +p.totalShards || 0, bossDefeats: +p.bossDefeats || 0, clears: +p.clears || 0, unlocked: Array.isArray(p.unlocked) ? p.unlocked : [] };
    }
  } catch { /* storage blocked */ }
  return { totalShards: 0, bossDefeats: 0, clears: 0, unlocked: [] };
}

function save(p: Progress) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

export function isMet(u: UnlockDef, p: Progress): boolean {
  return (u.need.shards == null || p.totalShards >= u.need.shards)
    && (u.need.bossDefeats == null || p.bossDefeats >= u.need.bossDefeats)
    && (u.need.clears == null || p.clears >= u.need.clears);
}

/** Record progress; returns any unlocks earned by this change. */
export function recordProgress(delta: { shards?: number; bossDefeats?: number; clears?: number }): UnlockDef[] {
  const p = loadProgress();
  p.totalShards += delta.shards || 0;
  p.bossDefeats += delta.bossDefeats || 0;
  p.clears += delta.clears || 0;
  const fresh = UNLOCKS.filter((u) => !p.unlocked.includes(u.id) && isMet(u, p));
  fresh.forEach((u) => p.unlocked.push(u.id));
  save(p);
  return fresh;
}

export interface Mods { speed: number; hpBonus: number; gravMax: number; gravRegen: number; maxJumps: number; dashCd: number; dmg: number }

export function currentMods(): Mods {
  const p = loadProgress();
  const has = (id: UnlockDef['id']) => p.unlocked.includes(id);
  return {
    speed: has('stride') ? 1.12 : 1,
    hpBonus: has('satchel') ? 25 : 0,
    gravMax: has('reserve') ? 1.3 : 1,
    gravRegen: has('reserve') ? 1.35 : 1,
    maxJumps: has('riftstep') ? 3 : 2,
    dashCd: has('flow') ? 0.6 : 1,
    dmg: has('resonance') ? 1.25 : 1,
  };
}

export function progressText(u: UnlockDef, p: Progress): string {
  if (u.need.shards != null) return `${Math.min(p.totalShards, u.need.shards)} / ${u.need.shards} core shards`;
  if (u.need.bossDefeats != null) return `Defeat the Sentinel (${Math.min(p.bossDefeats, u.need.bossDefeats)}/${u.need.bossDefeats})`;
  if (u.need.clears != null) return `Clear the Neon District (${Math.min(p.clears, u.need.clears)}/${u.need.clears})`;
  return '';
}
