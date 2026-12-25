"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 20000, SEATS = 1.15;
const NOTES = {d:"#8d7fc0",h:"#e08a3c",c:"#4a93bd",r:"#e0574a",g:"#5fa052"};
const GOLD = "#ffb52e";

/* ---------- plansze ---------- */
const met = new Set();
const BOARDS = CHAPTERS.flatMap((rows,chapter) => rows.map(row => {
  const [id,who,...clues] = row.split(" "), board = {id:+id,chapter,who,clues,march:chapter===4,quiet:chapter===6};
  board.size = crew(board);
  // Plansza, którą trafia częściej niż co dziesiąty ślepy strzał, uczy, ale nie liczy się do opanowania.
  board.practice = solutions(board).length/arrangements(who,board.size).length>.1;
  // Zdanie z nowym słowem lektor powtarza po dobrym koncercie: teraz widać, co ono znaczy.
  board.fresh = clues.find(key => { const rule = parse(key).parts.map(p => p[0]).join(); return !met.has(rule) && met.add(rule); });
  return board;
}));
const IDS = BOARDS.map(b => b.id);

const state = KB.load();
state.done ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const course = KidsCourse.track(state,IDS,() => state.done.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
let lang = state.lang==="en" ? "en" : "pl";
let board, round, L, started, awake, waker, held, drag, won = false;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);

/* ---------- czas: koncert (show) zatrzymuje układanie, mowa (talk) nie ---------- */
const tracks = {};
let clock = 0, last = 0;
const run = (name,steps) => { tracks[name] = {steps:steps.sort((a,b) => a[0]-b[0]),at:0,ms:0,speed:1}; };
const busy = () => !!tracks.show;
function advance(ms) {
  for (const name of ["show","talk"]) {
    const track = tracks[name];
    if (!track) continue;
    track.ms += ms*track.speed;
    while (tracks[name]===track && track.at<track.steps.length && track.steps[track.at][0]<=track.ms) track.steps[track.at++][1]();
    if (tracks[name]===track && track.at===track.steps.length) delete tracks[name];
  }
}

/* ---------- wskazówki ---------- */
// Tyle lektor mówi zdanie, razem z chwilą na zrozumienie.
const sayMs = text => text.length*txt(82,76)+650;
const clueText = i => LINES[lang][board.clues[i]];
const sway = i => [...$("clues").children].forEach((el,k) => el.classList.toggle("say",k===i));
function tell(i,add) {
  sway(i);
  // Dopisane do kolejki zdanie nie ucina poprzedniego.
  if (add && window.KidsBridge?.speakAdd) KidsBridge.speakAdd(clueText(i),txt("pl-PL","en-US"),false);
  else KB.speak(clueText(i),lang);
}
// Na wejściu wszystkie po kolei. Ciche kartki tylko się poruszą.
function announce() {
  let at = 0;
  const steps = board.clues.map((_,i) => {
    const step = [at,() => board.quiet ? sway(i) : tell(i,i>0)];
    at += board.quiet ? 460 : sayMs(clueText(i))+200;
    return step;
  });
  run("talk",[...steps,[at,() => sway(-1)]]);
}
function hear(i) {
  if (busy()) return hurry();
  log("clue",{clue:i+1,quiet:board.quiet});
  $("clues").children[i].classList.remove("tip");
  if (board.quiet) { play("paper"); return jolt($("clues").children[i],"shake"); }
  play("pick");
  tell(i);
  run("talk",[[sayMs(clueText(i)),() => sway(-1)]]);
}
const CARDS = {
  pl:{d:["OSIOŁ","OSŁEM"],h:["PIES","PSEM"],c:["KOT","KOTEM"],r:["KOGUT","KOGUTEM"],g:["GĘŚ","GĘSIĄ"],on:["NAD"],under:["POD"],low:["NA","DOLE"],high:["NA","GÓRZE"],sleeps:["ŚPI"]},
  en:{d:["DONKEY"],h:["DOG"],c:["CAT"],r:["ROOSTER"],g:["GOOSE"],on:["ON"],under:["UNDER"],low:["AT THE","BOTTOM"],high:["ON","TOP"],sleeps:["SLEEPS"]}
};
function cardWords(key) {
  const words = CARDS[lang], {who,parts:[[rule,other]]} = parse(key);
  return [words[who][0],...words[rule],...other ? [words[other].at(-1)] : []];
}
const mark = i => round.last===undefined ? "" : holds(board.clues[i],round.last) ? "good" : "bad";
function drawClue(i,now = mark(i)) {
  const el = $("clues").children[i];
  el.classList.remove("good","bad");
  if (now) el.classList.add(now);
  const canvas = el.querySelector("canvas");
  paintOn(canvas,g => board.quiet ? now && medal(g,16,23,now,.85) : bubble(g,now));
}
function dealClues() {
  $("clues").replaceChildren(...board.clues.map((key,i) => {
    const el = make("button","clue"+(board.quiet ? " slip" : ""));
    if (board.quiet) el.append(...cardWords(key).map(word => Object.assign(make("span"),{textContent:word})));
    el.append(make("canvas"));
    el.ariaLabel = LINES[lang].clue;
    el.onclick = () => hear(i);
    return el;
  }));
  if (ready) drawClues();
}
const drawClues = () => board.clues.forEach((_,i) => drawClue(i));
const make = (tag,name = "") => Object.assign(document.createElement(tag),{className:name});
function paintOn(canvas,paint,res = 1) {
  const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(3,devicePixelRatio || 1), sharp = RES;
  canvas.width = w*k;
  canvas.height = h*k;
  const g = canvas.getContext("2d");
  g.scale(k,k);
  RES = k*res;
  paint(g,w,h);
  RES = sharp;
}
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- zwierzęta na scenie ---------- */
// Każde zwierzę samo dobiega do swojego miejsca (to), więc przebudowa wieży zawsze wygląda jak ruch, a nie przeskok.
const cast = {};
[..."dhcrg"].forEach((who,i) => { cast[who] = {x:-120,y:0,k:1,vx:0,vy:0,press:0,step:0,seed:i*1.7,act:"",from:0,ms:0,hit:-9}; });
let mood = {mode:"calm",open:-9,run:-9}, airs = [], shade;
const act = (who,name,ms,dir = 0) => Object.assign(cast[who],{act:name,ms,dir,from:clock});
// Im cięższy ładunek na lżejszym zwierzęciu, tym mocniej się ugina. Pole na palec zostaje duże.
const burden = (who,above) => Math.min(.06,.012*[...above].reduce((sum,a) => sum+BEASTS[a].heavy,0)/BEASTS[who].heavy);
// Wieża od dołu: stopy, ugięcie i wysokość każdego. Z tego samego liczy się miejsce pod palcem.
function tower(line) {
  let y = L.base[1];
  return [...line].map((who,i) => {
    const press = burden(who,line.slice(i+1)), tall = BEASTS[who].back*L.k*(1-press), feet = y;
    y -= tall;
    return {feet,press,tall};
  });
}

