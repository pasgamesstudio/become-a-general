/* Efecte de atmosferă: fum, praf, urme de pași și de roți, tuburi de cartuș, vânt în copaci, ploaie și ninsoare.
   Doar decor: nu schimbă nimic în joc. Pe telefoane (LOWEND) sunt mai puține. */
import Phaser from 'phaser';
import { K } from './textures.js';
import { LOWEND, mulberry32 } from './config.js';

const MAX_PRINTS = LOWEND ? 120 : 260, MAX_CASINGS = LOWEND ? 20 : 45;
const DUST = { summer: 0xb59a6a, autumn: 0xa58a5c, winter: 0xe8eef2, desert: 0xd8c08a };

export function makeFxTextures(sc) {
  if (sc.textures.exists('puff')) return;
  const T = (key, w, h, fn) => { const g = sc.make.graphics({ x: 0, y: 0, add: false }); g.scaleCanvas(2, 2); fn(g); g.generateTexture(key, w * 2, h * 2); g.destroy(); };
  T('puff', 64, 64, g => { for (let k = 0; k < 12; k++) { g.fillStyle(0xffffff, .09); g.fillCircle(32, 32, 31 * (1 - k * .075)); } });
  T('casing', 6, 3, g => { g.fillStyle(0x3a2a08); g.fillRect(0, 0, 6, 3); g.fillStyle(0xd8b04a); g.fillRect(.5, .5, 5, 2); g.fillStyle(0xfff0b0); g.fillRect(1, .5, 3, .8); });
  T('print', 8, 12, g => { g.fillStyle(0x000000, .5); g.fillEllipse(4, 4, 6, 7); g.fillEllipse(4, 10, 5, 4); });
  T('track', 6, 14, g => { g.fillStyle(0x000000, .45); for (let y = 0; y < 14; y += 3.5) g.fillRect(0, y, 6, 2); });
  T('flake', 6, 6, g => { g.fillStyle(0xffffff, .95); g.fillCircle(3, 3, 2.2); });
  T('drop', 2, 18, g => { g.fillStyle(0xcfe2ff, .65); g.fillRect(0, 0, 2, 18); });
}

