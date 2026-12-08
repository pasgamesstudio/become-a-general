/* Profilul jucătorului, salvarea meciurilor și clasamentul.
   - Mod „online”: dacă există VITE_SUPABASE_URL și VITE_SUPABASE_ANON_KEY în .env, folosește Supabase (PostgreSQL + login).
     Jucătorul primește automat un cont de invitat (login anonim) și îl poate păstra adăugând un email.
   - Mod „local”: fără server, totul stă în localStorage, iar clasamentul te arată doar pe tine. */
import { computeXP, applyXP, rankIndex } from './progression.js';
import { reward, campXP, price, itemState, ITEM } from './campaign.js';

const URL = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const LS = 'bag.profile', LSC = 'bag.campaign';
const SCHEMA = import.meta.env.VITE_SUPABASE_SCHEMA || 'bag';
let mode = 'local', sb = null, user = null, profile = null;
const listeners = new Set();

const loadLocal = () => { try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; } };
const saveLocal = p => { try { localStorage.setItem(LS, JSON.stringify(p)); } catch (e) { /* fără stocare: progresul ține doar cât e pagina deschisă */ } };
const guestName = () => 'Soldier-' + (1000 + Math.floor(Math.random() * 9000));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2));
const fromRow = r => ({ id: r.id, name: r.name, xp: r.xp, matches: r.matches, wins: r.wins, kills: r.kills });
const emit = () => listeners.forEach(fn => fn(profile));
export const NAME_RE = /^[A-Za-z0-9_.\-]{3,16}$/;
/* același filtru ca bag.name_ok din schema.sql (cuvinte jignitoare EN/RO, inclusiv cu cifre în loc de litere) */
const BAD = /(fuck|shit|bitch|cunt|nigg|fag|whore|slut|dick|pussy|rape|nazi|hitler|porn|pula|pizd|muie|futu|cacat|curv|labagi|coaie|jidan|tigan|admin|moderator|support|official|staff)/;
const leet = (s, one) => s.toLowerCase().replace(/[013457@$]/g, c => ({ 0: 'o', 1: one, 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' }[c]));
export const nameOk = n => !BAD.test(leet(n, 'i')) && !BAD.test(leet(n, 'l'));

export const getMode = () => mode;
export const getProfile = () => profile;
export const onProfile = fn => listeners.add(fn);
export const account = () => ({ mode, isAnon: mode === 'local' ? true : (user?.is_anonymous ?? true), email: user?.email || null });

export async function init() {
  if (URL && KEY) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      sb = createClient(URL, KEY, { db: { schema: SCHEMA } });  // tabelele și funcțiile jocului stau în schema „bag”
      let { data: { session } } = await sb.auth.getSession();
      if (!session) { const r = await sb.auth.signInAnonymously(); if (r.error) throw r.error; session = r.data.session; }
      user = session.user;
      // starea reală a contului vine de la server (ex. emailul tocmai confirmat), nu din sesiunea salvată în browser
      try { const u = await sb.auth.getUser(); if (u.data?.user) user = u.data.user; } catch (e) { /* rămâne sesiunea locală */ }
      await loadPlayer();
      mode = 'online';
      sb.auth.onAuthStateChange((ev, s) => {
        user = s?.user || null;
        if (user && (ev === 'SIGNED_IN' || ev === 'USER_UPDATED')) loadPlayer().then(emit).catch(() => {});
      });
      return profile;
    } catch (e) { console.warn('Server indisponibil, trec pe modul local:', e); sb = null; }
  }
  mode = 'local';
  profile = loadLocal() || { id: uid(), name: guestName(), xp: 0, matches: 0, wins: 0, kills: 0, history: [] };
  saveLocal(profile);
  return profile;
}

async function loadPlayer() {
  const { data, error } = await sb.rpc('ensure_player', { p_name: loadLocal()?.name || guestName() });
  if (error) throw error;
  profile = fromRow(data);
}

export async function setName(name) {
  name = name.trim();
  if (!NAME_RE.test(name)) return { error: 'bad' };
  if (!nameOk(name)) return { error: 'blocked' };
  if (mode === 'local') { profile.name = name; saveLocal(profile); emit(); return { ok: true }; }
  const { data, error } = await sb.rpc('set_player_name', { p_name: name });
  if (error) return { error: /name_taken/.test(error.message) ? 'taken' : /name_blocked/.test(error.message) ? 'blocked' : 'bad' };
  profile = fromRow(data); emit(); return { ok: true };
}

/* s = rezumatul meciului de la joc (vezi Play.summary) */
export async function submitMatch(s) {
  const before = profile.xp, calc = computeXP(s, rankIndex(before));
  if (mode === 'local') {
    const after = applyXP(before, calc.delta);
    Object.assign(profile, { xp: after, matches: profile.matches + 1, wins: profile.wins + (s.win ? 1 : 0), kills: profile.kills + s.kills });
    profile.history = [...(profile.history || []), { at: Date.now(), d: after - before }].slice(-300);
    saveLocal(profile); emit();
    return { before, after, calc, mode };
  }
  const { data, error } = await sb.rpc('submit_match', { p: s });
  if (error) { console.warn(error); return { before, after: before, calc, mode, error: true }; }
  profile = fromRow(data.player); emit();
  return { before: data.xp_before, after: data.xp_after, calc: { ...calc, gain: data.gain, penalty: data.penalty, delta: data.delta }, mode };
}

/* kind: all | week | wins | kills */
export async function leaderboard(kind) {
  if (mode === 'local') {
    const weekStart = mondayUTC(), week = (profile.history || []).filter(h => h.at >= weekStart).reduce((a, h) => a + h.d, 0);
    const value = { all: profile.xp, week, wins: profile.wins, kills: profile.kills }[kind];
    return { rows: [{ pos: 1, name: profile.name, xp: profile.xp, value, me: true }], mine: { pos: 1, value }, local: true };
  }
  const [lb, me] = await Promise.all([
    sb.rpc('get_leaderboard', { p_kind: kind, p_limit: 50 }),
    sb.rpc('get_my_position', { p_kind: kind })
  ]);
  if (lb.error) throw lb.error;
  const rows = (lb.data || []).map(r => ({ pos: r.pos, name: r.name, xp: r.xp, value: r.value, me: r.player_id === profile.id }));
  return { rows, mine: me.data?.[0] || null };
}

const redirect = () => location.origin + location.pathname;
/* rezultat: { ok } sau { code } — code: rate | exists | noaccount | bad */
const errCode = e => {
  const c = (e.code || '') + ' ' + (e.message || '');
  if (/rate|too many|429|seconds/i.test(c) || e.status === 429) return 'rate';
  if (/exists|already|registered/i.test(c)) return 'exists';
  if (/not.?found|signups not allowed|otp_disabled/i.test(c)) return 'noaccount';
  return 'bad';
};
export async function saveWithEmail(email) {
  const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo: redirect() });
  if (error) console.warn('saveWithEmail', error);
  return error ? { code: errCode(error) } : { ok: true };
}
export async function loginWithEmail(email) {
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect(), shouldCreateUser: false } });
  if (error) console.warn('loginWithEmail', error);
  return error ? { code: errCode(error) } : { ok: true };
}
/* ștergerea contului: profil, meciuri, email și contul de login; după aceea jocul pornește cu un cont nou de invitat */
export async function deleteAccount() {
  if (mode === 'local') {
    try { localStorage.removeItem(LS); localStorage.removeItem(LSC); } catch (e) { /* nimic de șters */ }
    camp = newCamp();
    profile = { id: uid(), name: guestName(), xp: 0, matches: 0, wins: 0, kills: 0, history: [] };
    saveLocal(profile); emit(); return { ok: true };
  }
  const { error } = await sb.rpc('delete_my_account');
  if (error) { console.warn('deleteAccount', error); return { error: true }; }
  try { localStorage.removeItem(LS); } catch (e) { /* nimic de șters */ }
  await signOut();
  return { ok: true };
}
export async function signOut() {
  await sb.auth.signOut();
  const r = await sb.auth.signInAnonymously();
  user = r.data?.user || null;
  await loadPlayer(); emit();
}

