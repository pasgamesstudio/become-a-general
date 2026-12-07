/* Campania: misiunile, recompensele, magazinul cartierului general și bonusurile lor.
   Aceleași reguli (recompense, XP, prețuri, condiții) sunt și pe server, în supabase/schema.sql
   (bag.camp_reward, bag.camp_xp, bag.camp_catalog). Dacă schimbi ceva aici, schimbă și acolo. */
import { mulberry32 } from './game/config.js';

/* ---------- recompense ---------- */
export const reward = level => 200 + 150 * level;
export function campXP(win, level, kills) {
  const k = Math.min(Math.max(kills | 0, 0), 40);
  if (win) {
    const lines = [{ k: 'xp.mission', v: { n: level }, xp: 150 + 25 * level }, { k: 'xp.kills', v: { n: k }, xp: 25 * k }];
    return { lines, gain: Math.min(1000, 150 + 25 * level + 25 * k) };
  }
  const lines = [{ k: 'xp.attempt', v: {}, xp: 20 }, { k: 'xp.kills', v: { n: k }, xp: 15 * k }];
  return { lines, gain: Math.min(300, 20 + 15 * k) };
}

/* ---------- magazinul ----------
   req = ce trebuie cumpărat înainte; rep = se poate cumpăra la nesfârșit (prețul crește de 1,5 ori la fiecare nivel) */
export const CATALOG = [
  { id: 'land',      cost: 300,  req: [] },
  { id: 'jeep',      cost: 800,  req: ['land'] },
  { id: 'barracks',  cost: 1500, req: ['jeep'] },
  { id: 'radio',     cost: 1200, req: ['barracks'] },
  { id: 'infirmary', cost: 1600, req: ['barracks'] },
  { id: 'armory',    cost: 2200, req: ['barracks'] },
  { id: 'mg',        cost: 2800, req: ['armory'] },
  { id: 'range',     cost: 3000, req: ['armory'] },
  { id: 'air',       cost: 3500, req: ['radio'] },
  { id: 'bunker',    cost: 4500, req: ['infirmary'] },
  { id: 'depot',     cost: 5000, req: ['range'] },
  { id: 'heliport',  cost: 7000, req: ['air'] },
  { id: 'fitness',   cost: 2000, req: ['bunker'], rep: true },
  { id: 'marks',     cost: 2500, req: ['range'],  rep: true }
];
export const ITEM = Object.fromEntries(CATALOG.map(c => [c.id, c]));
export const owned = (items, id) => (items && items[id]) | 0;
export const price = (items, id) => { const c = ITEM[id]; return c.rep ? Math.round(c.cost * Math.pow(1.5, owned(items, id))) : c.cost; };
/* stare: owned | locked | ok | money */
export function itemState(camp, id) {
  const c = ITEM[id], it = camp.items || {};
  if (!c.rep && owned(it, id)) return 'owned';
  if (!c.req.every(r => owned(it, r))) return 'locked';
  return camp.money >= price(it, id) ? 'ok' : 'money';
}

/* ce primește soldatul în misiune din ce a cumpărat */
export function bonuses(items = {}) {
  const o = id => owned(items, id) > 0;
  return {
    medkits: (o('land') ? 1 : 0) + (o('infirmary') ? 2 : 0),
    armor: o('infirmary') ? 50 : 0,
    weapon: o('armory') ? 'rifle' : o('barracks') ? 'smg' : null,
    grenades: o('armory') ? 2 : 0,
    jeep: o('jeep'), mg: o('mg'), radio: o('radio'),
    strikes: (o('air') ? 1 : 0) + (o('heliport') ? 1 : 0),
    launcher: o('depot'),
    dmg: 1 + (o('range') ? 0.15 : 0) + 0.03 * owned(items, 'marks'),
    hp: 100 + (o('bunker') ? 25 : 0) + 5 * owned(items, 'fitness')
  };
}

/* ---------- misiunile ----------
   obiective: elim (toți inamicii), intel (documente + extragere), sabotage (antene), bomb (bomba îngropată + tancul inamic),
   hvt (comandantul), turrets (turelele avanpostului), hold (ține poziția) */
const DESIGNED = [
  { size: 'mica',  objs: [{ t: 'elim', n: 10 }], diff: .6,  wp: ['pistol', 'pistol', 'smg'] },
  { size: 'mica',  objs: [{ t: 'elim', n: 15 }], diff: .75, wp: ['pistol', 'smg', 'shotgun'] },
  { size: 'mica',  objs: [{ t: 'intel' }], guards: 8, patrols: 4, diff: .8, wp: ['smg', 'shotgun', 'pistol'] },
  { size: 'medie', objs: [{ t: 'sabotage', n: 3 }], guards: 9, patrols: 4, diff: .9, wp: ['smg', 'shotgun', 'rifle'] },
  { size: 'medie', objs: [{ t: 'bomb' }], guards: 7, patrols: 6, diff: 1, wp: ['smg', 'rifle', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'hvt' }], guards: 8, patrols: 6, diff: 1.05, wp: ['rifle', 'smg', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'turrets' }], guards: 6, patrols: 5, diff: 1.1, wp: ['rifle', 'smg', 'sniper'] },
  { size: 'medie', objs: [{ t: 'hold', s: 120 }], guards: 0, patrols: 4, diff: 1.15, wp: ['rifle', 'smg', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'elim', n: 20 }], diff: 1.2, wp: ['rifle', 'smg', 'shotgun', 'sniper'] },
  { size: 'mare',  objs: [{ t: 'turrets' }, { t: 'hvt' }], guards: 12, patrols: 8, diff: 1.3, wp: ['rifle', 'smg', 'sniper', 'shotgun'] }
];
const POOL = ['elim', 'intel', 'sabotage', 'bomb', 'hvt', 'turrets', 'hold'];
const BIOMES = ['summer', 'autumn', 'winter', 'desert'];

export function mission(level) {
  level = Math.max(1, level | 0);
  const R = mulberry32(level * 7919 + 13), biome = BIOMES[Math.floor(R() * 4)];
  let m;
  if (level <= DESIGNED.length) m = { ...DESIGNED[level - 1], objs: DESIGNED[level - 1].objs.map(o => ({ ...o })) };
  else {
    const k = level - DESIGNED.length, diff = Math.min(2.2, 1.3 + k * 0.05);
    const a = POOL[Math.floor(R() * POOL.length)], objs = [];
    const mk = t => t === 'elim' ? { t, n: Math.min(40, 18 + Math.floor(k * 1.2)) } : t === 'sabotage' ? { t, n: Math.min(6, 3 + Math.floor(k / 6)) } : t === 'hold' ? { t, s: Math.min(240, 120 + k * 5) } : { t };
    objs.push(mk(a));
    if (a !== 'elim' && a !== 'hold' && R() < .45) { const rest = POOL.filter(x => x !== a && x !== 'elim' && x !== 'hold'); objs.push(mk(rest[Math.floor(R() * rest.length)])); }
    m = { size: R() < .55 ? 'medie' : 'mare', objs, diff, guards: Math.min(24, 8 + Math.floor(k * .6)), patrols: Math.min(14, 6 + Math.floor(k / 3)), wp: ['rifle', 'smg', 'shotgun', 'sniper', 'rifle'] };
  }
  return { ...m, level, biome, seed: level * 104729 + 7, guards: m.guards ?? 0, patrols: m.patrols ?? 0, designed: level <= DESIGNED.length };
}
export const DESIGNED_COUNT = DESIGNED.length;
