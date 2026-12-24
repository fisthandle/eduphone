"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MOVES = 2, WAKE_MS = 20000;
// Kolejność rysunków w arkuszach.
const WHO = ["ola","tomek","zuzia","mis"], BEAR = 3;
const MOODS = ["calm","joy","wow","sad","think"], POSES = ["stand","cheer","shrug","hold"];
const KINDS = ["stove","fridge","clock","drawers","bed","wardrobe","chest","basket"], LOOKS = ["shut","xray","open","full"];
// Na jakiej wysokości mebla jest okienko z prezentem.
const PEEP = [.62,.51,.55,.58,.64,.45,.57,.55];
const THEMES = ["kitchen","salon","bedroom","attic"];
const DOOR = 0, AJAR = 1, LOCKED = 2, WINDOW = 3;
const BOARDS = CHAPTERS.flatMap((rows,chapter) => rows.map((row,nth) => ({...setUp(row),chapter,nth})));

const state = KB.load();
state.solved ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const route = BOARDS.map(b => b.id);
const course = KidsCourse.track(state,route,() => state.solved.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
const house = $("house");
let lang = state.lang==="en" ? "en" : "pl";
let lvl, board, round, now, started, page, geo, people, boxes, rooms, links, lids, drag, chosen, tip, waker, awake;
let told = [];
// "play" gra, "show" przyjęcie po dzwonku, "lost" czeka na cofnięcie czasu, "won" po wygranej.
let phase = "play";
const timers = new Set();
const txt = (pl,en) => lang==="pl" ? pl : en;
const tag = () => txt("pl-PL","en-US");
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const left = () => board.limit-round.moves.length;
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const busy = () => drag || phase==="show";
// Pierwsze cztery plansze uczą ruchów. Da się je przejść na ślepo, więc nie są oceniane.
const practice = () => lvl<4;
// Na pierwszych pięciu planszach dwóch rozdziałów myśli widać od razu. Potem trzeba je pamiętać.
const live = () => board.chapter<2 && board.nth<5;
const clamp = (x,min,max) => Math.min(max,Math.max(min,x));
function after(ms,run) {
  const timer=setTimeout(() => { timers.delete(timer); run(); },ms);
  timers.add(timer);
}
function halt() {
  timers.forEach(clearTimeout);
  timers.clear();
}

/* ---------- dźwięki ---------- */
let audio, hiss;
function sound(ms,make) {
  try {
    audio ??= new AudioContext();
    audio.resume();
    const from=audio.currentTime+.01, to=from+ms/1000, gain=audio.createGain();
    gain.connect(audio.destination);
    make(gain,from,to);
  } catch (_) {}
}
function noise(ms,pitch,volume,slide=pitch) {
  sound(ms,(gain,from,to) => {
    if (!hiss) {
      hiss=audio.createBuffer(1,audio.sampleRate/2,audio.sampleRate);
      const wave=hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i]=Math.random()*2-1;
    }
    const source=audio.createBufferSource(), band=audio.createBiquadFilter();
    source.buffer=hiss;
    source.loop=true;
    band.type="bandpass";
    band.frequency.setValueAtTime(pitch,from);
    band.frequency.exponentialRampToValueAtTime(slide,to);
    gain.gain.setValueAtTime(volume,from);
    gain.gain.exponentialRampToValueAtTime(.001,to);
    source.connect(band).connect(gain);
    source.start(from);
    source.stop(to);
  });
}
function tone(ms,pitch,volume,{slide=pitch,type="sine"}={}) {
  sound(ms,(gain,from,to) => {
    const wave=audio.createOscillator();
    wave.type=type;
    wave.frequency.setValueAtTime(pitch,from);
    wave.frequency.exponentialRampToValueAtTime(slide,to);
    gain.gain.setValueAtTime(.001,from);
    gain.gain.linearRampToValueAtTime(volume,from+.008);
    gain.gain.exponentialRampToValueAtTime(.001,to);
    wave.connect(gain);
    wave.start(from);
    wave.stop(to);
  });
}
const SOUND = {
  steps() { for (let i=0;i<3;i++) after(i*130,() => noise(70,i%2 ? 210 : 260,.5)); },
  ladder() { for (let i=0;i<4;i++) after(i*110,() => tone(80,420+i*70,.05,{type:"triangle"})); },
  open() { noise(210,900,.12,420); tone(170,190,.05,{slide:260,type:"triangle"}); },
  close() { noise(90,170,.7); tone(90,120,.09,{slide:80}); },
  gift() { noise(190,3400,.09,5200); },
  paper() { noise(160,4200,.1,2600); },
  // Dzwonek ręczny: ton i jego nieharmoniczne składowe.
  bell() { for (const [k,v] of [[1,.12],[2.02,.08],[2.76,.06],[4.07,.035],[5.43,.02]]) { tone(1500/k**.35,830*k,v); after(230,() => tone(1300/k**.35,830*k,v*.8)); } },
  pop() { tone(110,520,.07,{slide:760}); },
  no() { tone(150,230,.07,{slide:170,type:"triangle"}); },
  sad() { tone(330,330,.08,{slide:294,type:"triangle"}); after(300,() => tone(620,262,.08,{slide:196,type:"triangle"})); },
  back() { for (let i=0;i<9;i++) after(i*65,() => tone(60,1150-i*85,.045,{type:"triangle"})); }
};