function mondayUTC() { const d = new Date(), day = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day); }

/* ---------- campania: nivel, bani, ce ai cumpărat ----------
   online: totul se calculează pe server (bag.complete_mission, bag.buy_item); local: în localStorage */
let camp = null;
const newCamp = () => ({ level: 1, money: 0, items: {} });
const loadCampLocal = () => { try { return JSON.parse(localStorage.getItem(LSC)) || newCamp(); } catch (e) { return newCamp(); } };
const saveCampLocal = c => { try { localStorage.setItem(LSC, JSON.stringify(c)); } catch (e) { /* fără stocare */ } };
const fromCamp = r => ({ level: r.level, money: r.money, items: r.items || {} });
export const getCampaign = () => camp;

export async function loadCampaign() {
  if (mode === 'local') { camp = loadCampLocal(); return camp; }
  const { data, error } = await sb.rpc('get_campaign');
  if (error) { console.warn('get_campaign', error); camp = camp || newCamp(); camp.error = true; return camp; }
  camp = fromCamp(data); return camp;
}

/* s = rezumatul misiunii (mode: 'campaign', level, win, kills, secs) */
export async function submitMission(s) {
  const before = profile.xp, mBefore = camp.money, calc = campXP(s.win, s.level, s.kills, s.headshots), money = s.win ? reward(s.level) : 0;
  if (mode === 'local') {
    if (s.win && s.level === camp.level) { camp.level++; camp.money += money; }
    saveCampLocal(camp);
    const after = before + calc.gain;
    Object.assign(profile, { xp: after, matches: profile.matches + 1, kills: profile.kills + Math.min(s.kills, 40) });
    profile.history = [...(profile.history || []), { at: Date.now(), d: after - before }].slice(-300);
    saveLocal(profile); emit();
    return { before, after, calc, money: camp.money - mBefore, camp, mode };
  }
  const { data, error } = await sb.rpc('complete_mission', { p: { level: s.level, win: s.win, kills: s.kills, headshots: s.headshots | 0, secs: Math.round(s.secs) } });
  if (error) { console.warn('complete_mission', error); return { before, after: before, calc, money: 0, camp, mode, error: true, code: /too_fast/.test(error.message) ? 'fast' : /wrong_level/.test(error.message) ? 'level' : 'bad' }; }
  profile = fromRow(data.player); camp = fromCamp(data.campaign); emit();
  return { before: data.xp_before, after: data.xp_after, calc: { ...calc, gain: data.gain }, money: data.money, camp, mode };
}

/* rezultat: { ok } sau { code: owned | locked | money | bad } */
export async function buyItem(id) {
  if (!ITEM[id]) return { code: 'bad' };
  if (mode === 'local') {
    const st = itemState(camp, id); if (st !== 'ok') return { code: st };
    camp.money -= price(camp.items, id); camp.items[id] = (camp.items[id] | 0) + 1; saveCampLocal(camp);
    return { ok: true, camp };
  }
  const { data, error } = await sb.rpc('buy_item', { p_item: id });
  if (error) { console.warn('buy_item', error); const m = error.message || ''; return { code: /already_owned/.test(m) ? 'owned' : /locked/.test(m) ? 'locked' : /no_money/.test(m) ? 'money' : 'bad' }; }
  camp = fromCamp(data); return { ok: true, camp };
}
