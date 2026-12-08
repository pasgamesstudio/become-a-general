// Generatorul de hărți: întâi PLANUL (doar date, pe celule), apoi VERIFICAREA, apoi DESENUL.
// Unități: celula de lucru are 20 px; o zonă are ~512 px (8 × 8 m). Fiecare obiect are o regulă și ocupă celulele lui,
// așa că nimic nu se poate pune peste altceva. Dacă planul încalcă o regulă, se generează altul (alt seed derivat).
import Phaser from 'phaser';
import { genLoot, clamp, mulberry32, shuffle } from './config.js';
import { K } from './textures.js';

const R_ = Phaser.Geom.Rectangle;
// valori în grila de ocupare (og)
const OCC = { house: 1, camp: 2, plaza: 3, solid: 4, door: 5 };

export const MapGenMixin = {
  /* ------------------------------------------------------------ plan + verificare + desen */
  genMap() {
    const base = (this.seed | 0);
    let ok = false; this.genLog = [];
    for (let attempt = 0; attempt < 12 && !ok; attempt++) {
      this.rng = mulberry32(base + attempt * 7919);
      this.planReset();
      const steps = ['planWater', 'planRoughAll', 'planVillages', 'planCamp', 'planHouses', 'planRoads', 'planNature', 'validatePlan'];
      ok = true; for (const st of steps) { if (!this[st]()) { ok = false; (this.genLog = this.genLog || []).push(st); break; } }
      this.genAttempts = attempt + 1;
    }
    this.buildMap();
  },

  planReset() {
    const W = this.W, C = 20, n = Math.ceil(W / C);
    Object.assign(this, {
      wc: C, wn: n, wg: new Uint8Array(n * n), rg: new Uint8Array(n * n), sg: new Uint8Array(n * n),
      og: new Uint8Array(n * n), rv: new Uint8Array(n * n),
      water: [], bridges: [], roads: [], rough: [], villages: [], riverPts: [], hplan: [], nat: null, secret: null, roadFail: 0, wn2: null
    });
    this.houses.length = 0;
  },

  /* ---------- apa: fără apă, 1–2 lacuri, un râu, sau râu + lac ---------- */
  planWater() {
    const W = this.W, R = this.rng, B = this.B, TAU = 6.2832, circ = this.water;
    const r = R(), big = this.sizeKey !== 'mica';
    let type = r < .2 ? 'none' : r < .5 ? 'lakes' : r < .8 ? 'river' : 'both';
    if (B.noRiver && (type === 'river' || type === 'both')) type = R() < .5 ? 'none' : 'lakes';
    this.waterType = type;
    if (type === 'river' || type === 'both') {
      const side = R() < .5, a0 = .18 + R() * .64, a1 = .18 + R() * .64, A = side ? { x: a0 * W, y: -80 } : { x: -80, y: a0 * W }, Z = side ? { x: a1 * W, y: W + 80 } : { x: W + 80, y: a1 * W };
      const dx = Z.x - A.x, dy = Z.y - A.y, L = Math.hypot(dx, dy), px = -dy / L, py = dx / L, amp = W * .04 + R() * W * .04, f = 1 + R() * 1.1, ph = R() * TAU, steps = Math.ceil(L / 22);
      const rc = [];
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, o = Math.sin(t * f * TAU + ph) * amp + Math.sin(t * f * 2.3 * TAU + ph * 1.7) * amp * .3, x = A.x + dx * t + px * o, y = A.y + dy * t + py * o;
        this.riverPts.push({ x, y }); const c = { x, y, r: 52 + Math.sin(t * 9 + ph) * 10 }; circ.push(c); rc.push(c);
      }
      for (const c of rc) { this.markCircle(this.wg, c.x, c.y, c.r, 1); this.markCircle(this.rv, c.x, c.y, c.r, 1); }
    }
    const nl = type === 'lakes' ? (big ? 1 + (R() < .6 ? 1 : 0) : 1) + (this.sizeKey === 'mare' && R() < .4 ? 1 : 0) : type === 'both' ? 1 : 0;
    const lakes = [];
    for (let l = 0; l < nl; l++) {
      let ok = false;
      for (let tr = 0; tr < 60 && !ok; tr++) {
        const Rr = 90 + R() * 70, cx = W * .18 + R() * W * .64, cy = W * .18 + R() * W * .64;
        if (this.riverPts.some(p => Math.hypot(p.x - cx, p.y - cy) < Rr + 260)) continue;
        if (lakes.some(q => Math.hypot(q.x - cx, q.y - cy) < q.r + Rr + 320)) continue;
        lakes.push({ x: cx, y: cy, r: Rr }); ok = true;
        const parts = [{ x: cx, y: cy, r: Rr }];
        for (let i = 0; i < 6; i++) { const a = R() * TAU, d = Rr * (.35 + R() * .45); parts.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: Rr * (.45 + R() * .3) }); }
        for (const c of parts) { circ.push(c); this.markCircle(this.wg, c.x, c.y, c.r, 1); }
      }
    }
    return true;
  },
  planRoughAll() { this.genRough(); return true; },

  /* ---------- sate: piețe departe de apă și între ele ---------- */
  planVillages() {
    const W = this.W, R = this.rng, nv = { mica: 2, medie: 3, mare: 4 }[this.sizeKey];
    for (let i = 0; i < 400 && this.villages.length < nv; i++) {
      const x = W * .16 + R() * W * .68, y = W * .16 + R() * W * .68;
      if (this.wetNear(x, y, 260) || this.near(this.sg, x, y, 80)) continue;
      if (this.villages.some(v => Math.hypot(v.x - x, v.y - y) < W * .27)) continue;
      this.villages.push({ x, y });
    }
    if (this.villages.length < 2) return false;
    for (const v of this.villages) { this.markCircle(this.og, v.x, v.y, 70, OCC.plaza); this.markCircle(this.rg, v.x, v.y, 62, 1, this.wg); }
    return true;
  },

  /* ---------- tabăra militară: un singur loc, departe de sate și de apă ---------- */
  planCamp() {
    const W = this.W, R = this.rng, bw = 500, bh = 420;
    for (let i = 0; i < 300; i++) {
      const r = new R_(W * .14 + R() * (W * .72 - bw), W * .14 + R() * (W * .72 - bh), bw, bh);
      if (this.rectWet(r, 90)) continue;
      if (this.villages.some(v => Math.hypot(v.x - r.centerX, v.y - r.centerY) < Math.min(820, W * .25))) continue;
      this.base = r;
      const v0 = this.villages.slice().sort((p, q) => Math.hypot(p.x - r.centerX, p.y - r.centerY) - Math.hypot(q.x - r.centerX, q.y - r.centerY))[0];
      const dx = v0.x - r.centerX, dy = v0.y - r.centerY; this.baseVert = Math.abs(dy) > Math.abs(dx);
      this.gate = this.baseVert ? { x: r.centerX, y: dy < 0 ? r.y - 34 : r.bottom + 34 } : { x: dx < 0 ? r.x - 34 : r.right + 34, y: r.centerY };
      this.gate2 = this.baseVert ? { x: r.centerX, y: dy < 0 ? r.bottom + 34 : r.y - 34 } : { x: dx < 0 ? r.right + 34 : r.x - 34, y: r.centerY };
      this.occRect(new R_(r.x - 50, r.y - 50, r.width + 100, r.height + 100), OCC.camp);
      // culoarul porții rămâne liber, ca drumul să ajungă la poartă
      for (const g of [this.gate, this.gate2]) { const C = this.wc, n = this.wn; for (let dy = -40; dy <= 40; dy += C) for (let dx = -40; dx <= 40; dx += C) { const i = this.cell(g.x + dx, g.y + dy); if (i >= 0) this.og[i] = 0; } }
      return true;
    }
    return false;
  },

  /* ---------- case: în jurul piețelor, cu ușa spre piață; câteva ferme izolate ---------- */
  planHouses() {
    const W = this.W, R = this.rng, H = this.houses, want = this.cfg.houses, V = this.villages;
    const sideTo = (r, tx, ty) => { const dx = tx - r.centerX, dy = ty - r.centerY; return Math.abs(dx) / r.width > Math.abs(dy) / r.height ? (dx < 0 ? 'l' : 'r') : (dy < 0 ? 't' : 'b'); };
    let tries = 0;
    while (H.length < want && tries++ < 3000) {
      const w = 234 + R() * 180 | 0, h = 208 + R() * 140 | 0, farm = !V.length || R() > .84;
      let cx, cy, tgt;
      if (!farm) { const v = V[H.length % V.length], a = R() * 6.283, d = 190 + R() * 260; cx = v.x + Math.cos(a) * d; cy = v.y + Math.sin(a) * d; tgt = v; }
      else { cx = 220 + R() * (W - 440); cy = 220 + R() * (W - 440); tgt = V.slice().sort((p, q) => Math.hypot(p.x - cx, p.y - cy) - Math.hypot(q.x - cx, q.y - cy))[0]; }
      const x = clamp(cx - w / 2, 160, W - 160 - w), y = clamp(cy - h / 2, 160, W - 160 - h), r = new R_(x, y, w, h);
      if (this.rectWet(r, 60) || this.rectHits(this.sg, r, 6)) continue;
      if (this.rectHitsAny(this.og, new R_(x - 40, y - 40, w + 80, h + 80))) continue;
      if (this.rectHits(this.rg, r, 20)) continue;
      const s = sideTo(r, tgt.x, tgt.y), len = s === 't' || s === 'b' ? w : h, gap = 64;
      const p = Math.round((len - gap) / 2 + (R() - .5) * Math.max(0, len - gap - 120));
      const doors = new Map([[s, p]]);
      if (R() < .35) { const o = { t: 'b', b: 't', l: 'r', r: 'l' }[s], L2 = o === 't' || o === 'b' ? w : h; doors.set(o, Math.round(40 + R() * (L2 - gap - 80))); }
      const fronts = [...doors].map(([sd, pp]) => this.doorFront(r, sd, pp, gap));
      if (fronts.some(f => this.inWater(f.x, f.y) || f.x < 60 || f.y < 60 || f.x > W - 60 || f.y > W - 60)) continue;
      this.occRect(new R_(x - 20, y - 20, w + 40, h + 40), OCC.house);
      for (const f of fronts) this.markCircle(this.og, f.x, f.y, 36, OCC.door);
      H.push(r); this.hplan.push({ r, doors, fronts, village: farm ? null : tgt });
    }
    return H.length >= Math.min(want, 4);
  },
  doorFront(r, s, p, gap) {
    const m = 44;
    if (s === 't') return { x: r.x + p + gap / 2, y: r.y - m };
    if (s === 'b') return { x: r.x + p + gap / 2, y: r.bottom + m };
    if (s === 'l') return { x: r.x - m, y: r.y + p + gap / 2 };
    return { x: r.right + m, y: r.y + p + gap / 2 };
  },

  /* ---------- drumuri: traseu căutat pe celule (A*), ocolesc casele, tabăra și lacurile; trec râul doar pe pod ---------- */
  planRoads() {
    const V = this.villages, nodes = [...V, { ...this.gate, gate: true }];
    const done = [nodes[0]], left = nodes.slice(1);
    while (left.length) {
      let best = null;
      for (const a of done) for (const q of left) { const d = Math.hypot(a.x - q.x, a.y - q.y); if (!best || d < best.d) best = { a, q, d }; }
      done.push(best.q); left.splice(left.indexOf(best.q), 1);
      if (!this.routeRoad(best.a, best.q)) { this.genLog.push('mst'); return false; }
    }
    // fiecare ușă e legată de cel mai apropiat drum (sau de piața satului)
    for (const hp of this.hplan) {
      const f = hp.fronts[0], tgt = hp.village || V.slice().sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0];
      if (!this.routeRoad(f, tgt, true)) this.roadFail++;
    }
    return this.roadFail <= 1;
  },
  roadCost(i, allow) {
    const o = this.og[i];
    if ((o === OCC.house || o === OCC.camp) && !allow.has(i)) return Infinity;
    if (this.wg[i]) return this.rv[i] && !this.noNewBridge ? 28 : Infinity;   // râu: scump (pod nou), lac: interzis
    let c = this.rg[i] ? .35 : 1;
    if (this.sg[i]) c += .6;
    if (this.wn2[i]) c += 5;   // lângă mal: drumul se ține la distanță de apă
    return c;
  },
  prepRoadCosts() {
    const n = this.wn, wn2 = new Uint8Array(n * n), m = 3;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (this.wg[y * n + x]) continue;
      let near = false;
      for (let dy = -m; dy <= m && !near; dy++) for (let dx = -m; dx <= m; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n && this.wg[Y * n + X]) { near = true; break; } }
      if (near) wn2[y * n + x] = 1;
    }
    this.wn2 = wn2;
  },
  astar(a, b, allow) {
    const n = this.wn, C = this.wc, idx = (x, y) => y * n + x;
    const sx = clamp(a.x / C | 0, 0, n - 1), sy = clamp(a.y / C | 0, 0, n - 1), tx = clamp(b.x / C | 0, 0, n - 1), ty = clamp(b.y / C | 0, 0, n - 1);
    const s = idx(sx, sy), t = idx(tx, ty), g = new Float32Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), closed = new Uint8Array(n * n);
    const heap = [], push = (f, i) => { heap.push([f, i]); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
    const H = i => { const x = i % n, y = i / n | 0; return Math.hypot(x - tx, y - ty) * .35; };
    g[s] = 0; push(H(s), s); allow.add(s); allow.add(t);
    const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    let it = 0;
    while (heap.length && it++ < 400000) {
      const [, i] = pop(); if (closed[i]) continue; closed[i] = 1; if (i === t) break;
      const x = i % n, y = i / n | 0;
      for (const [dx, dy, w] of D) {
        const X = x + dx, Y = y + dy; if (X < 2 || Y < 2 || X >= n - 2 || Y >= n - 2) continue;
        const j = idx(X, Y); if (closed[j]) continue;
        const c = this.roadCost(j, allow); if (c === Infinity) continue;
        const ng = g[i] + c * w; if (ng < g[j]) { g[j] = ng; from[j] = i; push(ng + H(j), j); }
      }
    }
    if (from[t] < 0 && s !== t) return null;
    const path = []; for (let i = t; i >= 0; i = from[i]) { path.push({ x: (i % n) * C + C / 2, y: (i / n | 0) * C + C / 2 }); if (i === s) break; }
    return path.reverse();
  },
  routeRoad(a, b, spur) {
    if (this.routeRoad1(a, b)) return true;
    this.noNewBridge = true; const ok = this.routeRoad1(a, b); this.noNewBridge = false; return ok;   // a doua încercare: doar pe podurile existente
  },
  routeRoad1(a, b) {
    if (!this.wn2) this.prepRoadCosts();
    const allow = new Set();
    const raw = this.astar(a, b, allow); if (!raw || raw.length < 2) { this.genLog.push('A*' + (this.noNewBridge ? 'n' : '')); return false; }
    raw[0] = { x: a.x, y: a.y }; raw[raw.length - 1] = { x: b.x, y: b.y };
    // netezire (doar pe uscat, fără să intre în case/apă)
    let P = raw.map(p => ({ ...p, w: this.inWater(p.x, p.y) }));
    for (let pass = 0; pass < 3; pass++) {
      const Q = P.map(p => ({ ...p }));
      for (let i = 2; i < P.length - 2; i++) {
        if (P.slice(i - 2, i + 3).some(p => p.w)) continue;
        const x = (P[i - 2].x + P[i - 1].x + P[i].x + P[i + 1].x + P[i + 2].x) / 5, y = (P[i - 2].y + P[i - 1].y + P[i].y + P[i + 1].y + P[i + 2].y) / 5;
        const c = this.cell(x, y); if (c < 0 || this.wg[c] || this.og[c] === OCC.house || this.og[c] === OCC.camp) continue;
        Q[i].x = x; Q[i].y = y;
      }
      P = Q;
    }
    // reeșantionare la 16 px
    const S = [];
    for (let i = 0; i < P.length - 1; i++) { const p = P[i], q = P[i + 1], L = Math.hypot(q.x - p.x, q.y - p.y), m = Math.max(1, Math.ceil(L / 16)); for (let j = 0; j < m; j++) S.push({ x: p.x + (q.x - p.x) * j / m, y: p.y + (q.y - p.y) * j / m }); }
    S.push(P[P.length - 1]);
    // traversările de râu devin poduri (perpendiculare pe mal când se poate)
    const runs = []; let st = -1;
    for (let i = 0; i < S.length; i++) { const w = this.inWater(S[i].x, S[i].y); S[i].w = w; if (w && st < 0) st = Math.max(0, i - 1); if (!w && st >= 0) { runs.push([st, i]); st = -1; } }
    if (st >= 0) { this.genLog.push('endW'); return false; }
    const extra = [];
    for (const [i0, i1] of runs) {
      const s0 = S[i0], s1 = S[i1], pb = this.perpBridge(S, i0, i1);
      if (pb && this.addBridge(pb.x, pb.y, pb.a, pb.len)) { extra.push(pb.c0, pb.c1); continue; }
      const L = Math.hypot(s1.x - s0.x, s1.y - s0.y) + 60;
      if (!this.addBridge((s0.x + s1.x) / 2, (s0.y + s1.y) / 2, Math.atan2(s1.y - s0.y, s1.x - s0.x), L)) { this.genLog.push('br' + Math.round(L) + (pb ? 'p' : '')); return false; }
    }
    const dry = S.filter(s => !s.w);
    this.roads.push(dry); for (const s of dry) this.markCircle(this.rg, s.x, s.y, 24, 1, this.wg);
    for (const c of extra) { this.roads.push(c); for (const q of c) this.markCircle(this.rg, q.x, q.y, 24, 1, this.wg); }
    return true;
  },

  /* ---------- natură și pradă: doar pe celule libere; fiecare obiect își ocupă locul ---------- */
  planNature() {
    const W = this.W, R = this.rng, B = this.B, rnd = () => 70 + R() * (W - 140), art = !!this.treeSet();
    const freeAt = (x, y, m, road = true) => !this.wetNear(x, y, Math.max(m, 28)) && !(road && this.near(this.rg, x, y, Math.max(m * .75, 22))) && !this.near(this.og, x, y, m) && this.og[this.cell(x, y)] === 0;
    const nat = { trees: [], rocks: [], bushes: [], loot: [], crates: [] };
    for (let i = 0, k = W * W / 42000 * B.trees * (art ? .6 : 1) | 0; i < k; i++) { const x = rnd(), y = rnd(); if (!freeAt(x, y, art ? 60 : 42)) continue; nat.trees.push({ x, y }); this.markCircle(this.og, x, y, art ? 40 : 28, OCC.solid); }
    for (let i = 0, k = W * W / 140000 | 0; i < k; i++) { const x = rnd(), y = rnd(); if (!freeAt(x, y, 30)) continue; nat.rocks.push({ x, y }); this.markCircle(this.og, x, y, 22, OCC.solid); }
    for (let i = 0, k = W * W / 90000 * B.bushes | 0; i < k; i++) { const x = rnd(), y = rnd(); if (!freeAt(x, y, 22)) continue; nat.bushes.push({ x, y }); this.markCircle(this.og, x, y, 14, OCC.solid); }
    for (let i = 0, k = W * W / 380000 | 0; i < k; i++) { const x = rnd(), y = rnd(); if (!freeAt(x, y, 24, false)) continue; nat.loot.push({ x, y }); this.markCircle(this.og, x, y, 16, OCC.solid); }
    const nc = this.mission ? 1 : { mica: 3, medie: 5, mare: 8 }[this.sizeKey];
    for (let tries = 0; nat.crates.length < nc && tries < 400; tries++) { const x = rnd(), y = rnd(); if (!freeAt(x, y, 40, false) || this.nearBase(x, y)) continue; nat.crates.push({ x, y }); this.markCircle(this.og, x, y, 20, OCC.solid); }
    if (!this.mission) {
      for (let i = 0; i < 300 && !this.secret; i++) { const x = W * .15 + R() * W * .7, y = W * .15 + R() * W * .7; if (freeAt(x, y, 80)) this.secret = { x, y, found: false }; }
      if (!this.secret) return false;
      this.markCircle(this.og, this.secret.x, this.secret.y, 40, OCC.solid);
    }
    this.nat = nat;
    return true;
  },

  /* ---------- verificarea: regulile de bază trebuie să fie adevărate pe fiecare hartă ---------- */
  validatePlan() {
    for (const S of this.roads) for (const p of S) { if (this.inWater(p.x, p.y)) return false; if (this.houses.some(h => p.x > h.x + 4 && p.x < h.right - 4 && p.y > h.y + 4 && p.y < h.bottom - 4)) return false; }
    const B = this.bridges;
    for (let i = 0; i < B.length; i++) { if (B[i].len > 380) return false; for (let j = i + 1; j < B.length; j++) if (Math.hypot(B[i].x - B[j].x, B[i].y - B[j].y) < (B[i].len + B[j].len) / 2 + 40) return false; }
    for (const r of this.houses) if (this.rectWet(r, 30)) return false;
    for (const hp of this.hplan) for (const f of hp.fronts) if (this.inWater(f.x, f.y)) return false;
    return true;
  },

  /* ---------- desenul hărții din plan ---------- */
  buildMap() {
    const R = this.rng, b = this.biome, nat = this.nat;
    this.trees = [];
    this.drawTerrain();
    for (const hp of this.hplan) this.makeHouse(hp.r, hp.doors);
    this.makeBase(this.base);
    for (const p of nat.trees) {
      const ts = this.treeSet(), tk = ts ? ts[R() * ts.length | 0] : 'tree' + (R() * 3 | 0) + '@' + b, sc = ts ? K * (2 + R() * .6) : K, rot = ts ? R() * 6.283 : 0;
      this.add.image(p.x + 12, p.y + 15, tk).setScale(sc * 1.06).setRotation(rot).setTint(0x000000).setAlpha(.3).setDepth(3);
      const t = this.physics.add.staticImage(p.x, p.y, tk).setScale(sc).setRotation(rot).refreshBody().setDepth(20).setAlpha(ts ? 1 : .94);
      this.fxSway(t, 1.4); t.body.setCircle(13, t.displayWidth / 2 - 13, t.displayHeight / 2 - 13); this.solids.push(t); if (ts) this.trees.push(t);
    }
    for (const p of nat.rocks) {
      const ra = this.textures.exists('spr_rock'), r = this.physics.add.staticImage(p.x, p.y, ra ? 'spr_rock' : 'rock@' + b).setScale(K).refreshBody().setDepth(5);
      if (ra) { r.setRotation(R() * 6.283); if (b === 'winter') r.setTint(0xe6ecf2); else if (b === 'desert') r.setTint(0xf0dcb8); r.body.setCircle(17, r.displayWidth / 2 - 17, r.displayHeight / 2 - 17); } else r.body.setCircle(14, 6, 2);
      this.solids.push(r);
    }
    for (const p of nat.bushes) {
      const ts = this.treeSet(), bu = ts ? this.add.image(p.x, p.y, ts[R() * ts.length | 0]).setScale(K * (.55 + R() * .2)).setDepth(19).setRotation(R() * 6.283) : this.add.image(p.x, p.y, 'bush@' + b).setScale(K).setDepth(19).setAlpha(.92).setRotation(R() * 6.283);
      this.fxSway(bu, 2.5);
    }
    for (const p of nat.loot) this.addBag(p.x, p.y, genLoot(R));
    for (const p of nat.crates) { const it = [{ type: 'weapon', id: 'javelin', ammo: 2 }]; if (R() < .4) it.push({ type: 'grenade', n: 1 }); this.addBag(p.x, p.y, it, 'crate'); }
    if (this.mission) return;
    const inH = this.bags.filter(q => this.houses.some(h => R_.Contains(h, q.x, q.y))); shuffle(inH, R); inH.slice(0, 3).forEach(q => q.items.push({ type: 'map' }));
  },

  /* ---------- utilitare de ocupare ---------- */
  occRect(r, v) { const C = this.wc, n = this.wn; for (let gy = Math.max(0, r.y / C | 0); gy <= Math.min(n - 1, r.bottom / C | 0); gy++) for (let gx = Math.max(0, r.x / C | 0); gx <= Math.min(n - 1, r.right / C | 0); gx++) { const i = gy * n + gx; if (!this.og[i] || v === OCC.house || v === OCC.camp) this.og[i] = v; } },
  rectHitsAny(grid, r) { const C = this.wc, n = this.wn; for (let gy = Math.max(0, r.y / C | 0); gy <= Math.min(n - 1, r.bottom / C | 0); gy++) for (let gx = Math.max(0, r.x / C | 0); gx <= Math.min(n - 1, r.right / C | 0); gx++) if (grid[gy * n + gx]) return true; return false; }
};
