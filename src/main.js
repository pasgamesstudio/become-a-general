/* Pornirea jocului: meniu, profil, clasament, pauză și ecranul de final cu XP. */
import '@fontsource/black-ops-one/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './style.css';
import Phaser from 'phaser';
import { t, setLang, getLang, onLang, num } from './i18n.js';
import { Play } from './game/Play.js';
import { initAudio, setMute, muted } from './game/audio.js';
import { fmt, DPR, LOWEND, Q } from './game/config.js';
import * as be from './backend.js';
import { RANKS, rankInfo, rankIndex, rankName } from './progression.js';
import { insignia } from './ui/insignia.js';
import { initTouch, touch } from './ui/touch.js';
import { legalHTML } from './legal.js';
import { mission as missionFor, reward, bonuses, CATALOG, ITEM, price, itemState, owned } from './campaign.js';
import { hqArt } from './ui/hqart.js';
import pkg from '../package.json';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let chosen = 'medie', chosenBiome = 'random', game = null, paused = false, lbKind = 'all', lastSummary = null, lastRes = null;
let gameMode = (() => { try { return localStorage.getItem('bag.mode') || 'camp'; } catch (e) { return 'camp'; } })();

/* ---------- profil în meniu ---------- */
function renderChip() {
  const p = be.getProfile(); if (!p) return;
  const r = rankInfo(p.xp);
  $('chipIns').innerHTML = insignia(r.idx, r.stars, 36);
  $('chipName').textContent = p.name;
  $('chipRank').textContent = r.name + ' · ' + num(p.xp) + ' XP';
  $('chipBar').style.width = Math.round(r.pct * 100) + '%';
}

function nextText(r) { return r.next ? t('end.next', { xp: num(r.need), rank: r.next }) : t('end.max'); }

