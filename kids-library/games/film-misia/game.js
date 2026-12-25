"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 30000;
const ARROW = '<svg viewBox="0 0 32 26"><path d="M4 13h23M17 3l10 10-10 10"/></svg>';

/* ---------- plansze: dobre układy wynikają ze świata każdej historii ---------- */
// Kadr spoza filmu pokazuje swoją scenę po wszystkim, co było w niej wcześniej.
// Jeśli jest z tej samej historii i dałby się zrobić w pierwszej dziurze, pokazuje się właśnie tam.
function abroad(board,{story,id}) {
  const {acts} = STORIES[story], all = Object.keys(acts), film = board.films.find(f => f.story===story);
  const here = film && opening(story,[...film.before,...film.frames.slice(0,film.frames.findIndex(f => !f.fixed)).map(f => f.id)]);
  return here && !missing(acts[id],here) ? here : opening(story,all.slice(0,all.indexOf(id)));
}
function solutions(film) {
  const good = [], {story,frames} = film;
  (function go(state,left,done) {
    if (!left.length) return good.push(done);
    const fixed = frames[done.length].fixed;
    for (const frame of left) {
      if (fixed ? frame!==frames[done.length] : frame.fixed) continue;
      const shot = step(story,state,frame.id);
      if (shot.ok) go(shot.to,left.filter(f => f!==frame),[...done,frame]);
    }
  })(opening(story,film.before),frames,[]);
  return good;
}
for (const board of BOARDS) {
  const ways = board.films.map(solutions);
  board.films.forEach((film,n) => film.frames.forEach(frame => {
    // Obrazek pokazuje tylko to, co w każdym dobrym układzie stało się wcześniej.
    const sure = ways[n][0].filter(other => ways[n].every(way => way.indexOf(other)<way.indexOf(frame)));
    frame.state = sure.reduce((state,{id}) => step(film.story,state,id).to,opening(film.story,film.before));
  }));
  for (const card of board.cards) card.state ??= abroad(board,card);
  // Wszystkie dobre ustawienia taśmy: numer obrazka z półki w każdym wolnym okienku.
  board.good = ways.reduce((all,list) => all.flatMap(tape => list.map(way => [...tape,...way.filter(f => !f.fixed).map(f => board.cards.indexOf(f))])),[[]]);
  // Plansza, którą trafia częściej niż co dziesiąty strzał, uczy, ale nie liczy się do opanowania (poza pierwszą).
  let all = 1;
  for (let i=0;i<board.slots;i++) all *= board.cards.length-i;
  board.warmup = board.id>1 && board.good.length/all>.1;
}

const state = KB.load();
state.done ??= [];
state.skipped ??= [];
state.hintsUsedByLevel ??= {};
const route = BOARDS.map(b => b.id);
const course = KidsCourse.track(state,route,() => state.done.concat(state.skipped || []));
const flow = KidsFlow.create({kind:"mission",max:BOARDS.length,allowSkip:true});
let lang = state.lang==="en" ? "en" : "pl";
let board, round, started, awake, waker, drag, film, chosen=-1, won=false, last=0, looping=false, calm;
let frames=[], slots=[], homes=[], fixed=[], lively=new Map(), shown=[];
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const nameOf = ({story,id}) => story+":"+id;

/* ---------- rysowanie ---------- */
const view = $("screen").getContext("2d");
function fit(canvas) {
  const {clientWidth:w,clientHeight:h} = canvas, k = Math.min(3,devicePixelRatio || 1);
  if (canvas.width!==Math.round(w*k) || canvas.height!==Math.round(h*k)) {
    canvas.width = Math.round(w*k);
    canvas.height = Math.round(h*k);
  }
  return canvas.getContext("2d");
}
function paint(canvas,shot) {
  const g = fit(canvas);
  if (canvas.width) picture(g,canvas.width,canvas.height,shot);
}
// Obrazek na karcie stoi w chwili, która mówi najwięcej.
const still = ({story,id,state}) => ({story,state,act:id,t:STORIES[story].acts[id].key,clock:1.3});
const paintFrame = i => paint(frames[i].firstChild,still(board.cards[i]));
function paintScreen(clock=1.3) {
  if (!film) return paint($("screen"),{...calm,clock});
  const shot = film.shots[film.at];
  paint($("screen"),{...shot,state:shot.from,act:shot.id,t:clamp(film.ms/STORIES[shot.story].acts[shot.id].ms),clock:clock+film.ms/1000});
}

