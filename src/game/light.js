/* Zi, amurg și noapte. Noaptea, un strat întunecat acoperă harta, iar luminile îl „sapă”: lanterna ta, lanternele
   inamicilor, felinarele din sate, reflectoarele bazei, ferestrele caselor, flăcările de la gură, exploziile, epavele care ard.
   Stratul e mic (câteva sute de pixeli) și întins peste ecran: lumina e oricum moale, iar pe telefon merge ușor. */
import { LOWEND } from './config.js';

export const TOD = {
  day: null,
  dusk: { color: 0x3a1f34, alpha: .38, sight: .85 },
  night: { color: 0x050916, alpha: .84, sight: .6 }
};

function makeLightTextures(sc) {
  if (sc.textures.exists('lightDot')) return;
  // pată de lumină: gradient radial alb → transparent
  const c = sc.textures.createCanvas('lightDot', 128, 128), x = c.getContext(), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); c.refresh();
  // con de lanternă: pornește din stânga-mijloc, se deschide spre dreapta și se stinge spre vârf
  const k = sc.textures.createCanvas('lightCone', 256, 128), y = k.getContext();
  const lg = y.createLinearGradient(0, 0, 256, 0); lg.addColorStop(0, 'rgba(255,255,255,1)'); lg.addColorStop(.6, 'rgba(255,255,255,.7)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
  y.fillStyle = lg; y.beginPath(); y.moveTo(0, 56); y.lineTo(256, 0); y.lineTo(256, 128); y.lineTo(0, 72); y.closePath(); y.fill();
  y.globalCompositeOperation = 'destination-in'; const vg = y.createLinearGradient(0, 0, 0, 128);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(.3, 'rgba(0,0,0,1)'); vg.addColorStop(.7, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
  y.fillStyle = vg; y.fillRect(0, 0, 256, 128); k.refresh();
}

export const LightMixin = {
  initLight() {
    const L = TOD[this.tod];
    this.sightMul = L ? L.sight : 1;
    this.flashes = [];
    if (!L) return;
    makeLightTextures(this);
    this.darkRW = LOWEND ? 320 : 480;
    this.dark = this.add.renderTexture(0, 0, this.darkRW, this.darkRW).setOrigin(0).setDepth(24.6);   // pătrat fix, întins pe ecran (fără resize: pe unele telefoane resize lăsa o parte neacoperită)
    this.lDot = this.make.image({ key: 'lightDot', add: false });
    this.lCone = this.make.image({ key: 'lightCone', add: false }).setOrigin(0, .5);
    // lumini fixe: felinar în fiecare sat, reflectoare la colțurile bazei, ferestre în case
    this.lamps = [];
    for (const v of this.villages) { this.lamps.push({ x: v.x, y: v.y, r: 210, a: .95, flick: true }); if (this.textures.exists('spr_prop_lantern')) this.add.image(v.x, v.y, 'spr_prop_lantern').setScale(.45).setDepth(6); }
    const B = this.base; if (B) for (const [x, y] of [[B.x, B.y], [B.right, B.y], [B.x, B.bottom], [B.right, B.bottom]]) this.lamps.push({ x, y, r: 230, a: .9 });
    for (const h of this.houses) if (Math.random() < .7) this.lamps.push({ x: h.centerX, y: h.centerY, r: Math.min(h.width, h.height) * .75, a: .55 });
  },

  /* o lumină scurtă: flacăra de la gură, o explozie */
  addFlash(x, y, r, ttl) { if (this.dark) this.flashes.push({ x, y, r, ttl, t0: ttl }); },

  updateLight(dt, time) {
    if (!this.dark) return;
    const L = TOD[this.tod], v = this.cam.worldView, RW = this.darkRW, RH = RW, k = RW / v.width, ky = RH / v.height;
    this.dark.setPosition(v.x, v.y).setDisplaySize(v.width, v.height);
    this.dark.clear(); this.dark.fill(L.color, L.alpha);
    const vis = (x, y, r) => x + r > v.x && x - r < v.right && y + r > v.y && y - r < v.bottom;
    const dot = (x, y, r, a) => { if (!vis(x, y, r)) return; this.lDot.setPosition((x - v.x) * k, (y - v.y) * ky).setScale(r * 2 * k / 128, r * 2 * ky / 128).setAlpha(a); this.dark.erase(this.lDot); };
    const cone = (x, y, ang, len, a) => { if (!vis(x, y, len)) return; const sx = Math.cos(ang) * k, sy = Math.sin(ang) * ky, kk = Math.hypot(sx, sy), kp = Math.hypot(-Math.sin(ang) * k, Math.cos(ang) * ky); this.lCone.setPosition((x - v.x) * k, (y - v.y) * ky).setScale(len * kk / 256, len * kp / 256 * .9).setRotation(Math.atan2(sy, sx)).setAlpha(a); this.dark.erase(this.lCone); };
    for (const l of this.lamps) dot(l.x, l.y, l.r, l.flick ? l.a * (.9 + Math.sin(time / 90 + l.x) * .05 + Math.random() * .05) : l.a);
    const P = this.player;
    // elicopterul are reflector
    if (this.heli && this.heli.visible) dot(this.heli.x, this.heli.y, 240, .9);
    // soldații: o pată mică în jur și lanterna în direcția în care privesc
    for (const s of this.soldiers) {
      if (!s.alive) continue;
      if (s.state === 'air') { dot(s.x, s.y, s.isPlayer ? 160 : 70, .7); continue; }
      if (s.state !== 'ground' || s.vehicle) continue;
      if (s.isPlayer) { dot(s.x, s.y, 175, 1); cone(s.x, s.y, s.sprite.rotation, 470, .95); }
      else if (!s.hidden) { dot(s.x, s.y, 46, .5); cone(s.x, s.y, s.sprite.rotation, 300, .7); }
    }
    // vehicule: faruri; epavele ard
    for (const V of this.vehicles) {
      if (V.alive && (V.driver || V.enemy)) { dot(V.x, V.y, 120, .8); cone(V.x, V.y, V.ang, V.kind === 'jeep' ? 520 : 440, .95); }
      else if (!V.alive) dot(V.x, V.y, 130, .6 + Math.random() * .25);
    }
    for (const q of this.turrets) if (!q.alive) dot(q.x, q.y, 100, .5 + Math.random() * .2);
    if (P && P.vehicle) dot(P.x, P.y, 150, .9);
    // flăcări și explozii, care se sting repede
    for (let i = this.flashes.length - 1; i >= 0; i--) { const f = this.flashes[i]; f.ttl -= dt; if (f.ttl <= 0) { this.flashes.splice(i, 1); continue; } dot(f.x, f.y, f.r, Math.min(1, f.ttl / f.t0 * 1.4)); }
  }
};
