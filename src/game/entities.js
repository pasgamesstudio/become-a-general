import Phaser from 'phaser';
import { t } from '../i18n.js';
import { ui } from '../ui/hud.js';
import { WEAPONS, BOOM, PREF, SS, AIR, mkWeapon, clamp } from './config.js';
import { TS, K } from './textures.js';

/* ---------- vehicule: tancul și jeep-ul ----------
   kind: tank (tun, blindat) | jeep (rapid, fără armă; cu mitralieră dacă ai cumpărat-o în cartierul general)
   enemy: tanc inamic în campanie (nu poate fi furat; trage singur); armored: îl distruge doar bomba */
export const VEH={tank:{hp:900,fw:175,bw:-100,turn:1.9,r:25,body:'tankBody',wreck:'tankWreck',gun:'tankTurret',gunO:22/64,reach:75},
  jeep:{hp:160,fw:300,bw:-140,turn:2.6,r:20,body:'jeep',wreck:'jeepWreck',gun:'jeepGun',gunO:10/40,reach:62}};
export const JEEP_MG={dmg:14,rate:110,spread:.06,speed:1100,range:700,snd:[2400,.07]};
export class Vehicle{
  constructor(sc,x,y,kind='tank',o={}){const V=VEH[kind];Object.assign(this,{sc,kind,V,hp:V.hp,max:V.hp,alive:true,driver:null,ang:o.ang??-Math.PI/2,tang:o.ang??-Math.PI/2,last:0,
      mg:!!o.mg,enemy:!!o.enemy,armored:!!o.armored,team:o.team||null,name:o.name||'',kills:0,isPlayer:false});
    if(this.mg){this.hp=this.max=260;}
    this.spr=sc.physics.add.image(x,y,V.body).setScale(K).setDepth(13).setRotation(this.ang);
    if(kind==='tank')this.spr.body.setCircle(25*TS,8*TS,-2*TS);else this.spr.body.setCircle(18*TS,9*TS,-1*TS);
    this.spr.body.pushable=false;this.spr.setCollideWorldBounds(true);this.spr.vehicle=this;
    this.tur=(kind==='tank'||this.mg)?sc.add.image(x,y,V.gun).setScale(K).setOrigin(V.gunO,.5).setDepth(14).setRotation(this.tang):null;
    if(this.enemy)this.spr.setTint(0xb8a8a0);
    sc.vehicles.push(this);}
  get x(){return this.spr.x} get y(){return this.spr.y}
  damage(d,src,bomb){if(this.stance==='prone'&&src&&src!==this&&Math.random()<.3)return;   // culcat: unele gloanțe trec pe deasupra
    if(!this.alive)return;if(this.armored&&!bomb){if(src&&src.isPlayer&&this.sc.time.now-(this.armT||0)>1500){this.armT=this.sc.time.now;this.sc.armoredHit(this);}return;}
    this.hp-=d;this.spr.setTintFill(0xffffff);this.sc.time.delayedCall(50,()=>{if(this.alive){this.spr.clearTint();if(this.enemy)this.spr.setTint(0xb8a8a0);}});if(this.hp<=0)this.wreck(src);}
  wreck(src){this.alive=false;this.hp=0;this.spr.clearTint().setTexture(this.V.wreck);if(this.tur)this.tur.setTint(0x3a3a36);this.spr.body.setVelocity(0,0);this.spr.body.setImmovable(true);this.spr.body.moves=false;
    if(this.driver)this.sc.exitTank(this.driver);ui.feed(t(this.kind==='jeep'?'feed.jeepDestroyed':'feed.tankDestroyed'),true);this.sc.explode(this.x,this.y,{r:this.kind==='jeep'?90:140,dmg:this.kind==='jeep'?30:60,tankDmg:0},src,true);this.sc.onVehicleDown&&this.sc.onVehicleDown(this,src);}
}
export class Tank extends Vehicle{constructor(sc,x,y,o){super(sc,x,y,'tank',o);}}

