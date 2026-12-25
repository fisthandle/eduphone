"use strict";
// Stanowisko z góry: jedna kość wystaje, trzeba wykopać czaszkę małą liczbą łopat. Folia albo karta pokazuje cały szkielet na takiej samej siatce.
// Ryciny (domena publiczna, oczyszczone i ujednolicone, jedna barwa kości):
// - dinozaury: O. C. Marsh, „The Dinosaurs of North America”, 1896, archive.org/details/dinosaursofnort00mars, Commons „No restrictions”
// - koń: „A compend of equine anatomy and physiology BHL21267457.jpg”, rys. W. R. Ballou, Public domain
// - ptak (kukułka): „Cuculus canorus - skeleton - Print - Iconographia Zoologica … UBA01 IZ18800215.png”, Public domain
// - żaba: „Rana skeleton.png”, G. A. Boulenger, 1890, Public domain
// - ryba (tilapia): „The fishes of the Nile (Pl. XCIV) (6961629731).jpg”, G. A. Boulenger, 1907, lit. J. Green, Public domain

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 20000, HUD = 58, EDGE = 7;
const BOARDS = CHAPTERS.flatMap((rows,chapter)=>rows.map(text=>[text,chapter])).map(([text,chapter],i)=>DIG.board(text,i+1,chapter));
const KINDS = Object.keys(ANIMALS), stepOf = id => PATH.indexOf(id)+1;
const clamp = (low,x,high) => Math.max(low,Math.min(high,x));

const state = KB.load();
state.done ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const course = KidsCourse.track(state,PATH,()=>state.done.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
let lang = state.lang==="en" ? "en" : "pl";
let board, run, started, awake, waker, won, drag, pending=0, cards=[], timers=[];
let geo, unit, dpr, soil, shown=new Map(), grains=[], ticking=false, ready=false;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const later = (ms,job) => { timers.push(setTimeout(job,ms)); };
const found = site => run.digs.includes(site.skull);
const left = () => board.shovels-run.used;
// Którego szkieletu dotyczą podpowiedzi: pierwszego bez czaszki.
const wanted = () => board.sites.find(site=>!found(site)) ?? board.sites[0];
// Szkielet, którego czaszkę wykopano na końcu. Ten przedstawia się dopiero, gdy wstaje.
const latest = () => siteOf(run.digs.findLast(field=>siteOf(field)?.skull===field));

/* ---------- dźwięk: piasek, pędzel, kość, folia ---------- */
let audio, hiss;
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
    gain.gain.linearRampToValueAtTime(volume,from+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    wave.connect(gain).connect(a.destination);
    wave.start(from);
    wave.stop(end+.02);
  });
}
function noise(ms,pitch,volume,{after=0,to=pitch,wide=1,soft=.01}={}) {
  sound((a,now)=>{
    if (!hiss) {
      hiss=a.createBuffer(1,a.sampleRate,a.sampleRate);
      const wave=hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i]=Math.random()*2-1;
    }
    const from=now+after/1000, end=from+ms/1000, source=a.createBufferSource(), band=a.createBiquadFilter(), gain=a.createGain();
    source.buffer=hiss;
    source.loop=true;
    band.type="bandpass";
    band.Q.value=wide;
    band.frequency.setValueAtTime(pitch,from);
    band.frequency.exponentialRampToValueAtTime(to,end);
    gain.gain.setValueAtTime(.0001,from);
    gain.gain.linearRampToValueAtTime(volume,from+soft);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    source.connect(band).connect(gain).connect(a.destination);
    source.start(from,Math.random()*.5);
    source.stop(end);
  });
}
const SOUND = {
  shovel() { noise(190,2600,.34,{after:240,to:900,wide:.8}); noise(120,420,.4,{after:300}); noise(260,3800,.12,{after:470,to:2200}); },
  brush() { for (const after of [0,150,300]) noise(130,5200,.07,{after,to:3600,wide:.6,soft:.05}); },
  bone(after=0) { tone(1180,70,.16,{after,to:900,type:"triangle"}); tone(2350,38,.07,{after}); noise(24,1900,.2,{after}); },
  empty() { noise(130,190,.55); tone(120,120,.1,{to:70}); },
  film() { for (let i=0;i<5;i++) noise(26+i*7,3100+i*900,.09,{after:i*31,wide:2}); },
  paper() { noise(120,1700,.12,{to:900,wide:.7,soft:.03}); },
  metal(after=0) { tone(2150,150,.05,{after}); tone(3420,90,.03,{after}); noise(40,900,.14,{after}); },
  clink() { [0,110,230].slice(0,board.shovels).forEach(SOUND.metal); },
  wood() { noise(45,320,.3); tone(210,60,.08,{to:150}); },
  pour() { noise(900,3200,.1,{to:1500,wide:.5,soft:.12}); }
};

/* ---------- układ ekranu ---------- */
const put = (el,x,y) => { el.style.translate=`${x.toFixed(1)}px ${y.toFixed(1)}px`; };
const box = (el,{x,y,w,h}) => { put(el,x,y); el.style.width=w+"px"; el.style.height=h+"px"; };
function make(name,tag="i") { const el=document.createElement(tag); el.className=name; return el; }
function jolt(el,name) { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); }