/* ---------- film ---------- */
// Każda taśma to jeden film; okienka z obrazkami i przyklejone kadry idą po kolei.
function develop(tape) {
  let k = 0;
  return board.films.flatMap(({story,before,frames:strip}) =>
    shoot(story,opening(story,before),strip.map(frame => frame.fixed ? frame : board.cards[tape[k++]])));
}
function roll(shots,kind,done) {
  film = {shots,kind,done,at:-1,ms:0,speed:kind==="try" ? 1.25 : 1};
  $("playBtn").hidden = true;
  $("bubble").hidden = true;
  choose(-1);
  advance();
  wake();
}
function advance() {
  if (film.at>=0) mark(film.at,false);
  film.at++;
  film.ms = 0;
  const shot = film.shots[film.at];
  if (!shot) {
    const {done} = film;
    film = undefined;
    paintScreen();
    return done();
  }
  const act = STORIES[shot.story].acts[shot.id];
  film.long = act.ms+(shot.ok ? 250 : 550);
  film.noises = (shot.ok || shot.alien ? act.sound : act.oops || [[.68,"boing"]]) || [];
  if (film.kind==="tale") {
    const line = LINES[lang][shot.story+"_"+shot.id];
    // Zdanie trwa zwykle dłużej niż ruch. Kolejne dopisujemy do kolejki, żeby nie ucinało poprzedniego.
    film.long = Math.max(act.ms+350,line.length*(lang==="pl" ? 82 : 76)+650);
    if (film.at && window.KidsBridge?.speakAdd) KidsBridge.speakAdd(line,txt("pl-PL","en-US"),false);
    else KB.speak(line,lang);
  }
  if (film.kind!=="hint") mark(film.at,true);
}
// Świeci okienko, które właśnie gra. Nieudane po chwili się podnosi.
function mark(n,on) {
  const cell = shown[n], shot = film.shots[n];
  cell?.classList.toggle("on",on);
  if (!on && film.kind==="try" && !shot.ok) lift(n,shot);
}
function lift(n,shot) {
  const card = shown[n].querySelector(".frame");
  if (card.dataset.i) board.cards[card.dataset.i].shot = shot;
  card.classList.add("off");
}
function wake() {
  if (looping) return;
  looping = true;
  last = performance.now();
  requestAnimationFrame(tick);
}
// Czas, gdy telefon spał, nie przewija filmu.
document.addEventListener("visibilitychange",() => { last = performance.now(); });
function tick() {
  const now = performance.now();
  const dt = now-last;
  last = now;
  if (film) {
    film.ms += dt*film.speed;
    while (film && film.ms>=film.long) {
      const over = film.ms-film.long;
      advance();
      if (film) film.ms = over;
    }
    if (film) {
      const {ms} = STORIES[film.shots[film.at].story].acts[film.shots[film.at].id];
      while (film.noises.length && film.ms>=film.noises[0][0]*ms) {
        const [,name,long] = film.noises[0];
        film.noises = film.noises.slice(1);
        play(name,(long || 600)/film.speed);
      }
      paintScreen();
    }
  }
  for (const [i,from] of lively) {
    const frame = board.cards[i], {ms} = STORIES[frame.story].acts[frame.id], t = (now-from)/ms;
    if (t>=1.15) { lively.delete(i); paintFrame(i); continue; }
    // Podniesiony obrazek odtwarza to, co się naprawdę nagrało.
    const {shot} = frame;
    paint(frames[i].firstChild,{...still(frame),...shot && !shot.alien && {...shot,state:shot.from},t:clamp(t),clock:1.3+t*ms/1000});
  }
  if (film || lively.size) requestAnimationFrame(tick);
  else looping = false;
}

