// Rzeka i śluza: krzywa całej trasy, kolejka łódek co do kreski wody i rzeka z kamieniami, bystrzem, zastawką i stawem.
// Dotyk jest prawdziwy, a czas gry przesuwa test. Drogę przez planszę znajdują osobne modele, a nie solver z gry.
import {gentleCurve} from "./curve.mjs";
import {eyes} from "./machines_flow.mjs";

const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
// Numery z dawnych zapisów. 16 to swobodna zabawa, więc nowe plansze mają numery od 41.
const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const FORMER = [...range(1,15),...range(17,40)], ALL = [...FORMER,...range(41,52)], BOARDS = [...range(17,43),52];
const RING = [255,159,25], RED = [201,70,47];
const SAY = {goal:"Przepraw wszystkie łódki!",full:"Brakuje miejsca. Co możesz zmienić?",empty:"Zapas się skończył. Spróbuj jeszcze raz."};

// Komora ma całą porcję wody albo nie ma jej wcale. Jeden krok to jedno dotknięcie koła, bramy albo łódki.
// Holownik zajmuje całą komorę, a w śluzie może być tylko jeden.
export function lockModel({start, left = "", right = "", inside = [], ships, open}) {
  const n = start.length, boats = [...[...left].map(kind => [kind,1,0]), ...[...right].map(kind => [kind,-1,n+1]), ...inside, ...(ships || []).map(([dir,zone]) => ["t",dir,zone])]
    .map(([kind,dir,zone]) => ({kind,size:"bt".includes(kind) ? 2 : 1,dir,zone,home:dir>0 ? n+1 : 0}));
  // seen: w którą stronę płyną ci, którzy stali w komorze od ostatniej zmiany wody (1 w górę, 2 w dół, 3 obie).
  const mark = j => boats[j].dir>0 ? 1 : 2, stay = (at,z) => at.reduce((sum,zone,j) => zone===z ? sum|mark(j) : sum,0);
  const first = marks => { const at = boats.map(b => b.zone); return {wet:start.map((h,i) => !open && h>i/2),gate:-1,wheel:-1,marks,at,seen:start.map((_,i) => stay(at,i+1))}; };
  const even = ({wet},i) => i===0 ? !wet[0] : i===n ? wet[n-1] : wet[0] && !wet[1];
  const chambers = i => i===n ? [n] : i ? [i,i+1] : [1];
  const done = s => s.at.every((zone,j) => zone===boats[j].home);
  function moves(s) {
    const out = [];
    for (let i=0; i<=n; i++) {
      if (s.wheel===i) out.push(["valve",i,{...s,wheel:-1}]);
      else if (s.wheel<0 && s.gate<0 && !even(s,i) && (i===n ? s.marks>0 : s.wet[i])) {
        const wet = s.wet.with(i===n ? n-1 : i,i===n);
        if (i && i<n) wet[0] = true;
        const seen = s.seen.map((ways,k) => chambers(i).includes(k+1) ? stay(s.at,k+1) : ways);
        out.push(["valve",i,{...s,wet,wheel:i,marks:s.marks-(i===n),seen}]);
      }
      if (s.gate===i) out.push(["gate",i,{...s,gate:-1}]);
      else if (s.gate<0 && even(s,i) && (s.wheel<0 || s.wheel===i)) out.push(["gate",i,{...s,gate:i}]);
    }
    boats.forEach(({size,home},j) => {
      for (const way of [1,-1]) {
        const from = s.at[j], to = from+way, inner = zone => zone>0 && zone<=n;
        if (from===home || to<0 || to>n+1 || s.gate!==Math.min(from,to)) continue;
        if (ships && (way!==boats[j].dir || s.at.some((zone,q) => q!==j && inner(zone)))) continue;
        const crowd = boats.reduce((sum,b,q) => sum+(q!==j && s.at[q]===to ? b.size : 0),size);
        if (!inner(to) || crowd<=2) out.push(["boat",j,{...s,at:s.at.with(j,to),seen:inner(to) ? s.seen.with(to-1,s.seen[to-1]|mark(j)) : s.seen},way]);
      }
    });
    return out;
  }
  // Najkrótsza droga przy tylu kreskach w zbiorniku. `may` zawęża dozwolone ruchy.
  function solve(marks, may = () => true) {
    const key = s => JSON.stringify(Object.values(s)), known = new Set([key(first(marks))]);
    for (let edge=[[first(marks),[]]]; edge.length;) {
      const next = [];
      for (const [s,path] of edge) {
        if (done(s)) return path;
        for (const [kind,index,to,way] of moves(s)) {
          if (!may({kind,index,s,to}) || known.has(key(to))) continue;
          known.add(key(to));
          next.push([to,[...path,[kind,index,way]]]);
        }
      }
      edge = next;
    }
  }
  // „Jedna łódka do końca, potem następna”, i to w najlepszej kolejności.
  const alone = ({kind,index,s}) => kind!=="boat" || s.at.every((zone,q) => q===index || zone===boats[q].home || zone===boats[q].zone);
  // Woda nigdy nie wiezie dwóch łódek naraz.
  const apart = ({kind,index,s}) => kind!=="valve" || s.wheel===index || chambers(index).every(z => s.at.filter(zone => zone===z).length<2);
  // Na jednym postoju komory nikt nie wpływa po tych, którzy płynęli w drugą stronę.
  const oneWay = ({to}) => !to.seen.includes(3);
  // Losowe stukanie tylko w to, co się rusza.
  function luck(marks, tries, random) {
    let won = 0;
    for (let i=0; i<tries; i++) for (let s=first(marks), t=0; t<120; t++) {
      const all = moves(s);
      s = all[Math.floor(random()*all.length)]?.[2] ?? s;
      if (done(s)) { won++; break; }
    }
    return won/tries;
  }
  const least = [0,1,2,3].find(marks => solve(marks));
  return {n,boats,solve,alone,apart,oneWay,luck,least};
}