function settle(instant) {
  const moving = held?.moved, line = moving ? round.line.replace(held.who,"") : round.line, to = {}, floors = tower(line);
  // Szpara dla zwierzęcia, które właśnie niesie palec.
  const gap = moving && held.hover>=0 ? held.hover : line.length, space = moving ? BEASTS[held.who].back*L.k : 0;
  [...line].forEach((who,i) => {
    const {feet,press} = floors[i], past = i>=gap;
    to[who] = L.march ? {x:L.base[0]-(past ? i+1 : i)*L.step,y:L.base[1],k:L.k,press:0} : {x:L.base[0],y:past ? feet-space : feet,k:L.k,press};
  });
  [...board.who].forEach((who,i) => {
    const c = cast[who], [x,home] = L.homes[i];
    c.to = to[who] ?? {x,y:home,k:L.kg,press:0};
    c.seat = line.indexOf(who);
    if (instant) Object.assign(c,{...c.to,vx:0,vy:0});
    zone($("beasts").children[i],who,c);
  });
}
// Pola na palec: na wieży osobno tułów i wysunięta głowa, bo głowa sięga wyżej niż własny grzbiet.
function zone(el,who,{to:{x,y,k,press},seat}) {
  const b = BEASTS[who], [torso,face] = el.children, half = Math.max(24,b.back*k*(1-press)/2), stacked = seat>=0 && !L.march, chin = y-b.face[1]*k+half;
  const wide = L.march && seat>=0 ? L.step : Math.min(128*k,L.pitch), mid = L.march && seat>=0 ? x+82*k-wide/2 : x+13*k;
  const body = stacked ? [x-54*k,y-2*half,x+21*k,y] : [Math.max(0,mid-wide/2),y-Math.max(b.tall*k,52),Math.min(L.w,mid+wide/2),y+2];
  const head = stacked ? [x+21*k,chin-2*half,x+86*k,chin] : body, box = [0,1].map(i => Math.min(body[i],head[i])).concat([2,3].map(i => Math.max(body[i],head[i])));
  const set = (part,[left,top,right,bottom],[ox,oy]) => Object.assign(part.style,{left:left-ox+"px",top:top-oy+"px",width:right-left+"px",height:bottom-top+"px"});
  set(el,box,[0,0]);
  set(torso,body,box);
  set(face,head,box);
  face.hidden = !stacked;
}
const nearby = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)<1.5;
function step(c,dt) {
  const target = held?.moved && cast[held.who]===c ? held : c.to, stiff = target===held ? 900 : 230, damp = target===held ? 58 : 24;
  for (let left=dt;left>0;left-=.016) {
    const t = Math.min(.016,left);
    for (const [at,v] of [["x","vx"],["y","vy"]]) {
      c[v] = clamp(c[v]+((target[at]-c[at])*stiff-c[v]*damp)*t,-1500,1500);
      c[at] += c[v]*t;
    }
    c.k += (c.to.k-c.k)*Math.min(1,t*12);
    c.press += (c.to.press-c.press)*Math.min(1,t*9);
  }
  const speed = Math.hypot(c.vx,c.vy);
  c.step = speed>30 && c.seat<0 || L.march && speed>30 ? c.step+speed*dt/(46*c.k) : 0;
}
// Wygląd w tej chwili: mruganie, ogon, śpiew, fałsz, zdziwione spojrzenie na sąsiada.
function pose(who) {
  const c = cast[who], u = (clock-c.from)*1000/c.ms, on = u<1, sleeper = asleep===who, flyer = who==="r" || who==="g";
  const p = {tail:Math.sin(clock*2.4+c.seed),mood:(clock+c.seed)%4.1<.13 ? "shut" : "open",walk:c.step,load:c.load,squash:c.press,look:0,nod:0,sing:0,flap:0};
  if (held?.who===who && held.moved) return {...p,walk:clock*2.3,mood:"open",tail:Math.sin(clock*11),load:0,squash:0,flap:flyer ? .4+.5*Math.sin(clock*17) : 0,turn:clamp(c.vx/4200,-.16,.16)};
  if (sleeper) return {...p,mood:"shut",nod:.32,tuck:span(clock,c.from,c.from+.4),walk:0,squash:.02+.02*Math.sin(clock*1.8)};
  if (on && c.act==="sing") Object.assign(p,{sing:.3+.7*Math.abs(Math.sin(u*7)),mood:"shut",flap:flyer ? .35*Math.sin(u*20) : 0,tail:Math.sin(clock*9)});
  else if (on && c.act==="sour") Object.assign(p,{sing:.35+.4*Math.abs(Math.sin(u*13)),mood:"wide",nod:.09*Math.sin(u*44)});
  else if (on && c.act==="glance") Object.assign(p,{mood:"wide",look:c.dir,nod:.2*c.dir});
  else if (on && c.act==="call") Object.assign(p,{sing:.4+.6*Math.abs(Math.sin(u*6)),mood:"happy"});
  else if (won) Object.assign(p,{mood:"happy",tail:Math.sin(clock*8+c.seed)});
  else if (c.load>.9 && burden(who,round.line.slice(c.seat+1))>=.06) p.mood = p.mood==="shut" ? "shut" : "wide";
  return p;
}
let asleep = "";