/* ---------- taśma i półka ---------- */
function choose(i) {
  chosen = i;
  frames.forEach((el,k) => el.classList.toggle("chosen",k===i));
  // Wolne okienka wołają o dotknięty obrazek. Na dwóch pierwszych planszach zapraszają też obrazki, aż do pierwszego ruchu.
  const fresh = board.id<3 && !round.tries && round.tape.every(k => k===null);
  $("tape").classList.toggle("call",i>=0 || fresh);
  $("shelf").classList.toggle("call",fresh);
}
function refresh() {
  round.tape.forEach((i,k) => {
    slots[k].classList.toggle("full",i!==null);
    if (i!==null && frames[i].parentNode!==slots[k]) slots[k].append(frames[i]);
  });
  board.cards.forEach((_,i) => { if (!round.tape.includes(i) && frames[i].parentNode!==homes[i]) homes[i].append(frames[i]); });
  const full = !round.tape.includes(null);
  $("playBtn").hidden = won || !!film;
  $("playBtn").className = full ? "ready" : "empty";
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  $("hintBtn").textContent = "💡"+(MAX_HINTS-spent());
  $("hintBtn").disabled = won;
}
// Obrazek i idzie do okienka to albo wraca na półkę (to = -1). Dwa obrazki zamieniają się miejscami.
function move(i,to) {
  const from = round.tape.indexOf(i), other = to<0 ? null : round.tape[to];
  if (from===to) return;
  if (from>=0) round.tape[from] = other;
  if (to>=0) round.tape[to] = i;
  for (const k of [i,other]) if (k!==null) {
    frames[k].classList.remove("off");
    delete board.cards[k].shot;
  }
  for (const el of frames) el.classList.remove("tip");
  $("bubble").hidden = true;
  play(to>=0 ? "tick" : "rustle",180);
  log("place",{card:nameOf(board.cards[i]),slot:to+1});
  choose(-1);
  refresh();
  requestAnimationFrame(() => frames.forEach((_,k) => { if (k===i || k===other) paintFrame(k); }));
  KB.save(state);
}
function peek(i) {
  lively.set(i,performance.now());
  log("peek",{card:nameOf(board.cards[i])});
  wake();
}
// Okienko pod palcem albo najbliższe środkowi trzymanego obrazka.
function aim(e,el) {
  const r = el.getBoundingClientRect(), points = [[e.clientX,e.clientY],[r.x+r.width/2,r.y+r.height/2]];
  const near = (box,[x,y],pad) => { const b = box.getBoundingClientRect(); return x>b.left-pad && x<b.right+pad && y>b.top-pad && y<b.bottom+pad; };
  for (const point of points) for (const pad of [0,14]) { const k = slots.findIndex(slot => near(slot,point,pad)); if (k>=0) return k; }
  return -1;
}
function grab(e,i) {
  if (drag || film || won) return;
  const el = frames[i];
  let target = -1;
  const drop = () => {
    drag = undefined;
    el.classList.remove("held");
    el.style.transform = "";
    slots.forEach(slot => slot.classList.remove("aim"));
  };
  drag = KidsSafeDrag.begin(e,{
    onMove(m,{dx,dy,moved}) {
      if (!moved) return;
      el.classList.add("held");
      el.style.transform = "translate("+dx+"px,"+dy+"px)";
      target = aim(m,el);
      slots.forEach((slot,k) => slot.classList.toggle("aim",k===target));
    },
    onCancel: drop,
    onEnd(_,{moved}) {
      const from = round.tape.indexOf(i);
      drop();
      if (moved) return target===from ? play("rustle",180) : move(i,target);
      // Dotknięcie: najpierw obrazek, potem okienko. Dotknięcie drugiego obrazka na taśmie zamienia je miejscami.
      if (chosen>=0 && chosen!==i && from>=0) return move(chosen,from);
      choose(chosen===i ? -1 : i);
      peek(i);
    }
  });
}
function deal() {
  const make = (tag,name) => Object.assign(document.createElement(tag),{className:name});
  const pic = () => document.createElement("canvas");
  frames = board.cards.map((card,i) => {
    delete card.shot;
    const el = make("button","frame dealt");
    el.dataset.i = i;
    el.append(pic());
    el.onpointerdown = e => grab(e,i);
    el.onclick = e => { if (e.detail===0 && !film && !won) { choose(chosen===i ? -1 : i); peek(i); } };
    return el;
  });
  slots = [];
  fixed = [];
  shown = [];
  let k = 0;
  $("tape").replaceChildren(...board.films.flatMap(movie => {
    const cells = movie.frames.map(frame => {
      const cell = make("div","slot");
      shown.push(cell);
      if (frame.fixed) {
        const el = make("div","frame fixed");
        el.append(pic());
        cell.append(el);
        fixed.push([el.firstChild,frame]);
      } else {
        const n = k++;
        slots.push(cell);
        cell.onclick = () => {
          if (film || won) return;
          if (chosen>=0) return move(chosen,n);
          if (round.tape[n]!==null) return;
          // Puste okienko woła obrazki z półki.
          play("tick");
          jolt(cell,"blink");
          $("shelf").classList.add("call");
        };
      }
      return cell;
    });
    if (board.films.length===1) cells.forEach((cell,n) => cell.dataset.n = n+1);
    // Dwa filmy naraz: na początku każdej taśmy stoi scena, od której się zaczyna.
    const strip = list => { const el = make("div","strip"); el.append(...list); return el; };
    if (board.films.length>1) {
      const lead = make("div","slot lead");
      lead.append(pic());
      fixed.push([lead.firstChild,movie]);
      return [strip([lead,...cells])];
    }
    const wide = cells.length>4 ? 3 : cells.length;
    return cells.length>4 ? [strip(cells.slice(0,wide)),strip(cells.slice(wide))] : [strip(cells)];
  }));
  homes = board.cards.map((_,i) => {
    const home = make("div","home");
    home.style.setProperty("--n",i);
    home.onclick = () => { if (!film && !won && chosen===i) move(i,-1); };
    return home;
  });
  $("shelf").replaceChildren(...homes);
}

