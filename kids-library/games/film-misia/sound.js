"use strict";
// Dźwięki czynności: szum przepuszczony przez filtr i kilka prostych tonów. Bez nagrań i bez sieci.

let audio, hiss;
function ears() {
  try {
    audio ??= new AudioContext();
    if (audio.state==="suspended") audio.resume();
    if (!hiss) {
      hiss = audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
      const wave = hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i] = Math.random()*2-1;
    }
    return audio;
  } catch (_) {}
}
// Kawałek szumu: od kiedy, ile trwa, jaka barwa (od–do), jak głośno i jak szybko narasta.
function rush(at,ms,from,to,volume,{q=1,rise=.1,type="bandpass"}={}) {
  const start = audio.currentTime+at/1000, end = start+ms/1000;
  const source = audio.createBufferSource(), band = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = hiss;
  source.loop = true;
  band.type = type;
  band.Q.value = q;
  band.frequency.setValueAtTime(from,start);
  band.frequency.exponentialRampToValueAtTime(to,end);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.linearRampToValueAtTime(volume,start+rise*ms/1000);
  gain.gain.exponentialRampToValueAtTime(.0001,end);
  source.connect(band).connect(gain).connect(audio.destination);
  source.start(start,Math.random());
  source.stop(end);
}
function tone(at,ms,from,to,volume,type="sine") {
  const start = audio.currentTime+at/1000, end = start+ms/1000;
  const voice = audio.createOscillator(), gain = audio.createGain();
  voice.type = type;
  voice.frequency.setValueAtTime(from,start);
  voice.frequency.exponentialRampToValueAtTime(to,end);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.linearRampToValueAtTime(volume,start+Math.min(.02,ms/4000));
  gain.gain.exponentialRampToValueAtTime(.0001,end);
  voice.connect(gain).connect(audio.destination);
  voice.start(start);
  voice.stop(end+.02);
}
const times = (n,gap,play) => { for (let i=0;i<n;i++) play(i*gap+Math.random()*gap*.25,i); };

