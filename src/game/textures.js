/* toate texturile sunt desenate din cod: nu există imagini externe, deci nicio problemă de licență */
/* texturile se desenează la rezoluție dublă (TS) și se afișează la jumătate (K): pe ecranele fine rămân clare */
export const TS=2,K=1/TS;
function T(sc,key,w,h,fn){const g=sc.make.graphics({x:0,y:0,add:false});g.scaleCanvas(TS,TS);fn(g);g.generateTexture(key,w*TS,h*TS);g.destroy();}
export function makeTextures(sc){
  if(sc.textures.exists('player'))return;
  const O=0x14160f;
  // soldat văzut de sus, privește spre dreapta: rucsac, umeri, brațe care țin arma, cască
  const man=(body,dark,helm,band,skin)=>g=>{
    const lt=c=>{const r=Math.min(255,((c>>16)&255)+34),gg=Math.min(255,((c>>8)&255)+30),bb=Math.min(255,(c&255)+22);return(r<<16)|(gg<<8)|bb;};
    // umbră moale
    g.fillStyle(0x000000,.16);g.fillEllipse(23,25,38,33);g.fillStyle(0x000000,.18);g.fillEllipse(22,24,32,28);
    // rucsac cu buzunare și curele
    g.fillStyle(O);g.fillRoundedRect(3.5,10.5,14,21,4);g.fillStyle(dark);g.fillRoundedRect(4.5,11.5,12,19,3);
    g.fillStyle(lt(dark),.55);g.fillRoundedRect(5.5,12.5,5,17,2);g.fillStyle(0x000000,.28);g.fillRect(4.5,19.5,12,1.6);g.fillRect(4.5,24,12,1);
    g.fillStyle(O);g.fillRoundedRect(6,7.5,7,4,1.5);g.fillRoundedRect(6,28.5,7,4,1.5);
    // brațe
    g.lineStyle(8.5,O);g.lineBetween(19,9,31,17);g.lineBetween(19,31,32,23);
    g.lineStyle(6,body);g.lineBetween(19,9,31,17);g.lineBetween(19,31,32,23);
    g.lineStyle(2,lt(body),.6);g.lineBetween(20,8,30,15);g.lineBetween(20,29.5,30,22.5);
    // trunchi cu vestă tactică
    g.fillStyle(O);g.fillEllipse(19,20,21,33);g.fillStyle(body);g.fillEllipse(19,20,18,30);
    g.fillStyle(lt(body),.45);g.fillEllipse(17,16,10,16);
    g.fillStyle(dark);g.fillRect(15.5,6.5,3.5,27);g.fillStyle(0x000000,.25);g.fillRect(18.5,6.5,1,27);
    g.fillStyle(dark);g.fillRoundedRect(21,10,4,5,1);g.fillRoundedRect(21,25,4,5,1);
    if(band){g.fillStyle(O);g.fillRect(15.5,5.5,8,6);g.fillRect(15.5,28.5,8,6);g.fillStyle(band);g.fillRect(16,6,7,5);g.fillRect(16,29,7,5);g.fillStyle(0xffffff,.25);g.fillRect(16,6,7,1.5);g.fillRect(16,29,7,1.5);}
    // pușcă: țeavă, corp, încărcător, cătare
    g.fillStyle(O);g.fillRect(24.5,17.5,16,6);g.fillStyle(0x34372f);g.fillRect(25.5,18.5,14,4);
    g.fillStyle(0x50544a);g.fillRect(27,18.5,6,1.4);g.fillStyle(O);g.fillRect(38.5,19,2,3);g.fillRect(29,22.5,3,3.2);g.fillStyle(0x2a2c26);g.fillRect(29.5,22.5,2,2.6);
    // mâini (mănuși)
    g.fillStyle(O);g.fillCircle(31,17,3.8);g.fillCircle(33,23,3.8);g.fillStyle(skin);g.fillCircle(31,17,2.8);g.fillCircle(33,23,2.8);g.fillStyle(0xffffff,.25);g.fillCircle(30.4,16.2,1.1);g.fillCircle(32.4,22.2,1.1);
    // cască cu bor, plasă și reflex
    g.fillStyle(O);g.fillCircle(20,20,9);g.fillStyle(helm);g.fillCircle(20,20,7.8);
    g.lineStyle(1.2,0x000000,.22);g.strokeCircle(20,20,5.6);g.lineBetween(14.5,20,25.5,20);g.lineBetween(20,14.5,20,25.5);
    g.fillStyle(lt(helm),.7);g.fillCircle(18,17.5,3.6);g.fillStyle(0xffffff,.28);g.fillCircle(17.3,16.6,1.6);g.fillStyle(0x000000,.2);g.fillCircle(22.5,23,3.2);};
  // picioare (sub corp): 4 cadre de mers + poziția de repaus; privesc spre dreapta, ca soldatul
  const legs=(lx,rx)=>g=>{for(const [fx,y] of [[lx,14],[rx,26]]){g.lineStyle(6,O);g.lineBetween(20,y,fx,y);g.lineStyle(4,0x3d4630);g.lineBetween(20,y,fx,y);
      g.fillStyle(O);g.fillEllipse(fx,y,11,7);g.fillStyle(0x2b2419);g.fillEllipse(fx,y,9,5);}};
  [[30,10],[22,18],[10,30],[18,22]].forEach(([a,b],i)=>T(sc,'legs'+i,40,40,legs(a,b)));
  T(sc,'legsIdle',40,40,legs(21,21));
  T(sc,'player',40,40,man(0x6f9a3c,0x4a6a26,0x55782c,0xff7a1a,0xe0b48a));
  T(sc,'bot',40,40,man(0x9a7d52,0x6a5536,0x6e5a3a,0xc23b2e,0xd9a77c));
  T(sc,'dead',40,40,g=>{g.fillStyle(0x5a1e14,.5);g.fillEllipse(20,22,36,24);g.fillStyle(O);g.fillEllipse(19,20,27,18);g.fillStyle(0x5d5f56);g.fillEllipse(19,20,24,15);g.fillStyle(0x3a3c35);g.fillCircle(31,20,6);g.fillStyle(0x2a2c26);g.fillRect(6,30,16,4);});
  // copaci: foios rotund, brad și copac cu coroană rară — umbră, volum, lumină din stânga-sus
  const leafy=(dark,mid,light)=>g=>{g.fillStyle(0x000000,.24);g.fillCircle(46,46,32);
    g.fillStyle(0x4a3420);g.fillCircle(40,40,6);
    const ring=(r,n,sz,c,ox,oy)=>{g.fillStyle(c);for(let i=0;i<n;i++){const a=i/n*6.283+(r%7);g.fillCircle(40+ox+Math.cos(a)*r,40+oy+Math.sin(a)*r,sz);}};
    ring(24,11,11,dark,2,2);g.fillStyle(dark);g.fillCircle(42,42,24);
    ring(18,9,10,mid,0,0);g.fillStyle(mid);g.fillCircle(39,39,17);
    ring(10,6,7,light,-5,-5);g.fillStyle(light);g.fillCircle(34,34,7);
    g.fillStyle(0xffffff,.1);g.fillCircle(31,30,5);
    g.fillStyle(0x000000,.12);for(let i=0;i<14;i++){const a=Math.random()*6.283,r=6+Math.random()*20;g.fillCircle(40+Math.cos(a)*r,40+Math.sin(a)*r,2+Math.random()*2);}};
  T(sc,'tree',80,80,leafy(0x2b451b,0x3d6326,0x5a8a36));
  T(sc,'tree3',80,80,leafy(0x34481c,0x52702a,0x7a9a3a));
  T(sc,'tree2',80,80,g=>{g.fillStyle(0x000000,.24);g.fillCircle(45,45,30);
    const star=(r,c,rot)=>{const pts=[];for(let i=0;i<20;i++){const rr=i%2?r*.68:r,a=i/20*6.283+rot;pts.push({x:40+Math.cos(a)*rr,y:40+Math.sin(a)*rr});}g.fillStyle(c);g.fillPoints(pts,true);};
    star(32,0x1c3a24,0);star(25,0x24492c,.16);star(18,0x2e5a35,.05);star(11,0x3a6d40,.2);g.fillStyle(0x4f8452);g.fillCircle(40,40,4);g.fillStyle(0xffffff,.1);g.fillCircle(35,35,6);});
  T(sc,'bush',40,40,g=>{g.fillStyle(0x000000,.18);g.fillCircle(22,22,16);[[18,20,12,0x46682c],[26,18,10,0x527a34],[22,26,10,0x4a6e2f],[20,16,6,0x618c3e]].forEach(([x,y,r,c])=>{g.fillStyle(c);g.fillCircle(x,y,r);});});
  T(sc,'rock',40,32,g=>{g.fillStyle(0x000000,.25);g.fillEllipse(22,19,36,24);g.fillStyle(0x7d7c74);g.fillEllipse(20,16,34,26);g.fillStyle(0x9c9b92);g.fillEllipse(15,12,16,10);});
  const bag=(c1,c2,tag,open)=>g=>{g.fillStyle(0x000000,.3);g.fillRoundedRect(3,5,23,15,4);g.fillStyle(c1);g.fillRoundedRect(1,3,23,15,4);
    if(open){g.fillStyle(0x1e140a);g.fillRoundedRect(4,6,17,9,3);}else{g.fillStyle(c2);g.fillRect(1,8,23,3);g.fillStyle(tag);g.fillRect(10,7,5,5);}};
  T(sc,'bag',26,20,bag(0x6b4a26,0x4a321a,0xd8c38f));
  T(sc,'dropBag',26,20,bag(0x4b5a2a,0x343f1c,0xff7a1a));
  T(sc,'bagOpen',26,20,bag(0x6b4a26,0,0,true));
  T(sc,'bagEmpty',26,20,bag(0x55524a,0,0,true));
  T(sc,'bullet',16,6,g=>{g.fillStyle(0xffb03a,.18);g.fillRoundedRect(0,0,16,6,3);g.fillStyle(0xffd060,.45);g.fillRoundedRect(2,1.5,14,3,1.5);g.fillStyle(0xfff6d0);g.fillRoundedRect(7,2.2,9,1.6,.8);});
  T(sc,'flash',24,16,g=>{g.fillStyle(0xff8a24,.35);g.fillEllipse(12,8,24,16);g.fillStyle(0xffc23d,.9);g.fillTriangle(2,8,24,2,24,14);g.fillEllipse(9,8,16,10);g.fillStyle(0xfff3c4);g.fillEllipse(8,8,8,5);});
  T(sc,'grenade',12,12,g=>{g.fillStyle(O);g.fillCircle(6,7,5.5);g.fillStyle(0x4b5a2a);g.fillCircle(6,7,4.5);g.fillStyle(0x9a9a92);g.fillRect(5,0,3,4);g.fillStyle(0xffffff,.25);g.fillCircle(5,6,1.5);});
  T(sc,'missile',24,8,g=>{g.fillStyle(0x555a4a);g.fillTriangle(0,0,7,4,0,8);g.fillStyle(0xd8d8cc);g.fillRect(4,2,15,4);g.fillStyle(0xc23b2e);g.fillTriangle(19,1,24,4,19,7);});
  T(sc,'shell',12,5,g=>{g.fillStyle(0xc9a640);g.fillRect(0,0,9,5);g.fillStyle(0x8a6a20);g.fillTriangle(9,0,12,2.5,9,5);});
  T(sc,'shovel',28,10,g=>{g.fillStyle(0x8a5a2b);g.fillRect(0,4,18,3);g.fillStyle(0x5c3b1a);g.fillRect(0,3,4,5);g.fillStyle(O);g.fillRoundedRect(16,0,12,10,3);g.fillStyle(0xa6acab);g.fillRoundedRect(17,1,10,8,3);});
  T(sc,'hole',48,48,g=>{g.fillStyle(0x6b5232);g.fillEllipse(24,24,46,42);[[6,14],[40,12],[44,32],[8,36],[24,4],[26,45]].forEach(([x,y])=>g.fillCircle(x,y,4));g.fillStyle(0x4a3820);g.fillEllipse(24,24,34,30);g.fillStyle(0x1e160c);g.fillEllipse(24,25,26,22);});
  T(sc,'scorch',80,80,g=>{for(let i=0;i<9;i++){g.fillStyle(0x16120c,.18);g.fillCircle(40+(Math.random()-.5)*22,40+(Math.random()-.5)*22,16+Math.random()*16);}});
  T(sc,'chuteBot',64,64,g=>{for(let i=0;i<8;i++){g.fillStyle(i%2?0x8a7f5a:0x5a6a3a);g.slice(32,32,30,i*Math.PI/4,(i+1)*Math.PI/4,false);g.fillPath();}
    g.lineStyle(2,0x2a2f1c,.6);g.strokeCircle(32,32,30);g.fillStyle(0x2a2f1c,.5);g.fillCircle(32,32,4);});
  // ladă militară (lansator de rachete): închisă / deschisă
  const crate=open=>g=>{g.fillStyle(0x000000,.3);g.fillRect(4,5,34,26);g.fillStyle(O);g.fillRect(1,2,34,26);g.fillStyle(0x4f5a2e);g.fillRect(2,3,32,24);
    g.fillStyle(0x3d4724);g.fillRect(2,3,32,3);g.fillRect(2,24,32,3);g.fillRect(9,3,3,24);g.fillRect(24,3,3,24);
    if(open){g.fillStyle(0x1a1d12);g.fillRect(5,7,26,16);g.fillStyle(0x6a6d64);g.fillRect(8,13,20,4);}
    else{g.fillStyle(0xe8d27a);g.fillRect(13,11,10,2);g.fillRect(13,15,10,2);g.fillTriangle(23,10,27,14,23,18);}};
  T(sc,'crate',38,32,crate(false));T(sc,'crateOpen',38,32,crate(true));
  T(sc,'heli',120,60,g=>{g.fillStyle(0x3a4426);g.fillRect(4,27,46,6);g.fillRect(2,19,7,22);g.fillStyle(0x2c331d);g.fillRect(44,9,44,3);g.fillRect(44,48,44,3);
    g.fillStyle(0x4a5730);g.fillEllipse(70,30,64,32);g.fillStyle(0x5d6b3c);g.fillEllipse(62,25,32,10);g.fillStyle(0x9fd0e6);g.fillEllipse(93,30,22,20);g.fillStyle(0xffffff,.35);g.fillEllipse(96,26,8,6);});
  T(sc,'rotor',140,140,g=>{g.fillStyle(0x111111,.5);g.fillRect(0,67,140,6);g.fillRect(67,0,6,140);g.fillStyle(0x1d1d1d);g.fillCircle(70,70,6);});
  T(sc,'chute',64,64,g=>{for(let i=0;i<8;i++){g.fillStyle(i%2?0xf2efe6:0xff7a1a);g.slice(32,32,30,i*Math.PI/4,(i+1)*Math.PI/4,false);g.fillPath();}
    g.lineStyle(2,0x7a3a0c,.6);g.strokeCircle(32,32,30);g.fillStyle(0x7a3a0c,.5);g.fillCircle(32,32,4);});
  // tanc: șenile, carcasă, turelă separată care se rotește spre cursor
  const hull=(trk,tread,hullO,hullC,front,deck)=>g=>{g.fillStyle(0x000000,.3);g.fillRoundedRect(5,5,60,40,6);
    g.fillStyle(trk);g.fillRect(2,0,60,11);g.fillRect(2,33,60,11);g.fillStyle(tread);for(let x=4;x<62;x+=6){g.fillRect(x,1,3,9);g.fillRect(x,34,3,9);}
    g.fillStyle(hullO);g.fillRoundedRect(6,8,52,28,4);g.fillStyle(hullC);g.fillRoundedRect(7,9,50,26,4);g.fillStyle(front);g.fillRect(46,11,9,22);g.fillStyle(deck);g.fillRect(10,14,8,16);};
  T(sc,'tankBody',66,46,hull(0x1d1f19,0x3a3d33,O,0x56692f,0x6b8139,0x3f4d22));
  T(sc,'tankWreck',66,46,hull(0x161614,0x262622,0x0c0c0a,0x2f302b,0x3a3b35,0x1f201c));
  T(sc,'tankTurret',64,24,g=>{g.fillStyle(O);g.fillRect(22,9,42,6);g.fillStyle(0x4a5a28);g.fillRect(23,10,40,4);g.fillStyle(O);g.fillCircle(22,12,12);g.fillStyle(0x617636);g.fillCircle(22,12,10.5);
    g.fillStyle(0x7d9445);g.fillCircle(19,9,4);g.fillStyle(0x2a2f1c);g.fillRect(13,8,5,8);});
  const oct=(g,r,c)=>{const p=[];for(let i=0;i<8;i++){const a=i/8*6.283+Math.PI/8;p.push({x:22+Math.cos(a)*r,y:22+Math.sin(a)*r});}g.fillStyle(c);g.fillPoints(p,true);};
  T(sc,'turretBase',44,44,g=>{g.fillStyle(0x000000,.3);g.fillCircle(25,25,20);oct(g,21,O);oct(g,19,0x7a7970);oct(g,14,0x5f5e57);g.fillStyle(0xd8b03a);g.fillRect(20,2,4,4);g.fillRect(20,38,4,4);});
  T(sc,'turretWreck',44,44,g=>{g.fillStyle(0x16120c,.4);g.fillCircle(22,22,22);oct(g,21,O);oct(g,19,0x34342f);oct(g,14,0x24241f);});
  T(sc,'turretGun',48,20,g=>{g.fillStyle(O);g.fillRect(22,3,26,6);g.fillRect(22,11,26,6);g.fillStyle(0x3a3d36);g.fillRect(23,4,24,4);g.fillRect(23,12,24,4);g.fillStyle(O);g.fillCircle(16,10,10);g.fillStyle(0x56594f);g.fillCircle(16,10,8.5);g.fillStyle(0xd23a2a);g.fillCircle(13,10,2.6);});
  // campanie: comandant inamic, jeep, antenă radio, încărcătură explozivă, documente, steag
  T(sc,'officer',40,40,man(0x3a3f45,0x24282c,0x7a1c1c,0xd8b03a,0xd9a77c));
  const jeep=(body,dark,glass,wreck)=>g=>{g.fillStyle(0x000000,.3);g.fillRoundedRect(4,5,50,30,6);
    g.fillStyle(0x161712);for(const [x,y] of [[8,0],[38,0],[8,28],[38,28]])g.fillRoundedRect(x,y,11,6,2);
    g.fillStyle(O);g.fillRoundedRect(1,3,52,28,6);g.fillStyle(body);g.fillRoundedRect(2,4,50,26,5);
    g.fillStyle(dark);g.fillRect(40,6,10,22);g.fillStyle(glass);g.fillRect(31,7,5,20);g.fillStyle(dark);g.fillRect(6,8,20,18);
    if(!wreck){g.fillStyle(0xfff2b0);g.fillRect(49,7,3,4);g.fillRect(49,23,3,4);g.fillStyle(0xffffff,.18);g.fillRect(8,9,16,4);}};
  T(sc,'jeep',54,34,jeep(0x6b7a3a,0x4d5a26,0x9fd0e6));T(sc,'jeepWreck',54,34,jeep(0x2f302b,0x1f201c,0x3a3b35,true));
  T(sc,'jeepGun',40,14,g=>{g.fillStyle(O);g.fillRect(12,5,28,4);g.fillStyle(0x3a3d36);g.fillRect(13,6,26,2);g.fillStyle(O);g.fillCircle(10,7,7);g.fillStyle(0x4d5a26);g.fillCircle(10,7,5.5);});
  T(sc,'antenna',48,48,g=>{g.fillStyle(0x000000,.3);g.fillCircle(26,26,20);g.lineStyle(3,O);g.strokeCircle(24,24,19);g.lineStyle(2,0x8a8d84);g.strokeCircle(24,24,19);
    g.lineStyle(4,O);g.lineBetween(6,24,42,24);g.lineBetween(24,6,24,42);g.lineStyle(2,0xb5b8ae);g.lineBetween(6,24,42,24);g.lineBetween(24,6,24,42);
    g.fillStyle(O);g.fillCircle(24,24,8);g.fillStyle(0x5f6258);g.fillCircle(24,24,6.5);g.fillStyle(0xe0412f);g.fillCircle(24,24,3);});
  T(sc,'antennaWreck',48,48,g=>{g.fillStyle(0x16120c,.45);g.fillCircle(24,24,22);g.lineStyle(3,0x2a2a26);g.lineBetween(8,30,38,18);g.lineBetween(20,8,28,40);g.fillStyle(0x1e1e1a);g.fillCircle(24,24,7);});
  T(sc,'charge',20,16,g=>{g.fillStyle(O);g.fillRoundedRect(0,0,20,16,3);g.fillStyle(0x8a6a2a);g.fillRoundedRect(1,1,18,14,3);g.fillStyle(0x6a4a1a);g.fillRect(6,1,3,14);g.fillRect(12,1,3,14);g.fillStyle(0xff3b2a);g.fillCircle(16,4,2.2);});
  T(sc,'intel',30,24,g=>{g.fillStyle(0x000000,.3);g.fillRect(4,5,26,19);g.fillStyle(O);g.fillRect(1,2,26,19);g.fillStyle(0xc9a640);g.fillRect(2,3,24,17);g.fillStyle(0xe8d9a0);g.fillRect(5,1,18,4);g.fillStyle(0xc23b2e);g.fillRect(8,9,12,5);});
  T(sc,'flag',40,40,g=>{g.fillStyle(0x000000,.3);g.fillCircle(14,30,7);g.fillStyle(O);g.fillRect(10,4,4,30);g.fillStyle(0xff7a1a);g.fillTriangle(14,5,36,12,14,20);g.fillStyle(0xffffff,.25);g.fillTriangle(14,5,26,9,14,12);});
  // nor (umbra lui pe hartă) și strălucire pentru lumini
  T(sc,'cloud',128,128,g=>{for(const [x,y,r] of [[64,64,40],[40,58,28],[88,60,30],[60,40,26],[70,86,26]])for(let k=0;k<6;k++){g.fillStyle(0x0a1408,.07);g.fillCircle(x,y,r*(1-k*.12));}});
  T(sc,'glow',64,64,g=>{for(let k=0;k<10;k++){g.fillStyle(0xffffff,.1);g.fillCircle(32,32,32*(1-k*.09));}});
  T(sc,'xmark',48,48,g=>{g.lineStyle(10,O,.55);g.lineBetween(8,8,40,40);g.lineBetween(40,8,8,40);g.lineStyle(6,0xd23a2a);g.lineBetween(8,8,40,40);g.lineBetween(40,8,8,40);});
  T(sc,'grass',256,256,g=>{g.fillStyle(0x56763a);g.fillRect(0,0,256,256);const cs=[0x4d6c33,0x5f8141,0x648a45,0x4a6630];
    for(let i=0;i<300;i++){g.fillStyle(cs[i%4],.65);const s=2+Math.random()*5;g.fillRect(Math.random()*250,Math.random()*250,s,s*.6);}});
}