/* ---------- rozmiary ---------- */
function layout() {
  if (!board) return;
  const main = document.querySelector("main"), css = getComputedStyle(main), wide = innerWidth>innerHeight;
  const W = main.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight), H = main.clientHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom);
  const many = board.films.length>1, cells = board.films[0].frames.length, cols = many ? cells+.62 : cells>4 ? 3 : cells, rows = many ? 2 : cells>4 ? 2 : 1;
  const n = board.cards.length, rim = wide ? 20 : 24;
  // Największe obrazki, jakie mieszczą się na półce w w × h; przy podobnych wygrywa mniej rzędów.
  const best = (w,h,most) => Array.from({length:n},(_,i) => i+1).map(c => {
    const r = Math.ceil(n/c), size = Math.min(most,(w-7*(c-1))/c,(h-7*(r-1))/r*4/3);
    return [size,c,size-5*r];
  }).sort((a,b) => b[2]-a[2])[0];
  const plan = (w,h) => {
    let top = [0];
    for (let slot=60;slot<=170;slot++) {
      const wideness = slot*cols+5*Math.ceil(cols)+14, height = rows*(slot*.75+rim)+(rows-1)*5;
      if (wideness>w || height>h-60) break;
      const [card,c] = best(w,h-height-8,slot*1.4), score = card+.9*slot;
      if (score>top[0]) top = [score,slot,card,c];
    }
    return top;
  };
  let pick, size;
  if (wide) {
    // Ekran i kolumna z taśmą dzielą szerokość tak, żeby obrazki były jak największe.
    for (let s=Math.min(H*4/3,W*.6);s>=W*.36;s-=4) {
      const p = plan(W-52-24-s,H);
      if (!pick || p[0]*1.6+s*.55>pick[0]*1.6+size*.55) { pick = p; size = s; }
    }
  } else {
    size = Math.min(W,H*.43*4/3);
    pick = plan(W,H-parseFloat(css.gridTemplateRows)-size*.75-24);
  }
  const [,slot,card,c] = pick;
  for (const [key,value] of Object.entries({screen:size,slot,card})) main.style.setProperty("--"+key,Math.floor(value)+"px");
  main.style.setProperty("--cols",c);
  sharpness(clamp(size*Math.min(3,devicePixelRatio || 1)/400*1.3,1.3,3.2));
  repaint();
}
// Najpierw widać kartę startową i układ planszy, dopiero potem obrazki malują się po kolei.
let queue = 0;
function repaint() {
  const jobs = [() => paintScreen(),...fixed.map(([canvas,f]) => () => paint(canvas,f.frames ? {story:f.story,state:opening(f.story,f.before),clock:1.3} : still(f))),...frames.map((_,i) => () => paintFrame(i))];
  const mine = ++queue;
  (function next() {
    requestAnimationFrame(() => setTimeout(() => {
      if (mine!==queue || !jobs.length) return;
      jobs.shift()();
      next();
    }));
  })();
}