function layout() {
  const W=innerWidth, H=innerHeight, wide=W>H, rack=wide ? 60 : 56;
  unit=Math.floor(wide ? Math.min((H-2*EDGE)/6,(W-HUD-6-rack-300)/6) : Math.min((W-2*EDGE+2)/6,(H-HUD-rack-230)/6));
  const side=6*unit;
  if (wide) {
    const x=HUD+EDGE+4, y=Math.round((H-side)/2), end=x+side+EDGE;
    geo={wide,x,y,side,rack:{x:end,y,w:rack,h:side},dock:{x:end+rack+4,y:8,w:W-end-rack-12,h:H-16}};
  } else {
    const x=Math.round((W-side)/2), y=HUD+EDGE-1, end=y+side+EDGE;
    geo={wide,x,y,side,rack:{x:8,y:end,w:W-16,h:rack},dock:{x:6,y:end+rack+2,w:W-12,h:H-end-rack-10}};
  }
  dpr=Math.min(3,devicePixelRatio || 1);
  for (const id of ["ground","dust"]) {
    const el=$(id), pad=id==="dust" ? 60 : EDGE;
    el.width=(side+2*pad)*dpr;
    el.height=(side+2*pad)*dpr;
    box(el,{x:geo.x-pad,y:geo.y-pad,w:side+2*pad,h:side+2*pad});
  }
}
// Pole pod palcem albo nic, gdy palec jest poza stanowiskiem.
function fieldAt(x,y) {
  const c=Math.floor((x-geo.x)/unit), r=Math.floor((y-geo.y)/unit);
  return c<0 || r<0 || c>5 || r>5 ? undefined : r*6+c;
}
const middle = field => [geo.x+(field%6+.5)*unit,geo.y+(Math.floor(field/6)+.5)*unit];

/* ---------- piasek i dołki ---------- */
const siteOf = field => board.sites.find(site=>site.cells.has(field));
const variant = field => (field*7+board.id*5)%ART.PITS;
// shown: pole → {from, chip}; from to chwila odsłonięcia, a 0 znaczy „dawno”.
function open(field,from=0) {
  if (shown.has(field)) return;
  const site=siteOf(field), px=unit*dpr;
  shown.set(field,{from,chip:ready && site && ART.chip(site,site.cells.get(field),px,variant(field))});
}
const DIG_MS = 1000;
function paint(now=performance.now()) {
  if (!ready) return false;
  const c=$("ground").getContext("2d"), px=unit*dpr, edge=EDGE*dpr;
  let moving=false;
  c.setTransform(1,0,0,1,0,0);
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  c.drawImage(soil,0,0);
  for (const [field,{from,chip}] of [...shown].sort((a,b)=>a[0]-b[0])) {
    const t=from ? clamp(0,(now-from)/DIG_MS,1) : 1, x=edge+field%6*px, y=edge+Math.floor(field/6)*px;
    if (t<1) moving=true;
    if (t<.3) continue;
    const grow=clamp(0,(t-.3)/.16,1), size=.62+.38*grow;
    c.globalAlpha=grow;
    ART.pit(c,x+(1-size)*px/2,y+(1-size)*px/2,size*px,variant(field));
    c.globalAlpha=1;
    if (!chip || t<.5 || chip.away) continue;
    // Pędzel idzie z lewej na prawą i zostawia za sobą odsłoniętą kość.
    c.save();
    c.beginPath();
    c.rect(x-.1*px,y-.1*px,1.2*px*clamp(0,(t-.5)/.4,1),1.2*px);
    c.clip();
    c.drawImage(chip,x-.1*px,y-.1*px);
    c.restore();
  }
  ART.strings(c,px,edge,board.id);
  return moving;
}
// Garść piasku: spread mówi, jak daleko lecą ziarna, a drop, jak długo spadają.
function fling(x,y,many,spread,lift) {
  for (let i=0;i<many;i++) {
    const a=Math.random()*6.28, v=spread*(.3+Math.random());
    grains.push({x:x+(Math.random()-.5)*unit*.5,y:y+(Math.random()-.5)*unit*.3,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.5-lift*Math.random(),
      size:1+Math.random()*2.4,life:1,tint:["#f1d6a1","#d9b377","#b98d52","#8c6235"][i%4]});
  }
  tick();
}
let last=0;
function tick() {
  if (ticking) return;
  ticking=true;
  last=performance.now();
  requestAnimationFrame(frame);
}
function frame(now) {
  const step=Math.min(40,now-last)/1000, c=$("dust").getContext("2d"), moving=paint(now);
  last=now;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,geo.side+120,geo.side+120);
  grains=grains.filter(g=>(g.life-=step*1.5)>0);
  for (const g of grains) {
    g.vy+=520*step; g.x+=g.vx*step; g.y+=g.vy*step;
    c.globalAlpha=Math.min(1,g.life*2);
    c.fillStyle=g.tint;
    c.fillRect(g.x-geo.x+60,g.y-geo.y+60,g.size,g.size);
  }
  c.globalAlpha=1;
  if (moving || grains.length) requestAnimationFrame(frame);
  else ticking=false;
}

