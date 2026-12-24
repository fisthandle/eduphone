// Ślepe przeciąganie wszystkich pojazdów do oporu: w jedną stronę albo tam i z powrotem.
// Koniec po powtórzeniu całej pozycji i kierunku, bez arbitralnego limitu tur.
export function sweepWins({blocks,n,plate}, direction, turn) {
  const cars = blocks.map(b => b.slice()), seen = new Set();
  for (let dir=direction; ; dir=turn ? -dir : dir) {
    const key = dir + ":" + cars.map(([r,c,l,o]) => o==="H" ? c : r).join("");
    if (seen.has(key)) return false;
    seen.add(key);
    for (const car of cars) {
      const occupied = Array.from({length:n}, () => Array(n).fill(false));
      for (const [r,c,l,o] of cars) for (let k=0; k<l; k++) {
        occupied[r+(o==="V"?k:0)][c+(o==="H"?k:0)] = true;
      }
      const axis = car[3]==="H" ? 1 : 0;
      let next = car[axis] + (dir>0 ? car[2] : -1);
      while (next>=0 && next<n && !occupied[axis?car[0]:next][axis?next:car[1]]) {
        car[axis] += dir;
        next += dir;
      }
      const clear = cars.slice(1).every(([r,c,l,o]) => o!=="V" || c<cars[0][1] || r>2 || r+l<=2);
      const open = !plate || cars.some(([r,c,l,o]) => plate[0]>=r && plate[0]<r+(o==="V"?l:1) && plate[1]>=c && plate[1]<c+(o==="H"?l:1));
      if (clear && open) return true;
    }
  }
}

