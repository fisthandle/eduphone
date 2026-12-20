// Plan gry jest przykładową konstrukcją. Wynik oblicza osobny model sił
// podczas przejazdu, a wszystkie połączenia wykonujemy na planszy.
export async function bridgesFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}, hasTouch:true});
  try {
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const {events} = await attachKidsEnv(page);
    await page.clock.install();
    await page.goto("https://kids.local/mosty-i-kratownice/index.html");
    await startGame(page);
    const pick = async id => {
      await page.click("#btnLevels");
      await page.locator("#pickerGrid button").nth(id - 1).click();
    };
    for (let id = 1; id <= 16; id++) {
      await pick(id);
      const {parts, nodes, overlap} = await page.evaluate(() => {
        const rect = canvas.getBoundingClientRect();
        return {
          parts: mission.plan.filter(p => !edges.some(e => same(p, e) && e.type === p.type)),
          nodes: positions.map(p => [rect.left + p.x, rect.top + p.y]),
          overlap: document.getElementById("load").getBoundingClientRect().right >
                   document.getElementById("statusChip").getBoundingClientRect().left,
        };
      });
      assert(!overlap, "Paski ciężaru zasłaniają budżet na L" + id);
      const connect = async ({a,b,type}) => {
        if (!await page.evaluate(t => tool === t, type)) await page.click('#tools [data-tool="' + type + '"]');
        await page.mouse.move(...nodes[a]);
        await page.mouse.down();
        await page.mouse.move(...nodes[b], {steps:3});
        await page.mouse.up();
      };
      if (id >= 5) {
        for (const part of parts.filter(p => p.type === "road")) await connect(part);
        await page.click("#drive");
        await page.waitForFunction(() => phase !== "drive");
        assert(await page.evaluate(() => phase === "fail"), "Sama jezdnia przeszła L" + id);
        await page.click("#btnReset");
      }
      for (const part of parts) await connect(part);
      const ratioCorrect = await page.evaluate(() => {
        const traffic = convoy(mission, vehicle).reduce((sum, c) => sum + vehicles[c.kind].weight, 0);
        const bridge = edges.reduce((sum, e) => sum + materials[e.type].density * lengthInSteps(mission.nodes, e) * 3 * g, 0);
        const w = key => document.getElementById(key).getBoundingClientRect().width;
        return w("trafficLoad") > 0 && Math.abs(w("bridgeLoad") - w("trafficLoad") * bridge / traffic) < 0.1;
      });
      assert(ratioCorrect, "Paski ciężaru mają inną skalę na L" + id);
      await page.click("#drive");
      await page.clock.runFor(6350); // około 6 s symulacji, wraz z klatkami animacji
      assert(await page.evaluate(() => phase === "won") && events.levels.at(-1)?.level === id
        && events.levels.at(-1).success, "Nie ukończono mostu L" + id);
      if (id === 1) {
        await page.click("#drive"); // wróć do edycji i przetestuj ten sam most
        await page.click("#drive");
        await page.clock.runFor(6350);
        assert(await page.evaluate(() => phase === "won") && events.levels.length === 1,
          "Drugi przejazd po gotowym moście nie powinien powiększać wyniku");
        await pick(1);
        assert(await page.evaluate(() => moves === 0 && edges.length === mission.initial.length),
          "Powtórka zostawiła gotową konstrukcję");
      }
    }
    assert(!events.pageErrors.length && events.levels.filter(l => l.success).length === 16,
      "Błędna liczba zaliczeń lub wyjątek JS " + events.pageErrors);
    return "16 mostów, 12 prób bez podpór konstrukcyjnych, powtórka i porównanie ciężarów";
  } finally { await ctx.close(); }
}
