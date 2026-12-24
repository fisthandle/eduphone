// Teatr cieni, plansze 15–38: dwie pacynki w jednym świetle, dwie barwne latarki, parasole na dwie pory dnia.
// Zegar przeglądarki jest sztuczny, więc test nie ściga się z laptopem. Cienie i Słońce liczy własny model, nie gra.
const BOTH = "Dopasuj oba cienie do ramek.", COLORS = "Dopasuj kolory cieni do ramek.", DAY = "Daj cień rano i po południu.";
const upTo = n => Array.from({length:n}, (_, i) => i+1).filter(id => id !== 14); // 14 to piaskownica
// Zapis sprzed rozbudowy: wszystko zaliczone, na planszy 4 obie podpowiedzi zużyte, na 9 jedna.
const OLD = {missionIdx:13, done:upTo(13), hints:{4:2, 9:1}, hintsAtWin:{4:2, 9:1}, lang:"pl", courseSig:"13:1j3oms9"};

// Brzegi cienia na płótnie: z podobieństwa trójkątów, od lampy do ściany w x = 470.
const edges = (lamp, p) => [-1, 1].map(s => lamp.y + (p.y + s*p.h/2 - lamp.y)*(470 - lamp.x)/(p.x - lamp.x));
// O ile w bok pada cień czegoś o wysokości 1: 21 czerwca, 52°N.
function lean(hour) {
  const [dec, lat, turn] = [23.44, 52, (hour-12)*15].map(deg => deg*Math.PI/180);
  return -Math.cos(dec)*Math.sin(turn)/(Math.sin(lat)*Math.sin(dec) + Math.cos(lat)*Math.cos(dec)*Math.cos(turn));
}
const casts = now => now.lamps.flatMap(lamp => now.puppets.map(p => ({lamp, p, e:edges(lamp, p)})));
const fits = ({p, e}, t) => p.shape === t.shape && Math.abs(e[0]-t.top) <= t.tol && Math.abs(e[1]-t.bot) <= t.tol;
// Dwie pacynki na jednym pręcie wyglądają jak jedna rzecz.
const crowded = ({puppets, lamps}) => [puppets, lamps].some(list => list.some((a, i) => list.some((b, j) => j > i && Math.abs(a.x-b.x) < 20)));
// W cieniu świecą latarki, których nic tam nie zasłoniło.
const shade = (now, t) => now.lamps.filter(lamp => !casts(now).some(c => c.lamp === lamp && fits(c, t))).map(lamp => lamp.color).join() || "black";
// Która ramka jest trafiona, a w ogrodzie: kto o której porze ma to, czego chce.
function ready(stage, now) {
  if (stage.chapter === "theater") return stage.targets.map(t => {
    const cast = casts(now), good = cast.filter(c => fits(c, t));
    const alien = cast.some(c => !good.includes(c) && c.e[1] > t.top+t.tol && c.e[0] < t.bot-t.tol);
    // Rozsunięte cienie dwóch latarek mają barwne brzegi, więc nie są czarne.
    const rim = Math.max(...good.flatMap(a => good.flatMap(b => a.e.map((v, i) => Math.abs(v-b.e[i])))));
    return good.length > 0 && !alien && (!stage.rgbMode || shade(now, t) === t.color) && !(t.color === "black" && rim > 12);
  });
  return [stage.amHour, stage.pmHour].flatMap((hour, late) => stage.zones.map(z => {
    const from = (late ? z.pmX ?? z.x : z.x) - z.w/2;
    const dark = now.blockers.map(b => {
      const middle = b.x + lean(hour)*b.h, trunk = b.kind === "tree" ? [b.x-10, b.x+10] : [middle];
      return [Math.min(middle-b.r, ...trunk), Math.max(middle+b.r, ...trunk)];
    });
    // Miejsce pocięte na brzegach cieni: kawałek leży w cieniu, gdy leży w nim jego środek.
    const cuts = [from, from+z.w, ...dark.flat().filter(x => x > from && x < from+z.w)].sort((a, b) => a-b);
    const shade = cuts.slice(1).reduce((sum, x, i) => sum + (dark.some(([l, r]) => l < (x+cuts[i])/2 && r > (x+cuts[i])/2) ? x-cuts[i] : 0), 0)/z.w;
    return z.wantShade ? shade >= .84 : shade <= .12;
  }));
}
// Równo rozsypane punkty zamiast losowych: ten sam wynik przy każdym uruchomieniu.
const spread = (n, axis) => {
  let value = 0;
  for (let f = 1, base = [2, 3, 5, 7, 11][axis]; n; n = Math.floor(n/base)) value += n % base * (f /= base);
  return value;
};
const LISTS = {lamp:"lamps", puppet:"puppets", blocker:"blockers"};
const things = (now, kind) => now[LISTS[kind]];

