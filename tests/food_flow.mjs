// „Kto kogo karmi”: plansze i boty na niezależnym modelu, łagodna krzywa, dni prawdziwym dotykiem, puste talerze, żarówka, stary zapis i lektor.
import fs from "node:fs";
import vm from "node:vm";
import {gentleCurve} from "./curve.mjs";

const GAME = new URL("../kids-library/games/kto-kogo-karmi/", import.meta.url);

// Diety spisane tu osobno. Gra szuka skojarzenia talerzy z porcjami, a test korzysta z twierdzenia Halla:
// wszyscy się najedzą dokładnie wtedy, gdy każda grupa gatunków ma razem dość porcji ze swoich jadłospisów.
const DIET = {
  B:"f", C:"l", S:"gl", M:"goz", H:"gt", W:"oz", P:"a",
  F:"BCS", T:"C", J:"CS", U:"M", L:"HM", E:"P", N:"FM", A:"FP", j:""
};
const needs = kind => "FTJULENA".includes(kind) ? 2 : DIET[kind] ? 1 : 0;
const gives = kind => kind==="z" ? 4 : kind==="j" ? 0 : kind in DIET ? 1 : 2;
function count(kinds) {
  const herd = {};
  for (const kind of kinds) herd[kind] = (herd[kind] || 0)+1;
  return herd;
}
// Ile talerzy musi zostać pustych, nawet gdy zwierzęta podzielą się najlepiej, jak można.
function short(kinds) {
  const herd = count(kinds), eaters = Object.keys(herd).filter(needs);
  let worst = 0;
  for (let group=1; group<1<<eaters.length; group++) {
    const some = eaters.filter((_,i) => group>>i&1), menu = new Set(some.flatMap(kind => [...DIET[kind]]));
    const wanted = some.reduce((sum,kind) => sum+needs(kind)*herd[kind],0);
    const food = [...menu].reduce((sum,kind) => sum+gives(kind)*(herd[kind] || 0),0);
    worst = Math.max(worst,wanted-food);
  }
  return worst;
}
const fed = kinds => !short(kinds);
function* layouts(deck,places,from = 0) {
  if (!places) yield "";
  else for (let i=from;i<deck.length;i++) for (const rest of layouts(deck,places-1,i)) yield deck[i]+rest;
}

const {CHAPTERS,EATS,SHEET} = vm.runInNewContext(fs.readFileSync(new URL("boards.js",GAME),"utf8")+";({CHAPTERS,EATS,SHEET})");
const BOARDS = CHAPTERS.flatMap(({rows,cue = "goal"},chapter) => rows.map(row => {
  const [head,places,shelf,start = ""] = row.split("|"), [id,hosts] = head.split(" ");
  const cards = [...shelf.matchAll(/(-?)(\w)(!?)/g)].map(([,gone,kind,spare]) => ({kind,gone:!!gone,spare:!!spare}));
  return {id:parseInt(id), practice:id.endsWith("*"), chapter, cue, hosts, places:+places, cards, start, deck:cards.filter(c => !c.gone).map(c => c.kind).join("")};
}));
const ROUTE = BOARDS.map(b => b.id), byId = id => BOARDS.find(b => b.id===id), earlier = id => ROUTE.slice(0,ROUTE.indexOf(id));

// Granie bez patrzenia na dymki. Każdy przepis zna tylko półkę i liczbę wolnych miejsc.
const cycle = (kinds,n) => Array.from({length:kinds.length ? n : 0},(_,i) => kinds[i%kinds.length]).join("");
const only = (deck,kinds) => [...deck].filter(kind => kinds.includes(kind)).join("");
const PLANTS = "flgoatz", PREY = "BCSMHWP", HUNTERS = "FTJULENA";
const BLIND = {
  "po kolei":(deck,n) => cycle(deck,n),
  "od końca":(deck,n) => cycle([...deck].reverse(),n),
  "same drapieżniki":(deck,n) => cycle(only(deck,HUNTERS),n),
  "same rośliny":(deck,n) => cycle(only(deck,PLANTS),n),
  "jak najwięcej roślin":(deck,n) => cycle(only(deck,PLANTS)[0] ?? "",n-2)+cycle(only(deck,PREY)[0] ?? "",2),
  "wszystkiego po równo":(deck,n) => cycle((only(deck,PLANTS)[0] ?? "")+(only(deck,PREY)[0] ?? ""),n),
  ...Object.fromEntries([...PREY].map(prey => ["zawsze "+prey,(deck,n) => {
    const plant = [...deck].find(kind => DIET[prey].includes(kind));
    return deck.includes(prey) && plant ? cycle(prey+prey+plant,n) : "";
  }]))
};

