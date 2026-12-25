// Piaskownica: jedna nowa rzecz naraz, każda plansza do przejścia także niedokładnym palcem, a zamalowanie ekranu nie wystarcza.
// Zegar gry stoi i rusza tylko na polecenie testu, więc wynik nie zależy od szybkości komputera.
import {gentleCurve} from "./curve.mjs";
const STONE = 1, SAND = 2, WATER = 3, OIL = 4, HEAT = 10, COOL = 11, ERASE = 12, FREE = 15;
const TILE = {[STONE]:"stone", [SAND]:"sand", [WATER]:"water", [OIL]:"oil", [HEAT]:"heat", [COOL]:"cool", [ERASE]:"erase"};
// Trasa po numerach plansz: numer ze starego zapisu ma nadal znaczyć tę samą planszę. Nowe są od 16, bo 15 to terrarium.
const ROUTE = [16,17, 18,1,19, 20,21,3, 22,23, 24,25, 26,27,4, 2,12, 28,29, 30,5, 31,6,11, 32,7,13, 33,34,8, 35,10, 36,9,14];
const NEW = ROUTE.filter(n => n>FREE);
// Droga przez planszę: [kafelek, [x,y, x,y…], kroki] to pociągnięcie po kratkach, a [kroki] czekanie. Sekunda ma 60 kroków.
const WAYS = {
  1:[[SAND,[40,17],90],[SAND,[120,17],90]],
  2:[[STONE,[4,21,130,77],90]],
  3:[[OIL,[80,33],70],[WATER,[80,33],70],[SAND,[80,33],70]],
  4:[[COOL,[46,63,110,63],180],[COOL,[110,63,46,63],180],[SAND,[50,22,110,22],40]],
  5:[[STONE,[5,38,130,79],90],[HEAT,[21,29],120]],
  6:[[HEAT,[80,49],150],[HEAT,[60,103,100,103],600]],
  7:[[HEAT,[40,100],420],[COOL,[130,8],60],[HEAT,[40,100],420],[COOL,[130,8],60]],
  8:[[180],[ERASE,[80,105],10],[60],[COOL,[80,105],90]],
  9:[[STONE,[80,21,27,76],60],[STONE,[80,21,132,76],60]],
  10:[[HEAT,[89,77],12],[420],[HEAT,[89,35],12]],
  11:[[COOL,[26,100],240],[HEAT,[132,100],480]],
  12:[[STONE,[145,25,90,54,50,80],100],[420],[COOL,[20,99,48,99],480]],
  13:[[HEAT,[40,105],600],[COOL,[130,8],60],[HEAT,[40,105],600],[COOL,[130,8],60],[HEAT,[40,105],400],[COOL,[100,112,145,112],420]],
  14:[[STONE,[12,38,54,78],60],[STONE,[148,38,105,78],60],[HEAT,[21,29],120],[HEAT,[138,29],120]],
  16:[[SAND,[80,40],70]],
  17:[[WATER,[28,30],20],[WATER,[80,64],20],[WATER,[132,40],20]],
  18:[[ERASE,[80,60],12]],
  19:[[ERASE,[122,32],12]],
  20:[[SAND,[80,36],50],[WATER,[80,36],80]],
  21:[[WATER,[80,24],50],[OIL,[80,24],50]],
  22:[[STONE,[60,42,92,54],40]],
  23:[[STONE,[142,26,42,72],80]],
  24:[[STONE,[50,26,122,54],60]],
  25:[[STONE,[132,48,88,72],50]],
  26:[[COOL,[28,76,132,76],120]],
  27:[[COOL,[24,52,136,52],90]],
  28:[[HEAT,[28,96,132,96],80]],
  29:[[HEAT,[80,28],40]],
  30:[[HEAT,[24,28],40]],
  31:[[HEAT,[80,104],240]],
  32:[[COOL,[20,10,140,10],80]],
  33:[[COOL,[68,69],60],[ERASE,[104,80],12]],
  34:[[ERASE,[63,104],8],[180],[COOL,[63,104],90]],
  35:[[ERASE,[84,68],12],[60],[ERASE,[84,28],12]],
  36:[[STONE,[80,38,122,66],60]]
};
// Najczęstsza pomyłka tam, gdzie nie da się jej odkręcić: plansza od razu mówi, co się stało.
const SLIPS = {
  19:["empty",[[ERASE,[80,32],12]]],
  22:["again",[[STONE,[8,9,34,9],40]]],
  27:["fish",[[COOL,[24,76,136,76],90]]],
  29:["again",[[HEAT,[20,90,140,90],60]]],
  30:["flood",[[HEAT,[80,28],40]]],
  33:["fish",[[ERASE,[104,80],12]]],
  35:["flood",[[ERASE,[84,28],12]]]
};
// Pomyłka, którą da się odkręcić na miejscu: deszcz tylko z jednej strony, lód nad korkiem, lód za wcześnie.
const DETOURS = {
  32:[[COOL,[28,8],3600],[COOL,[80,8],60],[COOL,[132,8],60]],
  33:[[COOL,[68,69],60],[COOL,[80,50,120,50,120,70,80,70],240],[ERASE,[104,80],12],[60],[HEAT,[104,70],300]],
  34:[[ERASE,[63,104],8],[10],[COOL,[63,104],60],[60],[HEAT,[63,104],60],[240],[COOL,[63,104],90]]
};