function renderProfile() {
  const p = be.getProfile(), r = rankInfo(p.xp), a = be.account();
  $('pIns').innerHTML = insignia(r.idx, r.stars, 64);
  $('pRank').textContent = r.name; $('pBar').style.width = Math.round(r.pct * 100) + '%'; $('pNext').textContent = nextText(r);
  if (document.activeElement !== $('nameIn')) $('nameIn').value = p.name;
  $('pXp').textContent = num(p.xp); $('pM').textContent = num(p.matches); $('pW').textContent = num(p.wins); $('pK').textContent = num(p.kills);
  const btns = $('accBtns'); btns.textContent = '';
  const mk = (key, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go alt'; b.textContent = t(key); b.onclick = fn; btns.append(b); };
  if (a.mode === 'local') { $('accText').textContent = t('acc.local'); $('emailForm').hidden = true; }
  else if (a.isAnon) {
    $('accText').textContent = t('acc.guest'); $('emailForm').hidden = false;
    mk('acc.saveEmail', () => emailAction(be.saveWithEmail, 'acc.sentSave'));
    mk('acc.loginEmail', () => emailAction(be.loginWithEmail, 'acc.sentLogin'));
  } else {
    $('accText').textContent = t('acc.email', { email: a.email }); $('emailForm').hidden = true;
    mk('acc.signOut', async () => { await be.signOut(); renderProfile(); renderChip(); });
  }
  $('ladder').innerHTML = RANKS.map((k, i) => `<li class="${i === r.idx ? 'me' : ''}">${insignia(i, 0, 24)}<span>${esc(rankName(i))}</span><small>${num(k.xp)} XP</small></li>`).join('');
}

async function emailAction(fn, okKey) {
  const inp = $('emailIn'), msg = $('accMsg');
  if (!$('ageOk').checked) { msg.className = 'bad'; msg.textContent = t('acc.ageNeeded'); $('ageOk').focus(); return; }
  if (!inp.checkValidity() || !inp.value) { msg.className = 'bad'; msg.textContent = t('acc.err'); inp.focus(); return; }
  const res = await fn(inp.value.trim()).catch(() => ({ code: 'bad' }));
  msg.className = res.ok ? 'ok' : 'bad';
  msg.textContent = t(res.ok ? okKey : { rate: 'acc.errRate', exists: 'acc.errExists', noaccount: 'acc.errNoAccount' }[res.code] || 'acc.err');
}

$('nameForm').addEventListener('submit', async e => {
  e.preventDefault();
  const res = await be.setName($('nameIn').value), msg = $('nameMsg');
  msg.className = res.ok ? 'ok' : 'bad';
  msg.textContent = t(res.ok ? 'prof.nameSaved' : res.error === 'taken' ? 'prof.nameTaken' : res.error === 'blocked' ? 'prof.nameBlocked' : 'prof.nameBad');
});

/* ---------- ștergerea contului: două apăsări, ca să nu se întâmple din greșeală ---------- */
let delArmed = 0;
$('delAcc').addEventListener('click', async () => {
  const msg = $('delMsg');
  if (Date.now() - delArmed > 5000) { delArmed = Date.now(); msg.className = 'bad'; msg.textContent = t('acc.deleteConfirm'); return; }
  delArmed = 0; $('delAcc').disabled = true;
  const res = await be.deleteAccount().catch(() => ({ error: true }));
  $('delAcc').disabled = false;
  msg.className = res.ok ? 'ok' : 'bad'; msg.textContent = t(res.ok ? 'acc.deleted' : 'acc.deleteErr');
  renderProfile(); renderChip();
});

/* ---------- pagini legale ---------- */
let legalKind = 'privacy';
function renderLegal() {
  document.querySelectorAll('[data-ltab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.ltab === legalKind)));
  $('legalText').innerHTML = legalHTML(legalKind, getLang());
}
document.querySelectorAll('[data-legal]').forEach(b => b.addEventListener('click', () => { legalKind = b.dataset.legal; $('legal').hidden = false; renderLegal(); $('legal').querySelector('.x').focus(); }));
document.querySelectorAll('[data-ltab]').forEach(b => b.addEventListener('click', () => { legalKind = b.dataset.ltab; renderLegal(); }));

/* ---------- clasament ---------- */
async function renderLb() {
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.kind === lbKind)));
  $('lbV').textContent = t('lb.v.' + lbKind);
  const body = $('lbBody'), note = $('lbNote');
  body.innerHTML = `<tr><td colspan="3">${esc(t('lb.loading'))}</td></tr>`;
  try {
    const res = await be.leaderboard(lbKind);
    if (!res.rows.length) { body.innerHTML = `<tr><td colspan="3">${esc(t('lb.empty'))}</td></tr>`; }
    else body.innerHTML = res.rows.map(r => {
      const idx = rankIndex(r.xp);
      return `<tr class="${r.me ? 'me' : ''} ${r.pos === 1 ? 'top1' : ''}"><td class="pos">${num(r.pos)}</td><td><span class="who">${insignia(idx, 0, 22)}<span>${esc(r.name)}</span></span></td><td class="num">${num(r.value)}</td></tr>`;
    }).join('');
    const parts = [];
    if (res.local) parts.push(t('lb.local'));
    else if (res.mine && !res.rows.some(r => r.me)) parts.push(t('lb.mine', { pos: num(res.mine.pos) }));
    if (lbKind === 'week') parts.push(t('lb.week.note'));
    note.textContent = parts.join(' ');
  } catch (e) { console.warn(e); body.innerHTML = `<tr><td colspan="3">${esc(t('end.err'))}</td></tr>`; note.textContent = ''; }
}
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { lbKind = b.dataset.kind; renderLb(); }));

/* ---------- deschidere / închidere dosare ---------- */
function open(id) { $(id).hidden = false; if (id === 'profile') { $('nameMsg').className = ''; $('nameMsg').textContent = t('prof.nameRules'); $('accMsg').textContent = ''; $('delMsg').textContent = ''; delArmed = 0; renderProfile(); } if (id === 'lb') renderLb(); $(id).querySelector('.x')?.focus(); }
function close(id) { $(id).hidden = true; }
$('chip').addEventListener('click', () => open('profile'));
$('openProfile').addEventListener('click', () => open('profile'));
$('openLb').addEventListener('click', () => open('lb'));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => close(b.dataset.close)));
['profile', 'lb', 'legal', 'hq'].forEach(id => $(id).addEventListener('click', e => { if (e.target.id === id) close(id); }));

/* ---------- limbă ---------- */
function renderLang() { document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()))); }
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
onLang(() => { renderLang(); renderChip(); if (gameMode === 'camp') renderCamp(); if (!$('hq').hidden) renderHq(); if (!$('legal').hidden) renderLegal(); if (!$('profile').hidden) renderProfile(); if (!$('lb').hidden) renderLb(); if (!$('end').hidden && lastSummary) renderEndHead(lastSummary); });

