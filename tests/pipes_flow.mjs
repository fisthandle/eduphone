// „Woda do kwiatka”, plansze 37–81: dziecko buduje wodociąg z rur ze skrzynki i samo odkręca kran.
// Niezależny solver, łagodna krzywa, ślepe strategie, gra prawdziwym dotykiem, próby wody, podpowiedzi, zapis i lista plansz.
import fs from "node:fs";
import vm from "node:vm";
import {gentleCurve} from "./curve.mjs";

const GAME = new URL("../kids-library/games/doprowadz-wode/", import.meta.url);
const OLD = 36; // tyle plansz z obracaniem rur ma gra od początku
const GOAL = "Zbuduj wodociąg i podlej ogród.";
const KIND = {I:5,L:3,T:7,X:15}, NAME = {I:"Prosta rura",L:"Kolanko",T:"Trójnik",X:"Mostek"};
const turned = m => [...new Set([0,1,2,3].map(t => (m<<t | m>>4-t) & 15))];
const ROCK = 16;

// Własny odczyt danych planszy: krany, kwiatki, skały i stare rury z adresów „kolumna, rząd, wyloty”.
function read([title,w,h,taps,flowers,rocks,old,crate],k) {
  const list = text => (text.match(/\S+/g) || []).map(([x,y,...sides]) => [y*w + +x,sides.reduce((m,s) => m | 1<<"URDL".indexOf(s),0)]);
  const nets = text => text.split("|").flatMap((part,c) => list(part).map(end => [...end,c+1]));
  const board = {nr:OLD+k+1,title,w,h,taps:nets(taps),flowers:nets(flowers),rocks:list(rocks).map(([i]) => i),old:list(old),crate:[...crate]};
  board.start = Array(w*h).fill(0);
  for (const i of board.rocks) board.start[i] = ROCK;
  for (const [i,m] of [...board.taps,...board.flowers,...board.old]) board.start[i] = m;
  return board;
}

// Dokąd dociera woda: kolory, końce otwarte na wolną trawę i to, czy coś już przepadło (ściana, skała, zły bok, zła woda).
function flood({w,h,taps,flowers},grid) {
  const colour = new Map(), open = [], queue = taps.map(([i,,c]) => [i,-1,c]);
  let spoiled = false;
  for (const [i,from,c] of queue) {
    const across = grid[i]===15 && from%2, lane = across ? i+.5 : i;
    if (colour.has(lane)) { spoiled ||= colour.get(lane)!==c; continue; }
    colour.set(lane,c);
    const out = grid[i]!==15 ? grid[i] : across ? 10 : 5;
    for (let d=0;d<4;d++) {
      if (!(out>>d&1) || d===from) continue;
      const x = i%w+[0,1,0,-1][d], y = Math.floor(i/w)+[-1,0,1,0][d], j = y*w+x, back = (d+2)%4;
      const inside = x>=0 && y>=0 && x<w && y<h;
      if (inside && !grid[j]) open.push([j,back,c]);
      else if (inside && grid[j]>>back&1) queue.push([j,back,c]);
      else spoiled = true;
    }
  }
  spoiled ||= flowers.some(([i,,c]) => colour.has(i) && colour.get(i)!==c);
  return {colour,open,spoiled,win:!spoiled && !open.length && flowers.every(([i]) => colour.has(i))};
}

// Solver nie idzie za wodą, tylko wypełnia pola po kolei od lewego górnego rogu. Sąsiednie wyloty muszą się
// spotkać, części nie może zabraknąć, a na końcu wszystko musi być mokre. Zwraca każdy szczelny wodociąg.
function networks(board) {
  const {w,h,start,old,crate} = board, spare = {}, grid = [], laid = [], found = [], loose = new Map(old);
  for (const kind of crate) spare[kind] = (spare[kind] || 0)+1;
  // [połączone wyloty, część, maska na planszy]; mostek może też służyć jako zwykła prosta
  const pieces = [[0,"",0],...Object.keys(spare).flatMap(kind => turned(KIND[kind]).map(m => [m,kind,m])),...(spare.X ? [[5,"X",15],[10,"X",15]] : [])];
  (function scan(i) {
    if (i===w*h) {
      const {colour,win} = flood(board,grid.map((m,j) => m || (start[j]===ROCK ? ROCK : 0)));
      if (win && grid.every((m,j) => !m || colour.has(j) && (m!==15 || colour.has(j+.5)))) found.push(laid.slice());
      return;
    }
    const above = i>=w ? grid[i-w]>>2&1 : 0, before = i%w ? grid[i-1]>>1&1 : 0;
    const choices = !start[i] ? pieces : start[i]===ROCK ? [[0,"",0]] : loose.has(i) ? [[0,"",0],[start[i],"",0]] : [[start[i],"",0]];
    for (const [m,kind,real] of choices) {
      if ((m&1)!==above || (m>>3&1)!==before || (i%w===w-1 && m&2) || (i>=w*(h-1) && m&4) || (kind && !spare[kind])) continue;
      if (kind) spare[kind]--;
      grid[i] = m; laid[i] = real;
      scan(i+1);
      if (kind) spare[kind]++;
    }
  })(0);
  return found;
}

