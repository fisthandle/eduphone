// „Budowle i Cienie”: plansze prawdziwym dotykiem, cienie na ekranach, obrót stołu, wielka lampa, podpowiedzi i wznowienie.
// Zwykły przebieg gra dziesięć pierwszych plansz oraz pierwszą, środkową i ostatnią z każdego rozdziału.
// BUILDER_ALL=1 gra wszystkie, BUILDER_PART=walls,touch uruchamia tylko wybrane części.
import fs from "node:fs";
import vm from "node:vm";

const KIDS = new URL("../kids-library/",import.meta.url);
const TOP = 3, WAKE = 20_000, TURNS = [0,1,2,3];
const sum = list => list.reduce((a,b) => a+b,0);
const digits = text => [...text].map(Number);
const cells = n => Array.from({length:n*n},(_,i) => i);
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

function readBoards() {
  const chapters = JSON.parse(vm.runInNewContext(fs.readFileSync(new URL("games/budowle-i-cienie/boards.js",KIDS),"utf8")+";JSON.stringify(CHAPTERS)"));
  return chapters.flatMap(({rows,dark},chapter) => rows.map(([id,A,B,T,box,start,extra = {}]) => ({
    id, chapter, dark:!!dark, size:A.length, A:digits(A), B:B ? digits(B) : undefined, T:T ? digits(T) : undefined, box,
    start:start ? digits(start) : cells(A.length).map(() => 0), take:0, ...extra
  })));
}

/* ---------- niezależny model: nie korzysta z żadnej funkcji gry ---------- */
// Stół kręci się wokół środka. x biegnie wzdłuż ekranu A, y wzdłuż ekranu B, środek stołu to (0,0).
function place(n,i,turn) {
  const m = (n-1)/2, u = i%n-m, t = Math.floor(i/n)-m, c = [1,0,-1,0][turn&3], s = [0,1,0,-1][turn&3];
  return [u*c-t*s, u*s+t*c];
}
// Światło biegnie równolegle, więc cień sięga najwyższej wieży na swojej drodze. T to plan widziany z góry.
function cast(h,turn = 0) {
  const n = Math.sqrt(h.length), m = (n-1)/2, A = Array(n).fill(0), B = Array(n).fill(0), T = Array(n*n).fill(0);
  h.forEach((v,i) => {
    const [x,y] = place(n,i,turn);
    A[x+m] = Math.max(A[x+m],v);
    B[y+m] = Math.max(B[y+m],v);
    T[(y+m)*n+x+m] = Math.min(v,1);
  });
  return {A,B,T};
}
const sign = ({A,B,T}) => [A,B,T].map(list => list?.join("")).join("|");
const fits = (b,h,turn) => { const s = cast(h,turn); return sign(b)===sign({A:s.A, B:b.B && s.B, T:b.T && s.T}); };
// Kratki ekranów i planu, w których cień nie zgadza się z obrysem.
function differences(b,h,turn) {
  const s = cast(h,turn);
  return ["A","B","T"].flatMap(side => (b[side] || []).flatMap((want,i) => {
    const has = s[side][i];
    return Array.from({length:Math.abs(want-has)},(_,k) => [side,i,Math.min(want,has)+k,want>has]);
  }));
}
// Dobra budowla najbliższa początkowi planszy. Przy zabieraniu wieże mogą tylko maleć.
function solve(b,turn = 0) {
  const n = b.size, m = (n-1)/2, most = sum(b.start)+b.box-b.take, h = b.start.map(() => 0);
  const caps = cells(n).map(i => {
    const [x,y] = place(n,i,turn);
    return Math.min(b.A[x+m], b.B ? b.B[y+m] : TOP, b.T ? b.T[(y+m)*n+x+m]*TOP : TOP, b.take ? b.start[i] : TOP);
  });
  let best;
  const walk = (i,used,far) => {
    if (used>most || best?.far<=far) return;
    if (i===h.length) { if (fits(b,h,turn)) best = {far, goal:h.slice()}; return; }
    for (h[i]=0; h[i]<=caps[i]; h[i]++) walk(i+1,used+h[i],far+Math.abs(h[i]-b.start[i]));
  };
  walk(0,0,0);
  return best;
}

/* ---------- strategie bez patrzenia na cień ---------- */
// Osiem kolejności obchodzenia pól: wierszami i kolumnami, z każdego rogu.
function orders(n) {
  const rows = cells(n), columns = rows.map(i => i%n*n+Math.floor(i/n)), mirror = list => list.map(i => i-2*(i%n)+n-1);
  return [rows,columns,mirror(rows),mirror(columns)].flatMap(list => [list,list.toReversed()]);
}
// Nazwy strategii, którym cień choć raz się zgodził, przy dowolnym obrocie stołu i w dowolnej chwili budowania.
function careless(b) {
  const n = b.size, won = new Set(), good = h => TURNS.some(turn => fits(b,h,turn));
  const build = (name,from,box,next,last = false) => {
    const h = from.slice();
    for (let left=box, i; left && (i = next(h))!==undefined; left--) {
      h[i]++;
      if ((!last || left===1) && good(h)) won.add(name);
    }
  };
  for (const order of orders(n)) {
    if (b.take) {
      for (const [name,pick] of [["po kolei",h => order.find(i => h[i])],["same czubki",h => order.find(i => h[i]===Math.max(...h))]]) {
        const h = b.start.slice();
        for (let k=0; k<b.take; k++) h[pick(h)]--;
        if (good(h)) won.add(name);
      }
      continue;
    }
    const line = order.slice(0,n), wide = Math.abs(line[1]-line[0])===1, want = i => wide ? b.A[i%n] : (b.B ?? b.A)[Math.floor(i/n)];
    build("wszędzie po jednym",b.start,b.box,h => order.find(i => h[i]===Math.min(...h) && h[i]<TOP));
    build("wszystko na maksa",b.start,b.box,h => order.find(i => h[i]<TOP));
    build("od lewej do prawej",b.start,b.box,h => line.find(i => h[i]<want(i)));
    // Zdejmuje wszystko i układa pełne wieże. Na polu 2×2 liczy się dopiero gotowa budowla.
    build("zburz i do pełna",order.map(() => 0),sum(b.start)+b.box,h => order.find(i => h[i]<TOP),n===2);
  }
  // Rząd wież pod ekran A i osobno rząd pod ekran B, ze wspólną wieżą na skrzyżowaniu albo bez niej.
  if (b.B && !b.take) for (const cross of cells(n)) for (const share of [true,false]) {
    const h = b.start.slice(), row = Math.floor(cross/n), col = cross%n;
    let left = b.box;
    const raise = (i,to) => { while (h[i]<to && left) { h[i]++; left--; } };
    b.A.forEach((v,c) => raise(row*n+c,v));
    b.B.forEach((v,r) => { if (share || r!==row) raise(r*n+col,v); });
    if (good(h)) won.add("każdy cień osobno");
  }
  return [...won];
}
let seed = 7;
const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
// Losowe dokładanie, zdejmowanie i obracanie, trzy razy dłużej, niż trzeba.
function lucky(b,moves) {
  const h = b.start.slice();
  let box = b.box, turn = 0;
  for (let k=0; k<moves; k++) {
    const i = random(h.length), what = random(5);
    if (what===4 && !b.take) turn += 1+random(3);
    else if (what>1 || b.take) { if (h[i] && (!b.take || box<b.take)) { h[i]--; box++; } }
    else if (box && h[i]<TOP) { h[i]++; box--; }
    if ((!b.take || box===b.take) && fits(b,h,turn)) return true;
  }
  return false;
}

