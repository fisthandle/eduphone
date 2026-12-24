"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 20000, QUARTER = Math.PI/2;
const route = BOARDS.map(({id})=>id), boardOf = new Map(BOARDS.map(b=>[b.id,b]));
const clamp = (low,x,high) => Math.max(low,Math.min(high,x));
const calm = matchMedia("(prefers-reduced-motion:reduce)");

const state = KB.load();
state.solved ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
state.homes ??= {};
const course = KidsCourse.track(state,route,()=>state.solved.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
const scene = $("scene"), front = $("front").getContext("2d");
let lang = state.lang==="en" ? "en" : "pl";
let board, round, started, view, awake, waker, painted = false, won = 0, tip;
// Obraz dogania stan gry: kąt stołu, blask lamp, klocki w locie i klocek trzymany w palcach.
let angle = 0, light = 1, glow = 0, held, aim, chosen, lead = false, drag;
const flights = new Map();
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const intro = () => board.take ? "introTake" : "intro";
const heights = () => round.cells.map(c=>c.length);
const inRoom = () => RULES.turned(heights(),round.turn);
const inBox = () => round.box.filter(id=>id!==null).length;
const lampsOn = () => !board.dark || round.lit;

/* ---------- dźwięk ---------- */
let audio, hiss;
function sound(play) {
  try {
    audio ??= new AudioContext();
    audio.resume();
    play(audio,audio.currentTime);
  } catch (_) {}
}
function burst(ms,pitch,sharp,volume,after=0) {
  sound((a,now)=>{
    if (!hiss) {
      hiss = a.createBuffer(1,a.sampleRate/2,a.sampleRate);
      const wave = hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i] = Math.random()*2-1;
    }
    const from = now+after/1000, source = a.createBufferSource(), band = a.createBiquadFilter(), gain = a.createGain();
    source.buffer = hiss;
    band.type = "bandpass";
    band.frequency.value = pitch;
    band.Q.value = sharp;
    gain.gain.setValueAtTime(volume,from);
    gain.gain.exponentialRampToValueAtTime(.0001,from+ms/1000);
    source.connect(band).connect(gain).connect(a.destination);
    source.start(from);
    source.stop(from+ms/1000);
  });
}
// Stuk drewna: krótki szum w trzech wąskich pasmach. Wysoka wieża stuka niżej.
function knock(level,force=1) {
  const pitch = 900*.8**level;
  burst(120,pitch,14,1.6*force);
  burst(70,pitch*2.4,12,.9*force);
  burst(24,pitch*5,4,.35*force);
}
const tick = () => burst(18,2600,6,.5);
const click = () => { burst(16,3200,3,.9); burst(30,900,5,1.1,45); };

/* ---------- układ i płótna ---------- */
function fit() {
  view = ROOM.plan(scene.clientWidth,scene.clientHeight,round.box.length,!!board.take);
  Object.assign($("lampBtn").style,{left:view.lamp.x+"px",top:view.lamp.y+"px",width:view.lamp.size+"px",height:view.lamp.size+"px"});
  if (!painted) return;
  for (const id of ["back","dim","front"]) {
    $(id).width = view.W*view.v.d;
    $(id).height = view.H*view.v.d;
  }
  const sides = board.B ? ["A","B"] : ["A"];
  const paint = (id,dark) => ROOM.paint($(id).getContext("2d"),view,{sides,plan:!!board.T,dark,holes:!!board.take});
  paint("back",false);
  if (board.dark) paint("dim",true);
  show();
}
function show() {
  if (!painted) return;
  $("dim").classList.toggle("off",!board.dark || !!round.lit);
  ROOM.button($("lampBtn").firstElementChild,view.lamp.size,won || round.lit || (!board.dark && glow>0));
  $("lampBtn").classList.toggle("call",!won && calls());
  stir();
}
// Na pierwszych planszach i po podpowiedzi lampa sama prosi o zapalenie, gdy cień już pasuje.
// Na pierwszej ciemnej prosi zawsze po opróżnieniu pudełka, więc niczego nie zdradza.
// Musi dać true albo false: classList.toggle z undefined przełącza klasę na zmianę.
const calls = () => board.tell==="dark" ? !round.lit && !inBox() : (tip?.lamp || !!board.practice && lampsOn()) && ready();
const ready = () => !RULES.wrong(board,inRoom()).length && (!board.take || inBox()===board.take);

