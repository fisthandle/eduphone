// „Warsztat Elektryka”: każda rzecz przychodzi sama i bez niej nie ma rozwiązania, prąd z gry zgadza się z niezależnym elektrykiem,
// a plansze na stole przechodzi palec. Początek da się przejść samym dotykaniem i działającego obwodu nic nie gasi przed wygraną.
import {gentleCurve} from "./curve.mjs";
import {SHORTS,beside,currents,effort,ends,isLever,readBoards,study,uses} from "./circuits.mjs";
const NAMES = {wire:"przewód", bend:"kolanko", switch:"klucz"};
// Rzeczy oczywiste i zadania na dużym obwodzie: na dwóch planszach najpierw widać, jak działają, a potem buduje się je samemu.
const FEWER = Object.fromEntries(["dziura","bateria","żarówka","wiatr w obie strony","oba klucze","jeden z dwóch kluczy","klucz jednej lampki","dwa obwody naraz"].map(thing => [thing,2]));

// Oko dziecka: każdy koniec części trafia w koniec przykręconego sąsiada albo w otwarte gniazdo.
const fits = (view,i) => !!view.parts[i] && ends(view.parts[i]).every(d => {
  const j = beside(view,i,d);
  return view.open[j] || view.parts[j] && ends(view.parts[j]).includes((d+2)%4);
});
const layout = parts => parts.map(p => p ? p.kind+ends(p).sort() : "-").join(" ");
const orders = list => list.length<2 ? [list] : list.flatMap((x,i) => orders(list.toSpliced(i,1)).map(rest => [x,...rest]));

