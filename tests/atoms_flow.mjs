// „Atomy na lodzie”: cała trasa prawdziwym dotykiem, wiązania, boty, podpowiedzi, przeskoki i lektor.
import fs from "node:fs";
import vm from "node:vm";

const GAME = new URL("../kids-library/games/atomy-na-lodzie/", import.meta.url);
const STEP = {U:[-1,0], R:[0,1], D:[1,0], L:[0,-1]};
const WAYS = Object.keys(STEP);
const WAKE = 20_000;

// Niezależny model planszy. Wygrana to kształt ze wzoru, a nie reguła rączek z gry.
const {MOLECULES, LESSONS} = vm.runInNewContext(fs.readFileSync(new URL("boards.js",GAME),"utf8")+";({MOLECULES,LESSONS})");
const BOARDS = LESSONS.flatMap(([key,rows],lesson) => rows.map((row,k) => {
  const [rocks,start,best] = row.replace("*","").split("|").map(part => part.split(" "));
  const model = MOLECULES[key].split(" ").map(atom => atom.split("@"));
  return {nr:lesson*rows.length+k+1, key, lesson, model, rocks, start, best, practice:row[0]==="*"};
}));
function slide({rocks},spots,atom,way) {
  let at = spots[atom];
  for (;;) {
    const r = +at[0]+STEP[way][0], c = +at[1]+STEP[way][1], next = ""+r+c;
    if (r<0 || c<0 || r>5 || c>5 || rocks.includes(next) || spots.includes(next)) return at;
    at = next;
  }
}
const moved = (board,spots,atom,way) => spots.with(atom,slide(board,spots,atom,way));
const pushes = (board,spots) => spots.flatMap((from,atom) => WAYS.filter(way => slide(board,spots,atom,way)!==from).map(way => [atom,way]));
function shape(types,spots) {
  const top = Math.min(...spots.map(p => +p[0])), left = Math.min(...spots.map(p => +p[1]));
  return types.map((type,i) => type+(spots[i][0]-top)+(spots[i][1]-left)).sort().join();
}
function built({key,model},spots) {
  // Wodór i tlen z jednej planszy to dwie osobne cząsteczki po dwa atomy.
  const parts = key==="H2_O2" ? [[0,2],[2,4]] : [[0,model.length]];
  return parts.every(([a,b]) => {
    const part = model.slice(a,b), types = part.map(([type]) => type);
    return shape(types,spots.slice(a,b)) === shape(types,part.map(([,place]) => place));
  });
}

// Które rączki się trzymają: sąsiad z tej strony musi wyciągać naprzeciw tyle samo.
function grips({model},spots) {
  const count = (i,way) => model[i][0].slice(1).split(way).length-1;
  return model.map(([type],i) => [...type.slice(1)].map(way => {
    const [r,c] = STEP[way], other = spots.indexOf(""+(+spots[i][0]+r)+(+spots[i][1]+c));
    return other>=0 && count(other,{U:"D",R:"L",D:"U",L:"R"}[way])===count(i,way) ? way : "-";
  }).sort().join("")).join();
}

// Długość najkrótszej drogi, policzona bez udziału podpowiedzi z gry.
function distance(board,from) {
  const seen = new Set([from.join()]);
  for (let n=0, edge=[from]; edge.length; n++) {
    if (edge.some(spots => built(board,spots))) return n;
    edge = edge.flatMap(spots => pushes(board,spots).map(push => moved(board,spots,...push)))
      .filter(spots => !seen.has(spots.join()) && seen.add(spots.join()));
  }
}