let waiting = false, last = 0;
function stir() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(()=>{
    waiting = false;
    const now = performance.now(), ms = clamp(1,now-last,50);
    last = now;
    if (step(ms,now)) stir();
  });
}
// Jedna klatka. Zwraca true, dopóki coś się porusza.
function step(ms,now) {
  let more = false;
  const goal = round.turn*QUARTER;
  if (!drag?.spin && angle!==goal) {
    const way = goal-angle, by = calm.matches ? way : way*(1-Math.exp(-ms/70));
    angle = Math.abs(way)<.004 ? goal : angle+by;
    more = true;
  }
  const shine = lampsOn() ? 1 : 0;
  if (light!==shine) {
    light = calm.matches ? shine : light+clamp(-ms/240,shine-light,ms/240);
    more = true;
  }
  if (glow>0) {
    glow = Math.max(0,glow-ms/900);
    more = true;
  }
  for (const [id,f] of flights) {
    f.t = calm.matches ? 1 : Math.min(1,f.t+ms/f.ms);
    if (f.t===1) {
      flights.delete(id);
      f.land?.();
    }
    more = true;
  }
  if (((lead || won || tip || round.marks.length) && !calm.matches) || ROOM.shaking()) more = true;
  ROOM.draw(front,view,{board,round,angle,light,glow,held,aim,chosen,flights,tip,lead,won,now,calm:calm.matches});
  return more;
}

/* ---------- ruchy ---------- */
// Każdy ruch zmienia stan od razu, a lot klocka tylko go pokazuje.
function act(name,info,change) {
  change();
  round.moves++;
  round.fresh = true;
  round.lit = false;
  // Ślad próby gaśnie tam, gdzie cień już pasuje. W ciemności zostaje cały, bo inaczej zdradzałby wynik.
  if (!board.dark && round.marks.length) {
    const bad = RULES.wrong(board,inRoom());
    round.marks = round.marks.filter(m=>bad.some(w=>w.side===m.side && w.i===m.i && w.w===m.w));
  }
  // Przestawianie pokazuje dłoń dopiero, gdy w pudełku nic nie zostało, a cień jeszcze nie pasuje.
  lead = board.lead==="move" && name==="put" && !inBox() && !ready();
  tip = undefined;
  KB.save(state);
  log(name,info);
  show();
}
function fly(id,from,ms,land) {
  flights.set(id,{from,t:0,ms,land});
}
function drop(slot,cell,from) {
  const id = round.box[slot], level = round.cells[cell].length;
  act("put",{cell,floor:level+1,box:inBox()-1},()=>{
    round.box[slot] = null;
    round.cells[cell].push(id);
  });
  fly(id,from ?? {slot},from ? 210 : 430,()=>knock(level));
  chosen = undefined;
}
function take(cell,from) {
  const id = round.cells[cell].at(-1), slot = round.box.indexOf(null);
  act("take",{cell,floor:round.cells[cell].length,box:inBox()+1},()=>{
    round.cells[cell].pop();
    round.box[slot] = id;
  });
  fly(id,from ?? {cell,level:round.cells[cell].length},from ? 200 : 380,()=>knock(1,.7));
}
function move(cell,to,from) {
  const id = round.cells[cell].at(-1), level = round.cells[to].length;
  act("move",{cell,to,floor:level+1},()=>{
    round.cells[cell].pop();
    round.cells[to].push(id);
  });
  fly(id,from,210,()=>knock(level));
}
// Nic się nie da zrobić: głuche stuknięcie i drgnięcie, żeby dotknięcie nie przeszło bez echa.
function refuse(cell) {
  knock(4,.6);
  ROOM.shake(cell);
  stir();
}
function tap({kind,slot,cell}) {
  if (kind==="box" && board.take) {
    // Klocek z tacy wraca dotknięciem na wieżę, z której pochodzi. Numery klocków idą pole po polu.
    let left = round.box[slot];
    const from = board.start.findIndex(k=>(left -= k)<0);
    return round.cells[from].length<RULES.TOP ? drop(slot,from) : refuse(from);
  }
  if (kind==="box") {
    chosen = chosen===slot ? undefined : slot;
    knock(1,.4);
    return stir();
  }
  if (kind==="lamp") {
    // Małe lampy tylko świecą. Sprawdza ta wielka, więc to ona się odzywa.
    knock(2,.4);
    return jolt($("lampBtn"),"hop");
  }
  if (kind!=="cube" && kind!=="cell") {
    knock(4,.4);
    ROOM.shake("table");
    return stir();
  }
  const high = round.cells[cell].length;
  if (board.take) {
    if (high && inBox()<board.take) return take(cell);
    return refuse(high ? "box" : cell);
  }
  if (!inBox()) {
    if (KidsVoice.remind(LINES[lang].empty)) speak("empty");
    return refuse("box");
  }
  if (high>=RULES.TOP) return refuse(cell);
  drop(round.box[chosen]!=null ? chosen : round.box.findLastIndex(id=>id!==null),cell);
}

