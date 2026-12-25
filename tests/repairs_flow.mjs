// „Warsztat Elektryka”, naprawy: obwody z brakującymi częściami pod latarnią, dzwonkiem, choinką, lodówką i wiatraczkiem.
// Trasa idzie prawdziwym dotykiem, rzeczy mają działać naprawdę, pułapki szkodzić, a zgadywanie przegrywać.
import {readBoards} from "./circuits.mjs";
const SIGNS = {bend:"└┌┐┘", tee:"├┬┤┴", wire:"─│", battery:"B↓←↑", copper:"Cc", foil:"Ff", pencil:"Pp", wood:"X", rubber:"R"};
const BURNING = [{nr:24,hole:11,part:"←"},{nr:51,hole:9,part:"B"}], WEAK = {nr:23,hole:7,part:"P"}, SHORT = {nr:37,hole:7,part:"─"};
const holes = view => view.open.flatMap((open,i) => open ? [i] : []);
const lever = view => view.parts.findIndex(p => p?.kind==="switch");

// Znak brakującej części: rodzaj i liczba obrotów od położenia, w którym leży na tacy.
function piece(sign) {
  const [kind,signs] = Object.entries(SIGNS).find(([,signs]) => signs.includes(sign));
  return {kind,rot:[...signs].indexOf(sign)};
}

