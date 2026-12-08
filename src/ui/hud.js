/* HUD-ul din timpul meciului (HTML peste joc). Textele vin din i18n. */
import { t, num } from '../i18n.js';
import { AIR, DIG, fmt, weaponName } from '../game/config.js';
import { PLANT } from '../game/mission.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ui = {
  start(sc) {
    $('menu').hidden = true; $('end').hidden = true; $('pause').hidden = true; $('hud').hidden = false; $('feed').textContent = '';
    const M = sc && sc.mission; document.body.classList.toggle('campaign', !!M);
    $('aliveL').textContent = t(M ? 'hud.enemies' : 'hud.alive');
    $('obj').hidden = !M; $('objT').textContent = M ? t('hud.mission', { n: M.level }) : '';
  },
  update(sc) {
    const P = sc.player, z = sc.zone, S = sc.secret, M = sc.mission;
    $('alive').textContent = sc.soldiers.filter(s => s.alive && (!M || s.team === 'e')).length; $('kills').textContent = P.kills;
    const hp = Math.max(0, Math.ceil(P.hp)); $('hpb').style.width = Math.min(100, hp / P.maxHp * 100) + '%'; $('hpt').textContent = t('hud.hp', { n: hp });
    { const sb = $('scopeBtn'); if (sb) sb.hidden = !(sc.hasScope && sc.hasScope()); }
    $('airBtn').hidden = !(P.strikes > 0 && P.alive && P.state === 'ground'); $('airN').textContent = P.strikes || '';
    $('arb').style.width = Math.ceil(P.armor) + '%'; $('art').textContent = P.armor > 0 ? t('hud.vest', { n: Math.ceil(P.armor) }) : '';
    $('med').textContent = P.medkits; $('gren').textContent = P.grenades;
    const hb = document.querySelector('#touch [data-act="heal"]'), gb = document.querySelector('#touch [data-act="nade"]'); if (hb) hb.dataset.n = P.medkits; if (gb) gb.dataset.n = P.grenades;
    const empty = ['', t('hud.slotEmpty1'), t('hud.slotEmpty2')];
    P.weapons.forEach((w, i) => {
      const el = $('s' + i); el.className = 'slot' + (i === P.cur && w && !P.vehicle ? ' on' : '');
      el.innerHTML = w
        ? `<small>${i + 1}</small><b>${esc(w.name)}</b><span>${w.mag} / ${w.inf ? '∞' : w.reserve}${P.reloading && i === P.cur ? ' <em>' + esc(t('hud.reloading')) + '</em>' : ''}</span>`
        : `<small>${i + 1}</small><b>${esc(t('hud.slotFree'))}</b><span class="e">${esc(empty[i])}</span>`;
    });
    let goal = '', lines = null;
    if (M) {
      lines = sc.objLines(); const cur = lines.find(l => !l.done); goal = cur ? cur.txt : '';
      $('objL').innerHTML = lines.map(l => `<li class="${l.done ? 'ok' : ''}">${esc(l.txt)}</li>`).join('');
    } else goal = !P.hasMap ? t('goal.map') : !S.found ? t('goal.dig') : P.weapons[2] || sc.turrets.every(x => !x.alive) ? t('goal.turrets') : t('goal.cache');
    let m = '', warn = false;
    if (!P.alive) m = '';
    else if (M && P.plant) m = t('msg.plant', { p: Math.floor(P.plant.t / PLANT * 100) });
    else if (P.state === 'heli') m = t('msg.heli');
    else if (P.state === 'air') m = P.airBlocked ? t('msg.noLandBase') : t('msg.air', { s: Math.ceil(AIR - P.airT) });
    else if (Math.hypot(P.x - z.cx, P.y - z.cy) > z.r) { m = t('msg.outZone'); warn = true; }
    else if (sc.turretOnPlayer) { m = t('msg.turrets'); warn = true; }
    else if (P.vehicle) m = P.wet && !sc.ice ? t('msg.waterTank') : t(P.vehicle.kind === 'jeep' ? 'msg.jeep' : 'msg.tank', { hp: Math.ceil(P.vehicle.hp), max: P.vehicle.max });
    else if (P.wet) m = t(sc.ice ? 'msg.ice' : 'msg.water');
    else if (P.rough) m = t('msg.rough.' + sc.biome);
    else if (P.dig) m = t('msg.dig', { p: Math.floor(P.dig.t / DIG * 100) });
    else if (P.hidden) m = t('msg.hidden');
    else if (M) m = goal;
    else if (z.state === 'wait') m = t('msg.zoneWait', { t: fmt(z.t), goal });
    else if (z.state === 'shrink') m = t('msg.zoneShrink');
    else if (z.state === 'final') m = t('msg.zoneFinal');
    else m = goal;
    $('msg').textContent = m; $('msg').className = warn ? 'warn' : '';
    $('jump').hidden = P.state !== 'heli';
    const b = sc.nearBag, pr = $('prompt'), onFoot = P.alive && P.state === 'ground' && !P.vehicle;
    if (onFoot && !P.dig && S && (P.hasMap || S.bomb) && !S.found && Math.hypot(P.x - S.x, P.y - S.y) < 50) { pr.hidden = false; pr.textContent = t(S.bomb ? 'prompt.digBomb' : 'prompt.dig'); }
    else if (onFoot && !P.plant && sc.plantT) { pr.hidden = false; pr.textContent = t(sc.plantT === sc.enemyTank ? 'prompt.plantTank' : 'prompt.plant'); }
    else if (onFoot && sc.nearVeh) { const V = sc.nearVeh; pr.hidden = false; pr.textContent = t(V.kind === 'jeep' ? 'prompt.jeep' : sc.tankLocked && V === sc.tank ? 'prompt.tankLocked' : 'prompt.tank'); }
    else if (onFoot && !P.dig && b && !b.empty) {
      const w = b.items.find(i => i.type === 'weapon'); pr.hidden = false;
      pr.textContent = b.intel ? t('prompt.intel') : b.opened && w ? t('prompt.swap', { w: weaponName(w.id) }) : t(b.crate ? 'prompt.crate' : 'prompt.bag');
    } else pr.hidden = true;
  },
  mini(sc){
    const c=$('mini'),x=c.getContext('2d'),S=c.width,k=S/sc.W,z=sc.zone,P=sc.player,B=sc.base,M=sc.mission;
    if(!sc._mbg){const o=document.createElement('canvas');o.width=o.height=S;const q=o.getContext('2d');const BI=sc.B;q.fillStyle=BI.mini;q.fillRect(0,0,S,S);
      q.fillStyle=BI.miniRough;for(const cl of sc.rough)for(const c of cl){q.beginPath();q.arc(c.x*k,c.y*k,c.r*k+.5,0,6.2832);q.fill();}
      q.fillStyle=BI.miniWater;for(const c of sc.water){q.beginPath();q.arc(c.x*k,c.y*k,c.r*k+.5,0,6.2832);q.fill();}
      q.strokeStyle=BI.miniRoad;q.lineWidth=2.5;q.lineJoin='round';for(const R of sc.roads){if(!R.length)continue;q.beginPath();q.moveTo(R[0].x*k,R[0].y*k);for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i];if(Math.hypot(b.x-a.x,b.y-a.y)>40)q.moveTo(b.x*k,b.y*k);else q.lineTo(b.x*k,b.y*k);}q.stroke();}
      for(const v of sc.villages){q.fillStyle=BI.miniRoad;q.beginPath();q.arc(v.x*k,v.y*k,3.5,0,6.2832);q.fill();}
      q.strokeStyle='#a07a48';q.lineWidth=3;for(const b of sc.bridges){const cs=Math.cos(b.a)*b.len/2*k,sn=Math.sin(b.a)*b.len/2*k;q.beginPath();q.moveTo(b.x*k-cs,b.y*k-sn);q.lineTo(b.x*k+cs,b.y*k+sn);q.stroke();}
      q.fillStyle='#a39882';for(const h of sc.houses)q.fillRect(h.x*k,h.y*k,Math.max(2,h.width*k),Math.max(2,h.height*k));
      q.fillStyle='#6b6a62';q.fillRect(B.x*k,B.y*k,B.width*k,B.height*k);q.strokeStyle='#d8b03a';q.lineWidth=1.5;q.strokeRect(B.x*k,B.y*k,B.width*k,B.height*k);sc._mbg=o;}
    x.drawImage(sc._mbg,0,0);
    for(const V of sc.vehicles){x.fillStyle=!V.alive?'#222':V.enemy?'#e0412f':V.kind==='jeep'?'#b6e36a':'#d8b03a';x.fillRect(V.x*k-3,V.y*k-3,6,6);}
    if(M){
      const ex=sc.extract;if(ex){x.strokeStyle='#8dff8a';x.lineWidth=1.5;x.beginPath();x.arc(ex.x*k,ex.y*k,Math.max(4,ex.r*k),0,6.2832);x.stroke();}
      for(const A of sc.antennas){x.fillStyle=A.alive?'#ff9b3a':'#444';x.beginPath();x.moveTo(A.x*k,A.y*k-5);x.lineTo(A.x*k+4,A.y*k+3);x.lineTo(A.x*k-4,A.y*k+3);x.fill();}
      if(sc.intelBag&&!sc.intelBag.empty){x.fillStyle='#ffe08a';x.fillRect(sc.intelBag.x*k-3,sc.intelBag.y*k-3,6,6);x.strokeStyle='#000';x.lineWidth=1;x.strokeRect(sc.intelBag.x*k-3,sc.intelBag.y*k-3,6,6);}
      if(sc.holdPt){x.strokeStyle='#ff7a1a';x.lineWidth=2;x.beginPath();x.arc(sc.holdPt.x*k,sc.holdPt.y*k,Math.max(4,sc.holdPt.r*k),0,6.2832);x.stroke();}
      if(M.cmd&&M.cmd.alive){const cx=M.cmd.x*k,cy=M.cmd.y*k;x.fillStyle='#ffd23a';x.strokeStyle='#000';x.lineWidth=1;x.beginPath();for(let i=0;i<10;i++){const r=i%2?2.2:5,a=i/10*6.2832-Math.PI/2;x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}x.closePath();x.fill();x.stroke();}
      if(sc.radio)for(const s of sc.soldiers){if(!s.alive||s.team!=='e'||s.cmd)continue;x.fillStyle='#ff4a3a';x.beginPath();x.arc(s.x*k,s.y*k,2.2,0,6.2832);x.fill();}
    }
    for(const t of sc.turrets){x.fillStyle=t.alive?'#e0412f':'#444';x.fillRect(t.x*k-2,t.y*k-2,4,4);}
    if(sc.secret&&(P.hasMap||sc.secret.bomb)&&!sc.secret.found){const sx=sc.secret.x*k,sy=sc.secret.y*k;x.strokeStyle='#000';x.lineWidth=4;x.beginPath();x.moveTo(sx-5,sy-5);x.lineTo(sx+5,sy+5);x.moveTo(sx+5,sy-5);x.lineTo(sx-5,sy+5);x.stroke();x.strokeStyle='#ff3b2a';x.lineWidth=2.5;x.stroke();}
    if(!M){x.beginPath();x.rect(0,0,S,S);x.arc(z.cx*k,z.cy*k,Math.max(0,z.r*k),0,6.2832,true);x.fillStyle='rgba(47,95,224,.4)';x.fill();}
    x.lineWidth=1.5;if(!M&&z.r>0){x.strokeStyle='#8ab8ff';x.beginPath();x.arc(z.cx*k,z.cy*k,z.r*k,0,6.2832);x.stroke();}
    if(!M&&z.next&&z.next.r>0){x.strokeStyle='#fff';x.beginPath();x.arc(z.next.x*k,z.next.y*k,z.next.r*k,0,6.2832);x.stroke();}
    if(sc.heli.visible){x.strokeStyle='rgba(255,122,26,.9)';x.setLineDash([4,3]);x.beginPath();x.moveTo(sc.hp0.x*k,sc.hp0.y*k);x.lineTo(sc.hp1.x*k,sc.hp1.y*k);x.stroke();x.setLineDash([]);
      x.fillStyle='#ff7a1a';x.beginPath();x.arc(sc.heli.x*k,sc.heli.y*k,4,0,6.2832);x.fill();}
    if(P.state!=='heli'){const px=P.x*k,py=P.y*k,a=P.vehicle?P.vehicle.tang:P.sprite.rotation;x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*9,py+Math.sin(a)*9);x.stroke();
      x.fillStyle=P.alive?'#fff':'#c33';x.beginPath();x.arc(px,py,3.5,0,6.2832);x.fill();}
  },
  feed(txt, me) { const f = $('feed'), d = document.createElement('div'); d.textContent = txt; if (me) d.className = 'me'; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 6000); }
};