/* ---------- palec ---------- */
const at = e => { const r = scene.getBoundingClientRect(); return [e.clientX-r.left,e.clientY-r.top]; };
scene.onpointerdown = e => {
  if (!e.isPrimary || e.button || won || drag) return;
  const [x,y] = at(e), hit = ROOM.hit(view,round,angle,x,y);
  let was = [x,y], turned = 0;
  aim = hit.cell;
  stir();
  drag = KidsSafeDrag.begin(e,{captureEl:scene,
    onMove(m,{moved}) {
      const now = at(m);
      if (!moved) return;
      if (!held && !drag.spin) {
        const grab = hit.kind==="box" ? hit : hit.kind==="cube" && round.cells[hit.cell].length ? hit : undefined;
        if (grab) held = {id:grab.kind==="box" ? round.box[hit.slot] : round.cells[hit.cell].at(-1),slot:hit.slot,cell:hit.cell};
        else drag.spin = true;
        aim = undefined;
        if (grab) knock(0,.25);
      }
      if (held) {
        // Klocek unosi się nad palcem, żeby było widać, nad którym polem wisi.
        [held.x,held.y] = [now[0],now[1]-view.v.a*.75];
        held.aim = ROOM.target(view,round,angle,held);
      } else {
        const by = ROOM.twist(view,was,now), before = Math.round(angle/QUARTER*6);
        angle += by;
        turned += by;
        if (Math.round(angle/QUARTER*6)!==before) tick();
      }
      was = now;
      stir();
    },
    onEnd() {
      const spin = drag.spin, h = held;
      release();
      if (h) return settle(h);
      if (!spin) return tap(hit);
      // Wystarczy ćwierć ćwierćobrotu, żeby stół sam dojechał do następnego boku.
      const quarters = Math.round(turned/QUARTER) || (Math.abs(turned)>.33 ? Math.sign(turned) : 0);
      if (quarters) act("turn",{by:quarters},()=>{ round.turn += quarters; });
      stir();
    },
    onCancel() {
      const h = held;
      release();
      if (h) fly(h.id,{x:h.x,y:h.y},220);
      stir();
    }
  });
};
function release() {
  drag = held = aim = undefined;
}
function settle({id,slot,cell,aim:to,x,y}) {
  const from = {x,y};
  if (to!==undefined && to!==cell) return slot!==undefined ? drop(slot,to,from) : move(cell,to,from);
  if (to===undefined && cell!==undefined && round.box.includes(null)) return take(cell,from);
  fly(id,from,220,()=>knock(2,.5));
  stir();
}

/* ---------- wielka lampa ---------- */
$("lampBtn").onclick = () => {
  if (won || drag) return;
  click();
  glow = 1;
  round.lit = true;
  lead = false;
  const bad = RULES.wrong(board,inRoom()), short = !!board.take && inBox()<board.take;
  if (!bad.length && !short) return finish();
  // Nieruszona plansza albo to samo drugi raz: światło błyśnie, ale to nie jest nowa próba.
  const attempt = round.fresh && bad.length>0;
  round.fresh = false;
  round.marks = bad;
  log("lamp",{ok:false,missing:bad.filter(w=>w.gap).length,over:bad.filter(w=>!w.gap).length,attempt});
  if (attempt) {
    round.slips++;
    const hints = KidsHints.finish(state,board.id,spent(),false), timeSec = seconds();
    flow.record({level:route.indexOf(board.id)+1,success:false,mistakes:round.slips,hints,timeSec});
    KB.logLevel(board.id,false,round.slips,hints,round.moves,timeSec);
    if (!awake) wake();
  }
  KB.save(state);
  if (bad.length) {
    KidsLab.sfx("bad");
    const key = bad[0].gap ? "gap" : "extra";
    if (KidsVoice.introduce(key,board.id)) speak(key);
  } else {
    ROOM.shake("holes");
    if (KidsVoice.remind(LINES[lang].more)) speak("more");
  }
  show();
};
function finish() {
  const {slips,moves} = round, timeSec = seconds(), id = board.id;
  const hints = KidsHints.finish(state,id,spent(),true), first = !state.solved.includes(id);
  const at = route.indexOf(id), quick = flow.record({level:at+1,success:true,mistakes:slips,hints,timeSec}).level>at+2;
  const end = first && route.every(other=>other===id || state.solved.includes(other));
  if (first) state.solved.push(id);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę tego samego rozdziału. Wróci na końcu.
  // Tej, która uczy czegoś nowego, nie omijamy nigdy.
  const ahead = boardOf.get(course.next(id));
  if (quick && state.skipped && ahead && route.indexOf(ahead.id)>at && ahead.chapter===board.chapter && !ahead.home && !ahead.tell && !ahead.lead) {
    state.skipped.push(ahead.id);
    log("skip",{skipped:ahead.id});
  }
  won = performance.now();
  tip = undefined;
  round.marks = [];
  state.curLevel = end ? route[0] : following();
  if (board.home) state.homes[id] = {cells:round.cells,turn:round.turn};
  delete state.round;
  KB.save(state);
  log("lamp",{ok:true});
  KB.logLevel(id,true,slips,hints,moves,timeSec);
  KB.report(state.solved.length,state.solved.length===BOARDS.length);
  $("prize").replaceChildren(ROOM.portrait(round.cells,angle,54,id));
  $("nextBtn").textContent = end ? "↺" : "▶";
  $("win").hidden = false;
  KidsLab.sfx("win");
  show();
}
function following() {
  if (course.next(board.id)===undefined && state.skipped) state.skipped = false;
  return course.next(board.id) ?? route[(route.indexOf(board.id)+1)%route.length];
}

