/* Campania: misiunile, recompensele, magazinul cartierului general și bonusurile lor.
   Aceleași reguli (recompense, XP, prețuri, condiții) sunt și pe server, în supabase/schema.sql
   (bag.camp_reward, bag.camp_xp, bag.camp_catalog). Dacă schimbi ceva aici, schimbă și acolo. */
import { mulberry32 } from './game/config.js';

/* ---------- recompense ---------- */
export const reward = level => 200 + 150 * level;
export function campXP(win, level, kills, heads) {
  const k = Math.min(Math.max(kills | 0, 0), 40), h = Math.min(Math.max(heads | 0, 0), k);
  if (win) {
    const lines = [{ k: 'xp.mission', v: { n: level }, xp: 150 + 25 * level }, { k: 'xp.kills', v: { n: k }, xp: 25 * k }];
    if (h) lines.push({ k: 'xp.heads', v: { n: h }, xp: 20 * h });
    return { lines, gain: Math.min(1000, 150 + 25 * level + 25 * k + 20 * h) };
  }
  const lines = [{ k: 'xp.attempt', v: {}, xp: 20 }, { k: 'xp.kills', v: { n: k }, xp: 15 * k }];
  if (h) lines.push({ k: 'xp.heads', v: { n: h }, xp: 10 * h });
  return { lines, gain: Math.min(300, 20 + 15 * k + 10 * h) };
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
  { id: 'sniper',    cost: 2400, req: ['range'] },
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
    medkits: 1 + (o('land') ? 1 : 0) + (o('infirmary') ? 2 : 0) + (o('jeep') ? 1 : 0),
    armor: (o('infirmary') ? 50 : 0) + (o('mg') ? 25 : 0),
    weapon: o('armory') ? 'rifle' : o('barracks') ? 'smg' : null,
    grenades: (o('armory') ? 2 : 0) + (o('jeep') ? 1 : 0) + (o('mg') ? 1 : 0),
    radio: o('radio'),
    strikes: (o('air') ? 1 : 0) + (o('heliport') ? 1 : 0),
    launcher: o('depot'),
    sniper: o('sniper'),
    dmg: 1 + (o('range') ? 0.15 : 0) + 0.03 * owned(items, 'marks'),
    hp: 100 + (o('bunker') ? 25 : 0) + 5 * owned(items, 'fitness')
  };
}

/* ---------- misiunile ----------
   obiective: elim (toți inamicii), intel (documente + extragere), sabotage (antene), bomb (bomba îngropată + tancul inamic),
   hvt (comandantul), turrets (turelele avanpostului), hold (ține poziția) */
const DESIGNED = [
  { size: 'mica',  objs: [{ t: 'elim', n: 10 }], diff: .4,  wp: ['pistol', 'pistol', 'smg'] },
  { size: 'mica',  objs: [{ t: 'elim', n: 15 }], diff: .48, wp: ['pistol', 'smg', 'shotgun'] },
  { size: 'mica',  objs: [{ t: 'intel' }], guards: 8, patrols: 4, diff: .55, wp: ['smg', 'shotgun', 'pistol'] },
  { size: 'medie', objs: [{ t: 'sabotage', n: 3 }], guards: 9, patrols: 4, diff: .62, wp: ['smg', 'shotgun', 'rifle'] },
  { size: 'medie', objs: [{ t: 'bomb' }], guards: 7, patrols: 6, diff: .68, wp: ['smg', 'rifle', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'hvt' }], guards: 8, patrols: 6, diff: .74, wp: ['rifle', 'smg', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'turrets' }], guards: 6, patrols: 5, diff: .8, wp: ['rifle', 'smg', 'sniper'] },
  { size: 'medie', objs: [{ t: 'hold', s: 120 }], guards: 0, patrols: 4, diff: .85, wp: ['rifle', 'smg', 'shotgun'] },
  { size: 'medie', objs: [{ t: 'elim', n: 20 }], diff: .9, wp: ['rifle', 'smg', 'shotgun', 'sniper'] },
  { size: 'mare',  objs: [{ t: 'turrets' }, { t: 'hvt' }], guards: 12, patrols: 8, diff: .95, wp: ['rifle', 'smg', 'sniper', 'shotgun'] }
];
const POOL = ['elim', 'intel', 'sabotage', 'bomb', 'hvt', 'turrets', 'hold'];
const BIOMES = ['summer', 'autumn', 'winter', 'desert'];

export function mission(level) {
  level = Math.max(1, level | 0);
  const R = mulberry32(level * 7919 + 13), biome = BIOMES[Math.floor(R() * 4)];
  let m;
  if (level <= DESIGNED.length) m = { ...DESIGNED[level - 1], objs: DESIGNED[level - 1].objs.map(o => ({ ...o })) };
  else {
    const k = level - DESIGNED.length, diff = Math.min(1.8, 1 + k * 0.04);
    const a = POOL[Math.floor(R() * POOL.length)], objs = [];
    const mk = t => t === 'elim' ? { t, n: Math.min(32, 16 + Math.floor(k)) } : t === 'sabotage' ? { t, n: Math.min(6, 3 + Math.floor(k / 6)) } : t === 'hold' ? { t, s: Math.min(240, 120 + k * 5) } : { t };
    objs.push(mk(a));
    if (a !== 'elim' && a !== 'hold' && R() < .45) { const rest = POOL.filter(x => x !== a && x !== 'elim' && x !== 'hold'); objs.push(mk(rest[Math.floor(R() * rest.length)])); }
    m = { size: R() < .55 ? 'medie' : 'mare', objs, diff, guards: Math.min(20, 7 + Math.floor(k * .5)), patrols: Math.min(10, 4 + Math.floor(k / 4)), wp: ['rifle', 'smg', 'shotgun', 'sniper', 'rifle'] };
  }
  // momentul zilei: misiunea 6 (comandantul) e noaptea, 8 la amurg; cele generate: 25% noapte, 20% amurg
  const tr = R(), tod = level === 6 ? 'night' : level === 8 ? 'dusk' : level <= DESIGNED.length ? 'day' : tr < .25 ? 'night' : tr < .45 ? 'dusk' : 'day';
  return { ...m, level, biome, tod, seed: level * 104729 + 7, guards: m.guards ?? 0, patrols: m.patrols ?? 0, designed: level <= DESIGNED.length };
}
export const DESIGNED_COUNT = DESIGNED.length;