/* ---------- campanie: alegerea modului, briefing, cartier general ---------- */
const CODES = ['Iron Fox', 'Black Eagle', 'Red Steppe', 'Silent River', 'Stone Wall', 'Night Owl', 'Grey Wolf', 'Thunder', 'Cold Dawn', 'Desert Viper', 'Steel Rain', 'Mountain Echo', 'Last Light', 'Broken Arrow', 'High Tide', 'Ember'];
const mName = m => m.designed ? t(`m.${m.level}.name`) : t('m.gen.name', { code: CODES[(m.level * 7) % CODES.length] });
const objText = o => t('obj.' + o.t + '.list', { n: o.n, t: o.s ? fmt(o.s) : '' });
function bonusList(items) {
  const b = bonuses(items), L = [];
  if (b.weapon) L.push(t('bonus.' + b.weapon)); if (b.launcher) L.push(t('bonus.launcher')); if (b.sniper) L.push(t('bonus.sniper')); if (b.grenades) L.push(t('bonus.nades', { n: b.grenades }));
  if (b.medkits) L.push(t('bonus.med', { n: b.medkits })); if (b.armor) L.push(t('bonus.armor')); if (b.radio) L.push(t('bonus.radio'));
  if (b.strikes) L.push(t('bonus.strikes', { n: b.strikes })); if (b.hp > 100) L.push(t('bonus.hp', { n: b.hp })); if (b.dmg > 1) L.push(t('bonus.dmg', { n: Math.round((b.dmg - 1) * 100) }));
  return L;
}
function setMode(m) {
  gameMode = m; try { localStorage.setItem('bag.mode', m); } catch (e) { /* fără stocare */ }
  document.querySelectorAll('.modes button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
  $('campPanel').hidden = m !== 'camp'; $('brPanel').hidden = m !== 'br';
  if (m === 'camp') renderCamp();
}
document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
function renderCamp() {
  const c = be.getCampaign();
  if (!c) { $('mLevel').textContent = ''; $('mName').textContent = t('camp.loading'); $('mBrief').textContent = ''; $('mObjs').textContent = ''; $('mReward').textContent = ''; $('mBonus').textContent = ''; $('startCamp').disabled = true; return; }
  const m = missionFor(c.level);
  $('startCamp').disabled = false;
  $('mLevel').textContent = t('camp.level', { n: num(m.level) }) + ' · ' + t('biome.' + m.biome) + ' · ' + t('size.' + m.size) + (m.tod !== 'day' ? ' · ' + t('tod.' + m.tod) : '');
  $('mMoney').textContent = t('camp.money', { n: num(c.money) });
  $('mName').textContent = mName(m);
  $('mBrief').textContent = m.designed ? t(`m.${m.level}.brief`) : t('m.gen.brief', { n: num(m.level) });
  $('mObjs').innerHTML = m.objs.map(o => `<li>${esc(objText(o))}</li>`).join('');
  $('mReward').textContent = t('camp.reward', { m: num(reward(m.level)), xp: num(Math.min(1000, 150 + 25 * m.level + 25 * 40)) }) + (be.getMode() === 'local' ? ' · ' + t('camp.local') : '');
  const bl = bonusList(c.items); $('mBonus').textContent = bl.length ? t('camp.bonus', { list: bl.join(', ') }) : '';
}
let hqMsg = { cls: '', txt: '' };
function renderHq() {
  const c = be.getCampaign(); if (!c) return;
  $('hqMoney').textContent = t('camp.money', { n: num(c.money) });
  $('hqLevel').textContent = t('hq.level', { n: num(c.level) });
  $('hqArt').innerHTML = hqArt(c.items);
  $('shop').innerHTML = CATALOG.map(it => {
    const st = itemState(c, it.id), lv = owned(c.items, it.id), p = price(c.items, it.id);
    const head = `<div class="sh"><b>${esc(t('shop.' + it.id))}</b>${it.rep && lv ? `<span class="lv">${esc(t('hq.lvl', { n: lv }))}</span>` : ''}</div><p>${esc(t('shop.' + it.id + '.d'))}</p>`;
    const foot = st === 'owned' ? `<span class="own">✓ ${esc(t('hq.owned'))}</span>`
      : st === 'locked' ? `<span class="req">${esc(t('hq.locked', { req: it.req.filter(r => !owned(c.items, r)).map(r => t('shop.' + r)).join(', ') }))}</span>`
      : `<button type="button" data-buy="${it.id}" ${st === 'money' ? 'disabled' : ''}>${esc(t('hq.buy', { p: num(p) }))}</button>${st === 'money' ? `<span class="req">${esc(t('hq.noMoney'))}</span>` : ''}`;
    return `<li class="${st === 'money' ? 'nomoney' : st}">${head}${foot}</li>`;
  }).join('');
  $('hqMsg').className = 'note ' + hqMsg.cls; $('hqMsg').textContent = hqMsg.txt || (c.money < 300 && !owned(c.items, 'land') ? t('hq.empty') : '');
}
$('shop').addEventListener('click', async e => {
  const b = e.target.closest('[data-buy]'); if (!b) return;
  b.disabled = true;
  const id = b.dataset.buy, res = await be.buyItem(id).catch(() => ({ code: 'bad' }));
  hqMsg = res.ok ? { cls: 'ok', txt: t('hq.bought', { item: t('shop.' + id) }) } : { cls: 'bad', txt: t(res.code === 'money' ? 'hq.noMoney' : 'hq.err') };
  renderHq(); renderCamp();
});
async function openHq() { hqMsg = { cls: '', txt: '' }; $('hq').hidden = false; if (!be.getCampaign()) await be.loadCampaign().catch(() => {}); renderHq(); $('hq').querySelector('.x').focus(); }
$('openHq').addEventListener('click', openHq);
$('toHq').addEventListener('click', () => { $('end').hidden = true; $('hud').hidden = true; $('menu').hidden = false; setMode('camp'); renderChip(); openHq(); });
$('startCamp').addEventListener('click', () => {
  const c = be.getCampaign(); if (!c) return;
  startGame({ mission: missionFor(c.level), bonus: bonuses(c.items) });
});

/* ---------- meci ---------- */
document.querySelectorAll('.sz').forEach(b => b.addEventListener('click', () => { chosen = b.dataset.s; document.querySelectorAll('.sz').forEach(o => o.setAttribute('aria-pressed', String(o === b))); }));
document.querySelectorAll('.bm').forEach(b => b.addEventListener('click', () => { chosenBiome = b.dataset.b; document.querySelectorAll('.bm').forEach(o => o.setAttribute('aria-pressed', String(o === b))); }));
const mapInfo = sc => sc ? t('map.info', { biome: t('biome.' + sc.biome), size: t('size.' + sc.sizeKey), seed: sc.seed }) : '';

let lastStart = null;
/* frecvența ecranului (60, 90, 120 Hz…): fizica face un număr întreg de pași la fiecare cadru desenat,
   altfel mișcarea sare (un cadru 1 pas, următorul 2) și soldatul pare că răspunde cu întârziere */
let HZ = 60;
(() => { const ts = []; const f = t => { ts.push(t); if (ts.length < 30) requestAnimationFrame(f); else { const d = (ts.at(-1) - ts[5]) / (ts.length - 6); const hz = 1000 / d; HZ = hz > 130 ? 144 : hz > 105 ? 120 : hz > 80 ? 90 : 60; } }; requestAnimationFrame(f); })();
const physFps = () => HZ < 75 ? HZ * 2 : HZ;
function startGame(extra) {
  initAudio(); $('menu').hidden = true; $('end').hidden = true;
  const qs = new URLSearchParams(location.search), seed = qs.has('seed') ? (parseInt(qs.get('seed'), 10) | 0) : undefined;
  const data = { size: chosen, biome: qs.get('biome') || chosenBiome, seed, name: be.getProfile()?.name, onEnd: showEnd, ...(extra || {}) };
  lastStart = extra || null;
  if (!game) {
    game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#151a10', scale: { mode: Phaser.Scale.NONE, width: window.innerWidth * DPR, height: window.innerHeight * DPR, zoom: 1 / DPR },
      /* panicMax 0: Phaser nu mai „frânează” timpul în primele ~120 de cadre după pornire.
         Altfel, dacă primele cadre durează mai mult de 16 ms, jocul merge cu încetinitorul câteva secunde. */
      fps: { panicMax: 0, deltaHistory: 4 },
      input: { activePointers: 3 }, physics: { default: 'arcade', arcade: { fps: physFps(), debug: false } }, scene: [] });
    game.scene.add('play', Play, true, data);
  } else { game.scene.resume('play'); game.scene.start('play', data); }
}
const scene = () => game && game.scene.getScene('play');
window.__bagScene = scene;
/* contor de cadre pe secundă: adaugă ?fps=1 la adresă (util ca să vezi cât de fluid merge pe un telefon) */
if (new URLSearchParams(location.search).has('fps')) {
  const el = document.createElement('div'); el.id = 'fpsMeter'; document.body.appendChild(el);
  setInterval(() => { const g = game && game.loop; el.textContent = g ? Math.round(g.actualFps) + ' fps · ' + Math.round(g.delta) + ' ms · q' + Q.level + ' · ' + DPR + 'x' : ''; }, 500);
}
/* jocul se desenează la rezoluția reală a ecranului (DPR), iar canvas-ul e afișat la mărimea ferestrei */
window.addEventListener('resize', () => { if (game) game.scale.resize(window.innerWidth * DPR, window.innerHeight * DPR); }); // pentru teste și depanare din consolă