function boardsAreSound(boards,assert) {
  // Raz przez wszystkie budowle 2×2 i 3×3: ile z nich ma takie cienie, osobno dla każdej liczby klocków.
  const wanted = new Set(boards.map(sign)), found = new Map();
  for (const n of [2,3]) for (let code=0; code<4**(n*n); code++) {
    const h = cells(n).map(i => code>>2*i&3), {A,B,T} = cast(h), used = sum(h);
    for (const name of [sign({A}),sign({A,B}),sign({A,B,T})]) {
      if (!wanted.has(name)) continue;
      if (!found.has(name)) found.set(name,Array(28).fill(0));
      found.get(name)[used]++;
    }
  }
  assert(boards.length>=105 && boards.every((b,i) => b.id===i+1),"Numery plansz nie idą po kolei od 1");
  assert(new Set(boards.map(b => [sign(b),b.start.join(""),b.box,b.dark])
    .map(String)).size===boards.length,"Dwie plansze są takie same");
  assert(same(boards.filter(b => b.practice).map(b => b.id),[1,2,3,4]),"Zły podział na rozgrzewkę i ocenę");
  assert(boards.filter(b => b.home).length>=8,"Za mało kart „zbuduj to naprawdę”");
  const beaten = [], piled = [];
  for (const b of boards) {
    const {id,start,take} = b, count = found.get(sign(b)) || [], least = count.findIndex(Boolean), all = sum(start)+b.box;
    assert(start.length===b.size**2 && start.every(v => v<=TOP) && b.box<=10,"Zła plansza "+id);
    assert(least>0 && least<=all-take,"Plansza "+id+": najmniej potrzeba "+least+" klocków, a jest "+(all-take));
    if (b.chapter===3 || take) assert(least===all-take,"Plansza "+id+" ma "+(all-take)+" klocków, a wystarczy "+least);
    const {far} = solve(b) || {};
    assert(far,"Plansza "+id+" nie ma drogi do celu albo jest gotowa na starcie");
    if (b.practice) continue;
    if (!take) assert(!TURNS.some(turn => fits(b,start,turn)),"Plansza "+id+" wygrywa samym obrotem stołu");
    for (const name of careless(b)) (name==="zburz i do pełna" ? piled : beaten).push(id+": "+name);
    let hits = 0;
    for (let game=0; game<1000; game++) hits += lucky(b,Math.max(6,far*3));
    if (hits>90) beaten.push(id+": losowo "+hits+" na 1000");
  }
  assert(!beaten.length,"Plansze ulegają strategiom bez myślenia:\n"+beaten.join("\n"));
  // Trzy samodzielne wygrane to już „opanowane”, więc układanie do pełna może trafić najwyżej dwie plansze.
  assert(piled.length<=2,"Zburzenie wszystkiego i układanie do pełna wygrywa za często:\n"+piled.join("\n"));
}