/* ---------- rysunki z arkuszy ---------- */
function make(name,kind="i",...inside) {
  const el=document.createElement(kind);
  el.className=name;
  el.append(...inside);
  return el;
}
function vars(el,values) {
  for (const [key,value] of Object.entries(values)) el.style.setProperty("--"+key,value);
  return el;
}
function put(el,{x,y,w,h}) {
  Object.assign(el.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});
  return el;
}
const head = (who,mood="calm") => vars(make("head"),{w:who,m:MOODS.indexOf(mood)});
const thing = (kind,look) => vars(make("thing"),{k:KINDS.indexOf(kind),s:LOOKS.indexOf(look)});
const sign = (c,r=0,name="") => vars(make("sign "+name),{c,r});
// Chmurka z tym, co ktoś myśli: „?” albo mebel z prezentem. Złota zgadza się z obrazem w ramce.
const cloud = (kind,gold) => make(gold ? "cloud gold" : "cloud","span",kind ? thing(kind,"full") : sign(5));
function mind(who,kind,truth) {
  const gold=!!kind && kind===truth;
  return make("mind","span",cloud(kind,gold),head(who,!kind ? "think" : gold ? "joy" : "calm"));
}
const deepMind = (who,inner) => make("mind deep","span",make("cloud","span",inner),head(who,"think"));
const photo = kind => make("photo","span",sign(2),thing(kind,"full"));
const kindOf = place => board.furniture[place]?.kind;
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- wymiary domu ---------- */
function measure() {
  const W=house.clientWidth, H=house.clientHeight, count=board.rooms.length, floors=count>2 ? 2 : 1;
  const wall=Math.round(clamp(W*.026,9,14)), width=(W-3*wall)/2;
  const height=Math.min(width*(floors>1 ? 1.24 : 1.6),(H-floors*wall-clamp(H*.13,34,60)-6)/floors);
  const top=H-6-floors*(height+wall), roof=Math.min(top-wall,W*.3,150);
  const list=board.rooms.map((theme,i) => {
    // Trzy pokoje to strych na całą szerokość i dwa pokoje pod nim.
    const wide=count===3 && i===0, row=count===4 ? i>>1 : count===3 ? +(i>0) : 0, col=count===3 ? Math.max(0,i-1) : i%2;
    const w=wide ? 2*width+wall : width;
    return {theme,row,col,x:wall+col*(width+wall),y:top+row*(height+wall),w,h:height,narrow:w<1.5*height};
  });
  const tall=clamp(list.at(-1).narrow ? Math.min(height*.4,width*.6) : height*.63,84,136), u=tall/303, ladder=width*.17;
  const same=(a,b) => list[a].row===list[b].row;
  list.forEach((room,r) => {
    room.floor=room.narrow ? room.h*.38 : clamp(room.h*.3,44,90);
    room.feet=room.y+room.h-5;
    // Drabina stoi przy ścianie zewnętrznej, więc meble i osoby odsuwają się od niej.
    room.hold=room.row>0 && board.near[r].some(n => !same(r,n)) ? ladder*1.1 : 0;
    room.linked=[...board.near[r],...board.post[r],...board.glass[r]].some(n => same(r,n));
  });
  const things=board.furniture.map(({room:r},i) => {
    const room=list[r], mates=board.furniture.filter(f => f.room===r).length, nth=board.furniture.slice(0,i).filter(f => f.room===r).length;
    const from=room.x+(room.col===0 ? room.hold : 0), space=room.w-room.hold;
    const low=mates>1 && room.w<2*room.h, h=room.narrow ? Math.min(room.h*.43,space/mates*1.02) : Math.min(room.h*(low ? .55 : .66),room.w*.36), w=h*200/220;
    const foot=room.y+room.h-room.floor*(room.narrow ? .97 : .5), alone=room.hold ? .5 : room.col ? .4 : .6;
    const x=room.narrow ? from+space*(mates>1 ? (nth+.5)/mates : alone) : (mates===1 ? room.col===1 : nth) ? from+space-w*.6 : from+w*.6;
    return {x:x-w/2,y:foot-h,w,h};
  });
  const doors=[];
  board.rooms.forEach((_,a) => {
    for (const [kind,next] of [[DOOR,board.near[a]],[LOCKED,board.post[a]],[WINDOW,board.glass[a]]]) for (const b of next) {
      if (b<a) continue;
      if (same(a,b)) {
        const h=Math.min(tall*1.2,height*.78), w=h*.42;
        doors.push({a,b,kind,x:list[b].x-wall/2-w/2,y:list[a].y+height-h-1,w,h});
      } else {
        const low=list[b], x=low.col ? low.x+low.w-ladder*1.05 : low.x+ladder*.05;
        doors.push({a,b,x,y:low.y-wall-2,w:ladder,h:height-low.floor*.82+wall+2});
      }
    }
  });
  geo={W,H,wall,height,roof,top,u,tall,rooms:list,things,doors};
}
// Miejsca osób w pokoju. Nikt nie zasłania okienka z prezentem. W wąskim pokoju meble stoją za osobami,
// a czwarta wchodzi głębiej po stronie bez prezentu. W szerokim wszyscy mieszczą się między meblami.
function spots(s) {
  const result=[], {u}=geo;
  geo.rooms.forEach((room,r) => {
    const here=[...(s.bear===r ? [BEAR] : []),...s.at.flatMap((where,k) => where===r ? [k] : [])], n=here.length;
    const middle=room.x+room.w/2, door=room.linked ? geo.tall*.2 : 0;
    let from=room.x+92*u+(room.col===1 ? door : 0), to=room.x+room.w-92*u-(room.col===0 && room.w<geo.W*.7 ? door : 0);
    if (!room.narrow) geo.things.forEach(({x,w},i) => {
      if (board.furniture[i].room!==r) return;
      if (x+w/2<middle) from=Math.max(from,x+w+45*u);
      else to=Math.min(to,x-45*u);
    });
    if (to<from) from=to=(from+to)/2;
    const along=part => from+(to-from)*part, step=(to-from)/Math.max(1,n-1);
    here.forEach((p,i) => {
      const at={x:along(n<2 ? .5 : i/(n-1)),y:room.feet,rise:n>1 && step<74 && i%2 ? 44 : 0};
      if (!room.narrow && n>2 && i%2) at.y-=u*(step<125*u ? 100 : 46);
      if (room.narrow && n>3) {
        const gift=board.furniture[s.gift]?.room===r ? geo.things[s.gift] : undefined;
        if (i<3) at.x=along(i/2);
        else Object.assign(at,{x:along(gift && gift.x+gift.w/2<middle ? .75 : .25),y:room.feet-100*u});
      }
      result[p]=at;
    });
  });
  return result;
}
const stand = ({x,y}) => `${(x-100*geo.u).toFixed(1)}px ${(y-300*geo.u).toFixed(1)}px`;
// Ustawia osobę w miejscu. Bliższe stoją z przodu. Chmurki nie wychodzą za ekran ani na siebie.
function seat(p,at) {
  const {style}=people[p];
  style.translate=stand(at);
  style.zIndex=20+Math.round(at.y/8);
  style.setProperty("--lean",Math.min(0,geo.W-at.x+40*geo.u-70)+"px");
  style.setProperty("--rise",-at.rise+"px");
}
// Przejście między sąsiednimi pokojami: przez drzwi albo po drabinie.
function passage(a,b) {
  const door=geo.doors.find(d => (d.a===a && d.b===b) || (d.a===b && d.b===a));
  if (!door) return [];
  const x=door.x+door.w/2;
  if (door.kind!==undefined) return [{x,y:door.y+door.h-2}];
  const ends=[{x,y:door.y+door.w*.1},{x,y:door.y+door.h}];
  return door.a===a ? ends : ends.reverse();
}