/* ---------- przebieg planszy ---------- */
function start(id,{reset=false}={}) {
  drag?.cancel();
  if (film) { film = undefined; KB.stopSpeak(); }
  lively.clear();
  clearTimeout(waker);
  board = BOARDS.find(b => b.id===id) || BOARDS[0];
  state.level = board.id;
  forget();
  const old = state.round, tape = Array(board.slots).fill(null);
  const fits = old?.id===board.id && Array.isArray(old.tape) && old.tape.length===board.slots
    && old.tape.every((i,k) => i===null || board.cards[i] && old.tape.indexOf(i)===k);
  round = state.round = fits ? {...old,tape:reset ? tape : old.tape} : {id:board.id,tape,tries:0,plays:0};
  won = false;
  $("tape").className = "";
  started = Date.now();
  awake = round.tries>0;
  waker = setTimeout(() => { awake = true; refresh(); },WAKE_MS);
  calm = {story:board.films[0].story,state:opening(board.films[0].story,board.films[0].before)};
  $("win").hidden = $("picker").hidden = $("bubble").hidden = true;
  deal();
  labels();
  choose(-1);
  refresh();
  layout();
  KB.save(state);
  log("level_start",{step:route.indexOf(board.id)+1,chapter:board.chapter+1,scored:!board.warmup,practice:board.warmup,reset});
  if (!reset) {
    const cue = ["goal","alien","goal","two","gap"][board.chapter];
    if (KidsVoice.introduce(cue,board.id)) speak(cue);
  }
}
function press() {
  if (film || drag || won) return;
  const empty = slots.filter((_,k) => round.tape[k]===null);
  if (empty.length) {
    log("empty",{left:empty.length});
    play("tick");
    return empty.forEach(slot => jolt(slot,"blink"));
  }
  const shots = develop(round.tape), order = round.tape.join(), again = order===round.last, timeSec = seconds();
  for (const el of document.querySelectorAll(".frame")) el.classList.remove("off","tip");
  round.plays++;
  log("play",{order:round.tape.map(i => nameOf(board.cards[i])),good:shots.filter(s => s.ok).length});
  roll(shots,"try",() => shots.every(s => s.ok) ? win(shots,timeSec) : miss(shots,order,again,timeSec));
}
function miss(shots,order,again,timeSec) {
  const end = shots.findLast(s => !s.alien) || shots.at(-1);
  calm = {story:end.story,state:end.to};
  // Ten sam film puszczony drugi raz to oglądanie, a nie nowy błąd.
  if (!again) {
    const {story,id,lack,alien} = shots.find(s => !s.ok);
    round.tries++;
    round.last = order;
    const hints = KidsHints.finish(state,board.id,spent(),false);
    flow.record({level:route.indexOf(board.id)+1,success:false,mistakes:round.tries,hints,timeSec});
    log("mistake",{act:story+":"+id,lack:alien ? "film" : lack});
    KB.logLevel(board.id,false,round.tries,hints,round.plays,timeSec);
  }
  awake = true;
  refresh();
  paintScreen();
  KB.save(state);
}
function win(shots,timeSec) {
  won = true;
  const {id} = board, {tries,plays} = round, hints = KidsHints.finish(state,id,spent(),true), at = route.indexOf(id);
  const quick = flow.record({level:at+1,success:true,mistakes:tries,hints,timeSec}).level>at+2;
  const lastOne = !state.done.includes(id) && state.done.length===BOARDS.length-1;
  if (!state.done.includes(id)) state.done.push(id);
  // Po dwóch szybkich, samodzielnych wygranych omijamy jedną planszę z tego samego rozdziału.
  const ahead = course.next(id);
  if (quick && state.skipped && route.indexOf(ahead)>at && BOARDS[route.indexOf(ahead)].chapter===board.chapter) {
    state.skipped.push(ahead);
    log("skip",{skipped:ahead});
  }
  state.level = lastOne ? route[0] : following();
  delete state.round;
  KB.save(state);
  KB.logLevel(id,true,tries,hints,plays,timeSec);
  KB.report(state.done.length,state.done.length===BOARDS.length);
  KidsLab.sfx("win");
  $("tape").className = "good";
  refresh();
  tell(shots);
}
// Po dobrym filmie lektor opowiada go jednym zdaniem na obrazek.
function tell(shots=develop(round.tape)) {
  $("win").hidden = true;
  roll(shots,"tale",() => {
    const end = shots.at(-1);
    calm = {story:end.story,state:end.to};
    paintScreen();
    $("nextBtn").innerHTML = state.level===route[0] && state.done.includes(route[0]) ? "↺" : ARROW;
    // Chwila na „jeszcze raz”, zanim gra sama pójdzie dalej.
    $("nextBtn").dataset.kidsNoAuto = "1";
    $("win").hidden = false;
    clearTimeout(waker);
    waker = setTimeout(() => { delete $("nextBtn").dataset.kidsNoAuto; KidsAutoAdvance.check(); },4000);
    prepare(BOARDS.find(b => b.id===state.level));
  });
}
// Kiedy dymek czeka, części następnej planszy malują się po jednym obrazku: nowa plansza otwiera się od razu.
function prepare(next) {
  const jobs = [...next.films.map(film => ({story:film.story,state:opening(film.story,film.before)})),...next.cards.map(still)];
  const g = document.createElement("canvas").getContext("2d");
  (function paintNext() {
    if (!won || film || !jobs.length) return;
    picture(g,60,45,{clock:1.3,...jobs.shift()});
    setTimeout(paintNext,60);
  })();
}
function following() {
  if (course.next(board.id)===undefined && state.skipped) state.skipped = false;
  return course.next(board.id) ?? route[(route.indexOf(board.id)+1)%route.length];
}
// Dotknięcie w trakcie filmu: próba leci szybciej, opowieść się kończy.
function hurry() {
  if (film.kind!=="tale") { film.speed = 3; return; }
  KB.stopSpeak();
  mark(film.at,false);
  const {done} = film;
  film = undefined;
  done();
}
function jolt(el,name) {
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}

