// Sudoku: zwierzaka można wziąć i położyć, w każdej kolejności i przeciągnięciem.
// Skarb: cztery łagodne plansze przed dawną dziewiątą oraz 🐢 z drogą powrotną.
const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const WAYS = {U:[-1,0], R:[0,1], D:[1,0], L:[0,-1]};
// Sygnatura 36 plansz, których numery są już w zapisach i raportach.
const OLD_BOARDS = "36:13gwao1";

// Niezależny model skarbu: wszystkie ustawienia lisa i skrzynek, jakie da się osiągnąć. Wygrana kończy planszę.
function explore({rows,cols,walls,player,boxes,targets}) {
  const at = ([r,c]) => r*cols+c, wall = new Set(walls.map(at)), goal = new Set(targets.map(at));
  const nodes = [{spots:[at(player),...boxes.map(at).sort((a,b) => a-b)],way:""}], seen = new Map([[nodes[0].spots.join(),0]]);
  for (const node of nodes) {
    const [fox,...crates] = node.spots;
    node.next = [];
    node.won = crates.every(p => goal.has(p));
    if (!node.won) for (const [way,[dr,dc]] of Object.entries(WAYS)) {
      const step = dr*cols+dc, to = fox+step, push = crates.indexOf(to);
      if (wall.has(to) || (push>=0 && (wall.has(to+step) || crates.includes(to+step)))) continue;
      const spots = [to,...(push<0 ? crates : crates.with(push,to+step).sort((a,b) => a-b))], id = spots.join();
      if (!seen.has(id)) {
        seen.set(id,nodes.length);
        nodes.push({spots,way:node.way+way});
      }
      node.next.push({to:seen.get(id),way,push:push>=0});
    }
  }
  // Z których ustawień da się jeszcze wygrać.
  for (let more=true; more;) {
    more = false;
    for (let i=nodes.length-1; i>=0; i--) {
      const node = nodes[i], open = node.won || node.next.some(({to}) => nodes[to].open);
      if (open && !node.open) node.open = more = true;
    }
  }
  const pushes = nodes.filter(node => node.open).flatMap(node => node.next.filter(({push}) => push));
  return {nodes, best:nodes.find(node => node.won)?.way, lost:pushes.filter(({to}) => !nodes[to].open).length/pushes.length};
}
// Szansa gracza, który chodzi na ślepo i ma cztery razy tyle ruchów, ile trzeba.
function luck({nodes,best}) {
  let now = new Map([[0,1]]), won = 0;
  for (let t=0; t<4*best.length; t++) {
    const then = new Map();
    for (const [i,share] of now) for (const {to} of nodes[i].next) {
      if (nodes[to].won) won += share/nodes[i].next.length;
      else then.set(to,(then.get(to) || 0)+share/nodes[i].next.length);
    }
    now = then;
  }
  return won;
}
// Ten sam układ strzałek w kółko: do czterech kierunków w cyklu.
function cycleWins({nodes}) {
  for (let size=1; size<=4; size++) for (let code=0; code<4**size; code++) {
    let i = 0;
    for (let t=0; t<200; t++) {
      const way = "URDL"[Math.floor(code/4**(t%size))%4];
      i = nodes[i].next.find(step => step.way===way)?.to ?? i;
      if (nodes[i].won) return true;
    }
  }
  return false;
}
// Wspólny zapis planszy, jej obrotów i odbić.
function shape({rows,cols,walls,player,boxes,targets}) {
  let map = Array.from({length:rows},(_,r) => Array.from({length:cols},(_,c) =>
    [walls,targets,boxes,[player]].map(list => +list.some(([a,b]) => a===r && b===c)).join("")));
  const all = [];
  for (let turn=0; turn<4; turn++) {
    all.push(map.join("|"),map.map(row => row.toReversed()).join("|"));
    map = map[0].map((_,c) => map.map(row => row[c]).reverse());
  }
  return all.sort()[0];
}