/* ---------- karta „zbuduj to naprawdę”: bez oceny, zawsze można ją pominąć ---------- */
let home;
function openHome(id,then) {
  const {cells,turn} = state.homes[id];
  home = {id,cells,angle:turn*QUARTER,then};
  log("home_card",{built:id,practice:true});
  $("homeCard").hidden = false;
  drawHome();
  speak("home");
}
function drawHome() {
  const wide = innerWidth>innerHeight, w = Math.min($("homeCard").clientWidth-(wide ? 220 : 40),wide ? 430 : 480), h = Math.min(w*(wide ? .6 : 1.05),$("homeCard").clientHeight-(wide ? 95 : 180));
  ROOM.homely($("homePic"),w,h,home.cells,home.angle,home.id);
}
$("homePic").onpointerdown = e => {
  let last = e.clientX;
  KidsSafeDrag.begin(e,{captureEl:$("homePic"),onMove(m) {
    home.angle -= (m.clientX-last)/90;
    last = m.clientX;
    drawHome();
  }});
};
$("homeSay").onclick = () => speak("home");
$("homeGo").onclick = () => {
  KB.stopSpeak();
  $("homeCard").hidden = true;
  home.then?.();
};

/* ---------- plansza ---------- */
function deal() {
  let id = 0;
  const cells = board.start.map(k=>Array.from({length:k},()=>id++)), used = id;
  const box = board.take ? Array(board.take).fill(null) : [...Array.from({length:board.box},()=>id++),...Array(used).fill(null)];
  return {id:board.id,cells,box,turn:0,moves:0,slips:0,marks:[],fresh:false,lit:false};
}
function start(id,{again=false}={}) {
  drag?.cancel();
  const opening = !board, other = board?.id!==id, slips = again && !won ? round.slips : 0;
  board = boardOf.get(id) ?? BOARDS[0];
  state.curLevel = board.id;
  if (again || state.round?.id!==board.id) state.round = {...deal(),slips};
  round = state.round;
  won = 0;
  tip = chosen = undefined;
  flights.clear();
  angle = round.turn*QUARTER;
  light = lampsOn() ? 1 : 0;
  glow = 0;
  lead = !!board.lead && board.lead!=="move" && !round.moves;
  started = Date.now();
  $("win").hidden = true;
  $("picker").hidden = true;
  if (other) {
    awake = false;
    clearTimeout(waker);
    waker = setTimeout(wake,WAKE_MS);
  }
  fit();
  labels();
  KB.save(state);
  log("level_start",{chapter:board.chapter+1,scored:!board.practice,practice:!!board.practice,reset:again});
  if (again) return;
  if (board.tell && KidsVoice.changedGoal(board.tell)) speak(board.tell);
  else if (KidsVoice.introduce(board.take ? "take" : "goal",board.id) || opening) speak(board.take ? "take" : "goal");
}
function wake() {
  awake = true;
  labels();
}
function labels() {
  window.KIDS_STUDIO_CFG.lang = txt("pl-PL","en-US");
  document.documentElement.lang = lang;
  $("btnLang").textContent = lang.toUpperCase();
  $("lvlLabel").textContent = board.id;
  $("intro").textContent = LINES[lang][intro()];
  $("vPlayBtn").textContent = txt("▶ GRAJ!","▶ PLAY!");
  $("hintBtn").textContent = "💡"+(MAX_HINTS-spent());
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",nextBtn:"next",lampBtn:"lamp",
    closeBtn:"level",vSpeakBtn:intro(),homeSay:"home",homeGo:"next"
  })) $(id).ariaLabel = LINES[lang][key];
}