// BFS mierzy przesunięcia palcem, bez ostatniego, automatycznego wyjazdu.
// Sterowanie i reguły kolizji na żywej planszy są niezależne od BFS.
export async function carsProgression(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}, hasTouch:true});
  try {
    const stateBox = {raw:JSON.stringify({curLevel:21,maxUnlocked:21,solved:[0,1,20],levelHintCounts:{21:2}})};
    const open = async (box = stateBox, context = ctx) => {
      const page = await context.newPage();
      const {events} = await attachKidsEnv(page,{stateBox:box});
      await page.clock.install();
      await page.goto("https://kids.local/wyjedz-autkiem/index.html");
      await startGame(page);
      return {page,events};
    };
    const info = page => page.evaluate(() => ({
      id:levelIdx+1, step:stepOf(levelIdx), n, min:LEVELS[levelIdx].minMoves, hints:hintsUsed
    }));
    const makeDragger = async target => {
      const cdp = await target.context().newCDPSession(target);
      return async ({idx,delta}, touch=false) => {
        const [x,y,dx,dy] = await target.evaluate(({idx,delta}) => {
          const r = document.querySelector('[data-block="'+idx+'"]').getBoundingClientRect();
          const d = (cellSize+gap)*delta, h = blocks[idx].o === "H";
          return [r.x+r.width/2,r.y+r.height/2,h?d:0,h?0:d];
        }, {idx,delta});
        if (touch) {
          const send = (type,touchPoints) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
          await send("touchStart",[{x,y}]);
          // Rzeczywiste przeciągnięcie palcem. Jedna próbka w tej samej
          // milisekundzie wyzwala w Chromium tłumienie następnego tapnięcia.
          for (let t=1; t<=5; t++) {
            await target.waitForTimeout(40);
            await send("touchMove",[{x:x+dx*t/5,y:y+dy*t/5}]);
          }
          await target.waitForTimeout(50);
          await send("touchEnd",[]);
          return;
        }
        await target.mouse.move(x,y);
        await target.mouse.down();
        await target.mouse.move(x+dx,y+dy);
        await target.mouse.up();
      };
    };
    const first = await open();
    assert(!await first.page.isVisible("#returnBtn"), "Zmiana trasy nie powinna otwierać skrótu na koniec stawki");
    const easy = await info(first.page);
    assert(easy.step === 2 && easy.id === 25 && easy.n === 5 && easy.min === 1 && easy.hints === 0,
      "Po dołożeniu parkingów nie cofnięto na pierwszy niezaliczony krok 2: " + JSON.stringify(easy));
    // Rozwiąż krok 2 (id 24) — gra powinna połknąć zaliczony krok 3 (id 1) i przejść na krok 4 (id 25).
    const firstDrag = await makeDragger(first.page);
    await firstDrag(await first.page.evaluate(() => solveParking(n,blocks,plate).path[0]));
    await first.page.clock.fastForward(1100);
    await goNext(first.page,"#nextBtn");
    const afterSkip = await info(first.page);
    assert(afterSkip.step === 4 && afterSkip.id === 26,
      "Gra nie połknęła wcześniej zaliczonego parkingu 3 (id 1): " + JSON.stringify(afterSkip));
    // Wybierz z listy dawną 22 (id 21) i sprawdź trwałość 2💡 oraz żółwia/innego/powrót.
    const old22Step = await first.page.evaluate(() => stepOf(21));
    await first.page.tap("#lvlLabel");
    await first.page.locator("#lvlPickerGrid button").nth(old22Step-1).tap();
    const at22 = await info(first.page);
    assert(at22.id === 22 && at22.min === 11 && at22.hints === 2, "Wybór dawnej 22 zgubił limit 💡");
    await first.page.tap("#otherBtn");
    const other = await info(first.page);
    assert(other.id !== at22.id && other.min === at22.min && other.n === at22.n, "Losowanie zmieniło próg trudności");
    await first.page.tap("#easierBtn");
    const lighter = await info(first.page);
    assert(lighter.min === other.min-1 && first.events.levels.length === 1, "Żółw nie obniżył progu lub zapisano wynik za zmianę");
    await first.page.close();

    const {page,events} = await open();
    assert((await info(page)).id === lighter.id, "Brak zapisu wybranej trasy");
    await page.tap("#returnBtn");
    const old = await info(page);
    assert(old.id === 22 && old.min === 11 && old.hints === 2, "Powrót zmienił ID lub odnowił żarówki");
    assert(JSON.parse(stateBox.raw).solved.join() === "0,1,20,24", "Zmieniły się ukończone parkingi");
    const route = await page.evaluate(() => PARKINGS.map(p => {
      const cells = new Set();
      for (const [r,c,l,o] of p.blocks) for (let k=0; k<l; k++) {
        const y = r + (o==="V"?k:0), x = c + (o==="H"?k:0);
        const key = y*p.n + x;
        if (x<0 || y<0 || x>=p.n || y>=p.n || cells.has(key)) throw Error("Kolizja na starcie, id "+p.id);
        cells.add(key);
      }
      const blocks = p.blocks.map(([r,c,l,o]) => ({r,c,l,o}));
      const {path,choices} = solveParking(p.n,blocks,p.plate);
      const repeats = path.length - new Set(path.map(m=>m.idx)).size;
      const reversals = path.filter((m,j) => path.slice(0,j).some(t => t.idx===m.idx && t.delta*m.delta<0)).length;
      // Szacunkowy koszt wyborów i nawrotów wewnątrz jednego pasma.
      const cost = choices + blocks.length + 3*repeats + 2*reversals + (path.some(m=>!m.idx) ? 3 : 0);
      return {id:p.id,n:p.n,min:p.minMoves,steps:path.length,lesson:lesson(p),cost,blocks:p.blocks,plate:p.plate,practice:p.practice,
        key:p.blocks.map(b=>b.join("")).sort().join(";")};
    }));
    const courseSig = await page.evaluate(() => COURSE_SIG);
    assert(route.length === 300 && new Set(route.map(p=>p.key)).size === route.length, "Powtórzone parkingi");
    assert(route.map(p=>p.id).sort((a,b)=>a-b).every((id,i)=>id===i), "Kolizje ID");
    for (const [i,p] of route.entries()) {
      // Szlaban zaczyna od nowa od jednego ruchu, więc porównujemy z poprzednim parkingiem tego samego rodzaju.
      const prev = route.slice(0,i).findLast(q => !q.plate === !p.plate);
      assert(p.steps > 0 && p.steps === p.min, "Błędne minimum na parkingu "+(i+1));
      if (!prev) continue;
      const blind = [-1,1].some(dir => sweepWins(p,dir,true) || sweepWins(p,dir,false));
      assert(!!p.practice === (p.min<=2 || blind), "Niewłaściwa kwalifikacja rozgrzewki "+(i+1));
      assert(p.n >= prev.n && p.min <= prev.min+1, "Skok na parkingu "+(i+1));
      if (p.lesson===prev.lesson && i>1) assert(p.cost>=prev.cost, "Odwrócona kolejność w paśmie "+p.lesson);
    }
    const drag = await makeDragger(page);
    const solve = async (target = page, targetEvents = events, targetDrag = drag, expectStep = true) => {
      const p = await info(target);
      const path = await target.evaluate(() => solveParking(n,blocks,plate).path);
      const touch = p.step===1 || p.step===5;
      for (const move of path) await targetDrag(move,touch);
      if (touch) await target.waitForSelector("#win.show", {timeout:3000});
      else await target.clock.fastForward(1300);
      const result = targetEvents.levels.at(-1);
      assert(await target.isVisible("#win.show") && result?.success && result.level === p.id && result.moves === p.min && !result.mistakes,
        "Wyjazd lub telemetria niezgodne z trasą, krok "+p.step);
      await goNext(target,"#nextBtn");
      if (expectStep) assert((await info(target)).step === p.step%route.length+1, "Pominięta plansza po zwycięstwie "+p.step+" → "+(await info(target)).step);
    };
    const before = await page.evaluate(() => JSON.stringify(blocks));
    await drag(await page.evaluate(() => solveParking(n,blocks,plate).path[0]));
    const parked = await page.evaluate(() => JSON.stringify(blocks));
    await page.tap("#easierBtn");
    await page.tap("#otherBtn");
    await page.tap("#returnBtn");
    assert(await page.evaluate(() => JSON.stringify(blocks)) === parked, "Łatwiejsze ćwiczenie skasowało ruchy");
    assert(await page.isEnabled("#undoBtn"), "Brak możliwości cofnięcia pierwszego ruchu");
    await page.tap("#undoBtn");
    assert(await page.evaluate(() => JSON.stringify(blocks)) === before && !events.levels.length, "Cofnięcie zmieniło próbę");
    await page.tap("#resetBtn");
    const reset = JSON.parse(events.actions.filter(x=>x.action==="level_start").at(-1).detail);
    assert(reset.reset && reset.level===22 && reset.step===old.step && reset.lesson===route[old.step-1].lesson,
      "Reset zgubił tożsamość ścieżki lub planszy");
    assert(!events.levels.length, "Reset po cofnięciu wszystkich ruchów dopisał porażkę");
    await solve(page, events, drag, false);
    assert(events.levels.at(-1).hints===2, "Powrót zgubił poprzednią pomoc");

    // Dwie żarówki na parkingu za 3 ruchy pokazują większość drogi: wyjazd bez awansu,
    // dalej świeży parking tej samej trudności zamiast awansu na samych 💡.
    // Ostatni parking pasma: zwykły awans prowadziłby już do 4 ruchów.
    const guidedStep = await page.evaluate(() => PARKINGS.findLastIndex(p => p.n===5 && p.minMoves===3 && !p.practice && !p.plate) + 1);
    await page.tap("#lvlLabel");
    await page.locator("#lvlPickerGrid button").nth(guidedStep-1).tap();
    const guided = await info(page);
    assert(guided.min === 3 && guided.hints === 0, "Zły parking do próby z żarówką: "+JSON.stringify(guided));
    // Żarówka śpi do ruchu dwóch różnych aut albo 20 s; za wczesne dotknięcie nic nie zużywa.
    const asleep = () => page.locator("#hintBtn").evaluate(b => b.classList.contains("waiting"));
    const tapEarly = async label => {
      await page.tap("#hintBtn");
      assert(await asleep() && (await info(page)).hints === 0 && await page.evaluate(() => hintMove) === null
        && events.actions.at(-1).action === "hint_early", label);
    };
    await tapEarly("Żarówka zadziałała przed własną próbą");
    await page.clock.fastForward(15000);
    await tapEarly("Żarówka obudziła się przed upływem 20 s");
    await page.clock.fastForward(5000);
    assert(!await asleep(), "Żarówka nie obudziła się po 20 s");
    await page.tap("#resetBtn");
    assert(!await asleep(), "Reset uśpił żarówkę, na którą dziecko już zaczekało");
    // Pierwsza żarówka mówi tylko, które auto. Strzałka z kierunkiem jest dopiero przy drugiej.
    for (const arrows of [0,1]) {
      await page.tap("#hintBtn");
      assert(await page.locator(".hint-glow").count() === 1 && await page.locator(".hint-arrow-badge").count() === arrows,
        "Żarówka "+(arrows+1)+" pokazuje "+await page.locator(".hint-arrow-badge").count()+" strzałek zamiast "+arrows);
      await drag(await page.evaluate(() => hintMove));
    }
    for (const move of await page.evaluate(() => solveParking(n,blocks,plate).path)) await drag(move);
    await page.clock.fastForward(1100);
    const helped = events.levels.at(-1);
    assert(await page.isVisible("#win.show") && helped.success && helped.level === guided.id && helped.hints === 2,
      "Wyjazd z żarówkami nie dał zwycięstwa z pomocą: "+JSON.stringify(helped));
    assert(!JSON.parse(stateBox.raw).solved.includes(guided.id-1), "Parking rozwiązany żarówkami zaliczony jak samodzielny");
    await goNext(page,"#nextBtn");
    const peer = await info(page);
    assert(peer.id !== guided.id && peer.n === guided.n && peer.min === guided.min && peer.hints === 0,
      "Po wyjeździe z żarówkami gra awansowała zamiast dać świeży parking tej samej trudności: "+JSON.stringify(peer));
    await tapEarly("Nowy parking odziedziczył obudzoną żarówkę");
    const [step] = await page.evaluate(() => solveParking(n,blocks,plate).path);
    await drag(step);
    await tapEarly("Żarówka obudziła się po jednym ruchu");
    await drag({idx:step.idx, delta:-step.delta});
    await tapEarly("Jedno auto tam i z powrotem obudziło żarówkę");
    const [there,back] = await page.evaluate(first => blocks.flatMap((_,idx) => {
      const [low,high] = slideLimits(idx), at = blocks[idx].o === "H" ? blocks[idx].c : blocks[idx].r;
      const delta = low < at ? -1 : high > at ? 1 : 0;
      return idx && idx !== first && delta ? [{idx,delta},{idx,delta:-delta}] : [];
    }), step.idx);
    await drag(there);
    assert(!await asleep(), "Żarówka nie obudziła się po ruchu drugiego auta");
    await page.tap("#hintBtn");
    assert((await info(page)).hints === 1 && await page.evaluate(() => !!hintMove), "Obudzona żarówka nie pokazała ruchu");
    await page.close();

    // Wyjazd po drodze cztery razy dłuższej od najkrótszej jest zaliczony, ale nie jak samodzielny.
    const lost = await open({raw:JSON.stringify({courseSig,curLevel:peer.id-1,solved:[0]})}), move = await makeDragger(lost.page);
    assert((await info(lost.page)).id === peer.id, "Zły parking do próby z błądzeniem");
    await move(there);
    for (let n=1; n<3*peer.min; n+=2) for (const m of [back,there]) await move(m);
    for (const m of await lost.page.evaluate(() => solveParking(n,blocks,plate).path)) await move(m);
    await lost.page.clock.fastForward(1300);
    const {success,moves,mistakes,hints} = lost.events.levels.at(-1);
    assert(success && moves >= 4*peer.min && mistakes >= 2 && !hints, "Błądzenie po parkingu liczy się jak samodzielny wyjazd: "+JSON.stringify(lost.events.levels.at(-1)));
    assert(JSON.parse(await lost.page.evaluate(() => JSON.stringify(state.solved))).includes(peer.id-1), "Parking po długiej drodze nie jest zaliczony");
    await lost.page.close();

    // Czysty przebieg wszystkich 300 parkingów w kolejności ścieżki, w trzech kawałkach naraz.
    // Pierwszy zaczyna bez zapisu, a w dwóch następnych reszta trasy jest już zaliczona.
    const size = route.length/3;
    const runs = await Promise.all([0,1,2].map(async part => {
      const context = await browser.newContext({viewport:{width:411,height:840}, hasTouch:true});
      try {
        const lots = route.slice(part*size,(part+1)*size), rest = route.filter(p => !lots.includes(p)).map(p => p.id);
        const fresh = await open({raw:part ? JSON.stringify({courseSig,curLevel:lots[0].id,solved:rest}) : ""}, context);
        const fdrag = await makeDragger(fresh.page);
        const started = () => JSON.parse(fresh.events.actions.filter(x=>x.action==="level_start").at(-1).detail);
        for (const [k,p] of lots.entries()) {
          const d = started(), step = part*size+k+1;
          assert(d.step === step && d.level === p.id+1 && d.scored === !p.practice, "Zły identyfikator lub ocena rozgrzewki "+step);
          if (step===route.length) await fresh.page.setViewportSize({width:840,height:385});
          await solve(fresh.page, fresh.events, fdrag, true);
        }
        const id5Step = route.findIndex(p=>p.id===5)+1;
        await fresh.page.tap("#lvlLabel");
        await fresh.page.locator("#lvlPickerGrid button").nth(id5Step-1).tap();
        assert(started().scored===false, "Dawna szóstka daje opanowanie za przesuwanie po kolei");
        return fresh.events.pageErrors;
      } finally { await context.close(); }
    }));
    const errors = [...first.events.pageErrors, ...events.pageErrors, ...runs.flat()];
    assert(!errors.length, errors.join(" "));
    return route.length+" parkingów, powrót na pierwszy niezaliczony, połykanie zaliczonych, żółw i cofanie";
  } finally { await ctx.close(); }
}