const NOISES = {
  // śnieg pod butem: krótkie, suche chrupnięcia
  crunch(ms) { times(Math.max(1,Math.round(ms/230)),230,at => { times(4,22,k => rush(at+k,40,2600,1500,.42,{q:1.4})); rush(at,120,620,360,.34); }); },
  thump() { tone(0,190,150,62,.34); rush(0,120,420,160,.2,{type:"lowpass"}); },
  poof() { rush(0,420,1500,340,.24,{q:.6,rise:.05}); tone(0,160,130,60,.2); },
  whoosh() { rush(0,420,420,1700,.3,{q:.9,rise:.5}); },
  drop() { tone(0,380,760,170,.1); },
  // miękkie „boing”, gdy czynność nie wyszła
  boing() { tone(0,210,210,430,.13,"triangle"); tone(190,260,400,150,.11,"triangle"); },
  pop() { tone(0,90,320,820,.16); },
  plop() { tone(0,120,260,900,.18); tone(70,140,520,200,.1); },
  tick() { tone(0,45,1500,1100,.12,"triangle"); rush(0,30,3000,2400,.2); },
  chime() { [659,880,1175,1480].forEach((f,i) => tone(i*80,420,f,f,.055,"triangle")); },
  sunny(ms) { [392,494,587,784].forEach((f,i) => tone(i*ms*.13,ms*.6,f,f*1.004,.05,"triangle")); },
  drip(ms) { times(Math.round(ms/210),210,at => tone(at,80,900+Math.random()*500,1500,.07)); },
  pour(ms) { rush(0,ms,900,1500,.24,{q:.8,rise:.15}); times(Math.round(ms/90),90,at => tone(at,60,400+Math.random()*500,900+Math.random()*500,.035)); },
  rustle(ms) { times(Math.round(ms/130),130,at => rush(at,110,3200,2100,.24,{q:.7,rise:.4})); },
  crack() { times(3,26,at => rush(at,36,2600,1300,.6,{q:1.6})); },
  // drewniana łyżka w misce
  stir(ms) { times(Math.round(ms/260),260,(at,i) => { rush(at,210,i%2 ? 700 : 1000,i%2 ? 1000 : 700,.26,{q:1.1,rise:.5}); tone(at+30,60,i%2 ? 420 : 470,300,.08,"triangle"); }); },
  creak() { tone(0,260,190,260,.08,"sawtooth"); rush(200,120,500,240,.26,{type:"lowpass"}); },
  clock(ms) { times(Math.round(ms/220),220,(at,i) => tone(at,40,i%2 ? 1100 : 1500,900,.12,"triangle")); },
  squish(ms) { rush(0,ms,700,1500,.26,{q:1.4,rise:.4}); tone(ms*.7,120,240,520,.08); },
  scrub(ms) { times(Math.round(ms/120),120,(at,i) => rush(at,100,i%2 ? 2300 : 3100,i%2 ? 3100 : 2300,.26,{q:.9,rise:.4})); },
  gurgle(ms) { times(Math.round(ms/85),85,at => tone(at,75,220+Math.random()*160,420+Math.random()*200,.08)); },
  snore(ms) { rush(0,ms*.5,220,420,.36,{q:1.2,rise:.7}); rush(ms*.6,ms*.4,700,380,.18,{q:.8,rise:.3}); },
  flutter(ms) { times(Math.round(ms/95),95,at => rush(at,80,520,1100,.28,{q:.7,rise:.4})); },
  // głosy zwierząt: krótkie, umowne i ciche
  hooves(ms) { times(Math.round(ms/210),210,(at,i) => { tone(at,60,i%2 ? 330 : 270,150,.16,"triangle"); rush(at,40,900,500,.1); }); },
  patter(ms) { times(Math.round(ms/110),110,at => { tone(at,45,240,120,.12,"triangle"); rush(at,34,1100,600,.08); }); },
  heehaw() { tone(0,230,300,520,.07,"sawtooth"); tone(250,340,420,190,.08,"sawtooth"); },
  woof() { for (const at of [0,210]) { tone(at,120,330,150,.13,"sawtooth"); rush(at,110,700,300,.12); } },
  meow() { tone(0,170,460,760,.08,"triangle"); tone(160,300,760,430,.08,"triangle"); },
  crow() { [[0,110,620,700],[130,110,700,820],[260,150,820,980],[420,380,980,560]].forEach(([at,ms,a,b]) => tone(at,ms,a,b,.065,"sawtooth")); },
  // cisza po nieudanym koncercie
  cricket(ms) { times(Math.round(ms/170),170,at => times(3,28,k => tone(at+k,22,4300,4200,.04))); },
  yawn() { tone(0,720,300,150,.08,"triangle"); rush(0,700,500,260,.08,{q:.8,rise:.4}); },
  wind(ms) { rush(0,ms,380,900,.32,{q:1.3,rise:.45}); rush(ms*.2,ms*.7,900,480,.18,{q:1.6,rise:.4}); },
  reel(ms) { times(Math.round(ms/75),75,at => tone(at,30,900,700,.12,"triangle")); },
  ladder(ms) { times(Math.round(ms/250),250,(at,i) => { tone(at,70,300+i*40,190,.13,"triangle"); rush(at,40,900,500,.08); }); },
  buzz(ms) { times(Math.round(ms/160),160,(at,i) => tone(at,200,190+12*(i%3),180+16*((i+1)%3),.06,"sawtooth")); },
  munch(ms) { times(Math.round(ms/210),210,at => { rush(at,60,1700,900,.6,{q:1.2}); rush(at+34,50,2600,1200,.32); }); }
};
function play(name,ms=600) {
  if (ears()) try { NOISES[name](ms); } catch (_) {}
}