function dice(seed) {
  return () => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)/2**32; };
}
// Punkt na drodze palca: 0 to początek, 1 koniec.
function along(way,part) {
  const far = [0];
  for (let i=2;i<way.length;i+=2) far.push(far.at(-1)+Math.hypot(way[i]-way[i-2],way[i+1]-way[i-1]));
  const goal = far.at(-1)*part, i = Math.max(1,far.findIndex(length => length>=goal)), t = (goal-far[i-1])/(far[i]-far[i-1]) || 0;
  const [x,y,X = x,Y = y] = way.slice(2*i-2,2*i+2);
  return [x+(X-x)*t,y+(Y-y)*t];
}
// Palec obok: 10–15 px to na telefonie do 6 kratek w bok i 3 w pion.
const CLUMSY = ["obok","krzywo","na raty","za długo"];
function clumsy(plan,how,random) {
  const off = far => Math.round((random()*2-1)*far);
  return plan.flatMap(([tool,way,hold]) => {
    if (!way) return [[tool]];
    const shift = [off(6),off(3)], line = way.map((v,i) => v+(how==="krzywo" ? off(i%2 ? 3 : 6) : shift[i%2]));
    if (how==="za długo") return [[tool,line,hold],[tool,line.slice(-2),150]];
    if (how!=="na raty" || way.length<4) return [[tool,line,hold]];
    const cut = .35+random()*.35, piece = (from,to) => [tool,[0,.25,.5,.75,1].flatMap(t => along(line,from+(to-from)*t)),Math.ceil(hold*(to-from))];
    return [piece(0,cut),[40],piece(cut-.05,1)];
  });
}
// Gracz na ślepo szoruje cały ekran kolejnymi kafelkami, z góry albo z dołu, raz albo do upadłego…
function sweeps(tools) {
  const back = tools.length>1 ? [[...tools].reverse()] : [];
  const scrub = (tool,seconds,up) => {
    const r = tool===HEAT || tool===COOL ? 14 : tool===STONE ? 2 : tool===ERASE ? 8 : 6, rows = [];
    for (let y=r;y<120+r;y+=2*r) rows.push(Math.min(118,y));
    if (up) rows.reverse();
    const hold = Math.round(rows.length*18);
    return Array(Math.max(1,Math.round(seconds*60/hold))).fill([tool,rows.flatMap((y,i) => i%2 ? [158,y,1,y] : [1,y,158,y]),hold]);
  };
  return [tools,...back].flatMap(order => [3,8].flatMap(seconds => [false,true].map(up => order.flatMap(tool => scrub(tool,seconds,up)))));
}
// …albo rysuje, co popadnie.
const scribble = (tools,random) => Array.from({length:6},() => {
  const spot = () => [2+random()*156,2+random()*116];
  return [[tools[Math.floor(random()*tools.length)],[...spot(),...(random()<.3 ? [] : spot())],Math.round(20+random()*100)],[Math.round(random()*120)]];
}).flat();

