// Luneta: cu pușca cu lunetă, jocul trece din vederea de sus în vederea prin lunetă (2,5D), construită din aceeași hartă.
// Pereții caselor vin din wallRects, copacii și soldații sunt desenați ca siluete la distanța lor. Lovitura e calculată pe zone:
// cap (eliminare), corp, mâini/picioare. Intră/ieși: clic dreapta sau Z (laptop), butonul de lunetă (telefon).
import pkg from '../../package.json';
const CB = '?v=' + pkg.version;
import { ui } from '../ui/hud.js';
import { t } from '../i18n.js';

const PXM = 64;                          // 1 m = 64 px pe hartă
const H_MAN = 1.8 * PXM, H_WALL = 2.6 * PXM;
let EYE = 1.6 * PXM;   // înălțimea ochiului: în picioare 1,6 m, aplecat 1,1 m, pe burtă 0,35 m
const SKY = { day: '#9cc3e4', dusk: '#c98a6a', night: '#141b2c' };
const HAZE = { day: 'rgba(196,214,228,', dusk: 'rgba(214,160,130,', night: 'rgba(30,40,60,' };
const GROUND = { summer: '#5d7d3c', autumn: '#857a3c', winter: '#dfe6ea', desert: '#d6b878' };
const CROWN = { summer: ['#3f8a35', '#2f6b2a'], autumn: ['#c8641e', '#a8481a'], winter: ['#e8eef0', '#4d7a52'], desert: ['#6f8a3a', '#56702c'] };
const WALLC = { summer: ['#8a6a45', '#a07c52'], autumn: ['#8f4a3a', '#a85a46'], winter: ['#7b7f84', '#92969b'], desert: ['#c9b48c', '#dcc8a0'] };
const TEAMC = { e: ['#5c6b78', '#3c4650'], officer: ['#2f3338', '#1f2226'], p: ['#4f6b3a', '#3a5030'], bot: ['#9a8358', '#6f5f40'] };

const ART = {}; let artLoaded = false;
function loadArt() {
  if (artLoaded) return; artLoaded = true;
  const L = (k, f) => { const im = new Image(); im.src = 'sprites/side/' + f + CB; ART[k] = im; };
  for (const n of ['day', 'dusk', 'night']) L('sky_' + n, 'sky_' + n + '.jpg');
  for (const n of ['wood', 'brick', 'stone', 'plaster']) { L('wall_' + n, 'wall_' + n + '.jpg'); L('wall_' + n + '_win', 'wall_' + n + '_win.jpg'); }
  for (let i = 0; i < 16; i++) L('tree' + i, 'tree' + i + '.png');
  for (const n of ['grass', 'forest', 'snow', 'sand']) { const im = new Image(); im.src = 'tex/' + n + '.jpg' + CB; ART['gr_' + n] = im; }
  for (const n of ['rock', 'bush', 'crate', 'barrel', 'tent', 'tower']) L(n, n + '.png');
  for (const tk of ['p', 'e', 'bot', 'officer']) for (let i = 0; i < 6; i++) { L('R_' + tk + i, 'sold_' + tk + i + '.png'); L('L_' + tk + i, 'solL_' + tk + i + '.png'); L('F_' + tk + i, 'solF_' + tk + i + '.png'); L('B_' + tk + i, 'solB_' + tk + i + '.png');
    for (const v of ['R', 'L', 'F', 'B']) { L(v + 'a_' + tk + i, 'sol' + v + 'a_' + tk + i + '.png'); if (i < 2) L(v + 'f_' + tk + i, 'sol' + v + 'f_' + tk + i + '.png'); } }
  for (const tk of ['p', 'e', 'bot', 'officer']) L('D_' + tk, 'solD_' + tk + '.png');
  L('cross', 'cross.png'); for (let i = 0; i < 5; i++) L('grave' + i, 'grave' + i + '.png');
}
// unde e capul și corpul în fiecare set de cadre (fracțiuni din lățime): din profil spre dreapta/stânga, din față, din spate
const SET = { R: { head: .56, body: .394, bw: .2 }, L: { head: .44, body: .606, bw: .2 }, F: { head: .542, body: .531, bw: .34 }, B: { head: .502, body: .465, bw: .37 } };
const ok = im => im && im.complete && im.naturalWidth > 0;
const TREES = { summer: [0, 1, 2, 3, 6], autumn: [4, 4, 4, 5, 1, 0], winter: [9, 10, 11, 12, 13, 14, 15], desert: [7, 8, 7, 8, 5] };
const GTEX = { summer: 'grass', autumn: 'forest', winter: 'snow', desert: 'sand' };
const WALLMAT = { summer: 'wood', autumn: 'brick', winter: 'stone', desert: 'plaster' };
const hash = (x, y) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };

export const ScopeMixin = {
  scopeInit() {
    this.graves = [];   // crucile soldaților căzuți (se golește la fiecare misiune)
    this.scoped = false; this.scopeZoom = this.scopeZoom || 1;
    if (!this._scopeEl) {
      const wrap = document.createElement('div'); wrap.id = 'scopeView';
      wrap.innerHTML = '<canvas></canvas><div class="sc-hint"></div><button class="sc-fire" aria-label="fire">●</button><button class="sc-zoom">4x</button><button class="sc-exit" aria-label="close">✕</button>';
      document.body.appendChild(wrap); this._scopeEl = wrap;
      const cv = wrap.querySelector('canvas'); this._scopeCv = cv; this._scopeX = cv.getContext('2d');
      let drag = null;
      cv.addEventListener('pointerdown', e => { const s = this._scopeScene; if (!s || !s.scoped) return; if (e.pointerType === 'mouse') { if (e.button === 0) s.scopeFire(); else if (e.button === 2) s.scopeClose(); return; } drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { const s = this._scopeScene; if (!s || !s.scoped) return; if (e.pointerType === 'mouse') { s.scopeTurn(e.movementX, e.movementY); return; } if (!drag) return; s.scopeTurn(-(e.clientX - drag.x) * 1.4, -(e.clientY - drag.y) * 1.4); drag = { x: e.clientX, y: e.clientY }; });
      cv.addEventListener('pointerup', () => { drag = null; });
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('wheel', e => { const s = this._scopeScene; if (!s || !s.scoped) return; e.preventDefault(); s.scopeSetZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
      wrap.querySelector('.sc-fire').addEventListener('pointerdown', e => { e.preventDefault(); this._scopeScene.scopeFire(); });
      wrap.querySelector('.sc-zoom').addEventListener('pointerdown', e => { e.preventDefault(); const s = this._scopeScene; s.scopeSetZoom(s.scopeZoom >= 8 ? -2 : 1); });
      wrap.querySelector('.sc-exit').addEventListener('click', () => this._scopeScene.scopeClose());
      window.addEventListener('keydown', e => { const s = this._scopeScene; if (!s || !s.sys || !s.sys.isActive()) return; if (e.code === 'KeyZ') s.scopeToggle(); else if (s.scoped && e.code === 'Space') { e.preventDefault(); s.scopeFire(); } else if (s.scoped && e.code === 'Escape') s.scopeClose(); else if (s.scoped && (e.code === 'KeyX' || e.code === 'KeyE' || e.code === 'Equal' || e.code === 'NumpadAdd')) s.scopeSetZoom(1); else if (s.scoped && (e.code === 'KeyQ' || e.code === 'Minus' || e.code === 'NumpadSubtract')) s.scopeSetZoom(-1); else if (s.scoped && e.code.startsWith('Arrow')) { e.preventDefault(); const k = 40; s.scopeTurn(e.code === 'ArrowLeft' ? -k : e.code === 'ArrowRight' ? k : 0, e.code === 'ArrowUp' ? -k : e.code === 'ArrowDown' ? k : 0); } });
      this.game.canvas.addEventListener('contextmenu', e => e.preventDefault());
    }
    ScopeMixin._scopeEl = this._scopeEl; this._scopeScene = this;
    this.input.on('pointerdown', p => { if (p.rightButtonDown && p.rightButtonDown()) this.scopeToggle(); });
    this.events.once('shutdown', () => this.scopeClose());
  },
  hasScope() { const P = this.player; return P && P.alive && P.state === 'ground' && !P.vehicle && P.w && P.w.id === 'sniper'; },
  scopeToggle() { if (this.scoped) this.scopeClose(); else this.scopeOpen(); },
  scopeOpen() {
    if (!this.hasScope() || this.over) return;
    const P = this.player; this.scoped = true; this.scopeYaw = P.sprite.rotation; this.scopePitch = 0; this.touchScope = !!(window.__touch && window.__touch.active);
    loadArt();   // desenele din lateral se descarcă la prima deschidere a lunetei
    const el = this._scopeEl, cv = this._scopeCv, dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.min(Math.round(innerWidth * dpr), this.touchScope ? 1600 : 2400), h = Math.round(w * innerHeight / innerWidth);
    cv.width = w; cv.height = h; this._scopeX.imageSmoothingEnabled = true; this._scopeX.imageSmoothingQuality = 'high'; el.classList.add('on'); el.classList.toggle('touch', this.touchScope);
    el.querySelector('.sc-hint').textContent = t(this.touchScope ? 'scope.hintTouch' : 'scope.hint');
    el.querySelector('.sc-zoom').textContent = this.scopeZoom + 'x';
    this.buildScopeGrid();
    if (!this.touchScope && cv.requestPointerLock) try { const pr = cv.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {}
  },
  scopeClose() {
    if (!this.scoped) return; this.scoped = false; const el = this._scopeEl; if (el) el.classList.remove('on');
    if (document.pointerLockElement) try { document.exitPointerLock(); } catch (e) {}
  },
  scopeTurn(dx, dy) {
    const f = this.scopeFov();
    this.scopeYaw += dx * f / this._scopeCv.width * .9;
    this.scopePitch = Math.max(-.6, Math.min(.6, this.scopePitch - dy * f / this._scopeCv.width * .9));
    if (this.player) this.player.sprite.setRotation(this.scopeYaw);
  },
  scopeSetZoom(d) { const L = [1, 2, 4, 8]; let i = L.indexOf(this.scopeZoom); if (i < 0) i = 0; i = Math.max(0, Math.min(3, d === -2 ? 0 : i + d)); this.scopeZoom = L[i]; const b = this._scopeEl && this._scopeEl.querySelector('.sc-zoom'); if (b) b.textContent = this.scopeZoom + 'x'; },
  scopeFov() { return 1.1 / this.scopeZoom; },

  // grilă fină cu pereții (10 px), pentru razele lunetei
  buildScopeGrid() {
    const C = 10, n = Math.ceil(this.W / C), g = new Uint8Array(n * n);
    const skip = new Set(this.campRects || []);
    for (const r of this.wallRects) if (!skip.has(r)) for (let y = Math.max(0, r.y / C | 0); y <= Math.min(n - 1, r.bottom / C | 0); y++) for (let x = Math.max(0, r.x / C | 0); x <= Math.min(n - 1, r.right / C | 0); x++) g[y * n + x] = 1;
    this._sg = { C, n, g };
  },
  scopeCast(ox, oy, a, maxD) {
    const { C, n, g } = this._sg, dx = Math.cos(a) || 1e-6, dy = Math.sin(a) || 1e-6;
    let mx = Math.floor(ox / C), my = Math.floor(oy / C); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ddx = Math.abs(C / dx), ddy = Math.abs(C / dy);
    let tx = (dx > 0 ? (mx + 1) * C - ox : ox - mx * C) / Math.abs(dx), ty = (dy > 0 ? (my + 1) * C - oy : oy - my * C) / Math.abs(dy), side = 0;
    for (let k = 0; k < 600; k++) {
      if (tx < ty) { if (tx > maxD) break; mx += sx; side = 0; if (mx < 0 || mx >= n) break; if (g[my * n + mx]) return { d: tx, side }; tx += ddx; }
      else { if (ty > maxD) break; my += sy; side = 1; if (my < 0 || my >= n) break; if (g[my * n + mx]) return { d: ty, side }; ty += ddy; }
    }
    return { d: Infinity, side: 0 };
  },

  scopeUpdate(dt) {
    if (!this.scoped) return;
    if (!this.hasScope()) { this.scopeClose(); return; }
    const P = this.player; P.sprite.body.setVelocity(0, 0);
    this._swayT = (this._swayT || 0) + dt;
    this.scopeRender();
  },
  scopeRender() {
    const X = this._scopeX, cv = this._scopeCv, W = cv.width, H = cv.height, P = this.player, f = this.scopeFov(), F = (W / 2) / Math.tan(f / 2);
    { const st = this.player && this.player.stance; EYE = (st === 'prone' ? .35 : st === 'crouch' ? 1.1 : 1.6) * PXM; }
    const sw = Math.sin(this._swayT * 1.3) * .0025 + Math.sin(this._swayT * 2.1) * .0015, yaw = this.scopeYaw + sw, pitch = this.scopePitch + Math.cos(this._swayT * 1.7) * .002;
    this._view = { yaw, pitch, F, W, H, zb: null, wtop: null };
    const drawClip = (im, x0, top, w, h, d) => {   // desenează doar ce nu e ascuns de un zid mai apropiat (deasupra zidului se vede)
      const a = Math.max(0, Math.floor(x0)), b = Math.min(W, Math.ceil(x0 + w)), iw = im.naturalWidth, ih = im.naturalHeight;
      let c = a;
      while (c < b) {
        if (zb[c] >= d) { let e = c; while (e < b && zb[e] >= d) e++; const u0 = (c - x0) / w, u1 = (e - x0) / w; X.drawImage(im, u0 * iw, 0, Math.max(.5, (u1 - u0) * iw), ih, c, top, e - c, h); c = e; }
        else { const lim = wtop[c]; if (lim > top) { const vh = Math.min(h, lim - top), u = (c - x0) / w; X.drawImage(im, u * iw, 0, Math.max(.5, iw / w), ih * vh / h, c, top, 1, vh); } c++; }
      }
    };
    const hor = H / 2 + Math.tan(pitch) * F, tod = this.tod || 'day', biome = this.biome, maxD = 2600;
    // cerul: panoramă care se rotește odată cu luneta
    const sky = ART['sky_' + tod];
    X.fillStyle = SKY[tod] || SKY.day; X.fillRect(0, 0, W, H);
    if (ok(sky)) { const sh = Math.max(hor, 1), sw2 = W * (2 * Math.PI) / f, off = (((yaw / (2 * Math.PI)) * sw2) % sw2 + sw2) % sw2; for (let x = -off; x < W; x += sw2) X.drawImage(sky, x, 0, sw2, sh); }
    X.fillStyle = GROUND[biome] || GROUND.summer; X.fillRect(0, Math.max(0, hor), W, H);
    const gt = ART['gr_' + (GTEX[biome] || 'grass')];
    if (ok(gt)) {   // solul: fiecare rând de pe ecran e o linie din lume (perspectivă corectă, se rotește odată cu luneta)
      if (this._gmipIm !== gt) {   // variante tot mai mici ale texturii, ca departe să nu pâlpâie
        this._gmipIm = gt; this._gmip = []; let src = gt, w = gt.naturalWidth, h = gt.naturalHeight;
        for (let L = 0; L < 7 && w >= 8; L++) { const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, 0, 0, w, h); this._gmip.push(X.createPattern(c, 'repeat')); src = c; w = w >> 1; h = h >> 1; }
      }
      const q0 = .45, cy = Math.cos(yaw), sy = Math.sin(yaw), step = Math.max(1, Math.round(H / 600)), pf = P.x * cy + P.y * sy, ps = -P.x * sy + P.y * cy;   // q0: pixeli de hartă pe pixel de textură
      for (let y = Math.max(0, Math.ceil(hor) + 1); y < H; y += step) {
        const d = EYE * F / (y - hor); if (d > 60000) continue;
        const k = F / d, Lv = Math.max(0, Math.min(this._gmip.length - 1, Math.floor(Math.log2(1 / Math.max(1e-6, k * q0))))), q = q0 * (1 << Lv), gg = (y - hor) / d, pat = this._gmip[Lv];
        // (u,v) textură → ecran: x = W/2 + k·((w-P)·dreapta), y = rând - g·((w-P)·înainte - d)
        pat.setTransform(new DOMMatrix([-k * q * sy, -gg * q * cy, k * q * cy, -gg * q * sy, W / 2 - k * ps, y + gg * (pf + d)]));
        X.fillStyle = pat; X.fillRect(0, y, W, step);
      }
    }
    { const hz = Math.max(0, hor), g = X.createLinearGradient(0, hz, 0, hz + H * .1), c = HAZE[tod] || HAZE.day;   // ceață spre orizont
      g.addColorStop(0, c + '.4)'); g.addColorStop(1, c + '0)'); X.fillStyle = g; X.fillRect(0, hz, W, H * .1); }
    // pereții: textura materialului, coloană cu coloană
    const zb = new Float32Array(W), wtop = new Float32Array(W).fill(-1e9), wc = WALLC[biome] || WALLC.summer, wt = ART['wall_' + (WALLMAT[biome] || 'wood')], wtOk = ok(wt), tw = H_WALL;
    for (let x = 0; x < W; x++) {
      const a = yaw + Math.atan((x - W / 2) / F), r = this.scopeCast(P.x, P.y, a, maxD), d = r.d * Math.cos(a - yaw); zb[x] = d;
      if (r.d < Infinity) {
        const top = hor - (H_WALL - EYE) * F / d, bot = hor + EYE * F / d; wtop[x] = top;
        if (wtOk) { const hx = P.x + Math.cos(a) * r.d, hy = P.y + Math.sin(a) * r.d, cw = r.side ? hx : hy, cell = Math.floor(cw / tw), wv = ART['wall_' + (WALLMAT[biome] || 'wood') + '_win'], tex = hash(cell * 7.3 + Math.round((r.side ? hy : hx) / 10), cell * 1.7 + (r.side ? 3 : 7)) < .35 && ok(wv) ? wv : wt, u = ((cw % tw) + tw) % tw / tw; X.drawImage(tex, Math.min(tex.naturalWidth - 1, u * tex.naturalWidth | 0), 0, 1, tex.naturalHeight, x, top, 1, bot - top); if (r.side) { X.fillStyle = 'rgba(0,0,0,.18)'; X.fillRect(x, top, 1, bot - top); } }
        else { X.fillStyle = wc[r.side]; X.fillRect(x, top, 1, bot - top); }
      }
    }
    this._view.zb = zb; this._view.wtop = wtop;
    // obiecte și soldați, de la cei mai depărtați la cei mai apropiați
    const sp = [], N = this.nat || {};
    const tl = TREES[biome] || TREES.summer;
    for (const p of N.trees || []) { const hv = hash(p.x, p.y); sp.push({ k: 'img', img: 'tree' + tl[hv * tl.length | 0], x: p.x, y: p.y, h: (4.6 + hv * 1.6) * PXM, tint: biome === 'winter' }); }
    for (const p of N.rocks || []) sp.push({ k: 'img', img: 'rock', x: p.x, y: p.y, h: .8 * PXM });
    for (const p of N.bushes || []) sp.push({ k: 'img', img: biome === 'winter' || biome === 'desert' ? 'rock' : 'bush', x: p.x, y: p.y, h: (biome === 'winter' || biome === 'desert' ? .5 : .9) * PXM });
    for (const p of this.campProps || []) sp.push({ k: 'img', img: p.k, x: p.x, y: p.y, h: p.h });
    for (const s of this.soldiers) if (s !== P && s.sprite.visible && s.alive && s.state === 'ground') sp.push({ k: 's', o: s, x: s.x, y: s.y });
    for (const g of this.graves || []) sp.push({ k: 'grave', x: g.x, y: g.y, gi: g.gi });
    for (const o of sp) { o.dx = o.x - P.x; o.dy = o.y - P.y; o.d = Math.hypot(o.dx, o.dy); }
    sp.sort((a, b) => b.d - a.d);
    const crown = CROWN[biome] || CROWN.summer, cr = Math.cos(yaw + Math.PI / 2), sr = Math.sin(yaw + Math.PI / 2);
    for (const s of this.soldiers) s._sbox = null;
    for (const o of sp) {
      let ang = Math.atan2(o.dy, o.dx) - yaw; while (ang > Math.PI) ang -= 6.283; while (ang < -Math.PI) ang += 6.283;
      if (Math.abs(ang) > f * .8 || o.d > maxD) continue;
      const d = o.d * Math.cos(ang); if (d < 20) continue;
      const sx = W / 2 + Math.tan(ang) * F, ground = hor + EYE * F / d;
      if (o.k === 'grave') {   // crucea de lemn, în picioare pe pământ (~1 m)
        const im = ok(ART['grave' + o.gi]) ? ART['grave' + o.gi] : ART.cross; if (ok(im)) { const h = H_MAN * .55 * F / d, w = h * im.naturalWidth / im.naturalHeight; drawClip(im, sx - w / 2, ground - h * .9, w, h, d); }
        continue;
      }
      if (o.k === 'dead') {   // căzut la pământ, culcat pe sol
        const s = o.o, tk = s.tex === 'officer' || s.cmd ? 'officer' : s.team === 'e' ? 'e' : s.team === 'p' ? 'p' : 'bot', im = ART['D_' + tk];
        if (ok(im)) { const w = H_MAN * F / d, h = w * im.naturalHeight / im.naturalWidth; X.globalAlpha = s.sprite.alpha; drawClip(im, sx - w / 2, ground - h * .92, w, h, d); X.globalAlpha = 1; }
        continue;
      }
      if (o.k === 'img') {
        const im = ART[o.img], h = o.h * F / d;
        if (!ok(im)) { if (o.img.indexOf('tree') === 0) { const w = h * .7; X.fillStyle = '#5a3d22'; X.fillRect(sx - w * .06, ground - h * .45, w * .12, h * .45); X.fillStyle = crown[0]; X.beginPath(); X.ellipse(sx, ground - h * .64, w * .5, h * .36, 0, 0, 6.283); X.fill(); } continue; }
        const w = h * im.naturalWidth / im.naturalHeight; drawClip(im, sx - w / 2, ground - h, w, h, d);
        if (o.tint) { X.fillStyle = 'rgba(235,242,250,.25)'; }
      } else {
        const s = o.o, h = H_MAN * F / d, v = s.sprite.body.velocity, spd = Math.hypot(v.x, v.y), col = Math.max(0, Math.min(W - 1, Math.round(sx)));
        if (zb[col] < d && wtop[col] < ground - h * .9 && zb[Math.max(0, col - 20)] < d && zb[Math.min(W - 1, col + 20)] < d) continue;
        const tk = s.tex === 'officer' || s.cmd ? 'officer' : s.team === 'e' ? 'e' : s.team === 'p' ? 'p' : 'bot';
        // direcția soldatului față de tine: vine spre tine (față), pleacă (spate) sau merge într-o parte (profil)
        const tx = -o.dx / o.d, ty = -o.dy / o.d, mvx = spd > 15 ? v.x / spd : Math.cos(s.sprite.rotation), mvy = spd > 15 ? v.y / spd : Math.sin(s.sprite.rotation);
        const dt2 = mvx * tx + mvy * ty, set = dt2 > .6 ? 'F' : dt2 < -.6 ? 'B' : (mvx * cr + mvy * sr > 0 ? 'R' : 'L');
        const since = this.time.now - (s.lastShot || -1e9), aim = since < 1500, fi = spd > 15 ? (Math.floor(this.time.now / (spd > 120 ? 90 : 140)) % 6) : 0;
        // pușca: jos când merge liniștit, la ochi după ce a tras, iar pe loc poziția de tragere (cu recul imediat după glonț)
        const im = aim ? (spd > 15 ? ART[set + 'a_' + tk + fi] : ART[set + 'f_' + tk + (since < 110 ? 1 : 0)]) : ART[set + '_' + tk + (spd > 15 ? fi : 0)];
        const top = ground - h;
        if (ok(im)) {
          const w = h * im.naturalWidth / im.naturalHeight, G = SET[set], bx = sx - w * G.body;
          drawClip(im, bx, top, w, h, d);
          s._sbox = { bx, w, top, h, d, set };
        } else {
          const w = h * .32; X.fillStyle = '#5c6b78'; X.fillRect(sx - w * .5, top + h * .2, w, h * .8); X.fillStyle = '#d4a37a'; X.beginPath(); X.arc(sx, top + h * .12, w * .24, 0, 6.283); X.fill();
          s._sbox = { bx: sx - w / 2, w, top, h, d, set: 'F' };
        }
      }
    }
    if (tod === 'night') { X.fillStyle = 'rgba(10,20,30,.45)'; X.fillRect(0, 0, W, H); } else if (tod === 'dusk') { X.fillStyle = 'rgba(60,30,40,.15)'; X.fillRect(0, 0, W, H); }
    // cercul lunetei și reticulul
    const R = Math.min(W, H) * .46, lk = Math.max(1, H / 600);
    X.fillStyle = '#000'; X.beginPath(); X.rect(0, 0, W, H); X.moveTo(W / 2 + R, H / 2); X.arc(W / 2, H / 2, R, 0, Math.PI * 2); X.fill('evenodd');
    X.strokeStyle = 'rgba(0,0,0,.9)'; X.lineWidth = 1.5 * lk; X.beginPath(); X.moveTo(W / 2 - R, H / 2); X.lineTo(W / 2 - 8, H / 2); X.moveTo(W / 2 + 8, H / 2); X.lineTo(W / 2 + R, H / 2); X.moveTo(W / 2, H / 2 - R); X.lineTo(W / 2, H / 2 - 8); X.moveTo(W / 2, H / 2 + 8); X.lineTo(W / 2, H / 2 + R); X.stroke();
    X.lineWidth = 2 * lk; X.beginPath(); for (let i = 1; i < 5; i++) { X.moveTo(W / 2 - 4, H / 2 + i * R / 5); X.lineTo(W / 2 + 4, H / 2 + i * R / 5); X.moveTo(W / 2 + i * R / 5, H / 2 - 4); X.lineTo(W / 2 + i * R / 5, H / 2 + 4); X.moveTo(W / 2 - i * R / 5, H / 2 - 4); X.lineTo(W / 2 - i * R / 5, H / 2 + 4); } X.stroke();
    X.strokeStyle = '#111'; X.lineWidth = 8 * lk; X.beginPath(); X.arc(W / 2, H / 2, R, 0, 6.283); X.stroke();
    const w = P.w; if (w) { X.fillStyle = '#fff'; X.font = '600 ' + Math.round(H * .045) + 'px sans-serif'; X.textAlign = 'right'; X.fillText(w.mag + ' / ' + (w.reserve === Infinity ? '∞' : w.reserve), W - 24, H - 24); X.textAlign = 'left'; X.fillText(this.scopeZoom + 'x', 24, H - 24); }
    if (this._scopeFlash > 0) { X.fillStyle = 'rgba(255,240,200,' + this._scopeFlash.toFixed(2) + ')'; X.fillRect(0, 0, W, H); this._scopeFlash -= .08; }
    if (this._scopeMsg && this.time.now < this._scopeMsgT) { X.fillStyle = '#ffe08a'; X.font = '600 ' + Math.round(H * .05) + 'px sans-serif'; X.textAlign = 'center'; X.fillText(this._scopeMsg, W / 2, H * .18); X.textAlign = 'left'; }
  },
  scopeFire() {
    if (!this.scoped) return; const P = this.player, v = this._view; if (!v) return;
    this._scopeHitscan = true; const shot = P.tryShoot(this.time.now, v.yaw); this._scopeHitscan = false;
    if (!shot) return;
    this._scopeFlash = .45;
    const W = v.W, H = v.H; let best = null;
    const zoneOf = b => { const G = SET[b.set] || SET.F, u = (W / 2 - b.bx) / b.w, rel = (H / 2 - b.top) / b.h; if (rel < 0 || rel > 1) return null;
      if (rel < .17) return Math.abs(u - G.head) < .15 ? 'head' : null;
      if (rel < .55) return Math.abs(u - G.body) < G.bw ? 'body' : Math.abs(u - G.body) < G.bw + .16 ? 'arm' : null;
      return Math.abs(u - G.body) < .22 ? 'leg' : null; };
    let zone = null;
    for (const s of this.soldiers) { const b = s._sbox; if (!b || !s.alive) continue; const z = zoneOf(b); if (!z) continue; if (!best || b.d < best._sbox.d) { best = s; zone = z; } }
    const say = (m, ms = 1300) => { this._scopeMsg = m; this._scopeMsgT = this.time.now + ms; };
    const cx = W / 2 | 0, wallD = v.zb ? v.zb[cx] : Infinity, wallHit = v.wtop && H / 2 > v.wtop[cx];
    if (best && wallHit && wallD < best._sbox.d) best = null;
    if (!best) { say(wallHit && wallD < 2600 ? t('scope.wall') : t('scope.miss')); return; }
    const dmg = zone === 'head' ? 9999 : zone === 'body' ? P.w.dmg * (P.dmgMul || 1) : P.w.dmg * .5 * (P.dmgMul || 1);
    const wasAlive = best.alive; best.damage(dmg, P, zone === 'head');
    this.stats.headshots = (this.stats.headshots || 0) + (zone === 'head' ? 1 : 0);
    this.stats.scopeHits = (this.stats.scopeHits || 0) + 1;
    say(t('scope.' + zone) + (wasAlive && !best.alive ? ' · ' + t('scope.kill') : ''));
    if (zone === 'head' && !best.alive) ui.feed(t('scope.headFeed'), true);
  }
};