// Rzeka, gdy przepływ się ustali. Oba ramiona biorą wodę z jednego miejsca, więc dzielą ją według przepustowości.
// Miejsce to [ramię, kolumna, rząd]. Jeden krok to jeden gest: kamień z brzegu, przesunięty albo wyjęty i dotknięcie zastawki.
export function riverModel({upper, need, stones, shutter, rocks = [], boulder, pond}) {
  const id = ([b,col,row]) => 100*b+10*col+row, midstream = boulder?.[1]<3 ? [[1,...boulder]] : [];
  const cells = [0,1].flatMap(b => [0,1,2,3].flatMap(col => (b ? [0,1,2] : [0,1]).map(row => [b,col,row]))).filter(c => !midstream.some(s => id(s)===id(c)));
  const pass = (set, b) => 1/Math.sqrt(1+[0,1,2,3].reduce((sum,col) => {
    const free = 1-[...set,...midstream].filter(([side,c]) => side===b && c===col).length/(b ? 3 : 2);
    return sum+(free<.01 ? Infinity : .65*(1/free**2-1));
  },0));
  function good({set, gate}, [top,low] = need) {
    const k = [pass(set,0)*upper*[1,.68,0][gate],pass(set,1)], head = Math.min(2,1/(k[0]+k[1])**2), [mill,rest] = k.map(x => x*Math.sqrt(head));
    const basin = (3*Math.max(0,mill-.418)/.62)**2;
    return head<=1.3 && mill>=top && rest>=low && (!pond || basin>=.6 && basin<=1);
  }
  // W bystrzu zostaje kamień, który dotyka głazu, innego trzymającego się kamienia albo tamy od brzegu do brzegu.
  function settle(set) {
    if (!boulder) return set;
    const low = set.filter(([b]) => b), held = low.filter(([,col,row]) => Math.abs(col-boulder[0])+Math.abs(row-boulder[1])===1 || low.filter(([,c]) => c===col).length===3);
    for (const s of held) held.push(...low.filter(o => !held.includes(o) && Math.abs(o[1]-s[1])<=1 && Math.abs(o[2]-s[2])<=1));
    return set.filter(s => !s[0] || held.includes(s));
  }
  const first = {set:rocks,gate:shutter ?? 0};
  function moves({set, gate}) {
    const free = cells.filter(c => !set.some(s => id(s)===id(c)));
    return [
      ...shutter===undefined ? [] : [["shutter",,{set,gate:(gate+1)%3}]],
      ...set.length<stones ? free.map(c => ["put",[c],{set:settle([...set,c]),gate}]) : [],
      ...set.flatMap(s => { const rest = set.filter(o => o!==s); return [["take",[s],{set:settle(rest),gate}],...free.map(c => ["move",[s,c],{set:settle([...rest,c]),gate}])]; })
    ];
  }
  function solve(may = () => true) {
    const key = ({set,gate}) => gate+"|"+set.map(id).sort((a,b) => a-b), known = new Set([key(first)]);
    for (let edge=[[first,[]]]; edge.length;) {
      const next = [];
      for (const [s,path] of edge) {
        if (good(s)) return path;
        for (const [kind,spots,to] of moves(s)) if (may(kind) && !known.has(key(to))) { known.add(key(to)); next.push([to,[...path,[kind,spots]]]); }
      }
      edge = next;
    }
  }
  // Ile ustawień kamieni i zastawki wygrywa. Druga liczba to wszystkie ustawienia.
  function share(goal, calm) {
    let wins = 0, all = 0;
    for (const gate of shutter===undefined ? [0] : [0,1,2]) (function pick(from, set) {
      all++;
      if (good({set,gate},goal) && (calm || settle(set).length===set.length)) wins++;
      if (set.length<stones) for (let i=from; i<cells.length; i++) pick(i+1,[...set,cells[i]]);
    })(0,[]);
    return [wins,all];
  }
  // Losowe gesty: najpierw los wybiera, co ruszyć, a potem dokąd.
  function luck(gestures, tries, random) {
    let won = 0;
    const any = list => list[Math.floor(random()*list.length)], what = ([kind,spots]) => kind==="shutter" || kind==="put" ? kind : id(spots[0]);
    for (let i=0; i<tries; i++) for (let s=first, t=0; t<gestures; t++) {
      const all = moves(s), thing = any([...new Set(all.map(what))]);
      s = any(all.filter(move => what(move)===thing))[2];
      if (good(s)) { won++; break; }
    }
    return won/tries;
  }
  return {solve,share,luck};
}

// Co trzeba umieć na planszy: z jej danych albo z tego, że bez danej sztuczki nie ma rozwiązania.
export function skills(id, {TUGS, QUEUE, RIVERS}) {
  const river = RIVERS[id], board = QUEUE[id] || TUGS[id], list = [];
  if (board) {
    const {tank = Infinity} = board, {n,boats,solve,apart,oneWay,least} = lockModel(board);
    list.push("brama",solve(tank).some(([kind]) => kind==="valve") && "koło",boats.some(b => b.zone<1 || b.zone>n) && "wpłynięcie",boats.some(b => b.zone>n) && "ktoś na górze",
      tank===least && "ostatnia kreska",!solve(tank,apart) && "dwie łódki na jednej wodzie",!solve(tank,oneWay) && "wymiana w komorze",boats.some(b => b.kind==="b") && "barka",n>1 && "druga komora");
  }
  if (river) {
    const {solve,share} = riverModel(river), [wins] = share(river.need);
    list.push(!solve(kind => kind==="shutter") && "kamienie",share(river.need,true)[0]>wins && "bystrze",share([river.need[0],.22])[0]>wins && "woda dla dolnego ramienia",
      river.shutter!==undefined && !solve(kind => kind!=="shutter") && "zastawka",river.pond && "staw",board && "rzeka napełnia śluzę");
  }
  return list.filter(Boolean);
}
// Miara trudności do fali: na rzece gesty, w śluzie dotknięcia. Rzeka przed śluzą liczy się jak rzeka.
export const effort = (id, {TUGS, QUEUE, RIVERS}) => RIVERS[id] ? riverModel(RIVERS[id]).solve().length : lockModel(QUEUE[id] || TUGS[id]).solve((QUEUE[id] || TUGS[id]).tank ?? Infinity).length;
// Tyle plansz z daną rzeczą wystarcza, zanim przyjdzie następna.
export const FEWER = {brama:1,"wpłynięcie":2,"ostatnia kreska":2,"woda dla dolnego ramienia":2,staw:2,"rzeka napełnia śluzę":2};

