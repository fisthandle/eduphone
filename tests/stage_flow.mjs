// Teatr cieni: cała trasa prawdziwym palcem. Cienie, Słońce i Księżyc liczy własny model, nie gra.
// Zegar przeglądarki jest sztuczny, więc test nie ściga się z laptopem.
// Najdawniejszy zapis: trzynaście zaliczonych plansz i swobodny teatr, na planszy 4 obie podpowiedzi zużyte, na 9 jedna.
const OLD = {missionIdx:13, done:[1,2,3,4,5,6,7,8,9,10,11,12,13], hints:{4:2, 9:1}, hintsAtWin:{4:2, 9:1}, lang:"pl", courseSig:"13:1j3oms9"};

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
const PHASES = {full:0, new:Math.PI, first_quarter:Math.PI/2, last_quarter:-Math.PI/2};
// Zegar słoneczny i Księżyc mają kilka celów po kolei, reszta plansz jeden.
export const goals = stage => [...(stage.sundialTargets ?? stage.phaseTargets ?? [0]).keys()];
// Która ramka jest trafiona, a w ogrodzie: kto o której porze ma to, czego chce.
export function ready(stage, now, goal = 0) {
  if (stage.chapter === "theater") return stage.targets.map(t => {
    const cast = casts(now), good = cast.filter(c => fits(c, t));
    const alien = cast.some(c => !good.includes(c) && c.e[1] > t.top+t.tol && c.e[0] < t.bot-t.tol);
    // Rozsunięte cienie dwóch latarek mają barwne brzegi, więc nie są czarne.
    const rim = Math.max(...good.flatMap(a => good.flatMap(b => a.e.map((v, i) => Math.abs(v-b.e[i])))));
    return good.length > 0 && !alien && (!stage.rgbMode || shade(now, t) === t.color) && !(t.color === "black" && rim > 12);
  });
  if (stage.sundial) return [Math.abs(now.sunHour - stage.sundialTargets[goal]) <= .35];
  if (stage.chapter === "space") return [Math.cos(now.moonAngle - PHASES[stage.phaseTargets[goal]]) >= Math.cos(.34)];
  return (stage.dualTime ? [stage.amHour, stage.pmHour] : [now.sunHour]).flatMap((hour, late) => stage.zones.map(z => {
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
// Wszystko, co na planszy da się ruszyć, i w jakim zakresie.
export const axes = stage => [
  ...["lamps", "puppets", "blockers"].flatMap(list => (stage[list] || []).flatMap((o, idx) => ["X", "Y"].filter(side => o["drag"+side] || o.drag && side === "X")
    .map(side => ({list, idx, axis:side.toLowerCase(), lo:o["min"+side], hi:o["max"+side]})))),
  ...stage.sunDrag ? [{axis:"sunHour", lo:7, hi:17}] : [],
  ...stage.chapter === "space" ? [{axis:"moonAngle", lo:-Math.PI, hi:Math.PI}] : []
];
export const begin = stage => ({...structuredClone(stage), sunHour:stage.sunHourInit, moonAngle:stage.moonInit});
export const put = (now, {list, idx, axis}, value) => { (list ? now[list][idx] : now)[axis] = value; };
// Równo rozsypane punkty zamiast losowych: ten sam wynik przy każdym uruchomieniu.
export const spread = (n, axis) => {
  let value = 0;
  for (let f = 1, base = [2, 3, 5, 7, 11][axis]; n; n = Math.floor(n/base)) value += n % base * (f /= base);
  return value;
};
// Droga do wygranej: ruchy z podpowiedzi, a na zegarze i orbicie kolejne cele.
const moves = stage => stage.sundialTargets?.map(hour => ({kind:"sun", hour})) ?? stage.phaseTargets?.map(phase => ({kind:"moon", angle:PHASES[phase]})) ?? [stage.hint].flat();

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
      // Gdzie teraz leży rzecz i gdzie ma się znaleźć.
      const fromTo = step => page.evaluate(({kind, idx, x, y, hour, angle}) => {
        if (kind === "sun") return [sim.sunHour, hour].map(solarGeometry).map(({sunX, sunY}) => [sunX, sunY]);
        if (kind === "moon") return [sim.moonAngle, angle].map(a => [EARTH_X + Math.cos(a)*MOON_ORBIT_R, EARTH_Y + Math.sin(a)*MOON_ORBIT_R]);
        const o = sim[kind+"s"][idx], high = o.y ?? GROUND_Y - o.h*.65;
        return [[o.x, high], [x, o.y === undefined ? high : y]];
      }, step);
      const game = {
        page, events, wait,
        saved:() => JSON.parse(persistedState.raw),
        said:text => events.speaks.filter(s => s.text === text).length,
        now:() => page.evaluate(() => ({id:MISSIONS[missionIdx].id, place:btnLevels.textContent, won:missionDone, ok:evaluateGoal().ok,
          lamps:sim.lamps, puppets:sim.puppets, blockers:sim.blockers, sunHour:sim.sunHour, moonAngle:sim.moonAngle})),
        async pick(id) {
          await page.tap("#btnLevels");
          await page.locator("#pickerGrid button").nth(route.findIndex(m => m.id === id)).tap();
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
        async move(step) {
          const [from, to] = await fromTo(step), [a, b] = await onScreen(...from), [c, d] = await onScreen(...to);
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

  // Najdawniejszy zapis: nic nie ginie, a gra sama otwiera pierwszy brak na trasie.
  let route = [], stages = [];
  await visit("dawny zapis", OLD, [411, 840], async ({page, now, saved, events}) => {
    const missions = await page.evaluate(() => MISSIONS), order = await page.evaluate(() => PATH);
    route = order.map(id => missions.find(m => m.id === id));
    stages = missions.slice(14);
    check(missions.slice(0, 14).map(m => m.id+m.chapter[0]).join() === "1t,2t,3t,4t,5t,6t,7g,8g,9g,10g,11g,12s,13s,14s" && stages.every((m, i) => m.id === i+15), "plansze zmieniły miejsce na liście: "+missions.map(m => m.id));
    const {done, hints, hintsAtWin} = saved(), missing = order.find(id => !OLD.done.includes(id));
    check(String(done) === String(OLD.done) && String(Object.entries(hints)) === "4,2,9,1" && String(Object.entries(hintsAtWin)) === "4,2,9,1", "dawny zapis stracił zaliczenia albo zużyte podpowiedzi: "+JSON.stringify(saved()));
    check((await now()).id === missing, "dawny zapis otwiera planszę "+(await now()).id+" zamiast "+missing);
    check(events.speaks.length === 1, "na wejściu lektor mówi: "+events.speaks.map(s => s.text).join(" "));
  });
  assert(!wrong.length, "Teatr cieni, dawny zapis:\n  "+wrong.join("\n  "));

  // Cała trasa prawdziwym dotykiem i przyciskiem „Dalej”, odcinkami w różnych rozmiarach ekranu.
  const leg = (from, to, size) => () => visit("kroki "+(from+1)+"–"+to, {...OLD, done:route.slice(0, from).map(m => m.id), courseSig:""}, size, async game => {
    const {page, events, now, move, wait, said} = game, boards = route.slice(from, to), texts = await page.evaluate(() => MISSIONS.map(m => LINES.pl[goalKey(m)]));
    for (const [i, stage] of boards.entries()) {
      const step = from+i+1, nr = "krok "+step+", plansza "+stage.id, first = await now();
      const begun = JSON.parse(events.actions.findLast(a => a.action === "level_start").detail);
      check(first.id === stage.id && begun.step === step && first.place === step+"/"+route.length, nr+": gra otworzyła planszę "+first.id+", rodzic widzi krok "+begun.step+", a dziecko "+first.place);
      check(begun.practice === !!stage.practice && begun.scored === !stage.practice, nr+": zła informacja o rozgrzewce");
      check(!ready(stage, first).every(Boolean), nr+": wygrana na starcie");
      // Na starcie w ramce leży najwyżej cień rzeczy, które stoją. Kwiaty mogą mieć Słońce, a przy dwóch porach dnia rano są w cieniu.
      check(!stage.targets?.some(t => casts(first).some(c => fits(c, t) && [c.lamp, c.p].some(o => o.dragX || o.dragY))), nr+": cień leży w ramce już na starcie");
      check(!stage.zones?.some((z, k, {length}) => ready(stage, first).some((ok, n) => ok && n % length === k && (z.wantShade || stage.dualTime && n < length))), nr+": w ogrodzie ktoś ma to, czego chce, już na starcie");
      check(!stages.includes(stage) || !crowded(first), nr+": dwie rzeczy stoją na jednym pręcie");
      for (const [k, way] of moves(stage).entries()) {
        check(!(await now()).won, nr+": wygrana przed ruchem "+(k+1));
        await move(way);
        if (way.kind === "sun" || way.kind === "moon") await wait(700);
      }
      if (stage.dualTime) {
        await wait(1000);
        check(!(await now()).won, nr+": wygrana bez sprawdzenia popołudnia");
        await page.tap("#btnSlotPm");
        await wait(800);
      }
      const end = await now();
      check(ready(stage, end, goals(stage).at(-1)).every(Boolean) && !(stages.includes(stage) && crowded(end)), nr+": rozwiązanie nie pasuje do własnego modelu");
      await wait(900);
      const last = events.levels.at(-1);
      check((await now()).won && last?.level === stage.id && last.success, nr+": rozwiązanie nie wygrywa");
      check(!stage.targets?.some(t => t.color === "black") || !(await page.textContent("#say")).includes("świeci"), nr+": gra mówi, że w czarnym cieniu świeci latarka");
      check(events.course?.join() === [step, route.length].join(), nr+": rodzic widzi "+events.course?.join(" z "));
      if (step < to || step === route.length) { await page.tap("#btnNext"); await wait(50); }
    }
    if (to === route.length) check(await page.evaluate(() => MISSIONS[missionIdx].chapter) === "sandbox" && !/\d/.test((await now()).place), "po ostatniej planszy trasy nie ma swobodnego teatru, tylko "+(await now()).place);
    // Ten sam cel brzmi w jednej wizycie najwyżej na dwóch planszach.
    for (const text of new Set(boards.map(m => texts[m.id-1]))) {
      const due = Math.min(2, boards.filter(m => texts[m.id-1] === text).length);
      check(said(text) === due, "kroki "+(from+1)+"–"+to+": „"+text+"” zabrzmiało "+said(text)+" razy zamiast "+due);
    }
  });

  // Reguły gry i własny model mają się zgadzać wszędzie. Bez rysowania, więc szybko.
  const rules = () => visit("reguły", OLD, [411, 840], async ({page}) => {
    for (const stage of route) for (const goal of goals(stage)) {
      const nr = "plansza "+stage.id+": ", list = axes(stage), way = moves(stage);
      const place = values => {
        const now = begin(stage);
        list.forEach((a, k) => put(now, a, values[k]));
        return now;
      };
      const aim = list.map(a => way[goal].hour ?? way[goal].angle ?? way.find(s => s.kind+"s" === a.list && s.idx === a.idx)?.[a.axis] ?? begin(stage)[a.list][a.idx][a.axis]);
      const anywhere = Array.from({length:500}, (_, n) => list.map((a, k) => a.lo + spread(n+1, k)*(a.hi-a.lo)));
      const around = Array.from({length:300}, (_, n) => list.map((a, k) => Math.min(a.hi, Math.max(a.lo, aim[k] + (spread(n+1, k)-.5)*(a.list ? 70 : (a.hi-a.lo)/6)))));
      const tries = [...anywhere, ...around], played = await page.evaluate(([id, list, tries, goal]) => {
        loadMission(MISSIONS.findIndex(m => m.id === id), true);
        const m = MISSIONS[missionIdx];
        sim.sundialStep = sim.phaseStep = goal;
        return tries.map(values => {
          list.forEach((a, k) => { (a.list ? sim[a.list][a.idx] : sim)[a.axis] = values[k]; });
          const {ok, matched = [ok], reason} = evaluateGoal();
          return {ok:m.dualTime ? [m.amHour, m.pmHour].flatMap(hour => gardenAt(hour).matched) : matched, swapped:reason === "rgb_swapped"};
        });
      }, [stage.id, list, tries, goal]);
      const mine = tries.map(values => ready(stage, place(values), goal)), differ = mine.findIndex((m, n) => String(m) !== String(played[n].ok));
      check(differ < 0, nr+"gra ocenia "+played[differ]?.ok+", a model "+mine[differ]+" przy "+tries[differ]?.map(v => Math.round(v*10)/10));
      check(!tries.some((values, n) => played[n].swapped && stage.targets.every(t => shade(place(values), t) === t.color)), nr+"gra mówi o zamianie kolorów, choć są dobre");
      check(mine.some(m => m.every(Boolean)) && (mine[0].length < 2 || mine.some(m => m.includes(true) && m.includes(false))), nr+"próby nie objęły trafień");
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
    const stage = route.reduce((a, b) => moves(b).length > moves(a).length ? b : a), spent = page => page.getAttribute("#btnHint", "aria-disabled");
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
    for (const key of ["both_intro", "m6_intro", "day_intro"]) {
      const goal = await page.evaluate(key => LINES.pl[key], key), heard = [said(goal)];
      for (const {id} of route.filter(m => m.goal === key).slice(0, 3)) {
        await pick(id);
        await page.tap("#btnReset");
        heard.push(said(goal));
      }
      check(String(heard) === "0,1,2,2", "cel „"+goal+"” brzmi kolejno "+heard+" razy");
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

  const visits = [leg(0, 15, [411, 840]), leg(15, 30, [360, 740]), leg(30, 45, [840, 385]), leg(45, route.length, [411, 840]), rules, light, hints, voice, sun];
  await Promise.all(Array.from({length:3}, async () => { for (let play; (play = visits.shift());) await play(); }));
  assert(!wrong.length, "Teatr cieni:\n  "+wrong.join("\n  "));
  return route.length+" plansz dotykiem, dawny zapis, model cienia, Słońca i Księżyca, podpowiedzi i lektor";
}
