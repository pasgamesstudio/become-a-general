/* Pornirea jocului: meniu, profil, clasament, pauză și ecranul de final cu XP. */
import '@fontsource/black-ops-one/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import './style.css';
import Phaser from 'phaser';
import { t, setLang, getLang, onLang, num } from './i18n.js';
import { Play } from './game/Play.js';
import { initAudio } from './game/audio.js';
import { fmt } from './game/config.js';
import * as be from './backend.js';
import { RANKS, rankInfo, rankIndex, rankName } from './progression.js';
import { insignia } from './ui/insignia.js';
import { initTouch, touch } from './ui/touch.js';
import { legalHTML } from './legal.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let chosen = 'medie', chosenBiome = 'random', game = null, paused = false, lbKind = 'all', lastSummary = null;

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
['profile', 'lb', 'legal'].forEach(id => $(id).addEventListener('click', e => { if (e.target.id === id) close(id); }));

/* ---------- limbă ---------- */
function renderLang() { document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()))); }
document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
onLang(() => { renderLang(); renderChip(); if (!$('legal').hidden) renderLegal(); if (!$('profile').hidden) renderProfile(); if (!$('lb').hidden) renderLb(); if (!$('end').hidden && lastSummary) renderEndHead(lastSummary); });

/* ---------- meci ---------- */
document.querySelectorAll('.sz').forEach(b => b.addEventListener('click', () => { chosen = b.dataset.s; document.querySelectorAll('.sz').forEach(o => o.setAttribute('aria-pressed', String(o === b))); }));
document.querySelectorAll('.bm').forEach(b => b.addEventListener('click', () => { chosenBiome = b.dataset.b; document.querySelectorAll('.bm').forEach(o => o.setAttribute('aria-pressed', String(o === b))); }));
const mapInfo = sc => sc ? t('map.info', { biome: t('biome.' + sc.biome), size: t('size.' + sc.sizeKey), seed: sc.seed }) : '';

function startGame() {
  initAudio(); $('menu').hidden = true; $('end').hidden = true;
  const qs = new URLSearchParams(location.search), seed = qs.has('seed') ? (parseInt(qs.get('seed'), 10) | 0) : undefined;
  const data = { size: chosen, biome: qs.get('biome') || chosenBiome, seed, name: be.getProfile()?.name, onEnd: showEnd };
  if (!game) {
    game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#151a10', scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      physics: { default: 'arcade', arcade: { fps: touch.active ? 90 : 120, debug: false } }, scene: [] });
    game.scene.add('play', Play, true, data);
  } else { game.scene.resume('play'); game.scene.start('play', data); }
}
const scene = () => game && game.scene.getScene('play');
window.__bagScene = scene; // pentru teste și depanare din consolă

function setPause(on) {
  if (!game || $('hud').hidden || !$('end').hidden) return;
  paused = on; $('pause').hidden = !on;
  const sc = scene(), P = sc && sc.player;
  $('quitWarn').hidden = !(P && P.alive && P.state !== 'heli' && !sc.over);
  $('pauseMap').textContent = mapInfo(sc);
  if (on) game.scene.pause('play'); else game.scene.resume('play');
}
$('start').addEventListener('click', startGame);
$('again').addEventListener('click', startGame);
$('toMenu').addEventListener('click', () => { $('end').hidden = true; $('hud').hidden = true; $('menu').hidden = false; renderChip(); });
$('jump').addEventListener('click', () => { const sc = scene(); if (sc) sc.playerJump(); });
$('pauseBtn').addEventListener('click', () => setPause(true));
$('resume').addEventListener('click', () => setPause(false));
$('quit').addEventListener('click', () => {
  const sc = scene(), s = sc && sc.quitMatch();
  setPause(false); game.scene.pause('play'); $('hud').hidden = true; $('menu').hidden = false;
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
  if (e.key === 'Escape' && !$('lb').hidden) return close('lb');
  setPause(!paused);
});

/* ---------- final de meci ---------- */
function renderEndHead(s) {
  $('endT').textContent = t(s.win ? 'end.win' : 'end.lose');
  $('endS').textContent = t(s.win ? 'end.winSub' : 'end.loseSub');
}

async function showEnd(s) {
  lastSummary = s;
  renderEndHead(s);
  $('eP').textContent = '#' + s.place + ' / ' + s.total; $('eK').textContent = s.kills; $('eTm').textContent = fmt(s.secs);
  $('xpLines').innerHTML = `<li><span>${esc(t('end.saving'))}</span></li>`;
  $('xpTotal').textContent = ''; $('promo').hidden = true; $('endNote').textContent = '';
  const before = rankInfo(be.getProfile().xp);
  $('endIns').innerHTML = insignia(before.idx, before.stars, 56); $('endRank').textContent = before.name;
  $('endBar').style.transition = 'none'; $('endBar').style.width = Math.round(before.pct * 100) + '%'; $('endNext').textContent = nextText(before);
  $('endMap').textContent = mapInfo(scene());
  $('end').hidden = false;
  const res = await be.submitMatch(s);
  renderXP(s, res);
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
  if (s.quit) notes.push(t('end.quit'));
  if (res.error) notes.push(t('end.err'));
  else if (res.mode === 'local') notes.push(t('end.local'));
  if (res.before + calc.delta < res.after) notes.push(t('end.floor'));
  $('endNote').textContent = notes.join(' ');
  renderChip();
}

/* ---------- pornire ---------- */
initTouch();
setLang(getLang());
renderLang();
be.onProfile(() => { renderChip(); if (!$('profile').hidden) renderProfile(); });
be.init().then(renderChip).catch(e => console.warn(e));
