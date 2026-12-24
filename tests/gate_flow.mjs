// Autka: powrót na niezaliczony parking i rozdziały „Szlaban”, w których wyjazd otwiera auto stojące na płycie.
import {sweepWins} from "./cars_progression.mjs";

const OLD_SIG = "240:1fweicf"; // podpis trasy sprzed szlabanu, taki jest w dawnych zapisach
const GOAL = "Uwolnij czerwone autko z parkingu.", GATE_GOAL = "Podnieś szlaban i uwolnij czerwone autko.";
const GATE_RULE = "Szlaban podnosi się, gdy na płycie stoi auto.";
// Rozdział: pierwsze miejsce na trasie, liczba plansz, siatka, najmniej ruchów, ile ruchów bez szlabanu, szansa gracza na ślepo.
const CHAPTERS = [
  {from:45, count:4, n:5, moves:1, free:[0,0]},
  {from:49, count:8, n:5, moves:2, free:[1,1], luck:.3},
  {from:69, count:12, n:5, moves:3, free:[1,2], luck:.2},
  {from:93, count:12, n:5, moves:4, free:[1,3], luck:.15},
  {from:119, count:12, n:6, moves:4, free:[1,3], luck:.1},
  {from:147, count:12, n:6, moves:5, free:[2,4], luck:.08},
];

// Niezależny model: miejsca aut i plansza malowana od nowa, bez kodu gry. Ruch to [auto, o ile pól].
function parking({n, blocks, plate}) {
  const field = (car,at) => blocks[car][3]==="H" ? blocks[car][0]*n+at : at*n+blocks[car][1];
  const paint = cars => {
    const taken = new Uint8Array(n*n);
    cars.forEach((at,car) => { for (let k=0; k<blocks[car][2]; k++) taken[field(car,at+k)] = 1; });
    return taken;
  };
  const wayClear = cars => !paint(cars).subarray(2*n+cars[0]+blocks[0][2],3*n).includes(1);
  const pressed = cars => !!paint(cars)[plate[0]*n+plate[1]];
  const moves = cars => {
    const taken = paint(cars), found = [];
    cars.forEach((at,car) => {
      for (const way of [-1,1]) for (let by=way;; by+=way) {
        const front = at+by+(way>0 ? blocks[car][2]-1 : 0);
        if (front<0 || front>=n || taken[field(car,front)]) break;
        found.push([car,by]);
      }
    });
    return found;
  };
  const drive = (cars,[car,by]) => cars.with(car,cars[car]+by);
  const start = blocks.map(([r,c,,way]) => way==="H" ? c : r);
  const out = cars => wayClear(cars) && pressed(cars);
  function solve(done = out, from = start) {
    const queue = [{cars:from,path:[]}], seen = new Set([from.join()]);
    for (const {cars,path} of queue) {
      if (done(cars)) return path;
      for (const move of moves(cars)) {
        const next = drive(cars,move), key = next.join();
        if (!seen.has(key)) { seen.add(key); queue.push({cars:next,path:[...path,move]}); }
      }
    }
  }
  return {start, moves, drive, out, wayClear, pressed, solve};
}

