// Teatr cieni: łagodna trasa, dawny zapis, lista plansz, a na końcu światło na płótnie. Palcem przechodzi trasę `stage_flow.mjs`.
import {gentleCurve} from "./curve.mjs";
import {axes, begin, goals, put, ready, spread} from "./stage_flow.mjs";

// Udział wygrywających ustawień. Próby są równo rozsypane, więc wynik jest zawsze ten sam. Oś `still` stoi tak jak na starcie.
function odds(board, goal, {still, hits = 60, limit = 2e5} = {}) {
  const now = begin(board), free = axes(board).filter((_, i) => i !== still);
  let won = 0, n = 0;
  while (won < hits && n < (free.length ? limit : 1)) {
    n++;
    free.forEach((axis, k) => put(now, axis, axis.lo + spread(n, k)*(axis.hi-axis.lo)));
    won += ready(board, now, goal).every(Boolean);
  }
  return won/n;
}
// Średnio co które ustawienie na chybił trafił wygrywa. Kolejne cele zegara i Księżyca się sumują.
const measured = new Map();
function effort(board) {
  if (!measured.has(board)) measured.set(board, goals(board).reduce((sum, goal) => sum + 1/odds(board, goal), 0));
  return measured.get(board);
}
// Co trzeba umieć: ruchy, bez których nie ma rozwiązania, i to, co stoi na scenie. Druga pacynka albo latarka zmienia też
// cień tej pierwszej, więc jest nową rzeczą. Drugi parasol to ten sam gest jeszcze raz.
const MOVES = {lamps:{x:"latarka ↔", y:"latarka ↕"}, puppets:{x:"pacynka ↔", y:"pacynka ↕"}};
function uses(board) {
  const {lamps = [], puppets = [], targets = [], blockers = [], zones = []} = board;
  const moves = axes(board).map(({list, axis}, still) => MOVES[list] && !odds(board, 0, {still, hits:1, limit:2000 + 8*effort(board)}) && MOVES[list][axis]);
  return [...new Set(moves), puppets.length > 1 && "dwie pacynki", lamps.length > 1 && "dwie latarki", board.rgbMode && "kolory", targets.some(t => t.color === "black") && "czarny cień",
    board.sunDrag && !board.sundial && "Słońce", board.sundial && "zegar słoneczny", board.chapter === "space" && "Księżyc", blockers.some(b => b.drag) && "parasol",
    zones.some(z => !z.wantShade) && "kwiaty", board.dualTime && "dwie pory dnia", zones.some(z => z.pmX !== undefined) && "wędrowiec"];
}
// Gracz na ślepo: osiem odłożeń to jedno podejście, tak jak liczy je gra. Rzuca losową rzecz w losowe miejsce
// albo przesuwa jedną po kolei od brzegu do brzegu.
function blindWin(board, roll, inOrder) {
  const now = begin(board), all = axes(board), pick = () => all[Math.floor(roll()*all.length)];
  const lane = pick(), shift = roll(), back = roll() < .5;
  for (let move = 0, goal = 0; move < 8; move++) {
    if (inOrder) put(now, lane, lane.lo + ((back ? 7-move : move)+shift)/8*(lane.hi-lane.lo));
    else {
      const {list, idx} = pick();
      for (const axis of all) if (axis.list === list && axis.idx === idx) put(now, axis, axis.lo + roll()*(axis.hi-axis.lo));
    }
    if (ready(board, now, goal).every(Boolean) && ++goal === goals(board).length) return true;
  }
  return false;
}

