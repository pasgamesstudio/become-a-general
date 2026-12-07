/* sunet generat din cod, fără fișiere audio */
let actx=null,noise=null;
export function initAudio(){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();
  if(!noise){const n=actx.sampleRate*.8|0;noise=actx.createBuffer(1,n,actx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);}
  if(actx.state==='suspended')actx.resume();}catch(e){actx=null;}}
export function bang(vol,freq,dur){if(!actx||vol<.03)return;vol=Math.min(vol,1.3);try{const s=actx.createBufferSource();s.buffer=noise;const f=actx.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;
  const g=actx.createGain(),t=actx.currentTime;g.gain.setValueAtTime(vol*.3,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(actx.destination);s.start(t);s.stop(t+dur+.02);}catch(e){}}