function setPause(on) {
  if (!game || $('hud').hidden || !$('end').hidden) return;
  paused = on; $('pause').hidden = !on;
  const sc = scene(), P = sc && sc.player;
  $('quitWarn').hidden = !(P && P.alive && P.state !== 'heli' && !sc.over);
  $('pauseMap').textContent = mapInfo(sc);
  if (on) game.scene.pause('play'); else game.scene.resume('play');
}
$('start').addEventListener('click', () => startGame());
/* „din nou”: în campanie pornește misiunea curentă (următoarea dacă ai câștigat, aceeași dacă ai pierdut) */
$('again').addEventListener('click', () => {
  if (lastSummary && lastSummary.mode === 'campaign') { const c = be.getCampaign(); startGame({ mission: missionFor(c.level), bonus: bonuses(c.items) }); }
  else startGame();
});
$('toMenu').addEventListener('click', () => { $('end').hidden = true; $('hud').hidden = true; $('menu').hidden = false; renderChip(); if (gameMode === 'camp') renderCamp(); });
$('jump').addEventListener('click', () => { const sc = scene(); if (sc) sc.playerJump(); });
$('pauseBtn').addEventListener('click', () => setPause(true));
function muteUI() { const m = muted; $('muteBtn').textContent = m ? '🔇' : '🔊'; $('muteBtn').classList.toggle('off', m); $('muteToggle').textContent = t(m ? 'snd.on' : 'snd.off'); }
function toggleMute() { setMute(!muted); muteUI(); }
$('muteBtn').addEventListener('click', toggleMute); $('muteToggle').addEventListener('click', toggleMute);
window.addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement && document.activeElement.tagName)) toggleMute(); });
muteUI(); onLang(muteUI);
$('resume').addEventListener('click', () => setPause(false));
$('quit').addEventListener('click', () => {
  const sc = scene(), s = sc && sc.quitMatch();
  setPause(false); game.scene.pause('play'); $('hud').hidden = true; $('menu').hidden = false; if (gameMode === 'camp') renderCamp();
  if (s) be.submitMatch(s).then(renderChip).catch(() => {});
});
/* când scrii într-un câmp (nume, email), tastele nu mai ajung la joc */
const typing = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
document.addEventListener('focusin', e => { if (typing(e.target) && game) game.input.keyboard.enabled = false; });
document.addEventListener('focusout', e => { if (typing(e.target) && game) game.input.keyboard.enabled = true; });
window.addEventListener('keydown', e => {
  if (typing(e.target) && e.key !== 'Escape') return;
  if (e.key !== 'Escape' && e.key !== 'p' && e.key !== 'P') return;
  if (e.key === 'Escape' && !$('profile').hidden) return close('profile');
  if (e.key === 'Escape' && !$('legal').hidden) return close('legal');
  if (e.key === 'Escape' && !$('hq').hidden) return close('hq');
  if (e.key === 'Escape' && !$('lb').hidden) return close('lb');
  setPause(!paused);
});