/* ---------- łopaty i miejsca na czaszki ---------- */
function drawRack() {
  const {x,y,w,h}=geo.rack, many=board.shovels, sites=board.sites.length;
  box($("rack"),geo.rack);
  $("rack").replaceChildren(
    ...Array.from({length:many},(_,i)=>{
      const el=make("spade"+(i<left() ? "" : " used")), at=[geo.wide ? w/2 : 46+i*62,geo.wide ? 54+i*Math.min(84,(h-sites*62-102)/(many-1)) : h/2];
      el.style.rotate=geo.wide ? "14deg" : "64deg";
      put(el,...at);
      el.onpointerdown=ev=>carry(ev,el,at);
      return el;
    }),
    ...board.sites.map((site,i)=>{
      const el=make("niche"+(found(site) ? " found" : "")), mark=ready && found(site) ? ART.skull(site.kind,84) : ready && ART.skull(board.cards.length>1 ? "cerato" : site.kind,84,"shade");
      if (mark) el.append(mark);
      put(el,geo.wide ? w/2 : w-30-(sites-1-i)*60,geo.wide ? h-32-(sites-1-i)*62 : h/2);
      el.onpointerdown=ev=>poke(ev,()=>{ SOUND.bone(); jolt(el,"wag"); tell(found(site) ? site.kind : "skull"); });
      return el;
    }));
}
function drawShovels() {
  [...$("rack").querySelectorAll(".spade")].forEach((el,i)=>el.classList.toggle("used",i>=left()));
}
const tell = key => { if (KidsVoice.remind(key)) speak(key); };
function poke(ev,job) {
  if (!drag) drag=KidsSafeDrag.begin(ev,{onEnd(){ drag=null; job(); },onCancel(){ drag=null; }});
}
// Łopatę można też wziąć w palce i zanieść na pole. Kopie tam, gdzie dotyka czubkiem.
function carry(ev,el,at) {
  if (won || drag) return;
  const {x,y}=geo.rack, lying=el.style.rotate;
  const back = () => { drag=null; el.style.rotate=lying; put(el,...at); $("rack").classList.remove("carried"); };
  drag=KidsSafeDrag.begin(ev,{captureEl:el,
    onMove(m,{moved}) {
      if (!moved) return;
      $("hand").hidden=true;
      $("rack").classList.add("carried");
      el.style.rotate="20deg";
      put(el,m.clientX-x+15,m.clientY-y-42);
    },
    onEnd(m,{moved}) {
      back();
      if (moved && fieldAt(m.clientX,m.clientY)!==undefined) touch(m.clientX,m.clientY,[m.clientX,m.clientY]);
      else { SOUND.metal(); jolt(el,"wag"); if (!moved) tell("spade"); }
    },
    onCancel:back
  });
}
$("dock").onpointerdown=ev=>poke(ev,()=>board.hang ? SOUND.paper() : SOUND.wood());