/* ---------- dom ---------- */
function build() {
  measure();
  const {W,H,wall,roof,top,rooms:list,u}=geo;
  house.style.transform="";
  house.style.setProperty("--u",u+"px");
  const shell=put(make("shell"),{x:0,y:top-wall,w:W,h:H-top+wall});
  const chimney=put(make("chimney"),{x:W*.73,y:Math.max(2,top-wall-roof-20),w:32,h:50});
  const tiles=put(make("roof"),{x:0,y:top-wall-roof,w:W,h:roof});
  const eave=put(make("eave"),{x:-2,y:top-wall-5,w:W+4,h:10});
  rooms=list.map((room,r) => {
    const size=Math.min(room.h*.24,room.w*.3)*160/150;
    const lamp=make("lamp"), decor=make("decor");
    lamp.style.width=size+"px";
    decor.style.width=size*1.1+"px";
    // Ozdoba wisi po stronie bez drabiny.
    decor.style.left=(room.narrow ? (room.hold ? room.col===0 : room.col===1) ? room.w*.8 : room.w*.2 : room.w*.3)-size*.55+"px";
    const el=put(make("room","button",make("floor"),decor,lamp),room);
    vars(el,{t:THEMES.indexOf(room.theme),f:room.floor+"px"}).style.backgroundImage=`url(wall-${room.theme}.webp)`;
    el.dataset.room=r;
    el.onclick=() => tapRoom(r);
    return el;
  });
  links=geo.doors.map(door => put(door.kind===undefined ? make("ladder") : vars(make("link"),{l:door.kind}),door));
  lids=geo.doors.map(door => door.kind===undefined && put(make("hatch"),{x:door.x-door.w*.12,y:door.y-door.w*.36,w:door.w*1.24,h:door.w*.44}));
  boxes=geo.things.map((spot,i) => {
    const el=put(make("box","button",thing(kindOf(i),"shut")),spot);
    el.dataset.box=i;
    el.onpointerdown=e => { if (now.gift===i) begin(e,{gift:i}); };
    el.onclick=e => { if (now.gift!==i || e.detail===0) tapBox(i); };
    return el;
  });
  people=[];
  for (const p of [...board.kids.keys(),BEAR]) {
    const who=p===BEAR ? BEAR : board.kids[p], item=p===BEAR ? {bear:true} : {kid:p};
    const el=vars(make("who","button",make("body"),head(who)),{w:who});
    el.dataset.who=WHO[who];
    el.onpointerdown=e => begin(e,item);
    el.onclick=e => { if (e.detail===0) choose(item); };
    people[p]=el;
  }
  // Girlanda na dachu: tyle lampek, ile ruchów.
  const garland=make("","div"), size=Math.min(30,roof*.62,W*.7/board.limit), y0=top-wall-roof*.66-size*.4;
  garland.id="lamps";
  garland.innerHTML=`<svg width="1" height="1"><path d="M${W*.09} ${y0} Q${W/2} ${y0+roof*.34} ${W*.91} ${y0}" fill="none" stroke="#1d3026" stroke-width="2.6"/></svg>`;
  for (let i=0;i<board.limit;i++) {
    const x=(i+.5)/board.limit;
    garland.append(put(make("bulb"),{x:W*(.09+.82*x)-size/2,y:y0+2*x*(1-x)*roof*.34-size*.12,w:size,h:size*1.4}));
  }
  house.replaceChildren(chimney,tiles,shell,...rooms,...lids.filter(Boolean),...links,...boxes,...footprints(),...people.filter(Boolean),eave,garland);
  place();
}
function mood(p,look,pose) {
  vars(people[p].querySelector(":scope > .head"),{m:MOODS.indexOf(look)});
  if (pose) vars(people[p],{p:POSES.indexOf(pose)});
}
const look = (i,name) => vars(boxes[i].firstChild,{s:LOOKS.indexOf(name)});
function think(p,place) {
  people[p].querySelector(".cloud")?.remove();
  people[p].append(cloud(kindOf(place),place>=0 && place===now.gift));
}
// Ustawia wszystko według stanu gry, bez animacji.
function place(s=now) {
  const where=spots(s);
  people.forEach((el,p) => {
    for (const run of el.getAnimations()) run.cancel();
    seat(p,where[p]);
    mood(p,"calm",p===BEAR && s.gift<0 ? "hold" : "stand");
    el.querySelector(".cloud")?.remove();
    if (p!==BEAR && live()) think(p,s.mind[p]);
  });
  boxes.forEach((_,i) => look(i,s.gift===i ? "xray" : "shut"));
  geo.doors.forEach(({kind},i) => { if (kind!==undefined) vars(links[i],{l:kind}); });
  house.querySelectorAll(".parcel,.letter").forEach(el => el.remove());
  if (s.note) house.append(leaflet(s.note));
}
function leaflet([r,place]) {
  const {x,w,feet,narrow,col}=geo.rooms[r], el=make("letter","i",sign(2,1),thing(kindOf(place),"full"));
  // Leży tuż za progiem, przed osobami.
  el.style.translate=`${narrow ? col ? x+geo.tall*.2 : x+w-geo.tall*.2-46 : x+w/2-23}px ${feet-44}px`;
  return el;
}

