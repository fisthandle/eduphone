// Zmiana zadania jest wyborem dziecka. Nie jest odpowiedzią na poprzednie zadanie.
export async function switchFlow(browser, {attachKidsEnv, startGame, assert}) {
  const cases = [
    ["piaskownica-materialow", "#levels", "#pickerOverlay .grid", p => p.mouse.click(111, 215)],
    ["fabryka-pogody", "#btnLevels", "#pickerGrid", p => p.mouse.click(120, 98)],
    ["krojownia-ulamki", "#btnLevels", "#levels", async p => {
      await p.mouse.move(205, 164);
      await p.mouse.down();
      await p.mouse.move(205, 368, {steps: 10});
      await p.mouse.up();
    }],
    ["przeprawa-rzeka", "#lvlLabel", "#lvlPickerGrid", async p => {
      await p.mouse.click(61, 366);
      await p.waitForFunction(() => !jump);
      await p.click("#go");
      await p.waitForFunction(() => moves === 1 && !trip && !jump);
    }],
    // Na pierwszych planszach jedna zmiana od razu zaczyna próbę, więc ruch robimy na misji z dwiema.
    ["cialo-i-roslina", "#btnLevels", "#grid", async p => {
      await p.click("#btnLevels");
      await p.click('#grid [data-level="1"]');
      await p.waitForFunction(() => scale > 0 && ox > 0);
      const xy = await p.evaluate(() => {
        const [,x,y] = targets().find(([key]) => key === "drink");
        const r = canvas.getBoundingClientRect();
        return [r.left + ox + x * scale, r.top + oy + y * scale];
      });
      await p.mouse.click(...xy);
    }],
    ["elektromagnes-zlomowisko", "#levels", "#grid", p => p.click("#scene")],
    ["popraw-misia", "#levels", "#grid", async p => {
      await p.locator("#targets button").first().click();
      await p.locator("#tray button").filter({hasText: "3"}).click();
    }],
    ["akademia-detektywa", "#lvlLabel", "#levels", p => p.locator("#board button").first().click()],
  ];
  const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
  const bad = [];
  try {
    ctx.setDefaultTimeout(4000);
    for (const [id, picker, grid, move] of cases) {
      const page = await ctx.newPage();
      const {events} = await attachKidsEnv(page);
      await page.goto("https://kids.local/" + id + "/index.html");
      await startGame(page);
      try {
        await move(page);
        assert(await page.evaluate(() => (typeof moves === "number" ? moves : s.moves) > 0),
          "Gra nie przyjęła ruchu");
        assert(events.levels.length === 0, "Ruch zakończył zadanie");
        await page.click(picker);
        // Lista piaskownicy idzie trasą, więc miejsce planszy 2 podaje gra.
        const second = id === "piaskownica-materialow" ? await page.evaluate(() => PATH.indexOf(2)) : 1;
        await page.locator(grid + " button").nth(second).click();
        const starts = events.actions.filter(a => a.action === "level_start");
        const {level, step = level} = JSON.parse(starts.at(-1).detail); // gdy trasa nie idzie po numerach, liczy się miejsce
        assert(step === second+1, "Gra nie otworzyła wybranej planszy");
        if (events.levels.length) bad.push(id + " (zmiana)");
        if (id === "piaskownica-materialow") {
          await page.mouse.click(112, 220);
          assert(await page.evaluate(() => moves > 0), "Brak ruchu przed wyjściem");
          const before = events.levels.length;
          await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
          assert(events.actions.some(a => a.action === "exit"), "Gra nie odnotowała wyjścia");
          if (events.levels.length !== before) bad.push(id + " (wyjście)");
        }
        assert(!events.pageErrors.length, events.pageErrors.join(" "));
      } catch (error) {
        bad.push(id + " " + error.message);
      } finally {
        await page.close();
      }
    }
    assert(!bad.length, "Problem przy zmianie planszy: " + bad.join(", "));
    return cases.length + " gier, ruch i wybór kolejnego zadania bez dopisywania porażki";
  } finally {
    await ctx.close();
  }
}