/* ---------- final de meci ---------- */
function renderEndHead(s) {
  const C = s.mode === 'campaign';
  $('endT').textContent = t(C ? (s.win ? 'end.mwin' : 'end.mlose') : (s.win ? 'end.win' : 'end.lose'));
  $('endS').textContent = t(C ? (s.win ? 'end.mwinSub' : 'end.mloseSub') : (s.win ? 'end.winSub' : 'end.loseSub'), { n: s.level });
  $('again').textContent = t(C ? (s.win ? 'end.nextMission' : 'end.retry') : 'end.again');
  $('toHq').hidden = !C;
  $('toMenu').textContent = t(C ? 'end.menuCamp' : 'end.menu');
  document.querySelector('#end .stats div:first-child span').textContent = t(C ? 'end.level' : 'end.place');
}

async function showEnd(s) {
  lastSummary = s;
  renderEndHead(s);
  $('eP').textContent = s.mode === 'campaign' ? s.level : '#' + s.place + ' / ' + s.total; $('eK').textContent = s.kills; $('eTm').textContent = fmt(s.secs);
  $('endMoneyRow').hidden = true;
  $('xpLines').innerHTML = `<li><span>${esc(t('end.saving'))}</span></li>`;
  $('xpTotal').textContent = ''; $('promo').hidden = true; $('endNote').textContent = '';
  const before = rankInfo(be.getProfile().xp);
  $('endIns').innerHTML = insignia(before.idx, before.stars, 56); $('endRank').textContent = before.name;
  $('endBar').style.transition = 'none'; $('endBar').style.width = Math.round(before.pct * 100) + '%'; $('endNext').textContent = nextText(before);
  $('endMap').textContent = mapInfo(scene());
  $('end').hidden = false;
  const res = s.mode === 'campaign' ? await be.submitMission(s).catch(e => ({ error: true, calc: { lines: [], gain: 0, delta: 0 }, before: be.getProfile().xp, after: be.getProfile().xp, money: 0 })) : await be.submitMatch(s);
  if (s.mode === 'campaign') { res.calc.delta = res.calc.gain; if (!res.calc.lines) res.calc.lines = []; }
  renderXP(s, res);
  if (s.mode === 'campaign') {
    $('endMoneyRow').hidden = !(res.money > 0); $('endMoney').textContent = '+' + t('camp.money', { n: num(res.money || 0) });
    if (res.error) $('endNote').textContent = t(res.code === 'fast' ? 'camp.errFast' : 'camp.errSave');
  }
}

