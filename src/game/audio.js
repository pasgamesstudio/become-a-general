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