/* ---------- pokaz ruchów ---------- */
const slide = (el,points,ms) => el.animate(points.map(p => ({translate:stand(p)})),{duration:ms,easing:"ease-in-out"});
function walk(p,from,path,to,ms) {
  const el=people[p];
  seat(p,to);
  slide(el,[from,...path,to],ms);
  el.animate([{rotate:"0deg"},{rotate:"-4deg"},{rotate:"4deg"},{rotate:"-4deg"},{rotate:"4deg"},{rotate:"0deg"}],{duration:ms});
}
function creak(a,b,ms) {
  const i=geo.doors.findIndex(d => (d.a===a && d.b===b) || (d.a===b && d.b===a));
  if (geo.doors[i]?.kind!==undefined) {
    const {kind}=geo.doors[i];
    vars(links[i],{l:AJAR});
    after(ms,() => vars(links[i],{l:kind}));
    SOUND.open();
    SOUND.steps();
  } else SOUND.ladder();
}
// Paczka leci między łapami Misia a meblem.
function fly(from,to,ms,done) {
  const parcel=make("parcel","i",sign(3,1));
  house.append(parcel);
  parcel.style.translate=`${to.x-24}px ${to.y-30}px`;
  parcel.animate([{translate:`${from.x-24}px ${from.y-30}px`},{translate:`${to.x-24}px ${to.y-30}px`}],{duration:ms,easing:"ease-in-out"});
  after(ms,() => { parcel.remove(); done(); });
}
const inside = i => {
  const {x,y,w,h}=geo.things[i], kind=KINDS.indexOf(kindOf(i));
  return {x:x+w*(kindOf(i)==="bed" ? .56 : .5),y:y+h*PEEP[kind]};
};
const paws = ({x,y}) => ({x,y:y-92*geo.u});
// Kto widzi prezent po tym ruchu, ten na moment unosi brwi.
function glance(prev,move,next) {
  next.at.forEach((room,k) => {
    const place=next.gift<0 ? next.bear : board.furniture[next.gift].room;
    const saw=move[0]==="n" || (move[0]==="k" && next.note) ? next.mind[k]!==prev.mind[k]
      : "bht".includes(move[0]) ? (move[0]!=="b" || next.gift<0) && (sees(board,room,place) || (move[0]==="b" && sees(board,room,prev.bear)))
      : +move[1]===k && next.gift<0 && sees(board,room,place);
    if (live() && prev.mind[k]!==next.mind[k]) { think(k,next.mind[k]); SOUND.pop(); }
    if (!saw) return;
    mood(k,"wow");
    after(650,() => mood(k,"calm"));
  });
}
const TIME = {k:430,b:430,h:620,t:560,n:520};
function act(prev,move,next,dropped) {
  const kind=move[0], n=+move[1], old=spots(prev), where=spots(next);
  const walker=kind==="k" ? n : kind==="b" ? BEAR : undefined;
  people.forEach((el,p) => {
    if (p===walker) return;
    seat(p,where[p]);
    if (old[p].x!==where[p].x || old[p].y!==where[p].y) slide(el,[old[p],where[p]],240);
  });
  if (walker!==undefined) {
    const from=kind==="k" ? prev.at[n] : prev.bear, to=kind==="k" ? +move[2] : n;
    walk(walker,dropped || old[walker],dropped ? [] : passage(from,to),where[walker],dropped ? 170 : TIME.k);
    creak(from,to,TIME.k);
  }
  if (kind==="h") {
    look(n,"open");
    mood(BEAR,"calm","stand");
    SOUND.open();
    fly(dropped || paws(where[BEAR]),inside(n),dropped ? 90 : 230,() => { look(n,"full"); SOUND.gift(); });
    after(560,() => { look(n,"xray"); SOUND.close(); });
  }
  if (kind==="t") {
    const box=prev.gift;
    look(box,"full");
    SOUND.open();
    after(170,() => {
      look(box,"open");
      SOUND.gift();
      fly(inside(box),paws(where[BEAR]),230,() => { if (now.gift<0) mood(BEAR,"calm","hold"); });
    });
    after(540,() => { look(box,"shut"); SOUND.close(); });
  }
  if (kind==="n") {
    const paper=leaflet(next.note);
    house.append(paper);
    paper.animate([{translate:stand(where[BEAR]),scale:.3},{translate:paper.style.translate,scale:1}],{duration:dropped ? 120 : 380,easing:"ease-out"});
    SOUND.paper();
  }
  glance(prev,move,next);
}
// Kolejne ruchy z podanego stanu. Stan gry jest już policzony, więc dotknięcie może przerwać pokaz.
function replay(s,steps,dropped) {
  let wait=0;
  for (const move of steps) {
    const prev=s, next=play(board,s,move), first=wait===0;
    if (first) act(prev,move,next,dropped);
    else after(wait,() => act(prev,move,next));
    wait+=TIME[move[0]]*(first && dropped ? .5 : 1);
    s=next;
  }
  return wait;
}
// Co wydarzyło się przed chwilą, na przykład Ola widziała, jak Miś chował prezent.
function overture() {
  if (!board.before.length || round.moves.length) return;
  halt();
  place(board.open);
  after(500,() => {
    let s=board.open, wait=0;
    for (const move of board.before) {
      const prev=s, next=play(board,s,move);
      after(wait,() => act(prev,move,next));
      wait+=TIME[move[0]]+330;
      s=next;
    }
  });
}

/* ---------- karta celu i napisy ---------- */
// Co ma myśleć dziecko: nic, prawdę albo nieprawdę.
const lineOf = k => WHO[board.kids[k]]+"_"+(board.goal.mind[k]<0 ? "no" : board.goal.mind[k]===board.goal.gift ? "yes" : "wrong");
const goals = () => [...board.kids.keys()].filter(k => board.goal.mind[k]!==undefined);
const lines = () => [...goals().map(lineOf),...(board.goal.idea===undefined ? [] : ["idea"])];
function card() {
  const {gift,mind:minds,idea}=board.goal, truth=kindOf(gift), row=make("","div");
  let width=0;
  const add=(name,size,key,el) => {
    const button=make("","button",el);
    button.dataset.goal=name;
    button.ariaLabel=LINES[lang][key];
    // Ramka pokazuje swój mebel w domu, a dzieci mówią, co mają myśleć.
    button.onclick=() => {
      jolt(button,"hop");
      if (name!=="gift") return speak(key);
      jolt(boxes[gift],"hop");
      SOUND.pop();
    };
    row.append(button);
    width+=size+5;
  };
  if (gift!==undefined) add("gift",88,lines()[0],photo(truth));
  for (const k of goals()) add(k,112,lineOf(k),mind(board.kids[k],kindOf(minds[k]),truth));
  if (idea!==undefined) add("idea",150,"idea",deepMind(board.kids[0],mind(board.kids[1],kindOf(idea),truth)));
  row.classList.toggle("few",row.children.length<3);
  return vars(row,{n:width});
}
function verdict(name,good) {
  const cell=$("goal").querySelector(`[data-goal="${name}"]`);
  if (!cell) return;
  cell.firstChild.append(sign(good ? 0 : 1,1,"verdict"));
  jolt(cell,good ? "hop" : "shake");
  if (good) SOUND.pop();
  else SOUND.no();
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=tag();
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=lvl+1;
  $("intro").textContent=LINES[lang].intro;
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  $("goal").replaceChildren(card());
  $("prize").replaceChildren(...board.kids.map(who => head(who,"joy")),head(BEAR,"joy"));
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",undoBtn:"undo",bell:"bell",againBtn:"reset",
    letterBtn:"letter",nextBtn:"next",prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel=LINES[lang][key];
}
function light(targets) {
  house.classList.toggle("choosing",targets.length>0);
  rooms.forEach((el,r) => el.classList.toggle("lit",targets.some(t => t.room===r)));
  boxes.forEach((el,i) => el.classList.toggle("lit",targets.some(t => t.box===i)));
}
function refresh() {
  const over=phase!=="play";
  if (round.moves.length+round.total>=WAKE_MOVES) awake=true;
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  $("hintBtn").textContent="💡"+(MAX_HINTS-spent());
  $("hintBtn").disabled=over;
  $("undoBtn").disabled=over || !round.moves.length;
  $("bell").hidden=phase==="lost";
  $("bell").disabled=over;
  $("againBtn").hidden=phase!=="lost";
  $("letterBtn").hidden=!board.letter;
  $("letterBtn").disabled=over || !!now.note;
  const lit=phase==="lost" ? board.limit-round.past.length : left();
  house.querySelectorAll(".bulb").forEach((el,i) => vars(el,{b:i<lit ? i%4 : 4}));
  light(chosen ? options(chosen) : []);
  people.forEach((el,p) => {
    el.classList.toggle("chosen",!!chosen && (p===BEAR ? !!chosen.bear : chosen.kid===p));
    el.classList.toggle("tip",tip===p);
  });
  boxes.forEach((el,i) => el.classList.toggle("chosen",chosen?.gift===i));
  $("letterBtn").classList.toggle("chosen",!!chosen?.letter);
}