// Działa w stronie: ten sam pędzel i te same kroki fizyki co pod palcem, tylko szybciej niż na zegarze.
// Jak w grze wygrana liczy się po oderwaniu palca, a porażka od razu.
function replay([n,plan,seed = 7919,{wide = false,rest = 1800} = {}]) {
  setup(n);
  assisted = wide; randomState = seed;
  let calm = 0;
  for (const [what,way,hold = what] of [...plan,[rest]]) {
    if (way && !board.tools.includes(what)) return "no tile";
    let pen;
    for (let k=0;k<hold;k++) {
      if (way) {
        tool = what;
        const spot = along(way,hold>1 ? k/(hold-1) : 0).map(Math.round), [x,y] = pen ?? spot, r = radius();
        const steps = Math.ceil(Math.max(Math.abs(spot[0]-x),Math.abs(spot[1]-y))/Math.max(1,r/2));
        for (let i=1;i<=steps;i++) brush(Math.round(x+(spot[0]-x)*i/steps),Math.round(y+(spot[1]-y)*i/steps),tool,r);
        brush(...spot,tool,r);
        pen = spot;
      }
      step();
      if (tick%6===0) calm = measure() ? calm+1 : 0;
      if (failure) return failure;
      if (!way && calm>2) return "won";
    }
  }
  return "stuck";
}
// Działa w stronie: czego trzeba na planszy, czyli co leży w skrzynce, co jest na scenie i co ma być w polach.
function survey(n) {
  setup(n);
  const box = m => board.tools.includes(m), goal = m => zones.some(z => z.m===m), here = m => cells.includes(m);
  return {tools:board.tools, practice:!!board.practice, needs:[
    (box(SAND) || box(WATER) || box(OIL)) && "sypanie", box(ERASE) && "gumka", (board.forecast || here(OIL)) && "warstwy",
    box(STONE) && "kamień", drains.length && "kratka", box(COOL) && "mróz", board.stone && "zapas kamienia", box(HEAT) && "ciepło",
    village && "domy", (goal(STEAM) || here(STEAM) || board.lid) && "para", (here(STEAM) || board.lid) && "krople",
    board.plugs && goal(ICE) && "zapora", box(STONE) && pots.length>1 && "dwa strumienie"
  ]};
}