/* ---------- klatka ---------- */
const front = $("front").getContext("2d");
let ratio = 1, painted = "", ready = false, work;
// Filc maluje się długo: karta z celem wchodzi na ekran pierwsza, a obrazki powstają zaraz po niej, po kawałku na klatkę.
function paintSoon(steps) {
  work = steps;
  (function next() {
    requestAnimationFrame(() => setTimeout(() => {
      const until = performance.now()+12;
      while (work===steps && performance.now()<=until) if (steps.next().done) return;
      if (work===steps) next();
    }));
  })();
}
function* scenery() {
  for (const texture of [FIBRES,GRAIN,TUFTS]) { texture(); yield; }
  const {chapter,who} = board, {room} = THEMES[chapter], spare = sheet(1,1).getContext("2d");
  if (!ready) {
    // Nowe tło powstaje na boku i wchodzi od razu całe.
    const canvas = sheet(L.w*ratio,L.h*ratio), g = canvas.getContext("2d"), parts = backdrop(g,L,chapter);
    g.scale(ratio,ratio);
    g.lineCap = g.lineJoin = "round";
    for (let done;!done;) {
      RES = ratio;
      ({done} = parts.next());
      RES = ratio*SEATS;
      yield;
    }
    for (const a of who) for (const part of ["body","head"]) { beast(spare,a,0,0,1,{},part); yield; }
    pane(spare,L,room,"calm",0);
    drawClues();
    yield;
    $("back").getContext("2d").drawImage(canvas,0,0);
    ready = true;
    yield;
  }
  // Zawczasu także ucieczka, żeby wielki finał się nie zaciął.
  if (!room) ESCAPES[chapter](spare,L,.5);
}
function fit() {
  const w = $("stage").clientWidth, h = $("stage").clientHeight;
  if (!w || !board) return;
  ratio = Math.min(2.6,devicePixelRatio || 1);
  L = plan(w,h,{march:board.march,count:board.who.length,size:board.size});
  const key = [w,h,ratio].join();
  if (!painted.startsWith(key)) {
    stamps.clear();
    for (const id of ["back","front"]) Object.assign($(id),{width:Math.round(w*ratio),height:Math.round(h*ratio)});
  }
  if (painted!==key+"/"+board.chapter) ready = false;
  painted = key+"/"+board.chapter;
  RES = ratio*SEATS;
  const {x,y,w:wide,h:high} = L.win, pad = 7;
  Object.assign($("window").style,{left:x-pad+"px",top:y-pad+"px",width:wide+2*pad+"px",height:high+2*pad+"px"});
  settle(true);
  paintSoon(scenery());
}
function draw() {
  if (!ready) return;
  const g = front, {room} = THEMES[board.chapter], escape = (clock-mood.run)/2.6, wide = {};
  g.setTransform(ratio,0,0,ratio,0,0);
  g.clearRect(0,0,L.w,L.h);
  const gone = won && escape>.12 && !room;
  pane(g,L,room,gone ? "empty" : mood.mode,clock,room ? escape : 0,room && escape>0 && escape<1.1 ? (...at) => faraway(...at,escape) : undefined);
  if (!room) {
    // Skrzydło drzwi: otwiera się z rozmachem, a trzaska za ostatnim zbójcą.
    doorway(g,L,span(clock,mood.open,mood.open+.16)*(1-span(clock,mood.open+.98,mood.open+1.08)));
    if (escape>0 && escape<1) ESCAPES[board.chapter](g,L,escape);
  }
  if (shade) lantern(g);
  if (inviting()) glow(g,L.base[0]+8*L.k,L.base[1]-4,96*L.k,"#ffe9a0",.34+.3*Math.sin(clock*4));
  const seated = [...round.line].filter(who => !(held?.moved && held.who===who)), waiting = [...board.who].filter(who => !round.line.includes(who) && !(held?.moved && held.who===who));
  for (const who of waiting.sort((a,b) => cast[a].y-cast[b].y)) {
    const c = cast[who], hop = jump(who);
    ground(g,c.x+8*c.k,c.y,56*c.k,8*c.k,.34-hop*.006);
    beast(g,who,c.x,c.y-hop,c.k,pose(who));
    if (asleep===who) zzz(g,c);
  }
  if (L.march) for (const who of seated) ground(g,cast[who].x+8*L.k,cast[who].y,56*L.k,8*L.k,.32);
  // Tułowie od dołu, potem wszystkie głowy: nogi wyższego nie zasłaniają pyska niższego.
  let sag = 0;
  seated.forEach((who,i) => {
    const c = cast[who], age = clock-c.hit, extra = age<.7 ? .13*Math.exp(-6*age)*Math.sin(age*20) : 0, p = pose(who);
    c.load = i<seated.length-1 && !L.march ? Math.min(1,(c.load || 0)+.12) : Math.max(0,(c.load || 0)-.12);
    const tremble = p.mood==="wide" && c.load ? .7*Math.sin(clock*46) : 0;
    wide[who] = [c.x+(L.march ? 0 : i*.8*Math.sin(clock*1.5+i*.25))+tremble,c.y+sag-jump(who),{...p,squash:c.press+extra}];
    if (!L.march) sag += BEASTS[who].back*c.k*extra;
  });
  for (const part of ["body","head"]) for (const who of seated) { const [x,y,p] = wide[who]; if (part==="body" && named?.has(who)) glow(g,x+12*L.k,y-26*L.k,62*L.k,"#fff0a8",.75); beast(g,who,x,y,cast[who].k,p,part); }
  if (held?.moved) { const c = cast[held.who]; beast(g,held.who,c.x,c.y,Math.max(L.k,L.kg),pose(held.who)); }
  weather(g,L,board.chapter,clock);
  airs = airs.filter(({from}) => clock-from<1.1);
  for (const {x,y,good,color,from} of airs) {
    const t = (clock-from)/1.1, {win} = L;
    if (good) note(g,lerp(x,win.x+win.w/2,ease(t)),lerp(y,win.y+win.h/2,ease(t))-46*Math.sin(Math.PI*t),color,.35*Math.sin(t*9),(.7+.6*Math.sin(Math.PI*t))*L.k,Math.min(1,4*(1-t)));
    else broken(g,x+12,y-6,t,1.15*L.k);
  }
}
let named;
const inviting = () => board.who.length<3 && !round.moves && !held && !won && !document.querySelector("dialog[open]");
// Podskok po dotknięciu, w zaproszeniu na pierwszych planszach i z radości.
function jump(who) {
  const c = cast[who], u = (clock-c.from)*1000/c.ms;
  if (u<1 && (c.act==="call" || c.act==="cheer")) return 13*c.k*Math.abs(Math.sin(u*Math.PI*(c.act==="cheer" ? 3 : 1)));
  return inviting() ? 9*Math.max(0,Math.sin(clock*3.2-[...board.who].indexOf(who)*1.4)) : 0;
}
function zzz(g,c) {
  const b = BEASTS[asleep];
  g.font = "900 16px system-ui,sans-serif";
  for (let i=0;i<3;i++) {
    const u = (clock*.45+i/3)%1;
    g.fillStyle = see("#fff6d8",Math.sin(Math.PI*u));
    g.fillText("z",c.x+(b.face[0]+14+16*u)*c.k,c.y-(b.face[1]-8+34*u)*c.k);
  }
}
function tick(now) {
  requestAnimationFrame(tick);
  const ms = Math.min(250,now-last);
  if (document.hidden || !L) { last = now; return; }
  const calm = !held && !busy() && !airs.length && [...board.who].every(who => nearby(cast[who],cast[who].to));
  // Gdy nic się nie dzieje, wystarczy połowa klatek.
  if (calm && ms<30) return;
  last = now;
  clock += ms/1000*(tracks.show?.speed || 1);
  advance(ms);
  for (const who of board.who) step(cast[who],ms/1000);
  draw();
}