export async function gateFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const phone = (width = 411, height = 840) => browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});

  async function open(ctx, saved = {}) {
    const stateBox = {raw:JSON.stringify(saved)};
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.tones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...at) { window.tones++; return start.apply(this,at); };
    });
    await page.clock.install();
    await page.goto("https://kids.local/wyjedz-autkiem/index.html",{waitUntil:"load"});
    const card = await page.textContent("#kidsStart");
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const touch = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    // Palec na środku auta. Auto jedzie za nim o podaną liczbę pól od miejsca chwycenia.
    async function grab(car) {
      const [x,y,dx,dy] = await page.evaluate(car => {
        const r = document.querySelector('[data-block="'+car+'"]').getBoundingClientRect(), step = cellSize+gap;
        return [r.x+r.width/2,r.y+r.height/2,...(blocks[car].o==="H" ? [step,0] : [0,step])];
      },car);
      let at = 0;
      await touch("touchStart",[x,y]);
      return {
        async to(by) {
          for (let i=1; i<=4; i++) {
            await page.waitForTimeout(16);
            const now = at+(by-at)*i/4;
            await touch("touchMove",[x+dx*now,y+dy*now]);
          }
          at = by;
        },
        lift:() => touch("touchEnd"), lose:() => touch("touchCancel"),
      };
    }
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    return {
      page, events, actions, card, grab,
      drag:async ([car,by]) => { const hand = await grab(car); await hand.to(by); await hand.lift(); },
      tapPart:async part => {
        const box = await page.locator(".gate .touch").nth(part).boundingBox();
        await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
      },
      look:() => page.evaluate(() => ({
        open:grid.classList.contains("gate-open"), called:!!document.querySelector(".gate.call"), honk:!!document.querySelector(".hero.honk"),
        cars:blocks.map(b => b.o==="H" ? b.c : b.r), tones, moves, won,
      })),
      arm:() => page.evaluate(() => document.querySelector(".gate .arm").getBoundingClientRect().height/cellSize),
      step:() => actions("level_start").at(-1).step, saved:() => JSON.parse(stateBox.raw),
      said:text => events.speaks.filter(s => s.text===text).length,
    };
  }

  const base = await phone();
  const {PARKINGS, courseSig, oldSig, hinted} = await (await open(base)).page.evaluate(() => ({
    PARKINGS, courseSig:COURSE_SIG, oldSig:KidsCourse.signature(PATH.filter(id => id<240)),
    hinted:PARKINGS.filter(p => p.plate).map(p => solveParking(p.n,p.blocks.map(([r,c,l,o]) => ({r,c,l,o})),p.plate).path.map(m => [m.idx,m.delta])),
  }));
  const OLD_ROUTE = PARKINGS.filter(p => p.id<240).map(p => p.id), gates = PARKINGS.filter(p => p.plate);
  const stepOf = id => PARKINGS.findIndex(p => p.id===id)+1;
  // Zapis, w którym zostały tylko wskazane parkingi.
  const only = (ids,extra) => ({courseSig, curLevel:ids[0], solved:PARKINGS.map(p => p.id).filter(id => !ids.includes(id)), ...extra});

  // Parking zaliczony albo bez żarówek to zły początek wizyty: gra zaczyna od najniższego braku.
  async function comeback(ctx) {
    const hard = 130, harder = 170, gap = 12, easy = OLD_ROUTE[gap-1];
    const done = OLD_ROUTE.slice(0,30).filter(id => id!==easy), hints = {[done[3]]:2,[done[8]]:1};
    const enter = saved => open(ctx,{courseSig,curLevel:hard,maxUnlocked:29,returnLot:null,solved:done,levelHintCounts:hints,...saved});

    const solved = await enter({solved:[...done,hard]});
    assert(solved.step()===gap,"Zaliczony parking "+stepOf(hard)+" otworzył "+solved.step()+" zamiast najniższego braku "+gap);
    assert(await solved.page.isHidden("#returnBtn"),"Zaliczony parking nie potrzebuje „Wróć”");

    const spent = await enter({levelHintCounts:{...hints,[hard]:2}});
    assert(spent.step()===gap,"Parking bez żarówek otworzył "+spent.step()+" zamiast "+gap);
    await spent.page.tap("#returnBtn");
    assert(spent.step()===stepOf(hard) && await spent.page.textContent("#hintBtn")==="💡0",
      "„Wróć” nie prowadzi do odłożonego parkingu albo oddaje żarówki");

    // Parking odłożony wcześniej ma pierwszeństwo pod „Wróć” przed tym, na którym skończyły się żarówki.
    const kept = await enter({curLevel:harder,returnLot:hard,levelHintCounts:{...hints,[harder]:2}});
    assert(kept.step()===gap && (await kept.page.textContent("#returnBtn")).endsWith(" "+stepOf(hard)),
      "Drugi trudny parking otworzył "+kept.step()+" albo zabrał miejsce pod „Wróć”");

    const fair = await enter({levelHintCounts:{...hints,[hard]:1}});
    assert(fair.step()===stepOf(hard),"Niedokończony parking z żarówką zniknął, jest "+fair.step());

    const all = await enter({solved:PARKINGS.map(p => p.id)});
    assert(all.step()===stepOf(hard),"Po przejściu wszystkiego powtórka uciekła na "+all.step());
  }

  // Zapis sprzed szlabanu: zaliczenia i zużyte żarówki zostają, a dziecko trafia na najniższy brak.
  async function oldSaves(ctx) {
    const known = OLD_ROUTE.slice(0,44), hints = {[known[5]]:2,150:1}, before = {courseSig:OLD_SIG,maxUnlocked:43,returnLot:150,levelHintCounts:hints};
    const same = (game,solved) => game.saved().solved.join()===solved.join() && JSON.stringify(game.saved().levelHintCounts)===JSON.stringify(hints);
    const early = known.filter((_,i) => i!==29);
    const holed = await open(ctx,{...before,curLevel:150,solved:early});
    assert(holed.step()===30 && same(holed,early),"Dawny zapis z brakiem 30 otworzył "+holed.step()+" albo stracił zaliczenia lub żarówki");
    const ready = await open(ctx,{...before,curLevel:known[43],solved:known});
    assert(ready.step()===45 && same(ready,known),"Dawny zapis po 44 otworzył "+ready.step()+" albo stracił zaliczenia lub żarówki");

    // Kto przeszedł całą dawną trasę, dostaje same szlabany.
    const all = await open(ctx,{...before,curLevel:3,solved:OLD_ROUTE});
    const seen = [];
    for (let i=0; i<13; i++) {
      seen.push(all.step());
      const lot = PARKINGS[all.step()-1];
      for (const move of parking(lot).solve()) await all.drag(move);
      await all.page.clock.fastForward(1300);
      await goNext(all.page,"#nextBtn");
    }
    assert(seen.join()==="45,46,47,48,49,50,51,52,53,54,55,56,69","Po dawnej trasie kolejność to "+seen);
  }

  // Każda plansza ze szlabanem sprawdzona modelem, w tym gracze na ślepo.
  async function boards() {
    assert(gates.length===60,"W grze jest "+gates.length+" parkingów ze szlabanem zamiast 60");
    assert(PARKINGS.length===300 && gates.every((p,i) => p.id===240+i) && oldSig===OLD_SIG,"Zmieniły się numery albo dawna trasa");
    const mirror = ({n,blocks}) => blocks.map(([r,c,l,way]) => [way==="V" ? n-r-l : n-1-r,c,l,way]);
    const layout = blocks => blocks[0].join("")+"|"+blocks.slice(1).map(b => b.join("")).sort();
    const shapes = new Set(PARKINGS.map(p => [layout(p.blocks),...(p.n===5 ? [layout(mirror(p))] : [])].sort()[0]));
    assert(shapes.size===300,"Układy aut się powtarzają: "+(300-shapes.size));

    let seed = 1, first = 0;
    const random = list => { // mulberry32: przy każdym uruchomieniu te same losy
      let t = seed = seed+0x6D2B79F5|0;
      t = Math.imul(t^t>>>15,t|1);
      t ^= t+Math.imul(t^t>>>7,t|61);
      return list[((t^t>>>14)>>>0) % list.length];
    };
    for (const {from,count,n,moves,free,luck} of CHAPTERS) {
      for (const lot of gates.slice(first,first+=count)) {
        await new Promise(setImmediate); // obok pracują przeglądarki
        const name = "Parking "+stepOf(lot.id)+": ", {start,solve,out,wayClear,...model} = parking(lot);
        assert(stepOf(lot.id)>=from && stepOf(lot.id)<from+count && lot.n===n && lot.minMoves===moves && !!lot.practice===(moves<3),name+"nie to miejsce");
        const shortest = solve()?.length, cleared = solve(wayClear).length;
        assert(shortest===moves && cleared>=free[0] && cleared<=free[1],name+"najkrócej "+shortest+", bez szlabanu "+cleared);
        const hint = hinted[gates.indexOf(lot)];
        assert(hint.length===moves && out(hint.reduce(model.drive,start)),name+"żarówka zna złą drogę");
        if (!luck) continue;
        // Wszystko po kolei do oporu: rzędami i kolumnami, od początku i od końca, w jedną stronę oraz tam i z powrotem.
        const [hero,...rows] = lot.blocks, columns = rows.toSorted((a,b) => a[1]-b[1] || a[0]-b[0]);
        for (const order of [rows,rows.toReversed(),columns,columns.toReversed()]) for (const way of [-1,1]) for (const turn of [true,false])
          assert(!sweepWins({...lot,blocks:[hero,...order]},way,turn),name+"wystarczy przesuwać wszystko po kolei");
        for (const push of [false,true]) {
          let wins = 0;
          for (let game=0; game<300; game++) {
            let cars = start;
            for (let k=0; k<4*moves && !out(cars); k++) {
              const list = model.moves(cars);
              cars = model.drive(cars,random(push ? list.filter(([car,by],i) => list[i+1]?.[0]!==car || list[i+1][1]*by<0) : list));
            }
            wins += out(cars);
          }
          assert(wins/300<=luck,name+(push ? "machanie do oporu" : "losowe przesuwanie")+" wygrywa "+Math.round(wins/3)+"%");
        }
      }
    }
  }

  // Pierwsze szlabany palcem: każdy gest ma skutek, ramię reaguje w trakcie jazdy i nic nie wyjeżdża za wcześnie.
  async function firstGates(ctx) {
    const [a,b,c,d,e] = gates.map(p => p.id), game = await open(ctx,only([a,b,c,d,e]));
    const {page,look,arm} = game;
    assert(game.step()===45 && !(await look()).open && await arm()>1,"Pierwszy szlaban nie zamyka wyjazdu");
    const answers = async (gesture,text) => {
      const {tones,cars} = await look();
      await gesture();
      const now = await look();
      assert(now.tones>tones && now.called && !now.won,text+": "+JSON.stringify(now));
      return {before:cars,now};
    };
    const atGate = await answers(() => game.drag([0,3]),"Czerwone przy zamkniętym szlabanie nie dostało odpowiedzi");
    assert(atGate.now.honk && atGate.now.cars[0]===3,"Czerwone nie zatrąbiło przy szlabanie");
    for (const [part,name] of [[0,"płyty"],[1,"szlabanu"]]) {
      await page.evaluate(() => document.querySelector(".gate").classList.remove("call"));
      const {before,now} = await answers(() => game.tapPart(part),"Dotknięcie "+name+" jest nieme");
      assert(now.cars.join()===before.join() && now.moves===1,"Dotknięcie "+name+" ruszyło auto");
    }

    const hand = await game.grab(1);
    await hand.to(2.8);
    assert((await look()).open && !(await look()).won,"Szlaban nie idzie w górę, gdy auto wjeżdża na płytę");
    await page.waitForFunction(() => document.querySelector(".gate .arm").getBoundingClientRect().height < cellSize/2);
    const {tones} = await look();
    for (const by of [2.45,2.55,2.45]) await hand.to(by);
    assert((await look()).tones===tones,"Drżący palec trzepocze szlabanem");
    await hand.to(1);
    assert(!(await look()).open,"Szlaban nie opada, gdy auto zjeżdża z płyty");
    await hand.to(3);
    await hand.lose();
    const lost = await look();
    assert(!lost.open && !lost.won && lost.cars[1]===0 && lost.moves===1,"Zgubiony palec zostawił auto na płycie: "+JSON.stringify(lost));
    await game.drag([1,3]);
    const motion = await page.evaluate(() => [".gate .arm",".hero"].map(q => document.querySelector(q).getAnimations()[0]?.effect.getTiming()));
    assert(motion[0],"Ramię przeskoczyło, zamiast iść w górę");
    assert((await look()).won && motion[1].delay>=motion[0].duration,"Czerwone rusza, zanim ramię pójdzie w górę");
    await page.clock.fastForward(1300);
    assert(await page.isVisible("#win.show") && game.events.levels.at(-1).level===241 && game.events.levels.at(-1).moves===2,"Brak wygranej na pierwszym szlabanie");
    await goNext(page,"#nextBtn");

    // Za płytę: ramię poszło w górę i opadło, a cofnięcie i nowa próba działają.
    const past = (await look()).tones;
    await game.drag([1,3]);
    const beyond = await look();
    assert(!beyond.open && !beyond.won && beyond.tones>=past+3,"Auto za płytą trzyma szlaban albo przejechało po niej po cichu");
    await page.tap("#undoBtn");
    await game.drag([1,1]);
    await page.clock.fastForward(1300);
    await goNext(page,"#nextBtn");

    // Auto stoi na płycie, ale jeszcze w wyjeździe: szlaban w górze, czerwone czeka.
    const up = PARKINGS[46].blocks.findIndex(([,,,way]) => way==="V");
    await game.drag([up,-2]);
    assert((await look()).open && !(await look()).won,"Czerwone ruszyło mimo auta w wyjeździe");
    await page.tap("#undoBtn");
    assert(!(await look()).open,"Cofnięcie nie opuściło szlabanu");
    await game.drag([up,-2]);
    const silent = (await look()).tones;
    await page.tap("#resetBtn");
    assert(!(await look()).open && (await look()).tones===silent,"„Od nowa” zostawiło szlaban w górze albo zahałasowało");
    await page.waitForFunction(() => document.querySelector(".gate .arm").getBoundingClientRect().height > cellSize);
    await game.drag([up,-3]);
    await page.clock.fastForward(1300);
    await goNext(page,"#nextBtn");

    // Dawny sposób „odetkaj drogę” już nie wystarcza: czerwone trąbi, płyta miga.
    await page.evaluate(id => loadLevel(id),e);
    const freeWay = await answers(() => game.drag(parking(gates[4]).solve(parking(gates[4]).wayClear)[0]),"Wolna droga bez płyty nie dała znaku");
    assert(freeWay.now.honk && !freeWay.now.open,"Czerwone nie zatrąbiło po odetkaniu drogi");
    assert(!game.events.pageErrors.length,game.events.pageErrors.join(" "));
  }

  // Wszystkie 60 plansz palcem, drogą z niezależnego modelu, na trzech układach ekranu.
  const drive = (part,...size) => async ctx => {
    const lots = gates.filter((_,i) => i%4===part), game = await open(ctx,only(lots.map(p => p.id)));
    for (const lot of lots) {
      const start = game.actions("level_start").at(-1), name = "Parking "+stepOf(lot.id)+" ("+size.join("×")+"): ";
      assert(start.step===stepOf(lot.id) && start.level===lot.id+1 && start.lesson.endsWith("-szlaban")
        && start.scored===!lot.practice && start.practice===!!lot.practice,name+"zły opis planszy "+JSON.stringify(start));
      const path = parking(lot).solve();
      for (const move of path) {
        assert(!(await game.look()).won,name+"wygrana przed końcem drogi");
        await game.drag(move);
      }
      await game.page.clock.fastForward(1300);
      const result = game.events.levels.at(-1);
      assert(await game.page.isVisible("#win.show") && result.success && result.level===lot.id+1 && result.moves===lot.minMoves,name+"droga z modelu nie wygrywa");
      await goNext(game.page,"#nextBtn");
    }
    assert(game.events.levels.length===lots.length && !game.events.pageErrors.length,"Ponad miarę wyników albo błąd strony "+game.events.pageErrors);
  };

  // Żarówka prowadzi do płyty, a żółw i „Inny” zostają przy szlabanach.
  async function helpers(ctx) {
    const from = gates.slice(12,24)[3], game = await open(ctx,only(gates.map(p => p.id),{curLevel:from.id})), {page} = game;
    const lot = async () => PARKINGS[game.step()-1], count = async () => page.textContent("#hintBtn");
    await page.clock.fastForward(20000);
    const {solve} = parking(from);
    for (const left of [1,0]) {
      await page.tap("#hintBtn");
      const now = (await game.look()).cars, shown = await page.evaluate(() => [hintMove.idx,hintMove.delta]);
      assert(await page.locator(".hint-glow").getAttribute("data-block")===String(shown[0]) && await count()==="💡"+left,"Żarówka nie świeci na aucie");
      assert(solve(undefined,parking(from).drive(now,shown)).length===solve(undefined,now).length-1,"Żarówka prowadzi na manowce");
      await game.drag(shown);
    }
    await page.tap("#resetBtn");
    await page.tap("#hintBtn");
    assert(await count()==="💡0" && await page.evaluate(() => hintMove===null),"Reset oddał żarówki");

    await game.drag(parking(from).moves(parking(from).start)[0]);
    const parked = (await game.look()).cars.join();
    await page.tap("#otherBtn");
    const other = await lot();
    assert(other.id!==from.id && other.plate && other.n===from.n && other.minMoves===from.minMoves,"„Inny” wyszedł ze szlabanów: "+other.id);
    await page.tap("#easierBtn");
    const lighter = await lot();
    assert(lighter.plate && lighter.minMoves===from.minMoves-1,"Żółw wyszedł ze szlabanów: "+lighter.id);
    await page.tap("#returnBtn");
    assert((await lot()).id===from.id && (await game.look()).cars.join()===parked && await count()==="💡0","„Wróć” zgubiło ustawienie aut");

    // Zwykły parking zostaje przy zwykłych, a na dużej siatce żółw schodzi do szlabanów na małej.
    await page.evaluate(id => loadLevel(id),OLD_ROUTE[20]);
    await page.tap("#otherBtn");
    assert(!(await lot()).plate && !await page.locator(".gate").count() && (await game.look()).open,"Zwykły parking dostał szlaban");
    await page.evaluate(id => loadLevel(id),gates[36].id);
    await page.tap("#easierBtn");
    assert((await lot()).plate && (await lot()).n===5 && (await lot()).minMoves===3,"Żółw z dużego parkingu nie znalazł małego ze szlabanem");

    await page.tap("#lvlLabel");
    const heads = await page.locator("#lvlPickerGrid h2").allTextContents();
    for (const {from,count,n} of CHAPTERS) assert(heads.includes("🚧 "+n+" × "+n+"   ·   "+from+" – "+(from+count-1)),"Lista nie pokazuje rozdziału od "+from+": "+heads);
    assert(heads.filter(h => h.includes("57 – 66")).length===1,"Zwykłe parkingi po szlabanie mają zły zakres: "+heads);
  }

  // Cel szlabanu słychać na dwóch pierwszych takich parkingach w wizycie, a pomoc mówi, co go podnosi.
  async function voice(ctx) {
    const [a,b,c] = gates.map(p => p.id);
    const straight = await open(ctx,only([a,b,c]));
    assert(straight.card.includes(GATE_GOAL) && straight.said(GATE_GOAL)===1 && !straight.said(GOAL),"Karta startowa nie mówi o szlabanie albo mówi dwa razy");
    await straight.page.tap("#resetBtn");
    assert(straight.said(GATE_GOAL)===1,"„Od nowa” powtórzyło cel");

    const game = await open(ctx,only([OLD_ROUTE[43],a,b,c]));
    assert(game.card.includes(GOAL) && game.said(GOAL)===1,"Zwykły parking dostał cel szlabanu");
    const help = async () => {
      const before = game.events.speaks.length;
      await game.page.tap("#helpBtn");
      const said = game.events.speaks.slice(before).map(s => s.text), tile = await game.page.locator(".v-item",{hasText:"🚧"}).isVisible();
      await game.page.tap("#vPlayBtn");
      return {rule:said.includes(GATE_RULE),tile};
    };
    const plain = await help();
    assert(!plain.rule && !plain.tile,"Pomoc zdradza szlaban przed pierwszą płytą");
    for (const heard of [1,2,2]) {
      const lot = PARKINGS[game.step()-1], {solve,wayClear} = parking(lot);
      for (const move of solve(lot.plate ? undefined : wayClear)) await game.drag(move);
      await game.page.clock.fastForward(1300);
      await goNext(game.page,"#nextBtn");
      assert(game.said(GATE_GOAL)===heard,"Cel szlabanu na parkingu "+game.step()+" słychać "+game.said(GATE_GOAL)+" razy zamiast "+heard);
    }
    const gate = await help();
    assert(gate.rule && gate.tile,"Pomoc nie mówi, co podnosi szlaban");
  }

  // Płyta, kabel i ramię mieszczą się na każdej z 60 plansz, a kabel nie przecina drogi czerwonego.
  async function looks(ctx) {
    const game = await open(ctx,only(gates.map(p => p.id)));
    for (const [width,height] of [[411,840],[360,740],[840,385]]) {
      await game.page.setViewportSize({width,height});
      await game.page.waitForTimeout(100);
      const wrong = await game.page.evaluate(() => PARKINGS.filter(p => p.plate).flatMap(p => {
        loadLevel(p.id);
        const box = e => e.getBoundingClientRect(), one = q => box(document.querySelector(q)), wrap = one("#boardWrap"), bad = [];
        const [plate,gate] = [...document.querySelectorAll(".gate .touch")].map(box), wire = one(".gate .wire");
        const lane = box(document.querySelectorAll(".cell")[2*p.n]), under = box(document.querySelectorAll(".cell")[p.plate[0]*p.n+p.plate[1]]);
        if (plate.width<44 || plate.height<44 || gate.width<44 || gate.height<44) bad.push("mały cel dotyku");
        if (Math.abs(plate.x+plate.width/2-under.x-under.width/2)>1 || Math.abs(plate.y+plate.height/2-under.y-under.height/2)>1) bad.push("płyta nie leży na swoim polu");
        if (gate.right>wrap.right+1 || gate.bottom>wrap.bottom+1 || gate.top<wrap.top-1 || gate.left<68 && gate.top<56) bad.push("szlaban poza planszą");
        if (wire.top<lane.bottom-2 && wire.bottom>lane.top+2) bad.push("kabel w poprzek drogi");
        if (!grid.classList.contains("gate-open")) {
          const arm = one(".gate .arm");
          if (arm.top>lane.top || arm.bottom<lane.bottom) bad.push("ramię nie zamyka wyjazdu");
        }
        return bad.map(text => p.id+" "+text);
      }));
      assert(!wrong.length,width+"×"+height+": "+wrong.slice(0,5).join(", "));
    }
  }

  const parts = {"Powrót":comeback,"Plansze":boards};
  if (gates.length) Object.assign(parts,{"Dawny zapis":oldSaves,"Pierwsze szlabany":firstGates,"Pomoc":helpers,"Lektor":voice,"Układ":looks,
    "Pion":drive(0,411,840),"Wąski pion":drive(1,360,740),"Poziom":drive(2,840,385),"Pion 2":drive(3,411,840)});
  const wrong = [], sizes = {"Wąski pion":[360,740],"Poziom":[840,385]};
  await Promise.all(Object.entries(parts).map(async ([name,run]) => {
    const ctx = await phone(...(sizes[name] ?? []));
    await run(ctx).catch(error => wrong.push(name+": "+String(error.message).split("\n")[0]));
    await ctx.close();
  }));
  await base.close();
  assert(!wrong.length,wrong.join("\n    "));
  return "60 szlabanów palcem i modelem, dawny zapis, powrót na najniższy brak";
}
