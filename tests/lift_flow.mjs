// „Winda”: łagodna krzywa, plansze prawdziwym dotykiem, zasady, tajemnica numerów, prąd, podpowiedzi i wznowienie.
// Zwykły przebieg gra dziewięć pierwszych plansz, pierwszą, środkową i ostatnią z każdego domu oraz dodane i poluzowane.
// LIFT_ALL=1 gra wszystkie, LIFT_PART=power,bulb uruchamia tylko wybrane części.
import fs from "node:fs";
import vm from "node:vm";
import {gentleCurve} from "./curve.mjs";

const GAME = new URL("../kids-library/games/winda-i-pietra/", import.meta.url);
const WAKE = 20_000;

// Niezależny model: pasażer czeka (0), jedzie (1) albo jest u siebie (2).
const HOUSES = JSON.parse(JSON.stringify(vm.runInNewContext(fs.readFileSync(new URL("boards.js",GAME),"utf8")+";HOUSES")));
function guest(text,start) {
  const [, from, card] = text.match(/^(?:(-?\d+)>)?(.+)$/), base = from===undefined ? start : +from;
  const way = {"^":1, v:-1}[card[0]], ends = card.split("~").map(Number);
  return {from:from===undefined ? undefined : +from, card, to:way ? base+way*card.slice(1) : ends.length===2 ? (ends[0]+ends[1])/2 : +card};
}
const BOARDS = HOUSES.flatMap(({cap,pull,rows},house) => rows.map(([nr,lo,hi,see,start,power,guests,extra = {}]) =>
  ({nr, house, lo, hi, see:see==="*" ? floors(lo,hi) : see, start, power, cap, pull, guests:guests.split(" ").map(text => guest(text,start)), ...extra})))
  .map((b,i) => ({...b, step:i+1}));
const boardOf = nr => BOARDS.find(b => b.nr===nr);
function floors(lo,hi) { return Array.from({length:hi-lo+1},(_,i) => lo+i); }
const fresh = b => ({at:b.start, left:b.power, who:b.guests.map(g => g.from===undefined ? 1 : 0)});
const home = s => s.who.every(w => w===2);
function visit(b,s,floor) {
  const who = s.who.map((w,i) => w===1 && b.guests[i].to===floor ? 2 : w);
  who.forEach((w,i) => { if (w===0 && b.guests[i].from===floor && who.filter(x => x===1).length<b.cap) who[i] = 1; });
  const wrong = !b.pull && who.join()===s.who.join(), cost = b.pull ? 1 : Math.abs(floor-s.at)+(wrong ? 1 : 0);
  return {at:floor, left:b.power && Math.max(0,s.left-cost), who, wrong, cost};
}
const reach = (b,s) => (b.pull ? b.pull.flatMap(n => [s.at+n,s.at-n]) : floors(b.lo,b.hi)).filter(f => f!==s.at && f>=b.lo && f<=b.hi);
// Najtańsza droga: kolejne piętra, na których staje kabina. straight: bez przejeżdżania za cel i wracania.
function solve(b,from = fresh(b),{straight = false} = {}) {
  const ranks = [[{s:from, path:[]}]], done = new Set();
  for (let cost=0; cost<ranks.length; cost++) for (const {s,path} of ranks[cost] || []) {
    if (home(s)) return {cost,path};
    const key = s.at+":"+s.who+":"+(s.way || "");
    if (done.has(key)) continue;
    done.add(key);
    for (const floor of reach(b,s)) {
      const way = Math.sign(floor-s.at), next = visit(b,s,floor);
      if (straight && s.way && way!==s.way) continue;
      if (straight && next.who.join()===s.who.join()) next.way = way;
      (ranks[cost+next.cost] ??= []).push({s:next, path:[...path,floor]});
    }
  }
}

/* ---------- łagodna krzywa ---------- */
// Czego trzeba na planszy: z jej danych albo z solvera, gdy bez danej rzeczy nie starcza prądu.
const short = (b,other,options) => !(solve(other,undefined,options)?.cost<=b.power);
const uses = b => [
  b.power && !b.pull && "ogniwa", !b.pull && b.see.length<=b.hi-b.lo && "zakryte numery",
  b.guests.some(p => p.from!==undefined) && "czekający goście", solve({...b,cap:9}).cost<solve(b).cost && "dwa miejsca",
  b.hi-b.lo>=20 && "dwadzieścia pięter", b.hi-b.lo===100 && "sto pięter", b.lo<0 && "garaże",
  b.guests.some(p => /^[v^]/.test(p.card)) && "strzałki", b.guests.some(p => p.card.includes("~")) && "środek",
  b.pull && "dźwignie", b.pull?.[0]===5 && "skoki o pięć i dwa",
  b.pull && b.power && short(b,{...b,pull:b.pull.slice(1)}) && "lampki", b.pull && b.power && short(b,b,{straight:true}) && "za cel i z powrotem"
];
// Rozdział zaczyna się w nowym domu albo tam, gdzie lektor zapowiada nową rzecz.
const CHAPTERS = [];
for (const b of BOARDS) {
  if (b.tell || b.house!==CHAPTERS.at(-1)?.[0].house) CHAPTERS.push([]);
  CHAPTERS.at(-1).push(b);
}