/* ---------- układanie palcem ---------- */
// Miejsce, nad którym jest niesione zwierzę: 0 to dół wieży albo czoło orszaku, -1 to trawa.
function aim() {
  const line = round.line.replace(held.who,""), {base:[x,y],k} = L, {seat,from} = held;
  // Ledwie ruszone zostaje tam, gdzie stało.
  if (seat>=0 && Math.hypot(held.x-from[0],held.y-from[1])<30*k) return seat;
  if (L.march) return held.y>y+58 ? -1 : clamp(Math.round((x-held.x)/L.step),0,line.length);
  if (Math.abs(held.x-x)>112*k || held.y>y+65*k) return -1;
  // Liczy się środek niesionego zwierzęcia. Puszczone na kimś siada mu na grzbiecie, a przy jego nogach wciska się pod niego.
  const middle = held.y-BEASTS[held.who].back*k/2;
  return tower(line).filter(({feet,tall}) => middle<feet-.35*tall).length;
}
function grab(e,who) {
  if (busy()) return hurry();
  if (won) return poke(who);
  if (held) return;
  const c = cast[who], grip = [c.x-e.clientX,c.y-e.clientY];
  held = {who,x:c.x,y:c.y,from:[c.x,c.y],seat:round.line.indexOf(who),hover:-1,moved:false};
  drag = KidsSafeDrag.begin(e,{
    onMove(m,{moved}) {
      if (!moved) return;
      if (!held.moved) { held.moved = true; play("pick"); }
      held.x = m.clientX+grip[0];
      held.y = m.clientY+grip[1]-12;
      const hover = aim();
      if (hover!==held.hover) { held.hover = hover; if (hover>=0) play("hop"); }
      settle();
    },
    onCancel() { held = undefined; settle(); },
    onEnd(_,{moved}) {
      const {hover} = held;
      held = undefined;
      if (moved) place(who,hover); else poke(who);
    }
  });
}
// Śpioch nie podskakuje, tylko chrapie.
const nudge = (who,ms) => who===asleep ? play("snore") : act(who,"call",ms);
function poke(who) {
  log("beast",{who});
  if (who!==asleep) play("call",who);
  nudge(who,700);
  settle();
}
function place(who,to) {
  const rest = round.line.replace(who,""), line = to<0 ? rest : rest.slice(0,to)+who+rest.slice(to);
  if (line!==round.line) {
    round.moves++;
    log("place",{who,to:to+1,line});
  }
  round.line = line;
  play(...to<0 ? ["rustle"] : ["land",who]);
  if (to>=0) for (const under of L.march ? who : line.slice(0,to+1)) cast[under].hit = clock;
  KB.save(state);
  settle();
  refresh();
}
function refresh() {
  // Okno zaprasza, gdy jest co usłyszeć. Po fałszu dopiero, gdy coś się w wieży zmieni.
  $("window").classList.toggle("ready",round.line.length>=board.size && round.line!==round.last && !won && !busy());
  $("hintBtn").classList.toggle("asleep",!awake || won || spent()>=MAX_HINTS);
  $("hintBtn").textContent = "💡"+(MAX_HINTS-spent());
}