// Nikt nie jest wybrany ani wskazany, a przyciski pod domem stoją spokojnie.
function rest() {
  chosen=tip=undefined;
  for (const el of document.querySelectorAll(".foot button")) el.classList.remove("pulse","spin");
}

/* ---------- plansza ---------- */
function start(id,{reset=false}={}) {
  halt();
  drag?.cancel();
  const opening=lvl===undefined;
  lvl=route.indexOf(id);
  board=BOARDS[lvl];
  const same=state.round?.row===board.row;
  state.curLevel=id;
  if (!same) state.round={row:board.row,moves:[],past:[],fails:0,total:0};
  round=state.round;
  // Ruchy sprzed resetu zostają jako ślady.
  if (reset && round.moves.length) Object.assign(round,{past:round.moves,total:round.total+round.moves.length,moves:[]});
  now=round.moves.reduce((s,move) => play(board,s,move),board.start);
  phase="play";
  rest();
  started=Date.now();
  if (!reset) {
    awake=false;
    clearTimeout(waker);
    waker=setTimeout(() => { awake=true; refresh(); },WAKE_MS);
  }
  $("win").hidden=true;
  $("picker").hidden=true;
  labels();
  build();
  refresh();
  KB.save(state);
  log("level_start",{lesson:board.chapter+1,scored:!practice(),practice:practice(),reset});
  // Mówimy tylko o tym, co zmieniło się od poprzedniej planszy. Resztę pokazuje karta.
  const say=lines(), fresh=say.filter(key => !told.includes(key));
  told=say;
  if (opening) {
    KidsStart.goal(LINES[lang][say[0]],lang,() => { overture(); tell(news()); });
    return speak(say[0]);
  }
  overture();
  if (!reset) tell([...news(),...fresh]);
}
// Okno i liścik zapowiadamy na dwóch pierwszych planszach, na których są.
const NEWS = {window:BOARDS.filter(b => b.glass.flat().length).slice(0,2),letter:BOARDS.filter(b => b.letter).slice(0,2)};
const news = () => Object.keys(NEWS).filter(key => NEWS[key].includes(board) && KidsVoice.introduce(key,board.id));
function tell(keys) {
  if (keys.length) KB.speakSeq(keys.slice(0,2).map(key => ({text:LINES[lang][key],lang:tag()})));
}

/* ---------- ruch ---------- */
// Dokąd można przeciągnąć osobę, prezent albo liścik i jakie ruchy to da.
function options({kid,bear,gift,letter}) {
  const list=[], add=(target,...steps) => {
    let s=now;
    for (const step of steps) if (!(s=play(board,s,step))) return;
    if (steps.length<=left()) list.push({...target,steps});
  };
  if (kid!==undefined) for (const r of board.near[now.at[kid]]) add({room:r},"k"+kid+r);
  if (letter) board.rooms.forEach((_,r) => add({room:r},"n"+r));
  if (bear || gift!==undefined) {
    const out=gift===undefined ? [] : ["t"];
    if (out.length) add({room:now.bear},"t");
    else if (now.gift>=0) add({box:now.gift},"t");
    for (const r of board.near[now.bear]) add({room:r},...out,"b"+r);
    if (out.length || now.gift<0) board.furniture.forEach((f,i) => {
      if (i===gift) return;
      if (f.room===now.bear) add({box:i},...out,"h"+i);
      else add({box:i},...out,"b"+f.room,"h"+i);
    });
  }
  return list;
}
function perform(steps,dropped) {
  halt();
  place();
  const from=now;
  round.moves.push(...steps);
  now=steps.reduce((s,move) => play(board,s,move),now);
  rest();
  KB.save(state);
  steps.forEach((move,i) => log("move",{move,moves:round.moves.length-steps.length+i+1}));
  const ms=replay(from,steps,dropped);
  refresh();
  $("hand")?.remove();
  after(ms+120,invite);
  after(ms+6000,() => { if (now.gift>=0) $("bell").classList.add("pulse"); });
}
// Gdy lampki zgasły, zostaje dzwonek albo cofanie.
function refuse(el) {
  SOUND.no();
  if (el) jolt(el,"shake");
  if (left()>0) return;
  jolt($("undoBtn"),"hop");
  jolt($("bell"),"hop");
}
const alike = (a,b) => a && b && a.kid===b.kid && a.bear===b.bear && a.gift===b.gift && a.letter===b.letter;
function choose(item) {
  if (phase!=="play") return;
  chosen=alike(chosen,item) ? undefined : item;
  log("choose",item);
  SOUND.pop();
  refresh();
  if (chosen && !options(chosen).length) { chosen=undefined; refresh(); refuse(people[item.bear ? BEAR : item.kid] || boxes[item.gift]); }
}
function tapRoom(r) {
  if (phase!=="play" || !chosen) return;
  const option=options(chosen).find(t => t.room===r);
  if (option) return perform(option.steps);
  chosen=undefined;
  refresh();
}
function tapBox(i) {
  if (phase!=="play") return;
  const {room}=board.furniture[i];
  if (now.gift===i && !chosen?.bear) return now.bear===room ? choose({gift:i}) : refuse(people[BEAR]);
  const option=options(chosen || {bear:true}).find(t => t.box===i);
  if (option && (chosen || room===now.bear)) return perform(option.steps);
  if (chosen) return tapRoom(room);
  // Pusty mebel można otworzyć i zajrzeć.
  if (now.gift<0 && room===now.bear) return refuse(boxes[i]);
  look(i,"open");
  SOUND.open();
  after(700,() => { look(i,now.gift===i ? "xray" : "shut"); SOUND.close(); });
}
function begin(event,item) {
  if (phase!=="play" || drag || !event.isPrimary || event.button!==0) return;
  const actor=people[item.bear ? BEAR : item.kid], box=house.getBoundingClientRect();
  let list, parcel, last;
  const lay=e => ({x:e.clientX-box.left,y:e.clientY-box.top});
  const target=e => {
    const under=document.elementsFromPoint(e.clientX,e.clientY).map(el => el.dataset);
    const i=under.find(d => d.box!==undefined)?.box, r=under.find(d => d.room!==undefined)?.room;
    return list.find(t => t.box===+i) ?? list.find(t => t.room===+r);
  };
  const drop=() => {
    drag=undefined;
    parcel?.remove();
    actor?.classList.remove("held");
  };
  drag=KidsSafeDrag.begin(event,{
    onMove(e,{moved}) {
      if (!drag || !moved) return;
      if (!list) {
        halt();
        place();
        chosen=undefined;
        list=options(item);
        // Prezent wyjmuje tylko Miś, i to z bliska.
        if (!list.length) {
          const far=item.gift!==undefined && board.furniture[item.gift].room!==now.bear;
          drop();
          refresh();
          return refuse(far ? people[BEAR] : actor || boxes[item.gift] || $("letterBtn"));
        }
        light(list);
        if (actor) actor.classList.add("held");
        else {
          parcel=make("parcel","i",item.letter ? sign(2,1) : sign(3,1));
          house.append(parcel);
          if (item.gift!==undefined) look(item.gift,"open");
        }
        noise(60,700,.1);
      }
      last=lay(e);
      if (actor) actor.style.translate=stand({x:last.x,y:last.y+190*geo.u});
      else parcel.style.translate=`${last.x-24}px ${last.y-44}px`;
    },
    onCancel() { drop(); place(); refresh(); },
    onEnd(e) {
      if (!drag) return;
      drop();
      if (!list) return item.gift===undefined ? choose(item) : tapBox(item.gift);
      const goal=target(e);
      if (goal) return perform(goal.steps,actor ? {x:last.x,y:last.y+190*geo.u} : last);
      log("missed",item);
      if (actor) slide(actor,[{x:last.x,y:last.y+190*geo.u},spots(now)[item.bear ? BEAR : item.kid]],200);
      place();
      refresh();
      SOUND.no();
    }
  });
}

