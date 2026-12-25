// Czas przy karcie i w pomocy nie może zabrać pokazu ani pytania po powrocie do gry.
export async function openingFlow(browser, {attachKidsEnv, startGame, closeGuide, assert}) {
  const ctx = await browser.newContext({hasTouch:true, viewport:{width:360,height:740}});
  const open = async (id, state, help = false) => {
    const page = await ctx.newPage();
    page.setDefaultTimeout(4000);
    const {events} = await attachKidsEnv(page, {stateBox:{raw:JSON.stringify(state)}});
    await page.clock.install();
    await page.goto("https://kids.local/" + id + "/index.html");
    await page.clock.fastForward(4000);
    const goal = await page.textContent("#kidsStartGoal");
    const lines = () => [...events.speaks, ...events.speakSeqs.flat()];
    assert(lines().length === 1 && lines()[0].text === goal, id + " ma przeczytać tylko cel");
    if (help) {
      await page.tap("#kidsStartHelp");
      await page.clock.fastForward(4000);
      await page.tap(closeGuide);
      // Przeglądarka wysyła zdarzenie close natywnego dialogu w następnej klatce.
      await page.clock.runFor(34);
    } else await startGame(page);
    assert(!events.pageErrors.length && !events.levels.length && !await page.locator("#kidsStart").count(),
      id + " nie otwiera planszy " + events.pageErrors);
    return {page, goal, lines};
  };
  try {
    const reading = await open("czytanie-przygoda", {level:4, done:0b111}, true);
    assert(reading.goal.toUpperCase() !== await reading.page.textContent("#words"),
      "Karta zdradziła polecenie do samodzielnego przeczytania");
    await reading.page.tap("#btnHint");
    assert(!await reading.page.locator("#kidsStart").count(), "Wskazówka otworzyła kartę");
    await reading.page.close();

    const last = await open("czytanie-przygoda", {level:16, done:Array.from({length:115},(_,i) => i+1).filter(id => id!==16)});
    assert(last.goal.includes("dotknij"), "Na początku L16 wybiera się przedmiot dotykiem");
    const [x,y] = await last.page.evaluate(() => {
      const key = props.find(p => p.type === "key" && p.color === "blue" && p.row === mission().table);
      const r = canvas.getBoundingClientRect();
      return [r.left + key.x, r.top + key.y];
    });
    await last.page.touchscreen.tap(x,y);
    assert(await last.page.evaluate(() => step === 1 && !!held), "Dotknięcie klucza nie rozpoczyna drugiego kroku");
    await last.page.close();

    for (const [level, word, help] of [[17,"mapa",true],[6,"koc",false]]) {
      const train = await open("pociag-glosek", {lang:"en",level,completed:[]}, help);
      assert(train.lines()[0].lang === "pl-PL" && !train.goal.toLowerCase().includes(word)
        && train.lines().at(-1)?.text === word, "Pociąg pokazał odpowiedź lub urwał polecenie " + word);
      await train.page.close();
    }

    // Dawny zapis z quizem otwiera kolorową mapę, a pomoc nie powtarza jej celu. Wyprawa zaczyna się pytaniem o miejsce.
    const map = await open("geografia-mario", {mode:"quiz",scope:"europe"}, true);
    assert(map.lines().filter(line => line.text === map.goal).length === 1 && await map.page.isVisible("#shelf [data-paint]"), "Graj powtarza cel kolorowej mapy");
    await map.page.tap('[data-mode="trip"]');
    const place = await map.page.textContent("#bannerTxt");
    assert(map.goal !== place && map.lines().at(-1)?.text === place, "Wyprawa nie zaczyna się pytaniem o miejsce");
    await map.page.close();

    for (const level of [1,3]) {
      const bear = await open("popraw-misia", {level, done:Array.from({length:24},(_,i) => i+1).filter(id => id!==level)});
      await bear.page.tap("#lang");
      await bear.page.tap("#resetBtn");
      assert(bear.lines().length === 2 && bear.lines()[1].lang === "en-US",
        "Popraw Misia L"+level+" powinien przeczytać tłumaczenie tylko przy zmianie języka");
      await bear.page.close();
    }

    const crown = await open("warcaby-trener", {curLevel:2, solved:Array.from({length:60},(_,id) => id).filter(id => id!==2)});
    await crown.page.tap('.cell[aria-label^="Gwiazda"]');
    await crown.page.waitForSelector("#win.show");
    assert(crown.lines().length === 2 && crown.lines()[1].text === "Damka!",
      "Przy awansie pionka ma być tylko jedna pochwała");
    await crown.page.close();

    const retry = await open("zmien-regule", {level:2, done:[1]});
    // Po pomyłce seria rusza od nowa z regułą. Drugi błąd zaraz po pierwszym już milczy, trzeci proponuje łatwiejszą planszę.
    for (const said of [2,2,3]) {
      await retry.page.clock.fastForward(1100);
      const wrong = await retry.page.evaluate(() => 1-step().card.shape);
      await retry.page.tap('[data-choice="'+wrong+'"]');
      assert(retry.lines().length === said, "Zmień Regułę po błędzie: wypowiedzi "+retry.lines().length+" zamiast "+said);
    }
    await retry.page.tap("#play");
    assert(retry.lines().length === 4 && [1,3].every(i => retry.lines()[i].text === retry.goal),
      "Regułę słychać po pierwszym błędzie i po powrocie z propozycji ułatwienia");
    await retry.page.close();

    for (const help of [false,true]) {
      const farm = await open("policz-zwierzatka", {solved:Array.from({length:33},(_,i) => i+1).filter(id => id!==5),farm:{level:5,index:1,first:true}}, help);
      assert(await farm.page.isVisible(".inside .animal"), "Pokaz kaczek skończył się pod kartą");
      await farm.page.clock.fastForward(1700);
      assert(await farm.page.isVisible(".house.closed"), "Po pokazie stodoła powinna się zamknąć");
      await farm.page.close();
      const rules = await open("zmien-regule", {level:51, done:[1,2,49,3,4,50,17,18,19,20,21,22]}, help);
      assert(await rules.page.evaluate(() => changeUntil > performance.now()), "Ukryto regułę przed Graj");
      await rules.page.clock.fastForward(2700);
      assert(await rules.page.evaluate(() => changeUntil < performance.now()), "Reguła pozostała na ekranie");
      await rules.page.close();
    }
    return "czytanie, słuchanie, atlas, pokaz kaczek i reguły z pomocą i bez";
  } finally { await ctx.close(); }
}
