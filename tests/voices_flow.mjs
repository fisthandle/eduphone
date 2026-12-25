// Pianino i Teatr cieni: lektor mówi to, bez czego nie da się grać dalej, a nieruchome rzeczy odpowiadają na dotyk.
// Zegar przeglądarki jest sztuczny, więc opóźnienia i pulsowanie sprawdzamy co do klatki, bez czekania.
const M6 = "Posłuchaj. Przeciągnij kołek w górę albo w dół. Szarpnij i porównaj.";
const M7 = "Wybierz grubość struny. Obróć kołek i zagraj jak we wzorze.";
const M9 = "Znajdź bas. Kołek ma ograniczony obrót. Co zrobisz, gdy zabraknie luzu?";
const M6_EN = "Listen. Drag the peg up or down. Pluck and compare.";
const COMPARE = "Posłuchaj wzoru i spróbuj jeszcze raz.";
const REPAIR = "Jeszcze coś nie stroi. Porównaj po kolei każdą strunę ze wzorem.";
const AIM = ["Za nisko. Spróbuj jeszcze raz.", "Za wysoko. Spróbuj jeszcze raz."];
const FLOWERS = "Ups! Cień parasola zasłania słoneczniki — kwiatki potrzebują pełnego słońca!";
const STEP = "Super! Zaliczone — teraz następny cel!";

// Niezależny model planszy 4: cień z podobieństwa trójkątów, najlepsze miejsce i droga do najbliższego dobrego.
function shadowSpots(lamp, puppet, target, wall) {
  const miss = (x, y) => Math.max(...[-1, 1].map(s =>
    Math.abs(lamp.y + (y + s*puppet.h/2 - lamp.y)*(wall - lamp.x)/(x - lamp.x) - (s < 0 ? target.top : target.bot))));
  const all = [];
  for (let x = puppet.minX; x <= puppet.maxX; x++) for (let y = puppet.minY; y <= puppet.maxY; y++) all.push([x, y, miss(x, y)]);
  const best = all.reduce((a, b) => b[2] < a[2] ? b : a);
  const way = Math.min(...all.filter(p => p[2] <= target.tol).map(([x, y]) => Math.hypot(x - puppet.x, y - puppet.y)));
  return {best, way};
}