/* ---------- strategie bez liczenia ---------- */
function wins(b,choose) {
  let s = fresh(b);
  for (let step=0; step<300; step++) {
    const floor = choose(s,step);
    if (floor===undefined || (b.power && !b.pull && Math.abs(floor-s.at)>s.left)) return false;
    if (floor===s.at || floor<b.lo || floor>b.hi) continue;
    s = visit(b,s,floor);
    if (home(s)) return true;
    if (b.power && !s.left) return false;
  }
  return false;
}
// Losowe dźwignie: układów jest mało, więc szansa wychodzi dokładnie, bez rzucania kostką.
function chance(b) {
  let states = [{s:fresh(b), p:1}], won = 0;
  for (let pull=0; pull<b.power; pull++) {
    const next = new Map();
    for (const {s,p} of states) {
      const ways = reach(b,s), share = p/ways.length;
      for (const floor of ways) {
        const after = visit(b,s,floor), key = after.at+":"+after.who;
        if (home(after)) won += share;
        else next.set(key,{s:after, p:(next.get(key)?.p || 0)+share});
      }
    }
    states = [...next.values()];
  }
  return won;
}
const sweep = (b,order) => (_,step) => order[step];
function blind(b) {
  const up = floors(b.start,b.hi), down = floors(b.lo,b.start).reverse(), all = floors(b.lo,b.hi);
  if (b.pull) {
    const [big,small] = b.pull;
    return [s => s.at+small<=b.hi ? s.at+small : undefined, s => s.at+big<=b.hi ? s.at+big : s.at-small, s => s.at-big>=b.lo ? s.at-big : s.at+small];
  }
  return [all, all.toReversed(), [...up,...down], [...down,...up]].map(order => sweep(b,order));
}
function boardsAreSound(assert) {
  assert(BOARDS.map(b => b.nr).sort((a,b) => a-b).join()===floors(1,BOARDS.length).join() && BOARDS.length>=152,"Numery plansz powtarzają się albo mają dziury");
  const jumps = [];
  gentleCurve((ok,text) => ok || jumps.push(text),"Winda",CHAPTERS,{uses, effort:b => solve(b).path.length});
  // Dźwignie są łatwe do pomylenia: przy każdej nowej parze zostaje zapas na próbę w złą stronę i powrót.
  for (const b of HOUSES.flatMap(({pull},house) => pull ? BOARDS.filter(b => b.house===house).slice(0,5) : []))
    if (b.power && b.power<solve(b).cost+2) jumps.push(`Winda, krok ${b.step}: nowe dźwignie, a lampek jest ${b.power} na ${solve(b).cost} pociągnięć`);
  assert(!jumps.length,jumps.join("; "));
  assert(new Set(BOARDS.map(b => [b.house,b.start,b.guests.map(g => g.from+">"+g.to).sort()].join())).size===BOARDS.length,"Dwie plansze są takie same");
  let seed = 11;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  for (const b of BOARDS) {
    const {nr,lo,hi,power,guests} = b, best = solve(b);
    assert(guests.every(({from,to}) => to>=lo && to<=hi && from!==to && from!==b.start && (from===undefined ? to!==b.start : from>=lo && from<=hi)),"Zły pasażer na planszy "+nr);
    assert(best && (!power || (power>=best.cost && power<=best.cost+3)),"Plansza "+nr+": "+power+" ogniw przy najlepszej drodze "+best?.cost);
    if (b.practice) continue;
    let lucky = b.pull ? chance(b)*400 : 0;
    for (let game=0; !b.pull && game<400; game++) lucky += wins(b,s => Math.max(lo,s.at-s.left)+random(Math.min(hi,s.at+s.left)-Math.max(lo,s.at-s.left)+1));
    assert(lucky<=32,"Losowe przystanki wygrywają planszę "+nr+" "+lucky+" razy na 400");
    blind(b).forEach((bot,i) => assert(!wins(b,bot),"Plansza "+nr+" ulega jeździe po kolei ("+i+")"));
  }
  const nearest = b => wins(b,s => {
    const useful = [...b.guests.keys()].flatMap(i => s.who[i]===1 ? [b.guests[i].to] : s.who[i]===0 && s.who.filter(w => w===1).length<b.cap ? [b.guests[i].from] : []);
    return useful.sort((x,y) => Math.abs(x-s.at)-Math.abs(y-s.at))[0];
  });
  const waiting = BOARDS.filter(b => b.house===2), greedy = waiting.filter(nearest).length;
  assert(greedy<=8,"Najbliższy pasażer wystarcza na "+greedy+" z "+waiting.length+" plansz, na których goście czekają");
  // Najpierw trasy, na których działa jazda do najbliższego, dopiero potem takie, gdzie trzeba wybrać kolejność.
  const three = BOARDS.filter(b => b.power && b.guests.length===3);
  assert(three.findIndex(b => !nearest(b))>=2,"Od razu pierwsze trasy z trojgiem pasażerów wymagają innej kolejności niż od najbliższego");
  assert(BOARDS.filter(b => !b.practice).length>=140 && BOARDS.filter(b => b.practice).every(b => b.guests.length===1 || !b.power),"Zły podział na rozgrzewkę i ocenę");
}

