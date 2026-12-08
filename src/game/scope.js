// Luneta: cu pușca cu lunetă, jocul trece din vederea de sus în vederea prin lunetă (2,5D), construită din aceeași hartă.
// Pereții caselor vin din wallRects, copacii și soldații sunt desenați ca siluete la distanța lor. Lovitura e calculată pe zone:
// cap (eliminare), corp, mâini/picioare. Intră/ieși: clic dreapta sau Z (laptop), butonul de lunetă (telefon).
import { ui } from '../ui/hud.js';
import { t } from '../i18n.js';

const PXM = 64;                          // 1 m = 64 px pe hartă
const H_MAN = 1.8 * PXM, H_WALL = 2.6 * PXM, EYE = 1.6 * PXM;
const SKY = { day: '#9cc3e4', dusk: '#c98a6a', night: '#141b2c' };
const GROUND = { summer: '#5d7d3c', autumn: '#857a3c', winter: '#dfe6ea', desert: '#d6b878' };
const CROWN = { summer: ['#3f8a35', '#2f6b2a'], autumn: ['#c8641e', '#a8481a'], winter: ['#e8eef0', '#4d7a52'], desert: ['#6f8a3a', '#56702c'] };
const WALLC = { summer: ['#8a6a45', '#a07c52'], autumn: ['#8f4a3a', '#a85a46'], winter: ['#7b7f84', '#92969b'], desert: ['#c9b48c', '#dcc8a0'] };
const TEAMC = { e: ['#5c6b78', '#3c4650'], officer: ['#2f3338', '#1f2226'], p: ['#4f6b3a', '#3a5030'], bot: ['#9a8358', '#6f5f40'] };