/* ---------- biomuri: culori și texturi proprii pentru vară, toamnă, iarnă și deșert ---------- */
export const BIOMES={
  summer:{ground:0x56763a,speck:[0x4d6c33,0x5f8141,0x648a45,0x4a6630],bush:[0x46682c,0x527a34,0x4a6e2f,0x618c3e],rock:[0x7d7c74,0x9c9b92],
    water:[0x2b6580,0x347ea0],bank:[0xb5a274,0x8f8158],rough:{edge:0xb59d66,fill:0xcdb57c,line:0xe6d3a0},road:[0x6e5a3c,0x8f7650],
    mini:'#4d6a31',miniRough:'#c7b07a',miniRoad:'#8a7350',miniWater:'#3a86a8',trees:1,bushes:1},
  autumn:{ground:0x6d6a3a,speck:[0x5f5c30,0x7a7340,0x6e6233,0x857a45],bush:[0x8a4a1c,0xa8622a,0x7a5a24,0xc07a30],rock:[0x7d7a70,0x9a968c],
    water:[0x2d5f72,0x3a7690],bank:[0x9c8a5c,0x7a6a46],rough:{edge:0x3f3020,fill:0x5c4a32,line:0x75603f},road:[0x5a4a30,0x7a6644],
    mini:'#626034',miniRough:'#5c4a32',miniRoad:'#7a6644',miniWater:'#3a7690',trees:1,bushes:1},
  winter:{ground:0xdfe6ea,speck:[0xcfd8de,0xeef3f6,0xc4ced6,0xe6ecf0],bush:[0x9fb3b6,0xc3d2d4,0xb0c2c4,0xe8eef0],rock:[0x8a8f94,0xf2f5f7],
    water:[0x8db7cc,0xb3d3e2],bank:[0xeef3f5,0xc9d5db],rough:{edge:0xc2d0d9,fill:0xf7fafc,line:0xffffff},road:[0xa9a296,0xc4beb2],
    mini:'#d5dde2',miniRough:'#f4f7f9',miniRoad:'#a9a296',miniWater:'#9cc3d6',trees:.9,bushes:.8,ice:true},
  desert:{ground:0xd6b878,speck:[0xc9a965,0xe0c68a,0xbf9d5a,0xe6cf9a],bush:[0x8f8a4a,0xa39c58,0x7d7a40,0xb8ae6a],rock:[0xa8784a,0xc9965f],
    water:[0x2a7d8c,0x37a0ac],bank:[0xc2a96c,0x9e8a56],rough:{edge:0xc9a660,fill:0xeccf8e,line:0xf8e2ae},road:[0x9c7d4e,0xb89764],
    mini:'#cfb172',miniRough:'#ecd08f',miniRoad:'#9c7d4e',miniWater:'#37a0ac',trees:.35,bushes:.6,noRiver:true}
};