export async function pickupFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const wrong = [];
  // Każda część zapisuje własny błąd, żeby jedna nie zasłaniała pozostałych.
  const part = (name, id, viewport, state, play) => async () => {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const stateBox = {raw:state ? JSON.stringify(state) : ""};
      await play(await open(ctx,id,stateBox),() => open(ctx,id,stateBox));
    } catch (error) {
      wrong.push(name+": "+String(error.message).split("\n")[0]);
    } finally {
      await ctx.close();
    }
  };
  async function open(ctx, id, stateBox) {
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    // Zegar gry stoi, więc na zajętym komputerze plansza nie przejdzie sama dalej w trakcie sprawdzania.
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    const {events} = await attachKidsEnv(page,{stateBox});
    // Licznik dźwięków, bo reakcja na dotknięcie ma być także słyszalna, i licznik kliknięć.
    await page.addInitScript(() => {
      window.tones = window.clicks = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...when) { window.tones++; return start.apply(this,when); };
      window.addEventListener("click",() => window.clicks++,true);
    });
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const finger = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    // Środek elementu, o ile palec naprawdę w niego trafi.
    const spot = async selector => {
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        const x = r?.x+r?.width/2, y = r?.y+r?.height/2;
        return r?.width && el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },selector);
      assert(at,"nie da się dotknąć "+selector);
      return at;
    };
    // Na zajętym komputerze klik, dźwięk i zapis gry przychodzą chwilę po dotknięciu.
    async function until(ready) {
      let result;
      for (let i=0; i<120 && !(result = await ready()); i++) await page.waitForTimeout(25);
      return result;
    }
    const count = name => page.evaluate(name => window[name],name);
    async function tapAt(at) {
      const before = await count("clicks");
      await page.touchscreen.tap(...at);
      await until(async () => await count("clicks")>before);
    }
    const tap = async selector => tapAt(await spot(selector));
    async function slide([x,y],[toX,toY],end = "touchEnd") {
      await finger("touchStart",[x,y]);
      for (let i=1; i<=6; i++) {
        await page.waitForTimeout(16);
        await finger("touchMove",[x+(toX-x)*i/6,y+(toY-y)*i/6]);
      }
      if (end) await finger(end);
    }
    // Pierwszy naturalny gest nie może trafić w ciszę.
    async function heard(what, gesture) {
      const before = await count("tones");
      await gesture();
      await until(async () => await count("tones")>before);
      assert(await count("tones")>before,what+": cisza");
    }
    // Wynik ostatniej wygranej, gdy powinno ich już być `total`.
    async function win(total) {
      const wins = () => events.levels.filter(level => level.success);
      await until(() => wins().length>=total);
      assert(wins().length===total,"wygranych jest "+wins().length+" zamiast "+total);
      return wins().at(-1);
    }
    // Karta wygranej przychodzi po chwili, a nic, co na niej jest, nie może z niej wystawać.
    async function card() {
      await page.clock.runFor(400);
      const cut = await page.evaluate(() => {
        const card = document.getElementById("win"), box = card.getBoundingClientRect(), edge = card.clientLeft*box.width/card.offsetWidth;
        return [...card.querySelectorAll("img, #winHero + div")].filter(el => {
          const r = el.getBoundingClientRect();
          return !r.width || r.left<box.left+edge || r.right>box.right-edge || r.top<box.top+edge || r.bottom>box.bottom-edge;
        }).length;
      });
      assert(!cut,"karta wygranej ucina obrazki: "+cut);
    }
    async function next() {
      await card();
      await goNext(page,"#nextBtn");
    }
    const clean = () => {
      // Komputer bez głośnika sam zgłasza błąd AudioContext.
      const errors = [...events.pageErrors,...events.consoleErrors.filter(text => !text.includes("AudioContext")),...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,stateBox,finger,spot,tap,tapAt,slide,until,heard,win,card,next,clean};
  }

  /* ---------- sudoku ---------- */
  const animal = value => `.pick[data-value="${value}"]`, field = i => `.cell[data-idx="${i}"]`;
  const look = page => page.evaluate(() => ({
    cells:[...document.querySelectorAll(".cell")].map(cell => ["Lisek","Żabka","Wielorybek","Motylek","Gwiazdka","Kwiatek"].indexOf(cell.querySelector("img")?.alt)+1),
    lifted:[...document.querySelectorAll('.pick[aria-pressed="true"]')].map(pick => pick.dataset.value).join(),
    chosen:[...document.querySelectorAll(".cell.sel")].map(cell => cell.dataset.idx).join(),
    clash:document.querySelectorAll(".cell.duplicate").length,
    moves, mistakes
  }));
  const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);
  // Miejsce zwierzaka po skończonym ruchu w górę albo w dół.
  const rest = (page,value) => page.evaluate(async sel => {
    const pick = document.querySelector(sel);
    while (pick.getAnimations().length) await Promise.allSettled(pick.getAnimations().map(({finished}) => finished));
    return pick.getBoundingClientRect().toJSON();
  },animal(value));
  // Plansza 1: w pierwszym rzędzie brakuje liska (pole 0), w drugim żabki (pole 2). Gra podświetla pierwszy rząd.
  const FOX = 1, FROG = 2, START = [0,2,0,1];

  const parts = [
    part("sudoku, kolejność","sudoku-mario",TALL,null,async g => {
      const {page,tap,slide,spot,heard} = g;
      const gestures = {
        "pole → zwierzak":async (value,i) => { await tap(field(i)); await tap(animal(value)); },
        "zwierzak → pole":async (value,i) => { await tap(animal(value)); await tap(field(i)); },
        "przeciągnięcie":async (value,i) => slide(await spot(animal(value)),await spot(field(i)))
      };
      const uneven = [];
      for (const [value,i,good] of [[FROG,2,true],[FOX,0,true],[FROG,0,false],[FOX,2,false]]) {
        const cells = START.with(i,value);
        const expected = {cells,lifted:"",chosen:good ? "" : ""+i,clash:good ? 0 : 2,moves:1,mistakes:good ? 0 : 1};
        for (const [name,gesture] of Object.entries(gestures)) {
          await tap("#resetBtn");
          assert(same((await look(page)).cells,START),"zły start planszy 1");
          await gesture(value,i);
          const now = await look(page);
          if (!same(now,expected)) uneven.push(name+(good ? "" : " (pomyłka)")+" daje "+JSON.stringify(now));
          // Po pomyłce pole czeka dalej: ten sam zwierzak drugi raz to nie nowa pomyłka, a właściwy od razu zastępuje zły.
          if (!good) {
            await tap(animal(value));
            const again = await look(page);
            if (!same(again,now)) uneven.push("ten sam zwierzak drugi raz po „"+name+"” daje "+JSON.stringify(again));
            await tap(animal(FOX+FROG-value));
            const fixed = await look(page);
            if (!same(fixed,{...expected,cells:START.with(i,FOX+FROG-value),chosen:"",clash:0,moves:2})) uneven.push("poprawka jednym dotknięciem po „"+name+"” daje "+JSON.stringify(fixed));
          }
        }
      }
      assert(!uneven.length,uneven.length+" z 24 sprawdzeń wypada inaczej niż trzeba, np. "+uneven[0]);

      // Cała plansza wygrana od strony zwierzaków liczy się tak jak dotąd.
      await tap("#resetBtn");
      await gestures["zwierzak → pole"](FROG,2);
      await heard("przeciągnięcie liska",() => gestures["przeciągnięcie"](FOX,0));
      const result = await g.win(1);
      assert(result.moves===2 && !result.mistakes && !result.hints,"zły wynik "+JSON.stringify(result));
      g.clean();
    }),

    part("sudoku, uniesiony zwierzak","sudoku-mario",TALL,null,async g => {
      const {page,tap,heard} = g;
      // Pulsują wszystkie wolne pola, nie tylko pasujące.
      const pulsing = () => page.evaluate(() => [...document.querySelectorAll(".cell")].filter(cell =>
        cell.getAnimations().some(a => a.animationName && a.effect.getComputedTiming().iterations===Infinity)).map(cell => cell.dataset.idx).join());
      await heard("dotknięcie zajętego pola",() => tap(field(1)));
      const down = await rest(page,FOX);
      await heard("dotknięcie liska",() => tap(animal(FOX)));
      let now = await look(page);
      assert(now.lifted===""+FOX && (await rest(page,FOX)).top<down.top-5,"dotknięty lisek się nie unosi: "+JSON.stringify(now));
      assert(same(now.cells,START) && !now.moves && !now.chosen,"gra sama wybrała pole dla liska");
      assert(await pulsing()==="0,2","pulsują pola „"+await pulsing()+"” zamiast wszystkich wolnych");
      // Zajęte pole odmawia, a lisek dalej czeka.
      await heard("dotknięcie zajętego pola z liskiem",() => tap(field(1)));
      assert(same(await look(page),now),"zajęte pole przyjęło liska albo go zgubiło");
      await tap(animal(FROG));
      assert((await look(page)).lifted===""+FROG,"druga dotknięta postać nie zastąpiła pierwszej");
      // Podwójne dotknięcie nie może skończyć się niczym: żabka dalej czeka.
      await heard("drugie dotknięcie żabki",() => tap(animal(FROG)));
      assert((await look(page)).lifted===""+FROG,"drugie dotknięcie odkłada żabkę");
      // Gumka działa tak samo jak zwierzaki.
      await heard("gumka, gdy nie ma czego zmazać",() => tap(".erase"));
      assert((await look(page)).lifted===""+FROG,"gumka czeka zamiast żabki, choć nie ma czego zmazać");
      await tap(field(0));
      await tap(".erase");
      assert(same((await look(page)).cells,START),"gumka nie zmazała wybranego pola");
      await tap(animal(FROG));
      await tap(field(0));
      await tap("#hintBtn");
      await tap(".erase");
      await tap(field(0));
      now = await look(page);
      assert(same(now.cells,START) && !now.lifted && !now.chosen && now.moves===2,"gumka, potem pole: "+JSON.stringify(now));
      // Żarówka wskazuje pole, a zwierzaka stawia dopiero dziecko.
      await tap("#hintBtn");
      const hinted = await page.evaluate(() => document.querySelector(".hint-pop").dataset.idx);
      await heard("zwierzak po podpowiedzi",() => tap(animal(hinted==="0" ? FOX : FROG)));
      now = await look(page);
      assert(same(now.cells,START) && now.lifted && await page.locator(".hint-pop").count()===1,"po podpowiedzi zwierzak sam wskoczył na pole albo pole zgasło");
      await tap(field(hinted));
      assert((await look(page)).cells[hinted]===(hinted==="0" ? FOX : FROG),"uniesiony zwierzak nie stanął na podpowiedzianym polu");
      g.clean();
    }),

    part("sudoku, palec w drodze","sudoku-mario",NARROW,null,async g => {
      const {page,finger,slide,spot,tap,heard} = g;
      const fox = await spot(animal(FOX)), empty = await spot(field(2)), idle = await look(page);
      const carried = ([x,y]) => page.evaluate(([x,y]) => [...document.querySelectorAll('img[src*="fox"]')].some(img => {
        const r = img.getBoundingClientRect();
        return r.width>30 && Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)<45;
      }),[x,y]);
      await slide(fox,empty,null);
      assert(await carried(empty),"lisek nie jedzie pod palcem");
      await finger("touchCancel");
      assert(same(await look(page),idle) && !await carried(empty),"przerwany gest zostawił liska albo ruch");
      await slide(fox,empty,null);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await finger("touchMove",empty);
      await finger("touchEnd");
      assert(same(await look(page),idle) && !await carried(empty),"utrata okna nie cofnęła liska");
      // Reset drugim palcem w trakcie przeciągania nie zostawia ducha.
      await slide(fox,empty,null);
      await page.evaluate(() => document.getElementById("resetBtn").click());
      await finger("touchEnd");
      assert(same(await look(page),idle) && !await carried(empty),"reset w trakcie przeciągania zostawił liska");
      // Obok planszy lisek nie znika: czeka uniesiony na dotknięcie pola, a wcześniej wybrane pole już nie.
      const wrap = await page.locator("#boardWrap").boundingBox();
      await tap(field(2));
      await heard("upuszczenie obok planszy",() => slide(fox,[wrap.x+wrap.width/2,wrap.y+8]));
      let now = await look(page);
      assert(same(now.cells,START) && now.lifted===""+FOX && !now.chosen && !now.moves,"upuszczony obok planszy: "+JSON.stringify(now));
      await heard("upuszczenie na zajęte pole",async () => slide(fox,await spot(field(1))));
      now = await look(page);
      assert(same(now.cells,START) && now.lifted===""+FOX && !now.moves,"upuszczony na zajęte pole: "+JSON.stringify(now));
      await tap(field(0));
      now = await look(page);
      assert(now.cells[0]===FOX && !now.lifted && now.moves===1,"czekający lisek nie stanął na polu: "+JSON.stringify(now));
      // Drżący palec na tacy to nadal dotknięcie.
      const frog = await spot(animal(FROG));
      await slide(frog,[frog[0]+14,frog[1]-9]);
      assert((await look(page)).lifted===""+FROG,"drżące dotknięcie żabki trafiło w ciszę");
      g.clean();
    }),

    // Największa plansza, stary zapis i zużyte podpowiedzi. Zapis wymyślony, sprzed zapamiętywania trasy.
    ...[NARROW,WIDE].map(size => part("sudoku, stary zapis "+size.width,"sudoku-mario",size,
      {curLevel:14,maxUnlocked:14,solved:[0,1,2],hintsUsedByLevel:{14:2,24:2}},async (g,reopen) => {
        const {page,tap,slide,spot} = g;
        assert(await page.evaluate(() => path.indexOf(levelIdx)===0) && (await page.textContent("#hintBtn"))==="💡0","stary zapis otwiera inną planszę albo oddaje podpowiedzi");
        await tap("#lvlLabel");
        assert(await page.locator(".p-btn[data-legacy].done").count()===3,"zniknęły gwiazdki");
        await page.locator('.p-btn[data-id="15"]').tap();
        const {solution,puzzle} = await page.evaluate(() => ({solution:cur.solution,puzzle:cur.puzzle}));
        assert(solution.length===36,"plansza 15 nie jest już duża");
        // Uniesiony zwierzak ma być cały widoczny w każdym miejscu tacy.
        for (let value=1; value<=6; value++) {
          await tap(animal(value));
          const {x,y,width,height} = await rest(page,value);
          const cut = await page.evaluate(([sel,points]) => points.some(point => !document.querySelector(sel).contains(document.elementFromPoint(...point))),
            [animal(value),[[x+8,y+height/2],[x+width-8,y+height/2],[x+width/2,y+5],[x+width/2,y+height-5]]]);
          assert((await look(page)).lifted===""+value && !cut,"uniesiony zwierzak "+value+" jest zasłonięty albo ucięty");
        }
        for (const [n,i] of puzzle.flatMap((value,i) => value ? [] : [i]).entries()) {
          if (n%2) await slide(await spot(animal(solution[i])),await spot(field(i)));
          else { await tap(animal(solution[i])); await tap(field(i)); }
        }
        const result = await g.win(1);
        assert(result.level===15 && result.moves===10 && !result.mistakes && result.hints===2,"duża plansza: "+JSON.stringify(result));
        await g.card();
        g.clean();
        await page.close();
        const again = await reopen();
        const saved = JSON.parse(again.stateBox.raw);
        assert(saved.hintsUsedByLevel[24]===2 && saved.hintsUsedByLevel[14]===2 && [0,1,2,14].every(id => saved.solved.includes(id)),"zapis zgubił gwiazdki albo podpowiedzi: "+again.stateBox.raw);
      })),

    /* ---------- skarb ---------- */
    ...treasure()
  ];
  // Cztery strony naraz, żeby nie zagłuszyć scenariuszy z innych procesów.
  await Promise.all(Array.from({length:4},async () => { while (parts.length) await parts.shift()(); }));

  function treasure() {
    const ID = "skarb-mario", NEW = [36,37,38,39];
    // Wymyślony zapis sprzed zmiany: jedenaście pierwszych plansz zaliczonych, gra stoi na ostatniej z nich.
    const OLD = {curLevel:10,maxUnlocked:11,solved:[0,1,2,3,4,5,6,7,8,9,10]};
    const route = page => page.evaluate(() => ({boards:LEVELS,
      path:typeof PATH==="undefined" ? LEVELS.map((_,i) => i) : PATH,
      old:KidsCourse.signature(LEVELS.slice(0,36).map(board => JSON.stringify(board)))}));
    const stand = page => page.evaluate(() => {
      const tiles = [...document.querySelectorAll("#grid .tile")], find = sel => tiles.filter(tile => tile.querySelector(sel)).map(tile => tile.dataset.idx);
      return {label:document.getElementById("lvlLabel").textContent, fox:find(".hero").join(), crates:find(".crate").sort().join(" "),
        stuck:document.getElementById("deadlockBar").classList.contains("show")};
    });
    const seen = (page,...ids) => Promise.all(ids.map(id => page.isVisible(id)));
    // Trzy sposoby chodzenia dziecka: strzałka, dotknięcie pola obok lisa, machnięcie po planszy.
    async function walk(g,way,how = 0) {
      const [dr,dc] = WAYS[way];
      if (!how) return g.tap(`[data-d="${dr},${dc}"]`);
      const [r,c] = (await stand(g.page)).fox.split(",").map(Number);
      const from = await g.spot(`.tile[data-idx="${r},${c}"]`), to = await g.spot(`.tile[data-idx="${r+dr},${c+dc}"]`);
      return how===1 ? g.tapAt(to) : g.slide(from,to);
    }
    const lengths = boards => boards.map(board => explore(board).best.length);

    return [
      part("skarb, łagodne plansze",ID,TALL,OLD,async g => {
        const {page} = g, {boards,path,old} = await route(page);
        const crossing = path.slice(7,path.indexOf(8)+1), graphs = crossing.map(id => explore(boards[id]));
        const sizes = graphs.map(({nodes}) => nodes.length);
        assert(crossing.length===6,"od planszy 8 do dawnej 9 ustawień jest "+sizes.join(" → ")+", bez łagodnych plansz pomiędzy");
        // Zapis i raporty znają numery dawnych plansz, więc te muszą zostać co do pola.
        assert(old===OLD_BOARDS && same(path.filter(id => id<36),boards.slice(0,36).map((_,i) => i)) && same([...path].sort((a,b) => a-b),boards.map((_,i) => i)),
          "zmieniły się dawne plansze albo ich kolejność: "+old+", trasa "+path);
        assert(sizes.every((n,i) => !i || n>sizes[i-1]),"liczba ustawień nie rośnie: "+sizes.join(" → "));
        assert(new Set(boards.map(shape)).size===boards.length,"plansza jest obrotem albo odbiciem innej");
        for (const [i,id] of crossing.entries()) {
          const {best,lost} = graphs[i], name = "plansza "+(path.indexOf(id)+1);
          assert(best?.length===boards[id].minMoves,name+": najkrótsza droga ma "+best?.length+" ruchów, zapisane "+boards[id].minMoves);
          if (id<36) continue;
          assert(lost<=graphs[0].lost && lost<graphs.at(-1).lost,name+": nie do odrobienia jest "+Math.round(100*lost)+"% pchnięć");
          assert(luck(graphs[i])<.03 && !cycleWins(graphs[i]),name+" ulega chodzeniu na ślepo");
        }

        // Stary zapis: gwiazdki i dostęp do plansz bez zmian, a gra zaczyna od nowych.
        assert((await stand(page)).label==="9/40","stary zapis otworzył "+(await stand(page)).label);
        await g.tap("#lvlLabel");
        const list = await page.evaluate(() => [...document.querySelectorAll("#lvlPickerGrid .p-btn")].map(b => b.className+" "+b.textContent));
        const starred = list.flatMap((text,i) => /⭐/.test(text) ? [path[i]] : []), closed = list.flatMap((text,i) => /locked/.test(text) ? [path[i]] : []);
        assert(same(starred.sort((a,b) => a-b),OLD.solved) && same(closed,path.filter(id => id>13 && id<36)),"gwiazdki "+starred+", kłódki "+closed);
        await g.tap("#lvlPickerClose");

        // Każda nowa plansza przechodzi najkrótszą drogą z solvera, prawdziwym dotykiem na trzy sposoby.
        for (const [k,id] of NEW.entries()) {
          const graph = graphs[k+1];
          assert(await g.until(() => g.events.actions.some(({action,detail}) => action==="level_start" && JSON.parse(detail).level===id+1 && JSON.parse(detail).step===9+k)),
            "raporty nie dostały numeru planszy "+(9+k));
          let node = graph.nodes[0];
          for (const [i,way] of [...graph.best].entries()) {
            await walk(g,way,(i+k)%3);
            node = graph.nodes[node.next.find(step => step.way===way).to];
            const now = await stand(page), [fox,...crates] = node.spots.map(p => Math.floor(p/boards[id].cols)+","+p%boards[id].cols);
            assert(now.fox===fox && now.crates===crates.sort().join(" ") && !now.stuck,"plansza "+(9+k)+", ruch "+(i+1)+": "+JSON.stringify(now));
          }
          const result = await g.win(k+1);
          assert(g.events.levels.length===k+1 && result.level===id+1 && result.moves===graph.best.length && !result.mistakes,"wynik planszy "+(9+k)+": "+JSON.stringify(result));
          await g.next();
        }
        // „Dalej” omija zaliczone 13–15 i prowadzi do pierwszej niezaliczonej.
        const {label} = await stand(page);
        await g.until(() => JSON.parse(g.stateBox.raw).curLevel===11);
        assert(label==="16/40" && same(JSON.parse(g.stateBox.raw).solved,[...OLD.solved,...NEW]),"po łagodnych planszach "+label+", zapis "+g.stateBox.raw);
        g.clean();
      }),

      part("skarb, żółw",ID,NARROW,{curLevel:8,maxUnlocked:8,solved:[0,1,2,3,4,5,6,7,36,37,38,39]},async (g,reopen) => {
        const {page,tap} = g, {boards,path} = await route(page), step = async () => parseInt((await stand(page)).label);
        // Bez trasy w zapisie gra szuka braków. Tu wszystkie wcześniejsze są zaliczone, więc zostaje dawna dziewiąta.
        const here = path.indexOf(8)+1, best = lengths(boards);
        assert(await step()===here,"zapis otworzył planszę "+await step());
        assert(same(await seen(page,"#easierBtn","#returnBtn"),[true,false]),"na planszy "+here+" brakuje 🐢 albo jest zbędny powrót");
        // Zacznij planszę, zejdź niżej dwa razy i wróć: czeka w tym samym ustawieniu, razem z cofaniem.
        const plan = explore(boards[8]);
        for (const way of plan.best.slice(0,3)) await walk(g,way);
        const left = await stand(page);
        await g.heard("żółw",() => tap("#easierBtn"));
        const first = await step();
        assert(first<here && best[path[first-1]]<best[8] && same(await seen(page,"#easierBtn","#returnBtn"),[true,true]),"🐢 prowadzi na planszę "+first);
        await tap("#easierBtn");
        const second = await step();
        assert(second<first && best[path[second-1]]<best[path[first-1]],"drugi 🐢 prowadzi z "+first+" na "+second);
        assert(!g.events.levels.length,"zejście na łatwiejszą planszę zapisało wynik");
        await tap("#returnBtn");
        assert(same(await stand(page),left) && !await page.isVisible("#returnBtn"),"powrót zgubił ustawienie: "+JSON.stringify(await stand(page)));
        await tap("#undoBtn");
        assert((await stand(page)).fox!==left.fox,"po powrocie nie działa cofanie");
        // Droga powrotna czeka także po wyjściu z gry, a wygrana na łatwiejszej planszy sama prowadzi do odłożonej.
        await tap("#easierBtn");
        await g.until(() => JSON.parse(g.stateBox.raw).returnTo===8);
        g.clean();
        await page.close();
        const next = await reopen();
        assert(parseInt((await stand(next.page)).label)===first && await next.page.isVisible("#returnBtn"),"po ponownym wejściu nie ma drogi powrotnej");
        for (const way of explore(boards[path[first-1]]).best) await walk(next,way);
        await next.next();
        assert(parseInt((await stand(next.page)).label)===here && !await next.page.isVisible("#returnBtn"),"po łatwiejszej planszy „Dalej” prowadzi na "+(await stand(next.page)).label);
        // Wybór z listy to nowa decyzja, więc nic już nie czeka.
        await next.tap("#easierBtn");
        await next.tap("#lvlLabel");
        await next.page.locator("#lvlPickerGrid .p-btn").nth(1).tap();
        assert(same(await seen(next.page,"#easierBtn","#returnBtn"),[false,false]),"na planszy 2 widać 🐢 albo powrót po wyborze z listy");
        await next.tap("#lvlLabel");
        await next.page.locator("#lvlPickerGrid .p-btn").first().tap();
        assert(!await next.page.isVisible("#easierBtn"),"na planszy 1 widać 🐢");
        // Z każdej dalszej planszy żółw schodzi niżej na trasie i do krótszej drogi, a powrót trafia z powrotem.
        const lost = await next.page.evaluate(best => PATH.slice(2).flatMap(id => {
          loadLevel(id);
          document.getElementById("easierBtn").click();
          const easy = levelIdx;
          document.getElementById("returnBtn").click();
          return PATH.indexOf(easy)<PATH.indexOf(id) && best[easy]<best[id] && levelIdx===id ? [] : [PATH.indexOf(id)+1];
        }),best);
        assert(!lost.length,"zły żółw albo powrót na planszach "+lost);
        next.clean();
      }),

      // Utknięta skrzynka i trzy nieudane próby: 🐢 pulsuje, da się go dotknąć mimo paska „utknęła”, a wraca się od początku.
      ...[NARROW,TALL,WIDE].map(size => part("skarb, utknięcie "+size.width,ID,size,{curLevel:8,maxUnlocked:8,solved:[0,1,2,3,4,5,6,7,36,37,38,39]},async g => {
        const {page,tap} = g, {boards} = await route(page), {nodes,best} = explore(boards[8]);
        const trap = nodes.find(node => !node.open).way, fresh = await stand(page);
        for (let i=1; i<=3; i++) {
          for (const way of trap) await walk(g,way);
          assert((await stand(page)).stuck,"gra nie widzi, że skrzynka utknęła");
          assert(await page.locator("#easierBtn[data-kids-exit]").count()===0,"🐢 pulsuje już przy próbie "+i);
          if (i<3) await tap("#dlRestartBtn");
        }
        await tap("#dlRestartBtn");
        assert(await page.locator("#easierBtn[data-kids-exit]").count()===1,"po trzech próbach 🐢 nie pulsuje");
        for (const way of trap) await walk(g,way);
        await tap("#easierBtn");
        const easy = await stand(page);
        assert(easy.label!==fresh.label && !easy.stuck,"🐢 spod paska „utknęła”: "+JSON.stringify(easy));

        // Oba przyciski naraz: każdy cały na ekranie, bez nakładania, z dala od natywnego ⬅ i planszy.
        const layout = await page.evaluate(() => {
          const name = el => el.id || el.className, wrong = [];
          const items = [...document.querySelectorAll(".hud button, .practice button, .dpad button, #grid")].map(el => [el,el.getBoundingClientRect()]);
          for (const [el,r] of items) {
            if (r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight || (r.left<68 && r.top<56)) wrong.push(name(el)+" poza ekranem albo pod ⬅");
            if (r.width<44 || r.height<44) wrong.push(name(el)+" za mały");
            for (const [other,q] of items) if (el!==other && r.left<q.right-1 && q.left<r.right-1 && r.top<q.bottom-1 && q.top<r.bottom-1) wrong.push(name(el)+" na "+name(other));
          }
          return items.length===11 ? wrong : ["przycisków i plansz jest "+items.length];
        });
        assert(!layout.length,layout.join(", "));
        await tap("#returnBtn");
        assert(same(await stand(page),fresh),"powrót do ślepego zaułka zamiast na początek: "+JSON.stringify(await stand(page)));
        for (const way of best) await walk(g,way);
        await g.win(1);
        await g.card();
        g.clean();
      }))
    ];
  }

  assert(!wrong.length,"\n    "+wrong.join("\n    "));
  return "sudoku trzema gestami w 3 układach, skarb z 4 nowymi planszami, 🐢 i starym zapisem";
}