export const ScopeMixin = {
  scopeInit() {
    this.scoped = false; this.scopeZoom = this.scopeZoom || 2;
    if (!this._scopeEl) {
      const wrap = document.createElement('div'); wrap.id = 'scopeView';
      wrap.innerHTML = '<canvas></canvas><div class="sc-hint"></div><button class="sc-fire" aria-label="fire">●</button><button class="sc-zoom">4x</button><button class="sc-exit" aria-label="close">✕</button>';
      document.body.appendChild(wrap); this._scopeEl = wrap;
      const cv = wrap.querySelector('canvas'); this._scopeCv = cv; this._scopeX = cv.getContext('2d');
      let drag = null;
      cv.addEventListener('pointerdown', e => { if (!this.scoped) return; if (e.pointerType === 'mouse' && e.button === 0 && document.pointerLockElement === cv) { this.scopeFire(); return; } if (e.pointerType === 'mouse' && e.button === 2) { this.scopeClose(); return; } drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!this.scoped) return; if (document.pointerLockElement === cv) { this.scopeTurn(e.movementX, e.movementY); return; } if (!drag) return; this.scopeTurn(-(e.clientX - drag.x) * 1.4, -(e.clientY - drag.y) * 1.4); drag = { x: e.clientX, y: e.clientY }; });
      cv.addEventListener('pointerup', () => { drag = null; });
      cv.addEventListener('contextmenu', e => e.preventDefault());
      cv.addEventListener('wheel', e => { if (!this.scoped) return; e.preventDefault(); this.scopeSetZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
      cv.addEventListener('click', () => { if (this.scoped && !this.touchScope && cv.requestPointerLock && document.pointerLockElement !== cv) cv.requestPointerLock(); });
      wrap.querySelector('.sc-fire').addEventListener('pointerdown', e => { e.preventDefault(); this.scopeFire(); });
      wrap.querySelector('.sc-zoom').addEventListener('click', () => this.scopeSetZoom(this.scopeZoom >= 8 ? -2 : 1));
      wrap.querySelector('.sc-exit').addEventListener('click', () => this.scopeClose());
      window.addEventListener('keydown', e => { const s = this._scopeScene; if (!s || !s.sys || !s.sys.isActive()) return; if (e.code === 'KeyZ') s.scopeToggle(); else if (s.scoped && e.code === 'Space') { e.preventDefault(); s.scopeFire(); } else if (s.scoped && e.code === 'Escape') s.scopeClose(); else if (s.scoped && (e.code === 'KeyX' || e.code === 'Equal' || e.code === 'NumpadAdd')) s.scopeSetZoom(1); else if (s.scoped && (e.code === 'Minus' || e.code === 'NumpadSubtract')) s.scopeSetZoom(-1); });
      document.addEventListener('pointerlockchange', () => { const s = this._scopeScene; if (s && s.scoped && !s.touchScope && document.pointerLockElement !== cv) s.scopeClose(); });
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
    const el = this._scopeEl, cv = this._scopeCv, w = Math.min(960, Math.round(innerWidth)), h = Math.round(w * innerHeight / innerWidth);
    cv.width = w; cv.height = h; el.classList.add('on'); el.classList.toggle('touch', this.touchScope);
    el.querySelector('.sc-hint').textContent = t(this.touchScope ? 'scope.hintTouch' : 'scope.hint');
    el.querySelector('.sc-zoom').textContent = this.scopeZoom + 'x';
    this.buildScopeGrid();
    if (!this.touchScope && cv.requestPointerLock) try { cv.requestPointerLock(); } catch (e) {}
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
  scopeSetZoom(d) { const L = [2, 4, 8]; let i = L.indexOf(this.scopeZoom); if (i < 0) i = 0; i = Math.max(0, Math.min(2, d === -2 ? 0 : i + d)); this.scopeZoom = L[i]; const b = this._scopeEl && this._scopeEl.querySelector('.sc-zoom'); if (b) b.textContent = this.scopeZoom + 'x'; },
  scopeFov() { return 1.1 / this.scopeZoom; },

  // grilă fină cu pereții (10 px), pentru razele lunetei
  buildScopeGrid() {
    const C = 10, n = Math.ceil(this.W / C), g = new Uint8Array(n * n);
    for (const r of this.wallRects) for (let y = Math.max(0, r.y / C | 0); y <= Math.min(n - 1, r.bottom / C | 0); y++) for (let x = Math.max(0, r.x / C | 0); x <= Math.min(n - 1, r.right / C | 0); x++) g[y * n + x] = 1;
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
    const sw = Math.sin(this._swayT * 1.3) * .0025 + Math.sin(this._swayT * 2.1) * .0015, yaw = this.scopeYaw + sw, pitch = this.scopePitch + Math.cos(this._swayT * 1.7) * .002;
    this._view = { yaw, pitch, F, W, H };
    const hor = H / 2 + Math.tan(pitch) * F, tod = this.tod || 'day', biome = this.biome, maxD = 2600;
    X.fillStyle = SKY[tod] || SKY.day; X.fillRect(0, 0, W, H);
    X.fillStyle = GROUND[biome] || GROUND.summer; X.fillRect(0, Math.max(0, hor), W, H);
    X.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 1; i < 16; i++) { const d = 60 * Math.pow(1.35, i), y = hor + EYE * F / d; if (y < H) X.fillRect(0, y, W, 1); }
    const zb = new Float32Array(W), wc = WALLC[biome] || WALLC.summer;
    for (let x = 0; x < W; x++) {
      const a = yaw + Math.atan((x - W / 2) / F), r = this.scopeCast(P.x, P.y, a, maxD), d = r.d * Math.cos(a - yaw); zb[x] = d;
      if (r.d < Infinity) { const top = hor - (H_WALL - EYE) * F / d, bot = hor + EYE * F / d; X.fillStyle = wc[r.side]; X.fillRect(x, top, 1, bot - top); X.fillStyle = 'rgba(0,0,0,.25)'; X.fillRect(x, top, 1, Math.max(1, (bot - top) * .05)); }
    }
    // siluete: copaci și soldați, de la cei mai depărtați la cei mai apropiați
    const sp = [];
    for (const tr of this.trees || []) sp.push({ k: 't', x: tr.x, y: tr.y, r: tr.displayWidth * .42 });
    for (const s of this.soldiers) if (s !== P && s.sprite.visible && s.alive && s.state === 'ground') sp.push({ k: 's', o: s, x: s.x, y: s.y });
    for (const o of sp) { o.dx = o.x - P.x; o.dy = o.y - P.y; o.d = Math.hypot(o.dx, o.dy); }
    sp.sort((a, b) => b.d - a.d);
    const crown = CROWN[biome] || CROWN.summer;
    for (const s of this.soldiers) s._sbox = null;
    for (const o of sp) {
      let ang = Math.atan2(o.dy, o.dx) - yaw; while (ang > Math.PI) ang -= 6.283; while (ang < -Math.PI) ang += 6.283;
      if (Math.abs(ang) > f * .75 || o.d > maxD) continue;
      const d = o.d * Math.cos(ang); if (d < 20) continue;
      const sx = W / 2 + Math.tan(ang) * F, col = Math.max(0, Math.min(W - 1, Math.round(sx))); if (zb[col] < d) continue;
      const ground = hor + EYE * F / d;
      if (o.k === 't') {
        const h = 5.2 * PXM * F / d, w = o.r * 2 * F / d;
        X.fillStyle = '#5a3d22'; X.fillRect(sx - w * .06, ground - h * .45, w * .12, h * .45);
        X.fillStyle = crown[0]; X.beginPath(); X.ellipse(sx, ground - h * .64, w * .5, h * .36, 0, 0, 6.283); X.fill();
        X.fillStyle = crown[1]; X.beginPath(); X.ellipse(sx + w * .14, ground - h * .56, w * .28, h * .2, 0, 0, 6.283); X.fill();
      } else {
        const s = o.o, h = H_MAN * F / d, w = h * .32, v = s.sprite.body.velocity, sp2 = Math.hypot(v.x, v.y), ph = this.time.now / 1000 * (sp2 > 120 ? 12 : 7);
        const mv = sp2 > 15, bob = mv ? Math.sin(ph) * h * .015 : 0, leg = mv ? Math.sin(ph) * w * (sp2 > 120 ? .35 : .2) : 0, top = ground - h + bob;
        const c = s.tex === 'officer' || s.cmd ? TEAMC.officer : s.team === 'e' ? TEAMC.e : s.team === 'p' ? TEAMC.p : TEAMC.bot;
        X.fillStyle = c[1]; X.fillRect(sx - w * .38 + leg, top + h * .55, w * .3, h * .45); X.fillRect(sx + w * .08 - leg, top + h * .55, w * .3, h * .45);
        X.fillStyle = c[0]; X.fillRect(sx - w * .5, top + h * .2, w, h * .38); X.fillStyle = c[1]; X.fillRect(sx - w * .64, top + h * .22, w * .16, h * .3); X.fillRect(sx + w * .48, top + h * .22, w * .16, h * .3);
        X.fillStyle = '#d4a37a'; X.beginPath(); X.arc(sx, top + h * .12, w * .24, 0, 6.283); X.fill();
        X.fillStyle = '#4f5a40'; X.beginPath(); X.arc(sx, top + h * .1, w * .27, Math.PI, 0); X.fill();
        s._sbox = { sx, top, h, w, d };
      }
    }
    if (tod === 'night') { X.fillStyle = 'rgba(10,20,30,.45)'; X.fillRect(0, 0, W, H); } else if (tod === 'dusk') { X.fillStyle = 'rgba(60,30,40,.18)'; X.fillRect(0, 0, W, H); }
    // cercul lunetei și reticulul
    const R = Math.min(W, H) * .46;
    X.fillStyle = '#000'; X.beginPath(); X.rect(0, 0, W, H); X.moveTo(W / 2 + R, H / 2); X.arc(W / 2, H / 2, R, 0, Math.PI * 2); X.fill('evenodd');
    X.strokeStyle = 'rgba(0,0,0,.9)'; X.lineWidth = 1.5; X.beginPath(); X.moveTo(W / 2 - R, H / 2); X.lineTo(W / 2 - 8, H / 2); X.moveTo(W / 2 + 8, H / 2); X.lineTo(W / 2 + R, H / 2); X.moveTo(W / 2, H / 2 - R); X.lineTo(W / 2, H / 2 - 8); X.moveTo(W / 2, H / 2 + 8); X.lineTo(W / 2, H / 2 + R); X.stroke();
    X.lineWidth = 2; X.beginPath(); for (let i = 1; i < 5; i++) { X.moveTo(W / 2 - 4, H / 2 + i * R / 5); X.lineTo(W / 2 + 4, H / 2 + i * R / 5); X.moveTo(W / 2 + i * R / 5, H / 2 - 4); X.lineTo(W / 2 + i * R / 5, H / 2 + 4); X.moveTo(W / 2 - i * R / 5, H / 2 - 4); X.lineTo(W / 2 - i * R / 5, H / 2 + 4); } X.stroke();
    X.strokeStyle = '#111'; X.lineWidth = 8; X.beginPath(); X.arc(W / 2, H / 2, R, 0, 6.283); X.stroke();
    const w = P.w; if (w) { X.fillStyle = '#fff'; X.font = '600 ' + Math.round(H * .045) + 'px sans-serif'; X.textAlign = 'right'; X.fillText(w.mag + ' / ' + (w.reserve === Infinity ? '∞' : w.reserve), W - 24, H - 24); X.textAlign = 'left'; }
    if (this._scopeFlash > 0) { X.fillStyle = 'rgba(255,240,200,' + this._scopeFlash.toFixed(2) + ')'; X.fillRect(0, 0, W, H); this._scopeFlash -= .08; }
    if (this._scopeMsg && this.time.now < this._scopeMsgT) { X.fillStyle = '#ffe08a'; X.font = '600 ' + Math.round(H * .05) + 'px sans-serif'; X.textAlign = 'center'; X.fillText(this._scopeMsg, W / 2, H * .18); X.textAlign = 'left'; }
  },
  scopeFire() {
    if (!this.scoped) return; const P = this.player, v = this._view; if (!v) return;
    this._scopeHitscan = true; const shot = P.tryShoot(this.time.now, v.yaw); this._scopeHitscan = false;
    if (!shot) return;
    this._scopeFlash = .45;
    const W = v.W, H = v.H; let best = null;
    for (const s of this.soldiers) { const b = s._sbox; if (!b || !s.alive) continue; if (W / 2 < b.sx - b.w * .66 || W / 2 > b.sx + b.w * .66 || H / 2 < b.top || H / 2 > b.top + b.h) continue; if (!best || b.d < best._sbox.d) best = s; }
    const say = (m, ms = 1300) => { this._scopeMsg = m; this._scopeMsgT = this.time.now + ms; };
    if (!best) { say(t('scope.miss')); return; }
    const b = best._sbox, rel = (H / 2 - b.top) / b.h, dx = Math.abs(W / 2 - b.sx) / b.w;
    const zone = rel < .24 && dx < .3 ? 'head' : rel < .58 && dx < .5 ? 'body' : rel < .58 ? 'arm' : 'leg';
    const dmg = zone === 'head' ? 9999 : zone === 'body' ? P.w.dmg * (P.dmgMul || 1) : P.w.dmg * .5 * (P.dmgMul || 1);
    const wasAlive = best.alive; best.damage(dmg, P, zone === 'head');
    this.stats.headshots = (this.stats.headshots || 0) + (zone === 'head' ? 1 : 0);
    this.stats.scopeHits = (this.stats.scopeHits || 0) + 1;
    say(t('scope.' + zone) + (wasAlive && !best.alive ? ' · ' + t('scope.kill') : ''));
    if (zone === 'head' && !best.alive) ui.feed(t('scope.headFeed'), true);
  }
};