// Ile pięter ma najniższy łańcuch, który karmi gospodarzy: roślinożerca jedno, jego łowca dwa, łowca łowcy trzy.
function floors({hosts,answers}) {
  const height = (kind,herd) => needs(kind) ? 1+Math.max(0,...[...DIET[kind]].filter(food => herd.includes(food)).map(food => height(food,herd))) : 0;
  return Math.min(...answers.map(kinds => Math.max(...[...hosts].map(host => height(host,hosts+kinds)))));
}
// Co z tego, co już stoi, trzeba zabrać, żeby wszyscy mogli się najeść.
const extra = ({start,answers}) => Math.min(...answers.map(kinds => { const left = [...kinds]; return [...start].filter(kind => { const i = left.indexOf(kind); if (i>=0) left.splice(i,1); return i<0; }).length; }));
// Czego trzeba na planszy, policzone z rozwiązań. Nowe zwierzę to nie nowa zasada: samo pokazuje talerze, a śpiący jeż nic nie je.
function skills(board) {
  const {hosts,places,deck,cards,start} = board, everyone = hosts+start+deck, gone = cards.filter(c => c.gone).map(c => c.kind);
  return ["rośliny", floors(board)>1 && "łowca", floors(board)>2 && "trzy piętra", /[aP]/.test(hosts+start) && "staw", /[tz]/.test(everyone) && "zima",
    // Brak liczy się wtedy, gdy ten gatunek by się tu przydał.
    gone.some(kind => [...layouts(deck+kind,places)].some(kinds => kinds.includes(kind) && fed(hosts+kinds))) && "czegoś brakuje", extra(board)>0 && "zamiana"];
}

function boardsAreSound(assert) {
  assert(ROUTE.length===126 && ROUTE.every(id => id>0 && id<=126) && new Set(ROUTE).size===126,"Trasa zgubiła planszę");
  for (const [kind,menu] of Object.entries(EATS)) assert([...menu].sort().join("")===DIET[kind],"Gatunek "+kind+" ma inną dietę: "+menu);
  assert(new Set(BOARDS.map(b => b.hosts+b.places+b.deck+b.start)).size===BOARDS.length,"Dwie plansze są takie same");
  let seed = 11;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  for (const board of BOARDS) {
    const {id,hosts,places,deck,cards,start} = board, name = "Plansza "+id+": ";
    board.answers = [...layouts(deck,places)].filter(kinds => fed(hosts+kinds));
    assert(board.answers.length,name+"nie ma rozwiązania");
    for (let n=0;n<places;n++) assert(![...layouts(deck,n)].some(kinds => fed(hosts+kinds)),name+"wystarczy "+n+" miejsc zamiast "+places);
    const useful = new Set(board.answers.join(""));
    const spare = cards.filter(c => c.spare).map(c => c.kind);
    assert(spare.length===1 && !useful.has(spare[0]),name+"druga podpowiedź skreśla „"+spare+"”");
    assert(hosts.length+places<=12 && deck.length<=7,name+"nie zmieści się na telefonie");
    assert(start.length<=places && cards.every(c => !c.gone || !(hosts+start+deck).includes(c.kind)),name+"zły początek "+start);
    assert((extra(board)>0)===(board.cue==="swap"),name+"zapowiedź nie zgadza się z tym, czy coś trzeba zabrać");
    if (board.practice) continue;
    const left = places-start.length, wins = kinds => kinds.length===left && fed(hosts+start+kinds);
    for (const [who,play] of Object.entries(BLIND)) assert(!wins(play(deck,left)),name+"wygrywa granie „"+who+"”");
    let lucky = 0;
    for (let game=0;game<300;game++) lucky += wins(Array.from({length:left},() => deck[random(deck.length)]).join(""));
    assert(lucky<=27,name+"losowe karty wygrywają "+lucky+" razy na 300");
  }
  assert(BOARDS.filter(b => b.practice).length*4<BOARDS.length,"Za dużo plansz bez oceny");
  gentleCurve(assert,"Kto kogo karmi",CHAPTERS.map((_,i) => BOARDS.filter(b => b.chapter===i)),{uses:skills,effort:b => b.places-b.start.length+2*extra(b)});
}

