/* sunet generat din cod, fără fișiere audio */
let actx=null,noise=null;
// fără sunet (ca să poți asculta muzica ta): nu pornim deloc sunetul jocului; pe iPhone cerem să nu oprească muzica altor aplicații
export let muted=(()=>{try{return localStorage.getItem('bag.mute')==='1';}catch(e){return false;}})();
try{if(navigator.audioSession)navigator.audioSession.type='ambient';}catch(e){}
export function setMute(m){muted=!!m;try{localStorage.setItem('bag.mute',muted?'1':'0');}catch(e){}if(muted){if(actx&&actx.state==='running')actx.suspend();}else initAudio();}
export function initAudio(){if(muted)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();
  if(!noise){const n=actx.sampleRate*.8|0;noise=actx.createBuffer(1,n,actx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);}
  if(actx.state==='suspended')actx.resume();}catch(e){actx=null;}}
export function bang(vol,freq,dur){if(muted||!actx||vol<.03)return;vol=Math.min(vol,1.3);try{const s=actx.createBufferSource();s.buffer=noise;const f=actx.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;
  const g=actx.createGain(),t=actx.currentTime;g.gain.setValueAtTime(vol*.3,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(actx.destination);s.start(t);s.stop(t+dur+.02);}catch(e){}}

/* clic scurt de confirmare (lovitură / eliminare) */
export function tick(freq,dur,vol){if(muted||!actx)return;try{const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime;o.type='square';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.6,t+dur);
  g.gain.setValueAtTime(vol*.12,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(actx.destination);o.start(t);o.stop(t+dur+.02);}catch(e){}}

/* ---- împușcături realiste, sintetizate: pocnet (crack) + corp + bubuit + ecou, cu distanță și stânga/dreapta ---- */
let bus=null,verb=null,wet=null,curve=null,wn=null;
const mkShape=()=>{const w=actx.createWaveShaper();w.curve=curve;return w;};   // distorsiune nouă la fiecare sunet (nu se leagă între ele)
export function __testCtx(c){actx=c;bus=null;}
function setupBus(){
  if(bus||!actx)return;
  bus=actx.createDynamicsCompressor();bus.threshold.value=-14;bus.knee.value=8;bus.ratio.value=5;bus.attack.value=.002;bus.release.value=.18;bus.connect(actx.destination);
  // ecou de câmp deschis: răspuns la impuls generat (reflexii timpurii + coadă care se stinge)
  const sr=actx.sampleRate,n=sr*2.2|0,ir=actx.createBuffer(2,n,sr);
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++){const t=i/sr;d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2)*(t<.012?0:1)*.55;}
    for(const [dt,a] of [[.023,.5],[.047,.35],[.081,.28],[.13,.2]]){const k=(dt+(c?.006:0))*sr|0;for(let j=0;j<120;j++)d[k+j]+=(Math.random()*2-1)*a*(1-j/120);}}
  verb=actx.createConvolver();verb.buffer=ir;wet=actx.createGain();wet.gain.value=1;verb.connect(wet);wet.connect(bus);
  curve=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/511.5-1;curve[i]=Math.tanh(x*3.2)/Math.tanh(3.2);}
  const m=sr*.6|0;wn=actx.createBuffer(1,m,sr);const w=wn.getChannelData(0);for(let i=0;i<m;i++)w[i]=Math.random()*2-1;
}
// tip armă: [durata detunăturii s, culoare (Hz unde e „mușcătura”), tărie bubuit, volum, coadă în aer]
const GUN={pistol:[.085,2600,.45,.8,.10],smg:[.06,3000,.3,.62,.08],rifle:[.11,2200,.6,1,.13],
  shotgun:[.2,1500,.9,1.1,.18],sniper:[.17,1800,1,1.2,.2],javelin:[.35,900,.7,.9,.2]};