export function makeBiomeTextures(sc,b){
  if(sc.textures.exists('ground@'+b))return;
  const B=BIOMES[b],O=0x14160f,TAU=6.283;
  T(sc,'ground@'+b,256,256,g=>{g.fillStyle(B.ground);g.fillRect(0,0,256,256);const R=Math.random;
    // pete mari, moi (se repetă fără margini: fiecare pată se desenează și pe partea opusă)
    const wrap=(x,y,r,fn)=>{for(const dx of [-256,0,256])for(const dy of [-256,0,256])fn(x+dx,y+dy,r);};
    for(let i=0;i<14;i++){const c=B.speck[i%4],x=R()*256,y=R()*256,r=18+R()*30;g.fillStyle(c,.22);wrap(x,y,r,(a,b2,rr)=>g.fillCircle(a,b2,rr));}
    for(let i=0;i<360;i++){g.fillStyle(B.speck[i%4],.6);const s=1.5+R()*4,x=R()*254,y=R()*254;g.fillEllipse(x,y,s,s*.6);}
    // smocuri (iarbă / tufe mici / creste de nisip sau zăpadă)
    for(let i=0;i<70;i++){const x=6+R()*244,y=6+R()*244,c=B.speck[(i+1)%4];g.lineStyle(1.2,c,.85);for(let k=0;k<4;k++){const a=-1.9+k*.45+R()*.2;g.lineBetween(x,y,x+Math.cos(a)*(3+R()*3),y+Math.sin(a)*(3+R()*3));}}
    for(let i=0;i<26;i++){const x=R()*254,y=R()*254;g.fillStyle(0x000000,.12);g.fillCircle(x+.6,y+.6,1.4);g.fillStyle(B.rock[1],.8);g.fillCircle(x,y,1.2);}});
  const leafy=(dark,mid,light,snow,trunk=0x4a3420)=>g=>{g.fillStyle(0x000000,.24);g.fillCircle(46,46,32);g.fillStyle(trunk);g.fillCircle(40,40,6);
    const ring=(r,n,sz,c,ox,oy)=>{g.fillStyle(c);for(let i=0;i<n;i++){const a=i/n*TAU+(r%7);g.fillCircle(40+ox+Math.cos(a)*r,40+oy+Math.sin(a)*r,sz);}};
    ring(24,11,11,dark,2,2);g.fillStyle(dark);g.fillCircle(42,42,24);ring(18,9,10,mid,0,0);g.fillStyle(mid);g.fillCircle(39,39,17);
    ring(10,6,7,light,-5,-5);g.fillStyle(light);g.fillCircle(34,34,7);
    if(snow){g.fillStyle(0xffffff,.92);for(let i=0;i<16;i++){const a=Math.random()*TAU,r=Math.random()*22;g.fillCircle(36+Math.cos(a)*r,36+Math.sin(a)*r,3+Math.random()*4);}}
    else{g.fillStyle(0xffffff,.1);g.fillCircle(31,30,5);}
    g.fillStyle(0x000000,.12);for(let i=0;i<12;i++){const a=Math.random()*TAU,r=6+Math.random()*20;g.fillCircle(40+Math.cos(a)*r,40+Math.sin(a)*r,2+Math.random()*2);}};
  const pine=(cols,snow)=>g=>{g.fillStyle(0x000000,.24);g.fillCircle(45,45,30);
    const star=(r,c,rot)=>{const pts=[];for(let i=0;i<20;i++){const rr=i%2?r*.68:r,a=i/20*TAU+rot;pts.push({x:40+Math.cos(a)*rr,y:40+Math.sin(a)*rr});}g.fillStyle(c);g.fillPoints(pts,true);};
    star(32,cols[0],0);star(25,cols[1],.16);star(18,cols[2],.05);star(11,cols[3],.2);
    if(snow){g.fillStyle(0xffffff,.95);for(let i=0;i<20;i++){const a=i/20*TAU,r=i%2?19:28;g.fillCircle(40+Math.cos(a)*r*.9,40+Math.sin(a)*r*.9,2.6);}g.fillCircle(40,40,6);}
    else{g.fillStyle(cols[4]);g.fillCircle(40,40,4);g.fillStyle(0xffffff,.1);g.fillCircle(35,35,6);}};
  const bare=g=>{g.fillStyle(0x000000,.2);g.fillCircle(44,44,26);g.lineStyle(4,0x4a3a2c);
    for(let i=0;i<7;i++){const a=i/7*TAU+.3,r=20+Math.random()*10;g.lineBetween(40,40,40+Math.cos(a)*r,40+Math.sin(a)*r);g.lineStyle(2,0x5a4836);g.lineBetween(40+Math.cos(a)*r*.6,40+Math.sin(a)*r*.6,40+Math.cos(a+.4)*r*.95,40+Math.sin(a+.4)*r*.95);g.lineStyle(4,0x4a3a2c);}
    g.fillStyle(0x4a3a2c);g.fillCircle(40,40,6);g.fillStyle(0xffffff,.9);for(let i=0;i<10;i++){const a=Math.random()*TAU,r=8+Math.random()*18;g.fillCircle(40+Math.cos(a)*r,40+Math.sin(a)*r,2+Math.random()*2);}};
  const palm=g=>{g.fillStyle(0x000000,.22);g.fillCircle(46,46,30);
    for(let i=0;i<9;i++){const a=i/9*TAU+.2,x=40+Math.cos(a)*30,y=40+Math.sin(a)*30;g.lineStyle(9,0x3d6a24);g.lineBetween(40,40,x,y);g.lineStyle(4,0x6a9a3a);g.lineBetween(40,40,40+Math.cos(a)*26,40+Math.sin(a)*26);}
    g.fillStyle(0x7a5a30);g.fillCircle(40,40,6);g.fillStyle(0x5a3c1c);g.fillCircle(38,42,2.5);g.fillCircle(43,39,2.5);};
  const cactus=g=>{g.fillStyle(0x000000,.22);g.fillCircle(44,44,20);g.fillStyle(O);g.fillCircle(40,40,17);g.fillStyle(0x4f8a3a);g.fillCircle(40,40,15.5);
    g.lineStyle(2,0x3a6a2a);for(let i=0;i<8;i++){const a=i/8*TAU;g.lineBetween(40+Math.cos(a)*4,40+Math.sin(a)*4,40+Math.cos(a)*15,40+Math.sin(a)*15);}
    g.fillStyle(0xf2e9c0);for(let i=0;i<16;i++){const a=i/16*TAU;g.fillCircle(40+Math.cos(a)*15.5,40+Math.sin(a)*15.5,1.2);}g.fillStyle(0xe85a8a);g.fillCircle(40,40,3);};
  const trees={
    summer:[leafy(0x2b451b,0x3d6326,0x5a8a36),pine([0x1c3a24,0x24492c,0x2e5a35,0x3a6d40,0x4f8452]),leafy(0x34481c,0x52702a,0x7a9a3a)],
    autumn:[leafy(0x7a3010,0xb04e18,0xe0862c),leafy(0x7a5a10,0xb08a18,0xe6c040),pine([0x1a3220,0x22402a,0x2a4d32,0x34603c,0x48784e])],
    winter:[pine([0x1c3a2a,0x24492f,0x2e5a38,0x3a6d44,0x4f8452],true),leafy(0x4a5446,0x6a7766,0x8e9a8a,true,0x3a2c20),bare],
    desert:[palm,cactus,leafy(0x6a6a34,0x878446,0xa8a05a,false,0x6a4a2a)]
  }[b];
  trees.forEach((fn,i)=>T(sc,'tree'+i+'@'+b,80,80,fn));
  T(sc,'bush@'+b,40,40,g=>{g.fillStyle(0x000000,.18);g.fillCircle(22,22,16);[[18,20,12,B.bush[0]],[26,18,10,B.bush[1]],[22,26,10,B.bush[2]],[20,16,6,B.bush[3]]].forEach(([x,y,r,c])=>{g.fillStyle(c);g.fillCircle(x,y,r);});});
  T(sc,'rock@'+b,40,32,g=>{g.fillStyle(0x000000,.25);g.fillEllipse(22,19,36,24);g.fillStyle(B.rock[0]);g.fillEllipse(20,16,34,26);g.fillStyle(B.rock[1]);g.fillEllipse(15,12,16,10);});
}