export async function voicesFlow(browser, {attachKidsEnv, startGame, assert}) {
  const wrong = [];
  const check = (ok, what) => { if (!ok) wrong.push(what); };

  async function visit(name, game, state, [width, height], play) {
    const ctx = await browser.newContext({viewport:{width, height}, hasTouch:true, isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), wait = ms => page.clock.runFor(ms);
      const {events, persistedState} = await attachKidsEnv(page, {stateBox:{raw:JSON.stringify(state)}});
      await page.clock.install({time:new Date("2026-12-23T10:00:00Z")});
      await page.clock.pauseAt(new Date("2026-12-23T10:00:01Z"));
      await page.addInitScript(() => {
        Object.assign(window, {said:[], pressed:0, sounds:0, loudest:0});
        for (const name of ["speak", "speakLang", "stopSpeak"]) {
          const old = KidsBridge[name];
          KidsBridge[name] = (...args) => { said.push(name === "stopSpeak" ? "" : args[0]); old(...args); };
        }
        addEventListener("pointerdown", () => { pressed = performance.now(); }, true);
        const start = OscillatorNode.prototype.start, set = AudioParam.prototype.setValueAtTime;
        OscillatorNode.prototype.start = function(...args) { sounds++; return start.apply(this, args); };
        AudioParam.prototype.setValueAtTime = function(value, at) { if (value < 1) loudest = Math.max(loudest, value); return set.call(this, value, at); };
      });
      await page.goto("https://kids.local/"+game+"/index.html");
      const card = await page.textContent("#kidsStartGoal");
      await startGame(page);
      await wait(100);
      const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints:points.map(([x, y]) => ({x, y}))});
      await play({
        page, events, card, wait,
        saved:() => JSON.parse(persistedState.raw),
        said:() => page.evaluate(() => said.filter(Boolean)),
        async drag([x, y], [X, Y]) {
          await touch("touchStart", [x, y]);
          for (let i = 1; i <= 6; i++) await touch("touchMove", [x + (X-x)*i/6, y + (Y-y)*i/6]);
          await touch("touchEnd");
          await wait(50);
        },
        async pick(n) { // miejsce na liście, licząc od jeden
          await page.tap("#btnLevels", {force:true}); // po trzech złych próbach pulsuje, więc nigdy nie stoi
          await page.locator("#pickerGrid button").nth(n-1).tap();
          await wait(50);
        }
      });
      check(!events.pageErrors.length, name+": "+events.pageErrors.join(" "));
    } catch (error) { wrong.push(name+": "+String(error.message).split("\n")[0]); }
    await ctx.close();
  }

  // Punkt na strunie `row` we współrzędnych ekranu: kołek, próg albo miejsce do szarpnięcia.
  const at = (page, row, part) => page.evaluate(([row, part]) => {
    const g = layout(), box = canvas.getBoundingClientRect(), x = markerX(rows[row], g);
    return [box.left + {peg:pegX(), fret:x, string:(x + g.x1)/2}[part], box.top + g.top + g.dy*(row + .5)];
  }, [row, part]);
  async function pluck({page, wait}, row = 0) {
    await page.touchscreen.tap(...await at(page, row, "string"));
    await wait(50);
  }
  const error = (page, row) => page.evaluate(row => Math.abs(cents(pitch(rows[row]), goals[row])), row);
  // Złote piksele tuż obok uchwytu to strzałka. Najwięcej ich jest na końcu trzonka, grot patrzy w drugą stronę.
  const arrow = async (page, row, part) => page.evaluate(([X, Y]) => {
    const {left, top} = canvas.getBoundingClientRect(), ownRow = layout().dy/2, dots = [];
    const {data, width:w} = ctx.getImageData(X-left-75, Y-top-75, 150, 150);
    for (let i = 0; i < data.length; i += 4) {
      const x = i/4 % w - 75, y = Math.floor(i/4/w) - 75;
      if (data[i] === 255 && data[i+1] === 207 && data[i+2] === 87 && Math.max(Math.abs(x), Math.abs(y)) > 27 && Math.abs(y) < ownRow) dots.push([x, y]);
    }
    if (!dots.length) return null;
    const [xs, ys] = [0, 1].map(k => dots.map(dot => dot[k])), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const tail = {"→":xs.filter(x => x < x0+5), "←":xs.filter(x => x > x1-5), "↓":ys.filter(y => y < y0+5), "↑":ys.filter(y => y > y1-5)};
    const [way] = Object.entries(tail).reduce((a, b) => b[1].length > a[1].length ? b : a);
    return {way, wide:x1-x0, high:y1-y0, x:(x0+x1)/2, y:(y0+y1)/2};
  }, await at(page, row, part));
  // Dziecko łapie samą strzałkę i ciągnie tam, dokąd ona wskazuje. Struna ma się zbliżyć do wzoru.
  async function follow({page, drag}, name, row, part) {
    const seen = await arrow(page, row, part), [x, y] = await at(page, row, part), before = await error(page, row);
    if (!seen) return check(false, name+": brak strzałki przy uchwycie po drugiej próbie");
    check(Math.min(seen.wide, seen.high) > 24 && Math.max(seen.wide, seen.high) < 50 && Math.hypot(seen.x, seen.y) < 55, name+": strzałka nie jest jedna, duża i tuż przy uchwycie "+JSON.stringify(seen));
    const [dx, dy] = {"←":[-1, 0], "→":[1, 0], "↑":[0, -1], "↓":[0, 1]}[seen.way];
    await drag([x + seen.x, y + seen.y], [x + seen.x + 14*dx, y + seen.y + 14*dy]);
    check(await error(page, row) < before - 5, name+": pociągnięcie za strzałkę "+seen.way+" nie przybliża do wzoru");
    check(!await arrow(page, row, part), name+": strzałka zostaje po poprawce");
  }

  // Gry same otwierają pierwszą niezaliczoną planszę trasy, więc w zapisie brakuje tylko tej jednej.
  const allBut = id => Array.from({length:99}, (_, i) => i+1).filter(n => n !== id);
  // Zapis sprzed zmiany: podpowiedzi jako lista, bez podpisu trasy.
  const pegs = () => visit("pianino 6–9", "wnetrze-pianina", {level:6, last:6, done:allBut(6), hints:[0,1,0,0,0,2]}, [411, 840], async game => {
    const {page, card, wait, said, drag, saved} = game, pick = async id => game.pick(await page.evaluate(id => stepOf(id), id));
    const thickness = page.locator('[data-tool="thickness"]:not(.v-item)'), calls = () => thickness.evaluate(b => b.getAnimations().length);
    // Klatki, które gra rysuje sama: stojąca animacja daje cztery razy ten sam obraz.
    const lively = async () => {
      const shots = new Set();
      for (let i = 0; i < 4; i++) {
        await wait(130);
        shots.add(await page.evaluate(() => String(ctx.getImageData(pegX()-36, layout().top + layout().h/2 - 36, 72, 72).data)));
      }
      return shots.size > 1;
    };
    check(card === M6 && (await said())[0] === M6, "pianino 6: na wejściu nie mówi o kołku, tylko: "+card);
    check(await page.getAttribute("#btnHint", "aria-disabled") === "true" && saved().done.length === await page.evaluate(() => PATH.length - 1) && saved().hints[6] === 2 && saved().hints[2] === 1,
      "pianino: dawny zapis stracił zaliczenia albo zużyte podpowiedzi "+JSON.stringify(saved()));
    check(await lively(), "pianino 6: nowy kołek nie pulsuje");
    check(!await arrow(page, 0, "peg"), "pianino 6: strzałka przed pierwszą próbą");

    // Szybkie szarpnięcia: każde ucisza lektora, zanim zagłuszy strunę, i nie zużywa jego przypomnienia.
    for (let i = 0; i < 3; i++) { await wait(300); await pluck(game); }
    await wait(650);
    check((await said()).length === 1, "pianino 6: lektor zagłusza strunę albo mówi mimo nowego szarpnięcia");
    await wait(800);
    check((await said()).length === 2 && AIM.includes((await said())[1]), "pianino 6: po złym dźwięku nie mówi, czy za nisko, czy za wysoko");
    await follow(game, "pianino 6", 0, "peg");
    check(!await lively(), "pianino 6: kołek pulsuje mimo użycia");
    await pluck(game);
    await wait(1500);
    check((await said()).length < 3, "pianino 6: to samo zdanie dwa razy w ciągu 4,5 s");
    await wait(3000);
    await pluck(game);
    await wait(1500);
    check((await said()).length === 3, "pianino 6: po chwili lektor już nie pomaga");
    await page.tap("#btnReset");
    check(!await lively() && !(await said()).slice(1).includes(M6), "pianino 6: reset powtarza polecenie albo pulsowanie");

    await pick(9);
    check((await said()).at(-1) === M9, "pianino 9: na wejściu nie mówi o ograniczonym obrocie");
    check(!await calls(), "pianino 9: pulsująca grubość zdradza rozwiązanie");
    await pluck(game);
    await pick(7);
    check((await said()).at(-1) === M7, "pianino 7: na wejściu nie mówi o grubości");
    check(await calls(), "pianino 7: nowy przycisk grubości nie pulsuje");
    await wait(1500);
    check(!(await said()).includes(COMPARE), "pianino: spóźniona uwaga pada już na innej planszy");
    // Sam kołek tu nie wystarczy. Na końcu obrotu strzałka kazałaby zrobić coś, czego się nie da.
    const [x, y] = await at(page, 0, "peg"), steel = await page.evaluate(() => rows[0].mu === STEEL);
    await drag([x, y], [x, y + (steel ? 200 : -200)]);
    await pluck(game);
    await pluck(game);
    check(!await arrow(page, 0, "peg"), "pianino 7: strzałka każe kręcić kołkiem, który stoi już na końcu");
    await thickness.tap();
    check(!await calls(), "pianino 7: grubość pulsuje mimo użycia");
  });

  const frets = () => visit("pianino 4", "wnetrze-pianina", {level:4, last:4, done:allBut(4)}, [360, 740], async game => {
    const {page, drag, said, wait} = game;
    await pluck(game);
    await wait(1500);
    check((await said()).at(-1) === COMPARE, "pianino 4: po złym dźwięku cisza");
    check(!await arrow(page, 0, "fret") && await page.getAttribute("#say", "data-pitch") === null, "pianino 4: strzałka już po pierwszej próbie");
    await pluck(game);
    await follow(game, "pianino 4", 0, "fret");
    await pluck(game);
    // Szybka poprawka: uwaga z poprzedniej próby nie może paść po wygranej.
    const X = await page.evaluate(() => canvas.getBoundingClientRect().left + markerX({L:rows[0].L*pitch(rows[0])/goals[0]}, layout()));
    const [x, y] = await at(page, 0, "fret"), spoken = (await said()).length;
    await drag([x, y], [X, y]);
    await pluck(game);
    check(await page.isVisible("#btnNext"), "pianino 4: właściwy dźwięk nie wygrywa");
    await wait(1500);
    check((await said()).length === spoken, "pianino 4: po wygranej pada spóźniona uwaga");
  });

  const repair = () => visit("pianino 16", "wnetrze-pianina", {level:16, last:16, done:allBut(16)}, [840, 385], async game => {
    const {page, said, wait} = game;
    const row = await page.evaluate(() => rows.findLastIndex((s, i) => Math.abs(cents(pitch(s), goals[i])) > 23));
    await pluck(game, row);
    await wait(1500);
    check((await said()).at(-1) === REPAIR, "pianino 16: po złym dźwięku cisza");
    await pluck(game, row);
    check(!await arrow(page, 0, "peg"), "pianino 16: strzałka przy strunie, której nikt nie ruszał");
    await follow(game, "pianino 16, struna "+(row+1), row, "peg");
  });

  const english = () => visit("pianino po angielsku", "wnetrze-pianina", {lang:"en", level:6, done:allBut(6)}, [411, 840], async ({card, said}) =>
    check(card === M6_EN && (await said())[0] === M6_EN, "pianino 6 po angielsku mówi: "+card));

  // Przeciągnięcie na scenie Teatru, we współrzędnych sceny 560 × 340.
  const onStage = (page, [x, y]) => page.evaluate(([x, y]) => {
    const box = canvas.getBoundingClientRect();
    return [box.left + offX + x*scale, box.top + offY + y*scale];
  }, [x, y]);
  const move = async ({page, drag}, from, to) => drag(await onStage(page, from), await onStage(page, to));
  async function won({page, wait}, name) {
    await wait(1000);
    check(await page.evaluate(() => missionDone), name+": właściwe ustawienie nie wygrywa");
  }

  // Ta sama chwila animacji, drawScene(5), przed dotknięciem i po nim: różnica to już tylko odpowiedź na palec.
  async function knock({page, said, events, wait}, name, spot, thing, handle) {
    await page.evaluate(places => {
      const look = () => {
        drawScene(5);
        return places.map(([x, y, r]) => String(ctx.getImageData(offX + (x-r)*scale, offY + (y-r)*scale, 2*r*scale, 2*r*scale).data));
      };
      const still = look(), state = () => JSON.stringify([sim, moves, mistakes, hintsUsed, store]);
      Object.assign(window, {sounds:0, loudest:0, answers:[], before:state(), state});
      window.watch = () => { answers.push([performance.now() - pressed, ...look().map((now, i) => now !== still[i])]); };
    }, [thing, handle]);
    const spoken = (await said()).length, actions = events.actions.length;
    await page.touchscreen.tap(...await onStage(page, spot));
    for (let i = 0; i < 60; i++) { await wait(32); await page.evaluate(() => watch()); }
    const {answers, sounds, loudest, same} = await page.evaluate(() => ({answers, sounds, loudest, same:before === state()}));
    const last = i => Math.max(0, ...answers.filter(a => a[i]).map(a => a[0]));
    check(sounds === 1 && loudest < .09, name+": brak cichego stuknięcia, dźwięków: "+sounds);
    check(last(2) > 1200 && last(2) < 1600, name+": uchwyt pulsuje do "+Math.round(last(2))+" ms zamiast ok. 1,5 s");
    check((await said()).length === spoken && same && events.actions.length === actions, name+": dotknięcie mówi, liczy błąd albo zmienia planszę");
    return last(1);
  }

  const rocket = () => visit("teatr 2", "teatr-cieni", {done:allBut(2)}, [411, 840], async game => {
    const rocket = [290, 175, 30], lamp = [125, 112, 44];
    const shake = await knock(game, "teatr 2, rakieta", [296, 182], rocket, lamp);
    check(shake > 100 && shake < 350, "teatr 2: rakieta nie drga pod palcem");
    check(!await knock(game, "teatr 2, puste miejsce", [230, 268], rocket, lamp), "teatr 2: rakieta drga bez dotknięcia");
  });
  const teddy = () => visit("teatr 7", "teatr-cieni", {done:allBut(7)}, [840, 385], async game => {
    const shake = await knock(game, "teatr 7, miś", [345, 256], [345, 256, 20], [280, 45, 46]);
    check(shake > 100 && shake < 350, "teatr 7: miś nie drga pod palcem");
  });

  // Zapis sprzed zmiany: bez podpisu trasy, obie podpowiedzi planszy 4 zużyte.
  const puppets = () => visit("teatr 4", "teatr-cieni", {done:allBut(4), hints:{4:2}}, [360, 740], async game => {
    const {page, saved, wait} = game;
    check(await page.evaluate(() => MISSIONS[missionIdx].id) === 4 && saved().done.length === await page.evaluate(() => PATH.length - 1) && saved().hints[4] === 2
      && await page.getAttribute("#btnHint", "aria-disabled") === "true", "teatr: dawny zapis stracił planszę, zaliczenia albo zużyte podpowiedzi");
    const ready = await page.evaluate(() => [0,1,2,4,5,3].flatMap(i => { loadMission(i, true); return evaluateGoal().matched.map(ok => ok && i+1); }).filter(Boolean));
    check(!ready.length, "teatr: ramka spełniona na starcie planszy "+ready);
    const {lamps:[lamp], puppets, targets, wall} = await page.evaluate(() => ({...sim, wall:WALL_X}));
    for (const [i, p] of puppets.entries()) {
      const {best, way} = shadowSpots(lamp, p, targets[i], wall);
      check(way >= 15, "teatr 4: "+p.shape+" zaczyna o włos od ramki, droga "+way.toFixed(1));
      check(!await page.evaluate(() => missionDone), "teatr 4: jedna pacynka wystarcza");
      await move(game, [p.x, p.y], best);
      await wait(1000);
    }
    await won(game, "teatr 4");
  });

  const flowers = () => visit("teatr 8", "teatr-cieni", {done:allBut(8)}, [411, 840], async game => {
    const {page, said, events, wait} = game;
    const spoiled = await page.evaluate(() => sim.zones[1].x - blockerShadowInterval(sim.blockers[0], sim.sunHour).dx);
    const warnings = async () => (await said()).filter(text => text === FLOWERS).length;
    await move(game, [425, 220], [spoiled, 220]);
    check(await warnings() === 1, "teatr 8: zacienione słoneczniki i cisza");
    await wait(3300);
    await move(game, [spoiled, 220], [spoiled+6, 220]);
    check(await warnings() < 2, "teatr 8: to samo ostrzeżenie dwa razy w ciągu 4,5 s");
    await wait(3300);
    await move(game, [spoiled+6, 220], [spoiled, 220]);
    check(await warnings() === 2, "teatr 8: po chwili lektor już nie ostrzega");
    await move(game, [spoiled, 220], [190, 220]);
    await won(game, "teatr 8");
    check(events.levels.at(-1)?.mistakes === 3, "teatr 8: ciche powtórzenie zmieniło liczbę błędów");
    check(await page.evaluate(() => said.at(-1) === ""), "teatr 8: po wygranej słychać nieaktualne ostrzeżenie");
  });

  const goals = () => visit("teatr 10–12", "teatr-cieni", {done:allBut(10)}, [840, 385], async game => {
    const {page, said, pick, wait} = game;
    await page.tap("#btnSlotPm");
    await move(game, [132, 224], [280, 224]);
    check((await said()).at(-1) === "Sprawdź cień rano.", "teatr 10: nie mówi, żeby sprawdzić rano");
    await page.tap("#btnReset");
    await move(game, [132, 224], [280, 224]);
    check((await said()).at(-1) === "Sprawdź cień po południu.", "teatr 10: nie mówi, żeby sprawdzić po południu");
    await page.tap("#btnSlotPm");
    await wait(700); // Słońce płynie na popołudnie
    await won(game, "teatr 10");
    for (const [n, places] of [
      [11, () => [11, 9].map(hour => [solarGeometry(hour).sunX, solarGeometry(hour).sunY])],
      [12, () => [sim.moonAngle, 0].map(angle => [EARTH_X + MOON_ORBIT_R*Math.cos(angle), EARTH_Y + MOON_ORBIT_R*Math.sin(angle)])],
    ]) {
      await wait(4500);
      await pick(await page.evaluate(id => stepOf(id), n));
      await move(game, ...await page.evaluate(places));
      await wait(1000);
      check((await said()).at(-1) === STEP, "teatr "+n+": nie mówi, że czas na następny cel");
    }
  });

  const visits = [pegs, frets, repair, english, rocket, teddy, puppets, flowers, goals];
  await Promise.all(Array.from({length:3}, async () => { for (let play; (play = visits.shift());) await play(); }));
  assert(!wrong.length, "Głos i odpowiedź na dotyk:\n  "+wrong.join("\n  "));
  return "Pianino 4, 6, 7, 9, 16 i Teatr 2, 4, 7, 8, 10–12, dawny zapis i angielski";
}