export async function sandboxFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const step = n => ROUTE.indexOf(n)+1, place = n => step(n)+"/"+ROUTE.length+" ▾";

  async function open(save = {},[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(save)};
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/piaskownica-materialow/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.evaluate(`window.along = ${along}; window.replay = ${replay}`);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points});
    const look = () => page.evaluate(() => { const {x,y} = scene.getBoundingClientRect(); return {x,y,sx,sy,level,won,failure,moves}; });
    const g = {page, events, look,
      label:() => page.textContent("#levels"),
      begun:() => JSON.parse(events.actions.filter(a => a.action==="level_start").at(-1).detail),
      saved:() => JSON.parse(stateBox.raw),
      play:(...games) => page.evaluate(games => games.map(replay),games)};
    g.tap = async ([a,b]) => { const {x,y,sx,sy} = await look(); await page.touchscreen.tap(x+(a+.5)*sx,y+(b+.5)*sy); };
    // Pociągnięcia prawdziwym palcem: wybrany kafelek, a potem ruch co cztery klatki gry.
    g.draw = async plan => {
      const {x,y,sx,sy} = await look(), at = ([a,b]) => ({x:x+Math.min(159,Math.max(1,a+.5))*sx,y:y+Math.min(119,Math.max(1,b+.5))*sy});
      for (const [tool,way,hold] of plan) {
        if (!way) { await page.clock.runFor(tool*1000/60); continue; }
        const tile = page.locator(`[data-tool=${TILE[tool]}]`), beats = Math.ceil(hold/4);
        if (await tile.getAttribute("aria-pressed")!=="true") await tile.tap();
        await finger("touchStart",at(along(way,0)));
        for (let k=1;k<=beats;k++) {
          if (way.length>2) await finger("touchMove",at(along(way,k/beats)));
          await page.clock.runFor(hold/beats*1000/60);
        }
        await finger("touchEnd");
      }
      // Reszta dzieje się sama: woda spływa, kwiat rośnie.
      let now = await look();
      for (let i=0;i<60 && !now.won && !now.failure;i++) { await page.clock.runFor(500); now = await look(); }
      return now;
    };
    // Wybór z listy: rozdziały po kolei, terrarium na końcu.
    g.pick = async n => {
      await page.tap("#levels");
      const all = await page.locator("#pickerOverlay .grid button").allTextContents();
      if (n) await page.locator("#pickerOverlay .grid button").nth(n===FREE ? ROUTE.length : step(n)-1).tap();
      else await page.tap("#pickerOverlay > .go");
      return all;
    };
    g.close = async () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,"Błędy strony: "+errors.join("; "));
      await ctx.close();
    };
    return g;
  }

  // Każda plansza dokłada najwyżej jedną rzecz i jeden kafelek. Nowy kafelek jest na początku rozdziału sam w skrzynce.
  async function curve() {
    const g = await open();
    assert(await g.label()===place(ROUTE[0]),"na przycisku jest "+await g.label()+" zamiast "+place(ROUTE[0]));
    const chapters = await g.page.evaluate(() => CHAPTERS.map(([,boards]) => boards));
    assert(chapters.flat().join()===ROUTE.join(),"trasa: "+chapters.flat());
    const boards = Object.fromEntries((await g.page.evaluate(`(${JSON.stringify(ROUTE)}).map(${survey})`)).map((board,i) => [ROUTE[i],board]));
    // Kolejność: dwa takie same pociągnięcia w odwrotnym porządku kończą się porażką.
    const twins = ROUTE.map(n => [n,WAYS[n].map(move => {
      const same = WAYS[n].filter(([tool,way]) => way && tool===move[0]);
      return move[1] ? same.at(-1-same.indexOf(move)) : move;
    })]).filter(([n,back]) => JSON.stringify(back)!==JSON.stringify(WAYS[n]));
    const order = new Set((await g.play(...twins)).flatMap((end,i) => ["won","stuck"].includes(end) ? [] : [twins[i][0]]));
    gentleCurve(assert,"piaskownica",chapters,{
      uses:n => [...boards[n].needs,order.has(n) && "kolejność"],
      effort:n => WAYS[n].filter(([,way]) => way).length+(boards[n].practice ? 0 : 1),
      // Po dwie plansze: rzecz oczywista albo taka, która wraca w następnych rozdziałach.
      fewer:{sypanie:2,kamień:2,kratka:2,"zapas kamienia":2,ciepło:2,domy:2,kolejność:2}
    });
    const known = new Set();
    for (const list of chapters) for (const [i,n] of list.entries()) {
      const {tools} = boards[n], fresh = tools.filter(m => !known.has(m));
      assert(fresh.length<2 && (i || !fresh.length || tools.length===1),"krok "+step(n)+": za dużo kafelków naraz, "+tools);
      fresh.forEach(m => known.add(m));
    }
    await g.close();
  }

  // Droga wygrywa na każdej planszy, a na nowych także krzywa, przerwana i przytrzymana, w dowolnym układzie ziaren.
  async function ways() {
    const g = await open(), ends = await g.play(...ROUTE.map(n => [n,WAYS[n]]));
    assert(ends.every(end => end==="won"),"nie do przejścia: "+ROUTE.filter((n,i) => ends[i]!=="won"));
    const back = await g.play(...Object.entries(DETOURS).map(([n,plan]) => [+n,plan]));
    assert(back.every(end => end==="won"),"po pomyłce nie ma wyjścia: "+Object.keys(DETOURS).map((n,i) => n+" "+back[i]));
    // Olej wygrywa rozwaga, nie szczęście: lód może stać w otworze albo tuż obok, także wtedy, gdy woda ledwie płynie.
    const oil = async (wait,y) => [...new Set(await g.play(...Array.from({length:24},(_,i) =>
      [8,[[wait],[ERASE,[80,y],1],[60+20*(i%4)],[COOL,[[72,80,88][i%3],y],90]],7919+104729*i])))].join();
    const calm = [await oil(60,105),await oil(300,105)], hasty = [await oil(1,105),await oil(180,56)];
    assert(calm.join()==="won,won","dobra droga na planszy z olejem przegrywa przypadkiem: "+calm);
    assert(hasty.join()==="dirty,dirty","pośpiech albo górny korek wygrywa planszę z olejem: "+hasty);
    await g.close();
  }
  async function shaky(list) {
    const g = await open(), bad = [];
    for (const n of list) for (const how of CLUMSY) {
      const random = dice(n*31+how.length);
      const ends = await g.play(...Array.from({length:6},(_,i) => [n,clumsy(WAYS[n],how,random),7919+104729*i,{wide:i>3}]));
      if (ends.some(end => end!=="won")) bad.push(n+" "+how+": "+ends);
    }
    assert(!bad.length,"niedokładny palec nie przechodzi: "+bad.join("; "));
    await g.close();
  }
  // Od piątego kroku na ślepo nie da się przejść ocenianej planszy, a całej trasy żaden taki gracz nie przejdzie w połowie.
  const passed = Array(8).fill(0);
  async function blind(list) {
    const g = await open(), bad = [];
    const boards = await g.page.evaluate(`(${JSON.stringify(list)}).map(${survey})`);
    for (const [i,n] of list.entries()) {
      const {tools,practice} = boards[i], rated = !practice && step(n)>4;
      const washed = await g.play(...sweeps(tools).map(plan => [n,plan,7919,{rest:400}]));
      passed.forEach((_,k) => { if (washed[k%washed.length]==="won") passed[k]++; });
      if (rated && washed.includes("won")) bad.push("zamalowanie ekranu wygrywa planszę "+n);
      const random = dice(900+n), games = rated ? 24 : 0;
      const lucky = (await g.play(...Array.from({length:games},(_,k) => [n,scribble(tools,random),31+k,{rest:300}]))).filter(end => end==="won").length;
      if (lucky>7) bad.push("losowe rysowanie wygrywa planszę "+n+" "+lucky+" razy na "+games);
    }
    assert(!bad.length,bad.join("; "));
    await g.close();
  }

  // Nowe plansze prawdziwym palcem, od pierwszej do ostatniej przez „Dalej”. Reszta jest już zaliczona, więc trasa ją omija.
  async function touch(size,how,list) {
    const g = await open({done:ROUTE.filter(n => !list.includes(n))},size), {page,events} = g;
    const lines = await page.evaluate(() => LINES.pl), random = dice(size[0]);
    for (const n of list) {
      const start = g.begun(), here = "krok "+step(n)+" (plansza "+n+") "+size.join("×")+": ";
      const practice = await page.evaluate(() => !!board.practice);
      assert(start.level===n && start.step===step(n) && await g.label()===place(n),here+"otworzyło się "+JSON.stringify(start));
      assert(start.practice===practice && start.scored===!practice,here+"źle oznaczona ocena "+JSON.stringify(start));
      const bottom = {20:SAND,21:WATER}[n], guess = await page.evaluate(k => board.tools[k],how ? 1 : 0);
      if (bottom) await page.locator(`[data-tool=${TILE[guess]}]`).tap();
      if (!how && SLIPS[n]) {
        const [reason,plan] = SLIPS[n], now = await g.draw(plan);
        assert(now.failure===reason && events.speaks.at(-1).text===lines[reason],here+"pomyłka kończy się tak: "+JSON.stringify([now.failure,events.speaks.at(-1)]));
        assert(await page.evaluate(() => document.getElementById("reset").classList.contains("call")),here+"po pomyłce ↺ nie pulsuje");
        await page.clock.runFor(800);
        await g.tap([80,60]);
        const fresh = await g.look();
        assert(!fresh.failure && !fresh.moves,here+"dotknięcie po pomyłce nie zaczyna od nowa");
      }
      const now = await g.draw(how ? clumsy(WAYS[n],how,random) : WAYS[n]), result = events.levels.at(-1);
      assert(now.won,here+(now.failure || "nie da się przejść")+" palcem "+(how || "po drodze"));
      assert(result.success && result.level===n && !result.mistakes && !result.hints,here+"zły wynik "+JSON.stringify(result));
      if (bottom) {
        // Trafna i nietrafiona prognoza mają swoje zdania, a warstwy leżą już płasko: nic nie stoi słupem.
        assert(events.speaks.at(-1).text===lines[guess===bottom ? "hit" : "miss"],here+"po prognozie słychać: "+events.speaks.at(-1).text);
        const tops = await page.evaluate(() => Array.from({length:50},(_,i) => { let y = 110; while (cells[index(55+i,y)]) y--; return y; }));
        assert(Math.max(...tops)-Math.min(...tops)<20,here+"przy wygranej warstwy nie są jeszcze ułożone");
      }
      if (n!==list.at(-1)) await goNext(page,"#next");
    }
    await g.close();
  }

  // Zapis sprzed rozdziałów: zaliczenia i żarówki zostają przy swoich planszach, a start jest na nowej.
  async function oldSave() {
    let g = await open({lang:"pl",level:8,courseSig:"14:j76ftt",done:[1,2,3,4],hints:[0,1,2,0,0,2,0,0,0,0,0,0,0,0,0,0],hintsAtWin:{2:2}});
    assert(g.begun().level===16 && await g.label()===place(16),"stary zapis nie otworzył pierwszej nowej planszy: "+await g.label());
    const all = await g.pick();
    assert(all.length===ROUTE.length+1 && all.every((text,i) => i===ROUTE.length || text===i+1+([1,2,3,4].includes(ROUTE[i]) ? "✓" : "")),"zaliczenia są przy złych planszach: "+all);
    for (const [n,left] of [[1,1],[2,0],[5,0],[16,2],[14,2],[8,2]]) {
      await g.pick(n);
      assert(g.begun().level===n && await g.page.textContent("#hint small")===String(left),"plansza "+n+" ma "+await g.page.textContent("#hint small")+" żarówek zamiast "+left);
    }
    const {done,hints,hintsAtWin} = g.saved(), chosen = g.saved();
    assert(done.join()==="1,2,3,4" && hints[1]===1 && hints[2]===2 && hints[5]===2 && hintsAtWin[2]===2,"zapis się zmienił: "+JSON.stringify(chosen));
    await g.close();
    // Wybrana plansza i terrarium przetrwają wyjście z gry.
    g = await open(chosen);
    assert(g.begun().level===8,"wybrana plansza zginęła po wyjściu");
    await g.pick(FREE);
    assert(g.begun().sandbox && await g.label()==="🌱 ▾","terrarium nie jest ostatnie na liście");
    const {courseSig} = g.saved(), free = g.saved();
    await g.close();
    g = await open(free);
    assert(g.begun().level===FREE,"terrarium zginęło po wyjściu");
    await g.close();
    // Gdy wszystko jest zaliczone, „Dalej” idzie po trasie, a po ostatniej planszy do terrarium.
    for (const [n,after] of [[17,18],[36,9],[14,FREE]]) {
      g = await open({level:n,courseSig,done:ROUTE});
      assert(g.begun().level===n && (await g.draw(WAYS[n])).won,"powtórka planszy "+n+" się nie udała");
      await goNext(g.page,"#next");
      assert(g.begun().level===after,"po planszy "+n+" jest "+g.begun().level+" zamiast "+after);
      await g.close();
    }
  }

  // Trzy ekrany: palec ma w co trafić, zdania się mieszczą, całą listę da się przewinąć, a pod ⬅ nic nie leży.
  async function screens(size) {
    const g = await open({done:ROUTE},size), {page} = g, where = size.join("×")+": ";
    const bad = await page.evaluate(list => list.flatMap(n => {
      start(n);
      const wrong = [...document.querySelectorAll("main button")].filter(b => {
        const r = b.getBoundingClientRect();
        return b.offsetParent && (r.x<68 && r.y<56 || r.x<0 || r.right>innerWidth || r.bottom>innerHeight || b.id!=="goal" && (r.width<44 || r.height<44));
      }).map(b => n+" "+(b.id || b.dataset.tool));
      const text = $("goal"), task = $("task").getBoundingClientRect(), frame = $("frame").getBoundingClientRect(), r = text.getBoundingClientRect();
      if (text.scrollWidth>text.clientWidth+1 || r.right>innerWidth || task.bottom>frame.top+1 && r.x<frame.right-1) wrong.push(n+" tekst");
      return wrong;
    }),ROUTE);
    assert(!bad.length,where+"nie mieści się "+bad);
    await page.tap("#levels");
    const list = await page.evaluate(() => {
      const wrong = [], close = document.querySelector("#pickerOverlay > .go"), box = $("pickerOverlay").getBoundingClientRect();
      for (const b of $("pickerOverlay").querySelectorAll(".grid button")) {
        b.scrollIntoView({block:"nearest"});
        const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if (r.width<44 || r.height<44 || r.x<68 && r.y<56 || !b.contains(hit) || b.scrollWidth>b.clientWidth) wrong.push(b.textContent);
      }
      const r = close.getBoundingClientRect();
      if (r.height<44 || r.bottom>box.bottom || box.bottom>innerHeight || box.x<0 || box.right>innerWidth) wrong.push("okno");
      return wrong;
    });
    assert(!list.length,where+"na liście plansz nie da się dotknąć "+list);
    await page.locator("#pickerOverlay .grid button").nth(0).tap();
    assert(g.begun().level===ROUTE[0],where+"pierwszy kafelek listy to nie pierwsza plansza");
    await g.close();
  }

  const PHONE = [411,840], NARROW = [360,740], WIDE = [840,385], split = (list,parts) => Array.from({length:parts},(_,k) => list.filter((_,i) => i%parts===k));
  const [some,others] = split(NEW,2);
  const problems = [], jobs = [
    ["Krzywa",curve],["Drogi",ways],["Stary zapis",oldSave],
    ["Palec",() => touch(PHONE,"",NEW.slice(0,11))],["Palec",() => touch(PHONE,"",NEW.slice(11))],
    ["Palec na raty",() => touch(NARROW,"na raty",some)],["Palec obok",() => touch(WIDE,"krzywo",others)],
    ...split(NEW,3).map(list => ["Niedokładny palec",() => shaky(list)]),
    ...split(ROUTE,3).map(list => ["Na ślepo",() => blind(list)]),
    ...[PHONE,NARROW,WIDE].map(size => ["Ekran",() => screens(size)])
  ];
  await Promise.all(Array.from({length:3},async () => {
    for (let job;(job = jobs.shift());) await job[1]().catch(error => problems.push(job[0]+": "+String(error.message).split("\n")[0]));
  }));
  if (Math.max(...passed)>=ROUTE.length/2) problems.push("Na ślepo: samym zamalowywaniem da się przejść "+Math.max(...passed)+" plansz z "+ROUTE.length);
  assert(!problems.length,"\n    "+problems.sort().join("\n    "));
  return ROUTE.length+" plansz, "+NEW.length+" nowych palcem, także niedokładnym; na ślepo najwyżej "+Math.max(...passed)+"; stary zapis cały";
}