export async function wiringFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar stoi i rusza tylko na polecenie, a palec, trafianie i rysowanie są prawdziwe.
  async function open(state,size = {width:411,height:840}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      window.beeps = window.clicks = 0;
      addEventListener("click",() => { window.clicks++; },true);
      OscillatorNode.prototype.start = function() { window.beeps++; return start.apply(this,arguments); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/warsztat-elektryka/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const middle = selector => page.evaluate(selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return [r.x+r.width/2, r.y+r.height/2];
    },selector);
    const tool = kind => middle("#tool_"+kind);
    const wait = ms => page.clock.fastForward(ms);
    async function press(point,hold) {
      const down = finger("touchStart",point);
      if (hold) { await down; await wait(hold); }
      await Promise.all([down,finger("touchEnd")]);
    }
    // Kliknięcie w przycisk dochodzi chwilę po palcu.
    async function push(selector) {
      const clicks = () => page.evaluate(() => window.clicks), before = await clicks();
      await press(await middle(selector));
      for (let i=0; i<80 && await clicks()===before; i++) await new Promise(done => setTimeout(done,25));
    }
    async function drag([x,y],[x2,y2]) {
      await finger("touchStart",[x,y]);
      for (const k of [.3,.7,1]) await finger("touchMove",[x+(x2-x)*k,y+(y2-y)*k]);
      await finger("touchEnd");
    }
    // Tylko to, co widać: środki pól, ułożenie części, pasek i znak „Działa”.
    let spots;
    async function look() {
      const view = await page.evaluate(async () => {
        // Pasek innej wysokości zmienia rozmiar planszy dopiero w następnej klatce.
        if (canvas.clientWidth!==cw || canvas.clientHeight!==ch) await new Promise(done => new ResizeObserver(done).observe(canvas));
        const box = canvas.getBoundingClientRect();
        return {
          nr:level.id, cols:level.cols, stock:{...stock}, moves,
          parts:board.map(p => p && {kind:p.kind,rot:p.rot,on:p.on}),
          open:board.map((p,i) => socket(i) && !p?.fixed),
          spots:board.map((_,i) => [box.x+offX+(i%level.cols+.5)*scale, box.y+offY+(Math.floor(i/level.cols)+.5)*scale]),
          works:document.querySelector("#statusChip").matches(".ok"),
        };
      });
      spots = view.spots;
      return view;
    }
    const at = i => spots[i];
    const won = nr => events.levels.filter(l => l.success && l.level===nr).length;
    const said = () => events.speaks.length+events.speakSeqs.length;
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      await ctx.close();
    }
    return {page,events,stateBox,finger,at,middle,tool,wait,press,push,drag,look,won,said,close,
      tap:(i,hold) => press(at(i),hold)};
  }

  const reader = await open({}), {boards,route,chapters} = await readBoards(reader.page);
  await reader.close();
  const lessons = boards.map(b => b.goal==="sandbox" ? b : study(b));
  // Zapis, z którym gra otwiera wybraną planszę, bo tylko jej brakuje na trasie.
  const only = nr => ({levelIdx:nr-1,done:route.filter(id => id!==nr)});

  // Łagodna krzywa: rzeczy liczy solver. Rozdział zaczyna się od najłatwiejszej planszy i cały ćwiczy to, co ona przynosi.
  async function curve() {
    const order = chapters.flat();
    assert(boards.every((b,i) => b.id===i+1) && [...order].sort((a,b) => a-b).join()===boards.map(b => b.id).filter(id => id!==17).join() &&
      route.join()===[...order,17].join(),"Rozdziały gubią planszę albo powtarzają ją: "+route);
    for (const {id,goal,good} of lessons) if (good) assert(goal==="samples" || good.length && good.every(a => a.verdict==="ok"),"Plansza "+id+" nie ma rozwiązania");
    gentleCurve(assert,"Elektryk",chapters.map(ids => ids.map(id => lessons[id-1])),{uses,effort,fewer:FEWER});
    const known = new Set();
    for (const ids of chapters) {
      const lists = ids.map(id => uses(lessons[id-1])), fresh = lists[0].find(thing => !known.has(thing)), [first,...rest] = ids.map(id => effort(lessons[id-1]));
      assert(rest.every(now => now>=first),"Plansza "+ids[0]+" otwiera rozdział, choć jest w nim łatwiejsza");
      if (fresh) for (const [n,list] of lists.entries()) assert(list.includes(fresh),"Plansza "+ids[n]+" stoi w rozdziale „"+fresh+"”, a da się ją przejść bez tego");
      for (const thing of lists.flat()) known.add(thing);
    }
    return known.size;
  }

  // Prawdziwy prąd: gra i niezależny elektryk zgadzają się w każdym ułożeniu, także w złych.
  async function physics() {
    const g = await open({}), cases = lessons.flatMap(({id,all = [],good}) => [...good || [],...all.slice(0,60)].map(({parts}) => ({id,parts})));
    const wrong = await g.page.evaluate(cases => cases.map(({id,parts}) => {
      level = LEVELS[id-1];
      board = parts.map(p => p && Object.assign(part(p.kind,p.rot),{on:!!p.on}));
      sim = network().solve();
      return board.map(p => p ? isWire(p) ? hottest(p) : Math.abs(amps(sim,p)) : 0);
    }),cases).then(list => list.findIndex((amps,n) => {
      const {id,parts} = cases[n], mine = currents(parts,boards[id-1].cols).map(Math.abs);
      return amps.some((now,i) => Math.abs(now-mine[i])>.005+.01*mine[i]);
    }));
    assert(wrong<0,"Prąd na planszy "+cases[wrong]?.id+" nie zgadza się z prawami Kirchhoffa: "+layout(cases[wrong]?.parts || []));
    await g.close();
    return cases.length;
  }

  // Dziecko, które patrzy: stuka w gniazdo, aż część pasuje, i idzie do następnego.
  async function tapping(nr) {
    const g = await open(only(nr)), good = lessons[nr-1].good.map(a => layout(a.parts));
    const start = await g.look(), sockets = start.open.flatMap((open,i) => open ? [i] : []);
    assert(good.length===(nr===4 ? 2 : 1),"Plansza "+nr+" ma "+good.length+" rozwiązań");
    let games = 0, most = 0;
    for (const style of ["gniazdo po gnieździe","najpierw wszystkie gniazda","jedno dotknięcie za dużo"]) for (const order of orders(sockets)) {
      const quiet = g.said(), name = "Plansza "+nr+", "+style+" ("+order.join(", ")+"): ";
      let view = await g.look(), taps = 0, extra = style==="jedno dotknięcie za dużo";
      const tap = async i => {
        taps++;
        await g.tap(i);
        view = await g.look();
        if (nr<4) assert(view.works===good.includes(layout(view.parts)),name+"gra i niezależny obwód nie zgadzają się po "+taps+" dotknięciach");
      };
      if (style==="najpierw wszystkie gniazda") for (const i of order) if (!view.works) await tap(i);
      for (let round=0; round<3 && !view.works; round++) for (const i of order) {
        for (let n=0; !view.works && !fits(view,i); n++) {
          assert(n<12,name+"w gnieździe "+i+" leży "+(NAMES[view.parts[i]?.kind] || "pustka")+", w pasku zostało: "+
            Object.values(view.stock).reduce((a,b) => a+b)+", a kolejne dotknięcia nic nie dają");
          await tap(i);
        }
        if (extra && !view.works) {
          extra = false;
          await tap(i);
          while (!view.works && !fits(view,i) && taps<40) await tap(i);
        }
        const lever = view.parts.findIndex(p => p?.kind==="switch");
        if (nr===4 && good.includes(layout(view.parts))) while (!view.works && taps<40) await tap(lever);
      }
      assert(view.works && good.includes(layout(view.parts)),name+"po "+taps+" dotknięciach obwód nadal nie działa");
      assert(g.said()===quiet,name+"lektor komentuje dotknięcia");
      await g.wait(800);
      assert(g.won(nr)===++games,name+"działający obwód nie daje wygranej");
      most = Math.max(most,taps);
      await g.push("#btnReset");
    }
    await g.close();
    return most;
  }

  // Przez chwilę między zapaleniem a wygraną nic nie psuje obwodu, a palec oparty o planszę nie wstrzymuje wygranej.
  async function calm() {
    const g = await open(only(1));
    await g.look();
    const [first,second,bin,hint,reset] = [g.at(3),g.at(8),await g.tool("remove"),await g.middle("#btnHint"),await g.middle("#btnReset")];
    for (const [name,touch] of Object.entries({
      stuknięcie:() => g.tap(8), "zdjęcie części":() => g.drag(first,bin), "zamiana części":() => g.drag(first,second),
      podpowiedź:() => g.press(hint), "oparty palec":() => g.finger("touchStart",first),
    })) {
      for (const i of [3,3,8,8,8,8]) await g.tap(i);
      const lit = await g.look(), before = g.won(1);
      assert(lit.works,"Sześć dobrych dotknięć nie zapala lampki na planszy 1");
      await g.wait(200);
      await touch();
      const now = await g.look();
      assert(now.works && layout(now.parts)===layout(lit.parts),name+" psuje działający obwód");
      await g.wait(600);
      assert(g.won(1)===before+1 && !g.events.levels.at(-1).hints,name+" zabiera wygraną albo zużywa podpowiedź");
      if (name==="oparty palec") await g.finger("touchEnd");
      await g.press(reset);
    }
    await g.close();
  }

  // Cztery dotknięcia w to samo miejsce: miedź, drewno, guma i grafit.
  async function samples() {
    const g = await open(only(3));
    const hole = (await g.look()).open.indexOf(true);
    for (let n=0; n<4; n++) await g.tap(hole);
    const seen = (await g.page.locator("#palette .qty").allTextContents()).join(" ").trim();
    assert(seen==="☀️ 🌑 🌑 🌗 1","Cztery dotknięcia próbki pokazały „"+seen+"” zamiast: jasno, ciemno, ciemno, słabo");
    await g.wait(800);
    assert(g.won(3)===1,"Trzy różne wyniki nie kończą planszy z próbkami");
    await g.close();
  }

  // Przeciągnięcie na zajęte gniazdo zamienia części, także z paska. Przykręconych nic nie rusza.
  async function swapping() {
    const g = await open(only(2));
    const kinds = async () => { const {parts,stock} = await g.look(); return [parts[0]?.kind,parts[9]?.kind,stock.wire,stock.bend].join(); };
    await g.look();
    await g.tap(0);
    const [x,y] = g.at(0);
    await g.finger("touchStart",[x,y]);
    await g.finger("touchMove",[x+12,y+12]);
    await g.finger("touchEnd");
    assert((await g.look()).parts[0].rot===1,"Stuknięcie z poślizgiem kilku milimetrów przepada");
    await g.press(await g.tool("bend"));
    await g.tap(9);
    assert(await kinds()==="wire,bend,1,0","Nie udało się położyć przewodu i kolanka");
    await g.drag(g.at(0),g.at(9));
    assert(await kinds()==="bend,wire,1,0","Część przeciągnięta na zajęte gniazdo nie zamienia się miejscem");
    assert((await g.look()).parts[9].rot===1,"Zamiana obróciła przeciągniętą część");
    await g.drag(await g.tool("wire"),g.at(0));
    assert(await kinds()==="wire,wire,0,1","Część z paska nie zastępuje tej w gnieździe");
    const {moves} = await g.look();
    await g.drag(g.at(0),g.at(10));
    await g.drag(g.at(0),g.at(0).map(v => v+20));
    const same = await g.look();
    assert(await kinds()==="wire,wire,0,1" && same.parts[10].kind==="bulb" && same.moves===moves,"Upuszczenie na lampkę albo z powrotem zmieniło planszę");
    await g.close();
  }

  // To, czego nie da się ruszyć, też odpowiada: drgnięciem, stuknięciem i pulsowaniem gniazd. Bez ruchu i bez głosu.
  async function answering() {
    const g = await open(only(58));
    const picture = i => g.page.evaluate(i => {
      const k = canvas.width/canvas.clientWidth, x = offX+(i%level.cols)*scale, y = offY+Math.floor(i/level.cols)*scale;
      let sum = 0;
      for (const [n,v] of ctx.getImageData(x*k,y*k,scale*k,scale*k).data.entries()) sum = (sum*31+v*(n%7+1))%1e9;
      return sum;
    },i);
    const {parts,open:sockets,moves} = await g.look(), battery = parts.findIndex(p => p?.kind==="battery"), hole = sockets.indexOf(true);
    await g.page.clock.runFor(500);
    const still = [await picture(battery),await picture(hole)], quiet = g.said(), beeps = await g.page.evaluate(() => beeps);
    await g.page.clock.runFor(200);
    assert(await picture(battery)===still[0] && await picture(hole)===still[1],"Plansza 58 rusza się bez dotknięcia");
    await g.tap(battery);
    await g.page.clock.runFor(60);
    assert(await picture(battery)!==still[0],"Dotknięta bateria nawet nie drgnie");
    assert(await g.page.evaluate(() => beeps)===beeps+1,"Dotknięta bateria milczy");
    assert(await picture(hole)!==still[1],"Po dotknięciu baterii gniazdo nie pokazuje, że jest wolne");
    await g.page.clock.runFor(2000);
    assert(await picture(battery)===still[0] && await picture(hole)===still[1],"Reakcja nie znika");
    // Pociągnięcie za baterię, dotknięcie tła nad obwodem i zużyta część w pasku to też gesty.
    await g.drag(g.at(battery),g.at(hole));
    const [x,y] = g.at(battery);
    await g.press([x,y-(g.at(hole)[1]-y)/2-15]);
    const after = await g.look();
    assert(after.moves===moves && layout(after.parts)===layout(parts) && g.said()===quiet,"Reakcja zmieniła planszę albo uruchomiła lektora");
    await g.tap(hole);
    await g.tap(hole+1);
    await g.press(await g.tool("bend"));
    assert(await g.page.evaluate(() => beeps)===beeps+6,"Pociągnięta bateria, puste tło albo zużyta część w pasku milczy");
    await g.close();
  }

  // Kładzie części w dziurach i obraca je dotknięciami.
  async function build(g,holes,parts) {
    // Klucze idą pierwsze, bo dopóki są luźne, każde dotknięcie je obraca. Reszta rodzajami, żeby rzadziej sięgać do paska.
    const cells = holes.flatMap(i => parts[i] ? [{i,...parts[i]}] : []).sort((a,b) => isLever(b.kind)-isLever(a.kind) || a.kind.localeCompare(b.kind));
    for (const [n,{i,kind,rot}] of cells.entries()) {
      if (kind!==cells[n-1]?.kind) await g.press(await g.tool(kind));
      await Promise.all(Array.from({length:rot+1},() => g.tap(i)));
      const {nr,parts:now} = await g.look();
      assert(now[i]?.kind===kind && now[i].rot===rot && !now[i].on,
        "Plansza "+nr+": "+(isLever(kind) ? "luźny klucz nie obraca się od dotknięcia" : "część "+kind+" nie stoi tak, jak trzeba"));
    }
  }

  // Wszystkie plansze na stole prawdziwym dotykiem, w kolejności trasy. Obwód podaje solver, a na dużej siatce rysunek.
  // Klucze ustawiamy na planszy: luźny się obraca, a wpięty przełącza. Naprawy przechodzi repairs_flow.mjs.
  async function walk(list,size) {
    const g = await open({levelIdx:list[0]-1,done:route.filter(id => !list.includes(id))},size);
    for (const nr of list) {
      let view = await g.look();
      const {goal,cols,holes,good} = lessons[nr-1], name = "Plansza "+nr+": ", hole = holes[0];
      assert(view.nr===nr,"Zamiast planszy "+nr+" otworzyła się "+view.nr);
      const start = JSON.parse(g.events.actions.findLast(a => a.action==="level_start").detail);
      assert(start.level===nr && start.step===route.indexOf(nr)+1 && start.scored!==start.practice,name+"zły wpis w dzienniku: "+JSON.stringify(start));
      if (SHORTS[nr]) {
        // Awaria: przewód, który robi zwarcie, zdejmuje wybrane od razu 🗑️ albo przytrzymanie, a dotknięcie włącza baterię.
        // Niewinny przewód zdjęty przez pomyłkę wraca drugim dotknięciem i można zdjąć następny.
        const innocent = view.open.findIndex((open,i) => open && view.parts[i] && i!==SHORTS[nr]);
        if (start.practice && innocent>=0) for (let n=0; n<2; n++) await g.tap(innocent);
        await g.tap(SHORTS[nr],start.practice ? 0 : 600);
        await g.tap(view.parts.findIndex(p => p?.kind==="battery"));
      } else if (goal==="samples") {
        for (let n=0; n<4; n++) await g.tap(hole);
      } else {
        await build(g,holes,good[0].parts);
        view = await g.look();
        const levers = view.parts.flatMap((p,i) => isLever(p?.kind) ? [i] : []), battery = view.parts.findIndex(p => p?.kind==="battery");
        // Każde ustawienie kluczy po kolei. Pod żaglami zamiast tego odwracamy baterię.
        for (const i of goal==="wind" ? [battery,battery] : [0,1,0].flatMap(k => levers[k] ?? [])) {
          if ((await g.look()).works) break;
          await g.tap(i);
          const now = (await g.look()).parts[i];
          assert(!isLever(now.kind) || ends(now).join()===ends(view.parts[i]).join(),name+"wpięty klucz obrócił się zamiast przełączyć");
        }
      }
      await g.wait(800);
      assert(g.won(nr)===1,name+"poprawny obwód nie daje wygranej");
      await goNext(g.page,"#btnNext");
    }
    const {nr} = await g.look(), after = route[route.indexOf(list.at(-1))+1];
    assert(nr===after,"Po planszy "+list.at(-1)+" zamiast "+after+" otwiera się "+nr);
    await g.close();
  }

  // Podpowiedź na pustej siatce: obwód ułożony po swojemu ma jeden zły róg i to on świeci. Nic się przy tym nie układa.
  async function hinting() {
    const g = await open(only(60)), mirror = lessons[59].good.find(a => a.parts[5]?.kind==="switch" && a.parts[8]?.rot===3).parts;
    const start = await g.look();
    await build(g,lessons[59].holes,mirror.with(8,{kind:"bend",rot:0}));
    const before = await g.look();
    for (const left of [1,0]) {
      await g.push("#btnHint");
      const now = await g.page.evaluate(() => ({at:hintAt,left:document.querySelector("#btnHint").textContent,tried:document.querySelectorAll(".step-pill.done").length}));
      assert(now.at===8 && now.left==="💡"+left && !now.tried,"Podpowiedź na planszy "+start.nr+" zamiast złego rogu wskazuje pole "+now.at);
    }
    assert(layout((await g.look()).parts)===layout(before.parts),"Podpowiedź sama układa części");
    for (let n=0; n<3; n++) await g.tap(8);
    await g.tap(5);
    assert((await g.look()).works,"Po poprawieniu wskazanego rogu latarka nie działa");
    await g.close();
  }

  // Trzydzieści dotknięć na ślepo w otwarte gniazda. Zamiana części nie może układać obwodu za dziecko.
  // A dziecko, które stuka w dziurę, aż wskoczy dobra część, przechodzi bez paska każdą planszę ze wzorem.
  async function blind() {
    const g = await open({});
    const rate = (nr,games) => g.page.evaluate(({nr,games}) => {
      let seed = nr, wins = 0;
      const random = n => { // mulberry32
        let t = seed += 0x6d2b79f5;
        t = Math.imul(t^t>>>15,t|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)%n;
      };
      KB.save = KB.logAction = KB.speak = playSfx = () => {};
      for (let game=0; game<games; game++) {
        loadLevel(nr-1);
        const sockets = board.flatMap((p,i) => socket(i) && (!p?.fixed || p.tripped) ? [i] : []);
        for (let n=0; n<30 && !valid; n++) edit(sockets[random(sockets.length)],selectedTool,"tap");
        wins += valid;
      }
      return {lucky:Math.round(100*wins/games),practice};
    },{nr,games});
    const {lucky:first} = await rate(1,1000);
    assert(first<=62,"Na planszy 1 stukanie na ślepo wygrywa "+first+"% prób");
    let easy = 0;
    for (const nr of route.slice(0,-1)) {
      const {place} = boards[nr-1], {lucky,practice} = await rate(nr,place ? 1 : 60); // naprawy sprawdza repairs_flow.mjs
      if (practice) easy++;
      else assert(place || lucky<=5,"Na planszy "+nr+" stukanie na ślepo wygrywa "+lucky+"% prób");
    }
    assert(easy<route.length/2,"Plansz bez oceny jest "+easy+", więc zgadywanie wystarcza na pół trasy");
    const stuck = await g.page.evaluate(() => LEVELS.filter(lv => lv.missing && !lv.place).filter(lv => {
      loadLevel(LEVELS.indexOf(lv));
      const holes = board.flatMap((p,i) => socket(i) && !p ? [i] : []);
      for (let round=0; round<4; round++) for (const i of holes) for (let n=0; n<30 && !valid && !isRight(i); n++) edit(i,selectedTool,"tap");
      const levers = board.flatMap((p,i) => p && isLever(p) ? [i] : []);
      for (const k of [0,1,0]) if (!valid && levers.length>k) edit(levers[k],selectedTool,"tap");
      return !valid;
    }).map(lv => lv.id));
    assert(!stuck.length,"Samym stukaniem nie da się skończyć plansz "+stuck);
    await g.close();
    return first;
  }

  // Zapisy sprzed rozdziałów: zaliczenia i zużyte podpowiedzi zostają, a gra zaczyna od pierwszej nowej planszy i omija zaliczone.
  async function saved() {
    const old = {hints:{1:1,4:2,6:1},hintsAtWin:{1:1,6:1},lang:"pl",courseSig:"46:1isr2ix"}, first = [...Array(17).keys()].slice(1);
    const repaired = Array.from({length:30},(_,i) => 18+i);
    for (const [done,levelIdx,next] of [[[...first,...repaired],15,49],[[1,2,3,6],3,18]]) {
      const g = await open({...old,done,levelIdx}), where = "Zapis z "+done.length+" zaliczonymi: ";
      assert((await g.look()).nr===48,where+"gra nie zaczyna od pierwszej nowej planszy");
      await g.tap((await g.look()).open.indexOf(true));
      await g.wait(800);
      await goNext(g.page,"#btnNext");
      assert(g.won(48)===1 && (await g.look()).nr===next,where+"po planszy 48 nie otwiera się "+next);
      await g.push("#btnLevels");
      const stars = await g.page.$$eval("#pickerGrid button",list => list.flatMap((b,i) => b.matches(".done") ? [i] : []));
      assert(stars.map(i => route[i]).sort((a,b) => a-b).join()===[...done,48].sort((a,b) => a-b).join(),where+"gwiazdki stoją przy złych planszach");
      await g.page.locator("#pickerGrid button").nth(route.indexOf(4)).tap();
      assert((await g.look()).nr===4 && await g.page.textContent("#btnHint")==="💡0",where+"plansza 4 odnawia podpowiedzi");
      await g.push("#btnHint");
      assert(g.events.actions.at(-1).action==="hint_blocked",where+"zużyta podpowiedź znów działa");
      for (const i of [3,3,3,7,7,10,10]) await g.tap(i);
      await g.wait(800);
      assert(g.won(4)===1 && g.events.levels.at(-1).hints===2,where+"plansza 4 nie daje się dokończyć");
      const now = JSON.parse(g.stateBox.raw);
      assert([...done,48,4].every(id => now.done.includes(id)) && JSON.stringify(now.hints)===JSON.stringify(old.hints),where+"zniknęły zaliczenia albo podpowiedzi: "+g.stateBox.raw);
      await g.close();
    }
  }

  // Lista plansz: rozdziały z obrazkiem, kafelki na palec, a przycisk zamknięcia zawsze na wierzchu.
  async function list(size) {
    const g = await open(only(16),size);
    await g.look();
    await g.push("#btnLevels");
    const {tiles,wrong} = await g.page.evaluate(() => {
      const box = document.querySelector("#pickerGrid"), wrong = [], tiles = [...box.querySelectorAll("button")], close = document.querySelector("#btnPickerClose").getBoundingClientRect();
      const say = (bad,what) => { if (bad) wrong.push(what); };
      if (box.getBoundingClientRect().bottom>close.top+1 || close.bottom>innerHeight) wrong.push("zamknięcie zasłania listę");
      for (const b of tiles) {
        b.scrollIntoView({block:"nearest"});
        const r = b.getBoundingClientRect(), view = box.getBoundingClientRect();
        say(r.width<44 || r.height<44,b.textContent+" ma "+r.width+"×"+r.height);
        say(r.left<0 || r.right>innerWidth || r.top<view.top-1 || r.bottom>view.bottom+1,b.textContent+" nie mieści się");
        say(r.left<68 && r.top<56,b.textContent+" leży pod ⬅");
      }
      say(box.scrollWidth>box.clientWidth,"lista przewija się w bok");
      say([...box.querySelectorAll(".chapter")].some(row => !row.firstChild.firstChild),"rozdział bez obrazka");
      return {tiles:tiles.map(b => parseInt(b.textContent)),wrong};
    });
    assert(!wrong.length && tiles.join()===route.map((_,i) => i+1).join(),"Lista "+size.width+"×"+size.height+": "+(wrong[0] || tiles));
    const last = route.length-1;
    await g.page.locator("#pickerGrid button").nth(last).tap();
    assert((await g.look()).nr===route[last],"Ostatni kafelek listy otwiera inną planszę");
    await g.close();
  }

  const table = route.slice(0,-1).filter(id => !boards[id-1].place), third = Math.ceil(table.length/3);
  const phone = {width:411,height:840}, narrow = {width:360,height:740}, wide = {width:840,height:385};
  const parts = {"łagodna krzywa":curve,"prawdziwy prąd":physics,"dotykanie 1":() => tapping(1),"dotykanie 2":() => tapping(2),"dotykanie 4":() => tapping(4),
    "spokojna wygrana":calm,próbki:samples,zamiana:swapping,odpowiedzi:answering,"plansze 1–6":() => walk(table.slice(0,third),phone),
    "dalsze plansze":() => walk(table.slice(third,2*third),narrow),"ostatnie plansze":() => walk(table.slice(2*third),wide),podpowiedzi:hinting,"na ślepo":blind,"stary zapis":saved,
    "lista 411×840":() => list(phone),"lista 360×740":() => list(narrow),"lista 840×385":() => list(wide)};
  const results = await Promise.allSettled(Object.values(parts).map(part => part()));
  const wrong = results.flatMap((r,i) => r.status==="rejected" ? [Object.keys(parts)[i]+": "+String(r.reason?.message || r.reason).split("\n")[0]] : []);
  assert(!wrong.length,wrong.join("\n  "));
  const value = name => results[Object.keys(parts).indexOf(name)].value;
  return "rozdziały: "+chapters.length+", rzeczy: "+value("łagodna krzywa")+", każda osobno, prąd w "+value("prawdziwy prąd")+" ułożeniach, "+table.length+
    " plansz na stole palcem; plansze 1, 2 i 4 stukaniem (najwyżej "+[1,2,4].map(nr => value("dotykanie "+nr)).join("/")+"), plansza 1 na ślepo "+value("na ślepo")+"%";
}