function renderXP(s, res) {
  const { calc } = res;
  $('xpLines').innerHTML = calc.lines.map(l => {
    const cls = l.pen ? (l.xp ? 'pen' : 'zero') : '';
    const val = l.xp > 0 ? '+' + num(l.xp) : l.xp < 0 ? '−' + num(-l.xp) : '0';
    return `<li class="${cls}"><span>${esc(t(l.k, l.v))}</span><b>${val}</b></li>`;
  }).join('');
  const real = res.after - res.before;
  $('xpTotal').textContent = (real >= 0 ? '+' : '−') + num(Math.abs(real)) + ' XP';
  $('xpTotal').style.color = real >= 0 ? 'var(--good)' : 'var(--bad)';
  const a = rankInfo(res.before), b = rankInfo(res.after), up = b.idx > a.idx || (b.idx === a.idx && b.stars > a.stars), down = b.stars < a.stars && b.idx === a.idx;
  $('endIns').innerHTML = insignia(b.idx, b.stars, 56); $('endRank').textContent = b.name; $('endNext').textContent = nextText(b);
  const bar = $('endBar');
  bar.style.transition = 'none'; bar.style.width = (up ? 0 : Math.round(a.pct * 100)) + '%';
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.transition = ''; bar.style.width = Math.round(b.pct * 100) + '%'; }));
  if (up || down) { const pr = $('promo'); pr.hidden = false; pr.className = 'promo' + (down ? ' down' : ''); pr.textContent = t(up ? 'end.promoted' : 'end.demoted', { rank: b.name }); }
  const notes = [];
  if (s.quit && s.mode !== 'campaign') notes.push(t('end.quit'));
  if (res.error) notes.push(t('end.err'));
  else if (res.mode === 'local') notes.push(t('end.local'));
  if (res.before + calc.delta < res.after) notes.push(t('end.floor'));
  $('endNote').textContent = notes.join(' ');
  renderChip();
}

/* ---------- pornire ---------- */
initTouch();
{ const v = $('ver'); if (v) v.textContent = 'v' + pkg.version; }   // versiunea jocului: așa verifici că site-ul s-a actualizat
setLang(getLang());
renderLang();
be.onProfile(() => { renderChip(); if (!$('profile').hidden) renderProfile(); });
let profId = null;
be.onProfile(p => { if (p && p.id !== profId) { profId = p.id; be.loadCampaign().then(() => { if (gameMode === 'camp') renderCamp(); if (!$('hq').hidden) renderHq(); }).catch(() => {}); } });
setMode(gameMode);
be.init().then(p => { renderChip(); profId = p && p.id; return be.loadCampaign(); }).then(() => { if (gameMode === 'camp') renderCamp(); }).catch(e => console.warn(e));
