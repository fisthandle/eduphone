// Jedna suma może powstać na różne sposoby. Sam podział to jeszcze nie liczebność porcji.
export async function mathFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}, hasTouch:true});
  try {
    async function open(id, state) {
      const page = await ctx.newPage();
      page.setDefaultTimeout(4000);
      const stateBox = {raw:JSON.stringify({seenVoiceIntro:true, ...state})};
      const {events} = await attachKidsEnv(page, {stateBox});
      if (id==="przeprawa-rzeka") await page.clock.install();
      await page.goto("https://kids.local/"+id+"/index.html");
      await startGame(page);
      return {page, events, stateBox};
    }

    // L8, wariant 4. Podstawka waży 5. Na tacy są 1, 2, 3, 4 i 5.
    const scale = await open("waga-z-klockami", {manualLevel:8, skill:8, variants:{8:3}});
    await scale.page.tap("#hintBtn");
    for (const n of [1,2,3,5,4]) await scale.page.getByLabel("Dołóż "+n).tap();
    await scale.page.tap("#weighBtn");
    assert(!scale.events.levels.length && (await scale.page.textContent("#formula")).includes("<"),
      "Cała taca powinna przeważyć szalę");
    await scale.page.tap("#undoBtn");
    await scale.page.tap("#weighBtn");
    await scale.page.waitForSelector("#status.ok");
    assert(scale.events.levels.some(e=>e.level===8 && e.success && e.mistakes===1 && e.hints===1),
      "9 + 7 = 5 + 1 + 2 + 3 + 5. Cztery dokładane klocki muszą być dozwolone");

    const replay = await open("waga-z-klockami", JSON.parse(scale.stateBox.raw));
    assert(await replay.page.textContent("#hints")==="1", "Waga odnowiła limit po wygranej");
    for (const n of [1,4,7]) await replay.page.getByLabel("Dołóż "+n,{exact:true}).first().tap();
    await replay.page.tap("#weighBtn");
    await replay.page.waitForSelector("#status.ok");
    assert(replay.events.levels.some(e=>e.level===8 && e.success && e.hints===0),
      "Samodzielna powtórka ważenia odziedziczyła podpowiedź");

    // Po poprawieniu błędu na L8 kolejna bezbłędna próba nadal zasługuje na pochwałę.
    const cheers = () => scale.events.speaks.concat(scale.events.speakSeqs.flat()).filter(s=>s.cheer);
    await scale.page.bringToFront(); // Chromium potrafi zawiesić dotyk w karcie w tle
    await scale.page.waitForFunction(()=>level===9);
    assert(!cheers().length, "Przedwczesna pochwała po błędnej próbie");
    for (const n of [2,4,5]) await scale.page.getByLabel("Dołóż "+n,{exact:true}).first().tap();
    await scale.page.tap("#weighBtn");
    await scale.page.waitForSelector("#status.ok");
    assert(cheers().length===1, "Brak pojedynczej pochwały za pierwszą bezbłędną próbę");

    // Na farmie zostaje do zaliczenia tylko jedna plansza.
    const only = level => ({farm:{level}, solved:Array.from({length:33},(_,i) => i+1).filter(id => id!==level)});
    const farm = await open("policz-zwierzatka", {...only(14),hintsUsed:{14:2},hintsAtWin:{14:2}});
    const {page} = farm;
    assert(await page.textContent("#hintBtn")==="💡0", "Farma odnowiła zużyty limit");
    await page.getByLabel("Stodoła 2").tap();
    assert(await page.locator(".barns .animal").count()===12 &&
      await page.locator(".group").nth(1).evaluate(el=>el.classList.contains("marked")),
      "Zaznaczenie stodoły powinno wskazać składnik sumy");
    const slot = (await page.locator(".choice").allTextContents()).indexOf("12");
    await page.locator(".choice").nth(slot).tap();
    await page.tap("#check");
    assert((await page.textContent("#equation")).includes("3 × 4 = 12") && !farm.events.levels.length,
      "Po dodawaniu grup potrzeba jeszcze przykładu z mnożeniem");
    await goNext(page,"#check");
    assert((await page.textContent("#equation")).includes("×"), "Brak przejścia od grup do mnożenia");

    const count = await page.locator(".barns .animal").count();
    assert(Number(await page.locator(".choice").nth(slot).textContent())!==count,
      "Ten sam kafelek nie może zaliczyć obu zadań");
    await page.getByRole("button", {name:String(count),exact:true}).tap();
    await page.tap("#check");
    await page.waitForSelector("#result");
    assert(farm.events.levels.some(e=>e.level===14 && e.success && e.hints===0), "Poprawne mnożenie nie zaliczyło poziomu");

    const share = await open("policz-zwierzatka", only(15));
    const rabbits = share.page.locator(".rabbit");
    for (let i=0;i<12;i++) await rabbits.nth(i%3).tap();
    assert(await share.page.isDisabled("#check"), "Sam rozdział nie wystarczy do zaliczenia");
    await share.page.getByRole("button", {name:"4",exact:true}).tap();
    await share.page.tap("#check");
    await share.page.waitForSelector("#result");
    assert(share.events.levels.some(e=>e.level===15 && e.success), "12 marchewek dla trzech królików to po 4");

    // Zegar wybiera pola zapisu jawnie. Po wznowieniu musi zachować i limit, i wynik.
    async function threeOClock(clock, expectedHints) {
      const steps = await clock.page.evaluate(()=>(3 - minutes/60 + 12)%12);
      for (let i=0;i<steps;i++) await clock.page.press("#clock","ArrowRight");
      await clock.page.tap("#action");
      assert(clock.events.levels.some(e=>e.level===1 && e.success && e.hints===expectedHints),
        "Zegar powinien policzyć wskazówki tylko od ostatniego rozwiązania");
    }
    // Koło kalendarza (id 30–161) jest przed zegarem, więc zapis ma je już zaliczone.
    const clock = await open("zegar-i-dzien", {seenHelp:true,done:Array.from({length:132},(_,i) => 30+i)});
    await clock.page.tap("#hintBtn");
    await threeOClock(clock,1);
    const clockReplay = await open("zegar-i-dzien", JSON.parse(clock.stateBox.raw));
    assert(await clockReplay.page.textContent("#hintBtn")==="💡1", "Zegar odnowił limit");
    await threeOClock(clockReplay,0);

    // L1 to ABAB??. Wznowienie przed rozwiązaniem nie kasuje użytej wskazówki.
    const pattern = await open("wzory-i-rytmy", {});
    await pattern.page.tap("#hintBtn");
    const resume = await open("wzory-i-rytmy", JSON.parse(pattern.stateBox.raw));
    for (let part=0;part<2;part++) {
      if (part) await goNext(resume.page,"#checkBtn");
      for (let i=0;i<2;i++) {
        const name = await resume.page.locator(".target svg").nth(i).getAttribute("aria-label");
        await resume.page.locator("#choices").getByRole("button",{name,exact:true}).tap();
      }
      await resume.page.tap("#checkBtn");
    }
    assert(resume.events.levels.some(e=>e.level===1 && e.success && e.hints===1),
      "Po wznowieniu wzoru zniknęła użyta podpowiedź");

    const first = await open("przeprawa-rzeka", {curLevel:5, maxUnlocked:13, solved:[...Array(52).keys()].filter(i => ![5,6].includes(i))});
    await first.page.tap("#hintBtn");
    await first.page.tap("#resetBtn");
    assert(await first.page.textContent("#hintBtn")==="💡1", "Reset odnowił podpowiedź");
    const river = await open("przeprawa-rzeka", JSON.parse(first.stateBox.raw));
    const boat = river.page;
    assert(await boat.textContent("#hintBtn")==="💡1", "Wznowienie odnowiło podpowiedź");
    await boat.tap("#rules");
    assert((await boat.textContent("#rules")).includes("max 10") &&
      !/kg|kilogram/i.test(await boat.getAttribute("#rules","aria-label")), "Przeprawa ma umowne ciężary");
    async function passenger(i) {
      await boat.waitForFunction(()=>!jump && targets.length===3);
      const [x,y] = await boat.evaluate(i=>{
        const r = scene.getBoundingClientRect();
        return [r.x+targets[i].x,r.y+targets[i].y];
      },i);
      await boat.touchscreen.tap(x,y);
      await boat.clock.fastForward(400);
    }
    async function cross(...crew) {
      for (const i of crew) await passenger(i);
      await boat.tap("#go");
      await boat.clock.fastForward(1200); // rejs
      await boat.clock.fastForward(400);  // zejście na ląd
      await boat.waitForFunction(()=>!trip && !jump);
    }
    await boat.tap("#hintBtn");
    await passenger(1); // koza 3
    await passenger(2); // niedźwiedź 8
    await boat.tap("#go");
    await boat.waitForSelector("#bubble:not([hidden])");
    assert((await boat.textContent("#bubble")).includes("Za ciężko"), "3 + 8 przekracza limit 10");
    await passenger(1);
    await cross(0); // królik 2
    await boat.waitForFunction(()=>document.getElementById("moveLabel").textContent==="1");
    assert(river.events.actions.some(e=>e.action==="move" && JSON.parse(e.detail).selected===5),
      "2 + 8 mieści się dokładnie w limicie łodzi");
    await cross(0);
    await cross(0,1);
    await goNext(boat,"#nextBtn");
    await boat.tap("#lvlLabel");
    await boat.locator("#lvlPickerGrid button").nth(await boat.evaluate(() => stepOf(5)-1)).tap();
    assert(await boat.textContent("#hintBtn")==="💡0", "Wygrana odnowiła limit podpowiedzi");
    await boat.tap("#hintBtn");
    await cross(0,2);
    await cross(0);
    await cross(0,1);
    await goNext(boat,"#nextBtn");
    const wins = river.events.levels.filter(e=>e.level===6 && e.success);
    assert(wins.length===2 && wins[0].hints===2 && wins[1].hints===0,
      "Podpowiedzi sprzed resetu należą do pierwszej próby, a nie do samodzielnej powtórki");
    await boat.tap("#lvlLabel");
    await boat.locator("#lvlPickerGrid button").nth(await boat.evaluate(() => stepOf(13)-1)).tap();
    assert((await boat.textContent("#rules")).includes("14 min"), "Na moście nadal liczymy czas");
    for (const {events} of [scale,replay,farm,share,clock,clockReplay,pattern,resume,first,river]) assert(!events.pageErrors.length, events.pageErrors.join(" "));
    return "równowaga, grupowanie, równe porcje i granica udźwigu";
  } finally {
    await ctx.close();
  }
}