/* ---------- przyjęcie ---------- */
// Droga przez dom na przyjęcie. Wtedy wszystkie drzwi stoją otworem, także te na klucz.
function wayTo(from,to) {
  const known=new Map([[from,[]]]), queue=[from];
  for (const r of queue) for (const next of [...board.near[r],...board.post[r]]) if (!known.has(next)) {
    known.set(next,[...known.get(r),...passage(r,next)]);
    queue.push(next);
  }
  return known.get(to);
}
// Każdy idzie tam, gdzie spodziewa się prezentu. W pokoju osoby stają w kolejności mebli, do których przyszły.
const homeOf = k => now.mind[k]<0 ? now.at[k] : board.furniture[now.mind[k]].room;
function gather(bear) {
  const homes=now.at.map((_,k) => homeOf(k)), where=spots({...now,bear,at:homes});
  homes[BEAR]=bear;
  const wish=p => {
    const place=p===BEAR ? now.gift : now.mind[p];
    return place>=0 && board.furniture[place].room===homes[p] ? inside(place).x : where[p].x;
  };
  board.rooms.forEach((_,r) => {
    const here=[...where.keys()].filter(p => where[p] && homes[p]===r), places=here.map(p => where[p]).sort((a,b) => a.x-b.x);
    here.sort((a,b) => wish(a)-wish(b) || where[a].x-where[b].x).forEach((p,i) => { where[p]=places[i]; });
  });
  return where;
}
function ring() {
  if (busy() || phase!=="play") return;
  halt();
  place();
  phase="show";
  rest();
  refresh();
  $("hand")?.remove();
  log("bell",{moves:round.moves.length});
  SOUND.bell();
  jolt($("bell"),"swing");
  geo.doors.forEach(({kind},i) => { if (kind===DOOR || kind===LOCKED) vars(links[i],{l:AJAR}); });
  const {goal}=board, good=fits(board,now), old=spots(now), where=gather(now.bear), wrong=[];
  // Prezent w łapach widzą wszyscy.
  const open=now.gift<0;
  let t=500;
  board.kids.forEach((_,k) => after(t+=180,() => { think(k,now.mind[k]); SOUND.pop(); }));
  t+=520;
  if (goal.gift!==undefined) after(t+=200,() => verdict("gift",goal.gift===now.gift));
  if (goal.idea!==undefined) {
    // Najpierw widać, co pierwsze dziecko sądzi o drugim, a dopiero potem drugie rusza naprawdę.
    after(t+=200,() => {
      people[0].querySelector(".cloud").remove();
      people[0].append(make("cloud deep","span",mind(board.kids[1],kindOf(now.idea),kindOf(now.gift))));
      verdict("idea",!open && goal.idea===now.idea);
    });
    t+=900;
  }
  // Kto zostaje w pokoju, robi miejsce tym, którzy przyjdą.
  after(t,() => people.forEach((_,p) => {
    if (p!==BEAR && now.mind[p]>=0) return;
    seat(p,where[p]);
    slide(people[p],[old[p],where[p]],240);
  }));
  board.kids.forEach((_,k) => {
    after(t+=120,() => {
      const place=now.mind[k], wanted=goal.mind[k], right=!open && (wanted===undefined || wanted===place);
      if (!right) wrong.push(k);
      if (place<0) {
        mood(k,open ? "wow" : "think",open ? "stand" : "shrug");
        jolt(people[k],"hop");
        verdict(k,right);
        return;
      }
      walk(k,old[k],wayTo(now.at[k],homeOf(k)),where[k],480);
      SOUND.steps();
      after(500,() => {
        const found=now.gift===place;
        people[k].querySelector(".cloud").remove();
        look(place,found ? "full" : "open");
        SOUND.open();
        mood(k,found ? "joy" : "wow",found ? "cheer" : "shrug");
        verdict(k,right);
      });
    });
    t+=now.mind[k]<0 ? 480 : 880;
  });
  after(t+=350,() => {
    if (good) return finish();
    for (const k of board.kids.keys()) if (wrong.includes(k) || open) mood(k,"sad","stand");
    mood(BEAR,"sad",open ? "hold" : "stand");
    SOUND.sad();
    lose();
  });
}
function lose() {
  phase="lost";
  round.fails++;
  const attempt={level:lvl+1,success:false,mistakes:round.fails,timeSec:seconds(),hints:KidsHints.finish(state,board.id,spent(),false)};
  flow.record(attempt);
  KB.logLevel(board.id,false,attempt.mistakes,attempt.hints,round.moves.length,attempt.timeSec);
  // Wyjście z gry w tej chwili wraca na początek planszy, ze śladami tej próby.
  round.past=round.moves;
  round.total+=round.moves.length;
  round.moves=[];
  KB.save(state);
  refresh();
  jolt($("againBtn"),"pulse");
}
function rewind() {
  if (phase!=="lost") return;
  log("rewind");
  phase="show";
  refresh();
  $("bell").hidden=true;
  $("againBtn").hidden=false;
  jolt($("againBtn"),"spin");
  SOUND.back();
  const states=[board.start];
  for (const move of round.past) states.push(play(board,states.at(-1),move));
  states.reverse().forEach((s,i) => after(140+i*110,() => {
    const old=people.map(el => el.style.translate);
    place(s);
    people.forEach((el,p) => { if (old[p]!==el.style.translate) el.animate([{translate:old[p]},{translate:el.style.translate}],{duration:110}); });
  }));
  after(260+states.length*110,() => start(board.id,{reset:true}));
}
function finish() {
  phase="won";
  const moves=round.moves.length, timeSec=seconds(), mistakes=round.fails, id=board.id;
  const hints=KidsHints.finish(state,id,spent(),true);
  const quick=flow.record({level:lvl+1,success:true,mistakes,hints,timeSec}).level>lvl+2;
  const last=!state.solved.includes(id) && state.solved.length===BOARDS.length-1;
  if (!state.solved.includes(id)) state.solved.push(id);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tego samego rozdziału.
  const ahead=course.next(id), next=BOARDS[route.indexOf(ahead)];
  if (quick && state.skipped && next && ahead!==id && route.indexOf(ahead)>lvl && next.chapter===board.chapter) {
    state.skipped.push(ahead);
    log("skip",{skipped:ahead});
  }
  state.curLevel=last ? route[0] : following(id);
  delete state.round;
  KB.save(state);
  const cheer=KidsVoice.praise();
  window.KIDS_STUDIO_CFG.quietWinCheer=true;
  KB.logLevel(id,true,mistakes,hints,moves,timeSec);
  KB.report(state.solved.length,state.solved.length===BOARDS.length);
  // Miś wyjmuje prezent i dopiero teraz wszyscy się cieszą.
  const {room}=board.furniture[now.gift], old=gather(now.bear), where=gather(room);
  people.forEach((_,p) => {
    if (p===BEAR) return walk(p,old[p],wayTo(now.bear,room),where[p],420);
    seat(p,where[p]);
    slide(people[p],[old[p],where[p]],240);
  });
  look(now.gift,"full");
  after(480,() => {
    look(now.gift,"open");
    mood(BEAR,"joy","hold");
    people[BEAR].style.zIndex=90;
    board.kids.forEach((_,k) => { mood(k,"joy","cheer"); after(k*90,() => jolt(people[k],"hop")); });
    house.querySelectorAll(".who > .cloud").forEach(el => el.remove());
    if (cheer) speak("surprise");
    KidsLab.sfx("win");
    $("nextBtn").textContent=last ? "↺" : "▶";
    $("win").hidden=false;
  });
}
// Potem plansze pominięte po drodze.
function following(id) {
  if (course.next(id)===undefined && state.skipped) state.skipped=false;
  return course.next(id) ?? route[(route.indexOf(id)+1)%route.length];
}