// Budowanie bez planu: strategia wybiera jedną z części, które w tym miejscu od razu nie są bez sensu.
function blindly({w,...board},choose) {
  const grid = board.start.slice(), spare = board.crate.slice();
  for (let now = flood({w,...board},grid);;) {
    if (now.win) return true;
    if (!now.open.length) return false;
    const [cell,entry] = now.open[0], moves = [];
    for (const kind of new Set(spare)) for (const m of turned(KIND[kind])) {
      if (!(m>>entry&1)) continue;
      grid[cell] = m;
      const next = flood({w,...board},grid);
      const far = Math.min(...next.open.flatMap(([i,,c]) => board.flowers.filter(f => f[2]===c)
        .map(([f]) => Math.abs(i%w-f%w)+Math.abs(Math.floor(i/w)-Math.floor(f/w)))),next.win ? -1 : 99);
      if (next.win || !next.spoiled && next.open.length) moves.push({kind,m,far,next});
    }
    grid[cell] = 0;
    if (!moves.length) return false;
    const pick = choose(moves);
    grid[cell] = pick.m;
    spare.splice(spare.indexOf(pick.kind),1);
    now = pick.next;
  }
}
const nearest = moves => Math.min(...moves.map(m => m.far));
const BLIND = {
  "po kolei ze skrzynki":moves => moves[0],
  "najbliżej kwiatka":moves => moves.find(m => m.far===nearest(moves)),
  "najbliżej kwiatka, od końca":moves => moves.findLast(m => m.far===nearest(moves)),
  "na maksa, najdalej":moves => moves.reduce((a,b) => b.far>a.far ? b : a),
  "prosto, aż się da":moves => { const plain = moves.filter(m => m.kind==="I"), list = plain.length ? plain : moves; return list.find(m => m.far===nearest(list)); }
};
// Najmniej części na drodze od kranu do kwiatka, gdyby każdej było pod dostatkiem.
function shortest({w,h,start,taps:[[tap,out]],flowers:[[flower,inlet]]}) {
  const beside = (i,m) => [i>=w ? i-w : -1,i%w<w-1 ? i+1 : -1,i<w*(h-1) ? i+w : -1,i%w ? i-1 : -1][Math.log2(m)];
  const goal = beside(flower,inlet), queue = [[beside(tap,out),1]], seen = new Set([queue[0][0]]);
  for (const [i,parts] of queue) {
    if (i===goal) return parts;
    for (const m of [1,2,4,8]) {
      const next = beside(i,m);
      if (next>=0 && !start[next] && !seen.has(next)) { seen.add(next); queue.push([next,parts+1]); }
    }
  }
}
const laid = plan => plan.filter(Boolean).length;
// Co trzeba umieć na planszy budowania, policzone z jej części i ze wszystkich rozwiązań.
function needs(board) {
  const {taps,flowers,rocks,old,crate,plans} = board, least = Math.min(...plans.map(laid));
  const single = taps.length===1 && flowers.length===1 && !old.length;
  return ["budowanie",rocks.length && "skała",least<crate.length && "zbędna rura",single && least>shortest(board) && "okrężna droga",
    crate.includes("T") && "trójnik",old.length && "stara rura",taps.length>1 && "drugi kran",crate.includes("X") && "mostek"];
}
function boardsAreSound(boards,practice,assert) {
  assert(boards.length===45,"Nowych plansz jest "+boards.length);
  assert(new Set(boards.map(b => JSON.stringify([b.w,b.h,b.start,b.crate]))).size===45,"Dwie plansze są takie same");
  let seed = 11;
  const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
  for (const board of boards) {
    const {nr,w,h,crate,start} = board;
    board.plans = networks(board);
    assert(board.plans.length,"Planszy "+nr+" nie da się ułożyć");
    assert(start.length===w*h && crate.length<=10,"Plansza "+nr+" nie mieści się na ekranie");
    if (practice.includes(nr)) {
      // Ręka z pierwszych trzech budów niesie pierwszą rurę ze skrzynki na pole przed kranem, więc ta rura musi tam pasować.
      const {open:[[first]]} = flood(board,start);
      assert(crate.length<4,"Rozgrzewka "+nr+" ma za dużo rur");
      assert(nr>OLD+3 || board.plans.some(plan => turned(KIND[crate[0]]).includes(plan[first])),"Ręka na planszy "+nr+" pokazuje złą rurę");
      continue;
    }
    for (const [name,choose] of Object.entries(BLIND)) assert(!blindly(board,choose),"Strategia „"+name+"” wygrywa planszę "+nr);
    let lucky = 0;
    for (let game=0;game<300;game++) lucky += blindly(board,moves => moves[random(moves.length)]);
    assert(lucky<=30,"Losowe części wygrywają planszę "+nr+" "+lucky+" razy na 300");
  }
}