export const FxMixin = {
  initFx() {
    makeFxTextures(this);
    const dust = DUST[this.biome] || DUST.summer;
    this.fxPrints = []; this.fxCasings = []; this.fxT = 0;
    // fum: pufuri gri care cresc, urcă și se duc cu vântul
    this.fxSmokeE = this.add.particles(0, 0, 'puff', {
      lifespan: { min: 1600, max: 2800 }, speed: { min: 6, max: 26 }, angle: { min: 240, max: 300 },
      scale: { start: K * .55, end: K * 2.4 }, alpha: { start: .5, end: 0 }, rotate: { min: 0, max: 360 },
      tint: [0x4a4a46, 0x5c5c58, 0x3a3a38, 0x6e6c66], gravityX: 14, gravityY: -8, emitting: false
    }).setDepth(48);
    // praf de sub picioare și de sub roți
    this.fxDustE = this.add.particles(0, 0, 'puff', {
      lifespan: { min: 450, max: 800 }, speed: { min: 6, max: 22 }, scale: { start: K * .14, end: K * .55 },
      alpha: { start: .38, end: 0 }, tint: dust, emitting: false
    }).setDepth(2.6);
    // vreme: ninsoare iarna; ploaie pe unele hărți de vară și toamnă; praf purtat de vânt în deșert
    const R = mulberry32((this.seed | 0) + 9173), roll = R();
    this.weather = this.biome === 'winter' ? 'snow' : (this.biome === 'summer' || this.biome === 'autumn') && roll < .35 ? 'rain' : this.biome === 'desert' && roll < .5 ? 'sand' : null;
    this.fxWxZone = new Phaser.Geom.Rectangle(0, 0, 10, 10);
    if (this.weather) {
      const cfg = this.weather === 'snow'
        ? { lifespan: 5000, speedY: { min: 28, max: 60 }, speedX: { min: -18, max: 6 }, scale: { min: K * .6, max: K * 1.3 }, alpha: { start: .9, end: .2 }, frequency: LOWEND ? 70 : 28, quantity: 1 }
        : this.weather === 'rain'
          ? { lifespan: 520, speedY: { min: 640, max: 760 }, speedX: { min: -120, max: -90 }, rotate: 9, scale: K, alpha: { start: .55, end: .25 }, frequency: LOWEND ? 22 : 7, quantity: 2 }
          : { lifespan: 3200, speedX: { min: 90, max: 160 }, speedY: { min: -8, max: 8 }, scale: { start: K * .25, end: K * .7 }, alpha: { start: .22, end: 0 }, tint: 0xd8c08a, frequency: LOWEND ? 60 : 24, quantity: 1 };
      this.fxWxE = this.add.particles(0, 0, this.weather === 'snow' ? 'flake' : this.weather === 'rain' ? 'drop' : 'puff', cfg).setDepth(58);
      this.fxWxE.addEmitZone({ type: 'random', source: this.fxWxZone });
      if (this.weather === 'rain') this.add.rectangle(0, 0, 9000, 9000, 0x223044, .16).setScrollFactor(0).setDepth(57);
      if (this.weather === 'snow') this.add.rectangle(0, 0, 9000, 9000, 0xdfe8f0, .06).setScrollFactor(0).setDepth(57);
    }
  },

  /* fum după o explozie (mult) sau dintr-o epavă (un puf) */
  fxSmoke(x, y, n) { if (this.fxSmokeE) this.fxSmokeE.explode(n, x, y); },

  /* tub de cartuș aruncat în dreapta armei */
  fxCasing(o, a) {
    const v = this.cam.worldView; if (!v.contains(o.x, o.y)) return;
    const side = a + Math.PI / 2 + (Math.random() - .5) * .6, d = 18 + Math.random() * 16;
    const c = this.add.image(o.x + Math.cos(a) * 8, o.y + Math.sin(a) * 8, 'casing').setScale(K*.6).setDepth(2.7).setRotation(Math.random() * 6.3);
    this.tweens.add({ targets: c, x: c.x + Math.cos(side) * d, y: c.y + Math.sin(side) * d, rotation: c.rotation + 6 + Math.random() * 6, duration: 260, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: 4000, duration: 1500, onComplete: () => c.destroy() });
    this.fxCasings.push(c); if (this.fxCasings.length > MAX_CASINGS) { const old = this.fxCasings.shift(); if (old.active) old.destroy(); }
  },

  fxPrint(x, y, rot, key) {
    const p = this.add.image(x, y, key).setScale(key === 'print' ? K * .5 : K).setRotation(rot + Math.PI / 2).setDepth(1.97).setAlpha(key === 'track' ? .55 : .45);
    this.tweens.add({ targets: p, alpha: 0, delay: key === 'track' ? 9000 : 6000, duration: 3000, onComplete: () => p.destroy() });
    this.fxPrints.push(p); if (this.fxPrints.length > MAX_PRINTS) { const old = this.fxPrints.shift(); if (old.active) old.destroy(); }
  },

  /* ce lasă pe jos cineva care merge: urme în zăpadă și nisip, praf pe drumuri și în deșert */
  fxStep(o, x, y, ang, vehicle) {
    const f = o._fx || (o._fx = { x, y, flip: 1 }), d = Math.hypot(x - f.x, y - f.y);
    if (d > 200) { f.x = x; f.y = y; return; }
    const step = vehicle ? 16 : 22;
    if (d < step) return;
    f.x = x; f.y = y; f.flip = -f.flip;
    const v = this.cam.worldView; if (x < v.x - 60 || x > v.right + 60 || y < v.y - 60 || y > v.bottom + 60) return;
    const tr = this.terrain(x, y); if (tr === 'water') return;
    if (this.houses.some(h => x > h.x && x < h.right && y > h.y && y < h.bottom)) return;   // nu pe podeaua caselor
    const soft = this.biome === 'winter' || this.biome === 'desert' || tr === 'rough';
    const road = this.near(this.rg, x, y, 6);
    const px = Math.cos(ang + Math.PI / 2), py = Math.sin(ang + Math.PI / 2);
    if (soft && !road) {
      if (vehicle) { const w = vehicle.kind === 'tank' ? 18 : 12; this.fxPrint(x + px * w, y + py * w, ang, 'track'); this.fxPrint(x - px * w, y - py * w, ang, 'track'); }
      else this.fxPrint(x + px * 2.5 * f.flip, y + py * 2.5 * f.flip, ang, 'print');
    }
    if (road || this.biome === 'desert' || (vehicle && tr === 'rough')) this.fxDustE.explode(vehicle ? 3 : 1, x - Math.cos(ang) * (vehicle ? 22 : 8), y - Math.sin(ang) * (vehicle ? 22 : 8));
  },

  fxUpdate(dt) {
    const v = this.cam.worldView;
    if (this.fxWxE) this.fxWxZone.setTo(v.x - 120, v.y - (this.weather === 'rain' ? 300 : 80), v.width + 240, v.height + 160);
    // urme pentru soldații care se mișcă (pe jos) și pentru vehiculele conduse
    for (const s of this.soldiers) {
      if (!s.alive || s.state !== 'ground' || s.vehicle) continue;
      const b = s.sprite.body; if (!b || (Math.abs(b.velocity.x) + Math.abs(b.velocity.y)) < 40) { if (s._fx) { s._fx.x = s.x; s._fx.y = s.y; } continue; }
      this.fxStep(s, s.x, s.y, Math.atan2(b.velocity.y, b.velocity.x), null);
    }
    for (const V of this.vehicles) {
      if (!V.alive) continue; const b = V.spr.body;
      if (Math.abs(b.velocity.x) + Math.abs(b.velocity.y) > 30) this.fxStep(V, V.x, V.y, V.ang, V);
    }
    // epavele fumegă
    this.fxT -= dt;
    if (this.fxT <= 0) {
      this.fxT = LOWEND ? .5 : .28;
      for (const V of this.vehicles) if (!V.alive && v.contains(V.x, V.y)) this.fxSmoke(V.x + (Math.random() - .5) * 14, V.y + (Math.random() - .5) * 14, 1);
      for (const q of this.turrets) if (!q.alive && v.contains(q.x, q.y) && Math.random() < .6) this.fxSmoke(q.x, q.y, 1);
    }
  },

  /* vânt: copacii și tufișurile se leagănă puțin, fiecare în ritmul lui */
  fxSway(o, amp) {
    if (LOWEND) return;
    this.tweens.add({ targets: o, angle: { from: -amp, to: amp }, duration: 1800 + Math.random() * 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 2000 });
  }
};
