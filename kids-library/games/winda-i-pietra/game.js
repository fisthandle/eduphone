"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 20000;
const BOARDS = HOUSES.flatMap((house,n)=>house.rows.map(row=>({...LIFT.board(row,house),house:n})));
const route = BOARDS.map(({id})=>id), boardOf = new Map(BOARDS.map(b=>[b.id,b]));
// Dziecko i rodzic widzą miejsce na trasie. Numer planszy służy tylko zapisowi.
const stepOf = id => route.indexOf(id)+1;
const KINDS = Object.keys(ART.ANIMALS);
const clamp = (low,x,high) => Math.max(low,Math.min(high,x));

const state = KB.load();
state.solved ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const course = KidsCourse.track(state,route,()=>state.solved.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
const scene = $("scene");
let lang = state.lang==="en" ? "en" : "pl";
let board, round, started, q, style, awake, waker, won=false, lost=false;
let tower, house, sky, night, bank, mini, cells, lamps, floors, folk, parts, tip;
// spot: gdzie kabina jest teraz (ułamek piętra), aim: gdzie stanie, cam: przewinięcie widoku,
// drift: o ile widok nie dojechał jeszcze do kabiny.
let spot, aim, cam=0, drift=0, hold, drag, turn=0, playing=false, talk, warned=false;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const slips = () => round.slips+round.falls;
const known = f => board.see.includes(f) || round.seen.includes(f);
const intro = () => !board.pull ? "intro" : board.power ? "pull" : "levers";

/* ---------- słowa: numery i karty ---------- */
const numeral = n => (n<0 ? "m" : "n")+Math.abs(n);
const cardWords = ({kind,by,ends,to}) =>
  kind==="n" ? [numeral(to)] : kind==="~" ? [...ends.map(numeral),"half"] : [(kind==="^" ? "up" : "down")+by];
function say(keys) {
  const words=keys.map(key=>LINES[lang][key]);
  if (words.length===1) KB.speak(words[0],lang);
  else KB.speakSeq(words.map(text=>({text,lang:txt("pl-PL","en-US")})));
}

/* ---------- dźwięk: silnik, mijane piętra, dzwonek ---------- */
let audio, hiss, motor;
function sound(play) {
  try {
    audio ??= new AudioContext();
    audio.resume();
    play(audio,audio.currentTime);
  } catch (_) {}
}
function tone(pitch,ms,volume,{to=pitch,type="sine",after=0}={}) {
  sound((a,now)=>{
    const from=now+after/1000, end=from+ms/1000, wave=a.createOscillator(), gain=a.createGain();
    wave.type=type;
    wave.frequency.setValueAtTime(pitch,from);
    wave.frequency.exponentialRampToValueAtTime(to,end);
    gain.gain.setValueAtTime(.0001,from);
    gain.gain.linearRampToValueAtTime(volume,from+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    wave.connect(gain).connect(a.destination);
    wave.start(from);
    wave.stop(end+.02);
  });
}
function noise(ms,pitch,volume,after=0) {
  sound((a,now)=>{
    if (!hiss) {
      hiss=a.createBuffer(1,a.sampleRate,a.sampleRate);
      const wave=hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i]=Math.random()*2-1;
    }
    const from=now+after/1000, end=from+ms/1000, source=a.createBufferSource(), band=a.createBiquadFilter(), gain=a.createGain();
    source.buffer=hiss;
    band.type="bandpass";
    band.frequency.value=pitch;
    gain.gain.setValueAtTime(volume,from);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    source.connect(band).connect(gain).connect(a.destination);
    source.start(from);
    source.stop(end);
  });
}
// Silnik mruczy tym wyżej i głośniej, im szybciej jedzie kabina (speed w piętrach na sekundę).
function hum(speed) {
  if (!speed && !motor) return;
  sound((a,now)=>{
    if (!motor) {
      const wave=a.createOscillator(), low=a.createBiquadFilter(), gain=a.createGain();
      wave.type="sawtooth";
      low.type="lowpass";
      low.frequency.value=420;
      gain.gain.value=0;
      wave.connect(low).connect(gain).connect(a.destination);
      wave.start();
      motor={wave,gain};
    }
    const fast=Math.min(1,speed/14);
    motor.wave.frequency.setTargetAtTime(62+70*fast,now,.05);
    motor.gain.gain.setTargetAtTime(speed ? .02+.05*fast : 0,now,.05);
  });
}
const tick = () => { tone(1300,28,.05,{type:"square",to:900}); };
const clunk = () => { noise(90,170,.6); };
// Im wyższe piętro, tym wyższy dzwonek: wysokość słychać, zanim przeczyta się numer.
function bell(f) {
  const pitch=523*2**((f-board.lo)/(board.hi-board.lo)*1.4);
  tone(pitch,520,.13);
  tone(pitch*2.76,260,.035);
}

/* ---------- małe narzędzia ---------- */
function put(parent,name,box={},tag="div") {
  const el=tag instanceof Element ? tag : document.createElement(tag);
  if (name) el.className=name;
  for (const [key,value] of Object.entries(box)) el.style[key]=value+"px";
  parent.append(el);
  return el;
}
// Osobna właściwość translate, bo animacje obracają i powiększają element w miejscu, w którym stoi.
const shift = (el,x,y) => { el.style.translate=`${x.toFixed(2)}px ${y.toFixed(2)}px`; };
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}
function dice(seed) {
  return () => {
    seed=seed+0x6D2B79F5|0;
    let t=Math.imul(seed^seed>>>15,1|seed);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
function shuffle(list,roll) {
  const out=[...list];
  for (let i=out.length-1;i>0;i--) {
    const j=Math.floor(roll()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}
// Animacje tylko pokazują to, co już się stało. Nowe dotknięcie zwiększa turn i dalsze kroki przepadają.
const wait = ms => new Promise(done=>setTimeout(done,ms));
function tween(ms,step) {
  const run=turn, from=performance.now();
  return new Promise(done=>{
    const frame=()=>{
      if (run!==turn) return done(false);
      const t=Math.min(1,(performance.now()-from)/ms);
      step(t);
      if (t<1) requestAnimationFrame(frame);
      else done(true);
    };
    frame();
  });
}
const soft = t => t*t*(3-2*t);

/* ---------- budowanie sceny ---------- */
function build() {
  drag?.cancel();
  turn++;
  cam=drift=0;
  cells=lamps=mini=bank=undefined;
  q=HOUSE.plan(scene.clientWidth,scene.clientHeight,board);
  style=HOUSE.STYLES[board.house];
  scene.replaceChildren();
  sky=put(scene,"",{left:0,top:0},HOUSE.sky(style,q.W,q.H));
  night=board.hi>50 ? put(scene,"",{left:0,top:0},HOUSE.sky({sky:["#1a1f52","#5a4a92"]},q.W,q.H,true)) : undefined;
  tower=put(scene,"",{height:q.tall});
  tower.id="tower";
  // Pod zerem są garaże, więc ziemia zaczyna się przy piętrze 0, a nie przy najniższym.
  const ground=q.y(Math.max(0,board.lo))+q.slab;
  put(tower,"",{left:0,top:ground-HOUSE.FAR},HOUSE.land(style,q.W,q.tall-ground+4));
  if (q.follow && !q.wide) put(scene,"veil").style.background=`linear-gradient(${style.sky[0]} 55%,${style.sky[0]}00)`;
  house=put(tower,"house",{left:q.hx,width:q.hw,height:q.tall});
  floors=new Map();
  const roll=dice(board.id*97), rooms=shuffle(ROOMS.LIST,roll), cellars=shuffle(ROOMS.CELLARS,roll);
  const across=Math.max(1,Math.round((q.door-q.hall-q.wall)*100/q.inner/270));
  q.themes=f=>Array.from({length:across},(_,i)=>{
    const deck=f<0 ? cellars : rooms;
    return deck[((f-board.lo)*across+i)%deck.length];
  });
  put(house,"",{},HOUSE.roof(style,q));
  const top=q.ropeTop, R=q.wheel, r=q.pulley;
  parts={
    rope:put(house,"rope",{left:q.cx-1.5,top:top+R}),
    cord:put(house,"rope",{left:q.lane-1.5,top:top+r}),
    wheel:put(house,"",{left:q.cx-1,top:top-1},HOUSE.wheelArt(R)),
    pulley:put(house,"",{left:q.lane-2*r-1,top:top-1},HOUSE.wheelArt(r)),
    weight:put(house,"",{left:q.lane-q.weightW/2,top:0},HOUSE.weight(q.weightW,Math.min(q.fh*.9,58)))
  };
  put(house,"",{left:q.cx-3,top:top-4},ART.sheet(q.lane-q.cx+6,R+6,R+6,p=>{
    const d=`M3 ${R+4}a${R} ${R} 0 0 1 ${R} ${-R}H${q.lane-q.cx+3-r}a${r} ${r} 0 0 1 ${r} ${r}`;
    p.line(d,ART.INK,3.400);
    p.line(d,"#c9b6a4",1.200);
  }));
  const cab=HOUSE.cab(style,q.cabW,q.cabH);
  parts.back=put(house,"",{left:q.cx-q.cabW/2,top:0},cab.back);
  folk=put(house,"folk",{left:0,top:0});
  parts.cabin=put(house,"",{left:q.cx-q.cabW/2,top:-10},cab.front);
  parts.cabin.id="cabin";
  // Pierwsza plansza i pierwsze dźwignie: dłoń pokazuje gest, dopóki nie ruszy kabina.
  if (board.id===1 && !round.rides) lead(house,q.cx-10,q.y(round.at)-q.cabH*.45,-q.fh*2.2);
  q.guestH=Math.min(q.cabH-12,(q.cabW-9)/Math.min(board.cap,Math.max(2,board.guests.length))/.7);
  board.guests.forEach(addGuest);
  if (q.cols) addBank();
  if (q.follow) addMini();
  if (board.pull) addLevers();
  render();
}
function lead(parent,x,y,far) {
  const hand=put(parent,"lead",{left:x,top:y},ART.sheet(46,54,54,p=>{
    p("M15 30V9q0 -6 5 -6t5 6v14l12 3q7 2 6 9l-2 9q-1 7 -8 7H22q-5 0 -8 -5L5 33q-3 -5 1 -7t7 2z","#fff",{w:2.200});
    p.line("M25 23v8M31 25v7M37 27v6",ART.INK,1.400);
  }));
  hand.style.setProperty("--far",far+"px");
}
// Piętra powstają dopiero, gdy widok się do nich zbliża: drapacz ma ich sto jeden.
function needFloors() {
  const seen=q.bottom-q.top;
  const first=q.follow ? clamp(board.lo,Math.floor(q.at(cam+seen))-1,board.hi) : board.lo;
  const last=q.follow ? clamp(board.lo,Math.ceil(q.at(cam))+1,board.hi) : board.hi;
  for (let f=first;f<=last;f++) if (!floors.has(f)) addFloor(f);
  if (floors.size>40) for (const [f,el] of floors) if (f<first-8 || f>last+8) {
    el.remove();
    floors.delete(f);
  }
}
function addFloor(f) {
  const el=document.createElement("div"), box={height:q.inner};
  el.className="floor";
  el.style.cssText=`top:${q.roof+(board.hi-f)*q.fh}px;height:${q.fh}px;--i:${(f-board.lo)%12}`;
  put(el,"",{left:0,top:0},HOUSE.strip(style,q,q.themes(f),f<0));
  put(el,"shade",{...box,left:q.wall,width:q.door-q.hall-q.wall});
  put(el,"hallway",{...box,left:q.door-q.hall,width:q.hall});
  put(el,"glow",{...box,left:q.door-q.hall,width:q.hall});
  put(el,"door",{left:q.door,width:q.jamb,top:q.inner*.12,height:q.inner*.88});
  const high=Math.min(32,q.inner-5);
  put(el,"plate",{left:q.door-q.hall+4,width:q.hall-7,top:Math.max(2.5,(q.inner-high)*.28),height:high,fontSize:Math.min(27,high*.92)});
  floors.set(f,el);
  house.insertBefore(el,parts.rope);
  dress(f);
}
// Numer trafia do drzewa strony dopiero wtedy, gdy wolno go zobaczyć.
function dress(f) {
  const el=floors.get(f);
  if (!el) return;
  const plate=el.querySelector(".plate");
  el.classList.toggle("lit",round.lit.includes(f));
  el.classList.toggle("known",known(f));
  el.classList.toggle("open",f===round.at && !hold?.on);
  el.classList.toggle("aim",f===aim && !!hold?.on);
  plate.textContent=known(f) ? String(f).replace("-","−") : "";
  plate.classList.toggle("on",known(f) && !board.see.includes(f));
  plate.classList.toggle("sign",board.see.includes(f));
}

/* ---------- pasażerowie ---------- */
const ARROW = {
  "^":"<svg viewBox='0 0 16 22' style='height:.92em'><path d='M8 1L15 9H11V21H5V9H1z' fill='#1f9d5c' stroke='#3a2a3d' stroke-width='1.5' stroke-linejoin='round'/><path d='M5 13.500h6M5 17.500h6' stroke='#3a2a3d'/></svg>",
  v:"<svg viewBox='0 0 16 22' style='height:.92em'><path d='M8 21L1 13H5V1H11V13H15z' fill='#e2574c' stroke='#3a2a3d' stroke-width='1.5' stroke-linejoin='round'/><path d='M5 4.500h6M5 8.500h6' stroke='#3a2a3d'/></svg>"
};
const face = ({kind,by,ends,to}) =>
  `<span>${kind==="n" ? String(to).replace("-","−") : kind==="~" ? ends.join("<i>•</i>") : ARROW[kind]+by}</span>`;
function addGuest(guest,i) {
  const h=q.guestH, w=h*.7, kind=KINDS[(board.id*5+i*[1,5,7,11][board.id%4])%KINDS.length];
  const el=put(folk,"guest",{width:w,height:h}), draw=(name,paint)=>put(el,name,{},ART.sheet(w,h,100,paint));
  draw("body",p=>ART.body(p,kind,"hold"));
  draw("body cheer",p=>ART.body(p,kind,"cheer"));
  const wide=guest.kind==="n" ? w*.9 : guest.kind==="~" ? Math.min(w*1.55,(q.cabW-12)/2) : w*.98;
  const card=put(el,"card",{width:wide,left:(w-wide)/2,top:h*.545,height:h*.43,fontSize:Math.min(h*.41,wide/(guest.kind==="~" ? guest.ends.join("").length*.58+.6 : guest.card.length>2 ? 1.75 : 1.2))});
  card.innerHTML=face(guest);
  draw("paws",p=>ART.paws(p,kind));
  for (const mood of ["calm","no","glad","blink"]) draw("head "+mood,p=>ART.head(p,kind,mood));
  el.dataset.kind=kind;
  el.role="img";
  guest.el=el;
  // Piętro czekającego bywa poza ekranem, więc jego karta stoi też przy miniaturze domu.
  guest.tag=undefined;
  if (!q.follow || guest.from===undefined) return;
  const tag=guest.tag=put(scene,"tag",{top:clamp(q.top+2,q.bottom-8-(guest.from-board.lo+.5)*q.mf-14,q.bottom-32)});
  tag.append(ART.sheet(25,23,60,p=>ART.head(p,kind,"calm")));
  tag.insertAdjacentHTML("beforeend",face(guest));
}
const width = () => q.guestH*.7;
// Miejsce pasażera: w kabinie obok innych, pod drzwiami albo już w swoim pokoju.
function seat(i) {
  const {from,to}=board.guests[i], w=width();
  const row=round.in.indexOf(i);
  if (row>=0) {
    const n=round.in.length, step=Math.min((q.cabW-10)/n,w*1.55);
    return {x:q.cx+(row-(n-1)/2)*step-w/2,y:q.y(spot)-8-q.guestH,s:1};
  }
  const home=round.home.includes(i), f=home ? to : from, s=Math.min(1,(q.inner-1)/q.guestH);
  const mates=(home ? round.home : round.out).filter(j=>(home ? board.guests[j].to : board.guests[j].from)===f), k=mates.indexOf(i);
  const edge=q.door-q.hall-2, x=home ? edge-(k+1.900)*w*s : edge-(k+1)*w*.98;
  return {x:Math.max(q.wall,x)-(w-w*s)/2,y:q.y(f)-q.guestH,s};
}
function sit(i,{x,y,s}=seat(i)) {
  const {el}=board.guests[i];
  shift(el,x,y);
  el.style.scale=s.toFixed(3);
}
function mood(i,name) {
  const el=board.guests[i].el;
  el.dataset.mood=name;
  el.classList.toggle("free",round.home.includes(i));
}
// Krótki spacer z podskokami między kabiną a piętrem.
async function walk(i,from,ms=420) {
  const to=seat(i), hops=3;
  return tween(ms,t=>{
    const e=soft(t);
    sit(i,{x:from.x+(to.x-from.x)*e,y:from.y+(to.y-from.y)*e-Math.abs(Math.sin(t*Math.PI*hops))*q.guestH*.09,s:from.s+(to.s-from.s)*e});
  });
}

/* ---------- ruch kabiny ---------- */
function place(pos) {
  spot=pos;
  const y=q.y(pos)-q.cabH;
  shift(parts.back,0,y);
  shift(parts.cabin,0,y);
  parts.rope.style.height=Math.max(0,y-6-q.ropeTop-q.wheel)+"px";
  const weight=q.roof+4+(pos-board.lo)*q.fh;
  shift(parts.weight,0,weight);
  parts.cord.style.height=weight-q.ropeTop-q.pulley+2+"px";
  parts.wheel.style.transform=`rotate(${(pos*q.fh/q.wheel).toFixed(3)}rad)`;
  parts.pulley.style.transform=`rotate(${(pos*q.fh/q.pulley).toFixed(3)}rad)`;
  if (q.follow && !hold?.on) cam=middle(y)+drift;
  shift(tower,0,q.towerY-cam);
  if (night) night.style.opacity=clamp(0,(pos-25)/60,1);
  if (q.follow) needFloors();
  if (mini) shift(mini.lift,0,mini.y(pos));
  for (const i of round.in) if (!board.guests[i].away) sit(i);
}
const height = f => q.y(f)-q.cabH;
const middle = y => clamp(0,y+q.cabH/2-(q.bottom-q.top)/2,q.tall-(q.bottom-q.top));
// Po puszczeniu palca widok dojeżdża do kabiny łagodnie, żeby nie zniknęła dziecku sprzed oczu.
function pan() {
  const from=drift=q.follow ? cam-middle(height(spot)) : 0;
  return Math.abs(from)>1 && tween(420,t=>{
    drift=from*(1-soft(t));
    place(spot);
  });
}
async function glide(to,ms) {
  const from=spot;
  let last=Math.round(from), before=from;
  const arrived=await tween(ms,t=>{
    place(from+(to-from)*soft(t));
    hum(Math.abs(spot-before)*60);
    before=spot;
    if (Math.round(spot)!==last) {
      last=Math.round(spot);
      if (board.pull) tick();
    }
  });
  if (arrived) hum(0);
  return arrived;
}
// Stan końcowy bez animacji. Woła to każdy start, obrót ekranu i dotknięcie w trakcie pokazu.
function render() {
  turn++;
  playing=false;
  hum(0);
  hold=undefined;
  drift=0;
  aim=round.at;
  scene.classList.remove("dark");
  for (const guest of board.guests) guest.away=false;
  place(round.at);
  if (!q.follow) needFloors();
  for (const f of floors.keys()) dress(f);
  board.guests.forEach(({tag,from},i)=>{
    if (tag) {
      tag.hidden=!round.out.includes(i);
      // Karty gości z tego samego piętra stoją obok siebie.
      tag.style.left=q.bar+q.bank+q.mini-5+62*round.out.filter(j=>board.guests[j].from===from).indexOf(i)+"px";
    }
    sit(i);
    mood(i,round.home.includes(i) ? "glad" : "calm");
  });
  supply();
  showTip();
  labels();
}

/* ---------- prąd ---------- */
function addBank() {
  const n=board.hi-board.lo, base=q.follow ? q.bottom-8 : q.towerY+q.y(board.lo)+q.slab/2;
  bank=put(scene,"bank",{left:q.bar+1,top:0});
  bank.id="bank";
  for (let c=0;c<q.cols;c++) {
    const high=Math.min(n,board.power-c*n)*q.unit;
    put(bank,"pole",{left:c*(q.cellW+4)+q.cellW/2-4,top:base-high-5,width:8,height:8});
  }
  cells=Array.from({length:board.power},(_,k)=>put(bank,"cell",{
    left:Math.floor(k/n)*(q.cellW+4),width:q.cellW,top:base-(k%n+1)*q.unit+1.5,height:q.unit-3
  }));
}
function supply(cost=0) {
  if (!board.power) return;
  if (board.pull) return lamps.forEach((lamp,k)=>lamp.classList.toggle("on",k<round.left));
  cells.forEach((el,k)=>{
    el.className="cell"+(k>=round.left ? " gone" : k>=round.left-cost ? " spend" : "")+(round.left<=2 ? " few" : "");
  });
}

/* ---------- miniatura całego domu, gdy widok jedzie za kabiną ---------- */
function addMini() {
  const w=q.mini-8, h=q.floors*q.mf, base=q.bottom-8;
  mini=put(scene,"",{left:q.bar+q.bank+1,top:base-h,width:w,height:h});
  mini.id="mini";
  mini.y=f=>(board.hi-f)*q.mf+(q.mf-Math.max(7,q.mf-4))/2;
  mini.lift=put(mini,"",{left:w-13,width:12,height:Math.max(7,q.mf-4),top:0});
  mini.lift.id="lift";
}
function paintMini() {
  if (!q.follow) return;
  const w=q.mini-8, h=q.floors*q.mf, cap=7, row=f=>(board.hi-f+.5)*q.mf;
  mini.picture?.remove();
  mini.picture=ART.sheet(w,h+cap,h+cap,p=>{
    p.g.translate(0,cap);
    p(`M1 2L5 ${1-cap}H${w-5}L${w-1} 2z`,style.roof,{depth:.4});
    p(ART.R(1,1,w-2,h-2,3),style.wall,{depth:.5});
    p.flat(ART.R(w-14,2,12,h-4,1),style.shaft);
    const each=q.floors>40 ? 10 : 1;
    p.line(ART.many(Math.floor(q.floors/each)+1,i=>`M2 ${h-i*each*q.mf}H${w-15}`),style.joint,1);
    // Ciemne okna tam, gdzie numeru nie widać.
    p.flat(ART.many(Math.floor(q.floors/(each>1 ? 2.5 : 1)),i=>{
      const f=board.lo+(each>1 ? 1+i*2.5 : i), y=row(f), tall=Math.min(8,q.mf*(each>1 ? 1.3 : .5));
      return each===1 && known(f) ? "" : ART.R(6,y-tall/2,5,tall,1)+ART.R(w-22,y-tall/2,5,tall,1);
    }),"#2a294666");
    const g=p.g, size=each>1 ? 13 : Math.min(15,q.mf*.95);
    g.font=`900 ${size}px system-ui,sans-serif`;
    g.textAlign="center";
    g.textBaseline="middle";
    for (let f=board.lo;f<=board.hi;f++) {
      const y=clamp(size*.6,row(f),h-size*.6), here=Math.abs(f-round.at)*q.mf<size;
      // W drapaczu mieszczą się podpisane piętra i to, na którym stoi kabina.
      if (!known(f) || (q.mf<size && f!==round.at && (here || !board.see.includes(f)))) continue;
      g.fillStyle=f===round.at ? "#ffd95e" : board.see.includes(f) ? "#2563a8" : "#fff8dc";
      g.beginPath();
      g.roundRect(3,y-Math.max(size,q.mf-3)/2,w-18,Math.max(size,q.mf-3),3);
      g.fill();
      g.fillStyle=board.see.includes(f) && f!==round.at ? "#fff" : ART.INK;
      g.fillText(String(f).replace("-","−"),3+(w-18)/2,y+.5);
    }
    if (tip?.flag!==undefined) p(ART.O(w-20,row(tip.flag),5),"#ffd400",{w:1.500,depth:0});
  });
  mini.picture.style.left="0";
  mini.picture.style.top=-cap+"px";
  mini.prepend(mini.picture);
}

/* ---------- dźwignie ---------- */
function addLevers() {
  const box=q.wide ? {left:q.W-q.side,top:0,width:q.side,height:q.H} : {left:0,top:q.bottom,width:q.W,height:q.H-q.bottom};
  const panel=put(scene,q.wide ? "panel tall" : "panel",box);
  panel.id="panel";
  const row=put(panel,"");
  row.id="lamps";
  lamps=Array.from({length:board.power},()=>put(row,"lamp"));
  for (const size of board.pull) {
    const lever=put(panel,"lever");
    if (board.tell==="levers" && size===10 && !round.rides) lead(lever,34,20,-14);
    lever.dataset.size=size;
    lever.classList.toggle("small",size===Math.min(...board.pull));
    const up=put(lever,"pull up",{},"button"), down=put(lever,"pull down",{},"button");
    put(lever,"knob",{},"b").textContent=size;
    [[up,size,"▲"],[down,-size,"▼"]].forEach(([button,step,sign])=>{
      button.textContent=sign;
      button.dataset.step=step;
      button.onpointerdown=e=>{
        if (!e.isPrimary || e.button || won || lost) return;
        let done=false;
        KidsSafeDrag.begin(e,{captureEl:button,onMove(_,{dy}) {
          if (done || Math.abs(dy)<18) return;
          done=true;
          pull(dy<0 ? size : -size,lever);
        },onEnd() { if (!done) pull(step,lever); }});
      };
      button.onclick=e=>{ if (e.detail===0) pull(step,lever); };
    });
  }
}
function pull(step,lever) {
  if (won || lost) return;
  if (playing) render();
  jolt(lever,step>0 ? "went-up" : "went-down");
  const to=round.at+step;
  if (to<board.lo || to>board.hi) {
    log("blocked",{step});
    return clunk();
  }
  noise(60,500,.4);
  ride(to,step);
}

/* ---------- przejazd: najpierw zasady, potem pokaz ---------- */
function ride(to,step) {
  const from=round.at, inside=round.in, trip=LIFT.stop(board,round,to);
  Object.assign(round,trip.next);
  round.rides++;
  scene.querySelector(".lead")?.remove();
  if (trip.wrong) round.slips++;
  for (const list of [round.seen,round.lit]) if (!list.includes(to)) list.push(to);
  tip=undefined;
  won=LIFT.done(round);
  lost=!won && board.power>0 && !round.left;
  if (!awake) wake();
  log("ride",{from,to,...(step ? {step} : {}),off:trip.off.length,on:trip.on.length,wrong:trip.wrong,left:round.left});
  if (lost) fail();
  // Wygraną zapisuje dopiero finish(). Zamknięcie gry w tej chwili cofa jeden przejazd, nie planszę.
  if (!won) KB.save(state);
  show(trip,from,inside);
}
async function show({off,on,wrong},from,inside) {
  const to=round.at, run=++turn, live=()=>run===turn;
  playing=true;
  for (const i of [...off,...on]) board.guests[i].away=true;
  // Wysiadający jadą jeszcze w kabinie, choć zasady już ich wysadziły.
  const ridden=()=>inside.forEach((i,row)=>{
    const n=inside.length, w=width(), gap=Math.min((q.cabW-10)/n,w*1.55);
    sit(i,{x:q.cx+(row-(n-1)/2)*gap-w/2,y:q.y(spot)-8-q.guestH,s:1});
  });
  floors.get(from)?.classList.remove("open");
  const start=spot, far=Math.abs(to-start), ms=board.pull ? 260+Math.min(620,far*70) : 90+Math.min(160,far*260);
  let last=Math.round(start), before=start;
  pan();
  const arrived=await tween(ms,t=>{
    place(start+(to-start)*soft(t));
    ridden();
    hum(Math.abs(spot-before)*60);
    before=spot;
    if (board.pull && Math.round(spot)!==last) {
      last=Math.round(spot);
      tick();
    }
  });
  if (!arrived) return;
  hum(0);
  aim=to;
  supply();
  dress(to);
  paintMini();
  noise(160,900,.12);
  bell(to);
  clearTimeout(talk);
  talk=setTimeout(()=>{
    if (round.at!==to) return;
    // Dlaczego ubyło więcej ogniw niż pięter, lektor tłumaczy przy pierwszym otwarciu na darmo.
    const costly=wrong && !!cells && !warned;
    warned ||= costly;
    say(costly ? [numeral(to),"power"] : [numeral(to)]);
  },board.pull ? 260 : 120);
  await wait(190);
  if (!live()) return;
  if (wrong) {
    // Pasażer patrzy na numer i kręci głową. Otwarcie drzwi na darmo zjada jedno ogniwo.
    for (const i of round.in) {
      mood(i,"no");
      jolt(board.guests[i].el,"nope");
    }
    if (!round.in.length) jolt(parts.cabin,"nope");
    tone(330,130,.09,{to:262,type:"triangle"});
    tone(262,190,.09,{to:196,type:"triangle",after:150});
    if (cells) {
      const cell=cells[round.left];
      if (cell) jolt(cell,"pop");
      noise(70,3200,.2,60);
    }
    await wait(620);
    if (!live()) return;
    for (const i of round.in) mood(i,"calm");
  }
  const moves=off.map((i,k)=>{
    const {x,y}=board.guests[i].el.getBoundingClientRect(), home=house.getBoundingClientRect();
    return wait(k*150).then(()=>{
      if (!live()) return;
      mood(i,"glad");
      tone(660+k*90,120,.07,{to:880+k*90,type:"triangle"});
      return walk(i,{x:x-home.x,y:y-home.y,s:1});
    });
  });
  await Promise.all(moves);
  if (!live()) return;
  for (const i of off) board.guests[i].away=false;
  if (on.length) {
    const places=on.map(i=>{
      const {x,y}=board.guests[i].el.getBoundingClientRect(), home=house.getBoundingClientRect();
      return {x:x-home.x,y:y-home.y,s:1};
    });
    await Promise.all(on.map((i,k)=>wait(k*150).then(()=>{
      if (!live()) return;
      noise(40,600,.2);
      return walk(i,places[k]);
    })));
    if (!live()) return;
    for (const i of on) board.guests[i].away=false;
  }
  await tween(140,()=>round.in.forEach(i=>sit(i)));
  if (!live()) return;
  if (won) {
    await wait(260);
    if (live()) finish();
  } else if (lost) blackout();
  else render();
}

// Przycisk wciśnięty albo telefon obrócony w trakcie pokazu przeskakuje na jego koniec, żeby wygrana nie zginęła.
function settle() {
  clearTimeout(talk);
  if (won && $("win").hidden) finish();
  else if (lost) start(board.id,{again:true});
  else if (playing) render();
}

/* ---------- koniec prądu ---------- */
function fail() {
  round.falls++;
  const attempt={level:board.id,success:false,mistakes:slips(),timeSec:seconds(),hints:KidsHints.finish(state,board.id,spent(),false)};
  flow.record(attempt);
  KB.logLevel(board.id,false,attempt.mistakes,attempt.hints,round.rides,attempt.timeSec);
}
async function blackout() {
  const run=turn;
  supply();
  scene.classList.add("dark");
  tone(300,900,.1,{to:55,type:"sawtooth"});
  for (const i of round.in) mood(i,"no");
  await wait(500);
  if (run!==turn) return;
  await glide(board.lo,900+60*(spot-board.lo));
  if (run!==turn) return;
  clunk();
  await wait(500);
  if (run===turn) start(board.id,{again:true});
}

/* ---------- wygrana ---------- */
function finish() {
  const {rides}=round, timeSec=seconds(), mistakes=slips(), id=board.id, at=route.indexOf(id);
  const hints=KidsHints.finish(state,id,spent(),true);
  const quick=flow.record({level:at+1,success:true,mistakes,hints,timeSec}).level>at+2;
  const last=!state.solved.includes(id) && route.every(other=>other===id || state.solved.includes(other));
  if (!state.solved.includes(id)) state.solved.push(id);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tego samego domu.
  const ahead=course.next(id);
  if (quick && state.skipped && route.indexOf(ahead)>at && boardOf.get(ahead).house===board.house && !boardOf.get(ahead).tell) {
    state.skipped.push(ahead);
    log("skip",{skipped:ahead});
  }
  state.curLevel=last ? route[0] : following();
  delete state.round;
  KB.save(state);
  KB.logLevel(id,true,mistakes,hints,rides,timeSec);
  KB.report(state.solved.length,state.solved.length===BOARDS.length);
  // Cały dom się budzi: światła i numery zapalają się od dołu do góry.
  round.seen=round.lit=Array.from({length:board.hi-board.lo+1},(_,i)=>board.lo+i);
  scene.classList.add("done");
  render();
  $("prize").replaceChildren(...board.guests.map(({el})=>ART.sheet(46,40,60,p=>ART.head(p,el.dataset.kind,"glad"))));
  $("nextBtn").textContent=last ? "↺" : "▶";
  $("win").hidden=false;
  KidsLab.sfx("win");
}
function following() {
  if (course.next(board.id)===undefined && state.skipped) state.skipped=false;
  return course.next(board.id) ?? route[(route.indexOf(board.id)+1)%route.length];
}

/* ---------- plansza ---------- */
function start(id,{again=false}={}) {
  drag?.cancel();
  clearTimeout(talk);
  const opening=!board, other=board?.id!==id;
  board=boardOf.get(id) ?? BOARDS[0];
  state.curLevel=board.id;
  // Gra zamknięta w chwili, gdy zabrakło prądu, otwiera się już z nową próbą.
  const saved=state.round?.id===board.id ? state.round : undefined, dead=saved && board.power>0 && !saved.left;
  if (again || !saved || dead) {
    // Numery odkryte w poprzedniej próbie zostają zapalone.
    const old=dead ? saved : again && !won ? round : undefined;
    state.round={id:board.id,...LIFT.open(board),seen:old?.seen ?? [],lit:old?.lit ?? [],slips:old?.slips ?? 0,falls:old?.falls ?? 0,rides:0};
    for (const list of [state.round.seen,state.round.lit]) if (!list.includes(board.start)) list.push(board.start);
  }
  round=state.round;
  won=lost=false;
  tip=undefined;
  started=Date.now();
  $("win").hidden=true;
  $("picker").hidden=true;
  scene.classList.remove("done");
  if (other) {
    awake=false;
    clearTimeout(waker);
    waker=setTimeout(wake,WAKE_MS);
    build();
  } else render();
  KB.save(state);
  log("level_start",{step:stepOf(board.id),house:board.house+1,scored:!board.practice,practice:!!board.practice,reset:again});
  if (again) return;
  if (board.tell && KidsVoice.changedGoal(board.tell)) speak(board.tell);
  else if (KidsVoice.introduce("goal",board.id) || opening) speak("goal");
}
function wake() {
  awake=true;
  labels();
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=txt("pl-PL","en-US");
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=stepOf(board.id);
  $("intro").textContent=LINES[lang][intro()];
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  $("hintBtn").textContent="💡"+(MAX_HINTS-spent());
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",nextBtn:"next",prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel=LINES[lang][key];
  board.guests.forEach(guest=>{ guest.el.ariaLabel=cardWords(guest).map(key=>LINES[lang][key]).join(" "); });
  paintMini();
}

/* ---------- palec na kabinie ---------- */
function follow(ms) {
  const {y,grip}=hold, low=board.power ? Math.max(board.lo,round.at-round.left) : board.lo, high=board.power ? Math.min(board.hi,round.at+round.left) : board.hi;
  if (q.follow) {
    // Przy samym brzegu ekranu dom się przewija, tym szybciej, im bliżej brzegu jest palec.
    const mid=(q.top+q.bottom)/2, t=(y-mid)/((q.bottom-q.top)/2), push=Math.sign(t)*Math.max(0,Math.abs(t)-.68)/.32;
    if (!(push<0 && spot>=high) && !(push>0 && spot<=low)) cam=clamp(0,cam+push*ms*.5,q.tall-(q.bottom-q.top));
  }
  const free=q.at(y-grip-q.towerY+cam), pos=clamp(low,free,high), over=clamp(-3,free-pos,3);
  const before=Math.round(spot);
  place(pos+over*.06);
  if (Math.round(spot)!==before) tick();
  if (Math.abs(pos-aim)>.6) {
    const old=aim;
    aim=Math.round(pos);
    dress(old);
    dress(aim);
    supply(Math.abs(aim-round.at));
  }
  bank?.classList.toggle("strain",board.power>0 && Math.abs(over)>.6 && low!==high);
}
function steer(now) {
  if (!hold?.on) return;
  const before=spot, ms=clamp(1,now-hold.last,50);
  hold.last=now;
  follow(ms);
  hum(Math.abs(spot-before)/ms*1000);
  requestAnimationFrame(steer);
}
const under = (el,{x,y},wideX=0,wideY=0) => {
  const box=el.getBoundingClientRect();
  return x>box.left-wideX && x<box.right+wideX && y>box.top-wideY && y<box.bottom+wideY;
};
function tell(i) {
  jolt(board.guests[i].el,"hop");
  log("card",{guest:i});
  say(cardWords(board.guests[i]));
}
// Stuknięta tabliczka mówi swój numer. Zakryta milczy.
function read(floor,plate) {
  jolt(plate,"hop");
  log("plate",{floor});
  say([numeral(floor)]);
}
scene.onpointerdown=e=>{
  if (!e.isPrimary || e.button || won || lost || e.target.closest("button")) return;
  // Liczy się to, co było pod palcem, zanim przerwany pokaz przeskoczył na koniec.
  const at={x:e.clientX,y:e.clientY}, grabbed=!board.pull && under(parts.cabin,at,16,24);
  const guest=board.guests.findIndex(({el,tag},i)=>!round.home.includes(i) && (under(el,at) || !!tag && under(tag,at)));
  const [floor,plate]=[...floors].map(([f,el])=>[f,el.querySelector(".plate")]).find(([f,el])=>known(f) && under(el,at)) || [];
  if (playing) render();
  drag=KidsSafeDrag.begin(e,{captureEl:scene,
    onMove(m,{moved}) {
      if (!moved) return;
      if (!grabbed) return invite();
      if (!hold) {
        hold={on:true,y:m.clientY,grip:e.clientY-(q.towerY-cam+q.y(round.at)),last:performance.now()};
        dress(round.at);
        noise(120,700,.12);
        requestAnimationFrame(steer);
      }
      hold.y=m.clientY;
    },
    onEnd() {
      drag=undefined;
      if (hold) return release();
      if (guest>=0) return tell(guest);
      if (plate) return read(floor,plate);
      clunk();
      invite();
    },
    onCancel() {
      drag=undefined;
      if (hold) render();
    }
  });
};
function release() {
  follow(0);
  const to=aim;
  hold=undefined;
  bank?.classList.remove("strain");
  for (const f of [round.at,to]) dress(f);
  if (to!==round.at) return ride(to);
  playing=true;
  turn++;
  Promise.all([glide(to,120),pan()]).then(([done])=>{ if (done) render(); });
}
// Strzałki przy kabinie przypominają, że to ją się przesuwa.
function invite() {
  if (board.pull) return document.querySelectorAll(".lever").forEach(el=>jolt(el,"call"));
  jolt(parts.cabin,"nudge");
  jolt(parts.back,"nudge");
}
/* ---------- podpowiedzi: solver patrzy z bieżącego miejsca kabiny ---------- */
$("hintBtn").onclick=()=>{
  if (hold || won || lost) return;
  if (playing) render();
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    return jolt($("hintBtn"),"nope");
  }
  const best=LIFT.plan(board,round);
  if (!best) {
    jolt($("resetBtn"),"hop");
    return speak("empty");
  }
  // Pierwszy postój, na którym ktoś wysiądzie albo wsiądzie.
  let next=round, who, goal;
  for (const move of best.path) {
    goal=board.pull ? next.at+move : move;
    const trip=LIFT.stop({...board,power:0},next,goal);
    who=trip.off[0] ?? trip.on[0];
    if (who!==undefined) break;
    next=trip.next;
  }
  const before=tip, beside=[goal-1,goal+1].filter(f=>f>=board.lo && f<=board.hi), blank=!known(goal) && !beside.some(known);
  let line="who";
  if (board.pull) {
    // Najpierw miejsce na małym domu, dopiero potem dźwignia i kierunek.
    tip={who,flag:goal,...(before?.flag===goal ? {step:best.path[0]} : {})};
    line=tip.step ? "lever" : "flag";
  } else if (blank) {
    // Zapala się numer sąsiada, raz spod celu, raz znad celu. W którą stronę ten jeden krok, trzeba pomyśleć.
    tip={near:beside[board.id%beside.length]};
    round.seen.push(tip.near);
    line="near";
  } else tip={who,...(before?.who===who ? {way:Math.sign(goal-round.at)} : {})};
  state.hintsUsedByLevel[board.id]=spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent(),kind:line});
  render();
  if (tip.near!==undefined && floors.has(tip.near)) jolt(floors.get(tip.near).querySelector(".plate"),"hop");
  speak(line);
};
function showTip() {
  board.guests.forEach(({el},i)=>el.classList.toggle("tip",tip?.who===i));
  parts.cabin.dataset.way=tip?.way ?? 0;
  scene.querySelectorAll(".pull").forEach(el=>el.classList.toggle("tip",+el.dataset.step===tip?.step));
}

/* ---------- przyciski ---------- */
$("resetBtn").onclick=()=>{
  if (hold) return;
  if (lost) return settle();
  settle();
  if (!won && round.rides) fail();
  log("reset");
  start(board.id,{again:true});
};
$("nextBtn").onclick=()=>start(state.curLevel);
$("btnLang").onclick=()=>{
  if (hold) return;
  settle();
  lang=state.lang=txt("en","pl");
  KB.save(state);
  labels();
  speak("goal");
};

/* ---------- wybór planszy: ulica domów, każda plansza to okno ---------- */
let page=0;
function showHouse(n) {
  page=n;
  const s=HOUSE.STYLES[n], rows=HOUSES[n].rows, wide=innerWidth>innerHeight;
  const across=wide ? Math.min(10,Math.max(6,Math.ceil(rows.length/3))) : rows.length>12 ? 5 : 4, w=Math.min($("picker").clientWidth-(wide ? 110 : 44),across*58+26), h=wide ? 40 : 58;
  $("street").replaceChildren(...HOUSE.STYLES.map((style,i)=>{
    const high=(i===n ? 38 : 28)*(innerWidth<400 ? .78 : 1), icon=ART.sheet(high*.71,high,28,p=>{
      p(`M3 11h14v16H3z`,style.wall,{depth:.5});
      p(`M1 12L10 2l9 10z`,style.roof,{depth:.5});
      p.flat("M6 15h3v3H6zM11 15h3v3h-3zM6 21h3v3H6zM11 21h3v3h-3z","#ffe9a0");
    });
    icon.classList.toggle("here",i===n);
    return icon;
  }));
  $("prev").disabled=n===0;
  $("more").disabled=n===HOUSES.length-1;
  const front=$("front");
  front.replaceChildren();
  front.style.width=w+"px";
  // Zapas na komin i szyld nad dachem oraz na okapy po bokach.
  put(front,"",{marginLeft:-12},ART.sheet(w+24,h+HOUSE.AIR,h+HOUSE.AIR,p=>{
    p.g.translate(12,HOUSE.AIR);
    HOUSE.ROOFS[s.top](p,w,h,s);
  }));
  const body=put(front,"wall");
  body.style.setProperty("--n",across);
  body.style.background=s.wall;
  const deep=Math.ceil(rows.length/across)*58+20;
  put(body,"brick",{},ART.sheet(w,deep,deep,p=>HOUSE.PATTERN[s.art](p,0,0,w,deep,s.joint)));
  for (const [id] of rows) {
    const button=put(body,"window",{},"button");
    button.textContent=stepOf(id);
    button.classList.toggle("won",state.solved.includes(id));
    button.classList.toggle("here",id===board.id);
    button.onclick=()=>{
      // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
      if (id===board.id && !won) return $("closeBtn").click();
      log("level_pick",{to:id});
      start(id);
    };
  }
  $("picker").hidden=false;
}
$("lvlLabel").onclick=()=>{
  if (hold) return;
  settle();
  $("picker").hidden=false;
  showHouse(board.house);
};
$("prev").onclick=()=>showHouse(page-1);
$("more").onclick=()=>showHouse(page+1);
$("closeBtn").onclick=()=>{ $("picker").hidden=true; };

/* ---------- pomoc ---------- */
$("helpBtn").onclick=()=>{
  if (hold) return;
  settle();
  log("help_open");
  const icon=draw=>ART.sheet(52,46,46,draw);
  const guest=html=>{
    const el=document.createElement("span");
    el.className="sample";
    el.innerHTML=html;
    return el;
  };
  const face=icon(p=>{ p.g.translate(4,2); p.g.scale(.62,.62); ART.head(p,"bear","calm"); });
  const cell=icon(p=>{ for (let i=0;i<3;i++) p(ART.R(7+i*14,8,11,30,3),i<2 ? "#5fcb7d" : "#e8e0d2"); });
  const levers=icon(p=>{ p(ART.R(9,2,34,42,8),"#cfd8e2"); p(ART.R(23,8,6,30,3),"#2a2946",{depth:0}); p(ART.O(26,18,10),"#e2574c"); });
  const weight=icon(p=>{ p(ART.O(26,12,9),"#e2574c"); p.line("M17 12V40M35 12V24",ART.INK,2); p(ART.R(9,28,16,14,3),style.cab); p(ART.R(31,22,8,20,2),"#6f7a90"); });
  $("legend").replaceChildren(...[
    [face,"card"],[cell,"power"],[guest(ARROW["^"]+"3"),"steps"],[guest("4<i>•</i>8"),"middle"],[levers,"pull"],[weight,"weight"],
    [String(stepOf(board.id)),"level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],["▶","next"]
  ].map(([picture,key])=>{
    const button=document.createElement("button");
    button.append(picture);
    button.ariaLabel=LINES[lang][key];
    button.onclick=()=>speak(key);
    return button;
  }));
  $("helpOverlay").hidden=false;
  speak(intro());
};
$("vSpeakBtn").onclick=()=>speak(intro());
$("vPlayBtn").onclick=()=>{
  KB.stopSpeak();
  $("helpOverlay").hidden=true;
  log("intro_close");
};

// Mruganie: raz na jakiś czas jeden z czekających.
setInterval(()=>{
  const calm=board.guests.filter(({el})=>el.dataset.mood==="calm"), guest=calm[Math.floor(Math.random()*calm.length)];
  if (!guest || document.hidden) return;
  guest.el.dataset.mood="blink";
  setTimeout(()=>{ if (guest.el.dataset.mood==="blink") guest.el.dataset.mood="calm"; },140);
},2300);

new ResizeObserver(()=>{
  if (q.W===scene.clientWidth && q.H===scene.clientHeight) return;
  HOUSE.forget();
  build();
  settle();
}).observe(scene);

start(course.gap ?? state.curLevel ?? route[0]);