/* ---------- koncert ---------- */
function sing(who,good) {
  const c = cast[who], [x,y] = BEASTS[who].mouth;
  play(good ? "note" : "sour",who);
  act(who,good ? "sing" : "sour",good ? 640 : 1100);
  airs.push({x:c.x+x*c.k,y:c.y-y*c.k,good,color:NOTES[who],from:clock});
}
function press() {
  if (busy()) return hurry();
  if (won) return chorus();
  if (held) return;
  const {line} = round;
  if (line.length<board.size) {
    log("few",{line});
    play("boing");
    for (const who of line || board.who) act(who,"glance",1300,1);
    if (KidsVoice.remind("few")) speak("few");
    return;
  }
  delete tracks.talk;
  sway(-1);
  KB.stopSpeak();
  shade = named = undefined;
  // Fałszują ci, o których mówi niespełnione zdanie. Śpioch na wieży też.
  const bad = board.clues.filter(key => !holds(key,line)), sour = new Set(bad.flatMap(key => [...parse(key).all]));
  const end = 300+line.length*470+380;
  log("concert",{line,bad:bad.length});
  board.clues.forEach((_,i) => { drawClue(i,""); $("clues").children[i].classList.remove("tip"); });
  asleep = board.clues.find(key => key.endsWith("_sleeps") && holds(key,line))?.[0] || "";
  if (asleep) { cast[asleep].from = clock; play("snore"); }
  run("show",[
    ...[...line].map((who,i) => [300+i*470,() => sing(who,!sour.has(who))]),
    ...board.clues.map((key,i) => [end+i*190,() => { const ok = !bad.includes(key); play(ok ? "good" : "crack"); drawClue(i,ok ? "good" : "bad"); }]),
    [end+board.clues.length*190+160,() => bad.length ? miss(bad) : finish()]
  ]);
  refresh();
}
// Dotknięcie w czasie koncertu albo ucieczki tylko je przyspiesza.
function hurry() { tracks.show.speed = 2.6; }
function miss(bad) {
  const {line} = round, i = board.clues.indexOf(bad[0]);
  // Ten sam koncert drugi raz to słuchanie, a nie nowa pomyłka.
  if (line!==round.last) {
    round.fails++;
    round.last = line;
    const hints = KidsHints.finish(state,board.id,spent(),false), timeSec = seconds();
    flow.record({level:board.id,success:false,mistakes:round.fails,hints,timeSec});
    log("mistake",{line,bad});
    KB.logLevel(board.id,false,round.fails,hints,round.moves,timeSec);
  }
  delete tracks.show;
  awake = true;
  asleep = "";
  KB.save(state);
  refresh();
  play("giggle");
  mood.mode = "wave";
  // Zwierzęta z pękniętego zdania patrzą na siebie, a lektor je powtarza. Cichą kartkę czyta dopiero teraz, po własnej próbie dziecka.
  const ms = sayMs(clueText(i));
  run("talk",[[450,() => { tell(i); puzzle(bad[0],ms); }],[450+ms,() => sway(-1)],[2300,() => { mood.mode = "calm"; }]]);
}
function puzzle(key,ms) {
  const all = [...parse(key).all], {line} = round;
  for (const who of all) {
    const mates = all.filter(a => a!==who && line.includes(a)), mid = mates.reduce((sum,a) => sum+line.indexOf(a),0)/mates.length;
    act(who,"glance",ms,!mates.length || L.march ? 0 : mid>line.indexOf(who) ? -1 : 1);
  }
}
function finish() {
  if (won) return;
  won = true;
  const {id} = board, {fails,moves} = round, hints = KidsHints.finish(state,id,spent(),true), timeSec = seconds(), at = IDS.indexOf(id);
  const quick = flow.record({level:at+1,success:true,mistakes:fails,hints,timeSec}).level>at+2, all = () => IDS.every(n => state.done.includes(n));
  const before = all();
  if (!state.done.includes(id)) state.done.push(id);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tego samego rozdziału, ale nigdy tę z nowym słowem.
  const ahead = BOARDS[IDS.indexOf(course.next(id))];
  if (quick && state.skipped && ahead?.chapter===board.chapter && IDS.indexOf(ahead.id)>at && !ahead.fresh) {
    state.skipped.push(ahead.id);
    log("skip",{skipped:ahead.id});
  }
  const over = all() && !before;
  state.level = over ? IDS[0] : following();
  round.last = round.line;
  delete state.round;
  KB.save(state);
  // Powtórzone zdanie z nowym słowem zastępuje ogólną pochwałę, więc pada od razu i w całości.
  KIDS_STUDIO_CFG.quietWinCheer = !!board.fresh;
  KB.logLevel(id,true,fails,hints,moves,timeSec);
  KB.report(IDS.filter(n => state.done.includes(n)).length,all());
  refresh();
  party(over);
}
function following() {
  // Zostały same pominięte: teraz ich kolej i nic więcej nie omijamy.
  if (course.next(board.id)===undefined && state.skipped) state.skipped = false;
  return course.next(board.id) ?? IDS[(IDS.indexOf(board.id)+1)%IDS.length];
}
// Zdanie z nowym słowem jeszcze raz, już przy dobrej wieży: każdy podskakuje, gdy pada jego imię.
function lesson(i) {
  const text = clueText(i), all = [...parse(board.clues[i]).all], ms = sayMs(text)-650;
  return [
    [1500,() => { named = new Set(all); tell(i); }],
    ...all.map((who,k) => [1500+ms*k/all.length,() => nudge(who,620)]),
    [1500+ms+650,() => { named = undefined; sway(-1); }]
  ];
}
const chorus = () => { play("chord",round.line); for (const who of round.line) act(who,"sing",900); };
// Pełny akord, strach w oknie, trzask drzwi i ucieczka.
function party(over) {
  const i = board.clues.indexOf(board.fresh), {room} = THEMES[board.chapter];
  mood = {mode:"fright",open:-9,run:-9};
  chorus();
  run("show",[
    [620,() => { if (!room) { play("creak"); mood.open = clock; } }],
    [720,() => { mood.run = clock; play("patter"); }],
    [980,() => { for (const who of round.line) act(who,"cheer",1100); }],
    [1640,() => { if (!room) play("slam"); }],
    ...i<0 ? [] : lesson(i),
    [2900,() => {
      $("nextBtn").textContent = over ? "↺" : "▶";
      $("win").hidden = false;
      const line = round.line;
      paintOn($("prize").firstChild,(g,w,h) => [...line].forEach((who,k) => note(g,w/2+(k-(line.length-1)/2)*w/5.4,h*.68,GOLD,.12*(k%2 ? 1 : -1),h/40)),1.3);
      KidsLab.sfx("win");
    }]
  ]);
}