// Pchanie bez patrzenia: 32 stałe cykle po atomach i kierunkach oraz losowe ruchy.
function* cycles(count) {
  for (let first=0;first<4;first++) for (const turn of [1,3]) for (const back of [false,true]) for (const quick of [false,true]) {
    yield t => {
      const atom = quick ? t%count : Math.floor(t/4)%count, k = quick ? Math.floor(t/count) : t;
      return [back ? count-1-atom : atom, WAYS[(first+k*turn)%4]];
    };
  }
}
function wins(board,choose) {
  let spots = board.start, moves = 0;
  for (let t=0; t<80*spots.length && moves<3*board.best.length-1; t++) {
    const [atom,way] = choose(t), next = moved(board,spots,atom,way);
    if (next[atom]===spots[atom]) continue;
    spots = next;
    moves++;
    if (built(board,spots)) return true;
  }
  return false;
}
function boardsAreSound(assert) {
  assert(BOARDS.length===192 && LESSONS.every(([,rows]) => rows.length===12),"Trasa powinna mieć 16 lekcji po 12 plansz");
  assert(new Set(BOARDS.map(b => b.key+b.rocks+b.start)).size===192,"Dwie plansze są takie same");
  const size = LESSONS.map(([key]) => MOLECULES[key].split(" ").length);
  assert([1,2,3,4].every(i => size[i]!==size[i-1]),"Na początku dwie lekcje z rzędu mają tyle samo atomów: "+size);
  let seed = 7;
  const random = n => {
    seed = seed+0x6d2b79f5|0;
    let t = Math.imul(seed^seed>>>15,seed|1);
    t ^= t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)%n;
  };
  for (const board of BOARDS) {
    const {nr,start,model,rocks,best} = board;
    assert(start.length===model.length && new Set([...start,...rocks]).size===start.length+rocks.length,"Zły start planszy "+nr);
    const trivial = start.length===2 || best.length<=2 || [...cycles(start.length)].some(cycle => wins(board,cycle));
    assert(board.practice===trivial,"Plansza "+nr+(trivial ? " ulega pchaniu po kolei, a jest oceniana" : " jest bez powodu rozgrzewką"));
    if (trivial) continue;
    let lucky = 0;
    for (let game=0;game<400;game++) lucky += wins(board,() => [random(start.length),WAYS[random(4)]]);
    assert(lucky<=20,"Losowe pchanie wygrywa planszę "+nr+" "+lucky+" razy na 400");
  }
  const scored = BOARDS.filter(b => !b.practice);
  assert(scored.length>=100 && scored[0].nr<=36,"Za mało ocenianych plansz");
  return scored.length;
}

