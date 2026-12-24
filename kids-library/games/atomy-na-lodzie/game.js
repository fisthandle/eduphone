"use strict";

const $ = id => document.getElementById(id);
const SIZE = 6, WAYS = "URDL", ELEMENTS = "HONCS";
const MAX_HINTS = 2, WAKE_MOVES = 2, WAKE_MS = 20000;
const FORMULAS = {
  H2:"H₂", O2:"O₂", H2O:"H₂O", N2:"N₂", CO2:"CO₂", NH3:"NH₃", H2S:"H₂S", CH4:"CH₄",
  H2O2:"H₂O₂", H2_O2:"H₂ + O₂", C2H2:"C₂H₂", C2H4:"C₂H₄"
};
const cell = text => text[0]*SIZE + +text[1];
// Sąsiednie pole w każdym z czterech kierunków albo -1 za brzegiem.
const NEAR = Array.from({length:SIZE*SIZE},(_,p)=>[
  p>=SIZE ? p-SIZE : -1, p%SIZE<SIZE-1 ? p+1 : -1, p<SIZE*(SIZE-1) ? p+SIZE : -1, p%SIZE ? p-1 : -1
]);
function parseAtom(text) {
  const [type,place="00"] = text.split("@");
  const hands = [0,0,0,0];
  for (const way of type.slice(1)) hands[WAYS.indexOf(way)]++;
  return {type,element:type[0],hands,place:cell(place)};
}
const ATOMS = Object.fromEntries(Object.entries(MOLECULES).map(([key,text])=>[key,text.split(" ").map(parseAtom)]));
const BOARDS = LESSONS.flatMap(([key,rows],lesson)=>rows.map(row=>{
  const [rocks,start,best] = row.replace("*","").split("|").map(part=>part.split(" "));
  return {key,lesson,atoms:ATOMS[key],rocks:rocks.map(cell),start:start.map(cell),min:best.length,practice:row[0]==="*"};
}));
const PER_LESSON = BOARDS.length/LESSONS.length;

const state = KB.load();
state.solved ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const route = BOARDS.map((_,i)=>i);
const course = KidsCourse.track(state,route,()=>state.solved.concat(state.skipped || []));
if (course.gap!==undefined) delete state.returnLevel;
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
const told = new Set();
const rink = $("rink");
let lang = state.lang==="en" ? "en" : "pl";
let lvl, board, round, started, page, nodes, shades, drag, settling, waker, awake, chosen, tip, won=false;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[lvl] || 0;
const log = (action,info={}) => KB.logAction(action,{level:lvl+1,...info});
// Podpis to pierwsze słowa ciekawostki: „Woda! Dwa wodory…”.
const nameOf = key => LINES[lang]["fact_"+key].split("!")[0];
// Od trzykrotności najkrótszej drogi wygrana nie świadczy już o planie.
const slips = () => Math.max(0,Math.floor(round.moves/board.min)-1);
// Dopóki ostatni atom dojeżdża, nic nie może zgubić tej wygranej.
const busy = () => drag || (won && $("win").hidden);
const seconds = () => Math.max(1,(Date.now()-started)/1000);

/* ---------- ruch i wiązania ---------- */
function slide(at,atom,way) {
  let p=at[atom];
  for (let q=NEAR[p][way]; q>=0 && !board.rocks.includes(q) && !at.includes(q); q=NEAR[p][way]) p=q;
  return p;
}
// Rączki trzymają się, gdy sąsiad wyciąga ich w tę stronę tyle samo. Wygrana to brak
// wolnych rączek, więc nie ma znaczenia, gdzie na lodzie powstała cząsteczka.
function held(at,atom,way) {
  const other=at.indexOf(NEAR[at[atom]][way]);
  return other>=0 && board.atoms[atom].hands[way]===board.atoms[other].hands[(way+2)%4];
}
const joined = at => board.atoms.every(({hands},i)=>hands.every((n,way)=>!n || held(at,i,way)));