/* ---------- plansza ---------- */
function start(id,{reset=false} = {}) {
  drag?.cancel();
  delete tracks.show;
  delete tracks.talk;
  KB.stopSpeak();
  const opening = !board, before = board?.who || "";
  board = BOARDS.find(b => b.id===id) ?? BOARDS[0];
  const old = state.round, fits = old?.id===board.id && typeof old.line==="string" && [...old.line].every((who,i) => board.who.includes(who) && old.line.indexOf(who)===i);
  state.level = board.id;
  round = state.round = {id:board.id,line:"",moves:0,fails:0,...fits ? old : {}};
  if (reset) { round.line = ""; delete round.last; }
  won = false;
  asleep = "";
  shade = named = undefined;
  airs = [];
  mood = {mode:"calm",open:-9,run:-9};
  started = Date.now();
  if (!reset) {
    awake = round.fails>0;
    clearTimeout(waker);
    waker = setTimeout(() => { awake = true; refresh(); },WAKE_MS);
  }
  $("win").hidden = $("picker").hidden = true;
  $("beasts").replaceChildren(...[...board.who].map(who => {
    const el = make("button","beast");
    el.dataset.who = who;
    el.append(make("i"),make("i"));
    el.onpointerdown = e => grab(e,who);
    el.onclick = e => { if (e.detail===0) busy() ? hurry() : poke(who); };
    return el;
  }));
  const seats = Object.fromEntries([...board.who].map(who => [who,{...cast[who]}]));
  fit();
  // Kto był na poprzedniej planszy, idzie od miejsca, gdzie stał. Nowi wbiegają z lewej.
  if (!opening) for (const who of board.who) Object.assign(cast[who],before.includes(who) ? {x:seats[who].x,y:seats[who].y,k:seats[who].k} : {x:-100-60*Math.random()});
  dealClues();
  labels();
  refresh();
  KB.save(state);
  log("level_start",{step:IDS.indexOf(board.id)+1,chapter:board.chapter+1,scored:!board.practice,practice:board.practice,reset});
  if (reset) return;
  const cue = goalKey(), fresh = KidsVoice.changedGoal(cue);
  if (!opening || !KidsStart.goal(LINES[lang][cue],lang,announce)) run("talk",[[fresh ? sayMs(LINES[lang][cue]) : 550,announce]]);
  if (fresh) speak(cue);
}
const goalKey = () => board.quiet ? "read" : board.march ? "march" : "goal";