export async function repairsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar stoi i rusza tylko na polecenie, a palec, trafianie i rysowanie są prawdziwe.
  async function open(state,size = {width:411,height:840}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page,{stateBox});
    // Dokąd gra prowadzi głośność dzwonka i wiatraka.
    await page.addInitScript(() => {
      const steer = AudioParam.prototype.setTargetAtTime;
      window.volumes = new Map();
      AudioParam.prototype.setTargetAtTime = function(value) { volumes.set(this,value); return steer.apply(this,arguments); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/warsztat-elektryka/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const wait = ms => page.clock.fastForward(ms), run = ms => page.clock.runFor(ms);
    async function press(point,hold) {
      const down = finger("touchStart",point);
      if (hold) { await down; await wait(hold); }
      await Promise.all([down,finger("touchEnd")]);
    }
    const button = async selector => {
      const box = await page.locator(selector).boundingBox();
      await press([box.x+box.width/2,box.y+box.height/2]);
    };
    // Tylko to, co widać: pola, części, taca, rzeczy na rysunku i znak „Działa”.
    async function look() {
      for (let n=0; n<200 && !await page.evaluate(() => !level.place || !!stage); n++) await page.waitForTimeout(25);
      return page.evaluate(async () => {
        // Pasek innej wysokości zmienia rozmiar planszy dopiero w następnej klatce.
        if (canvas.clientWidth!==cw || canvas.clientHeight!==ch) await new Promise(done => new ResizeObserver(done).observe(canvas));
        const box = canvas.getBoundingClientRect(), chip = document.querySelector("#statusChip").classList;
        const middle = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; };
        return {
          nr:level.id, place:level.place, missing:level.missing, moves, mistakes, stock:{...stock}, won:missionDone,
          parts:board.map(p => p && {kind:p.kind,rot:p.rot,on:p.on,burnt:p.burnt,tripped:p.tripped}),
          open:board.map((p,i) => socket(i) && !p?.fixed),
          spots:board.map((_,i) => [box.x+offX+(i%level.cols+.5)*scale, box.y+offY+(Math.floor(i/level.cols)+.5)*scale]),
          tools:Object.fromEntries([...document.querySelectorAll("#palette button")].map(b => [b.id.slice(5),middle(b)])),
          things:level.place && things().map(i => [box.x+cellX(i),box.y+ground-150*zoom]),
          works:chip.contains("ok"), alarm:chip.contains("danger"),
        };
      });
    }
    // Wzór autora: część z tacy, jej dziura i tyle dotknięć, ile trzeba obrotów. `swap` podmienia część w dziurze.
    async function build(view,swap = {}) {
      const points = holes(view).flatMap((i,n) => {
        const sign = swap[i] || view.missing[n];
        if (sign===" ") return [];
        const {kind,rot} = piece(sign);
        return [view.tools[kind],...Array(rot+1).fill(view.spots[i])];
      });
      await Promise.all(points.map(point => press(point)));
    }
    // Rzecz na rysunku: jak jasno jest u jej stóp i ile zmieniło się przy lampie, dzwonku albo śmigle od poprzedniego spojrzenia.
    const watch = () => page.evaluate(() => {
      const k = canvas.width/cw, side = Math.round(80*zoom*k), old = window.seenBefore;
      const square = up => things().map(i => ctx.getImageData(Math.round(cellX(i)*k-side/2),Math.round((ground+up*zoom)*k-side/2),side,side).data);
      const mean = list => list.reduce((a,b) => a+b)/list.length, feet = square(-40);
      window.seenBefore = square(PLACES[level.place].lamp[1]);
      return seenBefore.map((now,n) => ({light:mean(feet[n]), moved:old?.[n]?.length===now.length ? mean(now.map((v,j) => Math.abs(v-old[n][j]))) : 0}));
    });
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      await ctx.close();
    }
    return {page,events,stateBox,press,button,look,build,watch,wait,run,close,
      volume:kind => page.evaluate(kind => volumes.get(hums[kind]?.gain) || 0,kind)};
  }

  const reader = await open({}), {boards,route} = await readBoards(reader.page), repairs = route.filter(id => boards[id-1].place);
  await reader.close();
  // Zapis, z którym na trasie brakuje tylko podanych plansz, więc gra otwiera pierwszą z nich.
  const only = (...list) => ({levelIdx:list[0]-1,done:route.filter(id => !list.includes(id))});

  // Wszystkie naprawy w kolejności trasy, w trzech kawałkach naraz. Plansze na stole przechodzi wiring_flow.mjs.
  async function walk(list) {
    const g = await open(only(...list));
    let view, games = 0;
    for (const nr of list) {
      view = await g.look();
      const name = "Naprawa "+nr+" ("+view.place+")";
      assert(view.nr===nr && view.place,"Zamiast naprawy "+nr+" otwiera się plansza "+view.nr);
      const {level,step,scored,practice} = JSON.parse(g.events.actions.findLast(a => a.action==="level_start").detail), enough = view.missing.length>2;
      assert(level===nr && step===route.indexOf(nr)+1 && scored===enough && practice===!enough,name+": zły wpis w dzienniku: "+[level,step,scored,practice]);
      const night = ["lantern","tree","fridge"].includes(view.place);
      await g.run(250); // części dorastają do pełnego rozmiaru
      const [dark] = await g.watch();
      await g.run(48);
      assert(!view.works && (await g.watch()).every(now => now.moved<.5),name+" działa przed naprawą");
      await g.build(view);
      // Dzwonek milczy bez guzika, a w zamkniętej lodówce jest ciemno. Guzik i klamka są na rysunku.
      const closed = (await g.look()).parts.filter(p => p?.kind==="switch" && !p.on).length;
      for (let k=0; k<closed; k++) {
        assert(!(await g.look()).works,name+" działa bez włącznika");
        await g.press(view.things[closed===1 ? 0 : k]);
      }
      assert((await g.look()).works,name+": wzór autora nie działa");
      await g.run(320);
      await g.watch();
      if (!night) assert(await g.volume(view.place)>0,name+": rzecz działa bez dźwięku");
      await g.run(48);
      const now = await g.watch();
      if (night) assert(now.every(({light}) => light>dark.light+15),name+": światło nie rozjaśnia obrazka: "+dark.light+" → "+now.map(n => n.light));
      else assert(now.every(({moved}) => moved>2),name+": rzecz stoi w miejscu: "+now.map(n => n.moved));
      await g.wait(600);
      const last = g.events.levels.at(-1);
      assert(last?.level===view.nr && last.success && ++games===g.events.levels.length,name+": poprawny obwód nie daje wygranej");
      await goNext(g.page,"#btnNext");
    }
    const {nr} = await g.look(), after = route[route.indexOf(list.at(-1))+1];
    assert(nr===after,"Po naprawie "+list.at(-1)+" zamiast "+after+" otwiera się "+nr);
    // Lektor: zdanie o rzeczy najwyżej na dwóch planszach, pochwała pierwsza i potem co trzecia.
    const said = g.events.speaks.map(s => s.text), goals = said.filter(text => text.includes("Napraw"));
    assert(goals.length && goals.every(text => goals.filter(t => t===text).length<=2),"Lektor powtarza cel naprawy: "+goals.join(" | "));
    const praised = said.filter(text => text.startsWith("Działa!")).length;
    assert(praised===Math.ceil(games/3),"Na "+games+" wygranych "+praised+" pochwał");
    await g.close();
  }

  // Cały zestaw: ile czego brakuje, podpisy bez powtórek, samo stukanie wystarcza, a strategie bez myślenia nie.
  async function thinking() {
    const g = await open({});
    const list = await g.page.evaluate(SIGNS => {
      KB.save = KB.logAction = KB.speak = playSfx = chime = syncUi = buildPalette = buildStage = () => {};
      const random = seed => n => { // mulberry32
        let t = seed += 0x6d2b79f5;
        t = Math.imul(t^t>>>15,t|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)%n;
      };
      return LEVELS.flatMap((lv,at) => {
        if (!lv.place) return [];
        loadLevel(at);
        const cells = board.flatMap((_,i) => socket(i) ? [i] : []), gaps = cells.filter(i => !board[i]), tray = Object.keys(stock);
        const levers = cells.filter(i => board[i] && isLever(board[i])), size = Object.values(stock).reduce((a,b) => a+b,0);
        const near = gaps.filter(i => [[-1,0],[1,0],[0,-1],[0,1]].some(([x,y]) => (i%lv.cols+x+lv.cols)%lv.cols===i%lv.cols+x && gaps.includes(i+x+y*lv.cols)));
        const sign = [cells.length,gaps.length,near.length,...tray.map(k => k+stock[k]).sort()].join(), scored = !practice;
        // Pasuje, gdy każdy koniec trafia w koniec sąsiada albo w pustą dziurę.
        const fits = i => board[i]?.ports.every(d => { const j = i+directions[d][0]+directions[d][1]*lv.cols; return !loose(i,d) || gaps.includes(j) && !board[j]; });
        const turnOn = () => { for (const i of levers) if (!valid && !board[i].on) edit(i,null,"tap"); };
        const result = play => { loadLevel(at); play(); return !!valid; };
        const tapping = result(() => {
          for (let round=0; round<4 && !valid; round++) gaps.forEach((i,n) => {
            const [kind,signs] = Object.entries(SIGNS).find(([,s]) => s.includes(lv.missing[n])) || [];
            if (!kind) return;
            const good = part(kind,[...signs].indexOf(lv.missing[n])).ports, ends = p => kind==="battery" ? p.join() : [...p].sort().join();
            for (let t=0; t<24 && !valid && !(board[i]?.kind===kind && ends(board[i].ports)===ends(good)); t++) edit(i,selectedTool,"tap");
          });
          turnOn();
        });
        // Klocek po klocku z tacy, byle kształt pasował.
        const fill = kinds => {
          for (const i of gaps) if (!board[i]) for (const kind of kinds) {
            if (valid || fits(i) || !stock[kind]) continue;
            edit(i,kind,"drop");
            for (let r=0; r<3 && !valid && !fits(i); r++) edit(i,null,"tap");
            if (!valid && !fits(i)) edit(i,null,"remove");
          }
        };
        const shape = result(() => { fill(tray); turnOn(); });
        const most = result(() => { fill(["battery"]); fill(tray); turnOn(); });
        const inTurn = result(() => { const all = [...levers,...gaps]; for (let n=0; n<40 && !valid; n++) edit(all[n%all.length],selectedTool,"tap"); });
        const dice = random(lv.id), pick = list => list[dice(list.length)];
        let wins = 0, games = 0;
        // Pięćdziesiąt prób, a gdy wygrywa więcej niż co dwudziesta, do czterystu.
        if (lv.missing.length>2) for (; games<50 || games<400 && wins>games*.05; games++) wins += result(() => {
          for (let n=0; n<40 && !valid; n++) {
            const i = pick([...gaps,...levers]), left = tray.filter(k => stock[k]);
            if (left.length && gaps.includes(i) && dice(10)<3) edit(i,pick(left),"drop");
            else edit(i,selectedTool,"tap");
          }
        });
        return [{nr:lv.id,scored,sign,gaps:gaps.length,spare:size-lv.missing.replace(" ","").length,tapping,shape,most,inTurn,lucky:100*wins/games}];
      });
    },SIGNS);
    assert(list.length===repairs.length && new Set(list.map(r => r.sign)).size===list.length,"Brakuje napraw albo dwie mają ten sam podpis");
    for (const {nr,scored,gaps,spare,tapping,shape,most,inTurn,lucky} of list) {
      assert(scored ? gaps>2 && gaps<6 && spare===1 : gaps && gaps<3 && spare<2,"Naprawa "+nr+": dziur "+gaps+", zbędnych części "+spare);
      assert(tapping,"Naprawy "+nr+" nie da się skończyć samym stukaniem");
      if (!scored) continue;
      assert(!shape && !most && !inTurn,"Naprawę "+nr+" wygrywa "+(shape ? "pierwsza pasująca część" : most ? "wszystkie baterie naraz" : "stukanie po kolei"));
      assert(lucky<=10,"Naprawę "+nr+" losowe klikanie wygrywa w "+lucky.toFixed(0)+"% prób");
    }
    await g.close();
    return Math.max(...list.filter(r => r.scored).map(r => r.lucky));
  }

  // Druga bateria pali lampki, grafit dusi wiatraczek, a skrót wybija bezpiecznik. Każdą pułapkę da się naprawić.
  async function burning({nr,hole,part}) {
    const g = await open(only(nr)), start = await g.look(), bulb = start.parts.findIndex(p => p?.kind==="bulb");
    await g.build(start,{[hole]:part});
    await g.run(400);
    let view = await g.look();
    assert(view.parts[bulb].burnt && view.alarm && !view.works && view.mistakes===1,"Sześć woltów nie pali lampek na planszy "+nr);
    await g.run(1500);
    const [black] = await g.watch();
    await g.press(start.things[0]);
    assert(!(await g.look()).parts[bulb].burnt,"Dotknięcie rzeczy nie wymienia lampek na planszy "+nr);
    await g.run(400);
    view = await g.look();
    assert(view.parts[bulb].burnt && view.mistakes===2,"Nowe lampki przy dwóch bateriach powinny znów się spalić");
    await g.press(start.spots[hole],600);
    await g.press(start.tools.wire);
    await g.press(start.spots[hole]);
    assert(!(await g.look()).works,"Spalone lampki świecą");
    await g.press(start.things[0]);
    await g.run(300);
    assert((await g.look()).works && (await g.watch())[0].light>black.light+15,"Po wymianie baterii i lampek nie świeci plansza "+nr);
    await g.wait(600);
    assert(g.events.levels.at(-1)?.mistakes===2,"Wygrana nie pamięta dwóch spalonych kompletów lampek");
    await g.close();
  }
  async function weak() {
    const g = await open(only(WEAK.nr)), start = await g.look();
    await g.build(start,{[WEAK.hole]:WEAK.part});
    await g.run(900);
    await g.watch();
    await g.run(48);
    assert((await g.watch())[0].moved>1,"Grafit zatrzymuje wiatraczek, zamiast go zwolnić");
    assert(!(await g.look()).works && !g.events.levels.length,"Wiatraczek z grafitem w obwodzie zalicza naprawę");
    await g.close();
  }
  async function shorted() {
    const g = await open(only(SHORT.nr)), start = await g.look(), {hole} = SHORT, battery = start.parts.findIndex(p => p?.kind==="battery");
    await g.build(start,{[hole]:SHORT.part});
    await g.run(500);
    const view = await g.look();
    assert(view.parts[battery].tripped && view.alarm && view.mistakes===1,"Skrót omijający latarnię nie wybija bezpiecznika");
    await g.press(start.spots[hole],600);
    await g.press(start.spots[battery]);
    assert((await g.look()).works,"Po zdjęciu skrótu i włączeniu baterii latarnia nie świeci");
    await g.close();
  }

  // Po naprawie można dzwonić i zamykać lodówkę, ale obwodu nie da się już zepsuć.
  async function afterwards() {
    for (const nr of [19,30]) {
      const g = await open(only(nr)), start = await g.look(), at = lever(start), bell = start.place==="bell";
      await g.build(start);
      if (bell) await g.press(start.things[0]);
      await g.run(900);
      const won = await g.look();
      assert(won.won && won.parts[at].on===!bell && !(bell && await g.volume("bell")),"Po wygranej dzwonek dzwoni dalej albo lodówka się zamknęła");
      for (const i of holes(start)) await g.press(start.spots[i]);
      assert(JSON.stringify((await g.look()).parts)===JSON.stringify(won.parts),"Dotknięcie po wygranej psuje obwód");
      for (const on of [bell,!bell]) {
        await g.press(start.things[0]);
        const view = await g.look();
        assert(view.parts[at].on===on && view.works,"Po naprawie nie da się "+(bell ? "zadzwonić" : "zamknąć i otworzyć lodówki"));
        if (bell) assert((await g.volume("bell")>0)===on,"Guzik po naprawie nie steruje dźwiękiem");
      }
      assert(g.events.levels.length===1,"Zabawa po naprawie zapisuje drugą wygraną");
      await g.close();
    }
  }

  // Podpowiedź wskazuje jedną dziurę i nic nie układa. Limit dwóch przeżywa reset i ponowne uruchomienie.
  async function hints() {
    let g = await open(only(26));
    const start = await g.look(), first = holes(start)[0];
    const pictures = () => g.page.evaluate(list => list.map(i => {
      const k = canvas.width/cw, x = offX+(i%level.cols)*scale, y = offY+Math.floor(i/level.cols)*scale;
      return ctx.getImageData(x*k,y*k,scale*k,scale*k).data.reduce((sum,v,n) => (sum*31+v*(n%7+1))%1e9,0);
    }),holes(start));
    const changed = async old => { await g.run(48); const now = await pictures(); return holes(start).filter((_,n) => now[n]!==old[n]).join(); };
    await g.run(300);
    const plain = await pictures();
    assert(await changed(plain)==="","Puste dziury migają bez podpowiedzi");
    for (const left of [1,0]) {
      await g.button("#btnHint");
      assert(await changed(plain)===String(first) && await g.page.textContent("#btnHint")==="💡"+left,"Podpowiedź nie wskazuje pierwszej dziury");
      const view = await g.look();
      assert(!view.moves && holes(view).every(i => !view.parts[i]),"Podpowiedź sama układa części");
    }
    await g.press(start.tools.bend);
    await g.press(start.spots[first]);
    await g.press(start.spots[first]);
    await g.run(300);
    const placed = await pictures();
    assert(await changed(placed)==="","Podpowiedź świeci dalej, choć w dziurze leży dobra część");
    await g.button("#btnReset");
    const {stateBox} = g;
    await g.close();
    g = await open(JSON.parse(stateBox.raw));
    await g.button("#btnHint");
    // Dotknięcie dochodzi do dziennika osobno, na zajętym komputerze z opóźnieniem.
    for (const until = Date.now()+8000; g.events.actions.at(-1)?.action!=="hint_blocked" && Date.now()<until;) await g.look();
    assert(g.events.actions.at(-1).action==="hint_blocked" && await g.page.textContent("#btnHint")==="💡0","Reset i ponowne wejście odnawiają podpowiedzi");
    await g.build(await g.look());
    await g.run(900);
    assert(g.events.levels.at(-1)?.hints===2,"Wygrana nie zapisuje dwóch podpowiedzi");
    await g.close();

    // Bateria odwrotnie niż we wzorze też jest dobra, więc podpowiedź wskazuje źle obrócone kolanko. A po spaleniu
    // lampek wskazuje drugą baterię, nie choinkę.
    for (const [nr,swap,guilty] of [[26,{10:"↑",14:"└"},14],...BURNING.map(({nr,hole,part}) => [nr,{[hole]:part},hole])]) {
      g = await open(only(nr));
      await g.build(await g.look(),swap);
      await g.run(1500);
      assert(!(await g.look()).works,"Zły układ naprawy "+nr+" działa");
      await g.button("#btnHint");
      const at = await g.page.evaluate(() => hintAt);
      assert(at===guilty,"W naprawie "+nr+" podpowiedź wskazuje pole "+at+" zamiast "+guilty);
      await g.close();
    }

    // Wiatr ma zawiać w lewo, a potem w prawo. Bateria obrócona już na tacy od razu daje wiatr w prawo i leży jak we wzorze,
    // więc podpowiedź świeci na niej: trzeba ją jeszcze obrócić.
    g = await open(only(61));
    const sails = await g.look(), [battery] = holes(sails);
    // Niebieski kanał ramki pola: złota ma go mało, zwykła dużo.
    const frame = () => g.page.evaluate(i => {
      const k = canvas.width/cw, x = offX+(i%level.cols+.5)*scale, y = offY+(Math.floor(i/level.cols)+.03)*scale;
      return ctx.getImageData(Math.round(x*k),Math.round(y*k),1,1).data[2];
    },battery);
    for (const point of [sails.tools.battery,sails.tools.rotate,sails.tools.rotate,sails.spots[battery]]) await g.press(point);
    await g.run(700);
    const before = await frame();
    await g.button("#btnHint");
    await g.run(48);
    assert(before>120 && await frame()<80 && !(await g.look()).works,"Na planszy z wiatrem podpowiedź niczego nie wskazuje: ramka "+before+" → "+await frame());
    for (let n=0; n<4; n++) await g.press(sails.spots[battery]);
    await g.run(900);
    assert(g.events.levels.at(-1)?.success && g.events.levels.at(-1).hints===1,"Obrócona bateria nie kończy planszy z wiatrem");
    await g.close();
  }

  // Zapis sprzed napraw: zaliczenia i podpowiedzi zostają, a gra otwiera pierwszą planszę trasy, bo jej brakuje.
  async function saved() {
    const done = [1,2,3,4,5,6,7,8,9,10,12], first = route[0];
    const old = {hints:{1:1,4:2,6:1},hintsAtWin:{1:1,6:1},lang:"pl",courseSig:"16:lq4y9c",levelIdx:10,done};
    const g = await open(old), view = await g.look();
    assert(view.nr===first,"Stary zapis zamiast planszy "+first+" otwiera "+view.nr);
    await g.build(view);
    await g.run(900);
    const now = JSON.parse(g.stateBox.raw);
    assert(now.done.join()===[...done,first].join() && JSON.stringify(now.hints)===JSON.stringify(old.hints),"Zapis zgubił zaliczenia albo podpowiedzi: "+g.stateBox.raw);
    await g.button("#btnLevels");
    const stars = await g.page.$$eval("#pickerGrid button",list => list.flatMap((b,i) => b.matches(".done") ? [i] : []));
    assert(stars.join()===route.flatMap((id,i) => now.done.includes(id) ? [i] : []).join(),"Gwiazdki stoją przy złych planszach: "+stars);
    await g.page.locator("#pickerGrid button").nth(route.indexOf(6)).tap();
    assert((await g.look()).nr===6 && await g.page.textContent("#btnHint")==="💡1","Na liście nie ma dawnej planszy 6 z jej podpowiedzią");
    await g.close();
  }

  // Każda naprawa mieści się na ekranie razem z rzeczą, pola są duże, a napisy na tacy nieucięte.
  async function fitting(size,lang) {
    const g = await open({lang},size);
    await g.look();
    const wrong = await g.page.evaluate(async () => {
      const list = [];
      for (const [at,lv] of LEVELS.entries()) if (lv.place) {
        loadLevel(at);
        if (canvas.clientWidth!==cw || canvas.clientHeight!==ch) await new Promise(done => new ResizeObserver(done).observe(canvas));
        const say = (bad,what) => { if (bad) list.push(lv.id+": "+what); };
        say(scale<52,"pole ma "+scale.toFixed(0)+" px");
        say(offX<0 || offX+lv.cols*scale>cw || offY+lv.rows*scale>ch,"obwód wystaje");
        say(ground-332*zoom<0 || things().some(i => cellX(i)<60*zoom || cellX(i)>cw-60*zoom),"rzecz wystaje");
        say(document.documentElement.scrollWidth>innerWidth || document.documentElement.scrollHeight>innerHeight,"strona się przewija");
        for (const el of document.querySelectorAll(".t-lbl, #statusChip")) say(el.scrollWidth>el.clientWidth,"ucięty napis „"+el.textContent+"”");
        for (const el of document.querySelectorAll("#palette button")) { const r = el.getBoundingClientRect(); say(r.width<44 || r.height<44 || r.right>innerWidth || r.bottom>innerHeight,"mały albo ucięty przycisk "+el.id); }
      }
      return list;
    });
    assert(!wrong.length,wrong.slice(0,4).join(", ")+(wrong.length>4 ? " i "+(wrong.length-4)+" dalszych" : ""));
    await g.close();
  }

  const third = Math.ceil(repairs.length/3);
  const parts = {"pierwsze naprawy":() => walk(repairs.slice(0,third)),"dalsze naprawy":() => walk(repairs.slice(third,2*third)),"ostatnie naprawy":() => walk(repairs.slice(2*third)),
    "bez myślenia":thinking,"spalone lampki":() => Promise.all(BURNING.map(burning)),"za słaby prąd":weak,skrót:shorted,"po naprawie":afterwards,podpowiedzi:hints,"stary zapis":saved,
    "411×840":() => fitting({width:411,height:840},"pl"),"360×740":() => fitting({width:360,height:740},"pl"),
    "360×740 EN":() => fitting({width:360,height:740},"en"),"840×385":() => fitting({width:840,height:385},"pl")};
  const results = await Promise.allSettled(Object.values(parts).map(part => part()));
  const wrong = results.flatMap((r,i) => r.status==="rejected" ? [Object.keys(parts)[i]+": "+String(r.reason?.message || r.reason).split("\n")[0]] : []);
  assert(!wrong.length,wrong.join("\n  "));
  return repairs.length+" napraw prawdziwym dotykiem, 3 pułapki, podpowiedzi, stary zapis, 4 układy ekranu; losowe klikanie wygrywa najwyżej "+results[3].value.toFixed(0)+"%";
}
