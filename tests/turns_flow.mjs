// Każde dotknięcie ma odpowiedź: „Cztery w rzędzie” po błędzie, „Znajdź pary” przy różnych kartach
// i instrumenty „Zmień Regułę” przed pierwszą melodią. Zegar gry stoi, a palec i rysowanie są prawdziwe.
import fs from "node:fs";
import vm from "node:vm";

const KEYS = ["tryWin","tryBlock","counterWin","counterBlock","counterFork","danger"];

// Niezależny model zagadki: linię liczy od położonego żetonu, a dobry ruch sprawdza na wszystkich odpowiedziach Misia.
function puzzle({seed,small,goal}) {
  const [rows,cols,size] = small ? [3,3,3] : [6,7,4];
  const free = b => Array.from({length:small ? 9 : cols},(_,n) => small ? n : [35,28,21,14,7,0].map(row => row+n).find(i => !b[i]))
    .filter(i => i!==undefined && !b[i]);
  const wins = (b,i,side) => [[0,1],[1,0],[1,1],[1,-1]].some(([dr,dc]) => {
    let run = 1;
    for (const way of [1,-1]) {
      let r = Math.floor(i/cols)+dr*way, c = i%cols+dc*way;
      for (;r>=0 && r<rows && c>=0 && c<cols && b[r*cols+c]===side;r+=dr*way,c+=dc*way) run++;
    }
    return run>=size;
  });
  const chances = (b,side) => free(b).filter(i => wins(b,i,side));
  const good = b => free(b).filter(i => {
    if (wins(b,i,1)) return true;
    const next = b.with(i,1);
    if (goal==="win" || chances(next,-1).length) return false;
    return goal==="block" || free(next).every(reply => chances(next.with(reply,-1),1).length);
  });
  let start = Array(rows*cols).fill(0);
  [...seed].forEach((digit,n) => { start = start.with(small ? +digit : free(start).find(i => i%cols===+digit),n%2 ? -1 : 1); });
  // Co powinien powiedzieć lektor, gdy po ruchu `move` Miś odpowiedział na `reply`.
  const verdict = (b,move,reply) => wins(b,reply,-1) ? (!small && reply===move-cols ? "danger" : "counterWin")
    : chances(b,-1).length>1 ? "counterFork" : "counterBlock";
  return {cols,start,free,chances,good,verdict};
}