export async function shadowsFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function open(state, [width, height] = [411, 840]) {
    const ctx = await browser.newContext({viewport:{width, height}, hasTouch:true, isMobile:true}), page = await ctx.newPage();
    const {events, persistedState} = await attachKidsEnv(page, {stateBox:{raw:JSON.stringify(state)}});
    await page.goto("https://kids.local/teatr-cieni/index.html");
    await startGame(page);
    return {ctx, page, events, saved:() => JSON.parse(persistedState.raw)};
  }
  // Zapis sprzed tej trasy, ze środka dawnej kolejności.
  const OLD = {missionIdx:16, done:[1,2,3,4,5,6,15,16,31], hints:{4:2, 17:1}, hintsAtWin:{4:2}, lang:"pl", courseSig:"37:stary"};
  let icons, chapters, route;
  const step = id => route.findIndex(m => m.id === id)+1, place = id => step(id)+"/"+route.length;

  // Dziecko niczego nie traci: zaliczenia i zużyte podpowiedzi zostają przy swoich planszach, a gra otwiera pierwszy brak na trasie.
  async function oldSave() {
    const {ctx, page, saved} = await open(OLD), hud = () => page.textContent("#btnLevels"), hint = () => page.textContent("#btnHint");
    const {missions, parts} = await page.evaluate(() => ({missions:MISSIONS, parts:CHAPTERS}));
    icons = parts.map(([icon]) => icon);
    chapters = parts.map(([, ids]) => ids.map(id => missions.find(m => m.id === id)));
    route = chapters.flat();
    assert(String(route.map(m => m.id).sort((a, b) => a-b)) === String(missions.filter(m => m.chapter !== "sandbox").map(m => m.id)), "Na trasie teatru brakuje planszy albo stoi dwa razy: "+route.map(m => m.id));
    const missing = route.find(m => !OLD.done.includes(m.id)).id;
    assert(await hud() === place(missing), "Dawny zapis teatru otwiera "+await hud()+" zamiast "+place(missing));
    await page.tap("#btnLevels");
    const list = await page.$$eval("#pickerGrid button", all => all.map(b => [b.classList.contains("done"), b.disabled]));
    assert(list.length === missions.length && !list.some(([, shut]) => shut), "Dawny zapis zamyka plansze teatru");
    assert(String(list.flatMap(([done], i) => done ? i+1 : [])) === String(OLD.done.map(step).sort((a, b) => a-b)), "Zaliczenia teatru są przy złych planszach");
    for (const [id, left] of [[4, "💡"], [17, "💡1"], [5, "💡2"]]) {
      await page.locator("#pickerGrid button").nth(step(id)-1).tap();
      assert(await hud() === place(id) && await hint() === left, "Plansza "+id+" teatru ma "+await hud()+" i "+await hint()+" zamiast "+place(id)+" i "+left);
      await page.tap("#btnLevels");
    }
    const {done, hints, missionIdx} = saved();
    assert(String(done.sort((a, b) => a-b)) === String(OLD.done) && String(Object.entries(hints)) === "4,2,17,1" && missionIdx === 4, "Dawny zapis teatru się zmienił: "+JSON.stringify(saved()));
    await ctx.close();
  }

  // Rozdział wprowadza jedną rzecz, a następna plansza jest w nim najwyżej około czterech razy trudniejsza do trafienia.
  function curve() {
    gentleCurve(assert, "Teatr cieni", chapters, {uses, effort, fewer:{"pacynka ↕":2, "latarka ↔":2, "latarka ↕":2, parasol:2, kwiaty:2, "dwie pory dnia":2}});
    for (const boards of chapters) boards.reduce((before, board) => {
      const jump = effort(board)/effort(before);
      assert(jump < 4.4, "Teatr cieni, krok "+step(board.id)+": trafić jest "+jump.toFixed(1)+" razy trudniej niż na poprzedniej planszy");
      return board;
    });
    // Rozgrzewkę da się przejść na ślepo, więc nie jest oceniana. Na pozostałych planszach ślepi gracze przegrywają.
    let seed = 5;
    const roll = () => (seed = seed*16807 % 2147483647)/2147483647, scored = route.filter(m => !m.practice);
    for (const board of scored) {
      for (const inOrder of [false, true]) {
        const won = Array.from({length:1000}, () => blindWin(board, roll, inOrder)).filter(Boolean).length;
        assert(won < 300, "Teatr cieni, krok "+step(board.id)+": przesuwanie "+(inOrder ? "po kolei" : "na chybił trafił")+" wygrywa "+won+" z 1000 podejść");
      }
      // Wszystko na raz do oporu albo na środek. Na planszach 5 i 6 dwie latarki właśnie mają się rozjechać do krańców.
      const far = axes(board).reduce((all, {lo, hi}) => all.flatMap(place => [lo, (lo+hi)/2, hi].map(at => [...place, at])), [[]]).filter(place => {
        const now = begin(board);
        axes(board).forEach((axis, k) => put(now, axis, place[k]));
        return goals(board).every(goal => ready(board, now, goal).every(Boolean));
      });
      assert(!far.length || [5, 6].includes(board.id), "Teatr cieni, krok "+step(board.id)+": wygrywa wszystko przesunięte do oporu");
    }
    assert(scored.length > route.length/2, "Teatr cieni: na ślepo da się przejść połowę trasy, oceniane są tylko "+scored.length+" z "+route.length);
  }

  // Lista idzie rozdziałami. Każdą planszę da się wybrać palcem, a zamknięcie jest zawsze pod ręką.
  async function list(size) {
    const {ctx, page} = await open(OLD, size), name = "Lista teatru "+size.join("×")+": ";
    await page.tap("#btnLevels");
    const {rows, bad} = await page.evaluate(() => {
      const over = (el, r = el.getBoundingClientRect()) => [[.1, .1], [.5, .5], [.9, .9]].every(([x, y]) => el.contains(document.elementFromPoint(r.x+r.width*x, r.y+r.height*y)));
      const bad = [...document.querySelectorAll("#pickerGrid button")].filter(b => {
        b.scrollIntoView({block:"nearest"});
        const r = b.getBoundingClientRect();
        return r.width < 44 || r.height < 44 || r.x < 68 && r.y < 56 || !over(b) || !over(btnPickerClose);
      });
      return {bad:bad.map(b => b.textContent), rows:[...document.querySelectorAll(".p-part")].map(row => row.textContent)};
    });
    const planned = chapters.map((boards, i) => icons[i]+boards.map(m => m.icon+" "+step(m.id)).join(""));
    assert(rows.slice(0, -1).join() === planned.join() && !/\d/.test(rows.at(-1)), name+"rozdziały nie idą po trasie: "+rows.join(" | "));
    assert(!bad.length, name+"nie da się wygodnie dotknąć "+bad.join(", "));
    await page.evaluate(() => { pickerGrid.scrollTop = 0; });
    const area = await page.locator("#pickerGrid").boundingBox(), finger = await ctx.newCDPSession(page), x = area.x+area.width/2, y = area.y+area.height/2;
    for (const dy of [0, 30, 60, 90]) {
      await finger.send("Input.dispatchTouchEvent", {type:dy ? "touchMove" : "touchStart", touchPoints:[{x, y:y-dy}]});
      await page.waitForTimeout(60); // powoli, bo rozpędzoną listę następne dotknięcie tylko zatrzymuje
    }
    await finger.send("Input.dispatchTouchEvent", {type:"touchEnd", touchPoints:[]});
    await page.waitForFunction(() => pickerGrid.scrollTop > 40).catch(() => assert(false, name+"nie przewija się palcem"));
    await page.tap("#btnPickerClose");
    assert(!await page.isVisible("#pickerGrid"), name+"nie zamyka się");
    await ctx.close();
  }

  await oldSave();
  curve();
  for (const size of [[411, 840], [360, 740], [840, 385]]) await list(size);

  // Jedynymi źródłami na scenie są czerwone i niebieskie światło.
  const ctx = await browser.newContext({ viewport: { width: 411, height: 840 } });
  try {
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page);
    await page.goto("https://kids.local/teatr-cieni/index.html");
    await startGame(page);
    const pick = async id => {
      await page.click("#btnLevels");
      await page.locator("#pickerGrid button").nth(step(id) - 1).click();
    };
    await pick(6);
    const drag = async (x, y, x2, y2) => {
      const r = await page.locator("#scene").boundingBox();
      const scale = Math.min(r.width / 560, r.height / 340);
      const move = (a, b) => page.mouse.move(r.x + r.width / 2 + (a - 280) * scale, r.y + r.height / 2 + (b - 170) * scale);
      await move(x, y);
      await page.mouse.down();
      await move(x2, y2);
      await page.mouse.up();
    };
    // Odczyt pikseli po narysowaniu kolejnej klatki, z dala od obrysu celu.
    const screen = (rows = [78, 172, 247]) => page.evaluate(async rows => {
      await new Promise(requestAnimationFrame);
      const c = document.querySelector("#scene");
      const scale = Math.min(c.width / 560, c.height / 340);
      return rows.map(y => Array.from(c.getContext("2d").getImageData(
        c.width / 2 + 217 * scale, c.height / 2 + (y - 170) * scale, 1, 1
      ).data).slice(0, 3));
    }, rows);
    const dark = rgb => Math.max(...rgb) < 70;
    const red = ([r, g, b]) => r > 165 && g < 95 && b < 95;
    const blue = ([r, g, b]) => b > 165 && g < 95 && r < 95;
    const magenta = ([r, g, b]) => r > 165 && b > 165 && g < 95;
    const start = await screen();
    assert(dark(start[1]) && magenta(start[0]), "Oba światła powinny dać magentę, oba zasłonięte ciemność: " + JSON.stringify(start));
    await drag(105, 142, 95, 84);
    await drag(105, 202, 95, 260);
    const wrong = await screen();
    assert(red(wrong[0]) && magenta(wrong[1]) && blue(wrong[2]), "Nieprawidłowe cienie: " + JSON.stringify(wrong));
    await page.waitForTimeout(800); // Dłużej niż 650 ms wymagane do zaliczenia.
    assert(!events.levels.length && await page.locator("#statusChip.warn").isVisible(), "Odwrócone kolory powinny wymagać poprawki");
    await drag(95, 84, 113, 253);
    await drag(95, 260, 95, 84);
    await page.waitForFunction(() => document.querySelector("#statusChip").textContent.includes("Idealnie"), null, {timeout: 3500});
    const result = await screen();
    assert(blue(result[0]) && magenta(result[1]) && red(result[2]), "Cienie po zamianie lamp: " + JSON.stringify(result));
    assert(events.levels.length === 1 && events.levels[0].level === 6 && events.levels[0].success && events.levels[0].mistakes > 0, "Brak udanej korekty L6");
    assert(events.speaks.length === 3 && events.speaks.every(({text}) => text.split(/\s+/).length <= 7)
      && events.speaks[2].text === "Cienie zamieniły się miejscami.",
      "Lektor powinien odczytać tylko krótkie cele L1 i L6 oraz uwagę o zamianie");

    await page.click("#btnLevels");
    await page.locator("#pickerGrid button").last().click();
    await page.locator("#ctxBar button").nth(3).click();
    // Dwie pacynki. Przez okienko rakiety nadal wpada niebieskie światło.
    const lab = await screen([60, 192, 218, 263]);
    assert(red(lab[0]) && blue(lab[1]) && dark(lab[2]) && blue(lab[3]), "Cienie dwóch pacynek: " + JSON.stringify(lab));
    await drag(94, 120, 192, 148);
    await drag(250, 148, 148, 148);
    const behind = await screen([110, 135]);
    assert(behind.every(magenta), "Pacynka za latarką nie powinna zasłaniać światła: " + JSON.stringify(behind));
    assert(events.levels.length === 1, "Swobodna zabawa nie przyznaje zaliczenia");

    const solved = async n => {
      await page.waitForFunction(() => missionDone, null, {timeout: 3000});
      assert(events.levels.at(-1)?.level === n && events.levels.at(-1).success, "Nie zaliczono misji L" + n);
    };
    // Najpierw zmiana wielkości i położenia. Potem dwa obiekty i dwa źródła.
    for (const [level, moves] of [
      [1, [[372, 172, 188, 172]]],
      [2, [[125, 112, 96, 244]]],
      [3, [[175, 172, 393, 172]]],
      [4, [[365, 240, 270, 202], [388, 96, 266, 141]]],
      [5, [[105, 144, 95, 83], [105, 200, 95, 261]]],
    ]) {
      await pick(level);
      assert(!await page.evaluate(() => evaluateGoal().ok), "Cel spełniony na starcie L" + level);
      for (const move of moves) await drag(...move);
      await solved(level);
    }

    // Najpierw porównanie przed/po. Wcześniejsze zajrzenie do innej pory
    // nie sprawdza cienia w nowym położeniu drzewa.
    await pick(10);
    assert(!await page.locator("#btnNext").isVisible(), "Dalej nie powinno konkurować z doświadczeniem");
    await page.click("#btnSlotPm");
    await page.click("#btnSlotAm");
    await drag(132, 224, 280, 224);
    await page.waitForTimeout(1000);
    assert(!await page.evaluate(() => missionDone), "Drzewo zaliczone bez sprawdzenia popołudnia");
    await page.click("#btnSlotPm");
    await solved(10);
    assert(await page.locator("#btnNext").isVisible(), "Po sprawdzeniu obu pór dnia można iść dalej");

    const sunTo = async hour => {
      const [from, to] = await page.evaluate(h => [solarGeometry(sim.sunHour), solarGeometry(h)], hour);
      await drag(from.sunX, from.sunY, to.sunX, to.sunY);
    };
    await pick(7);
    const angles = await page.evaluate(() => [solarGeometry(7).alphaDeg, solarGeometry(12).alphaDeg,
      blockerShadowInterval(sim.blockers[0], 9).dx, blockerShadowInterval(sim.blockers[0], 15).dx]);
    assert(Math.abs(angles[0] - 27.36) < 0.1 && Math.abs(angles[1] - 61.44) < 0.1
      && Math.abs(angles[2] - 87.37) < 0.1 && Math.abs(angles[2] + angles[3]) < 0.1,
      "Niespójne cienie rano i po południu " + angles);
    await sunTo(7.5);
    await solved(7);
    await pick(8);
    await drag(425, 220, 190, 220);
    await solved(8);
    await pick(9);
    // Dwa parasole obok siebie: palec bierze ten, którego dotyka.
    const umbrellas = () => page.evaluate(() => sim.blockers.map(b => Math.round(b.x)));
    await drag(342, 220, 288, 220);
    const near = await umbrellas();
    await drag(228, 220, 164, 220);
    const apart = await umbrellas();
    assert(near[1] < 300 && apart[0] < 180 && apart[1] === near[1], "Palec złapał sąsiedni parasol: " + near + " → " + apart);
    await drag(288, 220, 460, 220);
    await solved(9);
    await pick(11);
    assert(!await page.locator("#ctxBar button").count(), "Podziałka czasu udaje przyciski");
    const labels = await page.evaluate(async () => {
      const shown = new Set();
      const original = ctx.fillText;
      ctx.fillText = function (text, ...args) {
        shown.add(String(text));
        return original.call(this, text, ...args);
      };
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      ctx.fillText = original;
      return [...shown];
    });
    assert(labels.includes("11") && !labels.some(t => /^\d+:\d\d$/.test(t)),
      "Zegar powinien mieć podziałkę, bez cyfrowej odpowiedzi");
    await sunTo(9);
    await page.waitForFunction(() => sim.sundialStep === 1, null, {timeout: 3000});
    await sunTo(16);
    await page.waitForTimeout(750);
    assert(await page.evaluate(() => sim.sundialStep === 1 && !missionDone), "Zegar pominął południe");
    await sunTo(12);
    await page.waitForFunction(() => sim.sundialStep === 2, null, {timeout: 3000});
    await sunTo(16);
    await solved(11);
    // Ruch na orbicie i kontrola obu połówek tarczy widzianej z Ziemi.
    const moonTo = async (x, y, expected) => {
      const origin = await page.evaluate(() => [
        EARTH_X + MOON_ORBIT_R * Math.cos(sim.moonAngle),
        EARTH_Y + MOON_ORBIT_R * Math.sin(sim.moonAngle),
      ]);
      await drag(...origin, x, y);
      const light = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const k = Math.min(canvas.width / 560, canvas.height / 340);
        const cy = canvas.height / 2 + (INSET_Y - 12 - 170) * k;
        return [-24, 24].map(offset => {
          const cx = canvas.width / 2 + (INSET_X + offset - 280) * k;
          return ctx.getImageData(cx, cy, 1, 1).data[0] > 120 ? 1 : 0;
        }).join("");
      });
      assert(light === expected, "Niewłaściwa faza widziana z Ziemi " + light + " zamiast " + expected);
    };
    await pick(12);
    await moonTo(328, 172, "11");
    await page.waitForFunction(() => sim.phaseStep === 1, null, {timeout: 3000});
    await moonTo(104, 172, "00");
    await solved(12);
    await pick(13);
    await moonTo(216, 284, "01");
    await page.waitForFunction(() => sim.phaseStep === 1, null, {timeout: 3000});
    await moonTo(216, 60, "10");
    await solved(13);
    assert(new Set(events.levels.filter(e => e.success).map(e => e.level)).size === 13,
      "Brakuje ukończonej misji teatru, ogrodu lub Księżyca");
    assert(!events.pageErrors.length, events.pageErrors.join(" "));
    return route.length+" plansz w "+chapters.length+" rozdziałach, dawny zapis, lista, kolory cieni, zegar słoneczny, fazy Księżyca i teatr swobodny";
  } finally {
    await ctx.close();
  }
}