/* ---------- podpowiedź: pierwszy ruch najkrótszej drogi z bieżącego ustawienia (A*) ---------- */
function bestMove() {
  const {atoms,rocks,key}=board;
  const ids=atoms.map((_,i)=>i);
  // Dwa jednakowe atomy, na przykład w etylenie, mogą zamienić się miejscami.
  const twins=ids.flatMap(i=>ids.filter(j=>j>i && atoms[j].type===atoms[i].type).map(j=>[i,j]));
  const swap=(list,[i,j])=>list.with(i,list[j]).with(j,list[i]);
  // Najmniejsza liczba pchnięć między polami, gdyby atom mógł zatrzymać się wszędzie.
  const apart=NEAR.map((_,from)=>{
    const steps=new Uint8Array(SIZE*SIZE).fill(99);
    let edge=rocks.includes(from) ? [] : [from];
    for (let n=0; edge.length; n++) {
      for (const p of edge) steps[p]=n;
      const next=new Set();
      for (const p of edge) for (let way=0;way<4;way++)
        for (let q=NEAR[p][way]; q>=0 && !rocks.includes(q); q=NEAR[q][way]) if (steps[q]===99) next.add(q);
      edge=[...next];
    }
    return steps;
  });
  // Wszystkie miejsca, w których cząsteczka mieści się między skałami. Wodór i tlen stają niezależnie.
  let count=0;
  const targets=key.split("_").map(part=>{
    const group=ATOMS[part].map(()=>count++), places=[];
    for (let corner=0;corner<SIZE*SIZE;corner++) {
      const spots=ATOMS[part].map(({place})=>corner%SIZE+place%SIZE<SIZE ? corner+place : 99);
      if (spots.every(p=>p<SIZE*SIZE && !rocks.includes(p))) places.push(spots);
    }
    return {group,places:twins.reduce((all,pair)=>all.concat(all.map(spots=>swap(spots,pair))),places)};
  });
  const left=at=>{
    let sum=0;
    for (const {group,places} of targets) {
      let least=99;
      for (const spots of places) {
        let n=0;
        for (let k=0;k<group.length && n<least;k++) n+=apart[at[group[k]]][spots[k]];
        if (n<least) least=n;
      }
      sum+=least;
    }
    return sum;
  };
  const code=at=>twins.reduce((list,pair)=>list[pair[0]]>list[pair[1]] ? swap(list,pair) : list,at)
    .reduce((sum,p)=>sum*SIZE*SIZE+p,0);
  const queue=[], known=new Map([[code(round.at),0]]);
  const add=(node,rank)=>{ (queue[rank]??=[]).push(node); };
  add({at:round.at,moves:0},left(round.at));
  let looked=0;
  for (let rank=0;rank<queue.length;rank++) while (queue[rank]?.length) {
    const node=queue[rank].pop();
    if (node.moves>known.get(code(node.at))) continue;
    if (joined(node.at)) return node.first;
    if (++looked>40000) return;
    for (const atom of ids) for (let way=0;way<4;way++) {
      const to=slide(node.at,atom,way);
      if (to===node.at[atom]) continue;
      const at=node.at.with(atom,to), id=code(at), moves=node.moves+1;
      if (moves>=(known.get(id) ?? Infinity)) continue;
      known.set(id,moves);
      add({at,moves,first:node.first ?? {atom,way}},Math.max(rank,moves+left(at)));
    }
  }
}

/* ---------- dźwięk: szur po lodzie i stuknięcie ---------- */
let audio, hiss;
function noise(ms,pitch,volume) {
  try {
    audio ??= new AudioContext();
    audio.resume();
    if (!hiss) {
      hiss=audio.createBuffer(1,audio.sampleRate/2,audio.sampleRate);
      const wave=hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i]=Math.random()*2-1;
    }
    const from=audio.currentTime, to=from+ms/1000;
    const source=audio.createBufferSource(), band=audio.createBiquadFilter(), gain=audio.createGain();
    source.buffer=hiss;
    band.type="bandpass";
    band.frequency.value=pitch;
    gain.gain.setValueAtTime(volume,from);
    gain.gain.exponentialRampToValueAtTime(.001,to);
    source.connect(band).connect(gain).connect(audio.destination);
    source.start(from);
    source.stop(to);
  } catch (_) {}
}

