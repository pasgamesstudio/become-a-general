/* HUD-ul din timpul meciului (HTML peste joc). Textele vin din i18n. */
import { t, num } from '../i18n.js';
import { AIR, DIG, fmt, weaponName } from '../game/config.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const ui = {
  start() { $('menu').hidden = true; $('end').hidden = true; $('pause').hidden = true; $('hud').hidden = false; $('feed').textContent = ''; },
  update(sc) {
    const P = sc.player, z = sc.zone, T = sc.tank, S = sc.secret;
    $('alive').textContent = sc.soldiers.filter(s => s.alive).length; $('kills').textContent = P.kills;
    const hp = Math.max(0, Math.ceil(P.hp)); $('hpb').style.width = hp + '%'; $('hpt').textContent = t('hud.hp', { n: hp });
    $('arb').style.width = Math.ceil(P.armor) + '%'; $('art').textContent = P.armor > 0 ? t('hud.vest', { n: Math.ceil(P.armor) }) : '';
    $('med').textContent = P.medkits; $('gren').textContent = P.grenades;
    const empty = ['', t('hud.slotEmpty1'), t('hud.slotEmpty2')];
    P.weapons.forEach((w, i) => {
      const el = $('s' + i); el.className = 'slot' + (i === P.cur && w && !P.vehicle ? ' on' : '');
      el.innerHTML = w
        ? `<small>${i + 1}</small><b>${esc(w.name)}</b><span>${w.mag} / ${w.inf ? '∞' : w.reserve}${P.reloading && i === P.cur ? ' <em>' + esc(t('hud.reloading')) + '</em>' : ''}</span>`
        : `<small>${i + 1}</small><b>${esc(t('hud.slotFree'))}</b><span class="e">${esc(empty[i])}</span>`;
    });
    const goal = !P.hasMap ? t('goal.map') : !S.found ? t('goal.dig') : P.weapons[2] || sc.turrets.every(x => !x.alive) ? t('goal.turrets') : t('goal.cache');
    let m = '', warn = false;
    if (!P.alive) m = '';
    else if (P.state === 'heli') m = t('msg.heli');
    else if (P.state === 'air') m = P.airBlocked ? t('msg.noLandBase') : t('msg.air', { s: Math.ceil(AIR - P.airT) });
    else if (Math.hypot(P.x - z.cx, P.y - z.cy) > z.r) { m = t('msg.outZone'); warn = true; }
    else if (sc.turretOnPlayer) { m = t('msg.turrets'); warn = true; }
    else if (P.vehicle) m = P.wet && !sc.ice ? t('msg.waterTank') : t('msg.tank', { hp: Math.ceil(T.hp), max: T.max });
    else if (P.wet) m = t(sc.ice ? 'msg.ice' : 'msg.water');
    else if (P.rough) m = t('msg.rough.' + sc.biome);
    else if (P.dig) m = t('msg.dig', { p: Math.floor(P.dig.t / DIG * 100) });
    else if (P.hidden) m = t('msg.hidden');
    else if (z.state === 'wait') m = t('msg.zoneWait', { t: fmt(z.t), goal });
    else if (z.state === 'shrink') m = t('msg.zoneShrink');
    else if (z.state === 'final') m = t('msg.zoneFinal');
    else m = goal;
    $('msg').textContent = m; $('msg').className = warn ? 'warn' : '';
    $('jump').hidden = P.state !== 'heli';
    const b = sc.nearBag, pr = $('prompt'), onFoot = P.alive && P.state === 'ground' && !P.vehicle;
    if (onFoot && !P.dig && P.hasMap && !S.found && Math.hypot(P.x - S.x, P.y - S.y) < 50) { pr.hidden = false; pr.textContent = t('prompt.dig'); }
    else if (onFoot && sc.nearTank) { pr.hidden = false; pr.textContent = t(sc.tankLocked ? 'prompt.tankLocked' : 'prompt.tank'); }
    else if (onFoot && !P.dig && b && !b.empty) {
      const w = b.items.find(i => i.type === 'weapon'); pr.hidden = false;
      pr.textContent = b.opened && w ? t('prompt.swap', { w: weaponName(w.id) }) : t(b.crate ? 'prompt.crate' : 'prompt.bag');
    } else pr.hidden = true;
  },
  mini(sc){
    const c=$('mini'),x=c.getContext('2d'),S=c.width,k=S/sc.W,z=sc.zone,P=sc.player,T=sc.tank,B=sc.base;
    if(!sc._mbg){const o=document.createElement('canvas');o.width=o.height=S;const q=o.getContext('2d');const BI=sc.B;q.fillStyle=BI.mini;q.fillRect(0,0,S,S);
      q.fillStyle=BI.miniRough;for(const cl of sc.rough)for(const c of cl){q.beginPath();q.arc(c.x*k,c.y*k,c.r*k+.5,0,6.2832);q.fill();}
      q.fillStyle=BI.miniWater;for(const c of sc.water){q.beginPath();q.arc(c.x*k,c.y*k,c.r*k+.5,0,6.2832);q.fill();}
      q.strokeStyle=BI.miniRoad;q.lineWidth=2.5;q.lineJoin='round';for(const R of sc.roads){if(!R.length)continue;q.beginPath();q.moveTo(R[0].x*k,R[0].y*k);for(let i=1;i<R.length;i++){const a=R[i-1],b=R[i];if(Math.hypot(b.x-a.x,b.y-a.y)>40)q.moveTo(b.x*k,b.y*k);else q.lineTo(b.x*k,b.y*k);}q.stroke();}
      for(const v of sc.villages){q.fillStyle=BI.miniRoad;q.beginPath();q.arc(v.x*k,v.y*k,3.5,0,6.2832);q.fill();}
      q.strokeStyle='#a07a48';q.lineWidth=3;for(const b of sc.bridges){const cs=Math.cos(b.a)*b.len/2*k,sn=Math.sin(b.a)*b.len/2*k;q.beginPath();q.moveTo(b.x*k-cs,b.y*k-sn);q.lineTo(b.x*k+cs,b.y*k+sn);q.stroke();}
      q.fillStyle='#a39882';for(const h of sc.houses)q.fillRect(h.x*k,h.y*k,Math.max(2,h.width*k),Math.max(2,h.height*k));
      q.fillStyle='#6b6a62';q.fillRect(B.x*k,B.y*k,B.width*k,B.height*k);q.strokeStyle='#d8b03a';q.lineWidth=1.5;q.strokeRect(B.x*k,B.y*k,B.width*k,B.height*k);sc._mbg=o;}
    x.drawImage(sc._mbg,0,0);
    x.fillStyle=T.alive?'#d8b03a':'#222';x.fillRect(T.x*k-3,T.y*k-3,6,6);
    for(const t of sc.turrets){x.fillStyle=t.alive?'#e0412f':'#444';x.fillRect(t.x*k-2,t.y*k-2,4,4);}
    if(P.hasMap&&!sc.secret.found){const sx=sc.secret.x*k,sy=sc.secret.y*k;x.strokeStyle='#000';x.lineWidth=4;x.beginPath();x.moveTo(sx-5,sy-5);x.lineTo(sx+5,sy+5);x.moveTo(sx+5,sy-5);x.lineTo(sx-5,sy+5);x.stroke();x.strokeStyle='#ff3b2a';x.lineWidth=2.5;x.stroke();}
    x.beginPath();x.rect(0,0,S,S);x.arc(z.cx*k,z.cy*k,Math.max(0,z.r*k),0,6.2832,true);x.fillStyle='rgba(47,95,224,.4)';x.fill();
    x.lineWidth=1.5;if(z.r>0){x.strokeStyle='#8ab8ff';x.beginPath();x.arc(z.cx*k,z.cy*k,z.r*k,0,6.2832);x.stroke();}
    if(z.next&&z.next.r>0){x.strokeStyle='#fff';x.beginPath();x.arc(z.next.x*k,z.next.y*k,z.next.r*k,0,6.2832);x.stroke();}
    if(sc.heli.visible){x.strokeStyle='rgba(255,122,26,.9)';x.setLineDash([4,3]);x.beginPath();x.moveTo(sc.hp0.x*k,sc.hp0.y*k);x.lineTo(sc.hp1.x*k,sc.hp1.y*k);x.stroke();x.setLineDash([]);
      x.fillStyle='#ff7a1a';x.beginPath();x.arc(sc.heli.x*k,sc.heli.y*k,4,0,6.2832);x.fill();}
    if(P.state!=='heli'){const px=P.x*k,py=P.y*k,a=P.vehicle?P.vehicle.tang:P.sprite.rotation;x.strokeStyle='#fff';x.lineWidth=2;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*9,py+Math.sin(a)*9);x.stroke();
      x.fillStyle=P.alive?'#fff':'#c33';x.beginPath();x.arc(px,py,3.5,0,6.2832);x.fill();}
  },
  feed(txt, me) { const f = $('feed'), d = document.createElement('div'); d.textContent = txt; if (me) d.className = 'me'; f.prepend(d); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => d.remove(), 6000); }
};