/* ---------- karty: folie na stole albo papier na sznurku ---------- */
// Miejsca kart w doku. Z dwóch układów wygrywa ten, w którym karty są większe.
function homes() {
  const {x,y,w,h}=geo.dock, n=cards.length, top=board.hang ? 20 : 0, pad=board.hang ? 6 : 13;
  const fit = (cols,rows) => {
    const cw=w/cols, ch=h/rows;
    return cards.map((card,i)=>{
      const [across,down]=DIG.size(card.kind,card.turn).map(side=>(side+2*ART.RIM)*unit);
      const short=i>=n-n%cols && n%cols ? (cols-n%cols)*cw/2 : 0, line=Math.floor(i/cols)*ch+top;
      const size=Math.min((cw-pad)/across,(ch-top-pad)/down,board.hang ? 1.05 : n===1 ? .97 : .9);
      // Folia leży na środku swojego miejsca, a karta wisi górnym brzegiem na sznurku.
      return {x:x+short+(i%cols+.5)*cw,y:y+line+(board.hang ? down*size : ch)/2,size,line};
    });
  };
  const plans=n===1 ? [fit(1,1)] : n===2 ? [fit(2,1),fit(1,2)] : [fit(2,2),fit(1,n)];
  return plans.sort((a,b)=>Math.min(...b.map(p=>p.size))-Math.min(...a.map(p=>p.size)))[0];
}
function drawCards() {
  cards.forEach(card=>card.el.remove());
  cards=board.cards.map((kind,i)=>{
    const {w,h}=ANIMALS[kind], saved=run.cards[i], el=make("sheet "+(board.hang ? "paper" : "foil"),"div");
    const card={kind,i,el,flip:saved.flip,turn:saved.turn,angle:saved.turn*90,spin:saved.flip*180,mid:saved.mid};
    el.style.width=(w+2*ART.RIM)*unit+"px";
    el.style.height=(h+2*ART.RIM)*unit+"px";
    el.style.marginLeft=-(w/2+ART.RIM)*unit+"px";
    el.style.marginTop=-(h/2+ART.RIM)*unit+"px";
    if (ready) el.append(ART.sheet(kind,unit*dpr,board.hang));
    if (board.hang) for (const at of [.24,.76]) { const pin=make("pin"); pin.style.left=at*100+"%"; el.append(pin); }
    el.onpointerdown=ev=>hold(ev,card);
    $("stage").insertBefore(el,$("flipGrip"));
    return card;
  });
  $("dock").className=board.hang ? "line" : "table";
  const {w}=geo.dock, lines=board.hang ? [...new Set(homes().map(({line})=>line))] : [];
  $("dock").innerHTML=`<svg>${lines.map(y=>`<path d="M0 ${y-9}Q${w/2} ${y+7} ${w} ${y-9}"/>`).join("")}</svg>`;
  box($("dock"),geo.dock);
  settle();
}
// Folia leży albo w doku (mid puste), albo na piasku; mid to jej środek w polach stanowiska.
function corner(card) {
  const [w,h]=DIG.size(card.kind,card.turn);
  return [clamp(0,Math.round(card.mid[0]-w/2),6-w),clamp(0,Math.round(card.mid[1]-h/2),6-h),w,h];
}
function settle() {
  const slots=homes();
  for (const card of cards) {
    if (card.held) continue;
    if (card.mid) {
      const [c,r,w,h]=corner(card);
      Object.assign(card,{x:geo.x+(c+w/2)*unit,y:geo.y+(r+h/2)*unit,size:1});
    } else if (card.big) Object.assign(card,{x:geo.dock.x+geo.dock.w/2,y:geo.dock.y+geo.dock.h/2,size:Math.min(1.05,(geo.dock.w-8)/((ANIMALS[card.kind].w+.32)*unit),(geo.dock.h-8)/((ANIMALS[card.kind].h+.32)*unit))});
    else Object.assign(card,slots[card.i]);
    show(card);
  }
  grips();
  light();
}
function show(card) {
  const {el}=card;
  put(el,card.x,card.y);
  el.style.rotate=card.angle+"deg";
  el.style.scale=card.size;
  el.style.transform=`perspective(1200px) rotateY(${card.spin}deg)`;
  el.classList.toggle("held",!!card.held);
  el.classList.toggle("near",!!card.big);
}
const mayFlip = () => !board.hang && board.chapter>0;
const mayTurn = () => !board.hang && [2,7].includes(board.chapter);
// Uchwyty siedzą na rogach folii po stronie ogona, żeby nigdy nie leżały na czaszce. Przy kilku foliach ma je tylko ta na piasku.
function grips(swing=0) {
  const card=cards[run.active], on=!!card && !card.held && !won && (cards.length<2 || !!card.mid);
  for (const [id,allowed,end] of [["flipGrip",mayFlip(),-1],["turnGrip",mayTurn(),1]]) {
    const el=$(id);
    el.hidden=!(on && allowed);
    if (el.hidden) continue;
    const {w,h,skull}=ANIMALS[card.kind], middling=skull[1]===(w-1)/2;
    const away=skull[1]<(w-1)/2 ? 1 : -1, a=(card.angle+swing)*Math.PI/180, k=unit*card.size;
    const px=(middling ? end : away)*(w/2+.1)*k*(card.flip ? -1 : 1), py=(middling ? 1 : end)*(h/2+.1)*k;
    const x=card.x+px*Math.cos(a)-py*Math.sin(a), y=card.y+px*Math.sin(a)+py*Math.cos(a);
    put(el,clamp(geo.wide ? geo.x+24 : 25,x,innerWidth-25),clamp(geo.wide ? 26 : geo.y+14,y,innerHeight-26));
  }
}
function remember(card) {
  Object.assign(run.cards[card.i],{flip:card.flip,turn:card.turn,mid:card.mid});
  KB.save(state);
}
function flipOver(card) {
  if (won) return;
  run.active=card.i;
  card.flip=1-card.flip;
  card.spin+=card.flip ? 180 : -180;
  SOUND.film();
  remember(card);
  log("flip",{card:card.kind,flip:card.flip});
  $("flipGrip").classList.remove("invite");
  settle();
}
function rotate(card,quarters) {
  if (won) return;
  if (quarters) {
    card.turn=((card.turn+quarters)%4+4)%4;
    card.angle+=quarters*90;
    SOUND.film();
    remember(card);
    log("turn",{card:card.kind,turn:card.turn});
    $("turnGrip").classList.remove("invite");
  }
  settle();
}
function hold(ev,card) {
  if (won || drag) return;
  const at=[ev.clientX,ev.clientY], gx=(ev.clientX-card.x)/card.size, gy=(ev.clientY-card.y)/card.size, before=card.mid;
  drag=KidsSafeDrag.begin(ev,{captureEl:card.el,
    onMove(m,{dx,dy,moved}) {
      if (!moved) return;
      if (board.hang) { put(card.el,card.x+clamp(-26,dx*.22,26),card.y+clamp(-16,dy*.22,22)); return; }
      if (!card.held) {
        card.held=true;
        card.size=1;
        run.active=card.i;
        $("hand").hidden=true;
        SOUND.film();
        // Na piasku leży najwyżej jedna folia, druga wraca na stół.
        for (const other of cards) if (other!==card && other.mid) { other.mid=null; remember(other); }
        settle();
      }
      card.x=m.clientX-gx;
      card.y=m.clientY-gy;
      show(card);
    },
    onEnd(m,{moved}) {
      drag=null;
      if (!moved) { settle(); tap(card,...at); return; }
      if (board.hang) { SOUND.paper(); settle(); return; }
      card.held=false;
      const x=(card.x-geo.x)/unit, y=(card.y-geo.y)/unit, off=geo.wide ? x>6.3 : y>6.3;
      card.mid=off ? null : [x,y];
      if (card.mid) { const [c,r,w,h]=corner(card); card.mid=[c+w/2,r+h/2]; }
      SOUND.film();
      remember(card);
      log("foil",{card:card.kind,at:card.mid && corner(card).slice(0,2),flip:card.flip,turn:card.turn});
      settle();
      invite();
    },
    onCancel() { drag=null; card.held=false; card.mid=before; settle(); }
  });
}
// Jedna karta z bliska albo wszystkie na swoich miejscach.
function look(card) {
  for (const other of cards) {
    other.big=other===card;
    other.el.classList.toggle("dim",!!card && other!==card);
  }
  settle();
}
function tap(card,x,y) {
  if (board.hang) {
    SOUND.paper();
    if (cards.length>1) {
      look(card.big ? undefined : card);
      log("look",{card:card.kind,big:card.big});
    } else jolt(card.el,"sway");
    return;
  }
  // Przez folię widać pole, więc dotknięcie folii na piasku kopie pod nią.
  if (card.mid) { touch(x,y); return; }
  run.active=card.i;
  if (mayFlip()) flipOver(card);
  else { SOUND.film(); jolt(card.el,"wag"); }
}
$("flipGrip").onpointerdown=ev=>{
  const card=cards[run.active];
  if (!card || drag) return;
  drag=KidsSafeDrag.begin(ev,{onEnd(){ drag=null; flipOver(card); },onCancel(){ drag=null; }});
};
$("turnGrip").onpointerdown=ev=>{
  const card=cards[run.active], grip=$("turnGrip");
  if (!card || drag) return;
  const angle = m => Math.atan2(m.clientY-card.y,m.clientX-card.x)*180/Math.PI, from=angle(ev);
  const swing = m => ((angle(m)-from+540)%360)-180;
  drag=KidsSafeDrag.begin(ev,{
    onMove(m,{moved}) {
      if (!moved) return;
      grip.classList.add("follow");
      card.el.style.transitionDuration="0s";
      card.el.style.rotate=card.angle+swing(m)+"deg";
      grips(swing(m));
    },
    onEnd(m,{moved}) {
      const by=swing(m);
      end();
      rotate(card,!moved ? 1 : Math.abs(by)<18 ? 0 : Math.round(by/90) || Math.sign(by));
    },
    onCancel() { end(); settle(); }
  });
  function end() { drag=null; grip.classList.remove("follow"); card.el.style.transitionDuration=""; }
};