/* ---------- żarówka ---------- */
// Cienie w kręgu latarni na ścianie chaty. Litera to zwierzę, kropka ktokolwiek, falka odstęp; od dołu albo od czoła.
function strip(key) {
  const {who,parts:[[rule,o],second]} = parse(key);
  if (second) return o+"~"+who+"~"+second[1];
  return {low:who+"..",high:".."+who,first:who+"..",last:".."+who,notlow:"."+who,nothigh:who+".",on:o+who,under:who+o,ahead:who+o,after:o+who,above:o+"~"+who,below:who+"~"+o,apart:o+"."+who,mid:o[0]+who+o[1],amid:o[0]+who+o[1],sleeps:"z"+who}[rule];
}
function shadows(key) {
  const items = [...strip(key)], tall = a => a==="." ? 34 : a==="~" ? 30 : a==="z" ? 0 : BEASTS[a].back, row = L.march;
  const long = row ? items.length*112+24 : items.reduce((sum,a) => sum+tall(a),0)+48, size = 2*L.lamp/(row ? long+20 : Math.max(150,long+26)), res = ratio*size;
  const canvas = sheet(2*L.lamp*ratio,2*L.lamp*ratio), g = canvas.getContext("2d"), sharp = RES;
  g.scale(res,res);
  g.translate(L.lamp/size,L.lamp/size);
  RES = ratio*SEATS;
  let x = row ? long/2-92 : -12, y = row ? 34 : long/2-6;
  g.fillStyle = "rgba(0,0,0,.42)";
  for (const a of items) {
    if (a===".") g.fill(box(x-34,y-32,row ? 72 : 78,30,15).path);
    else if (a==="~") for (const d of [5,14,23]) g.fill(oval(x+4,y-d,3).path);
    else if (a!=="z") beast(g,a,x,y,1,{tuck:items[0]==="z" ? 1 : 0});
    if (row) x -= a==="~" ? 40 : 112; else y -= tall(a);
  }
  if (items[0]==="z") { g.font = "900 34px system-ui,sans-serif"; g.fillStyle = "#000"; g.fillText("z z",30,-52); }
  RES = sharp;
  g.globalCompositeOperation = "source-atop";
  g.setTransform(1,0,0,1,0,0);
  g.fillStyle = "rgba(44,22,48,.86)";
  g.fillRect(0,0,canvas.width,canvas.height);
  return {canvas,from:clock};
}
function lantern(g) {
  const age = clock-shade.from, a = Math.min(span(age,0,.3),1-span(age,shade.ms-.5,shade.ms)), {lamp:r,wall:[x,y]} = L;
  if (age>shade.ms) { shade = undefined; return; }
  g.save();
  g.globalAlpha = a;
  const light = g.createRadialGradient(x,y,r*.2,x,y,r*1.12);
  for (const [at,c] of [[0,"#fff3c4"],[.8,"#ffdc8c"],[.9,"rgba(255,210,120,.75)"],[1,"rgba(255,200,110,0)"]]) light.addColorStop(at,c);
  g.fillStyle = light;
  g.fillRect(x-r*1.2,y-r*1.2,2.4*r,2.4*r);
  g.drawImage(shade.canvas,x-r,y-r,2*r,2*r);
  g.restore();
}
// Najłatwiej zacząć od zdania, które z niespełnionych zostawia najmniej ustawień.
const easiest = keys => keys.map(key => [solutions({who:board.who,clues:board.clues.filter(k => k===key || k.endsWith("_sleeps"))}).length,key]).sort((a,b) => a[0]-b[0])[0][1];
function hint() {
  if (busy()) return hurry();
  if (won || spent()>=MAX_HINTS || !awake) {
    if (!won) log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    play("boing");
    return jolt($("hintBtn"),"shake");
  }
  const unmet = board.clues.filter(key => !holds(key,round.line));
  if (!unmet.length) { jolt($("window"),"ready"); return speak("window"); }
  const key = spent() ? easiest(unmet) : unmet[0], i = board.clues.indexOf(key), ms = sayMs(clueText(i));
  state.hintsUsedByLevel[board.id] = spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent(),clue:i+1});
  if (spent()===1) {
    // Mostek lektora nie umie mówić wolniej, więc zdanie pada dwa razy, z przerwą na obejrzenie cieni.
    shade = Object.assign(shadows(key),{ms:(2*ms+2200)/1000});
    tell(i);
    run("talk",[[ms,() => sway(-1)],[ms+700,() => tell(i,true)],[2*ms+700,() => sway(-1)]]);
  } else {
    tell(i);
    run("talk",[[ms,() => { sway(-1); $("clues").children[i].classList.add("tip"); }]]);
  }
  refresh();
}