/* ---------- turele care păzesc baza (doar Javelin le distruge) ---------- */
const TURRET={dmg:7,range:420,rate:260,spread:.09,speed:1000,snd:[2200,.07]};
export class Turret{
  constructor(sc,x,y,team){Object.assign(this,{sc,x,y,team:team||null,hp:350,alive:true,name:t('turret.name'),kills:0,isPlayer:false,ang:Math.random()*6.283,last:0,tT:Math.random()*.25,target:null});
    this.base=sc.physics.add.staticImage(x,y,'turretBase').setScale(K).refreshBody().setDepth(6);this.base.body.setCircle(18,4,4);sc.solids.push(this.base);
    this.gun=sc.add.image(x,y,'turretGun').setScale(K).setOrigin(16/48,.5).setDepth(7).setRotation(this.ang);sc.turrets.push(this);}
  update(dt,time){if(!this.alive)return;const sc=this.sc;this.tT-=dt;
    if(this.tT<=0){this.tT=.25;let best=null,bd=TURRET.range;for(const s of sc.soldiers){if(!s.alive||s.state!=='ground'||(this.team&&s.team===this.team))continue;const d=Math.hypot(s.x-this.x,s.y-this.y);if(s.hidden&&d>150)continue;if(d<bd&&sc.los(this.x,this.y,s.x,s.y)){bd=d;best=s;}}this.target=best;}
    const t=this.target;if(!t||!t.alive){this.ang+=dt*.6;this.gun.setRotation(this.ang);return;}
    const ta=Math.atan2(t.y-this.y,t.x-this.x);this.ang=Phaser.Math.Angle.RotateTo(this.ang,ta,2.6*dt);this.gun.setRotation(this.ang);
    if(Math.abs(Phaser.Math.Angle.Wrap(ta-this.ang))<.15&&time-this.last>TURRET.rate){this.last=time;sc.fire(this,this.ang+(Math.random()-.5)*2*TURRET.spread,TURRET);sc.muzzle(this,this.ang,TURRET);}}
  damage(d,src){if(!this.alive)return;this.hp-=d;this.base.setTintFill(0xffffff);this.sc.time.delayedCall(60,()=>{if(this.alive)this.base.clearTint();});
    if(this.hp<=0){this.alive=false;this.target=null;this.base.clearTint().setTexture('turretWreck');this.gun.setTint(0x2a2a26);
      const n=this.sc.turrets.filter(t=>t.alive).length;if(src&&src.isPlayer)this.sc.stats.turrets++;ui.feed(n?t('feed.turretDown',{n}):t('feed.allTurrets'),!!(src&&src.isPlayer));}}
}