/* ---------- kopanie ---------- */
$("ground").onpointerdown=ev=>{
  if (drag) return;
  drag=KidsSafeDrag.begin(ev,{
    onEnd(m,{moved}) {
      drag=null;
      if (!moved) touch(ev.clientX,ev.clientY);
      else if (!won) { noise(200,3400,.1,{to:1800,soft:.06}); fling(m.clientX,m.clientY,10,60,60); }
    },
    onCancel() { drag=null; }
  });
};
// from: skąd leci łopata; bez tego ze stojaka.
function touch(x,y,from) {
  if (won) { hurry(); return; }
  const field=fieldAt(x,y);
  if (field===undefined) { SOUND.wood(); return; }
  if (shown.has(field)) {
    // Odkryte pole odpowiada dźwiękiem, ale nie kosztuje łopaty.
    siteOf(field) ? SOUND.bone() : SOUND.empty();
    fling(...middle(field),6,40,50);
    log("knock",{field});
    return;
  }
  if (!left()) {
    noise(80,700,.12);
    jolt($("rack"),"wag");
    return;
  }
  dig(field,from);
}
function fly(id,src,frames,ms) {
  const el=make("tool","img");
  el.id=id;
  el.src=src;
  $("stage").append(el);
  el.animate(frames,{duration:ms,easing:"ease-in-out",fill:"both"});
  later(ms,()=>el.remove());
}
function dig(field,from) {
  const slot=$("rack").querySelectorAll(".spade")[left()-1].getBoundingClientRect(), [x,y]=middle(field), px = (a,b) => `${a.toFixed(1)}px ${b.toFixed(1)}px`;
  const site=siteOf(field), hit=site?.skull===field;
  from ??= [slot.left+slot.width/2,slot.bottom];
  run.digs.push(field);
  run.used++;
  pending++;
  KB.save(state);
  log("dig",{field,found:hit ? "skull" : site ? "bone" : "soil"});
  open(field,performance.now());
  drawShovels();
  $("hand").hidden=true;
  SOUND.shovel();
  fly("spade","lopata.webp",[
    {translate:px(...from),rotate:"30deg",opacity:.4},
    {translate:px(x+6,y-10),rotate:"-16deg",opacity:1,offset:.42},
    {translate:px(x-1,y+unit*.3),rotate:"-10deg",offset:.56},
    {translate:px(x-4,y+unit*.24),rotate:"26deg",offset:.74},
    {translate:px(x+unit*.4,y-unit*.3),rotate:"48deg",opacity:0}
  ],620);
  later(330,()=>fling(x,y,26,95,150));
  later(500,()=>{
    SOUND.brush();
    fly("brush","pedzel.webp",[
      {translate:px(x-unit*.42,y-unit*.1),rotate:"-24deg",opacity:0},
      {translate:px(x-unit*.4,y+unit*.2),rotate:"-22deg",opacity:1,offset:.14},
      {translate:px(x-unit*.1,y-unit*.12),rotate:"4deg",offset:.36},
      {translate:px(x+unit*.12,y+unit*.3),rotate:"-8deg",offset:.58},
      {translate:px(x+unit*.42,y+unit*.02),rotate:"24deg",opacity:1,offset:.86},
      {translate:px(x+unit*.6,y-unit*.3),rotate:"30deg",opacity:0}
    ],470);
  });
  later(900,()=>{ hit ? [0,120,210].forEach(SOUND.bone) : site ? SOUND.bone() : SOUND.empty(); });
  later(DIG_MS,()=>{
    pending--;
    if (hit) uncover(site);
    if (!pending) judge();
  });
}
function judge() {
  if (won) return;
  if (board.sites.every(found)) finish();
  else if (!left()) miss();
}
// Czaszka znaleziona: pędzel odsłania resztę tego szkieletu.
function uncover(site) {
  const now=performance.now(), order=[...site.cells.keys()].filter(field=>!shown.has(field));
  order.sort((a,b)=>reach(a,site.skull)-reach(b,site.skull)).forEach((field,i)=>open(field,now-240+i*55));
  tick();
  drawRack();
  if (board.sites.length<2) return;
  SOUND.brush();
  KidsLab.sfx("good");
  if (board.sites.every(found) && site===latest()) return;
  // Zostaje drugi szkielet: karty wracają na sznurek, a zapalona podpowiedź przechodzi na niego.
  look();
  speak(site.kind);
}
const reach = (a,b) => Math.hypot(a%6-b%6,Math.floor(a/6)-Math.floor(b/6));
// Łopaty się skończyły: dołki zostają, a do stojaka wraca komplet.
function miss() {
  run.lost+=run.used;
  run.used=0;
  run.tries++;
  awake=true;
  KB.save(state);
  KB.logLevel(board.id,false,run.lost,spent(),run.digs.length,seconds());
  drawShovels();
  SOUND.clink();
  labels();
  invite();
  // Gdy ostatnia łopata trafiła w pierwszą z dwóch czaszek, słychać już imię zwierzęcia i nic go nie urywa.
  if (latest()?.skull!==run.digs.at(-1) && KidsVoice.remind("again")) speak("again");
}