/* ---------- przyciski ---------- */
// Film puszcza cały ekran, nie tylko ▶.
$("cinema").onclick = press;
// Dotknięcie czegokolwiek przyspiesza film, który już leciał. Dopiero podniesiony palec: dymek, który tu wyskoczy, nie może go dostać.
let running;
document.querySelector("main").addEventListener("click",() => { running = film; },true);
document.querySelector("main").addEventListener("click",() => { if (film && film===running) hurry(); });
$("resetBtn").onclick = () => { log("reset"); start(board.id,{reset:true}); };
$("replayBtn").onclick = () => { log("again"); tell(); };
$("nextBtn").onclick = () => start(state.level);
$("hintBtn").onclick = () => {
  if (film || won) return;
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    return jolt($("hintBtn"),"shake");
  }
  // Najpierw powtórka miejsca, w którym film się urwał. Potem obrazek, który da się zrobić najwcześniej.
  const bad = !spent() && round.last && develop(round.last.split(",").map(Number)).find(s => !s.ok);
  state.hintsUsedByLevel[board.id] = spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent()});
  if (bad) {
    speak(bad.alien ? "stranger" : STORIES[bad.story].acts[bad.id].needs[bad.lack] ? "lack" : "block");
    roll([bad],"hint",() => { calm = {...bad,state:bad.from,act:bad.id,t:.72}; paintScreen(); refresh(); if (!bad.alien) lacking(bad); });
  } else {
    const same = tape => { let n = 0; while (n<tape.length && tape[n]===round.tape[n]) n++; return n; };
    const way = board.good.toSorted((a,b) => same(b)-same(a))[0];
    if (way[same(way)]!==undefined) frames[way[same(way)]].classList.add("tip");
    speak("tip");
  }
  refresh();
};
// Chmurka z tym, czego zabrakło czynności.
function lacking({story,lack}) {
  const thing = STORIES[story].things?.[lack];
  if (!thing) return;
  $("bubble").hidden = false;
  const canvas = $("bubble").firstElementChild, g = fit(canvas);
  g.setTransform(1,0,0,1,0,0);
  g.clearRect(0,0,canvas.width,canvas.height);
  g.scale(canvas.width/100,canvas.width/100);
  g.translate(50,43);
  thing(g);
}
$("btnLang").onclick = () => {
  if (film || drag) return;
  lang = state.lang = txt("en","pl");
  KB.save(state);
  labels();
  speak(["goal","alien","goal","two","gap"][board.chapter]);
};
function labels() {
  window.KIDS_STUDIO_CFG.lang = txt("pl-PL","en-US");
  document.documentElement.lang = lang;
  $("btnLang").textContent = lang.toUpperCase();
  $("lvlLabel").textContent = route.indexOf(board.id)+1;
  $("intro").textContent = LINES[lang].intro;
  $("vPlayBtn").textContent = txt("▶ GRAJ!","▶ PLAY!");
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",playBtn:"play",replayBtn:"again",nextBtn:"next",
    prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel = LINES[lang][key];
  frames.forEach((el,i) => { const {story,id} = board.cards[i]; el.ariaLabel = LINES[lang][story+"_"+id]; });
}

