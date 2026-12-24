/* Campania: așezarea obiectivelor și a inamicilor pe hartă, verificarea obiectivelor, încărcături explozive și sprijin aerian.
   Funcțiile de aici devin metode ale scenei Play (vezi Object.assign la final). */
import Phaser from 'phaser';
import { t } from '../i18n.js';
import { ui } from '../ui/hud.js';
import { mkWeapon, clamp, CALLSIGNS, fmt, BOOM, DPR } from './config.js';
import { Soldier, Vehicle } from './entities.js';
import { K } from './textures.js';

export const PLANT = 2.5, FUSE = 4;
export const MBOOM = {
  charge: { r: 150, dmg: 140, tankDmg: 5000, turretDmg: 600, bomb: true, ant: 999 },
  strike: { r: 125, dmg: 150, tankDmg: 260, turretDmg: 400, ant: 200 }
};

export const MissionMixin = {
  /* un punct liber (fără apă, ziduri, copaci) aproape de (cx,cy) */
  spot(cx, cy, rad, tries = 40) {
    const W = this.W;
    for (let i = 0; i < tries; i++) {
      const a = Math.random() * 6.283, d = Math.random() * rad, x = clamp(cx + Math.cos(a) * d, 70, W - 70), y = clamp(cy + Math.sin(a) * d, 70, W - 70);
      if (this.wetNear(x, y, 22)) continue;
      if (this.wallRects.some(r => x > r.x - 22 && x < r.right + 22 && y > r.y - 22 && y < r.bottom + 22)) continue;
      if (this.solids.some(o => Math.abs(o.x - x) < 30 && Math.abs(o.y - y) < 30)) continue;
      return { x, y };
    }
    return { x: clamp(cx, 70, W - 70), y: clamp(cy, 70, W - 70) };
  },
  farSpot(minD, avoid = []) {
    const W = this.W, R = this.rng;
    let best = null, bd = -1;
    for (let i = 0; i < 160; i++) {
      const x = W * .1 + R() * W * .8, y = W * .1 + R() * W * .8;
      if (this.wetNear(x, y, 60) || this.near(this.rg, x, y, 30)) continue;
      if (this.houses.some(h => x > h.x - 50 && x < h.right + 50 && y > h.y - 50 && y < h.bottom + 50)) continue;
      if (x > this.base.x - 120 && x < this.base.right + 120 && y > this.base.y - 120 && y < this.base.bottom + 120) continue;
      const ds = Math.hypot(x - this.start.x, y - this.start.y), da = Math.min(9999, ...avoid.map(p => Math.hypot(p.x - x, p.y - y)));
      const score = Math.min(ds, minD) + Math.min(da, 520);
      if (ds >= minD && da >= 520) return this.spot(x, y, 10);
      if (score > bd) { bd = score; best = { x, y }; }
    }
    return this.spot(best.x, best.y, 10);
  },
  edgeSpot() {
    const W = this.W, R = this.rng;
    for (let i = 0; i < 80; i++) {
      const side = Math.floor(R() * 4), u = W * .15 + R() * W * .7, m = 150;
      const x = side === 0 ? m : side === 1 ? W - m : u, y = side === 2 ? m : side === 3 ? W - m : u;
      if (this.wetNear(x, y, 90) || this.nearBase(x, y)) continue;
      if (this.houses.some(h => x > h.x - 80 && x < h.right + 80 && y > h.y - 80 && y < h.bottom + 80)) continue;
      return this.spot(x, y, 20);
    }
    return this.spot(160, 160, 60);
  },

  setupMission() {
    const M = this.mission, P = this.player, b = this.bonus || {}, W = this.W, R = this.rng;
    M.has = k => M.objs.some(o => o.t === k);
    this.sight = 270 + 50 * M.diff; this.radio = !!b.radio;
    // jucătorul începe pe sol, la marginea hărții (inserție)
    const st = this.start;
    P.state = 'ground'; P.sprite.setActive(true).setVisible(true); P.sprite.enableBody(true, st.x, st.y, true, true); P.landedAt = this.time.now;
    P.sprite.setRotation(Math.atan2(W / 2 - st.y, W / 2 - st.x));
    P.maxHp = P.hp = b.hp || 100; P.dmgMul = b.dmg || 1; P.armor = b.armor || 0; P.medkits = b.medkits || 0; P.grenades = b.grenades || 0; P.strikes = b.strikes || 0;
    if (b.weapon) P.take([{ type: 'weapon', id: b.weapon, ammo: b.weapon === 'rifle' ? 120 : 150 }]);
    // postul de lunetist: fără armă principală o primești direct, altfel te așteaptă într-o cutie lângă start
    if (b.sniper) {
      if (!b.weapon) P.take([{ type: 'weapon', id: 'sniper', ammo: 20 }]);
      else { const a = Math.atan2(W / 2 - st.y, W / 2 - st.x) + .9; this.addBag(st.x + Math.cos(a) * 70, st.y + Math.sin(a) * 70, [{ type: 'weapon', id: 'sniper', ammo: 20 }], 'crate'); }
    }
    if (b.launcher) { P.take([{ type: 'weapon', id: 'javelin', ammo: 2 }]); P.cur = P.weapons[1] ? 1 : 0; }
    this.extract = { x: st.x, y: st.y, r: 120 };
    this.add.circle(st.x, st.y, 120).setStrokeStyle(3, 0x8dff8a, .55).setDepth(1.6);

    const centers = [];
    if (M.has('intel')) {
      const far = this.houses.filter(h => Math.hypot(h.centerX - st.x, h.centerY - st.y) > W * .35);
      const h = (far.length ? far : this.houses).sort((a, c) => Math.hypot(c.centerX - st.x, c.centerY - st.y) - Math.hypot(a.centerX - st.x, a.centerY - st.y))[Math.floor(R() * Math.min(3, far.length || 1))];
      this.intelBag = { x: h.centerX, y: h.centerY, items: [{ type: 'intel' }], empty: false, opened: false, crate: false, intel: true, spr: this.add.image(h.centerX, h.centerY, 'intel').setScale(K).setDepth(4) };
      this.bags.push(this.intelBag); centers.push({ x: h.centerX, y: h.centerY, w: 1.3 });
    }
    if (M.has('sabotage')) {
      const n = M.objs.find(o => o.t === 'sabotage').n, pts = [];
      for (let i = 0; i < n; i++) {
        const p = this.farSpot(W * .3, pts); pts.push(p);
        const spr = this.physics.add.staticImage(p.x, p.y, 'antenna').setScale(K).refreshBody().setDepth(6); spr.body.setCircle(18, 6, 6); this.solids.push(spr);
        this.antennas.push({ x: p.x, y: p.y, hp: 180, alive: true, spr }); centers.push({ x: p.x, y: p.y, w: 1 });
      }
    }
    if (M.has('bomb')) {
      const p = this.farSpot(W * .28, [{ x: this.base.centerX, y: this.base.centerY }]);
      this.secret = { x: p.x, y: p.y, found: false, bomb: true };
      this.xmark = this.add.image(p.x, p.y, 'xmark').setScale(K).setDepth(3);
      centers.push({ x: this.base.centerX, y: this.base.centerY, w: 1.4 }, { x: p.x, y: p.y, w: .5 });
    }
    if (M.has('turrets')) {
      centers.push({ x: this.base.centerX, y: this.base.centerY, w: 1.2 });
      for (let i = 0; i < 2; i++) { const c = this.spot(st.x + (i ? 60 : -60), st.y + 40, 60); this.addBag(c.x, c.y, [{ type: 'weapon', id: 'javelin', ammo: 3 }, { type: 'grenade', n: 1 }], 'crate'); }
    }
    if (M.has('hvt')) {
      const vs = this.villages.filter(v => Math.hypot(v.x - st.x, v.y - st.y) > W * .3);
      const c = M.has('turrets') ? { x: this.base.centerX + 40, y: this.base.centerY - 60 } : vs.length ? vs[Math.floor(R() * vs.length)] : this.farSpot(W * .4);
      const p = this.spot(c.x, c.y, 50);
      M.cmd = this.spawnEnemy(p.x, p.y, { tex: 'officer', hp: 220, armor: 100, w: 'rifle', post: p, pr: 60, cmd: true });
      M.cmd.tint = null; centers.push({ x: p.x, y: p.y, w: 1.3 });
    }
    if (M.has('hold')) {
      const v = this.villages.slice().sort((a, c) => Math.hypot(a.x - W / 2, a.y - W / 2) - Math.hypot(c.x - W / 2, c.y - W / 2))[0];
      const p = this.spot(v ? v.x : W / 2, v ? v.y : W / 2, 40);
      this.holdPt = { x: p.x, y: p.y, r: 170 }; M.holdT = 0; M.waveT = 4;
      this.add.image(p.x, p.y, 'flag').setScale(K).setDepth(8);
      this.holdRing = this.add.circle(p.x, p.y, 170).setStrokeStyle(4, 0xff7a1a, .7).setDepth(1.6);
    }
    // eliminare: echipe în sate, în case, în avanpost și la întâmplare
    const elim = M.objs.find(o => o.t === 'elim');
    if (elim) {
      const spots = [...this.villages.map(v => ({ x: v.x, y: v.y })), ...this.houses.map(h => ({ x: h.centerX, y: h.centerY })), { x: this.base.centerX, y: this.base.centerY }]
        .filter(p => Math.hypot(p.x - st.x, p.y - st.y) > 650);
      let left = elim.n;
      const pat = Math.round(elim.n * .25);
      while (left > pat) {
        const c = spots.length ? spots.splice(Math.floor(R() * spots.length), 1)[0] : this.farSpot(700);
        const k = Math.min(left - pat, 2 + Math.floor(R() * 3));
        for (let i = 0; i < k; i++) { const p = this.spot(c.x, c.y, 130); this.spawnEnemy(p.x, p.y, { post: p, pr: 110 }); }
        left -= k;
      }
      for (let i = 0; i < left; i++) this.spawnPatrol();
    }
    // gărzi la obiective, plus patrule
    const G = M.guards, tw = centers.reduce((a, c) => a + c.w, 0);
    if (G && centers.length) {
      let given = 0;
      centers.forEach((c, i) => {
        const k = i === centers.length - 1 ? G - given : Math.round(G * c.w / tw); given += k;
        for (let j = 0; j < k; j++) { const p = this.spot(c.x, c.y, 170); this.spawnEnemy(p.x, p.y, { post: p, pr: 90 }); }
      });
    }
    for (let i = 0; i < M.patrols; i++) this.spawnPatrol();
    for (const q of this.turrets) q.dmgMul = .5 + .25 * M.diff;   // turelele inamice lovesc mai slab
    M.objs.forEach(o => { o.done = false; });
    M.enemiesTotal = this.soldiers.filter(s => s.team === 'e').length;
  },

  spawnPatrol() {
    const W = this.W, pts = [];
    for (let i = 0; i < 3; i++) pts.push(this.farSpot(500, pts.length ? [pts[pts.length - 1]] : []));
    const s = this.spawnEnemy(pts[0].x, pts[0].y, {});
    s.ai.route = pts; s.ai.ri = 1;
    return s;
  },

  spawnEnemy(x, y, o = {}) {
    const M = this.mission, R = Math.random, n = this._en = (this._en || 0) + 1;
    const name = o.cmd ? t('enemy.cmd') : CALLSIGNS[n % CALLSIGNS.length] + (n >= CALLSIGNS.length ? ' ' + n : '');
    const s = new Soldier(this, false, name, { team: 'e', tex: o.tex || 'enemy' });
    const wid = o.w || M.wp[Math.floor(R() * M.wp.length)];
    if (wid !== 'pistol') { const w = mkWeapon(wid); w.reserve = w.magSize * 6; s.weapons[1] = w; s.cur = 1; }
    if (R() < .06 * M.diff) s.grenades = 1;
    s.dmgMul = .5 + .3 * M.diff;   // gloanțele inamicilor lovesc mai slab la începutul campaniei
    if (o.hp) s.hp = s.maxHp = o.hp;
    if (o.armor) s.armor = o.armor;
    s.cmd = !!o.cmd;
    s.state = 'ground'; s.sprite.setActive(true).setVisible(true); s.sprite.enableBody(true, x, y, true, true); s.landedAt = this.time.now;
    s.sprite.setRotation(R() * 6.283);
    Object.assign(s.ai, {
      post: o.post || null, pr: o.pr || 100, route: null, ri: 0, wait: R() * 3, alert: false, alertT: 0, last: null, hold: !!o.hold, seed: R() * 100,
      err: clamp(.42 / M.diff, .2, 1), react: 1300 / M.diff
    });
    if (this.wired) this.wireSoldier(s);
    return s;
  },

  /* un inamic te-a văzut: îi anunță pe cei din jur */
  alertSquad(me, x, y) {
    for (const s of this.soldiers) {
      if (!s.alive || s.team !== me.team || s === me || s.ai.alert) continue;
      if (Math.hypot(s.x - me.x, s.y - me.y) < 380) { s.ai.alert = true; s.ai.alertT = 16; s.ai.last = { x: x + (Math.random() - .5) * 80, y: y + (Math.random() - .5) * 80 }; }
    }
  },
  /* împușcături și explozii: inamicii din apropiere vin să vadă ce se întâmplă */
  noise(x, y, r) {
    const P = this.player;
    for (const s of this.soldiers) {
      if (!s.alive || s.team !== 'e' || s.ai.enemy) continue;
      if (Math.hypot(s.x - x, s.y - y) < r) { s.ai.alert = true; s.ai.alertT = 16; s.ai.last = { x: P.x + (Math.random() - .5) * 140, y: P.y + (Math.random() - .5) * 140 }; }
    }
  },

  onPickup(type) {
    const P = this.player;
    if (type === 'intel') { this.mission.intel = true; ui.feed(t('feed.intel'), true); this.time.delayedCall(600, () => this.float(P.x, P.y - 40, t('float.extract'), '#8dff8a')); }
    if (type === 'bomb') { P.hasBomb = true; ui.feed(t('feed.bomb'), true); this.time.delayedCall(600, () => this.float(P.x, P.y - 40, t('float.bombHint'), '#ff9b6b')); }
  },
  armoredHit(V) { this.float(V.x, V.y - 46, t('float.armored'), '#ff9b6b'); },

  /* ținta pentru încărcătura explozivă: antenă sau tancul inamic (doar dacă ai bomba) */
  plantTarget() {
    const P = this.player;
    for (const A of this.antennas) if (A.alive && Math.hypot(A.x - P.x, A.y - P.y) < 62) return A;
    const T = this.enemyTank;
    if (T && T.alive && Math.hypot(T.x - P.x, T.y - P.y) < 85) return T;
    return null;
  },
  armCharge(target) {
    const P = this.player, isTank = target === this.enemyTank;
    if (isTank) P.hasBomb = false;
    const x = target.x + (isTank ? 0 : 14), y = target.y + (isTank ? 0 : 14), c = this.add.image(x, y, 'charge').setScale(K).setDepth(16);
    const txt = this.add.text(x, y - 26, '', { fontFamily: 'Black Ops One, sans-serif', fontSize: '20px', color: '#ff5a3a', stroke: '#000', strokeThickness: 4, resolution: DPR * 1.5 }).setOrigin(.5).setDepth(60);
    this.float(P.x, P.y - 30, t('float.runAway'), '#ff9b6b');
    let left = FUSE;
    const tick = () => {
      txt.setText(String(left)); this.tweens.add({ targets: c, scale: 1.4 * K, duration: 120, yoyo: true });
      if (left-- <= 0) { txt.destroy(); c.destroy(); this.explode(x, y, MBOOM.charge, P, true); return; }
      this.time.delayedCall(1000, tick);
    };
    tick();
  },
  callStrike(x, y) {
    const P = this.player; P.strikes--;
    const ring = this.add.circle(x, y, 130).setStrokeStyle(4, 0xff3b2a, .9).setDepth(30), dot = this.add.circle(x, y, 10, 0xff3b2a, .9).setDepth(30);
    this.tweens.add({ targets: ring, scale: .3, duration: 1800, ease: 'Quad.easeIn' });
    ui.feed(t('feed.strike'), true);
    this.time.delayedCall(1900, () => {
      ring.destroy(); dot.destroy();
      const a = Math.random() * 6.283;
      [-1, 0, 1].forEach((k, i) => this.time.delayedCall(i * 170, () => this.explode(x + Math.cos(a) * k * 70, y + Math.sin(a) * k * 70, MBOOM.strike, P, true)));
    });
  },

  updateMission(dt, time) {
    const M = this.mission, P = this.player;
    if (!M || this.over) return;
    // tancul inamic: turela urmărește jucătorul și trage
    const T = this.enemyTank;
    if (T && T.alive) {
      const ok = P.alive && P.state === 'ground', d = ok ? Math.hypot(P.x - T.x, P.y - T.y) : 1e9;
      if (ok && d < 620 && !(P.hidden && d > 150) && this.los(T.x, T.y, P.x, P.y)) {
        const a = Math.atan2(P.y - T.y, P.x - T.x); T.tang = Phaser.Math.Angle.RotateTo(T.tang, a, 1.6 * dt);
        if (!T.seen) { T.seen = true; this.noise(T.x, T.y, 600); }
        if (Math.abs(Phaser.Math.Angle.Wrap(a - T.tang)) < .12 && time - T.last > 3400 - M.diff * 400) {
          T.last = time; this.fireRocket(T, T.tang + (Math.random() - .5) * .08, { ...BOOM.shell, dmg: 45 }, P.x, P.y, T);
          const f = this.add.image(T.x + Math.cos(T.tang) * 50, T.y + Math.sin(T.tang) * 50, 'flash').setRotation(T.tang).setScale(2 * K).setDepth(16); this.time.delayedCall(70, () => f.destroy());
        }
      } else { T.seen = false; T.tang += dt * .3; }
    }
    if (P.alive && P.hp < P.maxHp && time - (P.hurtAt || 0) > 5000) P.hp = Math.min(P.maxHp, P.hp + 4 * dt);
    // ține poziția: valuri de inamici, cronometru doar cât stai în cerc
    if (this.holdPt) {
      const h = this.holdPt, inside = P.alive && P.state === 'ground' && Math.hypot(P.x - h.x, P.y - h.y) < h.r;
      if (inside) { M.holdT += dt; M.holdOn = true; }
      this.holdRing.setStrokeStyle(4, inside ? 0x8dff8a : 0xff7a1a, .75);
      if (M.holdOn) {
        M.waveT -= dt;
        const alive = this.soldiers.filter(s => s.alive && s.team === 'e').length;
        if (M.waveT <= 0 && alive < 18) {
          M.waveT = 25; const n = 2 + Math.round(M.diff * 1.5);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.283, d = 750 + Math.random() * 250, p = this.spot(clamp(h.x + Math.cos(a) * d, 90, this.W - 90), clamp(h.y + Math.sin(a) * d, 90, this.W - 90), 120);
            const s = this.spawnEnemy(p.x, p.y, { hold: true }); s.ai.alert = true; s.ai.alertT = 30; s.ai.last = { x: h.x, y: h.y };
          }
          ui.feed(t('feed.wave'), true);
        }
      }
    }
    // obiective
    let all = true;
    for (const o of M.objs) {
      if (!o.done) {
        o.done = this.objDone(o);
        if (o.done) { ui.feed(t('feed.objDone', { o: this.objName(o) }), true); this.cam.flash(200, 140, 255, 140); }
      }
      all = all && o.done;
    }
    if (all) this.endMission(true);
  },
  objDone(o) {
    const M = this.mission, P = this.player;
    switch (o.t) {
      case 'elim': return !this.soldiers.some(s => s.alive && s.team === 'e');
      case 'intel': return !!M.intel && P.alive && Math.hypot(P.x - this.extract.x, P.y - this.extract.y) < this.extract.r;
      case 'sabotage': return this.antennas.every(a => !a.alive);
      case 'bomb': return !!this.enemyTank && !this.enemyTank.alive;
      case 'hvt': return !!M.cmd && !M.cmd.alive;
      case 'turrets': return this.turrets.every(q => !q.alive);
      case 'hold': return M.holdT >= o.s;
    }
    return false;
  },
  objName(o) { return t('obj.' + o.t + '.short'); },
  /* rândurile din HUD: [{txt, done}] */
  objLines() {
    const M = this.mission, P = this.player;
    return M.objs.map(o => {
      let txt;
      switch (o.t) {
        case 'elim': { const left = this.soldiers.filter(s => s.alive && s.team === 'e').length; txt = t('obj.elim.hud', { k: M.enemiesTotal - left, n: M.enemiesTotal }); break; }
        case 'intel': txt = t(M.intel ? 'obj.intel.hud2' : 'obj.intel.hud'); break;
        case 'sabotage': txt = t('obj.sabotage.hud', { k: this.antennas.filter(a => !a.alive).length, n: this.antennas.length }); break;
        case 'bomb': txt = t(P.hasBomb ? 'obj.bomb.hud2' : this.secret && this.secret.found ? 'obj.bomb.hud3' : 'obj.bomb.hud'); break;
        case 'hvt': txt = t('obj.hvt.hud'); break;
        case 'turrets': txt = t('obj.turrets.hud', { k: this.turrets.filter(q => !q.alive).length, n: this.turrets.length }); break;
        case 'hold': txt = t('obj.hold.hud', { t: fmt(Math.max(0, o.s - M.holdT)) }); break;
      }
      return { txt, done: o.done };
    });
  },
  endMission(win) {
    if (this.over) return; this.over = true;
    const s = this.summary(win, 0, false);
    if (win) { ui.feed(t('feed.missionDone'), true); this.cam.flash(400, 200, 255, 200); }
    this.time.delayedCall(win ? 1600 : 1300, () => this.onEnd && this.onEnd(s));
  }
};