export async function builderFlow(browser,{attachKidsEnv,goNext,assert}) {
  const library = JSON.parse(fs.readFileSync(new URL("library.json",KIDS),"utf8"));
  assert(library.games.some(({id}) => id==="budowle-i-cienie"),"Gry „Budowle i Cienie” nie ma jeszcze w library.json");
  const BOARDS = readBoards(), boardOf = id => BOARDS.find(b => b.id===id);
  // Licznik dotknięć, który aplikacja wstrzykuje do gry. Bez dotknięć raport nie pokaże porzuconej planszy.
  const java = fs.readFileSync(new URL("../kids/src/pl/devices/kids/GameActivity.java",import.meta.url),"utf8");
  const [,counter] = java.match(/TELEMETRY_JS =([^]*?"\}\)\(\);")/) || [];
  assert(counter,"Nie ma już TELEMETRY_JS w GameActivity.java");
  const phone = (width,height,motion = "reduce") => browser.newContext({viewport:{width,height}, hasTouch:true, reducedMotion:motion});

  // Czas prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,{stateBox = {raw:""}, state, id, silent} = {}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(30_000);
    if (state) stateBox = {raw:JSON.stringify(state)};
    const {events} = await attachKidsEnv(page,{stateBox});
    if (silent) await page.addInitScript(() => { window.AudioContext = window.webkitAudioContext = class { constructor() { throw new Error("brak dźwięku"); } }; });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/budowle-i-cienie/index.html",{waitUntil:"load"});
    await page.waitForFunction(() => painted);
    await page.click("#kidsStart[open] #kidsStartPlay"); // na zajętym komputerze trwa to czasem dłużej, niż czeka wspólne startGame
    await page.evaluate("window.touches=[]; KidsBridge.logTouch=kind=>touches.push(kind); "+vm.runInNewContext(counter));
    const touch = await ctx.newCDPSession(page), send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const text = await page.evaluate(() => LINES);
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const said = from => events.speaks.slice(from).map(s => s.text);
    const frame = (ms = 40) => page.clock.runFor(ms);
    const look = () => page.evaluate(() => ({
      id:board.id, h:round.cells.map(ids => ids.length), box:round.box.filter(id => id!==null).length, slots:round.box.map(id => id!==null),
      turn:round.turn, angle, moves:round.moves, slips:round.slips, lit:round.lit, won:!!won, tip, held:held && {aim:held.aim},
      calls:lampBtn.classList.contains("call"), marks:round.marks.map(m => [m.side,m.i,m.w,m.gap]), view:view.v, crate:view.crate, art:{look:ART.LOOK, up:ART.C, flat:ART.S, far:ART.FAR}
    }));

    // Rzut policzony od nowa z samych kątów kamery: test nie pyta gry, co jest pod palcem.
    function camera({view:{a,cx,cy},art:{look,up,flat,far},h,turn,crate}) {
      const c = Math.cos(look), s = Math.sin(look), n = Math.sqrt(h.length), m = (n-1)/2;
      const at = (x,y,z = 0) => [cx+(x*c-y*s)*a, cy+((x*s+y*c)*flat-z*up)*a];
      // Promień od patrzącego schodzi w dół, aż trafi w wieżę albo w puste pole.
      const sees = ([px,py],towers = h) => {
        const X = (px-cx)/a, Y = (py-cy)/a;
        for (let z=TOP; z>-.01; z-=.02) {
          const d = (Y+z*up)/flat, x = X*c+d*s, y = d*c-X*s;
          const i = towers.findIndex((v,i) => { const [rx,ry] = place(n,i,turn); return v>=z-1e-6 && Math.abs(x-rx)<=.5 && Math.abs(y-ry)<=.5; });
          if (i>=0) return i;
        }
      };
      const top = (i,towers = h) => at(...place(n,i,turn),towers[i]);
      // Środek górnej ścianki klocka w pudełku albo dołka na tacy.
      const slot = k => {
        const {cols,rows,count,tray} = crate, line = Math.floor(k/cols), here = Math.min(cols,count-line*cols), mid = (here-1)/2;
        const across = Array.from({length:here},(_,i) => i).sort((p,q) => Math.abs(p-mid)-Math.abs(q-mid))[k%cols];
        return [crate.x+(.62+(cols-here)/2+across)*crate.a, crate.y+((.6+(tray ? line : rows-1-line))*flat-up)*crate.a];
      };
      return {
        a, at, sees, top, slot, open:(i,towers = h) => sees(top(i,towers),towers)===i,
        floor:([px,py]) => { const X = (px-cx)/a, Y = (py-cy)/a/flat; return [X*c+Y*s, Y*c-X*s]; },
        // Środek kratki (i,w) na ekranie albo na planie.
        spot:(side,i,w) => side==="A" ? at(i-m,-far,w+.5) : side==="B" ? at(-far,i-m,w+.5) : at(i%n-m,Math.floor(i/n)-m)
      };
    }
    async function swipe(points,{drop = true} = {}) {
      await send("touchStart",points[0]);
      for (const p of points.slice(1)) await send("touchMove",p);
      if (drop) await send("touchEnd");
      await frame();
    }
    // Klocek wisi nad palcem, więc palec kończy trochę niżej niż wieża, na którą spada.
    const under = ([x,y],a) => [x,y+.75*a];
    const drag = (from,to,a,opt) => swipe([from,[from[0],from[1]-18],[(from[0]+to[0])/2,(from[1]+to[1])/2],to].map((p,k) => k>1 ? under(p,a) : p),opt);
    // Przeciąga brzeg stołu z przodu o ćwierć obrotu.
    async function spin(way) {
      const cam = camera(await look()), rim = k => [2.1*Math.cos(k),2.1*Math.sin(k)], from = way>0 ? 0 : Math.PI/2;
      await swipe(Array.from({length:11},(_,k) => cam.at(...rim(from+way*k*Math.PI/20))));
      await frame(1200);
    }
    async function tap(selector) {
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || el.disabled || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        window.tapped = new Promise(done => addEventListener("click",done,{once:true,capture:true}));
        return el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      await page.touchscreen.tap(...at);
      const clicked = page.evaluate(() => window.tapped.then(() => true)).catch(() => false);
      assert(await Promise.race([clicked,new Promise(done => setTimeout(done,15_000))]),"Połknięte dotknięcie "+selector);
      await frame();
    }
    const poke = async point => { await page.touchscreen.tap(...point); await frame(); };
    const go = async id => { await page.evaluate(id => start(id),id); await frame(1200); };

    // Jeden ruch budowniczego i sprawdzenie, że gra zrobiła dokładnie to samo co model.
    async function move(kind,{from,to,quick}) {
      const was = await look(), cam = camera(was), h = was.h.slice();
      if (from!==undefined) h[from]--;
      if (to!==undefined) h[to]++;
      const hand = from===undefined ? cam.slot(was.slots.lastIndexOf(true)) : cam.top(from);
      if (quick) await poke(cam.top(from ?? to));
      else await drag(hand,to===undefined ? cam.slot(was.slots.indexOf(false)) : cam.top(to,h.map((v,i) => i===to ? v-1 : v)),cam.a);
      const now = await look(), did = actions(kind).at(-1);
      assert(same(now.h,h) && now.box===was.box+(kind==="take")-(kind==="put") && did?.cell===(from ?? to) && now.moves===was.moves+1,
        "Plansza "+was.id+", "+kind+" "+(quick ? "dotknięciem" : "przeciągnięciem")+" "+[from,to]+" przy obrocie "+was.turn+": było "+was.h+", jest "+now.h);
      // Lampa prosi o zapalenie tylko na rozgrzewce z gotowym cieniem i na pierwszej ciemnej planszy z pustym pudełkiem.
      const b = boardOf(was.id);
      assert(now.calls===(b.tell==="dark" ? !now.box : !!b.practice && fits(b,h,now.turn)),"Plansza "+was.id+": lampa "+(now.calls ? "prosi" : "nie prosi")+" o zapalenie przy "+h);
    }
    // Układa wzorcową budowlę. Pole zasłonięte przez inną wieżę odsłania obrotem stołu, tak jak zrobiłoby to dziecko.
    async function build(b,turn = 0) {
      const {goal} = solve(b,turn);
      let steps = 0, idle = 0;
      for (;;) {
        const now = await look(), cam = camera(now), list = cells(b.size);
        const over = list.filter(i => now.h[i]>goal[i]), under = list.filter(i => now.h[i]<goal[i]);
        if (!over.length && !under.length && (now.turn&3)===turn) return steps;
        const from = over.find(i => cam.open(i)), to = under.find(i => cam.open(i,now.h.map((v,k) => k===from ? v-1 : v)) && cam.open(i));
        steps++;
        idle++;
        if (now.box && to!==undefined && !b.take) await move("put",{to,quick:steps%2});
        else if (from!==undefined && to!==undefined && !b.take) await move("move",{from,to});
        else if (from!==undefined) await move("take",{from,quick:b.take && steps%2});
        else {
          assert(idle<8,"Plansza "+b.id+": nie da się dosięgnąć pola");
          const way = !over.length && !under.length && ((turn-now.turn)&3)===3 ? -1 : 1;
          await spin(way);
          assert((await look()).turn===now.turn+way,"Brzeg stołu nie obraca budowli o ćwierć obrotu");
          continue;
        }
        idle = 0;
      }
    }
    // Jasność i krycie górnego płótna w podanych punktach.
    const pixels = points => page.evaluate(points => points.map(([x,y]) => {
      const d = view.v.d;
      return [...front.getImageData(Math.round(x*d),Math.round(y*d),1,1).data];
    }),points);
    // Które kratki ekranów są zacienione na obrazie, zapisane jak wysokości kolumn.
    async function painted(b) {
      const now = await look(), cam = camera(now), out = {};
      for (const side of b.B ? ["A","B"] : ["A"]) {
        const spots = b.A.flatMap((_,i) => [0,1,2].map(w => cam.spot(side,i,w))), dark = (await pixels(spots)).map(([r,,,alpha]) => alpha>150 && r<90);
        out[side] = b.A.map((_,i) => dark.slice(3*i,3*i+3).map(Number).join(""));
      }
      return out;
    }
    const heights = list => list.map(v => "1".repeat(v).padEnd(3,"0"));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    if (id) await go(id);
    return {page,events,actions,said,text,look,camera,send,swipe,drag,spin,tap,poke,go,move,build,pixels,painted,heights,frame,clean,stateBox,close:() => page.close()};
  }

  // Plansze po kolei, tak jak podaje je gra. Pozostałe są już zaliczone.
  async function route(ids,[width,height],lang,silent) {
    const ctx = await phone(width,height);
    try {
      const g = await open(ctx,{silent, state:{solved:BOARDS.map(b => b.id).filter(id => !ids.includes(id)), lang}}), lines = g.text[lang];
      const order = [], met = {goal:0, take:0};
      while (order.length<ids.length) {
        const info = g.actions("level_start").at(-1), b = boardOf(info.level);
        assert(b && ids.includes(b.id) && !order.includes(b.id),"Plansza "+info.level+" wróciła mimo zaliczenia");
        assert(info.scored===!b.practice && info.practice===!!b.practice && info.chapter===b.chapter+1,"Zły opis planszy "+b.id+": "+JSON.stringify(info));
        // Nową zasadę słychać zawsze, a stały cel tylko na dwóch pierwszych planszach.
        const goal = b.take ? "take" : "goal", cue = b.tell ?? (met[goal]++<2 ? goal : undefined), heard = g.said(g.before ?? 0);
        assert(cue ? heard.at(-1)===lines[cue] : !heard.includes(lines[goal]),"Zapowiedź planszy "+b.id+": "+heard+" zamiast "+lines[cue]);
        const steps = await g.build(b,b.tell==="spin" ? 3 : b.take ? 0 : [0,0,1,0,2,0,3][order.length%7]);
        assert(g.events.levels.length===order.length,"Plansza "+b.id+" skończyła się bez wielkiej lampy");
        g.before = g.events.speaks.length;
        await g.tap("#lampBtn");
        const result = g.events.levels.at(-1), now = await g.look();
        assert(g.events.levels.length===order.length+1 && now.won && result.success && result.level===b.id && result.moves===steps && !result.mistakes && !result.hints,
          "Zły wynik planszy "+b.id+": "+JSON.stringify(result)+" po "+steps+" ruchach, "+JSON.stringify(now.h));
        order.push(b.id);
        if (order.length<ids.length) await advance(g,b);
      }
      // Przeskoczone po szybkich wygranych wracają na końcu. Zapowiedź nowej zasady nigdy nie jest omijana.
      const last = order.indexOf(Math.max(...order)), passed = order.slice(last+1), rising = list => list.every((id,i) => !i || id>list[i-1]);
      assert(rising(order.slice(0,last+1)) && rising(passed) && passed.every(id => !boardOf(id).tell && !boardOf(id).lead),"Zła kolejność plansz: "+order);
      const {score,done} = g.events.progress.at(-1);
      assert(score===BOARDS.length && done && await g.page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      await advance(g,boardOf(order.at(-1)),true);
      assert(g.actions("level_start").at(-1).level===1,"Trasa nie zaczyna się od nowa");
      const touched = await g.page.evaluate(() => touches.length);
      assert(touched>=order.length*2,"Raport nie policzył dotknięć: "+touched);
      g.clean();
    } finally {
      await ctx.close();
    }
  }
  // „Dalej”, a po niektórych planszach karta „zbuduj to naprawdę”, którą zamyka jedno dotknięcie.
  async function advance(g,b,last = false) {
    // Na zajętym komputerze karta wygranej wjeżdża dłużej, niż czeka wspólne goNext.
    await g.page.waitForSelector("#nextBtn");
    await g.page.evaluate(() => Promise.all(document.getElementById("win").getAnimations().map(a => a.finished)));
    last ? await g.tap("#nextBtn") : await goNext(g.page,"#nextBtn");
    await g.frame();
    if (b.home) await g.tap("#homeGo");
  }

  // Cień na ekranie jest cieniem tej budowli: cztery obroty niesymetrycznej budowli, piksel po pikselu.
  async function walls([width,height]) {
    const ctx = await phone(width,height);
    try {
      const b = BOARDS.find(b => b.size===3 && b.B && !b.T && !b.dark && !b.take), g = await open(ctx,{id:b.id});
      const set = (h,turn) => g.page.evaluate(([h,turn]) => {
        let id = 0;
        round.cells = h.map(n => Array.from({length:n},() => id++));
        round.turn = turn;
        angle = turn*QUARTER;
        show();
      },[h,turn]);
      for (const h of [[2,0,0,0,0,3,1,0,0],[0,1,0,3,0,0,0,0,2]]) for (const turn of TURNS) {
        await set(h,turn);
        await g.frame();
        const seen = await g.painted(b), want = cast(h,turn);
        assert(same(seen,{A:g.heights(want.A),B:g.heights(want.B)}),"Cień budowli "+h+" po "+turn+" ćwierćobrotach: "+JSON.stringify(seen)+" zamiast "+JSON.stringify(want));
      }
      // Fioletowy obrys planu leży na stole dokładnie wokół pól z danych planszy.
      const plan = BOARDS.find(b => b.T && !b.dark && !b.take);
      await g.go(plan.id);
      const cam = g.camera(await g.look()), n = plan.size, edges = [];
      for (let r=0; r<n; r++) for (let c=0; c+1<n; c++) edges.push([plan.T[r*n+c]!==plan.T[r*n+c+1],cam.at(c-n/2+1,r-n/2+.5)]);
      const violet = (await g.pixels(edges.map(e => e[1]))).map(([red,green,blue]) => red>120 && green<90 && blue>150);
      assert(same(violet,edges.map(e => e[0])),"Plan na stole nie zgadza się z planszą "+plan.id);
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Wieże do trzech pięter, losowy układ i obrót: dwadzieścia dołożeń dotknięciem i dwadzieścia przeciągnięciem.
  async function touch([width,height]) {
    const ctx = await phone(width,height);
    try {
      const b = BOARDS.find(b => b.box===10 && b.size===3), g = await open(ctx,{id:b.id}), misses = [], tried = {tap:0, drag:0};
      while (tried.drag<20) {
        const h = cells(3).map(() => random(TOP+1));
        await g.page.evaluate(h => {
          let id = 0;
          round.cells = h.map(n => Array.from({length:n},() => id++));
          round.box = round.box.map((_,k) => k<10 ? id++ : null);
          show();
        },h);
        const now = await g.look(), cam = g.camera(now), free = cells(3).filter(i => h[i]<TOP && cam.open(i));
        if (!free.length) continue;
        // Palec nie trafia idealnie w środek, ale trafia w to, co w tym miejscu widać.
        const i = free[random(free.length)], [x,y] = cam.top(i), point = [x+random(13)-6,y+random(13)-6], kind = tried.tap<20 ? "tap" : "drag";
        if (cam.sees(point)!==i) continue;
        if (kind==="tap") await g.poke(point);
        else await g.drag(cam.slot(random(10)),point,cam.a);
        const after = (await g.look()).h;
        if (!after.every((v,k) => v===h[k]+(k===i))) misses.push(kind+" pole "+i+" przy "+h+", obrót "+now.turn+": "+after);
        // Co piąte dołożenie stół obraca się palcem.
        if (++tried[kind]%5===0) await g.spin(1);
      }
      const {turn} = await g.look();
      assert(!misses.length && turn===8,"Chybione dołożenia na "+width+"×"+height+" (obrotów "+turn+"):\n"+misses.join("\n"));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Stół idzie za palcem, dojeżdża do pełnej ćwiartki, a mały ruch cofa.
  async function spinning() {
    const ctx = await phone(411,840);
    try {
      const b = BOARDS.find(b => b.size===3 && b.B && !sum(b.start)), g = await open(ctx,{id:b.id}), cam = g.camera(await g.look());
      const rim = k => cam.at(2.1*Math.cos(k*Math.PI/180),2.1*Math.sin(k*Math.PI/180)), path = (from,to) => Array.from({length:9},(_,k) => rim(from+(to-from)*k/8));
      await g.swipe(path(10,75),{drop:false});
      const {angle} = await g.look();
      assert(Math.abs(angle*180/Math.PI-65)<3,"Stół nie idzie za palcem: palec 65°, stół "+angle*180/Math.PI+"°");
      await g.send("touchEnd");
      await g.frame(1200);
      assert((await g.look()).turn===1 && Math.abs((await g.look()).angle-Math.PI/2)<.01,"Stół nie dojechał do pełnej ćwiartki");
      await g.swipe(path(40,52));
      await g.frame(1200);
      assert((await g.look()).turn===1 && g.actions("turn").length===1,"Mały ruch obrócił stół na dobre");
      // Za puste pole też można obrócić, a budowla obraca się razem ze stołem.
      await g.move("put",{to:0,quick:true});
      const field = cam.at(1,1), before = await g.painted(b);
      await g.swipe([field,cam.at(.8,1.2),cam.at(.4,1.4),cam.at(-.2,1.45),cam.at(-.8,1.2)]);
      await g.frame(1200);
      const now = await g.look(), after = await g.painted(b), want = cast(now.h,now.turn);
      assert(now.turn===2 && same(after,{A:g.heights(want.A),B:g.heights(want.B)}) && !same(before,after),"Obrót za pole: "+now.turn+", cienie "+JSON.stringify(after));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Nieudana lampa: jedna próba, ślad na ekranach, brak podwójnego liczenia i wygrana, która nie udaje samodzielnej.
  async function lamp() {
    const ctx = await phone(411,840);
    try {
      const b = BOARDS.find(b => b.size===3 && b.B && !b.T && !b.dark && !b.take && !sum(b.start)), g = await open(ctx,{id:b.id});
      await g.tap("#lampBtn");
      assert(!g.events.levels.length && !g.actions("lamp").at(-1).attempt,"Lampa na pustym stole policzyła próbę");
      await g.go(b.id);
      const bad = cells(3).find(i => b.A[i%3]===0 || b.B[Math.floor(i/3)]===0) ?? 0, h = cells(3).map(i => +(i===bad));
      await g.move("put",{to:bad,quick:true});
      await g.tap("#lampBtn");
      let now = await g.look();
      const [lost,...more] = g.events.levels, want = differences(b,h,0);
      assert(lost && !lost.success && lost.level===b.id && lost.mistakes===1 && !more.length,"Nieudana próba zapisana źle: "+JSON.stringify(g.events.levels));
      assert(same(now.marks.toSorted(),want.toSorted()),"Ślad próby "+JSON.stringify(now.marks)+" zamiast "+JSON.stringify(want));
      const cam = g.camera(now), gap = want.find(m => m[3]), paint = async () => (await g.pixels([cam.spot(...gap)]))[0];
      let [r,gr,bl,alpha] = await paint();
      assert(alpha>150 && r>200 && gr>150,"Brakujący cień nie świeci: "+[r,gr,bl,alpha]);
      const key = want[0][3] ? "gap" : "extra";
      assert(g.said(0).at(-1)===g.text.pl[key],"Po nieudanej lampie lektor mówi "+g.said(0).at(-1));
      await g.tap("#lampBtn");
      assert(g.events.levels.length===1,"To samo drugi raz policzyło się jako nowa próba");

      // Ślad zostaje po resecie próby tylko w wyniku, a na ekranie gaśnie tam, gdzie cień już pasuje.
      await g.move("take",{from:bad});
      const {goal} = solve(b), i = goal.findIndex(Boolean);
      await g.move("put",{to:i,quick:true});
      now = await g.look();
      const left = differences(b,cells(3).map(k => +(k===i)),0);
      assert(now.marks.length && now.marks.every(m => left.some(w => same(w,m))),"Ślad świeci tam, gdzie cień już pasuje");
      await g.tap("#resetBtn");
      now = await g.look();
      assert(!now.moves && !sum(now.h) && now.box===b.box && !now.marks.length && now.slips===1,"Reset zostawił ślady albo zgubił pomyłkę: "+JSON.stringify(now));
      await g.build(b);
      await g.tap("#lampBtn");
      const won = g.events.levels.at(-1);
      assert(won.success && won.mistakes===1 && g.events.levels.length===2,"Wygrana po porażce gubi pomyłkę: "+JSON.stringify(won));

      // Mała lampa tylko świeci: dotknięcie niczego nie ocenia.
      await g.go(b.id);
      await g.move("put",{to:bad,quick:true});
      const {art} = now, tries = g.actions("lamp").length;
      await g.poke(cam.at(0,art.far+.8,.5));
      assert(g.actions("lamp").length===tries && (await g.look()).moves===1,"Mała lampa ocenia budowlę");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zgaszone lampy: przed zapaleniem nic nie zdradza cienia, także podczas przeciągania i na planszy gotowej do wygranej.
  async function dark() {
    const ctx = await phone(840,385);
    try {
      const b = BOARDS.find(b => b.dark && b.size===3 && b.B && !b.T), g = await open(ctx,{id:b.id}), black = {A:["000","000","000"],B:["000","000","000"]};
      const {goal} = solve(b), cam = g.camera(await g.look());
      await g.drag(cam.slot(0),cam.top(goal.findIndex(Boolean)),cam.a,{drop:false});
      assert((await g.look()).held.aim!==undefined && same(await g.painted(b),black),"Cień widać, zanim zapalą się lampy (klocek w palcach)");
      await g.send("touchEnd");
      const bad = cells(3).find(i => !goal[i]);
      await g.move("put",{to:bad,quick:true});
      assert(same(await g.painted(b),black),"Cień widać, zanim zapalą się lampy");
      const heard = g.events.speaks.length;
      await g.tap("#lampBtn");
      await g.frame(1200);
      let now = await g.look();
      const want = cast(now.h,0);
      assert(now.lit && now.marks.length && g.events.levels.length===1,"Zapalenie lamp nie pokazało wyniku");
      const lit = await g.painted(b), sure = side => want[side].flatMap((v,i) => [0,1,2].filter(w => w<Math.min(v,b[side][i])).map(w => lit[side][i][w]));
      assert([...sure("A"),...sure("B")].every(v => v==="1") && g.said(heard).length===1,"Po zapaleniu lamp nie widać cienia");
      // Następny ruch znowu gasi światło, a ślad zostaje.
      await g.move("take",{from:bad});
      now = await g.look();
      const marks = now.marks.length;
      assert(!now.lit && marks && !(await g.painted(b)).A.join("").includes("1"),"Po zmianie budowli lampy nie zgasły");
      await g.build(b);
      now = await g.look();
      assert(!now.calls && now.marks.length===marks && !g.events.levels.some(l => l.success),"Gotowa budowla zdradza się przed zapaleniem lamp");
      await g.tap("#lampBtn");
      assert((await g.look()).won,"Dobra budowla nie wygrała po zapaleniu lamp");

      // Pierwsza ciemna plansza zaprasza do lampy zawsze, gdy pudełko jest puste.
      const first = BOARDS.find(b => b.tell==="dark");
      await g.go(first.id);
      for (let k=0; k<first.box; k++) {
        now = await g.look();
        assert(!now.calls,"Lampa prosi przed opróżnieniem pudełka");
        await g.move("put",{to:cells(first.size).findLast(i => now.h[i]<TOP && g.camera(now).open(i)),quick:true});
      }
      now = await g.look();
      assert(now.calls && !fits(first,now.h,0),"Lampa prosi tylko przy dobrej budowli");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zabieranie: klocek idzie na tacę, wraca dotknięciem, a pełna taca nie przyjmuje więcej.
  async function taking() {
    const ctx = await phone(411,840);
    try {
      const b = BOARDS.find(b => b.take && b.take<sum(b.start)-2), g = await open(ctx,{id:b.id}), {goal} = solve(b);
      const cam = g.camera(await g.look());
      const bad = cells(b.size).find(i => goal[i] && b.start[i]===goal[i] && cam.open(i));
      await g.move("take",{from:bad,quick:true});
      const heard = g.events.speaks.length;
      await g.tap("#lampBtn");
      let now = await g.look();
      assert(g.events.levels.length===1 && !g.events.levels[0].success && now.marks.every(m => m[3]) && now.marks.length,"Zabranie potrzebnego klocka nie jest porażką");
      assert(g.said(heard).at(-1)===g.text.pl.gap,"Lektor nie mówi, że brakuje cienia");
      // Dotknięty na tacy wraca na swoją wieżę.
      await g.poke(cam.slot(now.slots.indexOf(true)));
      now = await g.look();
      assert(same(now.h,b.start) && !now.box && !now.marks.length,"Klocek z tacy nie wrócił na wieżę: "+now.h);
      await g.tap("#lampBtn");
      assert(g.events.levels.length===1 && g.said(0).at(-1)===g.text.pl.more && !(await g.look()).won,"Niepełna taca wygrywa albo liczy się jako próba");
      await g.build(b);
      now = await g.look();
      const extra = cells(b.size).find(i => now.h[i] && g.camera(now).open(i));
      await g.poke(cam.top(extra,now.h));
      assert(now.box===b.take && same((await g.look()).h,now.h),"Pełna taca przyjęła kolejny klocek");
      await g.tap("#lampBtn");
      const won = g.events.levels.at(-1);
      assert(won.success && won.level===b.id && won.mistakes===1,"Zły wynik zabierania: "+JSON.stringify(won));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka: śpi, liczy się na stałe, wskazuje prawdziwe miejsce i nie rusza klocków.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      const b = BOARDS.find(b => b.chapter===3 && !sum(b.start));
      let g = await open(ctx,{id:b.id});
      const label = () => g.page.textContent("#hintBtn");
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await label()==="💡2","Żarówka działa przed własną próbą");
      await g.frame(WAKE);
      await g.tap("#hintBtn");
      let now = await g.look();
      const {wall} = now.tip;
      assert(differences(b,now.h,0).some(w => same(w,[wall.side,wall.i,wall.w,wall.gap])) && g.said(0).at(-1)===g.text.pl.gap,"Pierwsza podpowiedź pokazuje złe miejsce: "+JSON.stringify(wall));
      await g.tap("#hintBtn");
      now = await g.look();
      const [x,y] = place(b.size,now.tip.cell,0), m = (b.size-1)/2;
      assert(b.A[x+m]===b.B[y+m] && b.A[x+m],"Druga podpowiedź nie wskazuje wieży z dwoma cieniami: "+now.tip.cell);
      assert(!sum(now.h) && !now.moves && now.box===b.box,"Podpowiedź ruszyła klocki");
      await g.tap("#hintBtn");
      assert(g.actions("hint").length===2 && g.actions("hint_blocked").length===1 && await label()==="💡0","Trzecia podpowiedź nie jest zablokowana");
      await g.tap("#resetBtn");
      assert(await label()==="💡0","Reset odnowił podpowiedzi");
      g.clean();
      await g.close();
      g = await open(ctx,{stateBox:g.stateBox});
      assert(await label()==="💡0" && (await g.look()).id===b.id,"Ponowne wejście odnowiło podpowiedzi");
      await g.build(b);
      await g.tap("#lampBtn");
      assert(g.events.levels.at(-1).hints===2,"Wygrana nie zapisała podpowiedzi");

      // Gotowa budowla: żarówka odsyła do lampy i nic nie kosztuje.
      const next = BOARDS.find(x => x.chapter===3 && x.id>b.id && !sum(x.start));
      await g.go(next.id);
      await g.build(next);
      await g.frame(WAKE);
      await g.tap("#hintBtn");
      assert(await label()==="💡2" && g.said(0).at(-1)===g.text.pl.press && (await g.look()).calls,"Przy gotowej budowli żarówka mówi "+g.said(0).at(-1));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Przerwany gest, telefon obrócony w połowie ruchu, wyjście i powrót, szybkie dotknięcia i lampa, gdy klocek jeszcze leci.
  async function pause() {
    const ctx = await phone(411,840,"no-preference");
    try {
      const b = BOARDS.find(b => b.size===3 && b.B && !b.T && !b.dark && !b.take && !sum(b.start) && b.box>=6);
      let g = await open(ctx,{id:b.id}), now = await g.look(), cam = g.camera(now);
      const {goal} = solve(b), empty = b.start;
      await g.drag(cam.slot(0),cam.top(4),cam.a,{drop:false});
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      await g.frame(600);
      now = await g.look();
      assert(same(now.h,empty) && now.box===b.box && !now.moves && !now.held,"Przerwany gest zgubił klocek");
      await g.drag(cam.slot(0),cam.top(4),cam.a,{drop:false});
      await g.page.setViewportSize({width:840,height:385});
      await g.page.waitForFunction(() => view.W>view.H);
      await g.send("touchEnd");
      await g.frame(600);
      now = await g.look();
      assert(same(now.h,empty) && now.box===b.box && !now.moves,"Obrót telefonu w połowie ruchu zgubił klocek");
      cam = g.camera(now);

      // Dwa szybkie dotknięcia, gdy pierwszy klocek jeszcze leci: oba się liczą.
      const [i,j] = [0,8];
      await g.page.touchscreen.tap(...cam.top(i));
      await g.frame(60);
      await g.page.touchscreen.tap(...cam.top(j));
      await g.frame(60);
      now = await g.look();
      assert(now.h[i]===1 && now.h[j]===1 && now.box===b.box-2 && g.actions("put").length===2,"Szybkie dotknięcia zgubiły klocek: "+now.h);
      await g.spin(1);
      g.clean();
      await g.close();

      // Powrót: ta sama budowla, ten sam obrót, ta sama plansza.
      g = await open(ctx,{stateBox:g.stateBox});
      now = await g.look();
      assert(now.id===b.id && now.h[i]===1 && now.h[j]===1 && sum(now.h)===2 && now.box===b.box-2 && now.turn===1 && now.moves===3,"Wznowienie zgubiło budowlę: "+JSON.stringify(now));
      await g.spin(-1);
      // Ostatni klocek leci, a lampa już się pali: wygrana liczy się raz.
      await g.page.setViewportSize({width:411,height:840});
      await g.page.waitForFunction(() => view.W<view.H);
      await g.tap("#resetBtn");
      const order = goal.flatMap((v,k) => Array(v).fill(k)).sort((p,q) => sum(place(3,p,0))-sum(place(3,q,0)));
      for (const k of order) {
        await g.page.touchscreen.tap(...g.camera(await g.look()).top(k));
        await g.frame(20);
      }
      assert(await g.page.evaluate(() => flights.size>0),"Klocek nie leci");
      await g.tap("#lampBtn");
      await g.frame(1500);
      const [won,...more] = g.events.levels;
      assert(won?.success && !more.length && won.moves===order.length && JSON.parse(g.stateBox.raw).solved.includes(b.id),"Wygrana w locie: "+JSON.stringify(g.events.levels));
      // Po wygranej budowla już się nie zmienia.
      await g.poke(cam.top(4));
      assert(same((await g.look()).h,goal),"Po wygranej można dalej budować");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Karta „zbuduj to naprawdę”: bez oceny, zawsze do pominięcia, dostępna potem z listy.
  async function homeCard() {
    const ctx = await phone(360,740);
    try {
      const b = BOARDS.find(b => b.home), g = await open(ctx,{id:b.id});
      await g.build(b);
      await g.tap("#lampBtn");
      const levels = g.events.levels.length, starts = g.actions("level_start").length;
      await advance(g,{});
      const [card] = g.actions("home_card"), picture = () => g.page.evaluate(() => homePic.toDataURL().length+":"+homePic.toDataURL().slice(-3000));
      assert(await g.page.isVisible("#homeCard") && card.practice===true && card.built===b.id && g.said(0).at(-1)===g.text.pl.home,"Po planszy "+b.id+" nie ma karty „zbuduj to naprawdę”");
      const before = await picture(), box = await g.page.locator("#homePic").boundingBox(), y = box.y+box.height/2;
      assert(box.x>=0 && box.x+box.width<=360,"Obrazek na karcie nie mieści się na ekranie");
      await g.swipe([[box.x+60,y],[box.x+100,y],[box.x+190,y]]);
      assert(await picture()!==before,"Budowli na karcie nie da się obejrzeć z drugiej strony");
      assert(g.events.levels.length===levels && g.actions("level_start").length===starts,"Karta liczy się jako plansza");
      await g.tap("#homeGo");
      assert(await g.page.isHidden("#homeCard") && g.actions("level_start").at(-1).level===b.id+1,"Karty nie da się pominąć");
      await g.tap("#lvlLabel");
      await g.tap(".torch");
      assert(await g.page.isVisible("#homeCard"),"Karta nie otwiera się z listy");
      await g.tap("#homeGo");
      assert(await g.page.isVisible("#picker") && g.events.levels.length===levels,"Karta z listy uruchomiła planszę");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Lista: siedem rozdziałów, wszystkie numery do trafienia palcem na każdym ekranie, zaliczone na złoto.
  async function list() {
    const ctx = await phone(360,740);
    try {
      const g = await open(ctx,{state:{solved:[1,2,3], lang:"en"}, id:4}), {page} = g, wins = [1,2,3];
      for (const [width,height] of [[360,740],[840,385]]) {
        await page.setViewportSize({width,height});
        await page.waitForFunction(w => view.W===w,width);
        await g.tap("#lvlLabel");
        const seen = [];
        for (let k=1; k<=7; k++) {
          await g.tap("#chapters button:nth-child("+k+")");
          seen.push(...await page.evaluate(() => [...document.querySelectorAll("#levels button, #chapters button")].map(el => {
            const {left,right,top,bottom,width,height} = el.getBoundingClientRect();
            return {id:+el.textContent || 0, won:el.matches(".won"), fits:left>=0 && right<=innerWidth && width>=44 && height>=44 && top>=0 && bottom<=innerHeight, inside:el.closest("#levels")!==null};
          })));
        }
        const boards = seen.filter(w => w.inside);
        assert(same(boards.map(w => w.id),BOARDS.map(b => b.id)) && same(boards.filter(w => w.won).map(w => w.id),wins),"Lista pokazuje złe plansze");
        assert(seen.every(w => w.fits),"Przyciski listy poza ekranem albo za małe na "+width+"×"+height+": "+JSON.stringify(seen.filter(w => !w.fits).slice(0,3)));
        await g.tap("#closeBtn");
      }
      // Ta sama plansza gra dalej, inna otwiera się od początku.
      const starts = g.actions("level_start").length;
      await g.tap("#lvlLabel");
      await g.tap("#levels .here");
      assert(await page.isHidden("#picker") && g.actions("level_start").length===starts,"Wybór tej samej planszy zaczął ją od nowa");
      await g.tap("#lvlLabel");
      await g.tap("#chapters button:nth-child(5)");
      await g.tap("#levels button:nth-child(3)");
      assert((await g.look()).id===BOARDS.filter(b => b.chapter===4)[2].id,"Numer nie otwiera swojej planszy");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zapis sprzed rozbudowy: bez pól, które doszły później. Zaliczenia i wykorzystane podpowiedzi zostają.
  async function oldSave() {
    const ctx = await phone(411,840);
    try {
      const solved = [1,2,3,5,40], g = await open(ctx,{state:{curLevel:40, solved, hintsUsedByLevel:{4:2,40:1}, maxUnlocked:9}});
      const now = await g.look();
      assert(now.id===4 && await g.page.textContent("#hintBtn")==="💡0","Stary zapis otwiera planszę "+now.id+" i odnawia podpowiedzi");
      await g.build(boardOf(4),3);
      await g.tap("#lampBtn");
      const saved = JSON.parse(g.stateBox.raw);
      assert(solved.every(id => saved.solved.includes(id)) && saved.solved.length===6 && saved.hintsUsedByLevel[40]===1,"Stary zapis stracił zaliczenia: "+g.stateBox.raw);
      await advance(g,boardOf(4));
      assert((await g.look()).id===6,"Po starym zapisie „Dalej” nie prowadzi do pierwszego braku");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  const all = process.env.BUILDER_ALL==="1", ids = BOARDS.map(b => b.id);
  const chapters = Object.values(Object.groupBy(BOARDS,b => b.chapter));
  const chosen = all ? ids : [...new Set([...ids.slice(0,10),...chapters.flatMap(rows => [rows[0],rows[rows.length>>1],rows.at(-1)].map(b => b.id))])].sort((a,b) => a-b);
  const lanes = all ? 6 : 4, screens = [[411,840],[840,385],[360,740],[411,840],[411,840],[840,385]];
  const parts = {
    sound:async () => boardsAreSound(BOARDS,assert), walls:() => walls([411,840]), wallsWide:() => walls([840,385]),
    touch:() => touch([360,740]), touchWide:() => touch([840,385]), spinning, lamp, dark, taking, bulb, pause, homeCard, list, oldSave
  };
  for (let i=0; i<lanes; i++) parts["route"+i] = () => route(chosen.filter((_,k) => k%lanes===i),screens[i],i%2 ? "en" : "pl",i===2);
  const jobs = process.env.BUILDER_PART ? process.env.BUILDER_PART.split(",") : Object.keys(parts).reverse(), failed = [];
  // Sześć stron naraz: przy kilkunastu przeglądarka gubi strumienie dźwięku.
  await Promise.all(Array.from({length:6},async () => {
    for (let name; name = jobs.shift();) await parts[name]().catch(e => failed.push(name+": "+String(e.stack || e).split("\n").slice(0,14).join(" ")));
  }));
  assert(!failed.length,failed.join("\n"));
}