/* ---------- soldat (jucător sau bot) ---------- */
export class Soldier{
  constructor(sc,isPlayer,name,o={}){
    Object.assign(this,{sc,isPlayer,name,team:o.team||null,maxHp:100,dmgMul:1,hp:100,armor:0,alive:true,state:'heli',kills:0,medkits:0,grenades:0,cur:0,lastShot:0,reloading:false,reloadUntil:0,vx:0,vy:0,airT:0,landedAt:0,lastHit:-9999,lastAttacker:null,hidden:false,still:0,vehicle:null,dig:null});
    this.weapons=[mkWeapon('pistol'),null,null];
    let tk=o.tex||(isPlayer?'player':'bot');if(!sc.textures.exists('spr_'+tk)&&!sc.textures.exists(tk))tk='bot';this.art=sc.textures.exists('spr_'+tk);this.tk=tk;this.walk=this.art&&sc.textures.exists('spr_'+tk+'_w7');this.wade=this.art&&sc.textures.exists('spr_'+tk+'_s7');   // desen nou (imagine) dacă s-a încărcat, altfel cel din cod
    this.sprite=sc.physics.add.image(0,0,this.art?'spr_'+tk:tk).setDepth(isPlayer?11:10);
    this.sprite.soldier=this;{const fw=this.sprite.frame.realWidth,fh=this.sprite.frame.realHeight,r=Math.round(10/(SS*K));this.sprite.body.setCircle(r,fw/2-r,fh/2-r);}
    this.mz=this.art?42:14;this.mp=0;   // unde e gura țevii față de centrul soldatului
    this.sprite.setScale(SS*K);this.sprite.setCollideWorldBounds(true);
    this.sprite.disableBody(true,true);
    this.chute=sc.add.image(0,0,isPlayer?'chute':'chuteBot').setScale(K).setDepth(isPlayer?31:30).setVisible(false);
    this.legs=sc.add.image(0,0,'legsIdle').setDepth((isPlayer?11:10)-.5).setScale(SS*K).setVisible(false);this.legT=0;
    if(!isPlayer)this.ai={t:0,goal:null,goalT:0,enemy:null,strafe:1,aimErr:0,fireAt:0,nadeAt:0,detourT:0,detour:0,stuck:0,px:0,py:0,seen:new Set(),jumpT:.1+Math.random()*.7};
    sc.soldiers.push(this);
  }
  get x(){return this.sprite.x} get y(){return this.sprite.y} get w(){return this.weapons[this.cur]}
  ammo(i){const w=this.weapons[i];return w?w.mag+w.reserve:0;}
  jump(x,y){const W=this.sc.W;x=clamp(x,80,W-80);y=clamp(y,80,W-80);
    this.state='air';this.airT=0;this.sprite.setActive(true).setVisible(true).setPosition(x,y);this.chute.setVisible(true).setPosition(x,y);
    if(!this.isPlayer){const a=Math.random()*6.283,d=150+Math.random()*650;this.airTarget={x:clamp(x+Math.cos(a)*d,80,W-80),y:clamp(y+Math.sin(a)*d,80,W-80)};}}
  land(time){this.state='ground';this.chute.setVisible(false);this.sprite.setScale(SS*K);this.sprite.enableBody(true,this.x,this.y,true,true);this.landedAt=time;}
  update(dt,time){
    if(!this.alive)return;
    if(this.state==='air'){
      if(!this.isPlayer){const t=this.airTarget,dx=t.x-this.x,dy=t.y-this.y,d=Math.hypot(dx,dy)||1,sp=Math.min(150,d/Math.max(.2,AIR-this.airT));this.vx=dx/d*sp;this.vy=dy/d*sp;}
      this.airT+=dt;const W=this.sc.W,k=Math.min(1,this.airT/AIR);let x=clamp(this.x+this.vx*dt,40,W-40),y=clamp(this.y+this.vy*dt,40,W-40);
      // baza neutră e zonă interzisă la aterizare: parașuta e împinsă în afara gardului
      const B=this.sc.base,m=60;this.airBlocked=false;
      if(B&&x>B.x-m&&x<B.right+m&&y>B.y-m&&y<B.bottom+m){const d=[x-(B.x-m),(B.right+m)-x,y-(B.y-m),(B.bottom+m)-y],i=d.indexOf(Math.min(...d));if(i===0)x=B.x-m;else if(i===1)x=B.right+m;else if(i===2)y=B.y-m;else y=B.bottom+m;this.airBlocked=true;}
      this.sprite.setPosition(x,y).setScale(SS*K*(1.6-.6*k));this.chute.setPosition(x,y-4).setScale(K*(1.3-.45*k)).setRotation(this.airT*.4);
      if(k>=1)this.land(time);return;}
    if(this.state!=='ground')return;
    if(this.reloading&&time>=this.reloadUntil)this.finishReload();
    if(!this.isPlayer){if(this.sc.mission)this.thinkGuard(dt,time);else this.think(dt,time);}
  }
  /* picioarele merg în direcția deplasării (nu neapărat în cea în care țintește) */
  updateLegs(dt){const L=this.legs;
    {const sp=this.sprite,on=this.art&&this.alive&&sp.visible&&!this.vehicle&&!this.hidden;   // umbra soldatului, spre dreapta-jos
      if(on&&!this.shadow)this.shadow=this.sc.add.image(0,0,sp.texture.key).setTint(0x000000).setAlpha(.32).setDepth(sp.depth-.6);
      if(this.shadow){this.shadow.setVisible(on);if(on){const air=this.state==='air'?12:3;this.shadow.setTexture(sp.texture.key).setPosition(sp.x+air,sp.y+air*1.3).setRotation(sp.rotation).setScale(sp.scaleX*1.02).setAlpha(sp.alpha*.32);}}}
    if(this.art){if(L.visible)L.setVisible(false);   // desenul nou: picioarele alternează (4 cadre: stâng înainte, drept, drept înainte, drept)
      if(this.alive&&this.state==='ground'&&!this.vehicle&&this.walk){let v=this.sprite.body.velocity,sp=Math.hypot(v.x,v.y),b='spr_'+this.tk;
        // întoarcere naturală: corpul se rotește treptat spre unde țintește (nu instant, ca un titirez), iar pe loc face pași mici cât se întoarce
        {const tg=this.sprite.rotation;if(this.vrot==null||!isFinite(this.vrot))this.vrot=tg;let d=tg-this.vrot;d=Math.atan2(Math.sin(d),Math.cos(d));
          const mx=(this.isPlayer?10:7)*dt,st=Math.max(-mx,Math.min(mx,d*Math.min(1,dt*16)));this.vrot+=st;this.sprite.setRotation(this.vrot);
          if(sp<=15&&Math.abs(st)>.003&&this.stance!=='prone'){this.legT+=Math.abs(st)*3.2;this.turnT=.18;}else if(this.turnT>0)this.turnT-=dt;
          if(sp<=15&&this.turnT>0)sp=16.5;}   // pașii de pe loc folosesc cadrele de mers
        const sc=this.sc,wet=this.wade&&!sc.ice&&sc.terrain(this.x,this.y)==='water';// după un foc ține pușca la ochi 1,5 s (merge cu ea la ochi; pe loc: poziția de tragere, cu recul imediat după glonț)
        const since=sc.time.now-(this.lastShot||-1e9),aim=since<1500&&sc.textures.exists(b+'_a1');
        if(this.stance==='prone'&&!wet&&sc.textures.exists('spr_dead_'+this.tk)){   // culcat pe burtă: corpul întins, cu capul înainte; când se târăște, se „întinde” ușor
          if(sp>8)this.legT+=sp*dt*.12;const k=SS*K*.92;this.sprite.setScale(k*(1+Math.sin(this.legT*1.6)*(sp>8?.04:0)),k);if(this.sprite.texture.key!=='spr_dead_'+this.tk)this.sprite.setTexture('spr_dead_'+this.tk);return;}
        {const k=SS*K*(this.stance==='crouch'?.9:1);if(this.sprite.scaleY!==k)this.sprite.setScale(k);}   // tiptil: aplecat (puțin mai mic)
        let f=wet?b+'_s0':aim?(since<110&&sc.textures.exists(b+'_f1')?b+'_f1':b+'_f0'):b;if(sp>15){if(sp!==16.5)this.legT+=sp*dt*(wet?.07:.08);const i=Math.floor(this.legT)%8;f=wet?b+'_s'+i:aim?b+'_a'+i:i?b+'_w'+i:b;}else this.legT=0;
        if(this.sprite.texture.key!==f)this.sprite.setTexture(f);}
      return;}
    if(!this.alive||this.state!=='ground'||this.vehicle||!this.sprite.visible){if(L.visible)L.setVisible(false);return;}
    const v=this.sprite.body.velocity,sp=Math.hypot(v.x,v.y);L.setVisible(true).setPosition(this.x,this.y).setAlpha(this.sprite.alpha);
    if(sp>15){this.legT+=sp*dt*.05;L.setTexture('legs'+(Math.floor(this.legT)%4)).setRotation(Math.atan2(v.y,v.x));}
    else L.setTexture('legsIdle').setRotation(this.sprite.rotation);}
  reload(time){const w=this.w;if(!w||this.reloading||w.mag>=w.magSize||(!w.inf&&w.reserve<=0))return false;this.reloading=true;this.reloadW=w;this.reloadUntil=time+w.reload;return true;}
  finishReload(){const w=this.reloadW;this.reloading=false;if(!w)return;const need=w.magSize-w.mag,take=w.inf?need:Math.min(need,w.reserve);w.mag+=take;if(!w.inf)w.reserve-=take;}
  switchTo(i){if(i===this.cur||!this.weapons[i])return;this.cur=i;this.reloading=false;this.lastShot=this.sc.time.now-this.w.rate+250;}
  cycle(){for(let k=1;k<=3;k++){const i=(this.cur+k)%3;if(this.weapons[i]){this.switchTo(i);return;}}}
  tryShoot(time,ang,tx,ty){const w=this.w;if(!w||this.reloading||time-this.lastShot<w.rate*(this.isPlayer?1:1.8))return false;
    if(w.mag<=0){if(!this.reload(time)&&this.cur>0)this.switchTo(0);return false;}
    w.mag--;this.lastShot=time;
    for(let i=0;i<w.pellets;i++){const a=ang+(Math.random()-.5)*2*w.spread;if(w.rocket)this.sc.fireRocket(this,a,BOOM[w.rocket],tx,ty);else this.sc.fire(this,a,w);}
    this.sc.muzzle(this,ang,w);if(this.isPlayer&&this.sc.mission)this.sc.noise(this.x,this.y,w.id==='sniper'?650:w.id==='pistol'?300:430);if(w.mag===0)this.reload(time);return true;}
  damage(d,src,raw,boom){if(!this.alive||this.state!=='ground')return;this.hurtAt=this.sc.game.loop.time;
    if(this.hidden&&!raw&&!boom)d*=.4;
    if(!raw&&this.armor>0){const ab=Math.min(this.armor,d*.5);this.armor-=ab;d-=ab;}
    this.hp-=d;if(!raw){this.lastHit=this.sc.time.now;if(src&&src.sprite)this.lastAttacker=src;if(this.sprite.visible){this.sprite.setTintFill(0xffffff);this.sc.time.delayedCall(60,()=>{if(this.alive)this.unflash();});}}
    const was=this.alive;if(this.hp<=0)this.die(raw?null:src);
    if(src&&src.isPlayer&&!this.isPlayer&&this.sc.hitMark)this.sc.hitMark(this,was&&!this.alive);
    else if(this.isPlayer&&!raw&&d>0&&this.sc.playerHurt)this.sc.playerHurt(d);}
  unflash(){this.sprite.clearTint();if(this.tint)this.sprite.setTint(this.tint);}
  die(src){this.stance='stand';
    if(this.vehicle){const T=this.vehicle;T.driver=null;T.spr.body.setVelocity(0,0);this.vehicle=null;}
    this.alive=false;this.hp=0;this.reloading=false;this.dig=null;this.hidden=false;
    this.sprite.disableBody(false,false);this.sprite.setVisible(false);this.chute.setVisible(false);
    // ca în Worms: în locul soldatului căzut apare o cruce de lemn (cu casca pe ea), care „răsare” din pământ
    {const sc=this.sc,gi=Math.floor(Math.random()*5),key=sc.textures.exists('spr_grave'+gi)?'spr_grave'+gi:sc.textures.exists('spr_cross')?'spr_cross':null;   // o piatră de mormânt la întâmplare (și pentru tine)
      if(key){const k=52/sc.textures.get(key).getSourceImage().height,cr=sc.add.image(this.x,this.y+6,key).setOrigin(.5,.84).setDepth(3.5).setScale(k,0);
        sc.tweens.add({targets:cr,scaleY:k,duration:380,ease:'Back.out'});(sc.graves||(sc.graves=[])).push({x:this.x,y:this.y,img:cr,gi});}}
    if(src&&src!==this)src.kills++;
    const items=[];for(const i of [1,2]){const p=this.weapons[i];if(p&&p.mag+p.reserve>0)items.push({type:'weapon',id:p.id,ammo:p.mag+p.reserve});}
    if(this.grenades)items.push({type:'grenade',n:this.grenades});if(this.medkits)items.push({type:'medkit',n:this.medkits});
    if(items.length)this.sc.addBag(this.x+14,this.y+12,items,true);
    this.sc.onDeath(this,src);}
  take(items){const labels=[],left=[];
    for(const it of items){
      if(it.type==='weapon'){const def=WEAPONS[it.id],sl=def.slot||1,cur=this.weapons[sl],ammo=it.ammo??(def.loot??def.mag*3);
        if(cur&&cur.id===it.id){cur.reserve+=ammo;labels.push(t(sl===2?'loot.rockets':'loot.ammo',{n:ammo}));continue;}
        if(!this.isPlayer&&cur&&def.tier<=cur.tier){left.push(it);continue;}
        if(cur)left.push({type:'weapon',id:cur.id,ammo:cur.mag+cur.reserve});
        const w=mkWeapon(it.id);w.mag=Math.min(w.magSize,ammo);w.reserve=ammo-w.mag;this.weapons[sl]=w;
        if(sl===1||this.cur===sl){this.cur=sl;this.reloading=false;}
        labels.push(sl===2?t('loot.javelin',{n:ammo}):w.name);}
      else if(it.type==='grenade'){const n=it.n||2;this.grenades+=n;labels.push(t(n>1?'loot.grenades':'loot.grenade',{n}));}
      else if(it.type==='map'){if(this.isPlayer){if(!this.hasMap){this.hasMap=true;this.sc.onMap();}labels.push(t('loot.map'));}else left.push(it);}
      else if(it.type==='intel'||it.type==='bomb'){if(this.isPlayer){this.sc.onPickup(it.type);labels.push(t('loot.'+it.type));}else left.push(it);}
      else if(it.type==='medkit'){this.medkits+=it.n||1;labels.push(t('loot.medkit'));}
      else if(it.type==='vest'){this.armor=Math.min(100,this.armor+50);labels.push(t('loot.vest'));}}
    return{labels,left};}
  think(dt,time){
    const sc=this.sc,ai=this.ai,x=this.x,y=this.y,z=sc.zone;
    ai.t-=dt;ai.goalT+=dt;
    if(ai.t<=0){ai.t=.3+Math.random()*.25;
      const e=time>this.landedAt+4000?sc.findEnemy(this,420*(sc.sightMul||1)):null;
      if(e&&e!==ai.enemy)ai.fireAt=time+600+Math.random()*700;
      ai.enemy=e;
      if(!e){
        const cx=z.next?z.next.x:z.cx,cy=z.next?z.next.y:z.cy,cr=z.next?z.next.r:z.r,dz=Math.hypot(x-cx,y-cy);
        if(this.lastAttacker&&this.lastAttacker.alive&&time-this.lastHit<3000){ai.goal={x:this.lastAttacker.x,y:this.lastAttacker.y};ai.goalT=0;}
        else if(dz>cr*.9-30&&cr>0){const f=cr*.45/(dz||1);ai.goal={x:cx+(x-cx)*f,y:cy+(y-cy)*f};ai.goalT=0;}
        else if(!ai.goal||ai.goalT>9){if(ai.goal&&ai.goal.bag)ai.seen.add(ai.goal.bag);
          const need=!this.weapons[1]||this.ammo(1)<20||(this.medkits===0&&this.hp<70)||Math.random()<.45,b=need?sc.nearestBag(x,y,900,this):null;
          ai.goal=b?{x:b.x,y:b.y,bag:b}:sc.randomInZone(x,y);ai.goalT=0;}
        if(this.hp<55&&this.medkits>0){this.medkits--;this.hp=Math.min(this.maxHp,this.hp+50);}
        if(this.cur!==1&&this.ammo(1)>0)this.switchTo(1);else if(this.cur===2)this.switchTo(0);
        if(this.w.mag<this.w.magSize*.5)this.reload(time);}
      if(Math.random()<.3)ai.strafe=-ai.strafe;ai.aimErr=(Math.random()-.5)*.34;}
    let vx=0,vy=0,face=this.sprite.rotation,speed=140;const e=ai.enemy;
    if(e&&e.alive){const r=this.fight(e,time);vx=r.vx;vy=r.vy;face=r.face;speed=150;}
    else if(ai.goal){const g=ai.goal,d=Math.hypot(g.x-x,g.y-y);
      if(g.bag&&d<28){if(!g.bag.empty)sc.openBag(this,g.bag);ai.goal=null;}else if(d<24)ai.goal=null;else{vx=(g.x-x)/d;vy=(g.y-y)/d;face=Math.atan2(vy,vx);}}
    this.steer(dt,vx,vy,speed,face,!!e);}
  /* deplasare cu ocolirea obstacolelor (comună pentru battle royale și campanie) */
  steer(dt,vx,vy,speed,face,fighting){const sc=this.sc,ai=this.ai,x=this.x,y=this.y;
    const len=Math.hypot(vx,vy),moved=Math.hypot(x-ai.px,y-ai.py);
    if(ai.detourT>0){ai.detourT-=dt;vx=Math.cos(ai.detour);vy=Math.sin(ai.detour);if(!fighting)face=ai.detour;}
    else if(len>0){vx/=len;vy/=len;
      if(moved<speed*dt*.3)ai.stuck+=dt;else ai.stuck=0;
      if(ai.stuck>.35){ai.detour=Math.atan2(vy,vx)+(Math.random()<.5?1:-1)*(1.6+Math.random()*.8);ai.detourT=.6+Math.random()*.4;ai.stuck=0;}}
    const tr=sc.terrain(x,y),wm=sc.mul(tr,false);this.wet=tr==='water';this.rough=tr==='rough';this.sprite.body.setVelocity(vx*speed*wm,vy*speed*wm);this.sprite.setRotation(face);ai.px=x;ai.py=y;}
  /* luptă: se apropie / se depărtează până la distanța preferată a armei, se mișcă lateral, trage, aruncă grenade */
  fight(e,time){const sc=this.sc,ai=this.ai,x=this.x,y=this.y,d=Math.hypot(e.x-x,e.y-y),a=Math.atan2(e.y-y,e.x-x);
    if(e.vehicle&&this.ammo(2)>0){if(this.cur!==2)this.switchTo(2);}else if(this.cur===2)this.switchTo(this.ammo(1)>0?1:0);
    const pref=PREF[this.w.id],f=d>pref+60?1:d<pref-60?-.8:0,face=a+ai.aimErr;
    if(time>ai.fireAt&&d<this.w.range*.95)this.tryShoot(time,face,e.x,e.y);
    if(this.grenades>0&&d>150&&d<380&&time>ai.nadeAt){ai.nadeAt=time+4000+Math.random()*4000;if(Math.random()<.4){this.grenades--;sc.throwGrenade(this,e.x+(Math.random()-.5)*60,e.y+(Math.random()-.5)*60);}}
    return{vx:Math.cos(a)*f-Math.sin(a)*ai.strafe*.85,vy:Math.sin(a)*f+Math.cos(a)*ai.strafe*.85,face};}
  /* campanie: inamicii păzesc un punct sau patrulează; dacă te văd sau te aud, alertează echipa și te vânează */
  thinkGuard(dt,time){
    const sc=this.sc,ai=this.ai,x=this.x,y=this.y;ai.t-=dt;
    if(ai.t<=0){ai.t=.22+Math.random()*.2;
      const e=sc.findEnemy(this,(ai.alert?560:sc.sight)*(sc.sightMul||1));
      if(e){if(!ai.alert)sc.alertSquad(this,e.x,e.y);if(e!==ai.enemy)ai.fireAt=time+ai.react*(ai.alert?.6:1);ai.enemy=e;ai.last={x:e.x,y:e.y};ai.alert=true;ai.alertT=16;}
      else ai.enemy=null;
      if(this.hp<55&&this.medkits>0){this.medkits--;this.hp=Math.min(this.maxHp,this.hp+50);}
      if(!ai.enemy&&this.w.mag<this.w.magSize*.5)this.reload(time);
      if(Math.random()<.3)ai.strafe=-ai.strafe;ai.aimErr=(Math.random()-.5)*ai.err;}
    if(ai.alert&&!ai.enemy){ai.alertT-=dt;if(ai.alertT<=0){ai.alert=false;ai.last=null;}}
    let vx=0,vy=0,face=this.sprite.rotation,speed=80;const e=ai.enemy;
    const go=(gx,gy,sp,near=26)=>{const d=Math.hypot(gx-x,gy-y);if(d<near)return true;vx=(gx-x)/d;vy=(gy-y)/d;face=Math.atan2(vy,vx);speed=sp;return false;};
    if(e&&e.alive){const r=this.fight(e,time);vx=r.vx;vy=r.vy;face=r.face;speed=150;}
    else if(ai.alert&&ai.last){if(go(ai.last.x,ai.last.y,150,40)){const a=Math.random()*6.283;ai.last={x:x+Math.cos(a)*160,y:y+Math.sin(a)*160};}}
    else if(ai.hold&&sc.holdPt){const h=sc.holdPt,P=sc.player;go(P.alive?P.x:h.x,P.alive?P.y:h.y,140,60);}
    else if(ai.route){const p=ai.route[ai.ri];if(go(p.x,p.y,85,30))ai.ri=(ai.ri+1)%ai.route.length;}
    else if(ai.post){ai.wait-=dt;
      if(!ai.goal&&ai.wait<=0){const a=Math.random()*6.283,d=Math.random()*ai.pr;ai.goal={x:ai.post.x+Math.cos(a)*d,y:ai.post.y+Math.sin(a)*d};}
      if(ai.goal&&(go(ai.goal.x,ai.goal.y,70)||ai.goalT>8)){ai.goal=null;ai.goalT=0;ai.wait=1.5+Math.random()*3.5;}
      ai.goalT=(ai.goalT||0)+dt;if(!ai.goal)face=this.sprite.rotation+Math.sin(time/900+ai.seed)*dt*.8;}
    this.steer(dt,vx,vy,speed,face,!!e);}
}