/* ---------- wygrana: szkielet wstaje ---------- */
let scene;
function finish() {
  won=true;
  const id=board.id, step=stepOf(id), hints=KidsHints.finish(state,id,spent(),true), timeSec=seconds(), mistakes=run.lost, moves=run.digs.length;
  const quick=flow.record({level:step,success:true,mistakes,hints,timeSec}).level>step+1;
  const first=!state.done.includes(id), end=first && PATH.every(other=>other===id || state.done.includes(other));
  if (first) state.done.push(id);
  // Po serii szybkich, samodzielnych wygranych omijamy jedną planszę z tego samego rozdziału, ale nie taką z nową zasadą.
  const ahead=course.next(id);
  if (quick && first && state.skipped && stepOf(ahead)>step && BOARDS[ahead-1].chapter===board.chapter && !cue(BOARDS[ahead-1])) {
    state.skipped.push(ahead);
    log("skip",{skipped:ahead});
  }
  // Gdy zostały już tylko ominięte, wracają i żadna następna nie znika.
  if (course.next(id)===undefined) state.skipped=false;
  state.level=end ? PATH[0] : course.next(id) ?? PATH[step%PATH.length];
  if (first) state.fresh=board.sites.map(site=>site.kind);
  delete state.run;
  KB.save(state);
  KB.logLevel(id,true,mistakes,hints,moves,timeSec);
  KB.report(state.done.length,state.done.length===BOARDS.length);
  $("nextBtn").textContent=end ? "↺" : "▶";
  $("hintBtn").disabled=true;
  $("hand").hidden=true;
  labels();
  grips();
  light();
  scene={first};
  later(780,rise);
  later(900,()=>speak(latest().kind));
  later(2700,award);
}
function rise() {
  if (scene.up) return;
  scene.up=true;
  const many=board.sites.length, span=geo.side, place=many>1 ? .47 : .94;
  SOUND.pour();
  $("stage").classList.add("risen");
  for (const [i,site] of board.sites.entries()) {
    const {w,h}=ANIMALS[site.kind], el=ART.canvas(w*unit*dpr,h*unit*dpr), c=el.getContext("2d"), [cols,rows]=DIG.size(site.kind,site.turn);
    if (!ready) continue;
    c.drawImage(ART.image(site.kind),0,0,el.width,el.height);
    el.className="beast";
    Object.assign(el.style,{width:w*unit+"px",height:h*unit+"px",marginLeft:-w*unit/2+"px",marginTop:-h*unit/2+"px"});
    $("stage").append(el);
    for (const field of site.cells.keys()) { const spot=shown.get(field); if (spot?.chip) spot.chip.away=true; }
    const x=geo.x+(site.col+cols/2)*unit, y=geo.y+(site.row+rows/2)*unit, size=Math.min(span*.96/(w*unit),span*place/(h*unit));
    const turn=site.turn>2 ? -90 : site.turn*90, there=[geo.x+span/2,geo.y+span*(many>1 ? .25+.5*i : .5)];
    el.animate([
      {translate:`${x}px ${y}px`,rotate:turn+"deg",scale:site.flip ? "-1 1" : "1 1",easing:"ease-in"},
      {translate:`${x-3}px ${y-9}px`,rotate:turn-2+"deg",scale:site.flip ? "-1.05 1.05" : "1.05 1.05",offset:.18},
      {translate:`${x+3}px ${y-11}px`,rotate:turn+2+"deg",scale:site.flip ? "-1.05 1.05" : "1.05 1.05",offset:.32,easing:"cubic-bezier(.3,.1,.3,1.25)"},
      {translate:`${there[0]}px ${there[1]}px`,rotate:"0deg",scale:`${size} ${size}`}
    ],{duration:1250,fill:"both"});
    for (let k=0;k<4;k++) later(k*110,()=>fling(x,y,34,cols*unit*.9,60));
    fields(site);
  }
  tick();
  later(1250,()=>[0,130].forEach(SOUND.bone));
}
const fields = site => { for (const field of site.cells.keys()) open(field); };
function award() {
  if (scene.done) return;
  scene.done=true;
  // Kawałek po kawałku: w muzeum przybyła jedna część każdego znalezionego gatunku.
  if (ready) $("prize").replaceChildren(...board.sites.map(({kind})=>{
    const have=owned(kind), el=make("stand","span");
    el.append(ART.exhibit(kind,64,{have:new Set(have),gold:scene.first ? have.at(-1) : ""}));
    return el;
  }));
  $("win").hidden=false;
  KidsLab.sfx("win");
}
// Dotknięcie w czasie wstawania przyspiesza przejście do nagrody.
function hurry() {
  if (!scene || scene.done) return;
  if (!scene.up) rise();
  award();
}
// Części, które już stoją w muzeum: jedna za każdą rozwiązaną planszę z tym gatunkiem.
function owned(kind) {
  const finds=state.done.reduce((sum,id)=>sum+(BOARDS[id-1]?.sites.filter(site=>site.kind===kind).length ?? 0),0);
  return ART.partsOf(kind).slice(0,finds);
}