export async function queueFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function play({state, viewport=TALL}, scenario) {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
      const {events,persistedState} = await attachKidsEnv(page,{stateBox:{raw:state ? JSON.stringify(state) : ""}});
      await page.addInitScript(eyes);
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      await page.goto("https://kids.local/rzeka-i-sluza/index.html");
      await startGame(page);
      const look = (fn,...args) => page.evaluate(fn,...args);
      // Skok zegara o 0,1 s to jedna klatka gry, więc długie napełnianie nie czeka na laptop.
      const wait = async ms => { for (let t=0; t<ms; t+=100) await page.clock.fastForward(100); };
      const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
      const spot = (kind,index=0) => look(([kind,index]) => {
        const box = canvas.getBoundingClientRect(), {tank} = lock.queue ? queueScene() : {}, boat = kind==="boat" && lock.ships[index];
        const [x,y] = boat ? [boatPosition(boat).x,boatPosition(boat).y-6] : kind==="tank" ? [tank.x+tank.w/2,tank.y+tank.h*.36]
          : [wallX(index),kind==="gate" ? handleY(lock.walls[index]) : H-39];
        return [box.x+x,box.y+y];
      },[kind,index]);
      // Palec małego dziecka drży: w trakcie dotknięcia zjeżdża o 10 px.
      const tap = async (kind,index) => {
        const [x,y] = await spot(kind,index);
        await finger("touchStart",[x,y]);
        await finger("touchMove",[x+7,y+7]);
        await wait(100);
        await finger("touchEnd");
        await wait(100);
      };
      const hold = async (kind,index,dx) => {
        const [x,y] = await spot(kind,index);
        await finger("touchStart",[x,y]);
        for (let i=1; i<=4; i++) { await finger("touchMove",[x+dx*i/4,y]); await wait(100); }
        return [x,y];
      };
      const drag = async (kind,index,dx) => { await hold(kind,index,dx); await finger("touchEnd"); await wait(100); };
      // Jeden krok drogi z modelu. Łódkę raz się dotyka, a raz krótko popycha.
      const go = async ([kind,index,way], push) => {
        if (kind==="boat" && (push || way!==await look(i => lock.ships[i].dir,index))) await drag("boat",index,way*42);
        else await tap(kind,index);
        await wait(kind==="valve" ? await look(i => lock.walls[i].valve,index) ? 3500 : 0 : kind==="gate" ? 400 : 900);
      };
      // Gest na rzece: kamień z brzegu, przesunięty albo stuknięty i dotknięcie zastawki. Palec też tu drży.
      const steer = async (kind, spots = []) => {
        const [from,to] = await look(([kind,spots]) => {
          const box = canvas.getBoundingClientRect(), cell = ([b,col,row]) => position({b,col,row});
          const route = kind==="shutter" ? [shutterPos()] : kind==="put" ? [sourcePos(),cell(spots[0])] : spots.map(cell);
          return route.map(p => [box.x+p.x,box.y+p.y]);
        },[kind,spots]);
        await finger("touchStart",from);
        if (to) for (let i=1; i<=4; i++) { await finger("touchMove",[from[0]+(to[0]-from[0])*i/4,from[1]+(to[1]-from[1])*i/4]); await wait(100); }
        else { await finger("touchMove",[from[0]+7,from[1]+7]); await wait(100); }
        await finger("touchEnd");
        await wait(100);
      };
      const stream = () => look(() => ({level,won,moves,mistakes,flood:river.flood,dry:river.dry,shutter:river.shutter,sheep:+river.escape.toFixed(2),rocks:river.rocks.map(s => [s.b,s.col,s.row].join("")).sort()}));
      const start = () => JSON.parse(events.actions.findLast(a => a.action==="level_start").detail);
      const at = () => look(() => ({level,won,zones:lock.ships.map(s => s.zone),heights:lock.heights.map(h => +h.toFixed(2)),marks:+(lock.tank*lock.n).toFixed(2),moves,mistakes,
        open:lock.walls.findIndex(w => w.open),wheel:lock.walls.findIndex(w => w.valve)}));
      const said = text => events.speaks.filter(s => s.text===text).length;
      const logged = name => events.actions.filter(a => a.action===name).length;
      const badge = async () => (await page.textContent("#btnHint")).trim();
      const pick = async n => { await page.click("#btnLevels"); await page.click(`#levels [data-level="${n}"]`); await wait(100); };
      // Obwódka pulsuje i na chwilę chowa się za uchwytem, więc patrzymy przez kilka klatek.
      const ring = async (kind, index, frames=6) => {
        let most = 0;
        for (let i=0; i<frames; i++) {
          if (i) await wait(100);
          most = Math.max(most,await look(([[x,y],color]) => {
            const box = canvas.getBoundingClientRect();
            return ringShare([x-box.x,y-box.y],[23,35],color);
          },[await spot(kind,index),RING]));
        }
        return most;
      };
      // Powierzchnia wody w zbiorniku odczytana z ekranu, w kreskach od dna.
      const gauge = () => look(() => {
        const {x,y,w,h} = queueScene().tank, n = canvas.width/W, {data} = ctx.getImageData((x+w-16)*n,y*n,1,h*n);
        for (let i=0; i<h*n; i++) if (data[4*i+2]-data[4*i]>90) return +((h-i/n)/h*3.35-.35).toFixed(2);
        return 0;
      });
      await wait(100);
      await scenario({page,events,look,wait,finger,spot,tap,hold,drag,go,steer,stream,start,at,said,logged,badge,pick,ring,gauge});
      assert(!events.pageErrors.length,"Błąd gry: "+events.pageErrors);
      return JSON.parse(persistedState.raw);
    } finally { await ctx.close(); }
  }

  // Cała trasa: jedna nowa rzecz naraz, potrzebna na każdej planszy swojego rozdziału, i żadna dawna plansza nie zginęła.
  let seed = 7;
  const random = () => (seed = (seed*1664525+1013904223)%2**32)/2**32;
  const curve = () => play({},async ({look}) => {
    const {CHAPTERS,...boards} = await look(() => ({TUGS,QUEUE,RIVERS,CHAPTERS})), {TUGS,QUEUE,RIVERS} = boards, wrong = [];
    const chapters = CHAPTERS.map(([,ids]) => ids), path = chapters.flat(), board = id => QUEUE[id] || RIVERS[id] || TUGS[id];
    assert([...path].sort((a,b) => a-b).join()===ALL.join(),"Na trasie brakuje dawnej planszy albo nowa ma zajęty numer: "+path);
    const needs = new Map(path.map(id => [id,skills(id,boards)])), met = new Set();
    gentleCurve(assert,"Rzeka i śluza",chapters,{uses:id => needs.get(id),effort:id => board(id).practice ? undefined : effort(id,boards),fewer:FEWER});
    for (const ids of chapters) {
      const [fresh] = needs.get(ids[0]).filter(thing => !met.has(thing));
      if (!fresh) wrong.push(`rozdział od planszy ${ids[0]} nie wprowadza niczego nowego`);
      for (const id of ids) {
        if (fresh && !needs.get(id).includes(fresh)) wrong.push(`${id} daje się przejść bez tego, czego uczy jej rozdział: ${fresh}`);
        needs.get(id).forEach(thing => met.add(thing));
      }
    }
    for (const [first,...rest] of chapters) if (rest.some(id => effort(id,boards)<effort(first,boards))) wrong.push(`rozdział nie zaczyna się od swojej najkrótszej planszy, tylko od ${first}`);
    const twins = new Map();
    let blind = 0;
    for (const id of path) {
      const {practice, goal, invite, ...rules} = board(id), river = RIVERS[id], lock = QUEUE[id] || !river && TUGS[id], opening = chapters.some(([first]) => first===id);
      const key = JSON.stringify(lock && !lock.ships ? {...rules,left:lock.left.length,right:lock.right.length,wide:/b/.test(JSON.stringify(rules))} : rules);
      if (twins.has(key)) wrong.push(`${id} jest powtórką ${twins.get(key)}`);
      twins.set(key,id);
      let lucky;
      if (lock) {
        const {solve,alone,luck,least,boats} = lockModel(lock), {tank = Infinity} = lock;
        if (practice ? least>1 || tank<least+2 || !solve(tank,alone) : least!==tank) wrong.push(`${id}: ${tank} kresek w zbiorniku, a trzeba ${least}`);
        if (!practice && boats.length>1 && solve(tank,alone) && !opening) wrong.push(id+": da się przeprawiać po jednej łódce");
        lucky = practice ? 1 : luck(tank,300,random);
        const limit = boats.length<2 ? .34 : opening ? .2 : .08;
        if (!practice && lucky>limit) wrong.push(`${id}: losowe stukanie wygrywa ${Math.round(lucky*100)} razy na 100`);
      } else {
        lucky = practice ? 1 : riverModel(river).luck(10,300,random);
        if (practice ? riverModel(river).solve().length>2 : lucky>.45) wrong.push(`${id}: losowe gesty wygrywają ${Math.round(lucky*100)} razy na 100, a plansza ${practice ? "nie jest" : "jest"} oceniana`);
      }
      blind += lucky;
    }
    if (blind>=path.length/2) wrong.push(`kto stuka na ślepo, zalicza ${blind.toFixed(1)} z ${path.length} plansz`);
    assert(!wrong.length,wrong.join("; "));
  });

  // Plansze idą jedna po drugiej w kolejności trasy. Zapis ma zaliczone wszystko poza nimi.
  const without = (...ids) => ({lang:"pl",missionIdx:0,done:ALL.filter(n => !ids.includes(n))});
  async function next(id, {look,start,page}) {
    const {step,practice} = await look(id => ({step:PATH.indexOf(id)+1,practice:!!(QUEUE[id] || RIVERS[id] || TUGS[id]).practice}),id), log = start();
    assert(await look(() => level)===id && log.level===id && log.step===step && log.practice===practice && log.scored===!practice,`Po kolei powinna być plansza ${id}, krok ${step}, a dziennik ma `+JSON.stringify(log));
    assert((await page.textContent("#btnLevels")).trim()===`${step}/${ALL.length}`,`Na planszy ${id} przycisk pokazuje inny krok niż dziennik`);
  }
  const route = (ids, viewport) => play({viewport,state:without(...ids)},async game => {
    const {page,events,look,wait,go,at,said} = game;
    for (const id of (await look(() => PATH)).filter(id => ids.includes(id))) {
      await next(id,game);
      const {solve,least} = lockModel(await look(id => QUEUE[id],id)), path = solve(least);
      for (const [i,move] of path.entries()) await go(move,i%2);
      const end = await at(), used = await look(() => Math.round((lock.capacity-lock.tank)*lock.n)), win = events.levels.at(-1);
      assert(end.won && used===least,`Plansza ${id}: droga z modelu nie wygrywa albo zużywa ${used} zamiast ${least}: `+JSON.stringify({end,path:path.join(" ")}));
      assert(win.level===id && win.success && !win.mistakes && win.moves===path.length,`Plansza ${id}: zły wpis wygranej `+JSON.stringify(win));
      await page.click("#btnNext");
      await wait(100);
    }
    assert(said(SAY.goal)===1,`Ten sam cel na kolejnych planszach padł ${said(SAY.goal)} razy zamiast raz`);
  });

  // Rzeka palcem, gest po geście z modelu. O tym, że woda płynie dobrze, decyduje gra. Na końcu trasy rzeka napełnia śluzę.
  const streams = (ids, viewport) => play({viewport,state:without(...ids)},async game => {
    const {page,events,look,wait,go,steer,stream,said} = game;
    for (const id of (await look(() => PATH)).filter(id => ids.includes(id))) {
      await next(id,game);
      const {board,tug} = await look(id => ({board:RIVERS[id],tug:TUGS[id]}),id), before = await stream(), quiet = events.actions.filter(a => a.action==="mistake").length;
      // Dotknięcie tam, gdzie na innych planszach jest zastawka albo stos kamieni, nic tu nie robi.
      if (board.shutter===undefined) await steer("shutter");
      if (!board.stones) await steer("put",[[1,1,1]]);
      assert(JSON.stringify(await stream())===JSON.stringify(before),`Plansza ${id}: działa coś, czego nie widać `+JSON.stringify(await stream()));
      const path = riverModel(board).solve();
      for (const [kind,spots] of path) await steer(kind,spots);
      for (let t=0; t<15_000 && !await look(() => won || phase==="lock"); t+=500) await wait(500);
      if (tug) for (const [i,move] of lockModel(tug).solve(tug.tank).entries()) await go(move,i%2);
      const end = await look(() => ({won,moves,mistakes,ready:river.ready,q:river.q,pond:river.pond})), win = events.levels.at(-1);
      assert(end.won && win.level===id && win.success && !win.mistakes,`Plansza ${id}: gesty z modelu nie wygrywają `+JSON.stringify({end,path,win}));
      assert(events.actions.filter(a => a.action==="mistake").length===quiet,`Plansza ${id}: dobra droga liczy się jako pomyłka`);
      await page.click("#btnNext");
      await wait(100);
    }
    assert(new Set(events.speaks.map(s => s.text)).size>1 && !said(await look(() => LINES.pl.flood)),"Zalana na starcie łąka to nie pomyłka dziecka");
  });

  // Co widać na planszach, które pokazują nową rzecz: zaproszenie do pierwszego gestu, powódź, porwany kamień, zastawka i podpowiedzi.
  const shows = () => play({state:without(...range(44,51))},async ({page,look,wait,steer,stream,said,logged,badge,pick}) => {
    const line = key => look(key => LINES.pl[key],key), heard = async key => said(await line(key));
    const glow = async place => {
      let most = 0;
      for (let i=0; i<6; i++) {
        await wait(100);
        most = Math.max(most,await look(([place,color]) => { const {x,y} = place==="pile" ? sourcePos() : shutterPos(); return ringShare([x,y],[23,35],color); },[place,RING]));
      }
      return most;
    };
    // Pierwszy kamień: stos zaprasza, a kamień w górnym ramieniu zabiera młynowi wodę.
    await pick(44);
    assert(await glow("pile")>.5,"Stos kamieni nie zaprasza do pierwszego gestu");
    const calm = await look(() => river.q[0]);
    await steer("put",[[0,1,0]]);
    await wait(2500);
    assert(await look(() => river.q[0])<calm-.05 && !(await stream()).won && !await glow("pile"),"Kamień w górnym ramieniu powinien zabrać młynowi wodę, a zaproszenie zniknąć");
    await steer("move",[[0,1,0],[1,2,1]]);
    await wait(4500);
    assert((await stream()).won,"Przesunięcie kamienia do dolnego ramienia powinno rozkręcić młyn");

    // Tama zalewa łąkę od pierwszej chwili. Podpowiedź mówi, czego szukać, i nic nie robi sama.
    await pick(45);
    const wet = await stream();
    assert(wet.flood && wet.sheep===1 && !wet.mistakes && !await heard("flood"),"Gotowa tama powinna zalewać łąkę od startu, bez pomyłki dziecka: "+JSON.stringify(wet));
    await page.click("#btnHint");
    assert(await heard("gap")===1 && await badge()==="💡1" && JSON.stringify((await stream()).rocks)===JSON.stringify(wet.rocks),"Podpowiedź przy powodzi ma mówić o przejściu dla wody");
    await steer("take",[[1,1,1]]);
    await wait(2000);
    const saved = await stream();
    assert(!saved.flood && saved.sheep<.6,"Po wyjęciu kamienia woda powinna opaść, a owce wrócić: "+JSON.stringify(saved));

    // Bystrze: kamień z dala od głazu odpływa na brzeg, a przy głazie zostaje, także gdy głaz stoi w środku nurtu.
    for (const [id,loose,held,kept] of [[46,[1,3,0],[1,0,1],["101","112"]],[47,[1,0,0],[1,2,2],["122"]]]) {
      await pick(id);
      const before = await stream();
      await steer("put",[loose]);
      await wait(300);
      const placed = await stream();
      await wait(2000);
      const swept = await stream();
      assert(placed.rocks.length===before.rocks.length+1 && swept.rocks.join()===before.rocks.join() && swept.mistakes===1,`Plansza ${id}: nurt powinien porwać kamień z dala od głazu `+JSON.stringify({placed,swept}));
      await steer("put",[held]);
      await wait(2000);
      assert((await stream()).rocks.join()===kept.join(),`Plansza ${id}: kamień oparty o głaz powinien zostać `+JSON.stringify(await stream()));
    }
    await steer("put",[[1,2,1]]);
    assert((await stream()).rocks.length===1,"Kamień nie może leżeć na głazie");
    assert(await heard("current")>0,"Po porwaniu kamienia nikt nie mówi, co się stało");

    // Ryby bez wody od startu, a zastawka ma trzy ustawienia i sama prosi o pierwsze dotknięcie.
    await pick(48);
    const dry = await stream();
    assert(dry.dry && !dry.mistakes && !await heard("dry"),"Ryby powinny czekać na wodę od startu: "+JSON.stringify(dry));
    await pick(49);
    assert(await glow("shutter")>.3,"Zastawka nie zaprasza do pierwszego dotknięcia");
    const open = [];
    for (let i=0; i<2; i++) { await steer("shutter"); await wait(1500); open.push(await look(() => river.q.map((q,b) => q>=river.board.need[b]).join())); }
    assert(open.join(" ")==="true,false true,true" && !await glow("shutter"),"Zastawka otwarta zabiera wodę tartakowi, a w połowie starcza dla obu kół: "+open);
    await pick(50);
    const shut = await stream();
    await page.click("#btnHint");
    assert(await heard("balance")===1 && await glow("shutter")>.3 && JSON.stringify(await stream())===JSON.stringify(shut),"Podpowiedź ma wskazać zastawkę i nic nie zrobić sama");
    assert(logged("hint")===2,"Podpowiedzi na rzece liczą się inaczej niż w śluzie");
  });

  // Zapas holownika ma te same kreski co zbiornik kolejki, a pusty zaczyna planszę od nowa tak samo.
  const tugTank = () => play({state:without(5)},async ({look,wait,finger,go,at,said,logged}) => {
    const blue = () => look(() => {
      const n = canvas.width/W, {data} = ctx.getImageData((W/2-37)*n,13*n,71*n,1);
      let last = 0;
      for (let i=0; i<71*n; i++) if (data[4*i+2]>200 && data[4*i]<60) last = i;
      return +(last/n/(72/3.35)-.35).toFixed(2);
    });
    const full = await blue();
    for (const i of [0,0,1,1]) await go(["valve",i]);
    const spent = await blue();
    for (const move of [["valve",0],["valve",0],["gate",0],["boat",0,1],["gate",0],["valve",1]]) await go(move);
    const end = await at();
    assert(full>.7 && full<1.2 && Math.abs(spent)<.2 && !end.won && end.zones[0]===1 && said(SAY.empty)===1,"Napełnienie bez statku powinno zabrać jedyną kreskę: "+JSON.stringify({full,spent,end,said:said(SAY.empty)}));
    const [x,y] = await look(() => { const box = canvas.getBoundingClientRect(); return [box.x+W/2,box.y+23]; });
    await finger("touchStart",[x,y]); await wait(100); await finger("touchEnd"); await wait(100);
    assert(logged("reset")===1 && await blue()===full,"Dotknięcie pustego zbiornika powinno zacząć planszę od nowa");
    const tug = await look(() => TUGS[5]);
    for (const move of lockModel(tug).solve(1)) await go(move);
    assert((await at()).won,"Jedna kreska powinna wystarczyć holownikowi");
  });

  // Pierwsza ciasna plansza po jednej łódce: woda się kończy, a po ↺ widać ślad poprzedniej próby.
  const oneByOne = () => play({state:without(21)},async ({look,wait,tap,go,at,said,logged,spot,gauge}) => {
    const {solve,alone} = lockModel(await look(() => QUEUE[21])), inTank = () => look(() => {
      const {x,y,w,h} = queueScene().tank;
      return [x+12,y+h-(h/3.35),w-30,h/3.35*.55];
    });
    await look(box => remember(box,"fresh"),await inTank());
    const full = await gauge();
    for (const move of solve(2,alone)) {
      await go(move);
      if (said(SAY.empty)) break;
    }
    const lost = await at(), dry = await gauge();
    assert(!lost.won && lost.zones.includes(0) && said(SAY.empty)===1,"Po jednej łódce powinno zabraknąć wody: "+JSON.stringify({lost,empty:said(SAY.empty)}));
    assert(full>.8 && full<1.2 && Math.abs(dry)<.2,`Na ekranie zbiornik ma mieć jedną kreskę, a potem nic: ${full} → ${dry}`);
    const [x,y] = await spot("tank"), sign = await look(([x,y,color]) => {
      const box = canvas.getBoundingClientRect();
      return ringShare([x-box.x,y-box.y],[20,29],color);
    },[x,y,RED]);
    assert(sign>.8,"Na pustym zbiorniku nie widać znaku „od nowa”: "+sign);
    const clean = await look(box => motion(box,"fresh").changed,await inTank());
    await tap("tank");
    const again = await at(), trace = await look(box => motion(box,"fresh").changed,await inTank());
    assert(logged("reset")===1 && again.marks===1.35 && again.moves===0 && Math.abs(await gauge()-full)<.1,"Dotknięcie pustego zbiornika powinno zacząć planszę od nowa: "+JSON.stringify(again));
    assert(trace>.03 && trace<clean,`Po nowej próbie nie widać, kto płynął na tej kresce: ${trace}`);
    for (const move of solve(1)) await go(move);
    assert((await at()).won,"Dwie naraz powinny wystarczyć");
    await tap("tank");
    await wait(100);
    assert(logged("reset")===1,"Zbiornik po wygranej nie jest przyciskiem");
  });

  // Zapisy z dawnych wersji: zaliczone zostaje zaliczone, zużyta podpowiedź zużyta, a gra otwiera pierwszy brak na nowej trasie.
  async function oldSaves() {
    const old = {lang:"pl",missionIdx:9,done:[1,2,3,4,5,6,7,8,9,10],hints:{"5":2,"6":1},hintsAtWin:{"5":1}};
    const save = await play({state:old},async ({page,look,wait,pick,badge,go,at}) => {
      const label = (await page.textContent("#btnLevels")).trim(), {level} = await at(), path = await look(() => PATH);
      assert(level===17 && label===`5/${ALL.length}`,`Stary zapis powinien otworzyć pierwszą kolejkę jako krok 5, a otwiera ${level} jako ${label}`);
      await page.click("#btnLevels");
      const list = await page.locator("#levels button").evaluateAll(all => all.map(b => [+b.dataset.level,b.classList.contains("passed"),b.textContent]));
      assert(list.map(([n]) => n).join()===[...path,16].join() && list.filter(([,passed]) => passed).map(([n]) => n).sort((a,b) => a-b).join()===old.done.join(),
        "Lista plansz ma złą kolejność albo zgubiła zaliczone: "+JSON.stringify(list));
      assert(list.slice(0,-1).every(([,,text],i) => +text===i+1),"Numery na liście to nie kroki trasy: "+JSON.stringify(list));
      await page.click("#btnPickerClose");
      for (const [n,left] of [[5,0],[6,1],[17,2]]) {
        await pick(n);
        assert(await badge()==="💡"+left,`Na planszy ${n} powinno zostać podpowiedzi: ${left}, jest ${await badge()}`);
      }
      for (const move of lockModel(await look(() => QUEUE[17])).solve(1)) await go(move,true);
      await page.click("#btnNext");
      assert((await at()).level===18,"Po pierwszej kolejce powinna być druga");
    });
    const extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
    assert(!extra.length && save.done.join()===[...old.done,17].join() && save.hints[5]===2 && save.hints[6]===1 && save.hintsAtWin[5]===1,
      "Zapis zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    await play({state:{...save,missionIdx:8}},async ({look}) => {
      assert(await look(() => level)===9 && await look(() => store.done.length)===11,"Powtórka wybrana z listy nie przetrwała wyjścia z gry: "+await look(() => level));
    });
    // Dziecko w środku dawnej trasy i po całej dawnej trasie: czeka najniższa nowa plansza, a wszystkie dawne są nadal na liście i zaliczone.
    for (const [done,opens,after] of [[[1,2,3,17,18,19,20,4,5,6,21],41,42],[FORMER,41,42],[[...FORMER,41,42,43,52],44,45]]) {
      const kept = await play({state:{lang:"pl",missionIdx:20,done,hints:{"21":2}}},async ({page,look,badge,pick}) => {
        const order = await look(() => [level,course.next(level)]);
        assert(order.join()===[opens,after].join(),`Zapis z ${done.length} planszami prowadzi przez ${order} zamiast ${[opens,after]}`);
        assert(await page.textContent("#btnLevels")===`${await look(() => PATH.indexOf(level)+1)}/${ALL.length}`,"Zły krok po otwarciu starego zapisu");
        await pick(21);
        assert(await badge()==="💡0" && await look(() => level)===21,"Dawna plansza albo jej zużyte podpowiedzi zginęły");
      });
      assert(kept.done.join()===done.join() && kept.hints[21]===2,"Stary zapis zgubił zaliczone plansze: "+JSON.stringify(kept));
    }
    // Po całej trasie gra wraca tam, gdzie dziecko skończyło, także na najnowszej planszy.
    const all = await play({state:without()},async ({pick}) => pick(47));
    await play({state:all},async ({look}) => assert(await look(() => level)===47,`Po całej trasie gra otwiera ${await look(() => level)} zamiast ostatnio wybranej 47`));
  }

  // Podpowiedź wskazuje jedną rzecz i nic nie robi sama. Gdy wody już nie starczy, nie zużywa się na darmo.
  async function hints() {
    const state = without(22);
    const save = await play({state},async ({page,events,at,tap,go,wait,ring,badge,said,logged}) => {
      const start = JSON.stringify(await at());
      assert(await ring("gate",0)===0,"Obwódka na bramie przed prośbą o pomoc");
      await page.click("#btnHint");
      await wait(100);
      const shown = await ring("gate",0), other = await ring("gate",1);
      assert(shown>.1 && !other && await badge()==="💡1",`Podpowiedź powinna wskazać dolną bramę: ${shown} i ${other}, ${await badge()}`);
      await page.click("#btnHint");
      await wait(100);
      await page.click("#btnHint");
      await wait(100);
      assert(await badge()==="💡0" && logged("hint")===2 && logged("hint_blocked")===1 && JSON.stringify(await at())===start,"Podpowiedź zrobiła ruch za dziecko albo przekroczyła limit");
      await page.click("#btnReset");
      assert(await badge()==="💡0","Reset oddał podpowiedzi");
    });
    assert(save.hints[22]===2,"Zapis nie pamięta zużytych podpowiedzi");
    await play({state:without(24)},async ({page,go,at,wait,badge,said,logged}) => {
      await go(["valve",1]);
      await go(["valve",1]);
      assert((await at()).marks<1 && !said(SAY.empty),"Na górze ktoś jeszcze może popłynąć, więc za wcześnie na koniec");
      await page.click("#btnHint");
      await wait(100);
      assert(said(SAY.empty)===1 && await badge()==="💡2" && !logged("hint"),"Bez wody podpowiedź powinna poradzić nową próbę i zostać na później");
    });
  }

  // Palcem: zamknięta brama, pełna komora, wycofanie, rezygnacja w pół drogi i brama dotknięta za wcześnie.
  const gestures = () => play({state:without(26)},async ({page,events,look,wait,finger,tap,hold,drag,go,at,ring,said}) => {
    const boat = i => look(i => { const s = lock.ships[i]; return {x:s.at.x,nose:s.at.x+s.half,wall:wallX(0)-12,travel:s.travel}; },i);
    const rest = await boat(0), tones = await look(() => window.tones);
    await hold("boat",0,120);
    const pushed = await boat(0);
    assert(pushed.x>rest.x+2 && pushed.nose<=pushed.wall+1,"Łódka ciągnięta w zamkniętą bramę ma podpłynąć i stanąć przed nią: "+JSON.stringify({rest,pushed}));
    await finger("touchEnd");
    await wait(200);
    assert(await ring("gate",0)>.1 && await look(() => window.tones)>tones,"Zamknięta brama nie odpowiada na łódkę");
    await wait(800);
    assert(Math.abs((await boat(0)).x-rest.x)<2 && (await at()).zones.join()==="0,0,0","Łódka powinna wrócić na miejsce");

    await go(["gate",0]);
    // Rezygnacja w pół drogi: telefon przerwał gest albo palec wrócił do łódki.
    const before = await at();
    for (const quit of ["touchCancel","touchEnd"]) {
      const [x,y] = await hold("boat",0,60);
      if (quit==="touchEnd") await finger("touchMove",[x+4,y]);
      await finger(quit);
      await wait(900);
      const after = await at();
      assert(after.zones.join()==="0,0,0" && after.moves===before.moves,`Łódka popłynęła mimo rezygnacji (${quit}): `+JSON.stringify(after));
    }

    // Druga rusza zaraz za pierwszą, trzecia się nie mieści.
    await drag("boat",0,60);
    await tap("boat",1);
    await wait(1000);
    await drag("boat",2,60);
    await wait(900);
    const crowd = await at();
    assert(crowd.zones.join()==="1,1,0" && said(SAY.full)===1 && crowd.mistakes===1,"W komorze mieszczą się dwie małe łódki: "+JSON.stringify(crowd));
    const seats = await look(() => lock.ships.slice(0,2).map(s => s.at.x));
    assert(Math.abs(seats[0]-seats[1])>40,"Dwie łódki stoją na jednym miejscu: "+seats);
    await drag("boat",1,-60);
    await wait(900);
    await tap("boat",2);
    await tap("gate",0);
    assert((await at()).open===0,"Brama nie może się zamknąć na płynącej łódce");
    await wait(1200);
    const swapped = await at();
    assert(swapped.zones.join()==="1,0,1" && swapped.open===-1,"Łódkę można wycofać, a brama dotknięta w czasie przeprawy zamyka się po niej: "+JSON.stringify(swapped));

    // Woda unosi obie łódki na oczach dziecka, a obrót telefonu niczego nie gubi.
    const low = await look(() => lock.ships[0].at.y);
    await tap("valve",1);
    await wait(1200);
    const half = await look(() => lock.ships[0].at.y);
    await page.setViewportSize(WIDE);
    await wait(2800);
    const full = await at(), top = await look(() => [lock.ships[0].at.y,waterLevelToY(1)]);
    assert(half<low-60 && full.zones.join()==="1,0,1" && full.heights[1]===1 && Math.abs(top[0]-top[1])<2,"Woda nie niesie łódek albo obrót zgubił planszę: "+JSON.stringify({low,half,full,top}));
    await go(["gate",1]);
    await tap("boat",0);
    await wait(200);
    await page.setViewportSize(TALL);
    await wait(100);
    const sail = await look(() => { const s = lock.ships[0], from = seatX(1,s.seat); return {travel:s.travel,x:s.at.x,due:from+(queueBerth(s,2).x-from)*s.travel}; });
    assert(sail.travel>.2 && Math.abs(sail.x-sail.due)<3,"Obrót w pół przeprawy wytrącił łódkę z drogi: "+JSON.stringify(sail));
  });

  // Dawny statek też płynie za palcem, ale tylko przez otwartą bramę.
  const formerBoat = () => play({state:{missionIdx:1,done:[1]}},async ({events,go,drag,wait,at,pick}) => {
    await pick(2);
    await go(["valve",1]);
    await go(["valve",1]);
    await drag("boat",0,110);
    await wait(900);
    assert((await at()).zones[0]===1 && !events.levels.length,"Statek przepłynął przez zamkniętą bramę");
    await go(["gate",1]);
    await drag("boat",0,110);
    await wait(900);
    assert(events.levels.at(-1)?.level===2,"Statek z planszy 2 nie popłynął za palcem: "+JSON.stringify(await at()));
  });

  // Zapomniana dolna brama: widać prąd do rzeki, zbiornik się opróżnia, a brama prosi o zamknięcie.
  const leak = () => play({viewport:WIDE,state:without(24)},async ({look,wait,tap,go,ring,gauge,said}) => {
    await go(["gate",0]);
    await go(["boat",0,1],true);
    const passage = await look(() => [wallX(0)-15,waterLevelToY(0)+8,30,H-84-waterLevelToY(0)]);
    const stream = async () => {
      let most = 0, way = 0;
      for (let i=0; i<6; i++) {
        await look(box => remember(box,"water"),passage);
        await wait(100);
        const {changed,shift} = await look(box => motion(box,"water"),passage);
        most = Math.max(most,changed);
        if (changed>.02) way += shift;
      }
      return {most,way};
    };
    const calm = await stream(), full = await gauge();
    await tap("valve",1);
    const early = await ring("gate",0,1), running = await stream(), late = await ring("gate",0), left = await gauge();
    assert(calm.most<.02 && running.most>.02 && running.way<0 && !early && late>.1 && left<full-.4,"Nie widać, którędy ucieka woda: "+JSON.stringify({calm,running,early,late,full,left}));
    await wait(6000);
    assert(await gauge()<.05 && said(SAY.empty)===1,"Zbiornik powinien się opróżnić i raz to powiedzieć: "+await gauge());
  });

  // Dwa otwarte koła to przelot ze zbiornika do rzeki. O zakręcenie prosi to, które zostało otwarte.
  const twoWheels = () => play({state:without(26)},async ({page,look,tap,wait,ring,gauge,at,said}) => {
    await tap("valve",1);
    await wait(3500);
    const full = await gauge();
    await tap("valve",0);
    const early = await ring("valve",1,1);
    await wait(900);
    const late = await ring("valve",1), other = await ring("valve",0), left = await gauge();
    assert(!early && late>.1 && !other && left<full-.3,"Zapomniane koło nie pokazuje, że przez nie ucieka woda: "+JSON.stringify({early,late,other,full,left}));
    await page.click("#btnHint");
    assert(said(await look(() => LINES.pl.leak))===1 && !said(SAY.empty),"Przy dwóch otwartych kołach podpowiedź ma mówić o ucieczce wody");
    await tap("valve",1);
    await wait(3500);
    const {marks,heights} = await at(), after = await ring("valve",1);
    assert(!after && marks>.3 && !heights[1],"Zakręcenie koła powinno zatrzymać ucieczkę: "+JSON.stringify({after,marks,heights}));
  });

  // Stukanie we wszystko po kolei, w kółko: otwarte naraz koła i bramy wypuszczają cały zapas.
  const blindLoop = id => play({state:without(id)},async ({look,go,tap,wait,at,said}) => {
    const n = await look(() => lock.n), over = async () => said(SAY.empty)>0 || (await at()).won;
    for (let i=0; i<30 && !await over(); i++) {
      await go(["valve",i%(n+1)]);
      await go(["gate",i%(n+1)]);
      for (const j of await look(() => lock.ships.filter(s => !s.arrived).map(s => s.id))) { await tap("boat",j); await wait(900); }
    }
    const end = await at();
    assert(!end.won && said(SAY.empty)===1,`Plansza ${id}: ślepe stukanie po kolei wygrywa albo gra bez końca `+JSON.stringify(end));
  });

  // Każda plansza na każdym ekranie: łódki w kadrze, nic się nie nakłada, w każdą da się trafić palcem.
  const layout = () => play({},async ({page,look,wait}) => {
    const wrong = [];
    for (const viewport of [TALL,NARROW,WIDE]) {
      await page.setViewportSize(viewport);
      await wait(200);
      wrong.push(...await look(ids => ids.flatMap(id => {
        load(id);
        const {tank,walls,high,scale} = queueScene(), {n,ships} = lock, bad = [], line = Array.from({length:81},(_,i) => i-40);
        for (const s of ships) {
          const {x,y,scale:own} = s.at, half = s.half*own;
          if (x-half<-1 || x+half>W+1 || y-58*own*scale<0) bad.push(`łódka ${s.id} poza ekranem`);
          const mine = p => pick(p)?.index===s.id && pick(p).kind==="boat", wide = line.filter(d => mine({x:x+d,y:y-6})).length, tall = line.filter(d => mine({x,y:y-6+d})).length;
          if (Math.min(wide,tall)<44) bad.push(`w łódkę ${s.id} trudno trafić palcem: ${wide}×${tall}`);
          for (const o of ships) if (o.id>s.id && Math.abs(o.at.y-y)<30 && Math.abs(o.at.x-x)<(half+o.half*o.at.scale)*.8) bad.push(`łódki ${s.id} i ${o.id} na sobie`);
        }
        if (walls.some((x,i) => i && x-walls[i-1]<100) || walls[0]<28 || walls[n]>W-28) bad.push("koła zbyt blisko siebie");
        if (tank.x<walls[n-1]+23 || tank.x+tank.w>walls[n]-23) bad.push("zbiornik pod uchwytem bramy");
        // Najwyższy żagiel przy pełnej komorze nie wchodzi pod zbiornik.
        if (H>W ? tank.y+tank.h>high-57*scale : tank.x<seatX(n,1)+28*scale) bad.push("żagiel zasłonięty zbiornikiem");
        return bad.map(text => `${W}×${H}, plansza ${id}: ${text}`);
      }),BOARDS));
      // Rzeka: w każde miejsce na kamień, w stos i w zastawkę da się trafić palcem.
      wrong.push(...await look(() => Object.keys(RIVERS).map(Number).filter(id => id!==16).flatMap(id => {
        load(id);
        const spots = [0,1].flatMap(b => [0,1,2,3].flatMap(col => (b ? [0,1,2] : [0,1]).map(row => ({b,col,row})))), bad = [];
        const tools = [...hasStones() ? [sourcePos()] : [],...hasShutter() ? [shutterPos()] : []];
        for (const c of spots) {
          const p = position(c), found = cellAt(p);
          if (!found || !sameCell(c,found) || p.x<22 || p.x>W-22 || p.y<22 || p.y>H-18) bad.push(`miejsce ${Object.values(c)} poza zasięgiem palca`);
          if (tools.some(t => Math.abs(t.x-p.x)<44 && Math.abs(t.y-p.y)<44)) bad.push(`miejsce ${Object.values(c)} pod przyciskiem`);
        }
        if (tools.some(t => t.x<31 || t.y<26 || t.y>H-30)) bad.push("stos albo zastawka poza ekranem");
        return bad.map(text => `${W}×${H}, plansza ${id}: ${text}`);
      })));
      // Lista rozdziałów: duże przyciski, przewijanie do samego końca i ✕ poza planszami.
      await page.click("#btnLevels");
      wrong.push(...await look(() => {
        const list = $("levels"), close = $("btnPickerClose").getBoundingClientRect(), bad = [], buttons = [...list.querySelectorAll("button")];
        for (const button of [buttons[0],buttons.at(-1)]) {
          button.scrollIntoView({block:"center"});
          const b = button.getBoundingClientRect(), hit = document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
          if (hit!==button || b.bottom>innerHeight || b.x<68 && b.y<56) bad.push(`przycisku ${button.textContent} nie widać albo nie da się dotknąć`);
          if (b.top<close.bottom && b.right>close.left) bad.push("✕ zasłania listę plansz");
        }
        for (const b of buttons.map(b => b.getBoundingClientRect())) if (Math.min(b.width,b.height)<44) { bad.push(`za małe przyciski na liście: ${b.width}×${b.height}`); break; }
        return bad.map(text => `${innerWidth}×${innerHeight}: ${text}`);
      }));
      await page.click("#btnPickerClose");
    }
    assert(!wrong.length,wrong.join("; "));
  });

  await play({state:{done:[1,2,3,4]}},async ({page,look}) => {
    const now = await look(() => level);
    await page.click("#btnLevels");
    const boards = (await page.locator("#levels button").allTextContents()).filter(text => /\d/.test(text)).length;
    assert(now===17 && boards===ALL.length,`Po czterech pierwszych planszach powinna czekać kolejka przy śluzie, a na liście ${ALL.length} plansz. Jest plansza ${now} z ${boards}`);
  });
  const jobs = [
    () => route([...range(35,43),52,...range(17,20)],TALL), () => route(range(29,34),NARROW), () => route(range(21,28),WIDE),
    () => streams([...range(9,11),...range(44,48)],TALL), () => streams([12,13,14,15,49,50,51],NARROW),
    curve, shows, tugTank, oneByOne, oldSaves, hints, gestures, formerBoat, leak, twoWheels, ...[22,37,41,42,43,52].map(id => () => blindLoop(id)), layout,
  ];
  const problems = [];
  await Promise.all(Array.from({length:5}, async () => {
    for (let job; (job = jobs.shift());) {
      try { await job(); } catch (error) { problems.push(String(error.message).split("\nCall log")[0]); }
    }
  }));
  assert(!problems.length,"\n  "+problems.sort().join("\n  "));
  return ALL.length+" plansz po jednej nowej rzeczy, kolejka łódek i rzeka wygrane palcem, wyciek, gesty, podpowiedzi, stare zapisy i układ w 3 rozmiarach";
}