/* ---------- ślady ostatniej próby ---------- */
function footprints() {
  const prints=[], count={};
  let s=board.start;
  for (const move of round.past) {
    const next=play(board,s,move), kid=move[0]==="k";
    if (kid || move[0]==="b") {
      const p=kid ? +move[1] : BEAR, from=kid ? s.at[p] : s.bear, to=kid ? next.at[p] : next.bear;
      const who=kid ? board.kids[p] : BEAR, path=passage(from,to), low=path.length===1;
      const lane=count[from+to+""]=(count[from+to+""] || 0)+1;
      const dir=low ? Math.sign(geo.rooms[to].x-geo.rooms[from].x) : 0;
      path.forEach((at,i) => {
        for (const step of low ? [-1,1] : [0]) {
          const el=make("print "+WHO[who]);
          el.style.translate=`${at.x+step*geo.tall*.42-12}px ${at.y-(low ? 24 : i ? 20 : 8)-lane*9}px`;
          el.style.rotate=(low ? dir*90 : geo.rooms[to].row>geo.rooms[from].row ? 180 : 0)+"deg";
          prints.push(el);
        }
      });
    }
    s=next;
  }
  if (round.past.length && s.gift>=0) {
    const old=make("ghost","i",sign(3,1)), at=inside(s.gift);
    old.style.translate=`${at.x-17}px ${geo.things[s.gift].y-14}px`;
    prints.push(old);
  }
  return prints;
}

/* ---------- podpowiedzi ---------- */
// Pierwsza: snopy wzroku od każdego, kto widzi teraz miejsce prezentu.
function gaze() {
  const place=now.gift<0 ? now.bear : board.furniture[now.gift].room;
  const where=spots(now), goal=now.gift<0 ? paws(where[BEAR]) : inside(now.gift);
  const lens=now.at.flatMap((room,k) => {
    if (!sees(board,room,place)) return [];
    const eye={x:where[k].x,y:where[k].y-186*geo.u}, dx=goal.x-eye.x, dy=goal.y-eye.y, size=Math.hypot(dx,dy) || 1, r=26;
    const nx=-dy/size*r, ny=dx/size*r;
    mood(k,"wow");
    return [`<path d="M${eye.x} ${eye.y} L${goal.x+nx} ${goal.y+ny} A${r} ${r} 0 0 0 ${goal.x-nx} ${goal.y-ny} Z" fill="url(#ray)" stroke="#fff3b0" stroke-width="2" stroke-opacity=".9"/>`];
  });
  const beams=make("","div");
  beams.id="beams";
  beams.innerHTML=`<svg width="100%" height="100%"><defs><radialGradient id="ray"><stop offset="0" stop-color="#fff7c0" stop-opacity=".95"/><stop offset="1" stop-color="#ffd83a" stop-opacity=".62"/></radialGradient></defs>${lens.join("")}<circle cx="${goal.x}" cy="${goal.y}" r="30" fill="none" stroke="${lens.length ? "#ffe14d" : "#cfd6ff"}" stroke-width="5" ${lens.length ? "" : 'stroke-dasharray="4 9" stroke-linecap="round"'}/></svg>`;
  house.append(beams);
  after(3200,() => { beams.remove(); board.kids.forEach((_,k) => mood(k,"calm")); });
}
$("hintBtn").onclick=() => {
  if (busy() || phase!=="play") return;
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    return jolt($("hintBtn"),"shake");
  }
  halt();
  place();
  rest();
  const way=spent() && solve(board,now,left());
  // Bez drogi do celu trzeba cofnąć. Taka rada nie zużywa podpowiedzi.
  if (spent() && !way) {
    jolt($("undoBtn"),"pulse");
    return speak("undo");
  }
  state.hintsUsedByLevel[board.id]=spent()+1;
  KB.save(state);
  if (!way) gaze();
  else {
    // Druga: kogo ruszyć, bez zdradzania dokąd.
    const [move]=way;
    if (!move) $("bell").classList.add("pulse");
    else if (move[0]==="n") jolt($("letterBtn"),"pulse");
    else tip=move[0]==="k" ? +move[1] : BEAR;
  }
  log("hint",{hintsUsed:spent()});
  refresh();
};