export async function stageFlow(browser, {attachKidsEnv, startGame, assert}) {
  const wrong = [];
  const check = (ok, what) => { if (!ok) wrong.push(what); };

  async function visit(name, state, [width, height], play) {
    const ctx = await browser.newContext({viewport:{width, height}, hasTouch:true, isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), wait = ms => page.clock.runFor(ms);
      const {events, persistedState} = await attachKidsEnv(page, {stateBox:{raw:JSON.stringify(state)}});
      await page.clock.install({time:new Date("2026-12-23T10:00:00Z")});
      await page.clock.pauseAt(new Date("2026-12-23T10:00:01Z"));
      await page.goto("https://kids.local/teatr-cieni/index.html");
      await startGame(page);
      await wait(100);
      const touch = (type, ...points) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints:points.map(([x, y]) => ({x, y}))});
      const onScreen = (x, y) => page.evaluate(([x, y]) => {
        const box = canvas.getBoundingClientRect();
        return [box.left + offX + x*scale, box.top + offY + y*scale];
      }, [x, y]);
      const game = {
        page, events, wait,
        saved:() => JSON.parse(persistedState.raw),
        said:text => events.speaks.filter(s => s.text === text).length,
        now:() => page.evaluate(() => ({id:MISSIONS[missionIdx].id, won:missionDone, ok:evaluateGoal().ok, lamps:sim.lamps, puppets:sim.puppets, blockers:sim.blockers})),
        async pick(id) {
          await page.tap("#btnLevels");
          await page.locator("#pickerGrid button").nth(id-1).tap();
          await wait(50);
        },
        async tap(x, y, shake = 0) {
          const [a, b] = await onScreen(x, y);
          await touch("touchStart", [a, b]);
          if (shake) await touch("touchMove", [a+shake, b]);
          await wait(100);
          await touch("touchEnd");
          await wait(50);
        },
        // Palec łapie rzecz tam, gdzie teraz stoi, i ciągnie ją na podane miejsce.
        async move({kind, idx, x, y}) {
          const o = things(await game.now(), kind)[idx], high = o.y ?? 264 - o.h*.65;
          const [a, b] = await onScreen(o.x, high), [c, d] = await onScreen(x, o.y === undefined ? high : y);
          await touch("touchStart", [a, b]);
          for (let i = 1; i <= 5; i++) await touch("touchMove", [a + (c-a)*i/5, b + (d-b)*i/5]);
          await wait(100);
          await touch("touchEnd");
          await wait(50);
        }
      };
      await play(game);
      check(!events.pageErrors.length, name+": "+events.pageErrors.join(" "));
    } catch (error) { wrong.push(name+": "+String(error.message).split("\n")[0]); }
    await ctx.close();
  }

  // Zapis sprzed rozbudowy: nic się nie przesuwa, nic nie ginie, a gra sama otwiera pierwszą nową planszę.
  let stages = [];
  await visit("dawny zapis", OLD, [411, 840], async ({page, saved, said, events}) => {
    const missions = await page.evaluate(() => MISSIONS);
    stages = missions.slice(14);
    check(missions.slice(0, 14).map(m => m.id+m.chapter[0]).join() === "1t,2t,3t,4t,5t,6t,7g,8g,9g,10g,11g,12s,13s,14s", "dawne plansze zmieniły miejsce na liście");
    check(stages.map(m => m.id).join() === Array.from({length:24}, (_, i) => i+15).join(), "za piaskownicą nie ma plansz 15–38, jest: "+(stages.map(m => m.id).join() || "nic"));
    const now = saved();
    check(String(now.done) === String(OLD.done) && String(Object.entries(now.hints)) === "4,2,9,1" && String(Object.entries(now.hintsAtWin)) === "4,2,9,1", "dawny zapis stracił zaliczenia albo zużyte podpowiedzi: "+JSON.stringify(now));
    if (!stages.length) return;
    check(await page.evaluate(() => MISSIONS[missionIdx].id) === 15, "dawny zapis nie otwiera się na pierwszej nowej planszy");
    check(said(BOTH) === 1 && events.speaks.length === 1, "na wejściu lektor mówi: "+events.speaks.map(s => s.text).join(" "));
    await page.tap("#btnLevels");
    const list = await page.$$eval("#pickerGrid button", all => all.map(b => {
      const box = b.getBoundingClientRect();
      return [b.classList.contains("done"), Math.min(box.width, box.height) >= 44];
    }));
    check(list.length === 38 && list.filter(([done]) => done).length === 13 && list.every(([, big]) => big), "lista plansz gubi zaliczenia albo ma przyciski mniejsze niż 44 px");
  });
  assert(!wrong.length && stages.length === 24, "Teatr cieni, nowe plansze:\n  "+wrong.join("\n  "));

  // Każdy rozdział w całości, prawdziwym dotykiem i przyciskiem „Dalej”, w innym rozmiarze ekranu.
  const part = (name, goal, first, size) => () => visit(name, {...OLD, missionIdx:first-1, done:upTo(first-1), courseSig:""}, size, async game => {
    const {page, events, now, move, wait, said} = game;
    for (const stage of stages.slice(first-15, first-7)) {
      const nr = name+" "+stage.id, start = await now();
      check(start.id === stage.id, nr+": gra otworzyła planszę "+start.id);
      const early = ready(stage, start), sunny = stage.zones?.map(z => !z.wantShade) ?? [];
      // Kwiaty lubią Słońce, więc po południu mogą już je mieć. Rano stoją w cieniu.
      check(!early.some((ok, i) => ok && !(sunny[i % sunny.length] && i >= sunny.length)), nr+": coś jest gotowe już na starcie "+early);
      check(!stage.targets?.some(t => casts(start).some(c => fits(c, t))), nr+": cień leży w ramce już na starcie");
      check(!crowded(start), nr+": dwie rzeczy stoją na jednym pręcie");
      for (const [i, step] of stage.hint.entries()) {
        check(!(await now()).won, nr+": wygrana przed ruchem "+(i+1));
        await move(step);
      }
      if (stage.dualTime) {
        await wait(1000);
        check(!(await now()).won, nr+": wygrana bez sprawdzenia popołudnia");
        await page.tap("#btnSlotPm");
        await wait(800);
      }
      const end = await now();
      check(ready(stage, end).every(Boolean) && !crowded(end), nr+": rozwiązanie nie pasuje do własnego modelu");
      await wait(900);
      const last = events.levels.at(-1), begun = events.actions.findLast(a => a.action === "level_start");
      check((await now()).won && last?.level === stage.id && last.success, nr+": rozwiązanie nie wygrywa");
      check(!stage.targets?.some(t => t.color === "black") || !(await page.textContent("#say")).includes("świeci"), nr+": gra mówi, że w czarnym cieniu świeci latarka");
      check(JSON.parse(begun.detail).practice === !!stage.practice && JSON.parse(begun.detail).scored === !stage.practice, nr+": zła informacja o rozgrzewce");
      if (stage.id < 38) { await page.tap("#btnNext"); await wait(50); }
    }
    check(said(goal) === 2, name+": cel rozdziału zabrzmiał "+said(goal)+" razy zamiast dwóch");
  });

  // Reguły gry i własny model mają się zgadzać wszędzie, a ślepe strategie przegrywać. Bez rysowania, więc szybko.
  const rules = () => visit("reguły", OLD, [411, 840], async ({page}) => {
    for (const stage of stages) {
      const nr = "plansza "+stage.id+": ";
      const axes = stage.hint.flatMap(h => ["x", "y"].filter(axis => h[axis] !== undefined && things(stage, h.kind)[h.idx]["drag"+(h.kind === "blocker" ? "" : axis.toUpperCase())])
        .map(axis => ({list:LISTS[h.kind], idx:h.idx, axis, goal:h[axis], lo:things(stage, h.kind)[h.idx]["min"+axis.toUpperCase()], hi:things(stage, h.kind)[h.idx]["max"+axis.toUpperCase()]})));
      const place = values => {
        const now = structuredClone(stage);
        axes.forEach((a, k) => { now[a.list][a.idx][a.axis] = values[k]; });
        return now;
      };
      const anywhere = Array.from({length:500}, (_, n) => axes.map((a, k) => a.lo + spread(n+1, k)*(a.hi-a.lo)));
      const around = Array.from({length:300}, (_, n) => axes.map((a, k) => Math.min(a.hi, Math.max(a.lo, a.goal + (spread(n+1, k)-.5)*70))));
      const tries = [...anywhere, ...around], played = await page.evaluate(([id, axes, tries]) => {
        loadMission(MISSIONS.findIndex(m => m.id === id), true);
        const m = MISSIONS[missionIdx];
        return tries.map(values => {
          axes.forEach((a, k) => { sim[a.list][a.idx][a.axis] = values[k]; });
          const {matched, reason} = evaluateGoal();
          return {ok:m.dualTime ? [m.amHour, m.pmHour].flatMap(hour => gardenAt(hour).matched) : matched, swapped:reason === "rgb_swapped"};
        });
      }, [stage.id, axes, tries]);
      const mine = tries.map(values => ready(stage, place(values))), differ = mine.findIndex((m, n) => String(m) !== String(played[n].ok));
      check(differ < 0, nr+"gra ocenia "+played[differ]?.ok+", a model "+mine[differ]+" przy "+tries[differ]?.map(Math.round));
      check(!tries.some((values, n) => played[n].swapped && stage.targets.every(t => shade(place(values), t) === t.color)), nr+"gra mówi o zamianie kolorów, choć są dobre");
      const wins = list => list.filter(m => m.every(Boolean)).length;
      check(wins(mine.slice(500)) && (mine[0].length < 2 || mine.some(m => m.includes(true) && m.includes(false))), nr+"próby nie objęły trafień");
      const luck = wins(mine.slice(0, 500));
      check(luck <= 20, nr+"ustawienie na chybił trafił wygrywa "+luck+" razy na 500");
      const corners = axes.reduce((all, a) => all.flatMap(v => [a.lo, (a.lo+a.hi)/2, a.hi].map(x => [...v, x])), [[]]);
      check(!wins(corners.map(values => ready(stage, place(values)))), nr+"wygrywa wszystko na maksa");
    }
  });

  // Światło na płótnie: im dalej od niego pacynka, tym szerszy półcień. Między barwnymi latarkami półcień jest barwny.
  const light = () => visit("półcień", OLD, [411, 840], async ({page}) => {
    // Kolumna pikseli w poprzek dolnego brzegu cienia domku, z dala od okna.
    const border = async (x, colors) => {
      const house = {shape:"house", x, y:172, h:40}, lamps = colors.map((color, i) => ({color, x:86, y:i ? 244 : 172}));
      const [top, bottom] = edges(lamps[0], house);
      return page.evaluate(([house, lamps, side, bottom]) => {
        Object.assign(sim, {rgbMode:lamps.length > 1, puppets:[house], lamps, targets:[], trace:[]});
        drawScene(5);
        const column = [];
        for (let y = offY + (bottom-22)*scale; y < offY + (bottom+22)*scale; y++) column.push([...ctx.getImageData(offX + side*scale, y, 1, 1).data]);
        return column;
      }, [house, lamps, 497 - .26*.68*(bottom-top), bottom]);
    };
    const between = (column, channel) => {
      const level = column.map(rgb => rgb[channel]), lo = Math.min(...level), hi = Math.max(...level);
      return level.filter(v => v > lo + .1*(hi-lo) && v < hi - .1*(hi-lo)).length;
    };
    const near = between(await border(400, ["warm"]), 0), far = between(await border(250, ["warm"]), 0);
    // Soczewka o promieniu 9 rozmywa brzeg o 18·(powiększenie−1). Między 10 a 90% jasności leży 69% tego pasa.
    const wide = x => .69*18*((470-86)/(x-86) - 1)*411/560;
    check(Math.abs(far - wide(250)) < 3 && Math.abs(near - wide(400)) < 2 && far > 3*near, "półcień ma "+near+" px blisko płótna i "+far+" px daleko zamiast "+wide(400).toFixed(1)+" i "+wide(250).toFixed(1));
    const colors = await border(250, ["red", "blue"]);
    check(colors[0][0] < 60 && colors.at(-1)[0] > 200 && colors.every(([, g, b]) => b > 165 && g < 95) && between(colors, 0) > 6,
      "w cieniu czerwonej latarki brzeg nie przechodzi z niebieskiego w fiolet: "+colors.filter((_, i) => i % 5 === 0).join(" | "));
  });

  // Podpowiedzi: najpierw jedno miejsce, potem wszystkie, nigdy ruch za dziecko. Limit przeżywa „od nowa” i wyjście z gry.
  async function hints() {
    const stage = stages.reduce((a, b) => b.hint.length > a.hint.length ? b : a), spent = page => page.getAttribute("#btnHint", "aria-disabled");
    let left;
    await visit("podpowiedzi", OLD, [360, 740], async ({page, pick, now, saved, events}) => {
      const rings = () => page.evaluate(() => {
        const draw = drawHintRing;
        let count = 0;
        drawHintRing = () => { count++; };
        drawScene(5);
        drawHintRing = draw;
        return count;
      });
      await pick(stage.id);
      const before = JSON.stringify(await now()), seen = [await rings()];
      for (let i = 0; i < 3; i++) { await page.tap("#btnHint", {force:true}); seen.push(await rings()); }
      check(String(seen.slice(0, 3)) === "0,1,"+stage.hint.length, "żarówka pokazuje kolejno miejsc: "+seen);
      check(JSON.stringify(await now()) === before, "podpowiedź coś przesunęła");
      check(events.actions.filter(a => a.action === "hint").length === 2 && events.actions.some(a => a.action === "hint_blocked"), "trzecia podpowiedź nie jest zablokowana");
      await page.tap("#btnReset");
      check(await spent(page) === "true", "„od nowa” odnawia podpowiedzi");
      left = saved();
    });
    await visit("powrót do gry", left, [360, 740], async ({page, pick}) => {
      check(await page.evaluate(() => MISSIONS[missionIdx].id) === stage.id, "powrót gubi planszę");
      check(await spent(page) === "true", "wyjście z gry odnawia podpowiedzi");
      await pick(4);
      check(await spent(page) === "true", "wyjście z gry odnawia podpowiedzi dawnej planszy");
    });
  }

  // Lektor: cel rozdziału na dwóch planszach w wizycie, bez powtórki po „od nowa”. Nowy rozdział ma swój cel.
  const voice = () => visit("lektor", OLD, [411, 840], async ({page, pick, said, events}) => {
    for (const [goal, first, before] of [[BOTH, 15, 1], [COLORS, 23, 0], [DAY, 31, 0]]) {
      const heard = [said(goal)];
      for (const id of [first, first+1, first+2]) {
        await pick(id);
        await page.tap("#btnReset");
        heard.push(said(goal));
      }
      check(String(heard) === [before, before + (before ? 0 : 1), 2, 2].join(), "cel „"+goal+"” brzmi kolejno "+heard+" razy");
    }
    check(events.speaks.every(({text}) => text.split(" ").length <= 7), "lektor mówi coś poza krótkim celem");
  });

  // Ogród: dotknięcie Słońca przestawia porę, obrót telefonu niczego nie gubi, a przesunięty parasol trzeba sprawdzić od nowa o obu porach.
  const sun = () => visit("Słońce", OLD, [411, 840], async ({page, pick, now, move, tap, wait}) => {
    const stage = stages.find(m => m.dualTime), [first, second] = stage.hint;
    const sky = hour => page.evaluate(hour => [solarGeometry(hour).sunX, solarGeometry(hour).sunY], hour), slot = () => page.evaluate(() => sim.dualTimeSlot);
    await pick(stage.id);
    await tap(...await sky(stage.amHour), 9); // drżący palec
    check(await slot() === "pm", "dotknięcie Słońca nie przestawia pory dnia");
    await wait(900);
    const walked = await page.evaluate(() => sim.zones.map(z => placeAt(z, sim.sunHour)));
    check(String(walked) === String(stage.zones.map(z => z.pmX ?? z.x)), "po południu wędrowcy nie są na swoich miejscach: "+walked);
    await tap(...await sky(stage.amHour));
    check(await slot() === "am", "dotknięcie porannego miejsca Słońca nie cofa pory dnia");
    await wait(900);

    await move(first);
    const before = JSON.stringify((await now()).blockers);
    await page.setViewportSize({width:840, height:385});
    // Zmiana rozmiaru czyści płótno. Zegar stoi, więc widać, czy gra maluje je od razu, czy zostawia pustą klatkę.
    check(await page.evaluate(() => new Promise(done => new ResizeObserver(() => {
      if (innerWidth > innerHeight) done(ctx.getImageData(canvas.width/2, canvas.height/2, 1, 1).data[3] > 0);
    }).observe(canvas))), "zmiana rozmiaru gasi scenę");
    await wait(300);
    check(JSON.stringify((await now()).blockers) === before && (await now()).id === stage.id, "obrót telefonu zmienił planszę");
    await tap(...await sky(stage.pmHour));
    await wait(900);
    await move(second);
    await wait(900);
    check(!(await now()).won, "wygrana po południu bez sprawdzenia poranka");
    await tap(...await sky(stage.amHour));
    await wait(400);
    check(!(await now()).won, "wygrana, zanim Słońce dojechało");
    await wait(1300);
    check((await now()).won, "oba parasole stoją dobrze, a wygranej nie ma");
  });

  const visits = [part("dwie pacynki", BOTH, 15, [411, 840]), part("dwie barwy", COLORS, 23, [360, 740]), part("dwie pory dnia", DAY, 31, [840, 385]), rules, light, hints, voice, sun];
  await Promise.all(Array.from({length:3}, async () => { for (let play; (play = visits.shift());) await play(); }));
  assert(!wrong.length, "Teatr cieni, nowe plansze:\n  "+wrong.join("\n  "));
  return "plansze 15–38 dotykiem, dawny zapis, model cienia i Słońca, ślepe strategie";
}
