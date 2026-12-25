// Jedna plansza, dwie poprawne kolejności. Pomoc ma wyjaśnić skutek kodu dziecka.
export async function robotFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}});
  try {
    const page = await ctx.newPage();
    const stateBox = {raw:JSON.stringify({solved:[0], maxUnlocked:1, curLevel:1})};
    const {events} = await attachKidsEnv(page, {stateBox});
    const url = "https://kids.local/pomoz-robotowi/index.html";
    const program = async (target, steps) => {
      for (const step of steps) await target.click('[data-d="' + step + '"]');
    };
    await page.goto(url);
    await startGame(page);
    assert(events.speaks.length === 1 && events.speaks[0].text.split(/\s+/).length <= 7, "Na starcie wystarczy krótki cel");
    // Żarówka budzi się po własnej nieudanej próbie, więc każdy program najpierw rusza w trasę.
    const hint = async () => {
      await page.click("#goBtn");
      await page.waitForSelector("#goBtn:enabled", {timeout:8000});
      await page.click("#hintBtn");
    };
    await program(page, "UR");
    await hint();
    assert(await page.textContent("#say") === "Teraz dojedź tam, gdzie świeci", "💡 odrzuca poprawny początek ↑→");
    assert(await page.locator("#prog button").count() === 2 && !await page.locator(".slot.err").count(), "💡 zmieniła kod lub oznaczyła dobry ruch jako błędny");
    const saved = stateBox.raw;
    await page.click("#helpBtn");
    for (const label of ["Podpowiedź", "Od nowa", "Pętla", "Start"]) {
      const before = events.speaks.length;
      await page.locator("#helpLegend button").filter({hasText:label}).click();
      assert(events.speaks.length === before + 1, "Brak objaśnienia przycisku " + label);
    }
    await page.click("#play");
    assert(stateBox.raw === saved && !events.levels.length && !await page.isDisabled("#hintBtn")
      && await page.locator("#prog .U + .R").count() === 1,
      "Próbowanie przycisków w pomocy zmieniło program, limit wskazówek lub postępy");
    await page.click("#clearBtn");
    await program(page, "D");
    await hint();
    assert(await page.locator("#prog .D.suggest").count() === 1, "💡 nie wskazała kroku poza planszę");
    assert(!events.levels.length, "Nieudana trasa zapisała wynik planszy");
    assert(!events.pageErrors.length, events.pageErrors.join(" "));
    await page.close();
    // Otwórz grę ponownie z rzeczywistego zapisu, tak jak przy powrocie z półki.
    for (const [steps, hints] of [["URU",2], ["UUR",0]]) {
      const fresh = await ctx.newPage();
      const session = await attachKidsEnv(fresh, {stateBox});
      await fresh.goto(url);
      await startGame(fresh);
      await fresh.click("#lvlBadge");
      await fresh.locator("#pickerGrid button").nth(1).click();
      assert(await fresh.isDisabled("#hintBtn"), "Reset lub powrót odnowił limit");
      await program(fresh, steps);
      await fresh.click("#goBtn");
      await fresh.waitForSelector("#win:not([hidden])", {timeout:5000});
      const [win] = session.events.levels;
      assert(win?.success && win.level === 2 && win.hints === hints && win.mistakes === 0, "Błędna ocena " + JSON.stringify(win));
      assert(!session.events.pageErrors.length, session.events.pageErrors.join(" "));
      await fresh.close();
    }
    // Każda gra ma własny zapis. Pomoc przetrwa reset, wybór innej planszy i restart gry.
    for (const id of ["doprowadz-wode", "sudoku-mario", "cztery-w-rzedzie", "szachy-mario", "warcaby-trener"]) {
      const save = {raw:JSON.stringify({maxUnlocked:1,curLevel:0})};
      const four = id === "cztery-w-rzedzie";
      const bulb = four ? "#hint" : "#hintBtn";
      const levels = four ? "#levels button" : id === "sudoku-mario" ? ".p-btn[data-legacy]" : ".p-btn";
      const open = async level => {
        const tab = await ctx.newPage();
        const {events} = await attachKidsEnv(tab, {stateBox:save});
        await tab.goto("https://kids.local/"+id+"/index.html");
        await startGame(tab);
        await tab.click(four ? "#level" : "#lvlLabel");
        await tab.locator(levels).nth(level-1).click();
        return {tab,events};
      };
      const {tab} = await open(1);
      await tab.click(bulb);
      await tab.click(four ? "#reset" : "#resetBtn");
      await tab.click(bulb);
      await tab.waitForFunction(sel => document.querySelector(sel).textContent.includes("0"), bulb, {timeout:3000});
      await tab.click(four ? "#level" : "#lvlLabel");
      await tab.locator(levels).nth(1).click();
      await tab.close();
      for (const hints of [2,0]) {
        const {tab,events} = await open(1);
        assert((await tab.textContent(bulb)).includes("0"), id+" odnawia limit");
        if (id === "doprowadz-wode") {
          await tab.locator("#tiles button").nth(1).click();
        } else if (id === "sudoku-mario") {
          await tab.click("#grid .cell:not(.fixed)");
          await tab.locator("#tray .pick").nth(2).click();
        } else if (id === "szachy-mario") {
          await tab.click('[data-sq="a4"]');
          await tab.waitForSelector('[data-sq="a4"].occupied');
          await tab.click('[data-sq="e4"]');
        } else if (id === "warcaby-trener") {
          await tab.click("#grid .cell:has(.target)");
        } else {
          const position = await tab.evaluate(() => ({x:ox+unit/2,y:oy+unit/2}));
          await tab.click("#board", {position});
        }
        await tab.waitForSelector(four ? "#next" : "#nextBtn", {timeout:4000});
        if (id === "sudoku-mario" || id === "szachy-mario") {
          const stars = id === "sudoku-mario" ? "#winSub" : "#winIcon";
          const expected = !hints ? 3 : id === "sudoku-mario" ? 2 : 1;
          assert(await tab.textContent(stars) === "⭐".repeat(expected), id+" błędna liczba gwiazdek");
        }
        const [win] = events.levels;
        assert(win?.success && win.level === 1 && win.hints === hints, id+" oczekiwana pomoc "+hints+", wynik "+JSON.stringify(win));
        assert(!events.pageErrors.length, events.pageErrors.join(" "));
        await tab.close();
      }
    }
    // Po przebudowie pakietu stary zapis bez courseSig wraca na poziom 1, a nowszy z solvedKeys
    // zachowuje rozwiązane plansze i wraca na pierwszy niezaliczony poziom.
    for (const id of ["szachy-mario", "doprowadz-wode", "uloz-obrazek"]) {
      const legacy = {raw:JSON.stringify({solved:[0,1,2,3,4,5,6,7,8,9,10,11], curLevel:11, maxUnlocked:12})};
      const tab = await ctx.newPage();
      const {events} = await attachKidsEnv(tab, {stateBox:legacy});
      await tab.goto("https://kids.local/"+id+"/index.html");
      await startGame(tab);
      const badge = (await tab.textContent("#lvlLabel")).replace(/\s+/g, "");
      const st = JSON.parse(legacy.raw);
      assert(badge.startsWith("1/") && st.curLevel === 0 && st.solved.length === 0 && st.courseSig,
        id + " nie cofnął starego zapisu po przebudowie: badge=" + badge + " state=" + legacy.raw);
      const keys = await tab.evaluate(() => [LEVEL_KEYS[0], LEVEL_KEYS[2]]);
      await tab.close();
      const future = {raw:JSON.stringify({courseSig:"old", solved:[0,2], solvedKeys:keys, curLevel:5, maxUnlocked:5})};
      const tab2 = await ctx.newPage();
      await attachKidsEnv(tab2, {stateBox:future});
      await tab2.goto("https://kids.local/"+id+"/index.html");
      await startGame(tab2);
      const badge2 = (await tab2.textContent("#lvlLabel")).replace(/\s+/g, "");
      const st2 = JSON.parse(future.raw), second = await tab2.evaluate(() => typeof PATH === "undefined" ? 1 : PATH[1]);
      assert(badge2.startsWith("2/") && st2.curLevel === second && st2.solved.join() === "0,2",
        id + " nie wrócił na pierwszy niezaliczony z solvedKeys: badge=" + badge2 + " state=" + future.raw);
      assert(!events.pageErrors.length, id + ": " + events.pageErrors.join(" "));
      await tab2.close();
    }
    return "↑→↑ z pomocą, ↑↑→ samodzielnie. Trwałe 2💡, migracje pakietów i samodzielna powtórka";
  } finally {
    await ctx.close();
  }
}
