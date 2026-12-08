import Phaser from 'phaser';
import { t } from '../i18n.js';
import { ui } from '../ui/hud.js';
import { SIZES, BOOM, AIR, DIG, ZF, DPS, CALLSIGNS, genLoot, clamp, mulberry32, shuffle, BIOME_LIST, DPR, LOWEND, Q, setQuality } from './config.js';
import { MissionMixin, PLANT } from './mission.js';
import { FxMixin } from './fx.js';
import { LightMixin, TOD } from './light.js';
import { bang } from './audio.js';
import { makeTextures, makeBiomeTextures, BIOMES, K } from './textures.js';
import { Tank, Turret, Soldier, JEEP_MG } from './entities.js';
import { touch } from '../ui/touch.js';

/* ---------- scena jocului ---------- */
/* texturi fotografice pentru teren (ambientCG, CC0) — în public/tex/ ; dacă lipsesc, terenul rămâne desenat din cod */
const REAL={grass:'tex/grass.jpg',forest:'tex/forest.jpg',snow:'tex/snow.jpg',sand:'tex/sand.jpg',dirt:'tex/dirt.jpg',gravel:'tex/gravel.jpg',asphalt:'tex/asphalt.jpg',water:'tex/water.jpg'};
const REAL_SET={summer:{ground:'grass',rough:{key:'gravel'},road:{key:'dirt'}},autumn:{ground:'forest',rough:{key:'gravel'},road:{key:'dirt'}},winter:{ground:'snow',rough:{key:'gravel',tint:'rgba(235,242,250,.5)'},road:{key:'dirt',tint:'rgba(235,240,245,.35)'}},desert:{ground:'sand',rough:{key:'gravel',tint:'rgba(200,150,80,.3)'},road:{key:'dirt',tint:'rgba(210,170,110,.25)'}}};
const TILE=128;   // câți pixeli de hartă acoperă o textură de 512 px
export class Play extends Phaser.Scene{
  preload(){for(const [k,f] of Object.entries(REAL))if(!this.textures.exists('real_'+k))this.load.image('real_'+k,f);
    // desene pentru soldați, pietre și lăzi (public/sprites); dacă lipsesc, rămân cele desenate din cod
    const SP=['wbridge0','wbridge1','wbridge2','wbridge3','wbridge4','f_table','f_shelf','f_barrel','f_barrels','f_sacks','f_fire','f_logs','f_rtable','f_ammo','dead','rock','crate','crateOpen','floor_planks','floor_stone','floor_tiles'];for(const k of ['player','bot','enemy','officer']){SP.push(k,'dead_'+k);for(let i=1;i<8;i++)SP.push(k+'_w'+i);for(let i=0;i<8;i++)SP.push(k+'_s'+i);}
    for(const m of ['plaster','stone','brick','wood'])for(const d of ['h','v'])SP.push('wall_'+m+'_'+d,'post_'+m+'_'+d);
    for(const [p,n] of [['tree_s',6],['tree_a',8],['tree_w',6],['rug',12],['bed',14]])for(let i=0;i<n;i++)SP.push(p+i);
    for(const k of ['plant0','plant1','plant2','plant3','books','lantern','lamp','globe'])SP.push('prop_'+k);
    for(const k of SP)if(!this.textures.exists('spr_'+k))this.load.image('spr_'+k,'sprites/'+k+(k.startsWith('floor_')?'.jpg':'.png'));}
  constructor(){super('play');}
  init(d){this.mission=d.mission?{...d.mission,objs:d.mission.objs.map(o=>({...o}))}:null;this.bonus=d.bonus||null;if(this.mission){d={...d,size:this.mission.size,seed:this.mission.seed,biome:this.mission.biome};}
    this.sizeKey=d.size||'medie';this.seed=d.seed??((Math.random()*2147483647)|0);
    // momentul zilei: în campanie îl alege misiunea; în battle royale, harta (20% noapte, 20% amurg); ?tod=night forțează
    {const q=new URLSearchParams(location.search).get('tod'),r=mulberry32((this.seed|0)+4441)();this.tod=TOD.hasOwnProperty(q)?q:this.mission?(this.mission.tod||'day'):r<.2?'night':r<.4?'dusk':'day';}this.rng=mulberry32(this.seed);this.biome=BIOME_LIST.includes(d.biome)?d.biome:BIOME_LIST[Math.floor(this.rng()*BIOME_LIST.length)];this.B=BIOMES[this.biome];this.ice=!!this.B.ice;this.playerName=d.name||t('you');this.onEnd=d.onEnd;this.cfg=SIZES[this.sizeKey];this.W=this.cfg.W;}
  create(){
    makeTextures(this);makeBiomeTextures(this,this.biome);const W=this.W;
    this.soldiers=[];this.solids=[];this.wallRects=[];this.houses=[];this.bags=[];this.holes=[];this.fences=[];this.turrets=[];this.vehicles=[];this.antennas=[];this.vehBlocks=[];
    this._ts=null;this.tank=null;this.enemyTank=null;this.jeep=null;this.secret=null;this.holdPt=null;this.wired=false;this.lastTouch=null;
    this.physics.world.setBounds(0,0,W,W);
    this.real=REAL_SET[this.biome]&&this.textures.exists('real_'+REAL_SET[this.biome].ground)?REAL_SET[this.biome]:null;
    if(this.real)this.add.tileSprite(0,0,W,W,'real_'+this.real.ground).setOrigin(0).setTileScale(TILE/512).setDepth(0);
    else this.add.tileSprite(0,0,W,W,'ground@'+this.biome).setOrigin(0).setTileScale(K).setDepth(0);
    // pete mari de culoare peste textură: harta nu mai arată ca o tablă de șah repetată
    {const gv=this.add.graphics().setDepth(.2),sp=this.B.speck,rnd=Math.random;for(let i=0,k=W*W/60000|0;i<k;i++){const r=60+rnd()*160,x=r+rnd()*(W-2*r),y=r+rnd()*(W-2*r),c=sp[i%4];for(let j=0;j<4;j++){gv.fillStyle(c,this.real?.05:.085);gv.fillCircle(x+j*r*.08,y-j*r*.05,r*(1-j*.22));}}}
    this.add.rectangle(W/2,W/2,W,W).setStrokeStyle(10,0x1b2210).setDepth(1);
    this.genMap();
    this.bullets=this.physics.add.group();this.rockets=this.physics.add.group();
    this.player=new Soldier(this,true,this.playerName,this.mission?{team:'p'}:{});
    if(this.mission){this.start=this.edgeSpot();this.setupMission();}
    else{const cs=Phaser.Utils.Array.Shuffle(CALLSIGNS.slice());for(let i=0;i<this.cfg.bots;i++)new Soldier(this,false,cs[i%cs.length]+(i>=cs.length?' '+(i+1):''));}
    this.bakeGround();
    this.pRing=this.add.circle(0,0,14).setStrokeStyle(2.5,0xff8a2a,.75).setDepth(9.8).setVisible(false);   // cercul portocaliu: ca să te găsești ușor pe hartă
    this.total=this.soldiers.length;
    const R=(a,b)=>a.isRocket?a:b,B=(a,b)=>a.isBullet?a:b;
    for(const V of this.vehicles)this.wireVehicle(V);
    for(const s of this.soldiers)this.wireSoldier(s);
    this.wired=true;
    this.physics.add.overlap(this.bullets,this.solids,(a,b)=>{const bu=B(a,b);if(bu.active){this.spark(bu.x,bu.y);bu.destroy();}});
    this.physics.add.overlap(this.rockets,this.solids,(a,b)=>this.boomRocket(R(a,b)));
    // traseul elicopterului
    const RG=this.rng,ang=RG()*6.283,dx=Math.cos(ang),dy=Math.sin(ang),cx=W/2+(RG()-.5)*W*.4,cy=W/2+(RG()-.5)*W*.4,L=W*.75+300;
    this.hp0={x:cx-dx*L,y:cy-dy*L};this.hp1={x:cx+dx*L,y:cy+dy*L};this.heliLen=2*L;this.heliProg=0;
    this.heliShadow=this.add.image(this.hp0.x+50,this.hp0.y+70,'heli').setScale(K).setRotation(ang).setTint(0x000000).setAlpha(.28).setDepth(26);
    this.heli=this.add.image(this.hp0.x,this.hp0.y,'heli').setScale(K).setRotation(ang).setDepth(50);
    this.rotor=this.add.image(this.hp0.x,this.hp0.y,'rotor').setScale(K).setDepth(51);
    this.zone={cx:W/2,cy:W/2,r:W*ZF[0],phase:0,t:0,dur:1,state:'idle',next:null,from:null};
    this.zoneG=this.add.graphics().setDepth(25);this.aimG=this.add.graphics().setDepth(9.5);this.digG=this.add.graphics().setDepth(40);
    this.shovel=this.add.image(0,0,'shovel').setScale(K).setDepth(12).setVisible(false);
    this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,R,H,Q,F,G,B,ONE,TWO,THREE,SPACE',false);  // false = nu bloca tastele pentru câmpurile de text din pagină
    this.input.mouse.disableContextMenu();
    this.input.on('pointerdown',p=>{if(p.wasTouch&&p.downElement!==this.game.canvas)return;if(this.player.state==='heli'&&p.leftButtonDown())this.playerJump();});
    this.input.on('wheel',()=>{const P=this.player;if(P.state==='ground'&&P.alive&&!P.vehicle)P.cycle();});
    this.cam=this.cameras.main;this.cam.setBounds(-500,-500,W+1000,W+1000);
    this.perf={t:0,n:0,grace:1.5};
    this.initFx();
    this.initLight();
    if(this.cam.postFX&&!LOWEND&&Q.level>=2){const cm=this.cam.postFX.addColorMatrix();cm.saturate(.18);cm.contrast(.08,true);this.cam.postFX.addVignette(.5,.5,.88,.34);}   // culori mai vii + margini umbrite (doar WebGL)
    // umbre de nori care trec încet peste hartă
    this.clouds=[];for(let i=0;i<(Q.level>=2?Math.round(W/(LOWEND?1600:700)):0);i++){const c=this.add.image(Math.random()*W,Math.random()*W,'cloud').setDepth(24).setAlpha(.13+Math.random()*.06).setScale(K*(3.5+Math.random()*3)).setRotation(Math.random()*6.28);c.vx=14+Math.random()*10;c.vy=6+Math.random()*6;this.clouds.push(c);}
    if(this.mission){for(const o of [this.heli,this.rotor,this.heliShadow])o.setVisible(false);this.cam.startFollow(this.player.sprite,false,LOWEND?.25:.14,LOWEND?.25:.14);this.cam.setZoom(this.baseZoom());}
    else{this.cam.startFollow(this.heli,false,.1,.1);this.cam.setZoom(this.baseZoom()*.55);}
    this.stats={map:false,cache:false,turrets:0,tank:false};this.startTime=this.time.now;this.over=false;this.hudT=0;this.miniT=0;this.nearBag=null;this.nearVeh=null;
    ui.start(this);
  }
  /* coliziuni pentru un soldat (și pentru cei apăruți în timpul misiunii) */
  wireSoldier(s){const sp=s.sprite,R=(a,b)=>a.isRocket?a:b;
    this.physics.add.collider(sp,this.solids);this.physics.add.collider(sp,this.fences);
    this.physics.add.overlap(this.bullets,sp,(a,b)=>this.hitSoldier(a,b));
    this.physics.add.overlap(this.rockets,sp,(a,b)=>{const r=R(a,b);if(s!==r.owner&&s.alive&&!(s.team&&r.owner.team===s.team))this.boomRocket(r);});
    for(const V of this.vehicles)this.physics.add.collider(sp,V.spr,()=>{const v=V.spr.body.velocity;if(V.alive&&V.driver&&s!==V.driver&&!(s.team&&s.team===V.driver.team)&&Math.hypot(v.x,v.y)>60&&V.kind==='tank')s.damage(9,V.driver);});}
  wireVehicle(V){const R=(a,b)=>a.isRocket?a:b,B=(a,b)=>a.isBullet?a:b;
    this.physics.add.collider(V.spr,this.solids);this.physics.add.collider(V.spr,this.fences);this.physics.add.collider(V.spr,this.vehBlocks);
    this.physics.add.overlap(this.bullets,V.spr,(a,b)=>{const bu=B(a,b);if(!bu.active||bu.owner===V.driver||bu.owner===V||(V.team&&bu.owner.team===V.team))return;V.damage(bu.dmg*(V.kind==='jeep'?1:.15),bu.owner);this.spark(bu.x,bu.y);bu.destroy();});
    this.physics.add.overlap(this.rockets,V.spr,(a,b)=>{const r=R(a,b);if(r.ownerTank!==V&&r.owner!==V.driver)this.boomRocket(r);});}
  /* Terenul (pete, nisip, apă, drumuri, podele, poduri) e desenat o singură dată în câteva texturi mari.
     Altfel Phaser ar redesena zeci de mii de forme la fiecare cadru și jocul ar merge sacadat pe hărțile mari. */
  bakeGround(){
    // desenat cu Canvas 2D într-o singură imagine (max. 2400 px), apoi trimis o dată la placa video
    const W=this.W,res=Math.min(1,(LOWEND?1600:2400)/W),S=Math.ceil(W*res),key='groundBake';
    const list=this.children.list.filter(o=>((o.type==='Graphics'&&!o.noBake)||o.type==='Rectangle')&&o.depth<=2&&o.visible).sort((p,q)=>p.depth-q.depth);
    if(!list.length)return;
    if(this.textures.exists(key))this.textures.remove(key);
    const tex=this.textures.createCanvas(key,S,S),ctx=tex.getContext(),cam=Phaser.GameObjects.Graphics.TargetCamera,rgb=(c,a)=>`rgba(${c>>16&255},${c>>8&255},${c&255},${a})`;
    cam.setScene(this);cam.setViewport(0,0,S,S);cam.scrollX=0;cam.scrollY=0;
    for(const o of list){
      if(o.type==='Graphics'){const sx=o.scaleX,sy=o.scaleY,x=o.x,y=o.y;o.setScale(sx*res,sy*res).setPosition(x*res,y*res);
        if(o.texFill&&this.textures.exists('real_'+o.texFill.key)){
          // forma desenată devine mască; peste ea se pune textura fotografică (și o nuanță, dacă e cazul)
          const m=this._maskCv||(this._maskCv=document.createElement('canvas'));m.width=S;m.height=S;const mc=m.getContext('2d');
          o.renderCanvas(this.game.renderer,o,cam,null,mc,false);if(o.feather)this.blurCv(mc,S,o.feather*res);mc.globalCompositeOperation='source-in';
          const img=this.textures.get('real_'+o.texFill.key).getSourceImage(),pat=mc.createPattern(img,'repeat');pat.setTransform(new DOMMatrix().scale(res*(o.texFill.tile||TILE)/img.width));
          mc.fillStyle=pat;mc.fillRect(0,0,S,S);if(o.texFill.tint){mc.globalCompositeOperation='source-atop';mc.fillStyle=o.texFill.tint;mc.fillRect(0,0,S,S);}
          mc.globalCompositeOperation='source-over';ctx.drawImage(m,0,0);m.width=1;m.height=1;}
        else if(o.feather){const m=this._maskCv||(this._maskCv=document.createElement('canvas'));m.width=S;m.height=S;const mc=m.getContext('2d');o.renderCanvas(this.game.renderer,o,cam,null,mc,false);this.blurCv(mc,S,o.feather*res);ctx.drawImage(m,0,0);m.width=1;m.height=1;}
        else o.renderCanvas(this.game.renderer,o,cam,null,ctx,false);
        o.setScale(sx,sy).setPosition(x,y);}
      else{ctx.save();ctx.globalAlpha=o.alpha;ctx.translate(o.x*res,o.y*res);ctx.rotate(o.rotation);ctx.scale(res*o.scaleX,res*o.scaleY);const x0=-o.width*o.originX,y0=-o.height*o.originY;
        if(o.isFilled){ctx.fillStyle=rgb(o.fillColor,o.fillAlpha);ctx.fillRect(x0,y0,o.width,o.height);}
        if(o.isStroked){ctx.strokeStyle=rgb(o.strokeColor,o.strokeAlpha);ctx.lineWidth=o.lineWidth;ctx.strokeRect(x0,y0,o.width,o.height);}ctx.restore();}}
    tex.refresh();
    this.add.image(0,0,key).setOrigin(0).setScale(1/res).setDepth(1.95);
    for(const o of list)o.destroy();
  }
  /* dacă jocul merge greu (sub ~45 cadre/s timp de 2 s), coboară calitatea grafică un nivel */
  watchPerf(delta){const p=this.perf;if(!p||Q.level===0)return;if(p.grace>0){p.grace-=delta/1000;return;}p.t+=delta;p.n++;
    if(p.t<2000)return;const fps=p.n*1000/p.t;p.t=0;p.n=0;if(fps>=45)return;
    setQuality(Q.level-1);
    if(Q.level===1){if(this.cam.postFX)this.cam.postFX.clear();for(const c of this.clouds)c.destroy();this.clouds=[];}
    else{this.game.scale.setZoom(1);this.game.scale.resize(window.innerWidth,window.innerHeight);this.cam.setZoom(this.baseZoom());}
    p.grace=1.5;}
  blurCv(mc,S,px){const t=this._tmpCv||(this._tmpCv=document.createElement('canvas'));t.width=S;t.height=S;t.getContext('2d').drawImage(mc.canvas,0,0);mc.clearRect(0,0,S,S);mc.filter='blur('+Math.max(1,px).toFixed(1)+'px)';mc.drawImage(t,0,0);mc.filter='none';t.width=1;t.height=1;}
  treeSet(){const p={summer:['tree_s',6],autumn:['tree_a',8],winter:['tree_w',6]}[this.biome];if(!p||!this.textures.exists('spr_'+p[0]+'0'))return null;
    if(!this._ts){this._ts=[];for(let i=0;i<p[1];i++)if(this.textures.exists('spr_'+p[0]+i))this._ts.push('spr_'+p[0]+i);}return this._ts;}
  boxKey(k){return this.textures.exists('spr_'+k)?'spr_'+k:null;}
  crateOpenKey(){return this.textures.exists('spr_crateOpen')?'spr_crateOpen':'crateOpen';}
  baseZoom(){return clamp(Math.min(this.scale.width,this.scale.height)/DPR/720,.65,1.1)*DPR;}
  /* ---------- generarea hărții ----------
     Totul pornește de la seed (this.rng): același seed + același biom = aceeași hartă. În multiplayer, serverul va trimite seed-ul tuturor.
     Grile de 20 px: wg = apă, rg = drum (mai rapid), sg = teren greu (nisip / noroi / zăpadă adâncă / dune, mai încet). */
  genWater(){
    const W=this.W,R=this.rng,B=this.B,TAU=6.2832,circ=this.water;this.riverPts=[];
    if(!B.noRiver){
      const side=R()<.5,a0=.15+R()*.7,a1=.15+R()*.7,A=side?{x:a0*W,y:-80}:{x:-80,y:a0*W},Z=side?{x:a1*W,y:W+80}:{x:W+80,y:a1*W};
      const dx=Z.x-A.x,dy=Z.y-A.y,L=Math.hypot(dx,dy),px=-dy/L,py=dx/L,amp=W*.05+R()*W*.05,f=1+R()*1.2,ph=R()*TAU,steps=Math.ceil(L/22);
      for(let i=0;i<=steps;i++){const t=i/steps,o=Math.sin(t*f*TAU+ph)*amp+Math.sin(t*f*2.3*TAU+ph*1.7)*amp*.35,x=A.x+dx*t+px*o,y=A.y+dy*t+py*o;this.riverPts.push({x,y});circ.push({x,y,r:58+Math.sin(t*9+ph)*12});}}
    const nl={mica:1,medie:2,mare:3}[this.sizeKey]+(B.noRiver?1:0);
    for(let l=0;l<nl;l++){const cx=W*.15+R()*W*.7,cy=W*.15+R()*W*.7,Rr=(B.noRiver?80:100)+R()*80;circ.push({x:cx,y:cy,r:Rr});
      for(let i=0;i<7;i++){const a=R()*TAU,d=Rr*(.4+R()*.5);circ.push({x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,r:Rr*(.45+R()*.35)});}}
    for(const c of circ)this.markCircle(this.wg,c.x,c.y,c.r,1);
  }
  genRough(){
    const W=this.W,R=this.rng,TAU=6.2832,desert=this.biome==='desert',cnt=({mica:3,medie:5,mare:8})[this.sizeKey]*(desert?2:1);
    for(let k=0;k<cnt;k++){let cx=0,cy=0,ok=false;for(let i=0;i<30&&!ok;i++){cx=W*.08+R()*W*.84;cy=W*.08+R()*W*.84;ok=!this.wetNear(cx,cy,90);}if(!ok)continue;
      const Rr=desert?140+R()*140:80+R()*90,c=[{x:cx,y:cy,r:Rr}];
      for(let i=0;i<7;i++){const a=R()*TAU,d=Rr*(.35+R()*.55);c.push({x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,r:Rr*(.4+R()*.4)});}
      for(const q of c)this.markCircle(this.sg,q.x,q.y,q.r,1,this.wg);
      this.rough.push(c);}
  }
  markCircle(grid,x,y,r,v,skip){const C=this.wc,n=this.wn,x0=Math.max(0,(x-r)/C|0),x1=Math.min(n-1,(x+r)/C|0),y0=Math.max(0,(y-r)/C|0),y1=Math.min(n-1,(y+r)/C|0);
    for(let gy=y0;gy<=y1;gy++)for(let gx=x0;gx<=x1;gx++){const qx=gx*C+C/2-x,qy=gy*C+C/2-y,i=gy*n+gx;if(qx*qx+qy*qy<=r*r&&!(skip&&skip[i]))grid[i]=v;}}
  cell(x,y){const n=this.wn,gx=x/this.wc|0,gy=y/this.wc|0;return gx>=0&&gy>=0&&gx<n&&gy<n?gy*n+gx:-1;}
  inWater(x,y){const i=this.cell(x,y);return i>=0&&this.wg[i]===1;}
  terrain(x,y){const i=this.cell(x,y);if(i<0)return'ground';if(this.rg[i])return'road';if(this.wg[i])return'water';if(this.sg[i])return'rough';return'ground';}
  mul(tr,tank){return tr==='road'?(tank?1.15:1.2):tr==='water'?(this.ice?(tank?.9:.8):(tank?.4:.45)):tr==='rough'?(tank?.7:.6):1;}
  near(grid,x,y,m){const i0=this.cell(x,y);if(i0>=0&&grid[i0])return true;for(let k=0;k<8;k++){const a=k*Math.PI/4,i=this.cell(x+Math.cos(a)*m,y+Math.sin(a)*m);if(i>=0&&grid[i])return true;}return false;}
  wetNear(x,y,m){return this.near(this.wg,x,y,m);}
  rectHits(grid,r,m){for(let x=r.x-m;x<=r.right+m;x+=20)for(let y=r.y-m;y<=r.bottom+m;y+=20){const i=this.cell(x,y);if(i>=0&&grid[i])return true;}return false;}
  rectWet(r,m){return this.rectHits(this.wg,r,m);}
  addBridge(x,y,a,len){   // fără poduri suprapuse sau foarte lungi (peste lacuri): acolo drumul se oprește la mal și se trece prin vad
    if(len>380||this.bridges.some(q=>Math.hypot(q.x-x,q.y-y)<(q.len+len)/2+60))return false;
    const C=this.wc,n=this.wn,wid=56,cs=Math.cos(a),sn=Math.sin(a),r=len/2+30;this.bridges.push({x,y,a,len});
    for(let gy=Math.max(0,(y-r)/C|0);gy<=Math.min(n-1,(y+r)/C|0);gy++)for(let gx=Math.max(0,(x-r)/C|0);gx<=Math.min(n-1,(x+r)/C|0);gx++){
      const qx=gx*C+C/2-x,qy=gy*C+C/2-y,lx=qx*cs+qy*sn,ly=-qx*sn+qy*cs;if(Math.abs(lx)<len/2&&Math.abs(ly)<wid/2+6){this.wg[gy*n+gx]=0;this.rg[gy*n+gx]=1;}}}
  /* drum de pământ între două puncte, puțin șerpuit; ocolește baza; unde traversează apa pune automat un pod */
  perpBridge(S,i0,i1){   // podul trece apa pe drumul cel mai scurt (perpendicular pe mal), nu pieziș
    const s0=S[i0],s1=S[i1];
    const c={x:(S[Math.min(i0+1,i1)].x+S[Math.max(i1-1,i0)].x)/2,y:(S[Math.min(i0+1,i1)].y+S[Math.max(i1-1,i0)].y)/2};
    const run=(ux,uy)=>{let d=0;while(d<330&&this.inWater(c.x+ux*d,c.y+uy*d))d+=5;return d;};
    let best=null;for(let k=0;k<36;k++){const t=k*Math.PI/36,ux=Math.cos(t),uy=Math.sin(t),a=run(-ux,-uy),b=run(ux,uy);if(a<330&&b<330&&(!best||a+b<best.w))best={w:a+b,ux,uy,a,b};}
    if(!best)return null;let nx=best.ux,ny=best.uy,d0=best.a,d1=best.b;if((s1.x-s0.x)*nx+(s1.y-s0.y)*ny<0){nx=-nx;ny=-ny;[d0,d1]=[d1,d0];}
    const wd=d0+d1,cx=c.x+nx*(d1-d0)/2,cy=c.y+ny*(d1-d0)/2,e0={x:cx-nx*(wd/2+26),y:cy-ny*(wd/2+26)},e1={x:cx+nx*(wd/2+26),y:cy+ny*(wd/2+26)};
    const seg=(p,q)=>{const L=Math.hypot(q.x-p.x,q.y-p.y),m=Math.max(1,Math.ceil(L/12)),o=[];for(let k=0;k<=m;k++){const t=k/m,x=p.x+(q.x-p.x)*t,y=p.y+(q.y-p.y)*t;if(this.inWater(x,y))return null;o.push({x,y});}return o;};
    const c0=seg(s0,e0),c1=seg(e1,s1);if(!c0||!c1){return null;}
    return {x:cx,y:cy,a:Math.atan2(ny,nx),len:wd+60,c0,c1};}
  addRoad(a,b,depth=0){
    const R=this.rng,d=Math.hypot(b.x-a.x,b.y-a.y);if(d<20)return;
    const BX=new Phaser.Geom.Rectangle(this.base.x-70,this.base.y-70,this.base.width+140,this.base.height+140);
    if(depth<2&&!a.gate&&!b.gate&&Phaser.Geom.Intersects.LineToRectangle(new Phaser.Geom.Line(a.x,a.y,b.x,b.y),BX)){
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2,cs=[[BX.x,BX.y],[BX.right,BX.y],[BX.x,BX.bottom],[BX.right,BX.bottom]].sort((p,q)=>Math.hypot(p[0]-mx,p[1]-my)-Math.hypot(q[0]-mx,q[1]-my))[0];
      const c={x:cs[0],y:cs[1]};this.addRoad(a,c,depth+1);this.addRoad(c,b,depth+1);return;}
    const pts=[{x:a.x,y:a.y}],k=Math.max(2,Math.round(d/160)),px=-(b.y-a.y)/d,py=(b.x-a.x)/d;let off=0;
    for(let i=1;i<k;i++){off=clamp(off+(R()-.5)*70,-90,90);const t=i/k;pts.push({x:a.x+(b.x-a.x)*t+px*off,y:a.y+(b.y-a.y)*t+py*off});}
    pts.push({x:b.x,y:b.y});
    const S=[];for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1],L=Math.hypot(q.x-p.x,q.y-p.y),m=Math.max(1,Math.ceil(L/16));for(let j=0;j<m;j++)S.push({x:p.x+(q.x-p.x)*j/m,y:p.y+(q.y-p.y)*j/m});}
    S.push(pts[pts.length-1]);
    // niciun drum prin bază: punctele care ar intra în ea sunt împinse pe marginea ei (doar drumul spre poartă ajunge la poartă)
    {const B=this.base,BI=new Phaser.Geom.Rectangle(B.x-36,B.y-36,B.width+72,B.height+72),G=a.gate?a:b.gate?b:null;
      for(const p of S){if(!BI.contains(p.x,p.y)||(G&&Math.hypot(p.x-G.x,p.y-G.y)<80&&!B.contains(p.x,p.y)))continue;const dl=p.x-BI.x,dr=BI.right-p.x,dt=p.y-BI.y,db=BI.bottom-p.y,m=Math.min(dl,dr,dt,db);
        if(m===dl)p.x=BI.x;else if(m===dr)p.x=BI.right;else if(m===dt)p.y=BI.y;else p.y=BI.bottom;}}
    let run=-1;const extra=[];
    for(let i=0;i<S.length;i++){const w=this.inWater(S[i].x,S[i].y);S[i].w=w;
      if(w&&run<0)run=Math.max(0,i-1);
      if(!w&&run>=0){const s0=S[run],s1=S[i],pb=this.perpBridge(S,run,i);
        if(pb){if(this.addBridge(pb.x,pb.y,pb.a,pb.len))extra.push(pb.c0,pb.c1);
          else{const q=this.bridges.find(q=>Math.hypot(q.x-pb.x,q.y-pb.y)<(q.len+pb.len)/2+60);   // e deja un pod aproape: drumul merge pe el
            if(q){const h=q.len/2-6,E=[{x:q.x-Math.cos(q.a)*h,y:q.y-Math.sin(q.a)*h},{x:q.x+Math.cos(q.a)*h,y:q.y+Math.sin(q.a)*h}],f=Math.hypot(E[0].x-s0.x,E[0].y-s0.y)<Math.hypot(E[1].x-s0.x,E[1].y-s0.y)?0:1;
              const sg=(p,r)=>{const L=Math.hypot(r.x-p.x,r.y-p.y),m=Math.max(1,Math.ceil(L/12)),o=[];for(let k=0;k<=m;k++){const t=k/m,x=p.x+(r.x-p.x)*t,y=p.y+(r.y-p.y)*t;if(this.inWater(x,y))return null;o.push({x,y});}return o;},c0=sg(s0,E[f]),c1=sg(E[1-f],s1);if(c0&&c1)extra.push(c0,c1);}}}
        else this.addBridge((s0.x+s1.x)/2,(s0.y+s1.y)/2,Math.atan2(s1.y-s0.y,s1.x-s0.x),Math.hypot(s1.x-s0.x,s1.y-s0.y)+60);run=-1;}}
    const dry=S.filter(s=>!s.w);this.roads.push(dry);for(const s of dry)this.markCircle(this.rg,s.x,s.y,24,1);
    for(const c of extra){this.roads.push(c);for(const q of c)this.markCircle(this.rg,q.x,q.y,24,1);}
  }
  genMap(){
    const W=this.W,H=this.houses,R=this.rng,C=20,n=Math.ceil(W/C),b=this.biome,B=this.B;
    Object.assign(this,{wc:C,wn:n,wg:new Uint8Array(n*n),rg:new Uint8Array(n*n),sg:new Uint8Array(n*n),water:[],bridges:[],roads:[],rough:[],villages:[]});
    this.genWater();this.genRough();
    // sate
    const nv={mica:2,medie:3,mare:4}[this.sizeKey];
    for(let i=0;i<300&&this.villages.length<nv;i++){const x=W*.15+R()*W*.7,y=W*.15+R()*W*.7;if(this.wetNear(x,y,170)||this.near(this.sg,x,y,60))continue;if(this.villages.some(v=>Math.hypot(v.x-x,v.y-y)<W*.26))continue;this.villages.push({x,y});}
    // baza neutră (departe de sate și de apă), cu porți pe două laturi opuse
    const bw=460,bh=380;this.baseVert=R()<.5;
    for(let i=0;i<200;i++){const r=new Phaser.Geom.Rectangle(W*.15+R()*(W*.7-bw),W*.15+R()*(W*.7-bh),bw,bh);this.base=r;
      if(!this.rectWet(r,40)&&!this.villages.some(v=>Math.hypot(v.x-r.centerX,v.y-r.centerY)<Math.min(780,W*.24)))break;}
    const BR=this.base;
    // drumuri: legăm satele între ele (arbore de lungime minimă) și baza de cel mai apropiat sat, prin poartă
    const v0=this.villages.slice().sort((p,q)=>Math.hypot(p.x-BR.centerX,p.y-BR.centerY)-Math.hypot(q.x-BR.centerX,q.y-BR.centerY))[0]||{x:W/2,y:W/2};
    const gate=this.baseVert?{x:BR.centerX,y:v0.y<BR.centerY?BR.y-6:BR.bottom+6,gate:true}:{x:v0.x<BR.centerX?BR.x-6:BR.right+6,y:BR.centerY,gate:true};
    const nodes=[...this.villages,gate],done=[nodes[0]],left=nodes.slice(1);
    while(left.length){let best=null;for(const a of done)for(const q of left){const d=Math.hypot(a.x-q.x,a.y-q.y);if(!best||d<best.d)best={a,q,d};}done.push(best.q);left.splice(left.indexOf(best.q),1);this.addRoad(best.a,best.q);}
    for(const v of this.villages)this.markCircle(this.rg,v.x,v.y,62,1,this.wg);
    // dacă niciun drum nu trece râul, punem totuși două poduri
    if(this.riverPts.length){const rb=this.bridges.filter(q=>this.riverPts.some(p=>Math.hypot(p.x-q.x,p.y-q.y)<90));
      for(const t of [.3,.68]){if(rb.length>=2)break;const i=Math.round(t*(this.riverPts.length-1)),p=this.riverPts[i],q0=this.riverPts[Math.max(0,i-2)],q1=this.riverPts[Math.min(this.riverPts.length-1,i+2)];
        if(p.x<80||p.y<80||p.x>W-80||p.y>W-80||rb.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<400))continue;
        // podul vine pe un drum: drum de o parte și de alta a râului, legat de cel mai apropiat drum/sat de pe fiecare mal
        const a=Math.atan2(q1.y-q0.y,q1.x-q0.x)+Math.PI/2,nx=Math.cos(a),ny=Math.sin(a);let A=null,B=null;
        for(let D=170;D<=420&&!(A&&B);D+=30){const a1={x:p.x+nx*D,y:p.y+ny*D},b1={x:p.x-nx*D,y:p.y-ny*D},okp=q=>q.x>90&&q.y>90&&q.x<W-90&&q.y<W-90&&!this.inWater(q.x,q.y);if(!A&&okp(a1))A=a1;if(!B&&okp(b1))B=b1;}
        if(!A||!B)continue;
        {let runs=0,prev=false;for(let t=0;t<=1;t+=.02){const w=this.inWater(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t);if(w&&!prev)runs++;prev=w;}if(runs!==1)continue;}   // o singură traversare, nu pe un cot
        const side=q=>Math.sign((q.x-p.x)*nx+(q.y-p.y)*ny),near=(E)=>{const sd=side(E);let best=null,bd=1e9;for(const S of this.roads)for(let k=0;k<S.length;k+=3){const q=S[k];if(side(q)!==sd||this.inWater(q.x,q.y))continue;const d=Math.hypot(q.x-E.x,q.y-E.y);if(d<bd){bd=d;best=q;}}for(const v of this.villages){if(side(v)!==sd)continue;const d=Math.hypot(v.x-E.x,v.y-E.y);if(d<bd){bd=d;best=v;}}return best;};
        const nA=near(A),nB=near(B);if(!nA||!nB)continue;   // fără drum de legătură pe ambele maluri nu punem pod
        this.addRoad(nA,A);this.addRoad(A,B);this.addRoad(B,nB);rb.push({x:p.x,y:p.y});}}
    // case: majoritatea în sate, câteva ferme izolate; nu pe drum, apă sau teren greu
    let tries=0;
    while(H.length<this.cfg.houses&&tries++<2500){
      const w=234+R()*200|0,h=208+R()*150|0;let cx,cy;
      if(this.villages.length&&R()<.82){const v=this.villages[H.length%this.villages.length],a=R()*6.283,d=110+R()*340;cx=v.x+Math.cos(a)*d;cy=v.y+Math.sin(a)*d;}
      else{cx=200+R()*(W-400);cy=200+R()*(W-400);}
      const x=clamp(cx-w/2,140,W-140-w),y=clamp(cy-h/2,140,W-140-h),rect=new Phaser.Geom.Rectangle(x,y,w,h),pad=new Phaser.Geom.Rectangle(x-60,y-60,w+120,h+120);
      if(this.rectWet(rect,30)||this.rectHits(this.rg,rect,12)||this.rectHits(this.sg,rect,6)||H.some(o=>Phaser.Geom.Intersects.RectangleToRectangle(pad,o))||Phaser.Geom.Intersects.RectangleToRectangle(new Phaser.Geom.Rectangle(x-90,y-90,w+180,h+180),BR))continue;
      H.push(rect);}
    this.drawTerrain();
    H.forEach(r=>this.makeHouse(r));this.makeBase(BR);
    const all=[...H,BR],free=(x,y,m)=>!this.wetNear(x,y,Math.max(m,26))&&!this.near(this.rg,x,y,Math.max(m*.7,20))&&!this.near(this.sg,x,y,8)&&!all.some(h=>x>h.x-m&&x<h.right+m&&y>h.y-m&&y<h.bottom+m),rnd=()=>60+R()*(W-120);
    this.trees=[];for(let i=0,k=W*W/42000*B.trees*(this.treeSet()?.6:1)|0;i<k;i++){const x=rnd(),y=rnd();if(!free(x,y,this.treeSet()?70:45))continue;const ts=this.treeSet(),tk=ts?ts[R()*ts.length|0]:'tree'+(R()*3|0)+'@'+b,sc=ts?K*(2+R()*.6):K,rot=ts?R()*6.283:0;this.add.image(x+12,y+15,tk).setScale(sc*1.06).setRotation(rot).setTint(0x000000).setAlpha(.3).setDepth(3);const t=this.physics.add.staticImage(x,y,tk).setScale(sc).setRotation(rot).refreshBody().setDepth(20).setAlpha(ts?1:.94);this.fxSway(t,1.4);t.body.setCircle(13,t.displayWidth/2-13,t.displayHeight/2-13);this.solids.push(t);if(ts)this.trees.push(t);}
    for(let i=0,k=W*W/140000|0;i<k;i++){const x=rnd(),y=rnd();if(!free(x,y,30))continue;const ra=this.textures.exists('spr_rock'),r=this.physics.add.staticImage(x,y,ra?'spr_rock':'rock@'+b).setScale(K).refreshBody().setDepth(5);if(ra){r.setRotation(R()*6.283);if(b==='winter')r.setTint(0xe6ecf2);else if(b==='desert')r.setTint(0xf0dcb8);r.body.setCircle(17,r.displayWidth/2-17,r.displayHeight/2-17);}else r.body.setCircle(14,6,2);this.solids.push(r);}
    for(let i=0,k=W*W/90000*B.bushes|0;i<k;i++){const x=rnd(),y=rnd();if(free(x,y,20)){const ts=this.treeSet(),bu=ts?this.add.image(x,y,ts[R()*ts.length|0]).setScale(K*(.55+R()*.2)).setDepth(19).setRotation(R()*6.283):this.add.image(x,y,'bush@'+b).setScale(K).setDepth(19).setAlpha(.92).setRotation(R()*6.283);this.fxSway(bu,2.5);}}
    for(let i=0,k=W*W/380000|0;i<k;i++){const x=rnd(),y=rnd();if(free(x,y,20))this.addBag(x,y,genLoot(R));}
    // lăzi militare cu lansator de rachete (2 rachete), împrăștiate pe hartă
    for(let i=0,k=this.mission?1:{mica:3,medie:5,mare:8}[this.sizeKey],tries=0;i<k&&tries<400;tries++){const x=rnd(),y=rnd();if(!free(x,y,40)||this.nearBase(x,y))continue;const it=[{type:'weapon',id:'javelin',ammo:2}];if(R()<.4)it.push({type:'grenade',n:1});this.addBag(x,y,it,'crate');i++;}
    // locul secret unde e îngropat Javelin + 3 genți din case care conțin harta
    if(this.mission)return;
    for(let i=0;i<300&&!this.secret;i++){const x=W*.15+R()*W*.7,y=W*.15+R()*W*.7;if(free(x,y,80)&&!this.solids.some(o=>Math.hypot(o.x-x,o.y-y)<50))this.secret={x,y,found:false};}
    if(!this.secret)this.secret={x:W*.3,y:W*.3,found:false};
    const inH=this.bags.filter(q=>H.some(h=>Phaser.Geom.Rectangle.Contains(h,q.x,q.y)));shuffle(inH,R);inH.slice(0,3).forEach(q=>q.items.push({type:'map'}));
  }
  /* desenul terenului: decorațiunile folosesc Math.random (doar aspect), forma hărții vine din seed */
  drawTerrain(){
    const B=this.B,TAU=6.2832,rnd=Math.random,rf=B.rough;
    const g0=this.add.graphics().setDepth(.5);
    if(this.real){g0.fillStyle(0x000000,.18);for(const c of this.rough)for(const q of c)g0.fillCircle(q.x,q.y,q.r+7);
      const gm=this.add.graphics().setDepth(.55);gm.texFill=this.real.rough;gm.fillStyle(0xffffff);for(const c of this.rough)for(const q of c)gm.fillCircle(q.x,q.y,q.r+2);}
    else{g0.fillStyle(rf.edge);for(const c of this.rough)for(const q of c)g0.fillCircle(q.x,q.y,q.r+8);
    g0.fillStyle(rf.fill);for(const c of this.rough)for(const q of c)g0.fillCircle(q.x,q.y,q.r);}
    if(!this.real)g0.lineStyle(2,rf.line,.75);else g0.lineStyle(0,0,0);for(const c of this.rough)for(const q of c)for(let i=0;i<3;i++){const a=rnd()*TAU,d=rnd()*q.r*.6;g0.beginPath();g0.arc(q.x+Math.cos(a)*d,q.y+Math.sin(a)*d,14+rnd()*14,Math.PI*1.15,Math.PI*1.85);g0.strokePath();}
    const circ=this.water,g=this.add.graphics().setDepth(1);
    g.fillStyle(B.bank[0]);for(const c of circ)g.fillCircle(c.x,c.y,c.r+16);
    g.fillStyle(B.bank[1]);for(const c of circ)g.fillCircle(c.x,c.y,c.r+6);
    g.fillStyle(B.water[0]);for(const c of circ)g.fillCircle(c.x,c.y,c.r);
    g.fillStyle(B.water[1],.85);for(const c of circ)g.fillCircle(c.x,c.y,c.r*.62);
    const wtex=this.real&&!this.ice&&this.textures.exists('real_water');if(wtex){const gw=this.add.graphics().setDepth(1.02);gw.texFill={key:'water',tile:520};gw.fillStyle(0xffffff);for(const c of circ)gw.fillCircle(c.x,c.y,c.r);}
    const w2=this.add.graphics().setDepth(1);w2.noBake=true;   // valurile apei clipesc: rămân desenate separat
    if(this.ice){w2.lineStyle(1.5,0xffffff,.8);circ.forEach((c,i)=>{if(i%2)return;let x=c.x+(rnd()-.5)*c.r,y=c.y+(rnd()-.5)*c.r;w2.beginPath();w2.moveTo(x,y);for(let k=0;k<3;k++){x+=(rnd()-.5)*30;y+=(rnd()-.5)*30;w2.lineTo(x,y);}w2.strokePath();});}
    else if(!wtex){w2.lineStyle(2,0xbfe6f5,.55);circ.forEach((c,i)=>{if(i%2)return;const a=rnd()*TAU,d=rnd()*c.r*.6;w2.beginPath();w2.arc(c.x+Math.cos(a)*d,c.y+Math.sin(a)*d,9+rnd()*8,Math.PI*1.1,Math.PI*1.9);w2.strokePath();});
      this.tweens.add({targets:w2,alpha:.25,duration:1800,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});}
    const gr=this.add.graphics().setDepth(1.1),[re,rc]=B.road;
    if(this.real){gr.feather=9;gr.fillStyle(0x000000,.2);for(const S of this.roads)for(const s of S)gr.fillCircle(s.x,s.y,28);for(const v of this.villages)gr.fillCircle(v.x,v.y,70);}
    else{gr.fillStyle(re);for(const S of this.roads)for(const s of S)gr.fillCircle(s.x,s.y,25);for(const v of this.villages)gr.fillCircle(v.x,v.y,66);}
    if(this.real){const grm=this.add.graphics().setDepth(1.12);grm.texFill=this.real.road;grm.feather=5;grm.fillStyle(0xffffff);for(const S of this.roads)for(const s of S)grm.fillCircle(s.x,s.y,23);for(const v of this.villages)grm.fillCircle(v.x,v.y,62);}
    else{gr.fillStyle(rc);for(const S of this.roads)for(const s of S)gr.fillCircle(s.x,s.y,19);for(const v of this.villages)gr.fillCircle(v.x,v.y,58);}
    if(!this.real){gr.fillStyle(re,.5);}else gr.fillStyle(0x000000,0);for(const S of this.roads)for(let i=1;i<S.length-1;i++){const dx=S[i+1].x-S[i-1].x,dy=S[i+1].y-S[i-1].y,l=Math.hypot(dx,dy)||1,px=-dy/l*9,py=dx/l*9;gr.fillCircle(S[i].x+px,S[i].y+py,2.4);gr.fillCircle(S[i].x-px,S[i].y-py,2.4);}
    for(const v of this.villages){gr.fillStyle(0x6a5a40);gr.fillCircle(v.x,v.y,13);gr.fillStyle(0x2b4a5c);gr.fillCircle(v.x,v.y,9);}
    for(const q of this.bridges){const cs=Math.cos(q.a),sn=Math.sin(q.a);
      if(this.textures.exists('spr_wbridge0')){let n=0;while(n<4&&this.textures.get('spr_wbridge'+n).getSourceImage().width*.8<q.len+30)n++;const im=this.add.image(q.x,q.y,'spr_wbridge'+n).setRotation(q.a).setDepth(2.2).setScale(.8);this.add.rectangle(q.x+7,q.y+9,Math.max(20,q.len-70),im.displayHeight*.55,0x000000,.25).setRotation(q.a).setDepth(1.05);continue;}
      this.add.rectangle(q.x+6,q.y+8,q.len,52,0x000000,.3).setRotation(q.a).setDepth(2);
      this.add.rectangle(q.x,q.y,q.len,52,0x8a6a40).setRotation(q.a).setStrokeStyle(3,0x3d2c16).setDepth(2);
      const pg=this.add.graphics().setDepth(2);pg.lineStyle(2,0x5c4326,.9);
      for(let k=-q.len/2+10;k<q.len/2;k+=12)pg.lineBetween(q.x+cs*k+sn*24,q.y+sn*k-cs*24,q.x+cs*k-sn*24,q.y+sn*k+cs*24);
      pg.lineStyle(5,0x3d2c16);for(const e of [-27,27])pg.lineBetween(q.x-cs*q.len/2-sn*e,q.y-sn*q.len/2+cs*e,q.x+cs*q.len/2-sn*e,q.y+sn*q.len/2+cs*e);}
  }
  walls(r,t,gap,doors,color,fence,center,mat){
    const R=this.rng;
    for(const s of ['t','b','l','r']){const hz=s==='t'||s==='b',len=hz?r.width:r.height,x0=s==='r'?r.right-t:r.x,y0=s==='b'?r.bottom-t:r.y;
      const segs=doors.has(s)?(()=>{const p=center?(len-gap)/2:30+R()*(len-60-gap);return[[0,p],[p+gap,len-p-gap]];})():[[0,len]];
      for(const [o,l] of segs){if(hz)this.addWall(x0+o,y0,l,t,color,fence,mat);else this.addWall(x0,y0+o,t,l,color,fence,mat);}
      // ușile caselor: barieră invizibilă doar pentru vehicule (soldații și gloanțele trec)
      if(doors.has(s)&&!fence&&segs.length>1){const p=segs[0][1],z=hz?this.add.zone(x0+p+gap/2,y0+t/2,gap,t+30):this.add.zone(x0+t/2,y0+p+gap/2,t+30,gap);this.physics.add.existing(z,true);this.vehBlocks.push(z);}}}
  makeHouse(r){
    const R=this.rng;
    this.add.rectangle(r.centerX+10,r.centerY+10,r.width,r.height,0x000000,.25).setDepth(1.5);
    const wood=this.biome==='desert'?0xb08a5c:this.biome==='winter'?0x8a6e52:0x8d6e4c,rnd=Math.random;
    const fk='spr_floor_'+({summer:'planks',autumn:'tiles',winter:'stone',desert:'tiles'}[this.biome]||'planks'),fart=this.textures.exists(fk);
    if(fart)this.add.tileSprite(r.centerX,r.centerY,r.width,r.height,fk).setTileScale(.5).setTilePosition(rnd()*400|0,rnd()*400|0).setDepth(1.955);
    else this.add.rectangle(r.centerX,r.centerY,r.width,r.height,wood).setDepth(1.5);
    const g=this.add.graphics().setDepth(fart?2.05:1.5);
    // scânduri de lungimi diferite, cu nuanțe
    if(!fart)for(let y=r.y,row=0;y<r.bottom;y+=14,row++){let x=r.x-(row%3)*30;while(x<r.right){const L=60+rnd()*70,x0=Math.max(x,r.x),x1=Math.min(x+L,r.right);g.fillStyle(rnd()<.5?0x000000:0xffffff,.05+rnd()*.05);g.fillRect(x0,y,x1-x0,Math.min(14,r.bottom-y));g.lineStyle(1,0x3d2c18,.35);g.lineBetween(x1,y,x1,Math.min(y+14,r.bottom));x+=L;}g.lineStyle(1,0x3d2c18,.4);g.lineBetween(r.x,y,r.right,y);}
    // mobilier (doar decor): pat într-un colț, bibliotecă/șemineu lângă peretele de sus, masă cu covor dedesubt, lucruri prin colțuri — fără să se suprapună
    const art=this.textures.exists('spr_rug0')&&this.textures.exists('spr_f_table');
    if(art){const placed=[],ok=(x,y,w,h)=>x-w/2>=r.x+12&&x+w/2<=r.right-12&&y-h/2>=r.y+12&&y+h/2<=r.bottom-12&&!placed.some(q=>Math.abs(q.x-x)<(q.w+w)/2+8&&Math.abs(q.y-y)<(q.h+h)/2+8);
      const put=(key,sc,rot,pick)=>{if(!this.textures.exists(key))return null;const im=this.add.image(0,0,key).setScale(sc).setRotation(rot).setDepth(1.97),sw=rot?im.displayHeight:im.displayWidth,sh=rot?im.displayWidth:im.displayHeight;
        for(let t=0;t<30;t++){const [x,y]=pick(sw,sh);if(ok(x,y,sw,sh)){im.setPosition(x,y);placed.push({x,y,w:sw,h:sh});return im;}}im.destroy();return null;};
      if(r.width>220)put('spr_bed'+(rnd()*14|0),K*1.4,-Math.PI/2,(w,h)=>[rnd()<.5?r.x+14+w/2:r.right-14-w/2,r.bottom-14-h/2]);
      put('spr_f_'+(rnd()<.5?'shelf':'fire'),.65,0,(w,h)=>[r.x+14+w/2+rnd()*(r.width-28-w),r.y+12+h/2]);
      {const ri=rnd()*12|0,rg=put('spr_rug'+ri,K*(ri===4||ri===5?1.05:1.2),0,(w,h)=>[r.x+24+w/2+rnd()*(r.width-48-w),r.y+24+h/2+rnd()*(r.height-48-h)]);
        if(rg){rg.setDepth(1.96);this.add.image(rg.x,rg.y,'spr_f_'+(rg.displayWidth>125&&rnd()<.7?'table':'rtable')).setScale(.65).setDepth(1.97);}}
      for(let i=0,k=1+rnd()*2|0;i<k;i++)put('spr_f_'+['barrel','barrels','sacks','logs'][rnd()*4|0],.65,0,(w,h)=>[rnd()<.5?r.x+14+w/2:r.right-14-w/2,rnd()<.5?r.y+14+h/2:r.bottom-14-h/2]);
      for(let i=0,k=1+rnd()*2|0;i<k;i++)put('spr_prop_'+['plant0','plant1','plant2','plant3','books','lamp','globe'][rnd()*7|0],K*1.1,0,(w,h)=>[r.x+14+w/2+rnd()*(r.width-28-w),rnd()<.5?r.y+14+h/2:r.bottom-14-h/2]);}
    else{
    const rx=r.x+50+rnd()*(r.width-220),ry=r.y+50+rnd()*(r.height-180),rc=[0x7a2e24,0x2e4a6a,0x5a6a2e][rnd()*3|0];
    if(false){const ri=rnd()*12|0;this.add.image(rx+50,ry+34,'spr_rug'+ri).setScale(K*(ri===4||ri===5?1.05:1.2)).setRotation(rnd()<.5?0:Math.PI/2*(ri===4||ri===5?1:0)).setDepth(1.96);}
    else{g.fillStyle(rc,.85);g.fillRect(rx,ry,90,60);g.lineStyle(3,0xd8c38f,.5);g.strokeRect(rx+6,ry+6,78,48);}
    const tx=r.right-70-rnd()*40,ty=r.y+40+rnd()*(r.height-90),fur=this.textures.exists('spr_f_table');
    if(false){const F=(k,x,y,sc=.65)=>this.add.image(x,y,'spr_f_'+k).setScale(sc).setDepth(1.97);
      F(rnd()<.6?'table':'rtable',r.right-90-rnd()*30,r.y+r.height*(.3+rnd()*.4));
      const top=rnd()<.5?'shelf':'fire',img=F(top,0,0);img.setPosition(r.x+r.width*(.3+rnd()*.4),r.y+12+img.displayHeight/2);
      for(let i=0,k=1+rnd()*2|0;i<k;i++){const it=['barrel','barrels','crate','sacks','logs','ammo'][rnd()*6|0],o=F(it,0,0);o.setPosition(rnd()<.5?r.x+14+o.displayWidth/2:r.right-14-o.displayWidth/2,rnd()<.5?r.y+14+o.displayHeight/2+(i?0:50):r.bottom-14-o.displayHeight/2);}}
    else{g.fillStyle(0x000000,.25);g.fillRect(tx+4,ty+5,40,28);g.fillStyle(0x5c3b1e);g.fillRect(tx,ty,40,28);g.fillStyle(0x7a5230);g.fillRect(tx+2,ty+2,36,6);
    g.fillStyle(0x4a3018);g.fillRect(tx-12,ty+8,9,12);g.fillRect(tx+43,ty+8,9,12);}
    if(r.width>220){const bx=r.x+24,by=r.bottom-60;
      if(false){const bi=rnd()*14|0,bd=this.add.image(0,0,'spr_bed'+bi).setScale(K*1.4).setRotation(-Math.PI/2).setDepth(1.97);bd.setPosition(r.x+24+bd.displayHeight/2,r.bottom-24-bd.displayWidth/2);}
      else{g.fillStyle(0x000000,.25);g.fillRect(bx+4,by+5,56,34);g.fillStyle(0x6a4a2a);g.fillRect(bx,by,56,34);g.fillStyle(0xd9d2bf);g.fillRect(bx+3,by+3,50,28);g.fillStyle(0xeeeae0);g.fillRect(bx+40,by+6,11,22);g.fillStyle(0x6a7a8a);g.fillRect(bx+3,by+3,30,28);}}
    if(false){const P=['plant0','plant1','plant2','plant3','books','lamp','globe','chest2'];for(let i=0,k=1+rnd()*2|0;i<k;i++){const cx=rnd()<.5?r.x+36:r.right-36,cy=rnd()<.5?r.y+36:r.bottom-36;this.add.image(cx,cy,'spr_prop_'+P[rnd()*P.length|0]).setScale(K*1.1).setDepth(1.97);}}
    }
    const sides=['t','b','l','r'];this.walls(r,20,64,new Set([sides[R()*4|0],sides[R()*4|0]]),this.biome==='desert'?0x7a5c3a:0x433f37,false,false,{summer:'wood',autumn:'brick',winter:'stone',desert:'plaster'}[this.biome]);
    for(let i=0,k=1+R()*3|0;i<k;i++)this.addBag(r.x+34+R()*(r.width-68),r.y+34+R()*(r.height-68),genLoot(R));
  }
  makeBase(r){
    // bază militară neutră: a nimănui, cu gard, două porți, lăzi, o geantă cu Javelin și tancul
    this.add.rectangle(r.centerX,r.centerY,r.width,r.height,0x5f5e57).setDepth(1.5);
    if(this.real&&this.textures.exists('real_asphalt')){const ga=this.add.graphics().setDepth(1.505);ga.texFill={key:'asphalt',tile:300};ga.fillStyle(0xffffff);ga.fillRect(r.x,r.y,r.width,r.height);}
    const g=this.add.graphics().setDepth(1.51);g.lineStyle(1,0x52514b,.4);for(let x=r.x+40;x<r.right;x+=40)g.lineBetween(x,r.y,x,r.bottom);for(let y=r.y+40;y<r.bottom;y+=40)g.lineBetween(r.x,y,r.right,y);
    g.lineStyle(5,0xd8b03a,.75);g.strokeRect(r.x+18,r.y+18,r.width-36,r.height-36);
    g.fillStyle(0xd8b03a,.85);const cx=r.centerX,cy=r.centerY+10;g.strokeCircle(cx,cy,62);
    this.add.text(cx,r.y+44,t(this.mission?'base.enemy':'base.label'),{fontFamily:'Black Ops One, sans-serif',fontSize:'28px',color:'#e6d39a',resolution:DPR*1.5}).setOrigin(.5).setAlpha(.75).setDepth(2);
    this.walls(r,8,110,new Set(this.baseVert?['t','b']:['l','r']),0xa3a39a,true,true);
    for(const [x,y] of [[r.x+70,cy-17],[r.right-104,cy-17]]){const c=this.add.rectangle(x+17,y+17,34,34,0x7a5c32).setStrokeStyle(2,0x3d2c16).setDepth(6);this.physics.add.existing(c,true);this.solids.push(c);this.wallRects.push(new Phaser.Geom.Rectangle(x,y,34,34));}
    const M=this.mission,has=k=>M&&M.objs.some(o=>o.t===k);
    if(!M||has('turrets'))for(const [x,y] of [[r.x+44,r.y+44],[r.right-44,r.y+44],[r.x+44,r.bottom-44],[r.right-44,r.bottom-44]])new Turret(this,x,y,M?'e':null);
    if(!M)this.tank=new Tank(this,cx,cy);
    else if(has('bomb'))this.enemyTank=new Tank(this,cx,cy,{enemy:true,armored:true,team:'e',name:t('tank.enemy')});
  }
  addWall(x,y,w,h,color,fence,mat){if(w<4||h<4)return;this.add.rectangle(x+w/2+4,y+h/2+5,w,h,0x000000,.28).setDepth(5.9);const o=this.add.rectangle(x+w/2,y+h/2,w,h,color).setStrokeStyle(2,0x24221d).setDepth(6);
    if(mat&&this.textures.exists('spr_wall_'+mat+'_h')){o.setVisible(false);const hz=w>=h,th=hz?h:w,k=th/40,d=hz?'h':'v',pw=this.textures.get('spr_post_'+mat+'_'+d).getSourceImage()[hz?'width':'height']*k;
      // zid desenat: bucata din mijloc se repetă pe lungime, cu stâlpi la capete
      this.add.tileSprite(x+w/2,y+h/2,w,h,'spr_wall_'+mat+'_'+d).setTileScale(k).setDepth(hz?6.05:6);
      for(const e of [0,1]){const px=hz?x+pw/2+e*(w-pw):x+w/2,py=hz?y+h/2:y+pw/2+e*(h-pw);this.add.image(px,py,'spr_post_'+mat+'_'+d).setScale(k).setDepth(6.1);}}
    else this.add.rectangle(x+w/2,y+h/2,Math.max(1,w-5),Math.max(1,h-5)).setStrokeStyle(1,0xffffff,.13).setDepth(6.1);this.physics.add.existing(o,true);if(fence){this.fences.push(o);return;}this.solids.push(o);this.wallRects.push(new Phaser.Geom.Rectangle(x,y,w,h));}
  /* kind: true = geanta lăsată de un soldat mort, 'crate' = ladă militară cu lansator de rachete, altfel geantă obișnuită */
  addBag(x,y,items,drop){const crate=drop==='crate';this.bags.push({x,y,items,empty:false,opened:false,crate,spr:this.add.image(x,y,crate?(this.textures.exists('spr_crate')?'spr_crate':'crate'):drop?(this.boxKey('f_ammo')||'dropBag'):(this.boxKey('crate')||'bag')).setScale(crate?K:drop&&this.boxKey('f_ammo')?.42:this.boxKey('crate')?K*.8:K).setRotation(!crate?(Math.random()-.5)*.6:0).setDepth(4)});}
  nearestBag(x,y,max,bot){let best=null,bd=max;for(const b of this.bags){if(b.empty||(bot&&bot.ai.seen.has(b)))continue;const d=Math.hypot(b.x-x,b.y-y);if(d<bd){bd=d;best=b;}}return best;}
  openBag(s,b){const res=s.take(b.items);b.items=res.left;if(!s.isPlayer)s.ai.seen.add(b);
    b.opened=true;const bo=b.spr.texture.key==='spr_f_ammo'?null:this.boxKey('crateOpen');if(b.items.length){if(bo)b.spr.setTexture(bo);else b.spr.setTint(0xb8b8b0);}else{if(bo)b.spr.setTexture(bo);b.spr.setAlpha(.5);b.empty=true;}
    if(s.isPlayer){res.labels.forEach((l,i)=>this.float(s.x,s.y-26-i*18,l,'#ffe08a'));if(!res.labels.length)this.float(s.x,s.y-26,t('float.nothing'),'#ddd');}}
  randomInZone(x,y){const z=this.zone,W=this.W;
    for(let i=0;i<8;i++){const a=Math.random()*6.283,d=200+Math.random()*500,px=x+Math.cos(a)*d,py=y+Math.sin(a)*d;if(px>60&&py>60&&px<W-60&&py<W-60&&!this.nearBase(px,py)&&Math.hypot(px-z.cx,py-z.cy)<z.r*.85)return{x:px,y:py};}
    const a=Math.random()*6.283,d=Math.random()*z.r*.6;return{x:clamp(z.cx+Math.cos(a)*d,60,W-60),y:clamp(z.cy+Math.sin(a)*d,60,W-60)};}
  nearBase(x,y){const B=this.base,m=440;return x>B.x-m&&x<B.right+m&&y>B.y-m&&y<B.bottom+m;}
  onMap(){const S=this.secret,P=this.player;if(this.xmark||S.found)return;this.stats.map=true;this.xmark=this.add.image(S.x,S.y,'xmark').setScale(K).setDepth(3);ui.feed(t('feed.mapFound'),true);this.time.delayedCall(700,()=>this.float(P.x,P.y-40,t('float.mapHint'),'#ff9b6b'));}
  revealCache(){const S=this.secret,P=this.player;this.addBag(S.x+22,S.y+4,[{type:'weapon',id:'javelin',ammo:5},{type:'grenade',n:3}],true);if(this.xmark){this.xmark.destroy();this.xmark=null;}
    this.cam.flash(250,255,220,130);this.stats.cache=true;ui.feed(t('feed.cache'),true);this.float(P.x,P.y-30,t('float.cache'),'#ffe08a');}
  los(x1,y1,x2,y2){const L=this._ln||(this._ln=new Phaser.Geom.Line());L.setTo(x1,y1,x2,y2);const a=Math.min(x1,x2),b=Math.max(x1,x2),c=Math.min(y1,y2),d=Math.max(y1,y2);
    for(const r of this.wallRects){if(r.right<a||r.x>b||r.bottom<c||r.y>d)continue;if(Phaser.Geom.Intersects.LineToRectangle(L,r))return false;}return true;}
  findEnemy(me,range){let best=null,bd=range;for(const s of this.soldiers){if(s===me||!s.alive||s.state!=='ground'||(me.team&&s.team===me.team))continue;const d=Math.hypot(s.x-me.x,s.y-me.y);if(s.hidden&&d>150)continue;if(d<bd&&this.los(me.x,me.y,s.x,s.y)){bd=d;best=s;}}return best;}
  fire(o,a,w){const b=this.bullets.create(o.x+Math.cos(a)*(o.mz||24)*.8,o.y+Math.sin(a)*(o.mz||24)*.8,'bullet');Object.assign(b,{isBullet:true,owner:o,dmg:w.dmg*(o.dmgMul||1),range:w.range,sx:b.x,sy:b.y});
    b.setScale(K).setRotation(a).setDepth(9);this.physics.velocityFromRotation(a,w.speed,b.body.velocity);}
  fireRocket(o,a,spec,tx,ty,tank){const off=tank?46:26,x=o.x+Math.cos(a)*off,y=o.y+Math.sin(a)*off,r=this.rockets.create(x,y,spec.tex);
    let md=spec.range;if(tx!=null)md=Math.min(md,Math.max(70,Math.hypot(tx-x,ty-y)));
    Object.assign(r,{isRocket:true,owner:o,ownerTank:tank||null,spec,sx:x,sy:y,md});r.setScale(K).setRotation(a).setDepth(15);this.physics.velocityFromRotation(a,spec.speed,r.body.velocity);}
  boomRocket(r){if(!r||!r.active)return;this.explode(r.x,r.y,r.spec,r.owner);r.destroy();}
  throwGrenade(o,tx,ty){const a=Math.atan2(ty-o.y,tx-o.x),d=Math.min(380,Math.hypot(tx-o.x,ty-o.y)),ex=clamp(o.x+Math.cos(a)*d,20,this.W-20),ey=clamp(o.y+Math.sin(a)*d,20,this.W-20);
    const g=this.add.image(o.x+Math.cos(a)*20,o.y+Math.sin(a)*20,'grenade').setScale(K).setDepth(15);
    this.tweens.add({targets:g,x:ex,y:ey,duration:650,ease:'Quad.easeOut'});this.tweens.add({targets:g,scale:1.9*K,duration:325,yoyo:true,ease:'Sine.easeOut'});this.tweens.add({targets:g,angle:540,duration:650});
    this.time.delayedCall(1500,()=>{this.explode(g.x,g.y,BOOM.grenade,o);g.destroy();});}
  explode(x,y,sp,src,big){
    for(const s of this.soldiers){if(!s.alive||s.state!=='ground'||s.vehicle)continue;if(src&&src.team&&s.team===src.team&&s!==src)continue;const d=Math.hypot(s.x-x,s.y-y);if(d<sp.r)s.damage(sp.dmg*(1-.6*d/sp.r),src,false,true);}
    if(sp.tankDmg)for(const V of this.vehicles){if(!V.alive||V===src||(V.team&&src&&src.team===V.team))continue;const d=Math.hypot(V.x-x,V.y-y);if(d<sp.r+34)V.damage(sp.tankDmg*(1-.5*d/(sp.r+34)),src,sp.bomb);}
    for(const A of this.antennas){if(!A.alive)continue;const d=Math.hypot(A.x-x,A.y-y);if(d<sp.r+20){A.hp-=(sp.ant??sp.dmg)*(1-.4*d/(sp.r+20));if(A.hp<=0){A.alive=false;A.spr.setTexture('antennaWreck');A.spr.body.enable=false;ui.feed(t('feed.antenna'),true);}}}
    if(this.mission)this.noise(x,y,650);
    if(sp.turretDmg)for(const t of this.turrets){if(!t.alive)continue;const d=Math.hypot(t.x-x,t.y-y);if(d<sp.r+22)t.damage(sp.turretDmg*(1-.4*d/(sp.r+22)),src);}
    this.add.image(x,y,'scorch').setDepth(2).setScale(sp.r/60*K);
    this.fxSmoke(x,y,Math.max(4,Math.round(sp.r/12)));this.addFlash(x,y,sp.r*2.6,.55);
    const lt=this.add.image(x,y,'glow').setScale(K*sp.r/40).setTint(0xff9a3a).setAlpha(.8).setBlendMode(Phaser.BlendModes.ADD).setDepth(44);this.tweens.add({targets:lt,alpha:0,scale:K*sp.r/28,duration:500,onComplete:()=>lt.destroy()});
    const ring=this.add.circle(x,y,sp.r*.35).setStrokeStyle(5,0xffe6b0,.85).setDepth(46);this.tweens.add({targets:ring,scale:2.9,alpha:0,duration:420,ease:'Cubic.easeOut',onComplete:()=>ring.destroy()});
    for(let i=0;i<10;i++){const a=Math.random()*6.283,d=sp.r*(.6+Math.random()*.9),e=this.add.circle(x,y,2+Math.random()*2,i%2?0xffc24a:0xff6a1a).setDepth(47);this.tweens.add({targets:e,x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,alpha:0,scale:.3,duration:450+Math.random()*350,ease:'Quad.easeOut',onComplete:()=>e.destroy()});}
    const k=big?1.6:1,f1=this.add.circle(x,y,sp.r*.45*k,0xff8a24,.9).setDepth(45),f2=this.add.circle(x,y,sp.r*.25*k,0xfff1b8).setDepth(46);
    this.tweens.add({targets:f1,scale:2.1,alpha:0,duration:380,onComplete:()=>f1.destroy()});this.tweens.add({targets:f2,scale:2.4,alpha:0,duration:220,onComplete:()=>f2.destroy()});
    for(let i=0;i<6;i++){const a=Math.random()*6.283,s=this.add.circle(x,y,10+Math.random()*10,0x3a3a34,.6).setDepth(44);this.tweens.add({targets:s,x:x+Math.cos(a)*sp.r*.8,y:y+Math.sin(a)*sp.r*.8,scale:2.2,alpha:0,duration:900+Math.random()*500,onComplete:()=>s.destroy()});}
    const P=this.player,dp=Math.hypot(P.x-x,P.y-y);bang((big?1.6:1.3)-dp/1400,380,.75);if(dp<650)this.cam.shake(240,.01*(1-dp/650));}
  muzzle(o,a,w){if(!w.rocket)this.fxCasing(o,a);const mz=o.mz||28,mp=o.mp||0,mx=o.x+Math.cos(a)*mz-Math.sin(a)*mp,my=o.y+Math.sin(a)*mz+Math.cos(a)*mp;this.addFlash(mx,my,w.rocket?220:170,.07);const f=this.add.image(mx,my,'flash').setScale(K*.6).setRotation(a).setDepth(12);this.time.delayedCall(50,()=>f.destroy());
    const gl=this.add.image(mx,my,'glow').setScale(K*.3).setTint(0xffb050).setAlpha(.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(12);this.tweens.add({targets:gl,alpha:0,duration:110,onComplete:()=>gl.destroy()});
    const P=this.player,d=Math.hypot(o.x-P.x,o.y-P.y);bang(1-d/1100,w.snd[0],w.snd[1]);}
  spark(x,y){const c=this.add.circle(x,y,3,0xffe27a).setDepth(12);this.tweens.add({targets:c,scale:2.5,alpha:0,duration:180,onComplete:()=>c.destroy()});}
  float(x,y,txt,color){const t=this.add.text(x,y,txt,{fontFamily:'Barlow Condensed, sans-serif',fontSize:'17px',fontStyle:'bold',color,stroke:'#000',strokeThickness:4,resolution:DPR*1.5}).setOrigin(.5).setDepth(60);
    this.tweens.add({targets:t,y:y-36,alpha:0,duration:1600,ease:'Quad.easeOut',onComplete:()=>t.destroy()});}
  hitSoldier(a,b){let bu=a,sp=b;if(!a.isBullet){bu=b;sp=a;}if(!bu.active)return;const s=sp.soldier;if(!s||s===bu.owner||!s.alive||(s.team&&bu.owner.team===s.team))return;
    s.damage(bu.dmg,bu.owner);if(s.alive&&s.ai&&!s.ai.enemy&&bu.owner.alive&&bu.owner.sprite){s.ai.enemy=bu.owner;s.ai.fireAt=this.time.now+300;}bu.destroy();}
  playerJump(){const P=this.player;if(P.state!=='heli')return;P.jump(this.heli.x,this.heli.y);this.cam.startFollow(P.sprite,false,LOWEND?.25:.14,LOWEND?.25:.14);}
  enterTank(P,T=this.tank){P.vehicle=T;T.driver=P;P.dig=null;P.plant=null;P.reloading=false;P.hidden=false;P.sprite.disableBody(false,true);P.sprite.setPosition(T.x,T.y);if(T===this.tank)this.stats.tank=true;this.float(T.x,T.y-40,t(T.kind==='jeep'?'float.jeep':'float.tank'),'#ffe08a');}
  exitTank(P){const T=P.vehicle;if(!T)return;let px=T.x,py=T.y;
    for(let i=0;i<8;i++){const a=T.ang+Math.PI/2+i*Math.PI/4,x=T.x+Math.cos(a)*56,y=T.y+Math.sin(a)*56;
      if(x>30&&y>30&&x<this.W-30&&y<this.W-30&&!this.wallRects.some(r=>x>r.x-16&&x<r.right+16&&y>r.y-16&&y<r.bottom+16)){px=x;py=y;break;}}
    P.vehicle=null;T.driver=null;T.spr.body.setVelocity(0,0);P.sprite.enableBody(true,px,py,true,true);}
  onDeath(v,src){
    const txt=v.isPlayer?(src?t('feed.youKilledBy',{a:src.name}):t('feed.youZone')):src?(src.isPlayer?t('feed.youKilled',{b:v.name}):t('feed.killed',{a:src.name,b:v.name})):t('feed.zone',{b:v.name});
    ui.feed(txt,v.isPlayer||(src&&src.isPlayer));
    if(this.mission){if(v.isPlayer)this.endMission(false);else if(v.cmd)ui.feed(t('feed.cmdDown'),true);return;}
    const alive=this.soldiers.filter(s=>s.alive).length;
    if(v.isPlayer)this.endGame(false,alive+1);else if(alive===1&&this.player.alive)this.endGame(true,1);}
  summary(win,place,quit){const P=this.player,landed=P.landedAt?((this.time.now-P.landedAt)/1000):0;
    if(this.mission)return{mode:'campaign',level:this.mission.level,win,kills:P.kills,secs:(this.time.now-this.startTime)/1000,quit:!!quit};
    return{win,place,total:this.total,kills:P.kills,survived:Math.round(landed),secs:(this.time.now-this.startTime)/1000,map:this.stats.map,cache:this.stats.cache,turrets:this.stats.turrets,tank:this.stats.tank,quit:!!quit,size:this.sizeKey,mode:'solo'};}
  endGame(win,place){if(this.over)return;this.over=true;const s=this.summary(win,place,false);
    this.time.delayedCall(1300,()=>this.onEnd&&this.onEnd(s));}
  /* ieșire din meci înainte de final: contează ca abandon (penalizare), doar dacă jucătorul a sărit deja */
  quitMatch(){const P=this.player;if(this.mission){this.over=true;return null;}if(this.over||!P.alive||P.state==='heli')return null;this.over=true;const alive=this.soldiers.filter(s=>s.alive).length;return this.summary(false,alive,true);}
  update(time,delta){
    const dt=Math.min(delta,50)/1000,P=this.player,W=this.W;
    if(this.trees&&P&&(this._trT=(this._trT||0)+delta)>90){this._trT=0;for(const tr of this.trees){const dd=Math.hypot(tr.x-P.x,tr.y-P.y),a=dd<tr.displayWidth*.45?.42:1;if(tr.alpha!==a)tr.setAlpha(a);}}
    if(this.heli.visible){
      this.heliProg+=280*dt/this.heliLen;const t=this.heliProg,hx=Phaser.Math.Linear(this.hp0.x,this.hp1.x,t),hy=Phaser.Math.Linear(this.hp0.y,this.hp1.y,t);
      this.heli.setPosition(hx,hy);this.rotor.setPosition(hx+4,hy).rotation+=dt*28;this.heliShadow.setPosition(hx+50,hy+70);
      for(const s of this.soldiers)if(!s.isPlayer&&s.state==='heli'&&t>=s.ai.jumpT)s.jump(hx,hy);
      if(P.state==='heli'&&t>=.8)this.playerJump();
      if(t>=1){this.heli.setVisible(false);this.rotor.setVisible(false);this.heliShadow.setVisible(false);Object.assign(this.zone,{state:'wait',t:120});}}
    for(const s of this.soldiers)s.update(dt,time);
    this.playerInput(dt,time);
    for(const s of this.soldiers)s.updateLegs(dt);
    for(const V of this.vehicles){if(!V.driver&&V.alive)V.spr.body.setVelocity(0,0);if(V.tur)V.tur.setPosition(V.x,V.y).setRotation(V.tang);}
    if(this.mission)this.updateMission(dt,time);
    for(const t of this.turrets)t.update(dt,time);this.turretOnPlayer=P.alive&&this.turrets.some(t=>t.alive&&t.target===P);
    for(const b of this.bullets.getChildren().slice())if(Math.hypot(b.x-b.sx,b.y-b.sy)>b.range||b.x<0||b.y<0||b.x>W||b.y>W)b.destroy();
    for(const r of this.rockets.getChildren().slice()){
      if(Math.hypot(r.x-r.sx,r.y-r.sy)>=r.md||r.x<0||r.y<0||r.x>W||r.y>W){this.boomRocket(r);continue;}
      if(Math.random()<.7){const s=this.add.circle(r.x,r.y,4,0xcfcabb,.6).setDepth(14);this.tweens.add({targets:s,scale:2.6,alpha:0,duration:500,onComplete:()=>s.destroy()});}}
    this.ripT=(this.ripT||0)-dt;if(this.ripT<=0){this.ripT=.16;const vw=this.cam.worldView;
      for(const s of this.soldiers){if(!s.alive||s.state!=='ground'||!(s.wet||s.rough)||!vw.contains(s.x,s.y))continue;const v=(s.vehicle?s.vehicle.spr:s.sprite).body.velocity;if(Math.hypot(v.x,v.y)<20)continue;
        if(s.wet&&!this.ice){const c=this.add.circle(s.x,s.y,s.vehicle?26:12).setStrokeStyle(2,0xd6f0fa,.75).setDepth(2);this.tweens.add({targets:c,scale:2.3,alpha:0,duration:700,onComplete:()=>c.destroy()});}
        else if(s.rough){const c=this.add.circle(s.x+(Math.random()-.5)*10,s.y+(Math.random()-.5)*10,s.vehicle?12:6,this.B.rough.line,.7).setDepth(2);this.tweens.add({targets:c,scale:2.4,alpha:0,duration:600,onComplete:()=>c.destroy()});}}}
    {const ok=P.art&&P.alive&&P.state==='ground'&&!P.vehicle&&!P.hidden;this.pRing.setVisible(ok);if(ok)this.pRing.setPosition(P.x,P.y);}
    this.watchPerf(this.game.loop.rawDelta);
    this.fxUpdate(dt);
    this.updateLight(dt,time);
    for(const c of this.clouds){c.x+=c.vx*dt;c.y+=c.vy*dt;if(c.x>W+700)c.x=-700;if(c.y>W+700)c.y=-700;}
    this.updateZone(dt);this.drawZone();this.drawDig(time);
    const bz=this.baseZoom(),tz=P.state==='heli'?bz*.55:P.state==='air'?bz*(.6+.4*Math.min(1,P.airT/AIR)):P.vehicle?bz*(P.vehicle.kind==='jeep'?.75:.8):bz;
    this.cam.setZoom(Phaser.Math.Linear(this.cam.zoom,tz,.06));
    this.hudT-=delta;if(this.hudT<=0){this.hudT=100;ui.update(this);}
    this.miniT-=delta;if(this.miniT<=0){this.miniT=150;ui.mini(this);}
  }
  /* telefon: ajutor la țintire — inamicul vizibil cel mai apropiat de direcția joystick-ului (con de ±cone radiani);
     fără direcție (cone=null) alege pur și simplu cel mai apropiat inamic vizibil */
  assist(o,ang,range,cone){let best=null,bs=1e9;const me=this.player;
    for(const s of this.soldiers){if(s===me||!s.alive||s.state!=='ground'||(me.team&&s.team===me.team))continue;const d=Math.hypot(s.x-o.x,s.y-o.y);if(d>range||(s.hidden&&d>150))continue;
      const da=cone==null?0:Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(s.y-o.y,s.x-o.x)-ang));if(cone!=null&&da>cone)continue;const sc=da*600+d;if(sc<bs&&this.los(o.x,o.y,s.x,s.y)){bs=sc;best=s;}}
    return best;}
  drawAim(o,ang,len,tgt){const g=this.aimG;g.clear();if(!o)return;g.lineStyle(3,0xff8a2a,.55);
    for(let d=34;d<len;d+=26)g.lineBetween(o.x+Math.cos(ang)*d,o.y+Math.sin(ang)*d,o.x+Math.cos(ang)*Math.min(len,d+14),o.y+Math.sin(ang)*Math.min(len,d+14));
    if(tgt){g.lineStyle(3,0xff5a3a,.9);g.strokeCircle(tgt.x,tgt.y,22);g.lineBetween(tgt.x-30,tgt.y,tgt.x-16,tgt.y);g.lineBetween(tgt.x+16,tgt.y,tgt.x+30,tgt.y);g.lineBetween(tgt.x,tgt.y-30,tgt.x,tgt.y-16);g.lineBetween(tgt.x,tgt.y+16,tgt.x,tgt.y+30);}}
  playerInput(dt,time){
    const P=this.player,k=this.keys,JD=Phaser.Input.Keyboard.JustDown,TC=touch.active;this.aimG.clear();if(!P.alive||this.over&&this.mission){touch.taps.clear();if(P.alive&&P.state==='ground'&&!P.vehicle)P.sprite.body.setVelocity(0,0);return;}
    const tap=a=>touch.taps.delete(a);
    let mx=(k.D.isDown||k.RIGHT.isDown)-(k.A.isDown||k.LEFT.isDown),my=(k.S.isDown||k.DOWN.isDown)-(k.W.isDown||k.UP.isDown);const l=Math.hypot(mx,my)||1;mx/=l;my/=l;
    const tl=Math.hypot(touch.move.x,touch.move.y);if(TC&&tl>.15){mx=touch.move.x;my=touch.move.y;}   // joystick: viteză analogică
    if(P.state==='heli'){if(JD(k.SPACE)||tap('use'))this.playerJump();touch.taps.clear();return;}
    if(P.state==='air'){P.vx=mx*170;P.vy=my*170;touch.taps.clear();return;}
    if(P.state!=='ground')return;
    const p=this.input.activePointer;p.updateWorldPoint(this.cam);
    // telefon: joystick-ul drept țintește (tragi când e împins peste 35%); atingere scurtă pe el = foc automat ~0,7 s
    if(tap('auto'))P.autoUntil=time+900;
    const A=touch.aim,aimOn=TC&&A.len>.2,autoOn=TC&&!aimOn&&time<(P.autoUntil||0);
    const mouseFire=!TC&&p.isDown&&p.leftButtonDown();let fire=mouseFire||(TC&&A.len>.35);
    const rawA=Math.atan2(A.y,A.x);
    // punct țintă pentru grenade și sprijin aerian
    const aimPt=o=>{if(!TC)return{x:p.worldX,y:p.worldY};const e=aimOn?this.assist(o,rawA,420,.4):this.assist(o,0,420,null);if(e)return{x:e.x,y:e.y};const a=aimOn?rawA:o.a,d=aimOn?120+A.len*280:250;return{x:o.x+Math.cos(a)*d,y:o.y+Math.sin(a)*d};};
    if(P.vehicle){const T=P.vehicle,V=T.V;let sp=0;
      if(TC&&tl>.15){const want=Math.atan2(my,mx),diff=Phaser.Math.Angle.Wrap(want-T.ang);T.ang=Phaser.Math.Angle.RotateTo(T.ang,want,V.turn*dt);sp=Math.abs(diff)<1.2?V.fw*Math.min(1,tl):40;}
      else{const fw=(k.W.isDown||k.UP.isDown)-(k.S.isDown||k.DOWN.isDown),tr=(k.D.isDown||k.RIGHT.isDown)-(k.A.isDown||k.LEFT.isDown);T.ang+=tr*V.turn*dt*(fw<0?-1:1);sp=fw>0?V.fw:fw<0?V.bw:0;}
      const tt=this.terrain(T.x,T.y),tw=this.mul(tt,true);T.spr.body.setVelocity(Math.cos(T.ang)*sp*tw,Math.sin(T.ang)*sp*tw);P.wet=tt==='water';P.rough=tt==='rough';T.spr.setRotation(T.ang);
      if(T.tur){let pt,ta;
        if(!TC){pt={x:p.worldX,y:p.worldY};ta=Math.atan2(pt.y-T.y,pt.x-T.x);}
        else{const e=aimOn?this.assist(T,rawA,700,.35):autoOn?this.assist(T,0,700,null):null;if(autoOn&&e)fire=true;ta=e?Math.atan2(e.y-T.y,e.x-T.x):aimOn?rawA:T.tang;pt=e?{x:e.x,y:e.y}:{x:T.x+Math.cos(ta)*(250+A.len*400),y:T.y+Math.sin(ta)*(250+A.len*400)};}
        T.tang=Phaser.Math.Angle.RotateTo(T.tang,ta,(T.kind==='jeep'?6:3)*dt);
        if(fire&&T.kind==='tank'&&time-T.last>1500){T.last=time;this.fireRocket(P,T.tang,BOOM.shell,pt.x,pt.y,T);
          const f=this.add.image(T.x+Math.cos(T.tang)*50,T.y+Math.sin(T.tang)*50,'flash').setRotation(T.tang).setScale(2*K).setDepth(16);this.time.delayedCall(70,()=>f.destroy());bang(1.2,500,.45);this.cam.shake(120,.004);}
        if(fire&&T.kind==='jeep'&&time-T.last>JEEP_MG.rate){T.last=time;const a=T.tang+(Math.random()-.5)*2*JEEP_MG.spread,o={x:T.x+Math.cos(T.tang)*10,y:T.y+Math.sin(T.tang)*10,dmgMul:P.dmgMul,team:P.team};
          const bu=this.bullets.create(o.x+Math.cos(a)*24,o.y+Math.sin(a)*24,'bullet');Object.assign(bu,{isBullet:true,owner:P,dmg:JEEP_MG.dmg*(P.dmgMul||1),range:JEEP_MG.range,sx:bu.x,sy:bu.y});bu.setScale(K).setRotation(a).setDepth(9);this.physics.velocityFromRotation(a,JEEP_MG.speed,bu.body.velocity);
          this.muzzle({x:T.x+Math.cos(T.tang)*12,y:T.y+Math.sin(T.tang)*12},T.tang,JEEP_MG);if(this.mission)this.noise(T.x,T.y,560);}}
      if(JD(k.E)||tap('use'))this.exitTank(P);else P.sprite.setPosition(T.x,T.y);
      if((JD(k.B)||tap('air'))&&P.strikes>0){const pt=aimPt({x:T.x,y:T.y,a:T.tang});this.callStrike(pt.x,pt.y);}
      this.drawAim(null);touch.taps.clear();this.nearBag=null;this.nearVeh=null;this.plantT=null;return;}
    const onHole=this.holes.some(h=>Math.hypot(h.x-P.x,h.y-P.y)<18),moving=mx!==0||my!==0;
    // pe telefon fără joystick drept soldatul privește în direcția în care merge
    let ang=P.sprite.rotation,tgt=null;const rng=P.w?Math.min(P.w.range*.95,700):500;
    if(!TC)ang=Math.atan2(p.worldY-P.y,p.worldX-P.x);
    else if(aimOn){tgt=this.assist(P,rawA,rng,.32);ang=tgt?Math.atan2(tgt.y-P.y,tgt.x-P.x):rawA;}
    else if(autoOn){tgt=this.assist(P,0,rng,null);if(tgt){ang=Math.atan2(tgt.y-P.y,tgt.x-P.x);fire=true;}}
    else if(moving)ang=Math.atan2(my,mx);
    P.sprite.setRotation(ang);
    this.drawAim(TC&&(aimOn||autoOn&&tgt)?P:null,ang,tgt?Math.hypot(tgt.x-P.x,tgt.y-P.y)-24:Math.min(rng,460),tgt);
    let tx,ty;if(!TC){tx=p.worldX;ty=p.worldY;}else if(tgt){tx=tgt.x;ty=tgt.y;}else{tx=P.x+Math.cos(ang)*(200+A.len*350);ty=P.y+Math.sin(ang)*(200+A.len*350);}
    const gp=aimPt({x:P.x,y:P.y,a:ang});
    if(P.dig){if(moving||fire){P.dig=null;}else{P.sprite.body.setVelocity(0,0);P.dig.t+=dt;
        if(P.dig.t>=DIG){this.holes.push({x:P.dig.x,y:P.dig.y});this.add.image(P.dig.x,P.dig.y,'hole').setScale(K).setDepth(2);P.sprite.setPosition(P.dig.x,P.dig.y);P.dig=null;P.still=0;const S=this.secret;
          if(S&&!S.found&&Math.hypot(P.x-S.x,P.y-S.y)<50&&(S.bomb||P.hasMap)){S.found=true;if(S.bomb){if(this.xmark){this.xmark.destroy();this.xmark=null;}this.cam.flash(250,255,220,130);this.onPickup('bomb');}else this.revealCache();}
          else this.float(P.x,P.y-30,t('float.holeDone'),'#ffe08a');}
        touch.taps.clear();return;}}
    if(P.plant){const tg=P.plant.target;if(moving||fire||!tg.alive){P.plant=null;}else{P.sprite.body.setVelocity(0,0);P.plant.t+=dt;
        if(P.plant.t>=PLANT){P.plant=null;this.armCharge(tg);}touch.taps.clear();return;}}
    const tr=this.terrain(P.x,P.y),wm=this.mul(tr,false);P.wet=tr==='water';P.rough=tr==='rough';P.sprite.body.setVelocity(mx*210*wm,my*210*wm);
    P.still=moving?0:P.still+dt;P.hidden=onHole&&P.still>.3;P.sprite.setAlpha(P.hidden?.5:1);
    if(fire)P.tryShoot(time,ang,tx,ty);
    if(JD(k.R)||tap('reload'))P.reload(time);if(JD(k.ONE))P.switchTo(0);if(JD(k.TWO))P.switchTo(1);if(JD(k.THREE))P.switchTo(2);if(JD(k.Q)||tap('swap'))P.cycle();
    if((JD(k.H)||tap('heal'))&&P.medkits>0&&P.hp<P.maxHp){P.medkits--;P.hp=Math.min(P.maxHp,P.hp+50);this.float(P.x,P.y-26,t('float.heal'),'#8dff8a');}
    if(JD(k.G)||tap('nade')){if(P.grenades>0){P.grenades--;this.throwGrenade(P,gp.x,gp.y);}else this.float(P.x,P.y-26,t('float.noGrenades'),'#ddd');}
    if((JD(k.B)||tap('air'))&&P.strikes>0)this.callStrike(gp.x,gp.y);
    if(JD(k.F)||tap('dig')){if(onHole)this.float(P.x,P.y-26,t('float.inHole'),'#ddd');else if(P.wet)this.float(P.x,P.y-26,t('float.noDigWater'),'#ddd');else{P.dig={t:0,x:P.x,y:P.y};P.hidden=false;}}
    let nv=null;for(const V of this.vehicles){if(!V.alive||V.driver||V.enemy)continue;if(Math.hypot(V.x-P.x,V.y-P.y)<V.V.reach){nv=V;break;}}this.nearVeh=nv;
    this.plantT=this.mission?this.plantTarget():null;if(this.plantT===this.enemyTank&&!P.hasBomb)this.plantT=null;
    this.nearBag=nv||this.plantT?null:this.nearestBag(P.x,P.y,46);
    this.tankLocked=!this.mission&&this.turrets.some(q=>q.alive);
    if(JD(k.E)||tap('use')){
      if(this.plantT){P.plant={t:0,target:this.plantT};P.hidden=false;}
      else if(nv){if(nv===this.tank&&this.tankLocked)this.float(P.x,P.y-26,t('float.tankLocked'),'#ff9b6b');else this.enterTank(P,nv);}
      else if(this.nearBag)this.openBag(P,this.nearBag);}
    touch.taps.clear();
  }
  drawDig(time){const g=this.digG,P=this.player;g.clear();
    if(P.plant&&P.alive){const k=P.plant.t/PLANT;g.lineStyle(5,0x000000,.5);g.strokeCircle(P.x,P.y,34);g.lineStyle(5,0xff5a3a,1);g.beginPath();g.arc(P.x,P.y,34,-Math.PI/2,-Math.PI/2+k*6.283,false);g.strokePath();this.shovel.setVisible(false);return;}
    if(P.dig&&P.alive){const k=P.dig.t/DIG;g.lineStyle(5,0x000000,.5);g.strokeCircle(P.x,P.y,34);g.lineStyle(5,0xffe08a,1);g.beginPath();g.arc(P.x,P.y,34,-Math.PI/2,-Math.PI/2+k*6.283,false);g.strokePath();
      const a=P.sprite.rotation;this.shovel.setVisible(true).setPosition(P.x+Math.cos(a)*24,P.y+Math.sin(a)*24).setRotation(a+Math.sin(time/90)*.7);
      if(Math.random()<.3){const c=this.add.circle(P.x+Math.cos(a)*30,P.y+Math.sin(a)*30,3,0x6b5232).setDepth(12);this.tweens.add({targets:c,x:c.x+(Math.random()-.5)*50,y:c.y+(Math.random()-.5)*50,alpha:0,duration:500,onComplete:()=>c.destroy()});}}
    else this.shovel.setVisible(false);}
  updateZone(dt){
    const z=this.zone,W=this.W;if(z.state==='idle')return;z.t-=dt;
    if(z.state==='wait'){
      if(!z.next){const nr=ZF[z.phase+1]*W,a=Math.random()*6.283,d=Math.random()*(z.r-nr)*.7;
        z.next={x:clamp(z.cx+Math.cos(a)*d,nr*.5+80,W-nr*.5-80),y:clamp(z.cy+Math.sin(a)*d,nr*.5+80,W-nr*.5-80),r:nr};z.from={x:z.cx,y:z.cy,r:z.r};
        if(z.phase===0&&this.secret){const b=Math.random()*6.283,e=Math.random()*nr*.5;z.next.x=clamp(this.secret.x+Math.cos(b)*e,nr*.5+80,W-nr*.5-80);z.next.y=clamp(this.secret.y+Math.sin(b)*e,nr*.5+80,W-nr*.5-80);}}
      if(z.t<=0){z.state='shrink';z.t=z.dur=z.phase===0?40:30;}}
    else if(z.state==='shrink'){const k=1-Math.max(0,z.t)/z.dur,L=Phaser.Math.Linear;z.cx=L(z.from.x,z.next.x,k);z.cy=L(z.from.y,z.next.y,k);z.r=L(z.from.r,z.next.r,k);
      if(z.t<=0){z.phase++;z.next=null;if(z.phase>=ZF.length-1)z.state='final';else{z.state='wait';z.t=Math.max(30,70-z.phase*10);}}}
    const dps=DPS[Math.min(DPS.length-1,z.phase)];
    for(const s of this.soldiers)if(s.alive&&s.state==='ground'&&Math.hypot(s.x-z.cx,s.y-z.cy)>z.r)s.damage(dps*dt,null,true);
  }
  drawZone(){if(this.mission){this.zoneG.clear();return;}
    const g=this.zoneG,z=this.zone,R=this.W*2,N=96;g.clear();g.fillStyle(0x2f5fe0,.22);
    for(let i=0;i<N;i++){const a0=i/N*6.2832,a1=(i+1)/N*6.2832,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1),r=Math.max(0,z.r);
      g.fillTriangle(z.cx+c0*r,z.cy+s0*r,z.cx+c0*R,z.cy+s0*R,z.cx+c1*R,z.cy+s1*R);g.fillTriangle(z.cx+c0*r,z.cy+s0*r,z.cx+c1*R,z.cy+s1*R,z.cx+c1*r,z.cy+s1*r);}
    if(z.r>0){g.lineStyle(5,0x7fb0ff,.95);g.strokeCircle(z.cx,z.cy,z.r);}
    if(z.next&&z.next.r>0){g.lineStyle(3,0xffffff,.85);g.strokeCircle(z.next.x,z.next.y,z.next.r);}
  }
}

Object.assign(Play.prototype,MissionMixin,FxMixin,LightMixin);
