import Phaser from 'phaser';
import { t } from '../i18n.js';

export const SIZES={mica:{W:2400,bots:10,houses:7},medie:{W:3600,bots:18,houses:14},mare:{W:5000,bots:28,houses:26}};
export const WEAPONS={
  pistol:{dmg:16,rate:320,spread:.05,speed:950,range:650,mag:12,reload:1100,pellets:1,tier:0,inf:true,snd:[2600,.08]},
  smg:{dmg:11,rate:85,spread:.13,speed:1000,range:600,mag:30,reload:1500,pellets:1,tier:1,snd:[3000,.06]},
  shotgun:{dmg:10,rate:850,spread:.3,speed:900,range:380,mag:6,reload:2000,pellets:7,tier:1,snd:[1200,.22]},
  rifle:{dmg:19,rate:130,spread:.055,speed:1150,range:900,mag:30,reload:1800,pellets:1,tier:2,snd:[2000,.1]},
  sniper:{dmg:85,rate:1300,spread:.008,speed:1400,range:1500,mag:5,reload:2400,pellets:1,tier:3,snd:[900,.3]},
  javelin:{dmg:0,rate:1400,spread:.015,speed:560,range:950,mag:1,reload:1800,pellets:1,tier:0,slot:2,loot:2,rocket:'javelin',snd:[500,.4]}
};
export const weaponName=id=>t('w.'+id);
export const BOOM={javelin:{tex:'missile',speed:560,range:950,r:95,dmg:120,tankDmg:420,turretDmg:500},shell:{tex:'shell',speed:780,range:850,r:100,dmg:115,tankDmg:220},grenade:{r:120,dmg:95,tankDmg:70}};
export const PREF={pistol:260,smg:220,shotgun:130,rifle:340,sniper:420,javelin:420};
export const SS=1.15,AIR=7,DIG=2.5,ZF=[.75,.5,.3,.16,.07,0],DPS=[1,2,4,7,10,15];
export const CALLSIGNS=['Viper','Hawk','Ghost','Raven','Wolf','Cobra','Falcon','Bear','Fox','Tiger','Shadow','Storm','Blade','Hunter','Rogue','Spartan','Titan','Echo','Bravo','Delta','Sierra','Tango','Kilo','Zulu','Nomad','Reaper','Saber','Onyx','Flint','Jaguar'];

export function mkWeapon(id){const d=WEAPONS[id],w={id,...d,magSize:d.mag,mag:d.mag,reserve:d.inf?Infinity:(d.loot??d.mag*2)};
  Object.defineProperty(w,'name',{get:()=>weaponName(id)});return w;}
function pickW(list,R=Math.random){let s=list.reduce((a,b)=>a+b[1],0),r=R()*s;for(const [k,w] of list){if((r-=w)<0)return k;}return list[0][0];}
export function genLoot(R=Math.random){const r=R(),it=[];
  if(r<.5)it.push({type:'weapon',id:pickW([['smg',30],['shotgun',25],['rifle',30],['sniper',15]],R)});
  else if(r<.63)it.push({type:'grenade',n:2});
  else if(r<.69)it.push({type:'grenade',n:1});
  else if(r<.86)it.push({type:'medkit',n:1});else it.push({type:'vest'});
  if(R()<.22)it.push(R()<.5?{type:'medkit',n:1}:{type:'grenade',n:1});return it;}
export const fmt=s=>{s=Math.max(0,Math.ceil(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
export const clamp=Phaser.Math.Clamp;

/* generator de numere aleatoare cu seed: același seed => aceeași hartă (necesar pentru multiplayer) */
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function shuffle(arr,R){for(let i=arr.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}return arr;}
/* pixeli reali pe pixel CSS (ecrane fine); plafonat la 2 ca telefoanele să nu încetinească */
/* telefoane și tablete (ecran tactil): mod „ușor” — mai puțini pixeli, fără filtre de culoare pe tot ecranul */
export const LOWEND=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
/* calitatea grafică se adaptează singură: 2 = tot, 1 = fără filtre și nori, 0 = și rezoluție simplă (1×).
   Jocul coboară un nivel dacă merge sub ~45 cadre pe secundă și ține minte nivelul în browser. */
const qRead=()=>{try{const v=parseInt(localStorage.getItem('bag.quality'),10);return v>=0&&v<=2?v:2;}catch(e){return 2;}};
export const Q={level:qRead()};
const dprFor=l=>l===0?1:Math.min(LOWEND?1.5:2,Math.max(1,window.devicePixelRatio||1));
export let DPR=dprFor(Q.level);
export function setQuality(l){Q.level=l;DPR=dprFor(l);try{localStorage.setItem('bag.quality',String(l));}catch(e){/* fără stocare */}}
export const BIOME_LIST=['summer','autumn','winter','desert'];