export async function liftFlow(browser,{games,attachKidsEnv,startGame,goNext,assert}) {
  assert(games.includes("winda-i-pietra"),"Gry „Winda” nie ma jeszcze w library.json");
  boardsAreSound(assert);
  // Licznik dotknięć, który aplikacja wstrzykuje do gry. Bez dotknięć raport nie pokaże porzuconej planszy.
  const java = fs.readFileSync(new URL("../kids/src/pl/devices/kids/GameActivity.java",import.meta.url),"utf8");
  const [,counter] = java.match(/TELEMETRY_JS =([^]*?"\}\)\(\);")/) || [];
  assert(counter,"Nie ma już TELEMETRY_JS w GameActivity.java");
  const phone = (width,height) => browser.newContext({viewport:{width,height}, hasTouch:true, reducedMotion:"reduce"});

  // Czas prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,{stateBox = {raw:""}, state, nr} = {}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(30_000);
    if (state) stateBox = {raw:JSON.stringify(state)};
    const {events} = await attachKidsEnv(page,{stateBox});
    // Co rysuje miniatura: numer nie może uciec także na płótno.
    await page.addInitScript(() => {
      const draw = CanvasRenderingContext2D.prototype.fillText;
      window.painted = [];
      CanvasRenderingContext2D.prototype.fillText = function(text,...rest) { painted.push(text); return draw.call(this,text,...rest); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/winda-i-pietra/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.evaluate("window.touches=[]; KidsBridge.logTouch=kind=>touches.push(kind); "+vm.runInNewContext(counter));
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const said = from => events.speaks.slice(from).map(s => s.text);
    const text = await page.evaluate(() => LINES);
    const look = () => page.evaluate(() => {
      const box = el => { const {x,y,width,height} = el.getBoundingClientRect(); return {x,y,width,height}; };
      return {
        cabin:box(document.querySelector("#cabin")), size:box(document.querySelector(".floor")).height,
        plates:[...document.querySelectorAll(".plate")].map(el => el.textContent).filter(Boolean).map(t => +t.replace("−","-")),
        open:[...document.querySelectorAll(".floor.open .plate")].map(el => +el.textContent.replace("−","-")),
        dark:[...document.querySelectorAll(".floor")].filter(el => !el.matches(".lit") || !el.querySelector(".plate").textContent).length,
        full:document.querySelectorAll(".cell:not(.gone),.lamp.on").length, spending:document.querySelectorAll(".cell.spend").length,
        guests:[...document.querySelectorAll(".guest")].map(el => ({...box(el), label:el.ariaLabel, home:el.classList.contains("free")})),
        cards:[...document.querySelectorAll(".guest:not(.free) .card")].every(el => {
          const range = document.createRange(), a = el.getBoundingClientRect();
          range.selectNodeContents(el);
          return [...el.querySelectorAll("span,svg,i"),range].every(part => {
            const b = part.getBoundingClientRect(), off = (b.top+b.bottom-a.top-a.bottom)/2;
            return b.left>=a.left-1 && b.right<=a.right+1 && Math.abs(off)<a.height*.15;
          });
        }),
        tags:document.querySelectorAll(".tag:not([hidden])").length,
        won:!document.querySelector("#win").hidden, at:round.at, left:round.left, who:board.guests.map((_,i) => round.home.includes(i) ? 2 : round.in.includes(i) ? 1 : 0),
        spot, aim, follow:q.follow, view:[q.top,q.bottom]
      };
    });
    // Czeka, aż pokaz przejazdu dobiegnie końca.
    async function settle() {
      for (let i=0; i<40; i++) {
        await page.clock.runFor(250);
        if (!await page.evaluate(() => playing)) return;
      }
      throw new Error("Pokaz przejazdu się nie kończy");
    }
    // Palec na kabinie. W widoku jadącym za kabiną prowadzi ją jak ręka: patrzy, gdzie jest, i poprawia.
    async function drag(floor,{drop = true} = {}) {
      const {cabin,size,at,follow,view} = await look(), x = cabin.x+cabin.width/2;
      let y = cabin.y+cabin.height/2;
      await send("touchStart",[x,y]);
      if (follow) {
        await send("touchMove",[x,y+=Math.sign(at-floor)*12]);
        const middle = (view[0]+view[1])/2, half = (view[1]-view[0])/2;
        for (let i=0; i<120; i++) {
          await page.clock.runFor(48);
          const [spot,aim] = await page.evaluate(() => [spot,aim]), off = floor-spot, there = y-off*size;
          if (aim===floor && Math.abs(off)<.3) break;
          // Widać piętro: palec idzie prosto na nie. Nie widać: do brzegu, przy którym dom się przewija.
          y = there>view[0]+30 && there<view[1]-30 ? there : middle-Math.sign(off)*half*.9;
          await send("touchMove",[x,y]);
        }
      } else {
        for (const part of [.4,1.03,1]) await send("touchMove",[x,y+(at-floor)*size*part]);
        if (!drop) await page.clock.runFor(32);
      }
      if (drop) await send("touchEnd");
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
    }
    const go = async nr => { await page.evaluate(id => start(id),nr); };
    // Jeden postój dotykiem: pociągnięcie dźwigni albo przeciągnięcie kabiny. Porównuje grę z modelem.
    async function ride(b,s,floor) {
      const heard = events.speaks.length, lists = events.speakSeqs.length;
      if (b.pull) await tap('.pull[data-step="'+(floor-s.at)+'"]');
      else await drag(floor);
      await settle();
      const next = visit(b,s,floor), now = await look(), info = actions("ride").at(-1);
      assert(info?.level===b.nr && info.from===s.at && info.to===floor && info.wrong===next.wrong,"Plansza "+b.nr+": miał być postój na "+floor+", a jest "+JSON.stringify(info));
      assert(now.won===home(next),"Plansza "+b.nr+": wynik nie zgadza się z zasadami na piętrze "+floor);
      if (!now.won && (next.left || !b.power)) assert(now.at===next.at && now.left===next.left && now.who.join()===next.who.join() && now.open.join()===String(floor),
        "Plansza "+b.nr+", piętro "+floor+": gra "+JSON.stringify([now.at,now.left,now.who,now.open])+", zasady "+JSON.stringify(next));
      const number = text[await page.evaluate(() => lang)][(floor<0 ? "m" : "n")+Math.abs(floor)];
      const voice = [...said(heard),...events.speakSeqs.slice(lists).flat().map(s => s.text)];
      assert(voice.includes(number),"Po otwarciu drzwi na "+floor+" lektor mówi "+voice);
      return next;
    }
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    if (nr) await go(nr);
    return {page,events,actions,said,text,look,send,drag,tap,go,ride,settle,clean,stateBox,close:() => page.close()};
  }

  // Plansze najkrótszą drogą, w kolejności, w jakiej podaje je gra. Pozostałe są już zaliczone.
  async function route(numbers,[width,height],lang) {
    const ctx = await phone(width,height);
    try {
      const g = await open(ctx,{state:{solved:BOARDS.map(b => b.nr).filter(nr => !numbers.includes(nr)), lang}}), lines = g.text[lang];
      const order = [], goals = new Set();
      let told;
      while (order.length<numbers.length) {
        const info = g.actions("level_start").at(-1), b = boardOf(info.level);
        assert(b && numbers.includes(b.nr) && !order.includes(b.nr),"Plansza "+info.level+" wróciła mimo zaliczenia");
        assert(info.scored===!b.practice && info.house===b.house+1 && info.step===b.step && await g.page.textContent("#lvlLabel")===String(b.step),"Zły opis planszy "+b.nr+": "+JSON.stringify(info));
        // Ta sama zapowiedź dwa razy z rzędu w jednej wizycie jest zbędna.
        const news = b.tell && b.tell!==told, cue = news ? lines[b.tell] : goals.size<2 ? lines.goal : undefined, last = g.said(0).at(-1);
        told = b.tell || told;
        if (!news && cue) goals.add(b.nr);
        if (cue) assert(last===cue,"Zapowiedź planszy "+b.nr+": "+last+" zamiast "+cue);
        assert((await g.look()).cards,"Znak zjechał z karty pasażera, plansza "+b.nr);
        let s = fresh(b);
        const {path} = solve(b);
        for (const floor of path) {
          assert(g.events.levels.length===order.length,"Plansza "+b.nr+" zakończona za wcześnie");
          s = await g.ride(b,s,floor);
        }
        const result = g.events.levels.at(-1);
        assert(g.events.levels.length===order.length+1 && result.success && result.level===b.nr && result.moves===path.length && !result.mistakes && !result.hints,
          "Zły wynik planszy "+b.nr+": "+JSON.stringify(result));
        const {dark,guests} = await g.look();
        assert(guests.every(p => p.home) && !dark,"Po wygranej planszy "+b.nr+" dom się nie rozświetlił");
        order.push(b.nr);
        if (order.length<numbers.length) await goNext(g.page,"#nextBtn");
      }
      // Przeskoczone po szybkich wygranych wracają na końcu. Zapowiedź nowej zasady nigdy nie jest omijana.
      const places = order.map(nr => boardOf(nr).step), turn = places.indexOf(Math.max(...places)), passed = places.slice(turn+1);
      const rising = list => list.every((step,i) => !i || step>list[i-1]);
      assert(rising(places.slice(0,turn+1)) && rising(passed) && passed.every(step => !BOARDS[step-1].tell),"Zła kolejność plansz: "+order);
      const {score,done} = g.events.progress.at(-1);
      assert(score===BOARDS.length && done && await g.page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      await goNext(g.page,"#nextBtn");
      assert(g.actions("level_start").at(-1).level===1,"Trasa nie zaczyna się od nowa");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Dwadzieścia pięter na wąskim telefonie: dziesięć przeciągnięć, dziesięć trafień.
  async function precision() {
    const ctx = await phone(360,740);
    try {
      const b = BOARDS.find(x => x.hi===20 && !x.pull), g = await open(ctx,{nr:b.nr});
      await g.page.evaluate(() => { board.power = 0; });
      const {cabin} = await g.look();
      assert(cabin.width>=52 && cabin.height>=52,"Kabina jest za mała dla palca: "+cabin.width+"×"+cabin.height);
      const hits = [];
      for (const floor of [7,13,12,19,1,0,20,9,16,4]) {
        if (await g.page.evaluate(() => won)) await g.go(b.nr);
        await g.drag(floor);
        await g.settle();
        hits.push(g.actions("ride").at(-1).to===floor);
      }
      assert(hits.length===10 && hits.every(Boolean),"Trafienia w piętro: "+hits);
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Numeru zakrytego piętra nie ma w drzewie dostępności, w tekście, na płótnie ani u lektora.
  async function secrets() {
    const ctx = await phone(840,385);
    try {
      const b = BOARDS.find(x => x.house===1 && !x.practice), g = await open(ctx,{nr:b.nr});
      const ax = await ctx.newCDPSession(g.page);
      const numbers = async () => {
        const {nodes} = await ax.send("Accessibility.getFullAXTree");
        const seen = nodes.filter(n => !n.ignored).flatMap(n => [n.name?.value,n.value?.value,n.description?.value]).join(" ");
        const markup = await g.page.evaluate(() => [scene.innerText,...[...scene.querySelectorAll("*")].flatMap(el => [el.title,el.ariaLabel,el.id,...Object.values(el.dataset)]),...painted].join(" "));
        return new Set((seen+" "+markup).match(/\d+/g).map(Number));
      };
      const cards = b.guests.map(p => p.to), hidden = floors(b.lo,b.hi).filter(f => !b.see.includes(f) && f!==b.start && !cards.includes(f) && f!==2 && f!==b.nr);
      const heard = g.events.speaks.length, target = hidden.find(f => Math.abs(f-b.start)>1);
      let found = await numbers();
      assert(hidden.length>3 && hidden.every(f => !found.has(f)),"Zakryte numery widać od razu: "+hidden.filter(f => found.has(f)));
      await g.drag(target,{drop:false});
      found = await numbers();
      const {aim,plates} = await g.look();
      assert(aim===target && await g.page.locator(".floor.aim").count()===1,"Światło nie pokazuje, gdzie stanie kabina");
      assert(hidden.every(f => !found.has(f)) && !plates.includes(target) && g.events.speaks.length===heard,"Numer widać lub słychać przed otwarciem drzwi");
      await g.send("touchEnd");
      await g.settle();
      found = await numbers();
      assert(found.has(target) && (await g.look()).plates.includes(target) && hidden.filter(f => f!==target).every(f => !found.has(f)),"Po otwarciu drzwi widać nie ten numer");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Prąd: ogniwo za piętro i jedno za otwarcie na darmo, koniec prądu, ślad po próbie i zapis.
  async function power() {
    const ctx = await phone(411,840);
    try {
      const b = boardOf(10), g = await open(ctx,{nr:b.nr}), targets = b.guests.map(p => p.to);
      const wrong = floors(b.lo,b.hi).filter(f => f!==b.start && !targets.includes(f)).sort((x,y) => Math.abs(x-b.start)-Math.abs(y-b.start));
      let s = await g.ride(b,fresh(b),wrong[1]), now = await g.look();
      assert(s.left===b.power-Math.abs(wrong[1]-b.start)-1 && now.full===s.left,"Otwarcie na darmo kosztuje źle: "+now.full+" zamiast "+s.left);
      const reasons = () => g.events.speakSeqs.flat().filter(line => line.text===g.text.pl.power).length;
      assert(reasons()===1,"Przy pierwszym otwarciu na darmo lektor nie mówi, dokąd uciekło ogniwo");
      // Obrót głowy „nie” nie może wynieść pasażera z kabiny.
      await g.page.emulateMedia({reducedMotion:"no-preference"});
      const inside = await g.page.evaluate(() => [...document.querySelectorAll(".guest")].map(el => {
        el.classList.add("nope");
        const [turn] = el.getAnimations();
        turn.pause();
        turn.currentTime = 100;
        const a = el.getBoundingClientRect(), b = document.querySelector("#cabin").getBoundingClientRect();
        el.classList.remove("nope");
        return a.left>b.left-9 && a.right<b.right+9 && a.top>b.top-9 && a.bottom<b.bottom+9;
      }));
      assert(inside.length===2 && inside.every(Boolean),"Pasażer kręcący głową wypada z kabiny");
      await g.page.emulateMedia({reducedMotion:"reduce"});

      // Dalej, niż starczy prądu, kabina nie pojedzie.
      const far = s.at-b.lo>b.hi-s.at ? b.lo : b.hi;
      await g.page.evaluate(() => { round.left = 2; render(); });
      await g.drag(far,{drop:false});
      now = await g.look();
      const {aim} = now;
      assert(Math.abs(aim-s.at)===2 && now.spending===2,"Kabina jedzie dalej, niż pozwala bateria: "+aim);
      await g.send("touchEnd");
      const heard = g.events.speaks.length;
      await g.settle();
      await g.page.clock.runFor(4000);
      now = await g.look();
      const lost = g.events.levels.at(-1), begun = g.actions("level_start").at(-1), mistakes = visit(b,s,aim).wrong ? 3 : 2;
      assert(g.events.levels.length===1 && !lost.success && lost.level===b.nr && lost.mistakes===mistakes,"Koniec prądu zapisany źle: "+JSON.stringify(lost));
      assert(begun.reset && now.at===b.start && now.left===b.power && now.who.join()===fresh(b).who.join(),"Po końcu prądu próba nie zaczyna się od nowa");
      assert(now.plates.includes(wrong[1]) && now.plates.length>=b.see.length+2,"Zgasły numery odkryte w poprzedniej próbie: "+now.plates);
      assert(!g.said(heard).some(t => t===g.text.pl.goal || t===g.text.pl[b.tell]),"Nowa próba powtarza polecenie");
      // Wygrana po porażce nie udaje samodzielnej.
      s = fresh(b);
      for (const floor of solve(b).path) s = await g.ride(b,s,floor);
      const result = g.events.levels.at(-1);
      assert(result.success && result.mistakes===mistakes,"Wygrana po porażce gubi pomyłki: "+JSON.stringify(result));
      assert(reasons()===1,"Koszt otwarcia na darmo pada przy każdym złym postoju");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Gesty: przerwanie, dotknięcie pasażera, puste miejsce, szybkie ruchy jeden po drugim, obrót i wznowienie.
  async function gestures() {
    const ctx = await phone(411,840);
    try {
      const b = BOARDS.find(x => x.house===2 && x.guests.length===3 && x.guests.some(p => p.from===undefined));
      let g = await open(ctx,{nr:b.nr}), now = await g.look();
      const middle = p => [p.x+p.width/2,p.y+p.height/2];
      await g.drag(b.start<5 ? b.start+3 : b.start-3,{drop:false});
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      await g.page.clock.runFor(300);
      now = await g.look();
      assert(!g.actions("ride").length && now.at===b.start && now.spot===b.start && now.left===b.power,"Przerwany gest ruszył windę");
      for (const [i,p] of b.guests.entries()) {
        const before = g.events.speaks.length;
        await g.page.touchscreen.tap(...middle(now.guests[i]));
        // Stuknięcie i wypowiedź docierają osobno, na zajętym komputerze z opóźnieniem.
        for (const until = Date.now()+8000; g.events.speaks.length===before && Date.now()<until;) await g.look();
        assert(g.said(0).at(-1)===g.text.pl["n"+p.to],"Pasażer "+i+" mówi "+g.said(0).at(-1));
      }
      const quiet = g.events.speaks.length;
      await g.send("touchStart",[30,400]);
      await g.send("touchMove",[30,250]);
      await g.send("touchEnd");
      assert(!g.actions("ride").length && g.events.speaks.length===quiet,"Machnięcie obok kabiny ruszyło windę");

      // Drugi ruch w trakcie pokazu pierwszego: oba się liczą.
      const {path} = solve(b);
      let s = fresh(b);
      await g.drag(path[0]);
      await g.page.clock.runFor(120);
      s = visit(b,s,path[0]);
      s = await g.ride(b,s,path[1]);
      const counted = await g.page.evaluate(() => touches.filter(kind => kind==="drag").length);
      assert(g.actions("ride").length===2 && counted>=2,"Przejazdy: "+g.actions("ride").length+", policzone przeciągnięcia: "+counted);

      // Wyjście i powrót, a potem obrót ekranu w środku planszy.
      g.clean();
      await g.close();
      g = await open(ctx,{stateBox:g.stateBox});
      now = await g.look();
      assert(now.at===s.at && now.left===s.left && now.who.join()===s.who.join() && now.plates.includes(path[0]),"Wznowienie zgubiło stan windy");
      await g.page.setViewportSize({width:840,height:385});
      await g.page.waitForFunction(() => q.wide);
      now = await g.look();
      assert(now.follow && now.at===s.at && now.left===s.left && now.full===s.left && now.who.join()===s.who.join(),"Obrót ekranu zmienił stan windy");
      assert(now.tags===s.who.filter(w => w===0).length,"Przy miniaturze stoi "+now.tags+" kart czekających gości");
      for (const floor of path.slice(2,-1)) s = await g.ride(b,s,floor);
      // Przycisk wciśnięty w trakcie ostatniego pokazu nie gubi wygranej.
      await g.drag(path.at(-1));
      await g.page.clock.runFor(60);
      await g.tap("#helpBtn");
      const [result,...more] = g.events.levels;
      assert(result?.success && !more.length && result.moves===path.length && !result.mistakes && JSON.parse(g.stateBox.raw).solved.includes(b.nr),
        "Wygrana po obrocie i pomocy w trakcie pokazu: "+JSON.stringify(g.events.levels));
      await g.tap("#vPlayBtn");

      // Telefon obrócony w chwili wygranej albo końca prądu: plansza nie może zostać martwa.
      const turn = async () => {
        const wide = await g.page.evaluate(() => q.wide);
        await g.page.clock.runFor(60);
        await g.page.setViewportSize(wide ? {width:411,height:840} : {width:840,height:385});
        await g.page.waitForFunction(was => q.wide!==was,wide);
      };
      const small = boardOf(4), [first,last] = solve(small).path;
      await g.go(small.nr);
      await g.ride(small,fresh(small),first);
      await g.drag(last);
      await turn();
      assert(g.events.levels.length===2 && g.events.levels[1].success && (await g.look()).won,"Obrót w chwili wygranej zgubił wygraną");
      await g.go(small.nr);
      await g.page.evaluate(() => { round.left = 1; render(); });
      await g.drag(small.start+1);
      await turn();
      now = await g.look();
      assert(g.events.levels.length===3 && now.at===small.start && now.left===small.power && now.full===small.power,"Po obrocie w chwili końca prądu plansza jest martwa");

      // Stuknięta tabliczka mówi swój numer, zakryta milczy, a winda stoi.
      await g.page.setViewportSize({width:411,height:840});
      await g.page.waitForFunction(() => !q.wide);
      await g.go(BOARDS.find(x => x.house===1).nr);
      const [secret,shown] = await g.page.evaluate(() => [false,true].map(open => [...floors.keys()].find(f => f!==round.at && known(f)===open)));
      const rides = g.actions("ride").length, silence = g.events.speaks.length;
      for (const f of [secret,shown]) await g.page.touchscreen.tap(...middle(await g.page.evaluate(n => floors.get(n).querySelector(".plate").getBoundingClientRect().toJSON(),f)));
      for (const until = Date.now()+8000; g.events.speaks.length===silence && Date.now()<until;) await g.look();
      assert(g.said(silence).join()===g.text.pl["n"+shown] && g.actions("plate").map(({floor}) => floor).join()===String(shown) && g.actions("ride").length===rides,
        "Tabliczki "+[secret,shown]+": lektor mówi "+g.said(silence));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka: śpi, liczy się na stałe, nic nie robi za dziecko i mówi prawdę z bieżącego miejsca.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      // Raz pierwszy cel nie ma obok siebie znanego numeru, raz ma.
      const [b,near] = [false,true].map(known => BOARDS.find(x => x.house===1 && x.guests.length===3 && x.power-solve(x).cost===2
        && [...x.see,x.start].some(f => Math.abs(f-solve(x).path[0])<=1)===known));
      const pointed = x => ({goal:solve(x).path[0], who:x.guests.findIndex(p => p.to===solve(x).path[0])});
      const tips = () => g.page.evaluate(() => [board.guests.flatMap(({el},i) => el.matches(".tip") ? [i] : []).join(), +cabin.dataset.way].join("|"));
      let g = await open(ctx,{nr:b.nr});
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      await g.page.clock.runFor(WAKE);
      const before = (await g.look()).plates, {goal,who} = pointed(b);
      await g.tap("#hintBtn");
      const lit = (await g.look()).plates.filter(f => !before.includes(f));
      assert(lit.length===1 && Math.abs(lit[0]-goal)===1 && await tips()==="|0","Pierwsza podpowiedź zapaliła "+lit+", a najbliższy cel to "+goal);
      await g.tap("#hintBtn");
      assert(await tips()===who+"|0","Podpowiedź wskazuje złego pasażera");
      const now = await g.look();
      assert(now.at===b.start && now.left===b.power && !g.actions("ride").length,"Podpowiedź ruszyła windę");
      await g.tap("#hintBtn");
      assert(g.actions("hint").length===2 && g.actions("hint_blocked").length===1,"Trzecia podpowiedź nie jest zablokowana");
      await g.tap("#resetBtn");
      assert(await g.page.textContent("#hintBtn")==="💡0","Reset odnowił podpowiedzi");
      await g.close();
      g = await open(ctx,{stateBox:g.stateBox});
      assert(await g.page.textContent("#hintBtn")==="💡0","Ponowne wejście odnowiło podpowiedzi");
      let s = fresh(b);
      for (const floor of solve(b).path) s = await g.ride(b,s,floor);
      assert(g.events.levels.at(-1).hints===2,"Wygrana nie zapisała podpowiedzi");

      // Znany sąsiad celu: od razu pasażer, potem kierunek.
      const easy = pointed(near);
      await g.go(near.nr);
      await g.page.clock.runFor(WAKE);
      const {plates} = await g.look();
      await g.tap("#hintBtn");
      assert(await tips()===easy.who+"|0" && (await g.look()).plates.join()===plates.join(),"Przy znanym sąsiedzie podpowiedź nie wskazuje pasażera");
      await g.tap("#hintBtn");
      assert(await tips()===easy.who+"|"+Math.sign(easy.goal-near.start),"Druga podpowiedź pokazuje zły kierunek: "+await tips());

      // Dźwignie: najpierw miejsce na małym domu, potem dźwignia i kierunek.
      const tower = BOARDS.find(x => x.pull && x.hi===100 && x.guests.length===2);
      await g.go(tower.nr);
      await g.page.clock.runFor(WAKE);
      await g.tap("#hintBtn");
      assert(await g.page.locator(".pull.tip").count()===0,"Pierwsza podpowiedź zdradza dźwignię");
      await g.tap("#hintBtn");
      const step = await g.page.evaluate(() => +document.querySelector(".pull.tip").dataset.step), after = solve(tower,visit(tower,fresh(tower),tower.start+step));
      assert(after.cost===solve(tower).cost-1,"Podpowiedziana dźwignia "+step+" nie skraca drogi");

      // Gdy prądu już nie wystarczy, żarówka to mówi i niczego nie zużywa.
      const tight = BOARDS.find(x => x.house===1 && x.power-solve(x).cost===1);
      await g.go(tight.nr);
      const away = floors(tight.lo,tight.hi).filter(f => f!==tight.start && !tight.guests.some(p => p.to===f)).find(f => solve(tight,visit(tight,fresh(tight),f)).cost>visit(tight,fresh(tight),f).left && visit(tight,fresh(tight),f).left);
      await g.ride(tight,fresh(tight),away);
      await g.tap("#hintBtn");
      assert(g.said(0).at(-1)===g.text.pl.empty && await g.page.textContent("#hintBtn")==="💡2","Bez wyjścia żarówka mówi "+g.said(0).at(-1));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Lista to ulica domów: okna z numerami, zaliczone świecą, strzałki zmieniają dom.
  async function street() {
    const ctx = await phone(360,740);
    try {
      const g = await open(ctx,{state:{solved:[1,2,3], lang:"en"}, nr:4}), {page} = g;
      await g.tap("#lvlLabel");
      const seen = [];
      for (let house=0; house<HOUSES.length; house++) {
        const windows = await page.evaluate(() => [...document.querySelectorAll("#front .window")].map(el => {
          const {left,right,top,bottom,width,height} = el.getBoundingClientRect();
          return {step:+el.textContent, won:el.matches(".won"), fits:left>=0 && right<=innerWidth && width>=44 && height>=44 && top>=0 && bottom<=innerHeight};
        }));
        assert(windows.map(w => w.step).join()===BOARDS.filter(b => b.house===house).map(b => b.step).join() && windows.every(w => w.fits),"Okna domu "+(house+1)+": "+JSON.stringify(windows.filter(w => !w.fits)));
        seen.push(...windows);
        if (house<HOUSES.length-1) await g.tap("#more");
      }
      assert(seen.length===BOARDS.length && seen.filter(w => w.won).map(w => w.step).join()==="1,2,3" && await page.isDisabled("#more"),"Świecą nie te okna");
      await g.tap("#front .window:nth-of-type(5)");
      assert(g.actions("level_start").at(-1).level===HOUSES.at(-1).rows[4][0] && await page.isHidden("#picker"),"Okno nie otwiera swojej planszy");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Zapis sprzed dziesięciu nowych plansz (wymyślony): zaliczone i zużyte zostaje, a gra zaczyna od pierwszego braku na trasie.
  async function saves() {
    const ctx = await phone(840,385);
    try {
      const solved = floors(1,98), hintsUsedByLevel = {5:1, 97:2, 99:1, 141:2};
      const g = await open(ctx,{state:{solved, skipped:[], hintsUsedByLevel, curLevel:99, courseSig:"152:dawna"}}), {page} = g;
      // Trzej goście przed tymi samymi drzwiami: przy małym domu widać kartę każdego z nich.
      const tags = await page.evaluate(() => [...document.querySelectorAll(".tag:not([hidden])")].map(el => el.getBoundingClientRect().toJSON()).sort((a,b) => a.x-b.x));
      assert(tags.length===3 && tags.every((r,i) => !i || r.left>=tags[i-1].right),"Karty czekających gości zasłaniają się: "+JSON.stringify(tags.map(r => [r.left,r.right])));
      const missing = BOARDS.filter(b => !solved.includes(b.nr)).slice(0,3);
      for (const b of missing) {
        const info = g.actions("level_start").at(-1);
        assert(info.level===b.nr && info.step===b.step,"Stary zapis prowadzi na "+JSON.stringify(info)+" zamiast na planszę "+b.nr);
        let s = fresh(b);
        for (const floor of solve(b).path) s = await g.ride(b,s,floor);
        await goNext(page,"#nextBtn");
      }
      const kept = JSON.parse(g.stateBox.raw);
      assert([...solved,...missing.map(b => b.nr)].every(nr => kept.solved.includes(nr)) && kept.solved.length===101,"Stary zapis zgubił zaliczenia: "+kept.solved);
      for (const [nr,used] of Object.entries(hintsUsedByLevel)) {
        await g.go(+nr);
        assert(await page.textContent("#hintBtn")==="💡"+(2-used),"Podpowiedzi planszy "+nr+" po zmianie trasy: "+await page.textContent("#hintBtn"));
      }
      await g.tap("#lvlLabel");
      const lit = await page.evaluate(() => [...document.querySelectorAll("#front .window")].filter(el => el.matches(".won")).length);
      assert(!lit && await page.locator("#front .window.here").textContent()===String(boardOf(141).step),"Lista nie stoi na planszy 141: "+lit);
      await g.tap("#prev");
      const houses = await page.evaluate(() => [...document.querySelectorAll("#front .window.won")].map(el => +el.textContent));
      assert(houses.join()===[96,97,98].map(nr => boardOf(nr).step).join(),"W wieżowcu świecą okna "+houses);
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  const all = process.env.LIFT_ALL==="1", numbers = BOARDS.map(b => b.nr), added = numbers.filter(nr => nr>152);
  const chosen = all ? numbers : numbers.filter((nr,i) => i<9 || [140,141,142].includes(nr) || HOUSES.some(({rows}) => [rows[0],rows[rows.length>>1],rows.at(-1)].some(r => r[0]===nr)));
  const lanes = all ? 6 : 4, screens = [[411,840],[840,385],[411,840],[360,740],[411,840],[411,840]];
  const parts = {precision,secrets,power,gestures,bulb,street,saves};
  // Wszystkie 152 dawne plansze zaliczone: gra prowadzi po kolei przez same nowe.
  if (!all) parts.added = () => route(added,[411,840],"pl");
  for (let i=0; i<lanes; i++) parts["route"+i] = () => route(chosen.filter((_,k) => all ? Math.floor(k*lanes/chosen.length)===i : k%lanes===i),screens[i],i%2 ? "en" : "pl");
  const jobs = process.env.LIFT_PART ? process.env.LIFT_PART.split(",").map(name => parts[name]) : Object.values(parts);
  const results = await Promise.allSettled(jobs.map(job => job()));
  const failed = results.filter(r => r.status==="rejected").map(r => String(r.reason?.stack || r.reason).split("\n").slice(0,3).join(" "));
  assert(!failed.length,failed.join("\n"));
}