export async function pipesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar gry stoi i rusza tylko na polecenie. Palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.sounds = 0;
      for (const name of ["createOscillator","createBufferSource"]) {
        const make = AudioContext.prototype[name];
        AudioContext.prototype[name] = function() { window.sounds++; return make.call(this); };
      }
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/doprowadz-wode/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const wait = ms => page.clock.fastForward(ms);
    const label = () => page.textContent("#lvlLabel");
    // Środek przycisku, pod warunkiem że palec naprawdę w niego trafi.
    async function at(selector,n=0) {
      const spot = await page.evaluate(([sel,k]) => {
        const el = document.querySelectorAll(sel)[k], r = el?.getBoundingClientRect();
        if (!r || el.disabled || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        return el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },[selector,n]);
      assert(spot,"Nie da się dotknąć "+selector+" nr "+n);
      return spot;
    }
    async function tap(selector,n) {
      const spot = await at(selector,n);
      await send("touchStart",spot);
      await send("touchEnd");
      await wait(20);
    }
    async function drag(from,to,{release=true} = {}) {
      await send("touchStart",from);
      for (const t of [.3,.7,1]) await send("touchMove",[from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t]);
      if (release) { await send("touchEnd"); await wait(200); }
    }
    const cell = i => at("#tiles button",i), slot = k => at("#crate button",k);
    // Co leży na planszy, a co w skrzynce, odczytane tak samo z każdej planszy.
    const look = () => page.evaluate(() => ({
      grid:board.cells.map(c => c.part===undefined ? 0 : rotate(c.mask,c.turns)),
      crate:[...document.querySelectorAll("#crate button")].map(b => b.ariaLabel.startsWith("Puste") ? "" : b.ariaLabel.split(" w ")[0]),
      open, won, moves:taps, traces:trace.length
    }));
    async function put(kind,i) {
      const k = (await look()).crate.indexOf(NAME[kind]);
      assert(k>=0,"W skrzynce nie ma już części "+kind);
      await drag(await slot(k),await cell(i));
      return k;
    }
    // Układa brakujące części planu i obraca je stukaniem.
    async function build(plan) {
      for (const [i,wanted] of plan.entries()) {
        let {grid} = await look();
        if (!wanted || grid[i]===wanted) continue;
        if (!grid[i]) await put(Object.keys(KIND).find(kind => turned(KIND[kind]).includes(wanted)),i);
        for (let n=0;(await look()).grid[i]!==wanted;n++) {
          assert(n<4,"Część na polu "+i+" nie daje się obrócić");
          await tap("#tiles button",i);
        }
      }
    }
    const faucet = board => tap("#tiles button",board.taps[0][0]);
    // Odkręca kran i przewija do końca próby: wygranej albo zakręcenia po wycieku.
    const run = async board => { await faucet(board); await wait(4500); };
    const go = nr => page.evaluate(i => loadLevel(i),nr-1);
    // Obraz całego ogrodu ze skrzynką albo jednego pola jako jedna liczba. Zegar stoi, więc najpierw nowa klatka.
    async function picture(i) {
      await wait(50);
      return page.evaluate(k => {
        const {data} = ctx.getImageData(...k===undefined ? [0,0,canvas.width,canvas.height]
          : [left+size*(k%board.w),topY+size*Math.floor(k/board.w),size,size].map(v => Math.round(v*ratio)));
        let sum = 0;
        for (let j=0;j<data.length;j+=4) sum = (sum*31+data[j]*7+data[j+1]*3+data[j+2])|0;
        return sum;
      },i);
    }
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,send,wait,label,at,tap,drag,cell,slot,look,put,build,faucet,run,go,picture,actions,clean,stateBox,
      saved:() => JSON.parse(stateBox.raw),close:() => page.close()};
  }
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});
  async function on(width,height,play) {
    const ctx = await phone(width,height);
    try { return await play(ctx); } finally { await ctx.close(); }
  }

  // Zapis z gry sprzed budowania: trzy zaliczone ogródki, podpowiedzi zużyte na drugim i czwartym.
  const before = {solved:[0,1,2],solvedKeys:["4|4|1|01 21 23","4|4|2|00 02 32","4|4|3|03 01 21 20 30"],courseSig:"36:155poaq",
    maxUnlocked:3,curLevel:3,hints:{1:1,3:2},hintsAtWin:{1:1}};
  const {keys,sigs,gardens} = await on(411,840,async ctx => {
    const g = await open(ctx,{raw:JSON.stringify(before)});
    const {solved,hints,...game} = await g.page.evaluate(() => ({solved:state.solved,hints:state.hints,keys:LEVEL_KEYS,
      sigs:Object.fromEntries([36,72,81].map(n => [n,KidsCourse.signature(LEVEL_KEYS.slice(0,n))])),
      gardens:LEVELS.map(({cells}) => ({masks:cells.map(c => c.mask),taps:cells.filter(c => c.source).length,crooked:cells.filter(c => c.turns).length}))}));
    assert(game.sigs[36]===before.courseSig,"Pierwsze 36 plansz się zmieniło, więc stare zaliczenia przepadną");
    assert(solved.join()==="0,1,2" && hints[1]===1 && hints[3]===2,"Stary zapis stracił zaliczenia albo zużyte podpowiedzi: "+JSON.stringify({solved,hints}));
    assert((await g.label()).startsWith("4/") && await g.page.textContent("#hintBtn")==="💡0","Stary zapis otwiera "+await g.label()+" z podpowiedziami "+await g.page.textContent("#hintBtn"));
    g.clean();
    return game;
  });
  const finished = count => ({solved:keys.slice(0,count).map((_,i) => i),solvedKeys:keys.slice(0,count),maxUnlocked:35,curLevel:count-1,hints:{}});
  const done = {...finished(36),courseSig:sigs[36]};
  // Gotowe rury: najpierw samo obracanie, potem trójnik, mostek i drugi kran. Trudność to liczba krzywych rur.
  gentleCurve(assert,"Obracanie rur",[0,6,12,18,24,30].map(k => gardens.slice(k,k+6)),{effort:({crooked}) => crooked,
    uses:({masks,taps}) => ["obracanie",masks.some(m => [7,11,13,14].includes(m)) && "trójnik",masks.includes(15) && "mostek",taps>1 && "drugi kran"]});
  await on(411,840,async ctx => {
    const g = await open(ctx,{raw:JSON.stringify(done)});
    assert(await g.label()==="37/81" && await g.page.locator("#crate button").count()>0,"Po 36 zaliczonych ogródkach nie czeka budowanie z części, tylko "+await g.label());
  });

  const {PIPELINES,CHAPTERS,PRACTICE} = vm.runInNewContext(fs.readFileSync(new URL("build.js",GAME),"utf8")+";({PIPELINES,CHAPTERS,PRACTICE})");
  const boards = PIPELINES.map(read), board = nr => boards[nr-OLD-1];
  boardsAreSound(boards,PRACTICE,assert);
  const route = [...CHAPTERS].flatMap(list => [...list]), stepOf = nr => (route.indexOf(nr)+1 || nr-OLD)+OLD;
  assert(route.length===45 && boards.every(b => route.includes(b.nr)),"Trasa budowania gubi albo powtarza plansze: "+route);
  gentleCurve(assert,"Budowanie rur",[...CHAPTERS].map(list => [...list].map(board)),{uses:needs,effort:({plans}) => Math.min(...plans.map(laid))});

  // Dawny zapis z trzema ogródkami i dwiema budowami: budowy nie otwierają całej listy obracania.
  await on(411,840,async ctx => {
    const solved = [0,1,2,36,37], g = await open(ctx,{raw:JSON.stringify({solved,solvedKeys:solved.map(i => keys[i]),courseSig:sigs[72],maxUnlocked:3,curLevel:38,hints:{}})});
    await g.tap("#lvlLabel");
    await g.tap("#turnPage");
    const locks = await g.page.locator("#pickerGrid .p-btn").evaluateAll(list => list.map(b => b.disabled));
    assert(g.saved().solved.join()===solved.join() && locks.indexOf(true)===6,"Po aktualizacji zaliczone budowy otwierają obracanie: "+locks);
    g.clean();
  });

  // Zapis z gry, w której budów było 36, a 17 jest zaliczonych: nic nie ginie, czeka nowa plansza, a „Dalej” omija zaliczone.
  await on(360,740,async ctx => {
    const g = await open(ctx,{raw:JSON.stringify({...finished(53),courseSig:sigs[72],hints:{41:2}})}), small = board(route[4]);
    const start = g.actions("level_start")[0], {solved,hints} = g.saved();
    assert(solved.length===53 && hints[41]===2,"Zapis z 72 planszami zgubił zaliczenia albo podpowiedzi");
    assert(await g.label()==="41/81" && start.level===small.nr && start.step===41 && start.practice,"Zamiast nowej planszy ze skałą czeka "+await g.label()+" "+JSON.stringify(start));
    await g.tap("#lvlLabel");
    assert(await g.page.locator("#pickerGrid .done").count()===17 && !await g.page.locator("#pickerGrid .done:disabled").count(),"Zaliczona budowa zamknęła się na liście");
    await g.tap("#pickerClose");
    await g.build(small.plans[0]);
    await g.run(small);
    await goNext(g.page,"#nextBtn");
    assert(await g.label()==="43/81","Po nowej planszy „Dalej” prowadzi na "+await g.label());
    g.clean();
  });

  // Od pierwszej budowy: naturalne gesty, nauka, próby wody z śladem i kolejne plansze.
  async function beginning(ctx) {
    const g = await open(ctx,{raw:JSON.stringify(done)}), {page,events} = g, [first,second,third,fourth] = boards;
    const goals = () => events.speaks.filter(s => s.text===GOAL).length;
    assert(goals()===1,"Karta nie mówi celu budowania");

    // Odkręcenie pustego kranu to zabawa: tryska, zostaje kałuża, ale nie liczy się jako próba.
    await g.run(first);
    let now = await g.look();
    assert(!now.open && now.traces===1 && !events.levels.length,"Pusty kran nie zostawił śladu albo liczy się jak porażka");
    await g.put("I",first.plans[0].findIndex(Boolean));
    assert((await g.look()).grid.join()===first.plans[0].join(),"Rura nie leży tam, gdzie puścił ją palec");
    await g.run(first);
    let result = events.levels.at(-1);
    assert((await g.look()).won && events.levels.length===1 && result.success && result.level===37 && !result.mistakes && result.moves===1,"Zły wynik pierwszej budowy: "+JSON.stringify(result));

    // Druga plansza bez przeciągania: dotknij części, potem trawy. Krzywe kolanko cieknie, a wynik pamięta tę próbę.
    await goNext(page,"#nextBtn");
    assert(await g.label()==="38/81" && goals()===2,"Druga budowa nie przypomina celu");
    const spot = second.plans[0].findIndex(Boolean);
    await g.tap("#crate button",0);
    await g.tap("#tiles button",spot);
    now = await g.look();
    assert(now.grid[spot] && !now.crate[0],"Dotknięcie części, a potem trawy, nie kładzie rury");
    await g.run(second);
    now = await g.look();
    result = events.levels.at(-1);
    assert(!now.won && !now.open && now.traces && events.levels.length===2 && !result.success && result.mistakes===1,"Nieudana próba nie została zapisana: "+JSON.stringify(result));
    assert(events.saves.length && g.saved().build.failed===1,"Zapis nie pamięta nieudanej próby");
    await g.run(second);
    assert(events.levels.length===2,"Drugie odkręcenie bez zmian liczy się jak nowa próba");
    await g.build(second.plans[0]);
    await g.run(second);
    result = events.levels.at(-1);
    assert(events.levels.length===3 && result.success && result.mistakes===1 && result.moves===1,"Wygrana zgubiła nieudaną próbę: "+JSON.stringify(result));
    await goNext(page,"#nextBtn");
    assert(await g.label()==="39/81" && goals()===2,"Trzecia budowa znowu czyta ten sam cel");
    await g.build(third.plans[0]);
    // Nowa plansza w trakcie płynięcia wody nie gubi wygranej.
    await g.faucet(third);
    await g.tap("#resetBtn");
    assert(events.levels.at(-1).success && events.levels.at(-1).level===39 && g.saved().solved.includes(38),"Reset w trakcie płynięcia wody zgubił wygraną");
    assert(!(await g.look()).grid.some(Boolean) && !g.saved().build,"Reset nie opróżnił planszy");
    assert(g.actions("level_start").slice(0,3).every(e => e.practice && e.scored===false),"Nauka gestów liczy się do opanowania");

    // Ręka pokazuje gest tylko na trzech pierwszych budowach, a do kranu zaprasza dopiero, gdy leżą wszystkie rury.
    await page.evaluate(() => { const paint = paintHand; paintHand = (...at) => { hands++; paint(...at); }; });
    const hand = async () => { await page.evaluate("hands = 0"); await g.wait(5000); await g.wait(50); return page.evaluate("hands>0"); };
    const lay = ({plans:[plan]},kind) => g.put(kind,plan.findIndex(m => turned(KIND[kind]).includes(m)));
    await g.go(39);
    assert(await hand(),"Ręka nie pokazuje, jak położyć pierwszą rurę");
    await lay(third,"I");
    assert(!await hand(),"Ręka zaprasza do kranu, choć w skrzynce leży jeszcze kolanko");
    await lay(third,"L");
    assert(await hand(),"Ułożona budowa nie zaprasza do kranu");
    for (const nr of PRACTICE.filter(nr => nr>OLD+3)) {
      await g.go(nr);
      assert(!await hand(),"Na planszy "+nr+" ręka układa rurę za dziecko");
      await lay(board(nr),board(nr).crate[0]);
      assert(!await hand(),"Na planszy "+nr+" ręka namawia do odkręcenia kranu");
    }

    // Czwarta plansza stoi nieruchomo, więc każda zmiana obrazu to odpowiedź na dotyk.
    await g.go(40);
    assert(!("practice" in g.actions("level_start").at(-1)),"Czwarta budowa nadal jest rozgrzewką");
    const lawn = fourth.start.findIndex(m => !m), {taps:[[tapCell]],flowers:[[flower]]} = fourth;
    for (const [what,touch] of [["kran",() => g.tap("#tiles button",tapCell)],["trawa",() => g.tap("#tiles button",lawn)],
      ["kwiatek",() => g.tap("#tiles button",flower)],["rura w skrzynce",() => g.tap("#crate button",1)]]) {
      await g.go(40);
      const [still,quiet] = [await g.picture(),await page.evaluate("sounds")];
      await touch();
      await g.wait(120);
      assert(await g.picture()!==still && await page.evaluate("sounds")>quiet,"Pierwsze dotknięcie bez odpowiedzi: "+what);
    }
    assert(events.levels.length===4,"Samo dotykanie zapisało wynik");
    // Po zakręceniu wody kałuża zostaje na trawie przed otwartym końcem.
    await g.go(40);
    const puddle = tapCell+1, dry = await g.picture(puddle);
    await g.run(fourth);
    assert(await g.picture(puddle)!==dry,"Po próbie nie widać, gdzie uciekła woda");
    // Trzy nieudane próby otwierają wspólne wyjście: pulsuje lista plansz.
    await g.go(40);
    const near = fourth.plans[0].findIndex(Boolean);
    await g.put("L",near);
    for (let n=0;n<3;n++) {
      await g.run(fourth);
      await g.tap("#tiles button",near);
    }
    assert(events.levels.slice(-3).every((l,n) => !l.success && l.mistakes===n+1),"Trzy próby zapisane jako "+JSON.stringify(events.levels.slice(-3)));
    assert(await page.locator("#lvlLabel[data-kids-exit]").count()===1,"Po trzech próbach nie ma wyjścia z trudnej planszy");
    g.clean();
  }

  // Palec na wąskim telefonie: zamiany, powroty, przerwane gesty, zapis w połowie i obrót ekranu.
  async function fingers(ctx) {
    const board = boards.find(b => b.rocks.length && b.crate.includes("I") && b.crate.includes("L") && b.nr>42), {nr} = board;
    const place = stepOf(nr)+"/81";
    let g = await open(ctx,{raw:JSON.stringify({curLevel:nr-1,courseSig:sigs[81]})});
    assert(await g.label()===place,"Zapisana budowa nie otwiera się po powrocie");
    const free = board.start.flatMap((m,i) => m ? [] : [i]), [p,q] = [free[0],free.at(-1)];

    const slotK = await g.put("L",p);
    await g.put("I",q);
    await g.tap("#tiles button",p);
    await g.drag(await g.cell(p),await g.cell(q));
    let now = await g.look();
    // Kolanko obrócone o ćwierć zachowuje obrót także po zamianie z prostą rurą.
    assert(now.grid[p]===10 && now.grid[q]===12,"Dwie rury nie zamieniły się miejscami: "+now.grid);
    const {moves} = now;
    // Skała nie przyjmuje rury, a przerwany gest niczego nie zmienia.
    // Rura unosi się nad palcem, więc palec trafia trochę poniżej środka skały.
    const [x,y] = await g.cell(board.rocks[0]);
    await g.drag(await g.cell(q),[x,y+.35*await g.page.evaluate("size")]);
    now = await g.look();
    assert(now.grid[q]===12 && now.moves===moves,"Rura odłożona na skałę nie wróciła na swoje miejsce");
    for (const stop of [() => g.send("touchCancel"),() => g.page.evaluate(() => window.dispatchEvent(new Event("blur")))]) {
      await g.drag(await g.cell(q),await g.cell(free[1]),{release:false});
      assert(!(await g.look()).grid[q],"Rura nie idzie za palcem");
      await stop();
      await g.send("touchEnd").catch(() => {});
      await g.wait(200);
      now = await g.look();
      assert(now.grid[q]===12 && now.moves===moves,"Przerwany gest zgubił rurę");
    }
    // Poza planszą rura wraca do skrzynki tak ułożona jak na początku.
    await g.drag(await g.cell(q),await g.slot(slotK));
    now = await g.look();
    assert(!now.grid[q] && now.crate[slotK]===NAME.L,"Rura nie wróciła do skrzynki");
    await g.put("L",q);
    assert((await g.look()).grid[q]===6,"Rura ze skrzynki pamięta stary obrót");

    // Wyjście w połowie, powrót i obrót telefonu zostawiają tę samą budowę.
    await g.tap("#tiles button",q);
    now = await g.look();
    g.clean();
    await g.close();
    g = await open(ctx,g.stateBox);
    let back = await g.look();
    assert(await g.label()===place && back.grid.join()===now.grid.join() && back.moves===now.moves,"Powrót do gry zgubił budowę");
    await g.page.setViewportSize({width:740,height:360});
    await g.wait(50);
    back = await g.look();
    assert(back.grid.join()===now.grid.join(),"Obrót telefonu zgubił budowę");
    await g.page.setViewportSize({width:360,height:740});
    await g.wait(50);

    // Podpowiedzi: wskazują, nie układają. Po dwóch koniec, także po resecie i powrocie.
    await g.tap("#resetBtn");
    const empty = (await g.look()).grid.join();
    for (const left of [1,0]) {
      const still = await g.picture();
      await g.tap("#hintBtn");
      await g.wait(120);
      assert(await g.page.textContent("#hintBtn")==="💡"+left && (await g.look()).grid.join()===empty,"Podpowiedź sama ułożyła rurę albo się nie policzyła");
      assert(await g.picture()!==still,"Podpowiedzi nie widać");
    }
    const {cell} = g.actions("hint").at(-1);
    assert(board.plans.some(plan => plan[cell]),"Podpowiedź wskazuje pole poza każdym rozwiązaniem: "+cell);
    await g.tap("#hintBtn");
    assert(g.actions("hint").length===2 && g.actions("hint_blocked").length===1,"Trzecia podpowiedź");
    await g.tap("#resetBtn");
    assert(await g.page.textContent("#hintBtn")==="💡0","Reset odnowił podpowiedzi");
    await g.close();
    g = await open(ctx,g.stateBox);
    assert(await g.page.textContent("#hintBtn")==="💡0","Powrót odnowił podpowiedzi");
    await g.build(board.plans[0]);
    await g.run(board);
    assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Wygrana nie pamięta podpowiedzi: "+JSON.stringify(g.events.levels.at(-1)));
    g.clean();
  }

  // Lista plansz, a potem dziewięć małych plansz wprowadzających i siedem większych, każda wszystkimi drogami.
  async function chapters(ctx) {
    const g = await open(ctx,{raw:JSON.stringify(before)}), {page,events} = g;
    await g.tap("#lvlLabel");
    assert(await page.locator("#pickerGrid .p-btn").count()===36 && await page.locator("#pickerGrid .cur").textContent()==="4","Lista nie zaczyna się od bieżącego ogródka");
    await g.tap("#buildPage");
    const locks = await page.locator("#pickerGrid .p-btn").evaluateAll(list => list.map(b => b.disabled));
    assert(locks.length===45 && locks.indexOf(true)===3 && locks.lastIndexOf(false)===2,"Na liście powinny czekać trzy pierwsze budowy: "+locks);
    await g.tap("#pickerGrid .p-btn",0);
    assert(await g.label()==="37/81","Lista nie otwiera pierwszej budowy");
    await g.build(boards[0].plans[0]);
    await g.run(boards[0]);
    assert(g.saved().maxUnlocked===3 && g.saved().curLevel===37,"Budowa odblokowała stare plansze albo nie prowadzi dalej");

    // Dwa kolanka łączą niebieski kran ze złotym. Taka próba przegrywa, a miejsce spotkania zostaje oznaczone.
    const two = boards.find(b => b.nr===68), mixed = Array(two.w*two.h).fill(0), meet = 9;
    mixed[meet] = 12; mixed[meet+two.w] = 3;
    await g.go(two.nr);
    await g.build(mixed);
    await g.wait(300);
    const calm = await g.picture(meet);
    await g.run(two);
    assert(!events.levels.at(-1).success && events.levels.at(-1).mistakes===1 && await g.picture(meet)!==calm,"Mieszanie wody wygrywa albo nie zostawia znaku");

    // Podpowiedź bierze się z rozwiązania, które gra znajduje sama, więc musi je znaleźć na każdej budowie.
    const helpless = await page.evaluate(() => BOARDS.flatMap((b,i) => b.crate && !pipelines(b).length ? [i+1] : []));
    assert(!helpless.length,"Podpowiedź nie zna rozwiązania plansz "+helpless);

    const sample = [42,43,48,54,60,66,72,...route.filter(nr => nr>72)].map(board);
    for (const board of sample) {
      await g.go(board.nr);
      await g.tap("#hintBtn");
      const tip = g.actions("hint").at(-1);
      assert(tip.level===board.nr && board.plans.some(plan => plan[tip.cell]) && !board.start[tip.cell],"Podpowiedź na planszy "+board.nr+" wskazuje złe pole: "+JSON.stringify(tip));
      for (const [n,plan] of board.plans.entries()) {
        await g.go(board.nr);
        await g.build(plan);
        // Część, która nie jest potrzebna, może leżeć obok.
        const {crate,grid} = await g.look(), extra = crate.findIndex(Boolean), dry = board.start.findIndex((m,i) => !m && !grid[i]);
        if (extra>=0) await g.drag(await g.slot(extra),await g.cell(dry));
        const wins = events.levels.length, placed = (await g.look()).moves;
        await g.run(board);
        const result = events.levels.at(-1);
        assert(events.levels.length===wins+1 && result.success && result.level===board.nr && !result.mistakes && result.moves===placed,
          "Plansza "+board.nr+", droga "+(n+1)+" z "+board.plans.length+": "+JSON.stringify(result));
      }
    }
    assert(await page.evaluate(() => state.solved.length)===3+1+sample.length,"Nie wszystkie wygrane się zapisały");
    g.clean();
  }

  await Promise.all([on(411,840,beginning),on(360,740,fingers),on(840,385,chapters)]);
}