/* ---------- rysowanie ---------- */
function make(tag,name,vars={}) {
  const el=document.createElement(tag);
  el.className=name;
  for (const [key,value] of Object.entries(vars)) el.style.setProperty("--"+key,value);
  return el;
}
function place(el,p) {
  el.style.setProperty("--x",p%SIZE);
  el.style.setProperty("--y",Math.floor(p/SIZE));
  return el;
}
function atomNode(tag,{element,hands,place:p}) {
  const node=place(make(tag,"atom"),p);
  hands.forEach((n,way)=>{
    // Dwie lub trzy rączki obok siebie, w poprzek kierunku.
    for (let k=0;k<n;k++) node.append(make("i","hand "+WAYS[way],{d:way,o:(k-(n-1)/2)*(n===3 ? .185 : .24)}));
  });
  node.append(make("b","ball",{e:ELEMENTS.indexOf(element)}));
  return node;
}
function molecule(atoms) {
  const grid=make("span","grid",{
    w:1+Math.max(...atoms.map(({place:p})=>p%SIZE)),
    h:1+Math.max(...atoms.map(({place:p})=>Math.floor(p/SIZE)))
  });
  grid.append(...atoms.map(atom=>atomNode("span",atom)));
  return grid;
}
function model(key) {
  const grid=molecule(ATOMS[key]);
  for (const hand of grid.querySelectorAll(".hand")) hand.classList.add("held");
  return grid;
}
function picture(key) {
  const img=new Image();
  img.className="pic";
  img.alt="";
  img.src="data:image/svg+xml,"+encodeURIComponent(PICTURES[key]);
  return img;
}
function caption(key) {
  const label=document.createElement("span"), formula=document.createElement("small");
  formula.textContent=FORMULAS[key];
  label.append(nameOf(key)+" ",formula);
  return label;
}
// Rączka puszcza od razu po ruszeniu atomu, a łapie dopiero po dojechaniu.
function clasp(arrived) {
  nodes.forEach((node,i)=>{
    for (const hand of node.querySelectorAll(".hand")) {
      const on=held(round.at,i,+hand.style.getPropertyValue("--d"));
      if (arrived || !on) hand.classList.toggle("held",on);
    }
  });
}
function refresh() {
  nodes.forEach((node,i)=>{
    place(node,round.at[i]);
    place(shades[i],round.at[i]);
    node.disabled=won;
    node.classList.toggle("chosen",i===chosen);
    node.classList.toggle("tip",i===tip?.atom);
    node.ariaLabel=LINES[lang][board.atoms[i].element];
  });
  for (const arrow of rink.querySelectorAll(".go")) arrow.remove();
  // Pełna podpowiedź zostawia wskazanemu atomowi tylko jedną strzałkę.
  const only=tip?.atom===chosen ? tip.way : undefined;
  if (chosen>=0) NEAR[round.at[chosen]].forEach((next,way)=>{
    if (slide(round.at,chosen,way)===round.at[chosen] || (only ?? way)!==way) return;
    const arrow=place(make("button",only===undefined ? "go" : "go tip",{d:way}),next);
    arrow.ariaLabel=[txt("W górę","Up"),txt("W prawo","Right"),txt("W dół","Down"),txt("W lewo","Left")][way];
    arrow.onclick=()=>push(chosen,way);
    rink.append(arrow);
  });
  if (round.total>=WAKE_MOVES) awake=true;
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  $("hintBtn").textContent="💡"+(MAX_HINTS-spent());
  $("hintBtn").disabled=won;
  $("undoBtn").disabled=won || !round.trail.length;
  const returning=state.returnLevel!==undefined;
  $("shortcut").textContent=returning ? "↩" : "🐢";
  $("shortcut").hidden=won || !(returning || (board.min>1 && round.total>=3*board.min+6));
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=txt("pl-PL","en-US");
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=lvl+1;
  $("intro").textContent=LINES[lang].intro;
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  $("goal").replaceChildren(model(board.key),picture(board.key),caption(board.key));
  $("prize").replaceChildren(picture(board.key),caption(board.key));
  for (const [id,key] of Object.entries({
    goal:"model",lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",undoBtn:"undo",
    shortcut:"easy",nextBtn:"next",prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel=LINES[lang][key];
}

/* ---------- plansza ---------- */
function start(index,{reset=false}={}) {
  drag?.cancel();
  clearTimeout(settling);
  const opening=lvl===undefined;
  lvl=index;
  board=BOARDS[lvl];
  state.curLevel=lvl;
  if (state.returnLevel===lvl) delete state.returnLevel;
  if (reset || state.round?.lvl!==lvl) {
    state.round={lvl,at:board.start,trail:[],moves:0,total:reset && !won ? round.total : 0};
  }
  round=state.round;
  won=false;
  chosen=-1;
  tip=undefined;
  started=Date.now();
  if (!reset) {
    awake=false;
    clearTimeout(waker);
    waker=setTimeout(()=>{ awake=true; refresh(); },WAKE_MS);
  }
  shades=board.atoms.map(({element})=>make("i","shade "+element));
  nodes=board.atoms.map((atom,i)=>{
    const node=atomNode("button",atom);
    node.style.setProperty("--i",i);
    node.onpointerdown=e=>begin(e,i);
    node.onclick=e=>{ if (e.detail===0 && !busy()) choose(i); };
    node.onkeydown=e=>{
      const way=["ArrowUp","ArrowRight","ArrowDown","ArrowLeft"].indexOf(e.key);
      if (way>=0 && !busy()) push(i,way);
    };
    return node;
  });
  rink.replaceChildren(...board.rocks.map(p=>place(make("i","rock",{k:(p*7+lvl)%4}),p)),...shades,...nodes);
  rink.className=lvl<2 ? "grid invite" : "grid";
  $("win").hidden=true;
  $("picker").hidden=true;
  labels();
  clasp(true);
  refresh();
  KB.save(state);
  log("level_start",{lesson:board.lesson+1,scored:!board.practice,practice:board.practice,reset});
  if (reset) return;
  // Zapowiadamy każdą nową cząsteczkę. Karta na wejściu mówi o zasadzie, chyba że właśnie zaczyna się lekcja.
  const fresh=KidsVoice.changedGoal(board.key);
  if (fresh && (!opening || (lvl && lvl%PER_LESSON===0))) speak("make_"+board.key);
  else if (KidsVoice.introduce("goal",lvl)) speak("goal");
}
function move(atom,to,ms) {
  round.at=round.at.with(atom,to);
  chosen=-1;
  tip=undefined;
  for (const el of [nodes[atom],shades[atom]]) el.style.setProperty("--ms",ms+"ms");
  clasp(false);
  refresh();
  clearTimeout(settling);
  settling=setTimeout(settle,ms);
}
function settle() {
  const before=rink.querySelectorAll(".held").length;
  clasp(true);
  if (rink.querySelectorAll(".held").length>before) KidsLab.sfx("good");
  else noise(70,300,.5);
  if (won) finish();
}
function push(atom,way) {
  if (won) return;
  const from=round.at[atom], to=slide(round.at,atom,way);
  if (to===from) {
    log("blocked",{atom,way:WAYS[way]});
    chosen=-1;
    refresh();
    nodes[atom].style.setProperty("--nx",[0,1,0,-1][way]);
    nodes[atom].style.setProperty("--ny",[-1,0,1,0][way]);
    jolt(nodes[atom],"nudge");
    return noise(60,220,.4);
  }
  round.trail.push([atom,from]);
  round.moves++;
  round.total++;
  const ms=90+60*(Math.abs(to-from)%SIZE || Math.abs(to-from)/SIZE);
  noise(ms,2600,.1);
  won=joined(round.at.with(atom,to));
  move(atom,to,ms);
  log("push",{atom,way:WAYS[way],from,to,moves:round.moves});
  // Wygraną zapisuje dopiero finish(). Zamknięcie gry w tej chwili cofa jeden ruch, nie planszę.
  if (!won) KB.save(state);
}
function finish() {
  const {moves}=round, timeSec=seconds(), mistakes=slips();
  const hints=KidsHints.finish(state,lvl,spent(),true);
  const quick=flow.record({level:lvl+1,success:true,mistakes,hints,timeSec}).level>lvl+2;
  const last=state.returnLevel===undefined && !state.solved.includes(lvl) && state.solved.length===BOARDS.length-1;
  if (!state.solved.includes(lvl)) state.solved.push(lvl);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tej samej lekcji.
  const ahead=course.next(lvl);
  if (quick && state.skipped && state.returnLevel===undefined && ahead>lvl && BOARDS[ahead].lesson===board.lesson) {
    state.skipped.push(ahead);
    log("skip",{skipped:ahead+1});
  }
  // Ostatnia brakująca plansza kończy trasę, gdziekolwiek leży. Późniejsze powtórki idą po kolei.
  state.curLevel=last ? 0 : following();
  delete state.round;
  KB.save(state);
  // Pierwsza cząsteczka danego rodzaju w tej wizycie: ciekawostka zamiast pochwały.
  const fresh=!told.has(board.key);
  told.add(board.key);
  window.KIDS_STUDIO_CFG.quietWinCheer=fresh;
  KB.logLevel(lvl+1,true,mistakes,hints,moves,timeSec);
  KB.report(state.solved.length,state.solved.length===BOARDS.length);
  if (fresh) {
    KidsVoice.praise();
    speak("fact_"+board.key);
  }
  rink.classList.add("done");
  $("nextBtn").textContent=state.curLevel || !state.solved.includes(0) ? "▶" : "↺";
  $("win").hidden=false;
  KidsLab.sfx("win");
}
// Najpierw powrót z łatwiejszej planszy, potem trasa, a na końcu plansze pominięte po drodze.
function following() {
  if (state.returnLevel!==undefined) return state.returnLevel;
  if (course.next(lvl)===undefined && state.skipped) state.skipped=false;
  return course.next(lvl) ?? (lvl+1)%BOARDS.length;
}
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- palec na lodzie ---------- */
function choose(atom) {
  chosen=chosen===atom ? -1 : atom;
  log("choose",{atom});
  refresh();
}
function begin(event,atom) {
  if (busy() || won || !event.isPrimary || event.button!==0) return;
  drag=KidsSafeDrag.begin(event,{
    onMove(e,{dx,dy}) {
      const x=Math.abs(dx), y=Math.abs(dy), far=Math.max(x,y);
      // Krótki ukośny gest czeka, aż będzie widać, w którą stronę miał iść.
      if (!drag || far<14 || (far<26 && far<1.35*Math.min(x,y))) return;
      // Reszta gestu już nic nie robi, ale trwa do podniesienia palca. Inaczej aplikacja nie policzy dotknięcia.
      drag=null;
      push(atom,x>y ? (dx>0 ? 1 : 3) : (dy>0 ? 2 : 0));
    },
    onCancel() { drag=null; },
    onEnd() {
      if (drag) choose(atom);
      drag=null;
    }
  });
}
rink.onpointerdown=e=>{
  if (e.target!==rink || chosen<0) return;
  chosen=-1;
  refresh();
};
window.addEventListener("resize",()=>drag?.cancel());

/* ---------- przyciski ---------- */
$("undoBtn").onclick=()=>{
  if (busy() || won || !round.trail.length) return;
  move(...round.trail.pop(),120);
  log("undo");
  KB.save(state);
};
$("resetBtn").onclick=()=>{
  if (busy()) return;
  if (!won && round.moves) {
    const attempt={level:lvl+1,success:false,mistakes:Math.max(1,slips()),timeSec:seconds(),
      hints:KidsHints.finish(state,lvl,spent(),false)};
    flow.record(attempt);
    KB.logLevel(attempt.level,false,attempt.mistakes,attempt.hints,round.moves,attempt.timeSec);
  }
  log("reset");
  start(lvl,{reset:true});
};
$("hintBtn").onclick=()=>{
  if (busy() || won) return;
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    return jolt($("hintBtn"),"shake");
  }
  const best=bestMove();
  if (!best) return speak("undo");
  // Najpierw który atom, a dopiero za drugim razem także dokąd.
  const again=tip?.atom===best.atom;
  tip=again ? best : {atom:best.atom};
  chosen=again ? best.atom : -1;
  state.hintsUsedByLevel[lvl]=spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent(),atom:best.atom});
  refresh();
  speak("tip");
};
// O jeden ruch krótsza i zawsze wcześniejsza, bo dalej czekają nowe cząsteczki i więcej atomów.
function easier() {
  const shorter=route.filter(i=>i<lvl && BOARDS[i].min===board.min-1);
  const same=shorter.filter(i=>BOARDS[i].key===board.key);
  const pool=same.length ? same : shorter;
  return pool.findLast(i=>!state.solved.includes(i)) ?? pool.at(-1);
}
$("shortcut").onclick=()=>{
  if (busy() || won) return;
  let to=state.returnLevel;
  if (to===undefined) {
    state.returnLevel=lvl;
    to=easier();
  }
  log("level_pick",{to:to+1});
  start(to);
};
$("nextBtn").onclick=()=>start(state.curLevel);
$("goal").onclick=()=>speak("fact_"+board.key);
$("btnLang").onclick=()=>{
  if (busy()) return;
  lang=state.lang=txt("en","pl");
  KB.save(state);
  labels();
  refresh();
  speak("goal");
};

