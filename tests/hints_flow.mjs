// Po rozwiązaniu limit pozostaje zużyty. Kolejne samodzielne rozwiązanie ma już zero podpowiedzi.
export async function hintsFlow(browser, {attachKidsEnv, startGame, assert}) {
  // Pierwszy reset po prośbie o pomoc kończy próbę. Sam zapis wydanej wcześniej
  // żarówki nie oznacza jednak, że dziecko podjęło kolejną próbę.
  const failed = [];
  for (const id of ["wieza-rur", "klocki-mario", "przelewanie-butelek", "sudoku-mario",
    "przeprawa-rzeka", "warcaby-trener", "cztery-w-rzedzie"]) {
    const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
    try {
      const page = await ctx.newPage();
      const {events, persistedState} = await attachKidsEnv(page);
      await page.goto("https://kids.local/" + id + "/index.html");
      await startGame(page);
      const hint = page.locator("#hintBtn, #hint");
      const reset = page.locator("#resetBtn, #reset");
      await hint.click({timeout: 3000});
      await reset.click({timeout: 3000});
      assert(events.levels.length === 1 && !events.levels[0].success && events.levels[0].hints === 1,
        id + ": brak pierwszej próby z podpowiedzią");
      await reset.click({timeout: 3000});
      const reopened = await ctx.newPage();
      await attachKidsEnv(reopened, {stateBox: persistedState, events});
      await reopened.goto(page.url());
      await startGame(reopened);
      await reopened.locator("#resetBtn, #reset").click({timeout: 3000});
      if (events.levels.length !== 1) failed.push(id + " (" + events.levels.length + ")");
      await reopened.locator("#hintBtn, #hint").click({timeout: 3000});
      await reopened.locator("#resetBtn, #reset").click({timeout: 3000});
      assert(events.levels.at(-1)?.hints === 2, id + ": wznowienie nie zachowało pomocy sprzed resetu");
      assert(!events.pageErrors.length, events.pageErrors.join(" "));
    } finally {
      await ctx.close();
    }
  }
  assert(!failed.length, "Puste resety dopisują porażki: " + failed.join(", "));
  for (const id of ["wieza-rur", "klocki-mario"]) {
    const stateBox = {raw: ""};
    for (const expected of [2, 0]) {
      const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
      try {
        const page = await ctx.newPage();
        const {events} = await attachKidsEnv(page, {stateBox});
        await page.goto("https://kids.local/" + id + "/index.html");
        await startGame(page);
        if (expected) {
          await page.click("#hintBtn");
          await page.click("#resetBtn");
          await page.click("#hintBtn");
          assert(events.levels.some(l => !l.success && l.hints === 1), id + ": reset nie odnotował wskazówki");
          if (id === "wieza-rur") {
            await page.click("#lvlLabel");
            await page.locator("#lvlPickerGrid button").nth(1).click();
            assert((await page.textContent("#hintBtn")).includes("2"), "Rury: limit L1 obciąża L2");
          }
        }
        await page.click("#lvlLabel");
        await page.locator("#lvlPickerGrid button").first().click();
        // Próba przekroczenia limitu, także po wczytaniu zapisu z wygranej.
        await page.click("#hintBtn", {force: true});
        if (id === "wieza-rur") {
          for (const i of [0, 2, 1, 0, 2, 1]) await page.click('.pipe-col[data-idx="' + i + '"]');
        } else {
          for (let i = 0; i < 3; i++) {
            await page.locator("#tray button").nth(i).click();
            await page.click('.cell[data-idx="' + i + ',0"]');
          }
        }
        await page.waitForSelector("#win.show", {timeout: 3500});
        assert(events.actions.some(a => a.action === "hint_blocked"), id + ": odnowiony limit");
        if (id === "wieza-rur") {
          const stars = (await page.textContent("#winInfo")).match(/⭐/g)?.length;
          assert(stars === (expected ? 2 : 3), "Rury: błędna liczba gwiazdek");
        }
        const wins = events.levels.filter(l => l.success);
        assert(wins.length === 1 && wins[0].level === 1 && wins[0].hints === expected,
          id + ": błędna liczba podpowiedzi " + JSON.stringify(events.levels));
        assert(!events.pageErrors.length, events.pageErrors.join(" "));
      } finally {
        await ctx.close();
      }
    }
  }
  // Regresja wizualnego feedbacku odrzuconego ruchu w Wieży Rur (pełna rura + różne postacie).
  {
    const ctx = await browser.newContext({viewport: {width: 411, height: 840}});
    try {
      const page = await ctx.newPage();
      const {events} = await attachKidsEnv(page);
      await page.goto("https://kids.local/wieza-rur/index.html", {waitUntil: "load"});
      await startGame(page);
      const pipe = (i) => page.locator(`.pipe-col[data-idx="${i}"]`);
      // 0 -> 1: pełna rura docelowa (.err.full bez .clash), kolejne stuknięcie w locie liczy drugi błąd
      await pipe(0).click();
      await pipe(1).click();
      await page.waitForSelector('.pipe-col[data-idx="1"].err.full', {timeout: 2000});
      assert((await page.locator(".token.clash").count()) === 0, "Rury: pełna rura pokazała .clash");
      const mistakes1 = events.actions.filter(a => a.action === "mistake").length;
      await pipe(1).click();
      const mistakes2 = events.actions.filter(a => a.action === "mistake").length;
      assert(mistakes2 === mistakes1 + 1 && (await page.locator(".token.lifted").count()) === 1,
        `Rury: stuknięcie w locie powinno doliczyć błąd bez odkładania (${mistakes1} -> ${mistakes2})`);
      // 0 -> 2 (poprawnie), potem 1 -> 2 (inna postać -> dwa .clash)
      await pipe(2).click();
      await pipe(1).click();
      await pipe(2).click();
      await page.waitForFunction(() => document.querySelectorAll(".token.clash").length === 2, null, {timeout: 2000});
      await page.waitForFunction(() => {
        const lifted = document.querySelector(".token.lifted");
        if (!lifted) return false;
        const anims = lifted.getAnimations ? lifted.getAnimations() : [];
        const refuseRunning = anims.some(a => a.animationName === "refuse" && a.playState === "running");
        return !refuseRunning && getComputedStyle(lifted).translate === "none";
      }, null, {timeout: 3000});
      assert(!events.pageErrors.length, events.pageErrors.join(" "));
    } finally {
      await ctx.close();
    }
  }
  return "Rury i klocki, trwały limit oraz samodzielne powtórzenie po wygranej z pomocą";
}