export async function foodFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  boardsAreSound(assert);
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  // Czas dnia prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/kto-kogo-karmi/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const said = from => events.speaks.slice(from).map(s => s.text);
    const wait = ms => page.clock.runFor(ms);
    // To, co widać: okazy rozpoznane po rysunku, talerze, wolne miejsca, dymek i panel wygranej.
    const look = () => page.evaluate(sheet => {
      const kind = fig => sheet[+fig.style.getPropertyValue("--u")+5*+fig.style.getPropertyValue("--v")];
      const box = el => { const r = el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height*.55, left:r.left, top:r.top, right:r.right, bottom:r.bottom, size:Math.min(r.width,r.height)}; };
      const plates = root => [...root.querySelectorAll(".dish")].map(el => el.firstChild ? kind(el.firstChild) : el.matches(".miss") ? "!" : "-");
      return {
        spots:[...document.querySelectorAll("#meadow .spot")].map(el => {
          const figs = [...el.querySelectorAll(".body .fig")];
          return {...box(el), kind:figs.length ? figs.length===4 ? "z" : kind(figs[0]) : "", plates:plates(el).join("")};
        }),
        cards:[...document.querySelectorAll("#shelf .slab")].map(el => ({...box(el), kind:el.dataset.kind, off:el.matches(".gone,.spare"), chosen:el.matches(".chosen")})),
        scene:box(document.querySelector("#scene")), sun:box(document.querySelector("#sun")),
        bubble:document.querySelector("#bubble").hidden ? null : {...box(document.querySelector("#bubble")), rows:[...document.querySelectorAll("#bubble .row")].map(row => plates(row).join(""))},
        won:!document.querySelector("#win").hidden, prize:[...document.querySelectorAll("#prize > span")].map(el => plates(el).join(""))
      };
    },SHEET);
    const kinds = async () => (await look()).spots.map(s => s.kind || "_").join("");
    async function drag(from,to,{drop = true} = {}) {
      await send("touchStart",[from.x,from.y]);
      for (const k of [.3,.7,1]) await send("touchMove",[from.x+(to.x-from.x)*k,from.y+(to.y-from.y)*k]);
      if (drop) await send("touchEnd");
      // Gest i jego skutki dotarły do testu, zanim cokolwiek sprawdzimy.
      await page.evaluate(() => 0);
    }
    const card = (view,kind) => {
      const found = view.cards.find(c => c.kind===kind);
      assert(found,"Na półce nie ma karty "+kind);
      return found;
    };
    // Karta z półki na miejsce o podanym numerze.
    async function put(kind,i) {
      const view = await look();
      await drag(card(view,kind),view.spots[i]);
    }
    async function tap(target) {
      const button = typeof target==="string";
      const at = await page.evaluate(([sel,point]) => {
        // Okaz reaguje już na podniesienie palca, a przycisk dopiero na kliknięcie.
        window.tapped = new Promise(done => addEventListener(sel ? "click" : "pointerup",done,{once:true,capture:true}));
        if (!sel) return point;
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        return el.contains(document.elementFromPoint(x,y)) ? {x,y} : null;
      },button ? [target] : [null,{x:target.x,y:target.y}]);
      assert(at,"Nie da się dotknąć "+target);
      await page.touchscreen.tap(at.x,at.y);
      const heard = page.evaluate(() => window.tapped.then(() => true)).catch(() => false);
      assert(await Promise.race([heard,new Promise(done => setTimeout(done,3000))]),"Połknięte dotknięcie "+(button ? target : at.x+","+at.y));
    }
    // Układ na wolnych miejscach: co pasuje, zostaje, resztę podmienia nowa karta.
    async function arrange(answer) {
      const view = await look(), left = [...answer], open = [];
      const hosts = byId(await level()).hosts.length;
      view.spots.slice(hosts).forEach(({kind},i) => {
        const k = left.indexOf(kind);
        if (kind && k>=0) left.splice(k,1);
        else open.push(hosts+i);
      });
      for (const kind of left) await put(kind,open.shift());
      for (const i of open) if ((await look()).spots[i].kind) await drag((await look()).spots[i],{x:view.cards[0].x,y:view.cards[0].bottom-3});
    }
    async function moveSun(part = .5) {
      const {sun,scene} = await look();
      await drag(sun,{x:sun.x+(scene.right-scene.left)*.78*part,y:sun.y-20});
    }
    // Cały dzień razem z powrotem o świcie po nieudanej próbie.
    async function day() {
      const before = events.levels.length;
      await moveSun();
      for (let i=0;i<9 && events.levels.length===before;i++) await wait(700);
      assert(events.levels.length===before+1,"Dzień nie ma wieczoru");
      const result = events.levels.at(-1);
      if (!result.success) await wait(2400);
      return result;
    }
    const level = () => page.evaluate(() => board.id);
    const go = id => page.evaluate(n => start(n),id);
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,said,wait,look,kinds,drag,put,tap,arrange,moveSun,day,level,go,send,card,clean,stateBox,close:() => page.close()};
  }

  // Pierwsze plansze po kolei i wybrane z każdego rozdziału. Rozwiązania liczy test, nie gra.
  async function route(ids,[width,height],lang = "pl") {
    const ctx = await phone(width,height);
    try {
      const done = ROUTE.filter(id => !ids.includes(id));
      const g = await open(ctx,{raw:JSON.stringify({done,lang})}), {page,events} = g;
      const [lines,cheers] = await page.evaluate(() => [LINES[lang],KidsStudioPools["CHEERS_"+lang.toUpperCase()]]);
      let cue, told = 0, heard = 0;
      for (const [k,id] of ids.entries()) {
        const board = byId(id), info = g.actions("level_start").at(-1), size = board.hosts.length+board.places;
        assert(info.level===id && info.step===earlier(id).length+1 && info.scored===!board.practice && info.practice===board.practice && info.chapter===board.chapter+1,"Zły opis planszy "+id+": "+JSON.stringify(info));
        // Cel pada na dwóch pierwszych planszach i przy zmianie na zimę, na suszę i na planszę z czymś niepotrzebnym.
        const now = lines[board.cue], first = now!==cue;
        told = first ? 1 : told+1;
        cue = now;
        assert(g.said(heard).join()===(told<=2 ? now : ""),"Zapowiedź planszy "+id+": "+g.said(heard));
        assert(!await page.locator("#scene.ready").count(),"Plansza "+id+": słońce zaprasza, zanim cokolwiek się zmieniło");
        const answer = board.answers[id%board.answers.length];
        await g.arrange(answer);
        assert(await page.locator("#scene.ready").count(),"Plansza "+id+": pełna łąka nie zaprasza do słońca");
        const view = await g.look();
        assert(view.spots.length===size && [...view.spots.map(s => s.kind)].sort().join("")===[...board.hosts+answer].sort().join(""),"Plansza "+id+": na łące stoi "+await g.kinds());
        heard = events.speaks.length;
        const cheered = events.speakSeqs.length+events.speaks.filter(s => s.cheer).length;
        const result = await g.day();
        const evening = await g.look();
        assert(result.success && result.level===id && !result.mistakes && !result.hints && evening.won,"Plansza "+id+" z układem "+answer+": "+JSON.stringify(result));
        // Każdy gospodarz ma w panelu tyle pełnych talerzy, ile potrzebuje, i tylko potrawy ze swojego jadłospisu.
        assert(evening.prize.every((plates,i) => plates.length===needs(board.hosts[i]) && [...plates].every(food => DIET[board.hosts[i]].replace("z","o").includes(food))),
          "Plansza "+id+": gospodarze zjedli "+evening.prize);
        const loud = events.speakSeqs.length+events.speaks.filter(s => s.cheer).length-cheered;
        assert(loud<=1 && events.speaks.slice(heard).every(s => cheers.includes(s.text)),"Lektor po planszy "+id+": "+g.said(heard));
        heard = events.speaks.length;
        if (k<ids.length-1) await goNext(page,"#nextBtn");
      }
      assert(events.progress.at(-1).score===BOARDS.length && events.progress.at(-1).done && await page.textContent("#nextBtn")==="↺","Koniec trasy nie jest końcem");
      await goNext(page,"#nextBtn");
      assert(await g.level()===ROUTE[0],"Trasa nie zaczyna się od nowa");
      const known = new Set([...Object.values(lines),...await page.evaluate(() => Object.values(KidsStudioPools).flat())]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Nieudany dzień, ślad po nim, żarówka, stary zapis i wznowienie na wąskim ekranie.
  async function hungry() {
    const ctx = await phone(360,740);
    try {
      // Zapis sprzed zmian w grze: bez znacznika trasy, z planszą, która miała wtedy inną liczbę miejsc.
      const old = {done:[1,2,3,5],level:12,hintsUsedByLevel:{5:1,12:2},round:{id:12,at:["L","B"],empty:[0,0],moves:3,fails:1}};
      let g = await open(ctx,{raw:JSON.stringify(old)});
      const kept = JSON.parse(g.stateBox.raw);
      assert(kept.done.join()==="1,2,3,5" && kept.hintsUsedByLevel[5]===1 && kept.hintsUsedByLevel[12]===2 && await g.level()===ROUTE.find(id => !old.done.includes(id)),"Stary zapis zgubił plansze albo podpowiedzi: "+g.stateBox.raw);
      await g.go(12);
      assert(await g.page.textContent("#hintBtn")==="💡0" && (await g.look()).spots.length===byId(12).hosts.length+byId(12).places,"Plansza ze starego zapisu nie pasuje do nowej");

      // Karty można kłaść, przestawiać, zamieniać i zdejmować bez kary. Próbą jest dopiero dzień.
      const board = byId(28), {hosts,answers:[answer]} = board, first = hosts.length;
      await g.go(28);
      let view = await g.look();
      await g.tap({x:view.scene.x,y:view.scene.top+12});
      assert(await g.page.locator("#meadow .free.shake").count()===board.places,"Dotknięta łąka nie pokazuje wolnych miejsc");
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      const [one,two] = [...new Set(board.deck)];
      await g.put(one,first);
      await g.put(two,first+1);
      assert((await g.kinds()).slice(first,first+2)===one+two,"Karty nie leżą tam, gdzie je położono: "+await g.kinds());
      view = await g.look();
      await g.drag(view.spots[first],view.spots[first+1]);
      assert((await g.kinds()).slice(first,first+2)===two+one,"Okazy nie zamieniły się miejscami");
      await g.drag(view.spots[first+1],view.spots[first+3]);
      assert((await g.kinds()).slice(first,first+4)===two+"__"+one,"Okaz nie przeszedł na wolne miejsce");
      await g.drag(view.spots[first+3],{x:view.cards[0].x,y:view.cards[0].bottom-3});
      await g.drag(view.spots[0],view.spots[first+1]);
      assert(await g.kinds()===hosts+two+"_".repeat(board.places-1),"Zdjęcie okazu albo ruszenie gospodarza: "+await g.kinds());
      // Utrata okna w trakcie gestu cofa kartę. Dotknięcie karty, a potem miejsca, też ją kładzie.
      await g.drag(g.card(view,one),view.spots[first+1],{drop:false});
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchEnd");
      assert(await g.kinds()===hosts+two+"_".repeat(board.places-1) && !await g.page.locator("#flying").count(),"Przerwany gest położył kartę");
      await g.tap(g.card(view,one));
      assert((await g.look()).cards.find(c => c.chosen)?.kind===one,"Dotknięta karta nie jest wybrana");
      await g.tap(view.spots[first+2]);
      assert((await g.kinds())[first+2]===one && !g.events.levels.length,"Wybrana karta nie trafiła na miejsce albo coś już oceniono");
      // Karta, miejsce, ta sama karta, następne miejsce: leżą dwie sztuki.
      await g.tap(g.card(view,one));
      await g.tap(view.spots[first+3]);
      assert((await g.kinds()).slice(first+2,first+4)===one+one,"Drugie dotknięcie karty ją odznacza: "+await g.kinds());
      // Świeżo wybrana karta zamienia okaz, jak przy przeciąganiu. Gospodarz i okaz dotknięty później tylko się przedstawiają.
      await g.tap(g.card(view,two));
      await g.tap(view.spots[0]);
      await g.tap(view.spots[first+3]);
      await g.tap(view.spots[first+2]);
      assert(await g.kinds()===hosts+two+"_"+one+two+"_".repeat(board.places-4) && g.actions("who").map(({kind}) => kind).join("")===hosts[0]+one,
        "Wybrana karta nie zamieniła okazu albo zamieniła jeszcze jeden: "+await g.kinds());

      // Układ, w którym ktoś zostanie głodny. Tyle pustych talerzy, ile wychodzi z niezależnego rachunku.
      const wrong = [...answer].with(0,answer.at(-1)).join("");
      await g.arrange(wrong);
      const heard = g.events.speaks.length, lack = short(hosts+wrong);
      assert(lack>0,"Zły układ do próby");
      let result = await g.day();
      view = await g.look();
      const empty = () => view.spots.map(s => s.plates).join("").split("!").length-1;
      assert(!result.success && result.mistakes===1 && empty()===lack && !view.won,"Po nieudanym dniu widać "+empty()+" pustych talerzy zamiast "+lack);
      assert([...view.spots.map(s => s.kind)].sort().join("")===[...hosts+wrong].sort().join(""),"O świcie nie wszyscy wrócili: "+await g.kinds());
      assert(g.said(heard).join()===await g.page.evaluate(() => LINES.pl.hungry),"Po nieudanym dniu lektor mówi: "+g.said(heard));

      // Układ, ślad próby i licznik przetrwają obrót ekranu oraz wyjście z gry.
      const stood = await g.kinds();
      await g.page.setViewportSize({width:740,height:360});
      view = await g.look();
      assert(empty()===lack && await g.kinds()===stood,"Obrót ekranu zgubił układ albo puste talerze");
      await g.close();
      g = await open(ctx,g.stateBox);
      view = await g.look();
      assert(await g.level()===28 && empty()===lack && await g.kinds()===stood,"Wznowienie zgubiło planszę, układ albo puste talerze: "+await g.kinds());
      await g.arrange(answer);
      result = await g.day();
      assert(result.success && result.mistakes===1,"Poprawiony układ: "+JSON.stringify(result));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka po nieudanym dniu, reset, przypomnienie o słońcu i przyspieszenie dnia.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      const id = 47, board = byId(id), {hosts,answers} = board;
      let g = await open(ctx,{raw:JSON.stringify({done:earlier(id),level:id})});
      await g.arrange([...answers[0]].with(0,answers[0].at(-1)).join(""));
      await g.day();
      const before = await g.kinds();

      // Pierwsza podpowiedź: jeden głodny, jego dzisiejsze talerze i jadłospis. Druga: karta spoza wszystkich rozwiązań.
      await g.tap("#hintBtn");
      const view = await g.look(), [today,...menu] = view.bubble.rows;
      assert(today.includes("!") && menu.length && menu.every(row => row.length===today.length),"Pierwsza podpowiedź nie pokazuje, czego brakuje: "+view.bubble.rows);
      assert(await g.kinds()===before && g.events.levels.length===1,"Podpowiedź sama zmieniła łąkę");
      await g.tap("#hintBtn");
      const off = (await g.look()).cards.filter(c => c.off).map(c => c.kind);
      assert(off.length===1 && !answers.join("").includes(off[0]),"Druga podpowiedź ma skreślić jedną niepotrzebną kartę, a skreśla: "+off);
      for (let i=0;i<2;i++) await g.tap("#hintBtn");
      assert(g.actions("hint_blocked").length===2 && JSON.parse(g.stateBox.raw).hintsUsedByLevel[id]===2,"Limit podpowiedzi nie działa");
      await g.tap("#resetBtn");
      assert(await g.kinds()===hosts+"_".repeat(board.places) && await g.page.textContent("#hintBtn")==="💡0","Reset odnowił podpowiedzi albo nie sprzątnął łąki");
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(await g.page.textContent("#hintBtn")==="💡0" && (await g.look()).cards.some(c => c.off),"Podpowiedzi wróciły po ponownym otwarciu");
      await g.arrange(answers[0]);
      const result = await g.day();
      assert(result.success && result.hints===2 && result.mistakes>=1,"Wygrana zgubiła podpowiedzi albo nieudane dni: "+JSON.stringify(result));

      // Gdy wszyscy mają co jeść, żarówka nie zużywa podpowiedzi, tylko przypomina o słońcu.
      const next = BOARDS[earlier(id).length+1];
      await goNext(g.page,"#nextBtn");
      assert(await g.level()===next.id,"Dalej nie prowadzi do następnej planszy");
      await g.arrange(next.answers[0]);
      await g.wait(20_500);
      const heard = g.events.speaks.length;
      await g.tap("#hintBtn");
      assert(g.said(heard).join()===await g.page.evaluate(() => LINES.pl.sun) && await g.page.textContent("#hintBtn")==="💡2","Podpowiedź przepadła, choć nikomu nic nie brakuje");

      // Dzień można przyspieszyć dotknięciem. Samo stuknięcie słońca nie jest próbą.
      const {sun,scene} = await g.look(), tries = g.events.levels.length;
      await g.tap(sun);
      await g.wait(900);
      assert(g.actions("sun_tap").length===1 && g.events.levels.length===tries,"Stuknięcie słońca uruchomiło dzień");
      const long = await g.page.evaluate(() => plan().total);
      await g.moveSun(.3);
      await g.wait(100);
      await g.tap({x:scene.x,y:scene.top+30});
      await g.wait(long*.45);
      assert(g.events.levels.length===tries+1 && g.events.levels.at(-1).success && long<=5000,"Dotknięcie nie przyspieszyło dnia ("+Math.round(long)+" ms)");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Gra i test zgadzają się co do każdego układu. Potem dymki, układ ekranu, wybór planszy, pomoc i mysz.
  async function rules() {
    const ctx = await phone(840,385);
    try {
      const g = await open(ctx), {page,events} = g;
      let seed = 5;
      const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
      const cases = BOARDS.map(({id,hosts,places,deck,answers}) => ({id, tries:[...answers.slice(0,6),
        ...Array.from({length:26},() => Array.from({length:places},() => deck[random(deck.length)]).join("")),
        // Rozwiązanie z jedną zmienioną kartą i w losowej kolejności: tu gubi się rozdawanie po kolei.
        ...Array.from({length:12},() => [...answers[random(answers.length)]].sort(() => random(3)-1).with(random(places),deck[random(deck.length)]).join(""))
      ].map(kinds => [kinds,short(hosts+kinds)])}));
      const wrong = await page.evaluate(all => all.flatMap(({id,tries}) => {
        start(id);
        return tries.filter(([kinds,lack]) => {
          round.at = [...board.hosts,...kinds];
          return missing(serve(round.at)).reduce((a,b) => a+b,0)!==lack;
        }).map(([kinds]) => id+" "+kinds);
      }),cases);
      assert(!wrong.length,"Gra źle rozdziela jedzenie: "+wrong.slice(0,4));

      // Dymek każdego gatunku: jego nazwa i tyle talerzy, ile naprawdę potrzebuje. Mieści się na scenie w obu ustawieniach.
      const lines = await page.evaluate(() => LINES);
      for (const [width,height] of [[840,385],[360,740],[411,840],[1280,800]]) {
        await page.setViewportSize({width,height});
        const bad = await page.evaluate(() => BOARDS.flatMap(({id}) => {
          start(id);
          round.at = round.at.map((kind,i) => kind || board.cards[i%board.cards.length].kind);
          draw();
          const scene = $("scene").getBoundingClientRect(), found = [], sun = $("sun").getBoundingClientRect();
          const inside = r => r.left>=scene.left-1 && r.top>=scene.top-1 && r.right<=scene.right+1 && r.bottom<=scene.bottom+1;
          const nodes = [...$("meadow").children], boxes = nodes.map(el => el.getBoundingClientRect());
          nodes.forEach((el,i) => {
            showBubble(el,round.at[i]);
            if (!inside($("bubble").getBoundingClientRect())) found.push("dymek "+round.at[i]);
          });
          hideBubble();
          boxes.forEach((a,i) => {
            if (a.width<48 || !inside(a)) found.push("miejsce "+i);
            const middle = {x:(a.left+a.right)/2, y:a.top+a.height*.6};
            if (Math.hypot(middle.x-(sun.left+sun.right)/2,middle.y-(sun.top+sun.bottom)/2)<sun.width/2+14) found.push("słońce na "+i);
            boxes.forEach((b,j) => { if (j>i && Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>a.height*.12) found.push(i+" na "+j); });
          });
          for (const slab of $("shelf").children) {
            const r = slab.getBoundingClientRect();
            if (r.width<48 || r.height<48 || r.left<0 || r.right>innerWidth || r.bottom>innerHeight) found.push("karta "+slab.dataset.kind);
          }
          return found.length ? [id+": "+[...new Set(found)].join(", ")] : [];
        }));
        assert(!bad.length,width+"×"+height+" nie mieści się: "+bad.slice(0,4).join(" | "));
      }
      await page.setViewportSize({width:840,height:385});

      // Dotknięcie zwierzęcia: nazwa z nagrania i jego jadłospis.
      await g.go(28);
      let view = await g.look(), heard = events.speaks.length;
      await g.tap(view.spots[0]);
      view = await g.look();
      assert(g.said(heard).join()===lines.pl.N && view.bubble.rows.sort().join()==="FF,MM","Dymek bociana: "+g.said(heard)+" "+view.bubble.rows);
      // Na tej planszy nie ma myszy, więc w dymku jest przygaszona.
      assert(await page.locator("#bubble .row.gone").count()===1 && !await page.locator("#bubble .either").count(),"Dymek nie odróżnia potrawy, której tu nie ma");
      // Brakującej karty nie da się położyć.
      const drought = BOARDS.find(b => b.cue==="lack" && b.start), ghost = drought.cards.find(c => c.gone).kind;
      await g.go(drought.id);
      const stood = await g.kinds();
      heard = events.speaks.length;
      await g.put(ghost,drought.hosts.length+drought.start.length);
      assert(await g.kinds()===stood && g.said(heard).join()===lines.pl.gone,"Brakujący gatunek trafił na łąkę albo nic nie powiedziano: "+g.said(heard));

      // Bieżąca plansza z menu gra dalej. Inna zaczyna się od nowa, a zimą i w suszy ma własną zapowiedź.
      const starts = g.actions("level_start").length;
      await g.tap("#lvlLabel");
      await g.tap("#levels .here");
      assert(await page.isHidden("#picker") && g.actions("level_start").length===starts,"Wybór bieżącej planszy zaczyna ją od nowa");
      await g.tap("#lvlLabel");
      await g.tap("#prev");
      await g.tap("#levels button:last-child");
      assert(await g.level()===BOARDS.findLast(b => b.cue==="winter").id && events.speaks.at(-1).text===lines.pl.winter,"Wybór planszy z zimy: "+await g.level()+" "+g.said(-1));
      await g.tap("#btnLang");
      assert(events.speaks.at(-1).lang==="en-US" && events.speaks.at(-1).text===lines.en.winter,"Zmiana języka nie objęła celu");
      await g.tap("#helpBtn");
      await g.tap("#legend button:nth-child(4)");
      assert(events.speaks.at(-1).text===lines.en.sun,"Pomoc nie objaśnia słońca");
      await g.tap("#vPlayBtn");
      assert(events.stopSpeaks && await page.isHidden("#helpOverlay"),"Pomoc się nie zamyka");

      // Na stronie WWW to samo robi mysz: karta na miejsce i słońce po niebie.
      const board = byId(11);
      await g.go(board.id);
      for (const [k,kind] of [...board.answers[0]].entries()) {
        view = await g.look();
        const from = g.card(view,kind), to = view.spots[board.hosts.length+k];
        await page.mouse.move(from.x,from.y);
        await page.mouse.down();
        await page.mouse.move(to.x,to.y,{steps:4});
        await page.mouse.up();
      }
      const {sun,scene} = await g.look();
      await page.mouse.move(sun.x,sun.y);
      await page.mouse.down();
      await page.mouse.move(scene.x,sun.y,{steps:5});
      await page.mouse.up();
      await g.wait(5200);
      assert(events.levels.at(-1)?.success && events.levels.at(-1).level===board.id,"Mysz nie rozwiązała planszy: "+JSON.stringify(events.levels.at(-1)));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  await Promise.all([
    route([1,3,2,111,112,113,114,115,4,5],[411,840]),
    route([14,116,117,30,37,55,118,119,61],[360,740]),
    route([66,73,75,120,121,122,78,90,123,91,124,125,126,110],[840,385],"en"),
    hungry(),bulb(),rules()
  ]);
  return ROUTE.length+" plansz sprawdzonych rachunkiem, 33 rozegrane dotykiem, boty przegrywają";
}