/* ---------- wybór planszy ---------- */
let page = 0;
function showPage(n) {
  page = n;
  const list = BOARDS.filter(b => b.chapter===page);
  $("lesson").textContent = "🎞️ "+(route.indexOf(list[0].id)+1)+"–"+(route.indexOf(list.at(-1).id)+1);
  $("prev").disabled = page===0;
  $("more").disabled = page===CHAPTERS.length-1;
  $("levels").replaceChildren(...list.map(b => {
    const button = document.createElement("button"), done = state.done.includes(b.id);
    button.append(...b.films.map(({story}) => {
      const cover = document.createElement("i");
      cover.style.backgroundImage = "url(stories/"+story+".webp)";
      return cover;
    }),Object.assign(document.createElement("span"),{textContent:(done ? "★ " : "")+(route.indexOf(b.id)+1)}));
    button.classList.toggle("won",done);
    button.classList.toggle("here",b===board);
    button.onclick = () => {
      if (b===board && !won) return $("closeBtn").click();
      log("level_pick",{to:b.id});
      start(b.id);
    };
    return button;
  }));
  $("picker").hidden = false;
}
$("lvlLabel").onclick = () => showPage(board.chapter);
$("prev").onclick = () => showPage(page-1);
$("more").onclick = () => showPage(page+1);
$("closeBtn").onclick = () => { $("picker").hidden = true; };

/* ---------- pomoc ---------- */
$("helpBtn").onclick = () => {
  if (film) return;
  log("help_open");
  $("legend").replaceChildren(...[
    ["👆","peek"],["▶","play"],["🎞️","lifted"],["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],["🎬","again"],[ARROW,"next"]
  ].map(([icon,key]) => {
    const button = document.createElement("button");
    button.innerHTML = icon;
    button.ariaLabel = LINES[lang][key];
    button.onclick = () => speak(key);
    return button;
  }));
  $("helpOverlay").hidden = false;
  speak("intro");
};
$("vSpeakBtn").onclick = () => speak("intro");
$("vPlayBtn").onclick = () => {
  KB.stopSpeak();
  $("helpOverlay").hidden = true;
  log("intro_close");
};
new ResizeObserver(() => { drag?.cancel(); layout(); }).observe(document.querySelector("main"));
start(course.gap ?? state.level ?? route[0]);