export function shot(kind,dist,dx){
  if(muted||!actx)return;setupBus();const P=GUN[kind]||GUN.rifle,far=Math.min(1,dist/1500);if(far>=1)return;
  try{const t=actx.currentTime+dist/3400*.25,v=P[3]*.75*Math.pow(1-far,1.6),r=.93+Math.random()*.14,D=P[0]*r;
    const pan=actx.createStereoPanner?actx.createStereoPanner():null,out=actx.createGain();
    const lp=actx.createBiquadFilter();lp.type='lowpass';lp.Q.value=.5;lp.frequency.value=15000*Math.pow(1-far,2.2)+900;lp.connect(out);   // de departe se pierd înaltele
    if(pan){pan.pan.value=Math.max(-.85,Math.min(.85,(dx||0)/700));out.connect(pan);pan.connect(bus);}else out.connect(bus);
    const src=(len)=>{const s=actx.createBufferSource();s.buffer=wn;s.playbackRate.value=r;s.start(t,Math.random()*.3);s.stop(t+len);return s;};
    // 1. detunătura: zgomot pe toată banda (fără rezonanțe, ca să nu sune „a găleată”), care se întunecă repede
    {const s=src(D+.05),hp=actx.createBiquadFilter(),pk=actx.createBiquadFilter(),sw=actx.createBiquadFilter(),g=actx.createGain();
      hp.type='highpass';hp.frequency.value=90;pk.type='peaking';pk.frequency.value=P[1]*r;pk.Q.value=.6;pk.gain.value=5;
      sw.type='lowpass';sw.Q.value=.4;sw.frequency.setValueAtTime(16000,t);sw.frequency.exponentialRampToValueAtTime(2200,t+D);
      g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(v*.25,t+D*.25);g.gain.exponentialRampToValueAtTime(.001,t+D);
      s.connect(hp);hp.connect(pk);pk.connect(sw);sw.connect(g);g.connect(lp);}
    // 2. pocnetul: clic foarte scurt, doar înalte
    {const s=src(.012),hp=actx.createBiquadFilter(),g=actx.createGain();hp.type='highpass';hp.frequency.value=3500;g.gain.setValueAtTime(v*1.3*(1-far),t);g.gain.exponentialRampToValueAtTime(.001,t+.007);s.connect(hp);hp.connect(g);g.connect(lp);}
    // 3. lovitura în piept: ton jos, scurt
    {const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.setValueAtTime(95*r,t);o.frequency.exponentialRampToValueAtTime(42,t+.07);
      g.gain.setValueAtTime(v*P[2]*.7,t);g.gain.exponentialRampToValueAtTime(.001,t+.09+P[2]*.05);o.connect(g);g.connect(lp);o.start(t);o.stop(t+.2);}
    // 4. coada în aer liber: un fâșâit jos care se stinge (nu ecou cu repetări)
    {const L=.3+P[4]*1.5,s=src(L),f=actx.createBiquadFilter(),g=actx.createGain();f.type='lowpass';f.frequency.setValueAtTime(1600,t);f.frequency.exponentialRampToValueAtTime(300,t+L);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*P[4]*(1+far),t+.015);g.gain.exponentialRampToValueAtTime(.001,t+L);s.connect(f);f.connect(g);g.connect(lp);}
  }catch(e){}
}
/* explozie: bubuit adânc + vuiet lung + ecou */
export function boom(dist,dx,big){
  if(muted||!actx)return;setupBus();const far=Math.min(1,dist/2200);if(far>=1)return;
  try{const t=actx.currentTime+dist/3400*.25,v=(big?1.4:1.15)*Math.pow(1-far,1.4);
    const out=actx.createGain(),pan=actx.createStereoPanner?actx.createStereoPanner():null;if(pan){pan.pan.value=Math.max(-.8,Math.min(.8,(dx||0)/800));out.connect(pan);pan.connect(bus);}else out.connect(bus);
    const send=actx.createGain();send.gain.value=.6+far;out.connect(send);send.connect(verb);
    const s=actx.createBufferSource();s.buffer=wn;s.loop=true;const lp=actx.createBiquadFilter(),g=actx.createGain();lp.type='lowpass';lp.frequency.setValueAtTime(2400*(1-far*.7),t);lp.frequency.exponentialRampToValueAtTime(140,t+1.3);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.001,t+1.6);const sh=mkShape();s.connect(lp);lp.connect(g);g.connect(sh);sh.connect(out);s.start(t);s.stop(t+1.7);
    const o=actx.createOscillator(),g2=actx.createGain();o.frequency.setValueAtTime(90,t);o.frequency.exponentialRampToValueAtTime(24,t+.5);g2.gain.setValueAtTime(v*1.2,t);g2.gain.exponentialRampToValueAtTime(.001,t+.8);o.connect(g2);g2.connect(out);o.start(t);o.stop(t+.9);
  }catch(e){}
}
