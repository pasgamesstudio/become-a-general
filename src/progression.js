/* Grade, XP și penalizări. Aceleași reguli sunt scrise și în supabase/schema.sql:
   pe server, funcția submit_match recalculează XP-ul, iar valoarea serverului e cea care contează. */
import { getLang } from './i18n.js';

export const RANKS = [
  { xp: 0,      ro: 'Soldat',             en: 'Private' },
  { xp: 500,    ro: 'Fruntaș',            en: 'Private First Class' },
  { xp: 1500,   ro: 'Caporal',            en: 'Corporal' },
  { xp: 3500,   ro: 'Sergent',            en: 'Sergeant' },
  { xp: 6500,   ro: 'Sergent major',      en: 'Staff Sergeant' },
  { xp: 11000,  ro: 'Plutonier',          en: 'Sergeant First Class' },
  { xp: 17000,  ro: 'Plutonier major',    en: 'Master Sergeant' },
  { xp: 25000,  ro: 'Plutonier adjutant', en: 'Sergeant Major' },
  { xp: 35000,  ro: 'Sublocotenent',      en: 'Second Lieutenant' },
  { xp: 47500,  ro: 'Locotenent',         en: 'First Lieutenant' },
  { xp: 62500,  ro: 'Căpitan',            en: 'Captain' },
  { xp: 80000,  ro: 'Maior',              en: 'Major' },
  { xp: 100000, ro: 'Locotenent-colonel', en: 'Lieutenant Colonel' },
  { xp: 125000, ro: 'Colonel',            en: 'Colonel' },
  { xp: 155000, ro: 'General de brigadă', en: 'Brigadier General' },
  { xp: 187500, ro: 'General-maior',      en: 'Major General' },
  { xp: 220000, ro: 'General-locotenent', en: 'Lieutenant General' },
  { xp: 250000, ro: 'General',            en: 'General' }
];
export const GENERAL = RANKS.length - 1;
export const STAR_XP = 50000, MAX_STARS = 5, MATCH_CAP = 1000;

export function rankIndex(xp) { let i = 0; while (i < GENERAL && xp >= RANKS[i + 1].xp) i++; return i; }
export function stars(xp) { return xp < RANKS[GENERAL].xp ? 0 : Math.min(MAX_STARS, Math.floor((xp - RANKS[GENERAL].xp) / STAR_XP)); }
export function rankName(idx, st = 0) { const n = RANKS[idx][getLang()]; return st ? n + ' ' + '★'.repeat(st) : n; }

/* unde ești pe drumul spre gradul (sau steaua) următoare */
export function rankInfo(xp) {
  const idx = rankIndex(xp), st = stars(xp);
  let from, to, nextName;
  if (idx < GENERAL) { from = RANKS[idx].xp; to = RANKS[idx + 1].xp; nextName = rankName(idx + 1); }
  else if (st < MAX_STARS) { from = RANKS[GENERAL].xp + st * STAR_XP; to = from + STAR_XP; nextName = rankName(GENERAL, st + 1); }
  else { from = to = xp; nextName = null; }
  return { idx, stars: st, name: rankName(idx, st), next: nextName, need: Math.max(0, to - xp), pct: to > from ? (xp - from) / (to - from) : 1 };
}

/* grupa pentru penalizare: recruți fără penalizare, subofițeri 50%, ofițeri 100%, generali 150% */
export function penaltyFactor(idx) { return idx <= 2 ? 0 : idx <= 7 ? 0.5 : idx <= GENERAL - 4 ? 1 : 1.5; }

/* s = rezumatul meciului trimis de joc; idx = gradul înainte de meci */
export function computeXP(s, idx) {
  const lines = [];
  let gain = 0, penalty = 0;
  const half = Math.ceil(s.total / 2);
  if (!s.quit) {
    const surv = Math.floor(Math.max(0, s.survived) / 10);
    lines.push({ k: 'xp.part', xp: 20 });
    if (surv) lines.push({ k: 'xp.surv', v: { s: fmtTime(s.survived) }, xp: surv });
    if (s.kills) lines.push({ k: 'xp.kills', v: { n: s.kills }, xp: s.kills * 50 });
    const hs = Math.min(s.headshots | 0, s.kills | 0, 40); if (hs) lines.push({ k: 'xp.heads', v: { n: hs }, xp: hs * 25 });
    if (s.realKills) lines.push({ k: 'xp.realKills', v: { n: s.realKills }, xp: s.realKills * 100 });
    if (s.win) lines.push({ k: 'xp.win', xp: 300 });
    else if (s.place <= 3) lines.push({ k: 'xp.top3', xp: 100 });
    else if (s.total >= 20 ? s.place <= 10 : s.place <= half) lines.push({ k: s.total >= 20 ? 'xp.top10' : 'xp.topHalf', xp: 50 });
    if (s.map) lines.push({ k: 'xp.map', xp: 25 });
    if (s.cache) lines.push({ k: 'xp.cache', xp: 50 });
    if (s.turrets) lines.push({ k: 'xp.turrets', v: { n: s.turrets }, xp: s.turrets * 40 });
    if (s.tank) lines.push({ k: 'xp.tank', xp: 30 });
    gain = lines.reduce((a, l) => a + l.xp, 0);
    if (gain > MATCH_CAP) { lines.push({ k: 'xp.cap', xp: MATCH_CAP - gain }); gain = MATCH_CAP; }
  }
  let base = 0, pk = null;
  if (s.quit) { base = 90; pk = 'xp.penQuit'; }
  else if (!s.win && s.place > half) {
    if (s.survived < 120) { base = 60; pk = 'xp.penEarly'; }
    else if (s.survived < 240) { base = 30; pk = 'xp.penMid'; }
  }
  if (base) {
    const f = penaltyFactor(idx);
    penalty = Math.round(base * f);
    lines.push(f ? { k: pk, xp: -penalty, pen: true } : { k: 'xp.rookie', xp: 0, pen: true });
  }
  return { lines, gain, penalty, delta: gain - penalty };
}

/* protecția gradului: nu cobori sub pragul gradului avut înainte de meci; generalii pot pierde doar stele */
export function applyXP(xp, delta) {
  const idx = rankIndex(xp), floor = RANKS[idx].xp;
  return Math.max(floor, xp + delta);
}

function fmtTime(sec) { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); }