/* ---------- podpowiedzi ---------- */
function light() {
  document.querySelectorAll(".lit").forEach(el=>el.remove());
  const site=wanted(), used=won ? 0 : spent(), rim=ART.RIM*unit, half=geo.side/2;
  const glow = (where,x,y) => {
    const el=make("lit");
    Object.assign(el.style,{left:x+"px",top:y+"px",width:unit+"px",height:unit+"px"});
    where.append(el);
  };
  if (used>0) {
    glow(cards[board.cards.indexOf(site.kind)].el,rim+site.seen[1]*unit,rim+site.seen[0]*unit);
    // Przy dwóch szkieletach świeci też dołek, bo trzeba wiedzieć, o której kości mowa.
    const [x,y]=middle(site.start);
    if (board.sites.length>1) glow($("stage"),x-unit/2,y-unit/2);
  }
  box($("tarp"),{x:geo.x,y:geo.y,w:geo.side,h:geo.side});
  $("tarp").replaceChildren(...used>1 ? bare().map(([x,y,w,h])=>{
    const el=make("");
    box(el,{x:x*half,y:y*half,w:w*half,h:h*half});
    return el;
  }) : []);
}
// Pół stanowiska, w którym nie ma żadnej czaszki, w połówkach boku: połowa najdalsza od czaszek, a gdy leżą po przekątnej, dwie puste ćwiartki.
function bare() {
  const skulls=board.sites.map(({skull})=>[skull%6-2.5,Math.floor(skull/6)-2.5]);
  const [far,half]=[[1,0,1,2,([c])=>-c],[0,0,1,2,([c])=>c],[0,1,2,1,([,r])=>-r],[0,0,2,1,([,r])=>r]]
    .map(([x,y,w,h,away])=>[Math.min(...skulls.map(away)),[x,y,w,h]]).sort((a,b)=>b[0]-a[0])[0];
  if (far>0) return [half];
  return [[0,0,1,1],[1,0,1,1],[0,1,1,1],[1,1,1,1]].filter(([x,y])=>!skulls.some(([c,r])=>c>0===x>0 && r>0===y>0));
}
$("hintBtn").onclick=()=>{
  if (won) return;
  if (!awake) { log("hint_early"); return; }
  if (spent()>=MAX_HINTS) { log("hint_blocked"); return; }
  state.hintsUsedByLevel[board.id]=spent()+1;
  KB.save(state);
  log("hint",{used:spent()});
  const site=wanted(), card=cards[board.cards.indexOf(site.kind)];
  if (spent()===1) { run.active=card.i; if (board.hang && cards.length>1) look(card); }
  speak(spent()===1 ? "here" : "empty");
  labels();
  settle();
};

/* ---------- plansza ---------- */
// Nowa zasada na tej planszy; bez niej mówimy tylko cel.
function cue({id,chapter,sites,hang}) {
  const at=BOARDS.filter(b=>b.chapter===chapter && b.hang===hang && (chapter!==3 || b.sites[0].flip===sites[0].flip)).findIndex(b=>b.id===id);
  if (at>1) return "";
  return ["","flip","turn",sites[0].flip ? "mirror" : "hang","whose","side","two","two"][chapter];
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=txt("pl-PL","en-US");
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=stepOf(board.id);
  $("hintBtn").textContent="💡 "+(MAX_HINTS-spent());
  $("hintBtn").classList.toggle("asleep",!awake && spent()<MAX_HINTS);
  $("museumBtn").classList.toggle("fresh",!!state.fresh?.length);
  $("intro").textContent=LINES[lang].intro;
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  for (const [id,key] of Object.entries({
    lvlLabel:"level",museumBtn:"museum",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",nextBtn:"next",prev:"level",more:"level",
    closeBtn:"level",vSpeakBtn:"intro",flipGrip:"flipper",turnGrip:"turner",museumClose:"level",showPrev:"museum",showNext:"museum",showClose:"museum"
  })) $(id).ariaLabel=LINES[lang][key];
}
function draw() {
  if (!ready) return;
  soil=ART.sand(unit*dpr,EDGE*dpr,board.id);
  const dug=[...shown.keys()];
  shown.clear();
  dug.forEach(field=>open(field));
  paint();
}
function clear() {
  timers.forEach(clearTimeout);
  timers=[];
  pending=0;
  grains=[];
  scene=undefined;
  drag?.cancel();
  $("stage").classList.remove("risen");
  sweep();
}
const sweep = () => document.querySelectorAll("#stage .beast,#stage .tool").forEach(el=>el.remove());
// Cały ekran od nowa: po otwarciu planszy, wczytaniu rycin i obrocie telefonu.
function arrange() {
  layout();
  drawRack();
  drawCards();
  draw();
  invite();
}
function start(id,{reset=false}={}) {
  const opening=!board;
  clear();
  board=BOARDS[id-1] ?? BOARDS[0];
  state.level=board.id;
  if (reset || state.run?.id!==board.id) {
    // Zasypanie piaskiem po kopaniu to też zużyta próba, więc nie kasuje pomyłek.
    const lost=reset && !won && state.run ? state.run.lost+state.run.used : 0;
    state.run={id:board.id,digs:[],used:0,lost,tries:reset && state.run ? state.run.tries : 0,active:board.cards.length>1 ? -1 : 0,cards:board.cards.map(()=>({flip:0,turn:0,mid:null}))};
  }
  run=state.run;
  won=false;
  started=Date.now();
  if (!reset) {
    awake=run.tries>0;
    clearTimeout(waker);
    waker=setTimeout(()=>{ awake=true; if (!won) labels(); },WAKE_MS);
  }
  $("win").hidden=$("picker").hidden=true;
  $("hintBtn").disabled=false;
  shown.clear();
  // Zapis mógł się urwać między ostatnim kopnięciem a oceną.
  for (const field of [...board.sites.map(site=>site.start),...run.digs]) open(field);
  for (const site of board.sites) if (found(site)) fields(site);
  arrange();
  labels();
  KB.save(state);
  const practice=board.chapter===0 && board.shovels>2 && board.id>1;
  log("level_start",{step:stepOf(board.id),chapter:board.chapter+1,scored:!practice,practice,reset});
  if (run.digs.length && !reset) judge();
  if (reset) return;
  const rule=cue(board), goal=rule || (board.sites.length>1 ? "two" : "goal");
  if (opening) KidsStart.goal(LINES[lang][goal],lang);
  const early=KidsVoice.introduce(goal,board.id);
  if (KidsVoice.changedGoal(goal) || early) speak(goal);
}
// Zaproszenie bez słów: duch dłoni przenosi folię, a potem stuka w jej złotą czaszkę, gdziekolwiek folia leży. Przy nowej zasadzie pulsuje właściwy uchwyt.
// Wraca po drugim straconym komplecie łopat, gdy folia leży nieruszona: pokazuje sposób, zanim zapulsuje wyjście z planszy.
function invite() {
  const hand=$("hand"), card=cards[0], blind=run.tries>1 && !board.hang && cards.length<2 && !card.mid;
  hand.hidden=!blind && (board.id>2 || !!run.digs.length);
  hand.className=card.mid ? "knock" : "";
  hand.style.setProperty("--from",`${card.x}px ${card.y}px`);
  hand.style.setProperty("--to",`${geo.x+geo.side/2}px ${geo.y+geo.side*.55}px`);
  put(hand,card.x,card.y);
  if (card.mid) {
    const {w,h,skull}=ANIMALS[card.kind], [col,row]=corner(card), [r,c]=DIG.turned(skull,w,h,card.flip,card.turn);
    put(hand,...middle((row+r)*6+col+c));
  }
  $("flipGrip").classList.toggle("invite",cue(board)==="flip" && run.cards.every(({flip})=>!flip));
  $("turnGrip").classList.toggle("invite",cue(board)==="turn" && run.cards.every(({turn})=>!turn));
}