/* ---------- przyciski ---------- */
$("bell").append(sign(0));
$("againBtn").append(sign(1));
$("letterBtn").append(sign(2,1));
$("bell").onclick=ring;
$("againBtn").onclick=rewind;
$("letterBtn").onpointerdown=e => { if (!$("letterBtn").disabled) begin(e,{letter:true}); };
$("letterBtn").onclick=e => { if (e.detail===0) choose({letter:true}); };
$("undoBtn").onclick=() => {
  if (busy() || phase!=="play" || !round.moves.length) return;
  halt();
  round.moves.pop();
  now=round.moves.reduce((s,move) => play(board,s,move),board.start);
  rest();
  log("undo");
  KB.save(state);
  place();
  refresh();
  noise(120,900,.12,1500);
};
$("resetBtn").onclick=() => {
  if (busy()) return;
  log("reset");
  if (phase==="won") state.round=undefined;
  start(board.id,{reset:true});
};
$("nextBtn").onclick=() => start(state.curLevel);
$("btnLang").onclick=() => {
  if (busy()) return;
  lang=state.lang=txt("en","pl");
  KB.save(state);
  labels();
  refresh();
  speak(lines()[0]);
};

/* ---------- wybór planszy ---------- */
const COVERS = [
  () => [mind(0)],
  () => [photo("wardrobe"),mind(0,"chest","wardrobe")],
  () => [mind(0),mind(1,"clock","clock")],
  () => [vars(make("link"),{l:WINDOW}),vars(make("link"),{l:LOCKED}),sign(2,1)],
  () => [mind(0),mind(1,"bed","bed"),mind(2,"chest","bed")],
  () => [deepMind(1,mind(0))]
];
function showPage(n) {
  page=n;
  $("lesson").replaceChildren(...COVERS[page]());
  $("prev").disabled=page===0;
  $("more").disabled=page===CHAPTERS.length-1;
  $("levels").replaceChildren(...BOARDS.flatMap(({id,chapter},i) => {
    if (chapter!==page) return [];
    const button=make("","button"), done=state.solved.includes(id);
    button.textContent=(done ? "★ " : "")+(i+1);
    button.classList.toggle("won",done);
    button.classList.toggle("here",i===lvl);
    button.onclick=() => {
      // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
      if (i===lvl && phase==="play") return $("closeBtn").click();
      log("level_pick",{to:id});
      start(id);
    };
    return [button];
  }));
  $("picker").hidden=false;
}
$("lvlLabel").onclick=() => { if (!busy()) showPage(board.chapter); };
$("prev").onclick=() => showPage(page-1);
$("more").onclick=() => showPage(page+1);
$("closeBtn").onclick=() => { $("picker").hidden=true; };

/* ---------- pomoc ---------- */
$("helpBtn").onclick=() => {
  if (busy()) return;
  log("help_open");
  const legend=[
    [mind(0),"ola_no"],[mind(1,"clock","clock"),"tomek_yes"],[mind(0,"chest","clock"),"ola_wrong"],[deepMind(1,mind(0)),"idea"],
    [sign(0),"bell"],[sign(1),"reset"],[vars(make("link"),{l:WINDOW}),"window"],[sign(2,1),"letter"],
    ["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["↶","undo"],["▶","next"],["?","help"]
  ];
  $("legend").replaceChildren(...legend.map(([icon,key]) => {
    const button=make("","button",icon);
    button.ariaLabel=LINES[lang][key];
    button.onclick=() => speak(key);
    return button;
  }));
  $("helpOverlay").hidden=false;
  speak("intro");
};
$("vSpeakBtn").onclick=() => speak("intro");
$("vPlayBtn").onclick=() => {
  KB.stopSpeak();
  $("helpOverlay").hidden=true;
  log("intro_close");
};

/* ---------- zaproszenie na pierwszej planszy ---------- */
// Dłoń pokazuje gest: najpierw wyprowadza Olę, potem chowa prezent. Na końcu pulsuje dzwonek.
function invite() {
  $("hand")?.remove();
  if (lvl || phase!=="play" || state.solved.includes(board.id)) return;
  if (now.gift>=0) return $("bell").classList.toggle("pulse",fits(board,now));
  const who=now.at[0]===now.bear ? 0 : BEAR, from=spots(now)[who], lift=120*geo.u, hand=sign(4,1);
  const next=geo.rooms[board.near[now.bear][0]], box=inside(board.furniture.findIndex(f => f.room===now.bear));
  const spot=({x,y}) => `${x-20}px ${y}px`, a=spot({x:from.x,y:from.y-lift}), b=spot(who===BEAR ? box : {x:next.x+next.w/2,y:next.feet-lift});
  hand.id="hand";
  house.append(hand);
  hand.animate([{translate:a,opacity:0},{translate:a,opacity:1,offset:.15},{translate:b,opacity:1,offset:.75},{translate:b,opacity:0}],{duration:2300,iterations:Infinity,easing:"ease-in-out"});
}

new ResizeObserver(() => {
  const W=house.clientWidth, H=house.clientHeight, k=Math.min(W/geo.W,H/geo.H);
  // Trwającego przyjęcia nie układamy na nowo. Do następnej planszy cały dom się skaluje.
  if (phase!=="play") { house.style.transform=`translate(${(W-geo.W*k)/2}px,${H-geo.H*k}px) scale(${k})`; return; }
  if (W===geo.W && H===geo.H) return;
  drag?.cancel();
  halt();
  build();
  refresh();
  invite();
}).observe(house);
start(course.gap ?? (route.includes(state.curLevel) ? state.curLevel : route[0]));
invite();
