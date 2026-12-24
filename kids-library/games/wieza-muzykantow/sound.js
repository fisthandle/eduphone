"use strict";
// Koncert: prawdziwe głosy zwierząt na nutach i miękki instrument pod nimi. Reszta to krótkie szumy i tony.

let audio, hiss;
const tapes = {};
function ears() {
  try {
    audio ??= new AudioContext();
    if (audio.state==="suspended") audio.resume();
    if (!hiss) {
      hiss = audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
      const wave = hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i] = Math.random()*2-1;
      // Nagrania są wpisane w skrypt, bo gra nie ma prawa niczego pobierać.
      for (const [who,{mp3}] of Object.entries(VOICES)) audio.decodeAudioData(Uint8Array.from(atob(mp3),c => c.charCodeAt(0)).buffer).then(tape => { tapes[who] = tape; },() => {});
    }
    return audio;
  } catch (_) {}
}
function envelope(volume,start,rise,end) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.linearRampToValueAtTime(volume,start+rise);
  gain.gain.exponentialRampToValueAtTime(.0001,end);
  gain.connect(audio.destination);
  return gain;
}
function rush(at,ms,from,to,volume,q=1) {
  const start = audio.currentTime+at/1000, end = start+ms/1000, source = audio.createBufferSource(), band = audio.createBiquadFilter();
  source.buffer = hiss;
  source.loop = true;
  band.type = "bandpass";
  band.Q.value = q;
  band.frequency.setValueAtTime(from,start);
  band.frequency.exponentialRampToValueAtTime(to,end);
  source.connect(band).connect(envelope(volume,start,ms/8000,end));
  source.start(start,Math.random()*.5);
  source.stop(end);
}
function tone(at,ms,from,to,volume,type="sine") {
  const start = audio.currentTime+at/1000, end = start+ms/1000, wave = audio.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(from,start);
  wave.frequency.exponentialRampToValueAtTime(to,end);
  wave.connect(envelope(volume,start,Math.min(.02,ms/4000),end));
  wave.start(start);
  wave.stop(end+.02);
}
// Głos zwierzęcia: „note” do koncertu, „call” po dotknięciu. Fałsz to nuta zjeżdżająca o półtora półtonu.
let calling;
function voice(who,kind,{at=0,volume=.8,sour=false}={}) {
  const tape = tapes[who], [from,long] = VOICES[who][kind], start = audio.currentTime+at/1000;
  if (!tape) return false;
  const source = audio.createBufferSource(), gain = audio.createGain();
  source.buffer = tape;
  if (sour) {
    source.detune.setValueAtTime(-60,start);
    source.detune.linearRampToValueAtTime(-190,start+long);
  }
  gain.gain.value = volume;
  source.connect(gain).connect(audio.destination);
  source.start(start,from,long);
  if (kind!=="call") return true;
  // Drugie dotknięcie nie nakłada głosu na głos.
  calling?.stop();
  calling = source;
  source.onended = () => { if (calling===source) calling = undefined; };
  return true;
}
function pluck(at,hz,volume=.16) {
  tone(at,620,hz,hz,volume,"triangle");
  tone(at,380,hz*2,hz*2,volume*.3);
}
const NOISES = {
  note(who) { pluck(0,VOICES[who].hz); voice(who,"note"); },
  // Pod fałszywą nutą instrument też się rozjeżdża.
  sour(who) { const {hz} = VOICES[who]; pluck(0,hz*.944,.11); tone(0,560,hz*.9,hz*.86,.07,"triangle"); voice(who,"note",{sour:true}); },
  call(who) { voice(who,"call",{volume:.6}) || pluck(0,VOICES[who].hz); },
  // Zwierzę, które siada na wieży, brzdąka swoją nutą.
  land(who) { tone(0,130,190,80,.24); rush(0,70,700,300,.16); pluck(60,VOICES[who].hz,.1); },
  chord(line) { [...line].forEach((who,i) => { const {hz} = VOICES[who]; pluck(i*28,hz,.11); pluck(430+i*28,hz,.11); voice(who,"note",{at:i*20,volume:.5}); voice(who,"note",{at:440+i*20,volume:.5}); }); },
  pick() { tone(0,90,420,640,.1); },
  hop() { tone(0,120,330,560,.09); tone(130,90,300,170,.08); },
  rustle() { rush(0,110,3000,2100,.2,.7); rush(90,90,2600,1900,.14,.7); },
  paper() { rush(0,70,4200,3000,.24,.8); rush(80,60,3600,2600,.18,.8); },
  good() { tone(0,260,1175,1175,.06,"triangle"); tone(70,320,1568,1568,.05,"triangle"); },
  crack() { rush(0,40,2600,1300,.4,1.6); tone(10,150,300,150,.1,"triangle"); },
  giggle() { [0,110,220,420,530].forEach((at,i) => tone(at,80,520+40*(i%2),380,.05,"triangle")); },
  creak() { tone(0,240,190,270,.06,"sawtooth"); },
  slam() { tone(0,200,150,60,.36); rush(0,130,500,180,.36,.6); },
  patter() { for (let i=0;i<17;i++) { tone(i*105,45,240,120,.09,"triangle"); rush(i*105,34,1100,600,.06); } },
  boing() { tone(0,200,210,430,.09,"triangle"); tone(180,240,400,150,.08,"triangle"); },
  snore() { rush(0,520,220,420,.3,1.2); rush(620,420,700,380,.14,.8); }
};
function play(name,...with_) {
  if (ears()) try { NOISES[name](...with_); } catch (_) {}
}