/* ---------- okna ---------- */
let chapter=0;
function showPicker() {
  $("lesson").replaceChildren(...ready ? [emblem(chapter)] : []);
  $("levels").replaceChildren(...PATH.filter(id=>BOARDS[id-1].chapter===chapter).map(id=>{
    const el=make((state.done.includes(id) ? "won " : "")+(id===board.id ? "here" : ""),"button");
    el.textContent=stepOf(id);
    el.onclick=()=>start(id);
    return el;
  }));
  $("prev").disabled=chapter===0;
  $("more").disabled=chapter===CHAPTERS.length-1;
}
// Znak rozdziału: tyle kart, ile w rozdziale, ułożonych tak, jak leży szkielet.
function emblem(chapter) {
  const pick=BOARDS.filter(b=>b.chapter===chapter).at(-1), el=ART.canvas(560,168), c=el.getContext("2d"), n=pick.cards.length;
  pick.cards.forEach((kind,i)=>{
    const {w,h}=ANIMALS[kind], site=pick.sites.find(s=>s.kind===kind) ?? {flip:0,turn:0}, shape=ART.sheet(kind,60,pick.hang);
    const [cols,rows]=DIG.size(kind,site.turn), k=Math.min(150/((rows+.32)*60),(540/n-12)/((cols+.32)*60));
    c.save();
    c.translate(280+(i-(n-1)/2)*Math.min(200,540/n),84);
    c.rotate(site.turn*Math.PI/2);
    c.scale(site.flip ? -k : k,k);
    if (!pick.hang) { c.fillStyle="#cf9f62"; c.fillRect(-(w+.32)*30,-(h+.32)*30,(w+.32)*60,(h+.32)*60); }
    c.drawImage(shape,-shape.width/2,-shape.height/2);
    c.restore();
  });
  return el;
}
$("lvlLabel").onclick=()=>{ chapter=board.chapter; showPicker(); $("picker").hidden=false; };
$("closeBtn").onclick=()=>{ $("picker").hidden=true; };
$("prev").onclick=()=>{ chapter--; showPicker(); };
$("more").onclick=()=>{ chapter++; showPicker(); };
$("nextBtn").onclick=()=>start(state.level);
$("resetBtn").onclick=()=>{
  if (!won && run.used) KB.logLevel(board.id,false,run.lost+run.used,spent(),run.digs.length,seconds());
  log("reset");
  noise(320,2400,.2,{to:1200,soft:.08});
  start(board.id,{reset:true});
};
$("btnLang").onclick=()=>{
  lang=state.lang=txt("en","pl");
  KB.save(state);
  labels();
  speak(cue(board) || (board.sites.length>1 ? "two" : "goal"));
};

// Pomoc: dotknięcie kafelka tylko objaśnia.
function legend() {
  const tile = (key,...inside) => {
    const el=make("","button");
    el.append(...inside);
    el.ariaLabel=LINES[lang][key];
    el.onclick=()=>speak(key);
    return el;
  };
  const grip = icon => { const el=make("round"); el.innerHTML=`<svg><use href="#${icon}"/></svg>`; return el; };
  const icon = id => { const el=document.createElement("span"); el.innerHTML=`<svg><use href="#${id}"/></svg>`; return el; };
  $("legend").replaceChildren(
    ...ready ? [tile("foil",ART.sheet("tri",60,false))] : [], tile("spade",make("shovel")), ...ready ? [tile("skull",ART.skull("cerato",88))] : [],
    tile("flipper",grip("i-flip")), tile("turner",grip("i-turn")), ...ready ? [tile("paper",ART.sheet("tri",60,true))] : [], tile("museum",icon("i-hall")),
    tile("hint","💡"), tile("reset","↺"), tile("level",String(stepOf(board.id))), tile("lang",lang.toUpperCase()), tile("next","▶"));
}
function showHelp() { legend(); $("helpOverlay").hidden=false; speak("intro"); }
$("helpBtn").onclick=showHelp;
$("vSpeakBtn").onclick=()=>speak("intro");
$("vPlayBtn").onclick=()=>{ KB.stopSpeak(); $("helpOverlay").hidden=true; };

addEventListener("resize",()=>{
  drag?.cancel();
  // Droga wstającego szkieletu była liczona na stary układ, więc po obrocie widać go z powrotem w dołkach.
  sweep();
  arrange();
});
start(course.gap ?? state.level ?? PATH[0]);
Promise.all(["piasek","dolki","palik",...KINDS].map(ART.load)).then(()=>{ ready=true; arrange(); });