export async function turnsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const contexts = [];
  async function open(id,save,[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true});
    contexts.push(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const stateBox = {raw:JSON.stringify(save)};
    const {events} = await attachKidsEnv(page,{stateBox});
    // Stały los: bez przypadkowych powtórek, więc kolejność plansz jest znana. Telefon nie ma myszy,
    // a Chromium na komputerze dokłada jej ruch po stuknięciu i gra pokazałaby podgląd żetonu.
    await page.addInitScript(() => {
      Math.random = () => .5;
      addEventListener("pointermove",event => event.pointerType==="mouse" && event.stopImmediatePropagation(),true);
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const tap = async point => { await finger("touchStart",point); await finger("touchEnd"); };
    // Dotknięcie przycisku razem z kliknięciem, które przeglądarka wysyła chwilę po podniesieniu palca.
    async function press(selector,holdMs = 0) {
      const point = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
        window.clicked = new Promise(done => addEventListener("click",done,{once:true,capture:true}));
        return !el.disabled && el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },selector);
      assert(point,id+": nie da się dotknąć "+selector);
      await finger("touchStart",point);
      if (holdMs) await page.clock.runFor(holdMs);
      await finger("touchEnd");
      const clicked = page.evaluate(() => window.clicked.then(() => true)).catch(() => false);
      assert(await Promise.race([clicked,new Promise(done => setTimeout(done,2500))]),id+": połknięte dotknięcie "+selector);
    }
    let heard = 0;
    const said = () => {
      const fresh = events.speaks.slice(heard);
      heard = events.speaks.length;
      return fresh.map(line => line.lang.slice(0,2)+": "+line.text).join(" | ");
    };
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const saved = () => JSON.parse(stateBox.raw);
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,id+": "+errors.join(", "));
    };
    return {page,events,tap,press,said,actions,saved,clean};
  }

  // Zagadki od `from` do `to`: złe ruchy, cofnięcie dotknięciem planszy, potem rozwiązanie.
  const spoken = new Set();
  async function fours(from,to,size,lang) {
    // Zapis zalicza z zapasem wszystkie inne zagadki, także te, które na trasie stoją między starymi.
    const mine = nr => nr>=from && nr<=to, all = Array.from({length:96},(_,i) => i);
    const matches = {small:{strength:3,streak:1,wins:4,losses:2,draws:1}};
    const save = {lang,mode:"large",index:15,solved:all.filter(i => !mine(i+1)),hints:{[from-1]:2,[to-1]:1},matches};
    const g = await open("cztery-w-rzedzie",save,size), {page,events} = g;
    await startGame(page);
    const [levels,words,path] = await page.evaluate(() => [LEVELS,LINES[state.lang],PATH]);
    const board = () => page.evaluate(() => b.join());
    const picture = () => page.evaluate(() => canvas.toDataURL());
    // Wygląd każdego pola małej planszy z osobna.
    const fields = () => page.evaluate(() => b.map((_,i) => {
      const s = unit*pixel;
      return ctx.getImageData(Math.round(ox*pixel+i%3*s),Math.round(oy*pixel+Math.floor(i/3)*s),Math.round(s),Math.round(s)).data.join();
    }));
    const pair = (start,third,goal) => [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
      .find(line => line.includes(third) && line.every(i => i===third || start[i]===(goal==="block" ? -1 : 1))).filter(i => i!==third);
    const spot = (i,cols) => page.evaluate(([col,row]) => {
      const r = canvas.getBoundingClientRect();
      return [r.x+ox+(col+.5)*unit,r.y+oy+(row+.5)*unit];
    },[i%cols,Math.floor(i/cols)]);
    // Średnia czerwień i krycie wokół środka pola. Wiersz −1,28 to miejsce nad kolumną.
    const colour = (i,cols,above) => page.evaluate(([col,row]) => {
      const s = unit*pixel, side = Math.round(s*.4);
      const {data} = ctx.getImageData(Math.round(ox*pixel+(col+.5)*s-side/2),Math.round(oy*pixel+(row+.5)*s-side/2),side,side);
      const mean = k => data.reduce((sum,v,n) => n%4===k ? sum+v : sum,0)/side/side;
      return {red:mean(0),alpha:mean(3)};
    },[i%cols,above ? -1.28 : Math.floor(i/cols)]);
    const pulsing = () => page.evaluate(() => getComputedStyle($("undo")).animationName!=="none");
    // Od piątej złej próby lektor raz dopowiada, że plansza może poczekać. Pilnuje tego exit_flow.mjs.
    const exit = await page.evaluate(pool => KidsStudioPools[pool].at(-1),"FIXED_"+lang.toUpperCase());
    const expect = (key,why) => {
      const text = g.said().split(" | ").filter(line => line!==lang+": "+exit).join(" | ");
      assert(text===(key ? lang+": "+words[key] : ""),why+": „"+text+"” zamiast „"+(key ? words[key] : "")+"”");
      if (key) spoken.add(key);
    };

    let turn = 0;
    const numbers = path.map(id => id+1).filter(mine);
    for (const [n,nr] of numbers.entries()) {
      const level = levels[nr-1], {cols,start,free,chances,good,verdict} = puzzle(level), name = "Cztery, plansza "+nr;
      const opened = g.actions("level_start").at(-1).level;
      assert(opened===nr,"Zamiast planszy "+nr+" otwarta jest "+opened);
      assert(await board()===start.join(),name+": inny układ niż w modelu");
      assert((await page.textContent("#hint")).endsWith(String(2-(save.hints[nr-1] || 0))),name+": zapis zgubił zużyte podpowiedzi");
      const right = good(start), wrong = free(start).filter(i => !right.includes(i));
      assert(right.length && wrong.length,name+": brak dobrego albo złego ruchu");
      let mistakes = 0;
      // Na planszach 1–3 wszystkie złe pola, dalej co trzecia zła kolumna, na każdej planszy od innej.
      for (const i of wrong.filter((_,k) => nr<=3 || k%3===nr%3)) {
        await page.clock.fastForward(5000);
        const still = await picture(), before = nr<=3 && await fields();
        g.said();
        await g.tap(await spot(i,cols));
        mistakes++;
        if (nr<=3) {
          const key = level.goal==="block" ? "tryBlock" : "tryWin";
          await page.clock.runFor(150);
          expect(key,name+", po złym polu");
          assert((await colour(i,cols)).red>150,name+": krzyżyk nie wpadł w dotknięte pole");
          // Ten sam błąd zaraz po pierwszym, w trakcie chwiania: krzyżyk wpada znowu, lektor się nie powtarza.
          await g.tap(await spot(i,cols));
          mistakes++;
          await page.clock.runFor(900);
          expect("",name+", ten sam błąd po chwili");
          // Świecą tylko dwa pionki, którym brakuje trzeciego. Odrzucony krzyżyk znika.
          const lit = (await fields()).flatMap((look,k) => look===before[k] ? [] : [k]);
          assert(await board()===start.join() && lit.join()===pair(start,right[0],level.goal).join(),name+": po złym polu zmieniły się pola "+lit);
          // Zajęte pole też odpowiada: „Spójrz na żółte pola” zaprasza, żeby ich dotknąć.
          await g.tap(await spot(start.indexOf(-1),cols));
          await page.clock.runFor(100);
          expect("occupied",name+", po żetonie Misia");
          continue;
        }
        await page.clock.runFor(2300);
        const reply = g.actions("computer_move").at(-1).i, after = start.with(i,1).with(reply,-1);
        expect(verdict(after,i,reply),name+", po odpowiedzi Misia na "+i);
        assert(await board()===after.join() && await pulsing(),name+": ↩ nie pulsuje po złym ruchu");
        const frame = await page.locator("#board").boundingBox();
        const anywhere = [[frame.x+3,frame.y+3],await spot(reply,cols),[frame.x+frame.width/2,frame.y+frame.height/2],[frame.x+frame.width-3,frame.y+frame.height-3]];
        await g.tap(anywhere[turn%4]);
        assert(await page.evaluate(() => !retry && !historyStack.length) && await board()===start.join(),name+": dotknięcie planszy nie cofa ruchu");
        // Następne dotknięcie gra od razu, także gdy żetony jeszcze jadą w górę.
        if (turn++%2) continue;
        await page.clock.runFor(100);
        assert(await picture()!==still,name+": żetony zniknęły bez ruchu");
        await page.clock.runFor(600);
        const {red,alpha} = await colour(i,cols,!level.small), mark = level.small ? red : alpha;
        assert(mark>40 && mark<130,name+": brak bladego śladu próby albo nie jest blady: "+mark);
        if (!level.small) assert(!(await colour((i+3)%cols,cols,true)).alpha,name+": ślad jest nad złą kolumną");
        assert(!await pulsing(),name+": ↩ pulsuje dalej po cofnięciu");
        expect("",name+", po cofnięciu");
      }

      // Rozwiązanie. Od czwartej planszy najpierw zmarnowany drugi ruch, który też da się cofnąć.
      let now = start;
      await g.tap(await spot(right[0],cols));
      if (nr>3) {
        await page.clock.runFor(2300);
        now = start.with(right[0],1).with(g.actions("computer_move").at(-1).i,-1);
        assert(await board()===now.join() && chances(now,1).length,name+": dobry ruch nie prowadzi do wygranej");
        const slip = free(now).find(i => !chances(now,1).includes(i));
        await page.clock.fastForward(5000);
        g.said();
        await g.tap(await spot(slip,cols));
        mistakes++;
        await page.clock.runFor(2300);
        const reply = g.actions("computer_move").at(-1).i;
        expect(verdict(now.with(slip,1).with(reply,-1),slip,reply),name+", po zmarnowanym drugim ruchu");
        await g.tap(await spot(slip,cols));
        assert(await board()===now.join(),name+": cofnął się nie ten ruch");
        await g.tap(await spot(chances(now,1)[0],cols));
      }
      await page.clock.runFor(900);
      const result = events.levels.at(-1);
      assert(events.levels.length===n+1 && result.success && result.level===nr && result.mistakes===mistakes,
        name+": zły wynik "+JSON.stringify(result)+", pomyłek "+mistakes);
      if (numbers[n+1]) await goNext(page,"#next");
    }
    const {solved,hints,matches:kept} = g.saved();
    assert(all.every(i => solved.includes(i)) && JSON.stringify(hints)===JSON.stringify(save.hints) && JSON.stringify(kept.small)===JSON.stringify(matches.small),
      "Cztery: zapis zgubił zaliczenia, podpowiedzi albo mecze: "+JSON.stringify(g.saved()));

    // W meczu dotknięcie planszy gra dalej, a cofa tylko ↩.
    if (to===16) {
      await goNext(page,"#next");
      for (const col of [3,2]) {
        await g.tap(await spot(35+col,7));
        await page.clock.runFor(2300);
      }
      assert((await board()).match(/1/g).length===4,"Cztery, mecz: dotknięcie planszy cofnęło ruch");
      await g.press("#undo");
      await page.clock.runFor(700);
      assert((await board()).match(/1/g).length===2,"Cztery, mecz: ↩ nie cofa ruchu z odpowiedzią Misia");
    }
    g.clean();
  }

  async function pairs() {
    // Dziecko zna już rymy i samo wróciło do kart, więc po wygranej są następne karty.
    const old = {skill:5,curLevel:5,maxUnlocked:4,seenIntro:true,rhymes:{}};
    const g = await open("znajdz-pary",old), {page,events} = g;
    await startGame(page);
    await g.press("#memoryBtn");
    const touch = (i,holdMs) => g.press('.card[data-idx="'+i+'"]',holdMs);
    const shown = () => page.evaluate(() => [...document.querySelectorAll(".card.open")].map(c => +c.dataset.idx).join());
    const deck = () => page.evaluate(() => cards.map(c => c.id));
    const luck = value => page.evaluate(v => { Math.random = () => v; },value);

    // Z ośmiu kart na dwanaście prowadzi runda z dziesięcioma: pierwsza na piątym stopniu.
    const ids = await deck(), [a,b,c] = [...new Set(ids)].map(id => ids.indexOf(id)).slice(0,3);
    assert(ids.length===10,"Pary: na piątym stopniu pierwsza runda ma mieć 10 kart, ma "+ids.length);
    await touch(a);
    await touch(b);
    await page.clock.runFor(1200);
    assert(await shown()===[a,b].sort((x,y) => x-y).join(),"Pary: różne karty zniknęły przed upływem 1,2 s");
    await page.clock.runFor(200);
    assert(await shown()==="","Pary: różne karty zostały odkryte");
    await touch(a);
    await touch(b);
    await page.clock.runFor(300);
    await touch(c);
    assert(await shown()===String(c),"Pary: trzecie dotknięcie po 0,3 s nie odkryło trzeciej karty, widać: "+await shown());
    // Para zakrywa się, gdy palec leży już na następnej karcie. Ponowne dotknięcie odkrytej karty niczego nie skraca.
    await touch(a);
    await page.clock.runFor(1250);
    await touch(b,100);
    assert(await shown()===String(b),"Pary: dotknięcie w chwili zakrywania zginęło, widać: "+await shown());
    await touch(a);
    await page.clock.runFor(500);
    await touch(a);
    await page.clock.runFor(600);
    assert(await shown()===[a,b].sort((x,y) => x-y).join(),"Pary: drugie dotknięcie karty zakryło parę");
    await page.clock.runFor(300);

    // Runda z podaną liczbą pomyłek: ta sama zła para odkrywana kilka razy, potem wszystkie dobre.
    async function round(slips) {
      const ids = await deck(), other = ids.findIndex(id => id!==ids[0]);
      for (let n=0;n<=slips && slips;n++) {
        await touch(0);
        await touch(other);
        await page.clock.runFor(1400);
      }
      for (const id of new Set(ids)) for (const [i] of [...ids.entries()].filter(([,v]) => v===id)) await touch(i);
      await page.clock.runFor(300);
      return events.levels.at(-1).mistakes;
    }
    const again = async review => {
      await luck(review ? .1 : .5);
      await goNext(page,"#againBtn");
      await luck(.5);
      assert(await page.evaluate(() => isReviewRound)===review,"Pary: "+(review ? "brak powtórki" : "niespodziewana powtórka"));
    };
    assert(await round(0)===3 && g.saved().skill===5,"Pary: trzy pomyłki w pierwszej rundzie nie zostawiły stopnia 5");
    await again(true);
    assert(await round(2)===2 && g.saved().skill===5,"Pary: powtórka zmieniła stopień");
    await again(false);
    assert((await deck()).length===12,"Pary: druga runda na piątym stopniu nie ma 12 kart");
    assert(await round(3)===3 && g.saved().skill===5,"Pary: awans już po dwóch rundach i powtórce");
    await again(false);
    assert(await round(6)===6 && g.saved().skill===6,"Pary: po trzeciej rundzie z 12 kartami nie ma awansu");
    assert(Object.keys(old).every(key => key in g.saved()) && g.saved().maxUnlocked===5,"Pary: zapis zmienił kształt: "+JSON.stringify(g.saved()));
    // Runda zakończona cofnięciem nie liczy się do trzech.
    for (const slips of [2,8]) {
      await again(false);
      await round(slips);
    }
    assert(g.saved().skill===5,"Pary: ośmiu pomyłek nie cofnęło na łatwiejszy stopień");

    // Dwóch graczy na regułach gry: pamięć dwóch ostatnich kart albo same przypadkowe dotknięcia, 2 s na kartę.
    const passed = keep => page.evaluate(({keep,runs}) => {
      let seed = 7, cover;
      Math.random = () => { seed = seed+0x6D2B79F5|0; let t = Math.imul(seed^seed>>>15,1|seed); t = t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
      const any = list => list[Math.floor(Math.random()*list.length)];
      window.setTimeout = done => { cover = done; return 1; };
      render = beep = () => {};
      KB.logAction = KB.logLevel = KB.report = KB.save = () => {};
      function play(keep) {
        start();
        let memory = [];
        const flip = i => { startedAt -= 2000; tap(i); };
        while (matchedPairs<size/2) {
          const left = cards.flatMap((c,i) => c.matched ? [] : [i]);
          const known = memory.filter(i => left.includes(i)), fresh = left.filter(i => !known.includes(i));
          const pair = known.find(i => known.some(j => j!==i && cards[j].id===cards[i].id));
          const first = pair ?? any(fresh.length ? fresh : left), rest = fresh.filter(i => i!==first);
          const second = known.find(i => i!==first && cards[i].id===cards[first].id) ?? any(rest.length ? rest : left.filter(i => i!==first));
          flip(first);
          flip(second);
          if (cards[first].matched) continue;
          cover();
          memory = keep ? [...memory.filter(i => i!==first && i!==second),first,second].slice(-keep) : [];
        }
      }
      let wins = 0;
      for (let run=0;run<runs;run++) {
        // Bezbłędna runda z 8 kartami wprowadza na 12 kart.
        for (skill=4;skill===4;) play(99);
        for (let tries=0,total=0;tries<3 && skill<6 && total<60;total++) {
          play(keep);
          if (effSkill===5 && !isReviewRound) tries++;
        }
        wins += skill>=6;
      }
      return Math.round(100*wins/runs);
    },{keep,runs:800});
    const [recalls,guesses] = [await passed(2),await passed(0)];
    assert(recalls>=70,"Pary: gracz pamiętający dwie karty przechodzi 12 kart w trzech rundach tylko w "+recalls+"%");
    assert(guesses<=5,"Pary: przypadkowe dotknięcia przechodzą 12 kart w "+guesses+"%");
    g.clean();
    return [recalls,guesses];
  }

  async function band() {
    const {PATH,CHAPTERS} = vm.runInNewContext(fs.readFileSync(new URL("../kids-library/games/zmien-regule/boards.js",import.meta.url),"utf8")+";({PATH,CHAPTERS})");
    const done = [...PATH.slice(0,PATH.indexOf(9))], old = {level:9,lang:"pl",done,hints:{3:1,9:2},hintsAtWin:{3:1}};
    // Co słychać i które rysunki instrumentów właśnie się ruszają.
    async function listen(save) {
      const g = await open("zmien-regule",save,save.lang==="en" ? [840,385] : undefined), {page} = g;
      await page.evaluate(() => {
        window.notesHeard = [];
        const play = sound;
        sound = (id,...rest) => { notesHeard.push(id); return play(id,...rest); };
      });
      const heard = () => page.evaluate(() => notesHeard.splice(0).join(""));
      // Tylko środek rysunku, bo poświata sąsiada zachodzi na brzeg.
      const pictures = () => page.evaluate(() => rects.map(({x,y,w,h}) => {
        const s = canvas.width/W;
        return ctx.getImageData((x+w*.3)*s,(y+h*.2)*s,w*.4*s,h*.6*s).data.reduce((sum,v,k) => (sum*31+v*(k%7+1))%1000000007,7);
      }));
      let calm;
      const rest = async () => { await page.clock.runFor(100); calm = await pictures(); };
      const moving = async () => (await pictures()).flatMap((v,i) => v===calm[i] ? [] : [i]).join("");
      // Kolejne ruszające się rysunki. Podskok trwa pół sekundy, więc wystarczy patrzeć co 200 ms.
      const watch = async ms => {
        const seen = [];
        for (let t=0;t<ms;t+=200) {
          await page.clock.runFor(200);
          const now = await moving();
          if (now && now!==seen.at(-1)) seen.push(now);
        }
        return seen.join(" ");
      };
      const touch = i => g.press('[data-choice="'+i+'"]');
      return {...g,heard,rest,moving,watch,touch};
    }

    const g = await listen(old), {page,events} = g;
    const [goal,echo] = await page.evaluate(() => [LINES.pl.introEcho,LINES.pl.forward]);
    await startGame(page);
    assert(await page.evaluate(() => state.level)===9 && g.said()==="pl: "+goal,"Reguła: stary zapis nie otworzył planszy 9");
    await g.rest();
    const seen = await g.watch(2000);
    assert(seen==="0 1 2","Reguła: po „Graj” instrumenty nie podskakują po kolei, ruszają się: „"+seen+"”");
    // Pomoc w środku pokazu i jeszcze raz przy ostatnim instrumencie: przerwany gra od nowa, a melodia czeka na dziecko.
    for (const [ms,rest] of [[1800,"2 3 4"],[5000,"4"]]) {
      await g.press("#helpBtn");
      await page.clock.runFor(1500);
      await g.press("#play");
      g.said();
      assert(await page.isDisabled("#action"),"Reguła: melodia może zagłuszyć pokaz instrumentów");
      const seen = await g.watch(ms);
      assert(seen===rest,"Reguła: po pomocy pokaz nie idzie dalej, ruszają się: „"+seen+"” zamiast „"+rest+"”");
    }
    const all = await g.heard();
    assert(all==="0122344" && g.said()==="" && !g.actions("listen").length,"Reguła: po pokazie melodia zagrała sama albo lektor powtórzył cel, słychać: "+all);

    // Do pierwszej melodii instrumentów można słuchać bez oceny, także po ↺.
    await g.press("#resetBtn");
    await page.clock.runFor(1500);
    assert(await g.heard()==="" && g.said()==="","Reguła: ↺ powtarza pokaz albo cel");
    for (const i of [4,0,2,2]) {
      await g.touch(i);
      await page.clock.runFor(100);
      assert(await g.moving()===String(i) && await g.heard()===String(i),"Reguła: dotknięty instrument "+i+" nie gra albo nie podskakuje");
      await page.clock.runFor(700);
    }
    assert(!g.actions("mistake").length && await page.evaluate(() => !moves && !mistakes),"Reguła: poznawanie instrumentów zostało ocenione");

    // Melodia: słychać ją, ale nic nie podskakuje, a dotknięcie w trakcie niczego nie zmienia.
    let played = 0;
    await g.press("#action");
    for (const length of [2,3]) {
      const point = await page.locator('[data-choice="1"]').boundingBox();
      await page.clock.runFor(900);
      await g.tap([point.x+point.width/2,point.y+point.height/2]);
      assert(await g.watch(4400)==="","Reguła: melodia zdradza, który instrument gra");
      const melody = [...await g.heard()];
      assert(melody.length===length && g.said()==="pl: "+echo,"Reguła: zła melodia "+melody+" albo brak polecenia");
      for (const i of melody) {
        await g.touch(+i);
        await page.clock.runFor(50);
        played++;
      }
      await g.heard();
    }
    const [result] = events.levels;
    assert(events.levels.length===1 && result.success && result.level===9 && !result.mistakes && result.moves===played,"Reguła: zły wynik "+JSON.stringify(result));
    const {done:kept,hints} = g.saved();
    assert(kept.join()===[...done,9].join() && hints[9]===2 && hints[3]===1,"Reguła: zapis zgubił zaliczenia albo podpowiedzi: "+JSON.stringify(g.saved()));
    g.clean();

    // Bez karty na wejściu cel pada dopiero po pokazie, żeby lektor nie zagłuszał instrumentów.
    const late = await listen({...old,lang:"en",level:4,done:done.slice(0,7),courseSig:await page.evaluate(() => state.courseSig)});
    await startGame(late.page);
    await late.press("#lvlLabel");
    await late.press(`#options div:nth-of-type(${CHAPTERS.findIndex(([,[first]]) => first===9)+1}) button`);
    late.said();
    await late.heard();
    await late.rest();
    // Dotknięcie w trakcie pokazu też gra, a pokaz idzie dalej.
    await late.page.clock.runFor(1200);
    await late.touch(4);
    await late.page.clock.runFor(2400);
    assert(late.said()==="" && await late.heard()==="014234","Reguła: dotknięcie w trakcie pokazu zginęło albo pokaz się urwał");
    await late.page.clock.runFor(1200);
    assert(late.said()==="en: "+await late.page.evaluate(() => LINES.en.introEcho),"Reguła: po pokazie nie pada cel");
    late.clean();
  }

  try {
    // Trzy gry niezależnie: raport ma pokazać wszystkie braki, nie tylko pierwszy.
    const results = await Promise.allSettled([fours(1,5,[411,840],"pl"),fours(6,11,[360,740],"en"),fours(12,16,[840,385],"pl"),pairs(),band()]);
    const problems = results.filter(r => r.status==="rejected").map(r => String(r.reason.message).split("\n")[0]);
    assert(!problems.length,"\n    "+problems.join("\n    "));
    assert(KEYS.every(key => spoken.has(key)),"Zagadki nie sprawdziły zdań: "+KEYS.filter(key => !spoken.has(key)));
    const [recalls,guesses] = results[3].value;
    return `16 zagadek po złych ruchach, 12 kart w 3 rundach: pamięć dwóch ${recalls}%, los ${guesses}%, 5 instrumentów`;
  } finally {
    await Promise.all(contexts.map(ctx => ctx.close()));
  }
}
