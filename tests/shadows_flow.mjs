// Jedynymi źródłami na scenie są czerwone i niebieskie światło.
export async function shadowsFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({ viewport: { width: 411, height: 840 } });
  try {
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page);
    await page.goto("https://kids.local/teatr-cieni/index.html");
    await startGame(page);
    await page.click("#btnLevels");
    await page.locator("#pickerGrid button").nth(5).click();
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
    await page.locator("#pickerGrid button").nth(13).click();
    await page.locator("#ctxBar button").nth(3).click();
    // Dwie pacynki. Przez okienko rakiety nadal wpada niebieskie światło.
    const lab = await screen([60, 192, 218, 263]);
    assert(red(lab[0]) && blue(lab[1]) && dark(lab[2]) && blue(lab[3]), "Cienie dwóch pacynek: " + JSON.stringify(lab));
    await drag(94, 120, 192, 148);
    await drag(250, 148, 148, 148);
    const behind = await screen([110, 135]);
    assert(behind.every(magenta), "Pacynka za latarką nie powinna zasłaniać światła: " + JSON.stringify(behind));
    assert(events.levels.length === 1, "Swobodna zabawa nie przyznaje zaliczenia");

    const pick = async n => {
      await page.click("#btnLevels");
      await page.locator("#pickerGrid button").nth(n - 1).click();
    };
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
    return "L1–13, kolory cieni, ogród, zegar słoneczny, fazy Księżyca i teatr swobodny";
  } finally {
    await ctx.close();
  }
}