/* ---------- wybór planszy ---------- */
function showPage(n) {
  page=n;
  const key=LESSONS[page][0];
  $("lesson").replaceChildren(caption(key));
  $("prev").disabled=page===0;
  $("more").disabled=page===LESSONS.length-1;
  $("page").replaceChildren(model(key),picture(key));
  $("levels").replaceChildren(...route.slice(page*PER_LESSON,(page+1)*PER_LESSON).map(i=>{
    const button=document.createElement("button"), done=state.solved.includes(i);
    button.textContent=(done ? "★ " : "")+(i+1);
    button.classList.toggle("won",done);
    button.classList.toggle("here",i===lvl);
    button.onclick=()=>{
      // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
      if (i===lvl && !won) return $("closeBtn").click();
      log("level_pick",{to:i+1});
      delete state.returnLevel;
      start(i);
    };
    return button;
  }));
  $("picker").hidden=false;
}
$("lvlLabel").onclick=()=>{ if (!busy()) showPage(board.lesson); };
$("prev").onclick=()=>showPage(page-1);
$("more").onclick=()=>showPage(page+1);
$("closeBtn").onclick=()=>{ $("picker").hidden=true; };

/* ---------- pomoc ---------- */
$("helpBtn").onclick=()=>{
  if (busy()) return;
  log("help_open");
  const one=type=>molecule([parseAtom(type)]);
  $("legend").replaceChildren(...[
    ["👆","push"],[one("HR"),"H"],[one("ORD"),"O"],[one("NLRD"),"N"],[one("CURDL"),"C"],[one("SLU"),"S"],[model("H2"),"held"],
    ["🧩","model"],["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],
    ["🐢 ↩","easy"],["↶","undo"],["▶","next"],["🔬","truth"]
  ].map(([icon,key])=>{
    const button=document.createElement("button");
    button.append(icon);
    button.ariaLabel=LINES[lang][key];
    button.onclick=()=>speak(key);
    return button;
  }));
  $("helpOverlay").hidden=false;
  speak("intro");
};
$("vSpeakBtn").onclick=()=>speak("intro");
$("vPlayBtn").onclick=()=>{
  KB.stopSpeak();
  $("helpOverlay").hidden=true;
  log("intro_close");
};
start(course.gap ?? state.curLevel ?? 0);