export async function atomsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const scored = boardsAreSound(assert);
  // Licznik dotknięć, który aplikacja wstrzykuje do gry. Bez dotknięć raport nie pokaże porzuconej planszy.
  const java = fs.readFileSync(new URL("../kids/src/pl/devices/kids/GameActivity.java",import.meta.url),"utf8");
  const [,counter] = java.match(/TELEMETRY_JS =([^]*?"\}\)\(\);")/) || [];
  assert(counter,"Nie ma już TELEMETRY_JS w GameActivity.java");

  // Czas gry i ślizgu prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(ctx,stateBox = {raw:""}) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/atomy-na-lodzie/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.evaluate("window.touches=[]; KidsBridge.logTouch=kind=>touches.push(kind); "+vm.runInNewContext(counter));
    const touch = await ctx.newCDPSession(page);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const look = () => page.evaluate(() => {
      const ice = document.querySelector("#rink").getBoundingClientRect(), size = ice.width/6;
      const atoms = [...document.querySelectorAll("#rink .atom")].map(el => {
        const r = el.getBoundingClientRect();
        const hands = [...el.querySelectorAll(".hand")].map(hand => hand.matches(".held") ? hand.className.match(/[URDL]/)[0] : "-");
        return {x:r.x+r.width/2, y:r.y+r.height/2, hands:hands.sort().join("")};
      });
      return {size, atoms, spots:atoms.map(a => ""+Math.floor((a.y-ice.y)/size)+Math.floor((a.x-ice.x)/size)),
        won:!document.querySelector("#win").hidden};
    });
    async function push(atom,way,{settle=true} = {}) {
      const {size,atoms} = await look(), {x,y} = atoms[atom], [r,c] = STEP[way];
      await send("touchStart",[x,y]);
      await send("touchMove",[x+c*size*.6,y+r*size*.6]);
      await send("touchEnd");
      if (settle) await page.clock.runFor(400);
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
      assert(await Promise.race([clicked,new Promise(done => setTimeout(done,2000))]),"Połknięte dotknięcie "+selector);
    }
    const said = from => events.speaks.slice(from).map(s => s.text);
    const level = () => page.evaluate(() => state.curLevel+1);
    const go = nr => page.evaluate(i => start(i),nr-1);
    const solve = async nr => {
      for (const move of BOARDS[nr-1].best) await push(+move[0],move[1]);
    };
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,look,push,send,tap,said,level,go,solve,clean,stateBox,close:() => page.close()};
  }
  const phone = (width,height) => browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});

  // Kilka lekcji najkrótszą drogą, aż do końca gry. Pozostałe plansze są już zaliczone.
  // Ostatnie lekcje idą powoli, po angielsku i na leżącym wąskim telefonie.
  async function route(from,to) {
    const stage = BOARDS.filter(b => b.lesson>=from && b.lesson<to), slow = to===LESSONS.length;
    const solved = BOARDS.filter(b => !stage.includes(b)).map(b => b.nr-1);
    const ctx = await (slow ? phone(740,360) : phone(411,840));
    try {
      const g = await open(ctx,{raw:JSON.stringify({solved,lang:slow ? "en" : "pl"})}), {page,events} = g;
      const [lines,cheers] = await page.evaluate(() => [LINES[lang],KidsStudioPools["CHEERS_"+lang.toUpperCase()]]);
      const order = [], seen = new Set();
      let heard = 0, lastKey, generic = 0;
      const spoken = () => events.speaks.length+events.speakSeqs.length;
      while (order.length<stage.length) {
        const info = g.actions("level_start").at(-1), board = BOARDS[info.level-1], {nr,key,best} = board;
        assert(!order.includes(nr),"Plansza "+nr+" wróciła mimo zaliczenia");
        assert(info.scored!==board.practice && info.lesson===board.lesson+1,"Zły opis planszy "+nr+": "+JSON.stringify(info));
        const cue = lastKey!==key && nr>1 ? lines["make_"+key] : generic++<2 ? lines.goal : undefined;
        assert(spoken()-heard===(cue ? 1 : 0) && (!cue || events.speaks.at(-1).text===cue),
          "Zapowiedź planszy "+nr+": "+JSON.stringify(g.said(-2))+" zamiast "+cue);
        heard = spoken();
        lastKey = key;
        if (slow) await page.clock.fastForward(30_000);
        let spots = board.start;
        for (const [k,move] of best.entries()) {
          assert(events.levels.length===order.length,"Plansza "+nr+" wygrana przed końcem");
          await g.push(+move[0],move[1]);
          spots = moved(board,spots,+move[0],move[1]);
          const now = await g.look();
          assert(now.spots.join()===spots.join(),"Plansza "+nr+", ruch "+(k+1)+": atomy stoją na "+now.spots+" zamiast "+spots);
          assert(now.atoms.map(a => a.hands).join()===grips(board,spots),"Plansza "+nr+", ruch "+(k+1)+": złote są nie te rączki");
          assert(now.won===built(board,spots),"Plansza "+nr+": wynik nie zgadza się ze wzorem");
        }
        const result = events.levels.at(-1);
        assert(events.levels.length===order.length+1 && result.success && result.level===nr && result.moves===best.length
          && !result.mistakes && !result.hints,"Zły wynik planszy "+nr+": "+JSON.stringify(result));
        const fact = !seen.has(key), cheer = !fact && order.length%3===0;
        seen.add(key);
        assert(spoken()-heard===(fact || cheer ? 1 : 0),"Lektor po planszy "+nr+": "+JSON.stringify(g.said(-2)));
        if (fact) assert(events.speaks.at(-1).text===lines["fact_"+key],"Brak ciekawostki po planszy "+nr);
        if (cheer) assert(cheers.includes((events.speaks.at(-1).cheer ? events.speaks.at(-1) : events.speakSeqs.at(-1)[0]).text),"Brak pochwały po "+nr);
        heard = spoken();
        order.push(nr);
        if (order.length<stage.length) await goNext(page,"#nextBtn");
      }
      // Szybkie wygrane omijają pojedyncze plansze, które wracają na końcu. Powolne niczego nie omijają.
      const turn = order.indexOf(Math.max(...order)), passed = order.slice(turn+1);
      const rising = list => list.every((nr,i) => !i || nr>list[i-1]);
      assert(rising(order.slice(0,turn+1)) && rising(passed) && (slow ? !passed.length : passed.length>=stage.length/6),"Zła kolejność plansz: "+order);
      assert(passed.every(nr => nr%12!==1),"Przeskok ominął pierwszą planszę lekcji: "+passed);
      const {score,done} = events.progress.at(-1);
      assert(score===192 && done,"Koniec trasy nie jest końcem");
      const counted = await page.evaluate(() => touches.filter(kind => kind==="drag").length), pushed = g.actions("push").length;
      assert(counted===pushed,"Aplikacja policzyła "+counted+" pchnięć z "+pushed);
      assert(await page.textContent("#nextBtn")==="↺","Po ostatniej planszy, "+order.at(-1)+", brak powrotu na początek");
      const [screen,toast,again] = await page.evaluate(() => ["main","#win","#nextBtn"].map(sel => document.querySelector(sel).getBoundingClientRect().toJSON()));
      const inside = (a,b) => a.left>=b.left && a.top>=b.top && a.right<=b.right && a.bottom<=b.bottom;
      assert(inside(again,toast) && inside(toast,screen),"Dymek ucina przycisk powrotu na początek");
      await goNext(page,"#nextBtn");
      assert(await g.level()===1,"Trasa nie zaczyna się od nowa");
      g.clean();
      return passed.length;
    } finally {
      await ctx.close();
    }
  }

  // Gesty, cofanie, liczenie ruchów i wznowienie na wąskim ekranie.
  async function fingers() {
    const ctx = await phone(360,740);
    try {
      let g = await open(ctx,{raw:JSON.stringify({curLevel:36})});
      await g.go(40);
      const board = BOARDS[39];
      const {atoms,spots,size} = await g.look();
      assert(size>=50,"Pole jest za małe dla palca: "+size);
      const free = pushes(board,spots), [atom,way] = free[0];

      // Utrata okna i zbyt krótki gest niczego nie pchają. Dotknięcie pokazuje tylko możliwe kierunki.
      await g.send("touchStart",[atoms[atom].x,atoms[atom].y]);
      await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await g.send("touchMove",[atoms[atom].x+STEP[way][1]*size,atoms[atom].y+STEP[way][0]*size]);
      await g.send("touchEnd");
      assert((await g.look()).spots.join()===spots.join() && !await g.page.locator(".go").count(),"Przerwany gest ruszył atom");
      await g.tap("#rink .atom:nth-of-type("+(atom+1)+")");
      const arrows = await g.page.locator("#rink .go").count();
      assert(arrows===free.filter(([i]) => i===atom).length,"Strzałki nie zgadzają się z wolnymi kierunkami: "+arrows);
      await g.tap("#rink .go");
      await g.page.clock.runFor(400);
      let now = await g.look();
      assert(now.spots.join()===moved(board,spots,atom,way).join() && !await g.page.locator(".go").count(),"Strzałka nie pchnęła atomu");
      // Drugi raz w tę samą stronę już się nie da.
      await g.push(atom,way);
      await g.tap("#undoBtn");
      assert((await g.look()).spots.join()===spots.join() && JSON.parse(g.stateBox.raw).round.at.join()===await g.page.evaluate(() => board.start.join()),
        "Cofnięcie nie przywróciło atomu albo się nie zapisało");
      assert(g.actions("blocked").length===1 && g.actions("push").length===1 && await g.page.evaluate(() => round.moves)===1,
        "Zablokowany gest albo cofnięcie zmieniły liczbę ruchów");
      // Długi gest z zawracaniem to nadal jedno pchnięcie.
      await g.send("touchStart",[atoms[atom].x,atoms[atom].y]);
      for (const k of [.4,1.2,2,-1]) await g.send("touchMove",[atoms[atom].x+STEP[way][1]*size*k,atoms[atom].y+STEP[way][0]*size*k]);
      await g.send("touchEnd");
      await g.page.clock.runFor(400);
      assert(g.actions("push").length===2,"Jeden gest pchnął atom kilka razy");

      // Wznowienie w połowie planszy: te same miejsca, ruchy i cofanie.
      const before = (await g.look()).spots;
      g.clean();
      await g.close();
      g = await open(ctx,g.stateBox);
      assert(await g.level()===40 && (await g.look()).spots.join()===before.join(),"Wznowienie zgubiło ustawienie atomów");
      assert(g.said(0).join()===await g.page.evaluate(() => LINES.pl.goal),"W środku lekcji karta ma tylko przypomnieć zasadę: "+g.said(0));
      await g.tap("#undoBtn");
      await g.page.setViewportSize({width:740,height:360});
      now = await g.look();
      assert(now.spots.join()===spots.join() && now.size>=44,"Obrót ekranu przestawił atomy");
      await g.page.setViewportSize({width:360,height:740});

      // Wygrana po długim błądzeniu liczy wszystkie ruchy, także cofnięte. Nie jest samodzielnym opanowaniem.
      while (await g.page.evaluate(() => round.moves)<3*board.best.length) {
        await g.push(atom,way);
        await g.tap("#undoBtn");
        await g.page.clock.runFor(200);
      }
      const wasted = await g.page.evaluate(() => round.moves);
      const heard = g.events.speaks.length;
      for (const [i,move] of board.best.entries()) await g.push(+move[0],move[1],{settle:i<board.best.length-1});
      // Reset w trakcie ostatniego ślizgu nie gubi wygranej.
      assert(!g.events.levels.length,"Wygrana zapisana przed dojechaniem atomu");
      await g.tap("#resetBtn");
      await g.page.clock.runFor(400);
      const result = g.events.levels.at(-1);
      assert(g.events.levels.length===1 && result.success && result.moves===wasted+board.best.length && result.mistakes>=2,
        "Cofanie zaniżyło liczbę ruchów: "+JSON.stringify(result));
      assert(g.events.speaks.length===heard+1,"Po pierwszej wygranej powinna paść jedna ciekawostka");
      await goNext(g.page,"#nextBtn");
      assert(await g.level()===41,"Dalej nie prowadzi do następnej planszy");

      // Reset po ruchu to nieudana próba, bez ruchu nie. Żaden nie powtarza celu.
      const talk = g.events.speaks.length;
      await g.tap("#resetBtn");
      assert(g.events.levels.length===1,"Reset bez ruchu zapisał porażkę");
      await g.push(...BOARDS[40].best[0]);
      await g.tap("#resetBtn");
      assert(g.events.levels.length===2 && !g.events.levels[1].success && g.events.levels[1].moves===1 && g.events.speaks.length===talk,
        "Reset po ruchu: "+JSON.stringify(g.events.levels.at(-1)));
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żarówka: śpi, wskazuje atom, potem kierunek, nie rusza sama i nie odnawia się.
  async function bulb() {
    const ctx = await phone(411,840);
    try {
      let g = await open(ctx);
      const board = BOARDS.find(b => b.best.length>=5), {nr} = board;
      await g.go(nr);
      await g.tap("#hintBtn");
      assert(g.actions("hint_early").length===1 && await g.page.textContent("#hintBtn")==="💡2","Żarówka działa przed własną próbą");
      // Dwa własne ruchy budzą żarówkę, także gdy oddaliły rozwiązanie.
      let spots = board.start;
      for (let n=0;n<2;n++) {
        const [atom,way] = pushes(board,spots).toSorted((a,b) => distance(board,moved(board,spots,...b))-distance(board,moved(board,spots,...a)))[0];
        await g.push(atom,way);
        spots = moved(board,spots,atom,way);
      }
      const far = distance(board,spots), heard = g.events.speaks.length;
      await g.tap("#hintBtn");
      assert(await g.page.locator(".atom.tip").count()===1 && !await g.page.locator(".go").count(),"Pierwsza podpowiedź powinna wskazać sam atom");
      // Naturalna reakcja to dotknąć wskazanego atomu. Druga podpowiedź i tak ma pokazać kierunek.
      await g.tap(".atom.tip");
      assert(await g.page.locator(".go").count() && !await g.page.locator(".go.tip").count(),"Wskazany atom nie pokazuje zwykłych strzałek");
      await g.tap("#hintBtn");
      assert(await g.page.locator(".go.tip").count()===1 && await g.page.locator(".go").count()===1,"Druga podpowiedź powinna wskazać jeden kierunek");
      assert((await g.look()).spots.join()===spots.join() && !g.events.levels.length,"Podpowiedź sama wykonała ruch");
      assert(JSON.parse(g.stateBox.raw).hintsUsedByLevel[nr-1]===2,"Zużyte podpowiedzi nie są od razu zapisane");
      assert(g.events.speaks.slice(heard).every(s => s.text===g.events.speaks[heard].text) && g.events.speaks.length===heard+2,"Zły głos podpowiedzi");
      for (let i=0;i<3;i++) await g.tap("#hintBtn");
      assert(g.actions("hint_blocked").length===3 && g.events.speaks.length===heard+3,"Koniec podpowiedzi powinien paść raz");
      await g.tap(".go.tip");
      await g.page.clock.runFor(400);
      assert(!await g.page.locator(".tip").count(),"Podświetlenie zostało po ruchu");
      assert(distance(board,(await g.look()).spots)===far-1,"Wskazany ruch nie skraca drogi");
      await g.close();

      // Po ponownym uruchomieniu zużyte podpowiedzi nie wracają, a wygrana z nimi nie jest samodzielna.
      g = await open(ctx,g.stateBox);
      assert(await g.page.textContent("#hintBtn")==="💡0","Podpowiedzi odnowiły się po uruchomieniu gry");
      await g.tap("#resetBtn");
      await g.solve(nr);
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Wygrana zgubiła podpowiedzi");
      await g.tap("#resetBtn");
      await g.solve(nr);
      assert(g.events.levels.at(-1).success && !g.events.levels.at(-1).hints,"Samodzielna powtórka dziedziczy podpowiedzi");
      await g.go(nr+1);
      await g.page.clock.runFor(WAKE-1000);
      assert(await g.page.locator("#hintBtn.asleep").count()===1,"Żarówka budzi się za wcześnie");
      await g.page.clock.runFor(1500);
      assert(!await g.page.locator("#hintBtn.asleep").count(),"Żarówka nie obudziła się po 20 sekundach");

      // Na każdej planszy podpowiedzi prowadzą dokładnie najkrótszą drogą, a żółw do krótszej z wcześniejszych plansz.
      const wrong = await g.page.evaluate(() => BOARDS.flatMap((next,i) => {
        lvl=i;
        board=next;
        state.solved=route.slice(0,i);
        const turtle=board.min>1 ? easier() : undefined;
        if (board.min>1 && !(turtle<i && BOARDS[turtle].min===board.min-1)) return [(i+1)+": żółw daje "+(turtle+1)];
        round={at:board.start};
        let n=0;
        for (; n<=board.min && !joined(round.at); n++) {
          const {atom,way}=bestMove();
          round.at=round.at.with(atom,slide(round.at,atom,way));
        }
        return n===board.min ? [] : [(i+1)+": "+n+" zamiast "+board.min];
      }));
      assert(!wrong.length,"Zła podpowiedź albo łatwiejsza plansza: "+wrong);
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Żółw, wybór planszy, zmiana języka i pomoc na leżącym telefonie.
  async function detours() {
    const ctx = await phone(840,385);
    try {
      const g = await open(ctx), {page,events} = g;
      const board = BOARDS.find(b => b.best.length===4 && !b.practice);
      await g.go(board.nr);
      const {spots} = await g.look();
      const [atom,way] = pushes(board,spots)[0], quiet = events.speaks.length;
      for (let n=0; n<3*board.best.length+6; n++) {
        assert(await page.isHidden("#shortcut"),"Żółw pojawił się za wcześnie, po ruchach: "+n);
        await g.push(atom,way);
        await g.tap(n%4===3 ? "#resetBtn" : "#undoBtn");
        await page.clock.runFor(200);
      }
      assert(await page.textContent("#shortcut")==="🐢","Żółw nie pojawił się po długim błądzeniu");
      // Po piątym nieudanym podejściu wspólna nakładka raz mówi, że plansza może poczekać (exit_flow.mjs).
      const loud = events.speaks.slice(quiet).filter(line => !JSON.stringify(line).includes("może poczekać"));
      assert(!loud.length,"Lektor odzywa się po cofnięciu albo resecie: "+g.said(quiet));
      await g.tap("#shortcut");
      let easy = BOARDS[await g.level()-1];
      assert(easy.best.length===3 && easy.key===board.key,"Żółw nie dał krótszej planszy z tą samą cząsteczką: "+easy.nr);
      assert(await page.textContent("#shortcut")==="↩","Brak powrotu z łatwiejszej planszy");
      await g.tap("#shortcut");
      assert(await g.level()===board.nr && await page.isHidden("#shortcut"),"Powrót prowadzi gdzie indziej");
      // Szybka wygrana na łatwiejszej planszy wraca do trudnej i nie omija żadnej po drodze.
      await g.solve(board.nr);
      await goNext(page,"#nextBtn");
      const hard = await g.level();
      await page.evaluate(() => { round.total=99; refresh(); });
      await g.tap("#shortcut");
      easy = BOARDS[await g.level()-1];
      await g.solve(easy.nr);
      await goNext(page,"#nextBtn");
      assert(await g.level()===hard && !g.actions("skip").length,"Po łatwiejszej planszy gra nie wróciła do planszy "+hard+" albo coś ominęła");

      // Zmiana cząsteczki to nowy cel. Dotknięcie wzoru mówi, co powstaje.
      const heard = events.speaks.length;
      // Bieżąca plansza z menu gra dalej, bez nowego startu.
      const starts = g.actions("level_start").length;
      await g.tap("#lvlLabel");
      await g.tap("#levels .here");
      assert(await page.isHidden("#picker") && g.actions("level_start").length===starts,"Wybór bieżącej planszy zaczyna ją od nowa");
      await g.tap("#lvlLabel");
      await g.tap("#more");
      await g.tap("#levels button:last-child");
      const next = BOARDS[await g.level()-1], lines = await page.evaluate(() => LINES);
      assert(next.lesson===board.lesson+1 && next.nr%12===0,"Wybór planszy otworzył "+next.nr);
      assert(events.speaks.length===heard+1 && events.speaks.at(-1).text===lines.pl["make_"+next.key],"Brak zapowiedzi nowej cząsteczki");
      await g.tap("#goal");
      assert(events.speaks.at(-1).text===lines.pl["fact_"+next.key],"Wzór nie mówi, co powstaje");
      await g.tap("#btnLang");
      assert(events.speaks.at(-1).lang==="en-US" && events.speaks.at(-1).text===lines.en.goal
        && (await page.textContent("#goal")).includes(lines.en["fact_"+next.key].split("!")[0]),"Zmiana języka nie objęła celu i podpisu");
      await g.solve(next.nr);
      assert(events.speaks.at(-1).text===lines.en["fact_"+next.key] && events.speaks.at(-1).lang==="en-US","Ciekawostka nie jest po angielsku");
      await g.tap("#helpBtn");
      await g.tap("#legend button:first-child");
      await g.tap("#vPlayBtn");
      assert(events.stopSpeaks && events.speaks.at(-1).text===lines.en.push,"Pomoc nie objaśnia przycisków");
      const known = new Set([...Object.values(lines.pl),...Object.values(lines.en),
        ...await page.evaluate(() => Object.values(KidsStudioPools).flat())]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].filter(s => !known.has(s.text));
      assert(!strange.length,"Lektor nie ma nagrań: "+JSON.stringify(strange));

      // Wzór i obrazek mieszczą się na karcie przy każdej cząsteczce i w każdym ustawieniu ekranu.
      for (const [width,height] of [[840,385],[411,840],[360,740],[1280,800]]) {
        await page.setViewportSize({width,height});
        const crowded = await page.evaluate(async count => {
          const bad = [];
          for (let lesson=0;lesson<count;lesson++) {
            start(lesson*12);
            await Promise.all([...document.querySelectorAll("#goal img")].map(img => img.decode()));
            const card = document.querySelector("#goal").getBoundingClientRect();
            const inside = r => r.width>0 && r.left>=card.left && r.top>=card.top && r.right<=card.right+.5 && r.bottom<=card.bottom+.5;
            const parts = [...document.querySelectorAll("#goal .grid, #goal img, #goal > span:last-child")].map(el => el.getBoundingClientRect());
            const [model,picture,name] = parts;
            const apart = (a,b) => a.right<=b.left+1 || b.right<=a.left+1 || a.bottom<=b.top+1 || b.bottom<=a.top+1;
            if (!parts.every(inside) || !apart(model,picture) || !apart(model,name) || !apart(picture,name)) bad.push(LESSONS[lesson][0]);
          }
          const ice = document.querySelector("#ice").getBoundingClientRect();
          if (ice.left<0 || ice.right>innerWidth || ice.bottom>innerHeight || document.documentElement.scrollHeight>innerHeight) bad.push("lód");
          return bad;
        },LESSONS.length);
        assert(!crowded.length,width+"×"+height+": nie mieści się "+crowded);
      }

      // Na stronie WWW to samo robi mysz: kliknięcie pokazuje strzałki, a przeciągnięcie pcha.
      await g.go(37);
      const {atoms,size} = await g.look(), [mover,side] = pushes(BOARDS[36],BOARDS[36].start)[0];
      const {x,y} = atoms[mover], count = g.actions("push").length;
      await page.mouse.click(x,y);
      assert(await page.locator(".go").count(),"Kliknięcie atomu nie pokazuje strzałek");
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+STEP[side][1]*size/2,y+STEP[side][0]*size/2,{steps:4});
      await page.mouse.up();
      await page.clock.runFor(400);
      assert(g.actions("push").length===count+1 && (await g.look()).spots[mover]===slide(BOARDS[36],BOARDS[36].start,mover,side),"Mysz nie pchnęła atomu");
      g.clean();
    } finally {
      await ctx.close();
    }
  }

  // Odcinki mają zbliżoną liczbę ruchów i idą równolegle.
  const routes = [[0,4],[4,7],[7,10],[10,12],[12,14],[14,16]].map(part => route(...part));
  const [,,,...skipped] = await Promise.all([fingers(),bulb(),detours(),...routes]);
  return "192 plansze dotykiem, "+scored+" ocenianych, "+skipped.reduce((a,b) => a+b,0)+" pominiętych wróciło";
}