/* ---------- przyciski ---------- */
$("window").onclick = press;
// Stuknięcie obok, na przykład w pusty kamień, pokazuje, kogo można przenieść.
$("stage").addEventListener("pointerdown",e => {
  if (e.target.closest("button")) return;
  if (busy()) return hurry();
  const free = [...board.who].filter(who => !round.line.includes(who));
  play("hop");
  for (const who of won || !free.length ? round.line : free) act(who,"cheer",800);
});
$("resetBtn").onclick = () => { log("reset"); play("rustle"); start(board.id,{reset:true}); };
$("nextBtn").onclick = () => start(state.level);
$("hintBtn").onclick = hint;
$("btnLang").onclick = () => {
  if (busy()) return hurry();
  lang = state.lang = txt("en","pl");
  KB.save(state);
  KB.stopSpeak();
  labels();
  dealClues();
  if (board.quiet) speak(goalKey()); else announce();
};
function labels() {
  window.KIDS_STUDIO_CFG.lang = txt("pl-PL","en-US");
  document.documentElement.lang = lang;
  $("btnLang").textContent = lang.toUpperCase();
  $("lvlLabel").textContent = IDS.indexOf(board.id)+1;
  $("intro").textContent = LINES[lang].intro;
  $("vPlayBtn").textContent = txt("▶ GRAJ!","▶ PLAY!");
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",window:"window",nextBtn:"next",prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel = LINES[lang][key];
  for (const el of $("beasts").children) el.ariaLabel = CARDS[lang][el.dataset.who][0].toLowerCase();
}

/* ---------- wybór planszy i pomoc ---------- */
let page = 0;
const covers = [];
// Okładka rozdziału: jego własna scena z typowym ustawieniem.
function cover(chapter) {
  return covers[chapter] ??= (() => {
    const line = ["dc","dhc","ghcr","ghd","rcdh","cghdr","dcr"][chapter], march = chapter===4, M = plan(480,360,{march,count:line.length,size:line.length}), sharp = RES;
    const canvas = sheet(480,360), g = canvas.getContext("2d");
    g.lineCap = g.lineJoin = "round";
    RES = 1;
    for (const _ of backdrop(g,M,chapter));
    pane(g,M,THEMES[chapter].room,"calm",1);
    let y = M.base[1];
    const at = [...line].map((who,i) => { const spot = march ? [M.base[0]-i*M.step,y] : [M.base[0]-40,y]; if (!march) y -= BEASTS[who].back*M.k; return spot; });
    for (const part of ["body","head"]) [...line].forEach((who,i) => beast(g,who,...at[i],M.k,{load:!march && i<line.length-1 ? 1 : 0},part));
    RES = sharp;
    return canvas;
  })();
}
function showPage(n) {
  page = n;
  $("picker").hidden = false;
  paintOn($("lesson").firstChild,(g,w,h) => g.drawImage(cover(page),0,0,w,h));
  $("prev").disabled = page===0;
  $("more").disabled = page===CHAPTERS.length-1;
  $("levels").replaceChildren(...BOARDS.filter(b => b.chapter===page).map(b => {
    const el = make("button"), done = state.done.includes(b.id);
    el.textContent = (done ? "★ " : "")+(IDS.indexOf(b.id)+1);
    el.classList.toggle("won",done);
    el.classList.toggle("here",b===board);
    el.onclick = () => {
      if (b===board && !won) return $("closeBtn").click();
      log("level_pick",{to:b.id});
      start(b.id);
    };
    return el;
  }));
}
$("lvlLabel").onclick = () => showPage(board.chapter);
$("prev").onclick = () => showPage(page-1);
$("more").onclick = () => showPage(page+1);
$("closeBtn").onclick = () => { $("picker").hidden = true; };

const LEGEND = {
  drag:g => { beast(g,"h",26,54,.42); beast(g,"c",26,33,.42); },
  clue:g => { g.scale(.9,.9); bubble(g,""); },
  broken:g => { g.scale(.9,.9); bubble(g,"bad"); },
  window:g => { g.translate(-5,106); g.scale(.58,.58); pane(g,{hut:{x:0,y:0,k:1}},0,"calm",1); }
};
$("helpBtn").onclick = () => {
  log("help_open");
  $("helpOverlay").hidden = false;
  $("legend").replaceChildren(...["drag","clue","broken","window",["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],["▶","next"]].map(item => {
    const el = make("button"), key = item[1].length>1 ? item[1] : item;
    if (LEGEND[item]) el.append(make("canvas")); else el.textContent = item[0];
    el.ariaLabel = LINES[lang][key];
    el.onclick = () => speak(key);
    return el;
  }));
  for (const [i,key] of Object.keys(LEGEND).entries()) paintOn($("legend").children[i].firstChild,LEGEND[key]);
  delete tracks.talk;
  sway(-1);
  speak("intro");
};
$("vSpeakBtn").onclick = () => speak("intro");
$("vPlayBtn").onclick = () => {
  KB.stopSpeak();
  $("helpOverlay").hidden = true;
  log("intro_close");
  KidsStart.resume();
};

// Głosy rozpakowują się przy pierwszym dotknięciu, zanim ktokolwiek zaśpiewa.
addEventListener("click",ears,{once:true,capture:true});
new ResizeObserver(() => { if (!board) return; drag?.cancel(); fit(); }).observe($("stage"));
start(course.gap ?? state.level ?? IDS[0]);
last = performance.now();
requestAnimationFrame(tick);