/* ---------- podpowiedzi ---------- */
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}
$("hintBtn").onclick = () => {
  if (drag || won) return;
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    return jolt($("hintBtn"),"nope");
  }
  const bad = RULES.wrong(board,inRoom());
  if (ready()) {
    // Wszystko już pasuje, brakuje tylko lampy. To nic nie kosztuje.
    tip = {lamp:true};
    speak("press");
    return show();
  }
  let line;
  if (!tip?.wall && bad.length && spent()%2===0) {
    tip = {wall:bad[0]};
    line = bad[0].gap ? "gap" : "extra";
  } else {
    tip = {cell:RULES.advice(board,heights(),inBox(),round.turn)};
    line = "tower";
  }
  state.hintsUsedByLevel[board.id] = spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent(),kind:tip.wall ? "wall" : "tower"});
  labels();
  show();
  speak(line);
};

/* ---------- przyciski ---------- */
$("resetBtn").onclick = () => {
  if (drag) return;
  log("reset");
  start(board.id,{again:true});
};
$("nextBtn").onclick = () => {
  const go = () => start(state.curLevel);
  $("win").hidden = true;
  board.home ? openHome(board.id,go) : go();
};
$("btnLang").onclick = () => {
  if (drag) return;
  lang = state.lang = txt("en","pl");
  KB.save(state);
  labels();
  speak(board.take ? "take" : "goal");
};
$("helpBtn").onclick = () => {
  if (drag) return;
  log("help_open");
  const cube = ROOM.portrait([[1]],0,38), pair = ROOM.portrait([[3],[],[],[0,4]],.35,46), table = ROOM.portrait([[],[],[],[]],.4,42), lamp = document.createElement("canvas");
  ROOM.button(lamp,46,false);
  $("legend").replaceChildren(...[
    [cube,"cube"],[table,"table"],[ROOM.badge(2,42),"screens"],[pair,"hidden"],[lamp,"lamp"],
    [String(board.id),"level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],["▶","next"]
  ].map(([picture,key])=>{
    const button = document.createElement("button");
    button.append(picture);
    button.ariaLabel = LINES[lang][key];
    button.onclick = () => speak(key);
    return button;
  }));
  $("helpOverlay").hidden = false;
  speak(intro());
};
$("vSpeakBtn").onclick = () => speak(intro());
$("vPlayBtn").onclick = () => {
  KB.stopSpeak();
  $("helpOverlay").hidden = true;
  log("intro_close");
};
// Rozdziały wybiera się obrazkiem, plansze numerem.
$("chapters").prepend(...CHAPTERS.map((_,n)=>{
  const button = document.createElement("button");
  button.onclick = () => showChapter(n);
  return button;
}));
function showChapter(n) {
  [...$("chapters").children].slice(0,-1).forEach((button,i)=>{
    button.classList.toggle("here",i===n);
    button.ariaLabel = LINES[lang].level;
    button.replaceChildren(ROOM.badge(i,38));
  });
  const tile = (label,go) => {
    const button = document.createElement("button");
    button.textContent = label;
    button.onclick = go;
    return button;
  };
  $("levels").replaceChildren(...BOARDS.filter(b=>b.chapter===n).flatMap(({id})=>{
    const button = tile(id,()=>{
      // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
      if (id===board.id && !won) return $("closeBtn").click();
      log("level_pick",{to:id});
      start(id);
    });
    button.classList.toggle("won",state.solved.includes(id));
    button.classList.toggle("here",id===board.id);
    if (!state.homes[id]) return button;
    const torch = tile("🔦",()=>openHome(id));
    torch.className = "torch";
    torch.ariaLabel = LINES[lang].home;
    return [button,torch];
  }));
  $("picker").hidden = false;
}
$("lvlLabel").onclick = () => { if (!drag) showChapter(board.chapter); };
$("closeBtn").onclick = () => { $("picker").hidden = true; };

start(course.gap ?? state.curLevel ?? route[0]);
ART.load().then(()=>{
  painted = true;
  fit();
});
new ResizeObserver(()=>{
  if (view.W===scene.clientWidth && view.H===scene.clientHeight) return;
  drag?.cancel();
  fit();
  if (!$("homeCard").hidden) drawHome();
}).observe(scene);
