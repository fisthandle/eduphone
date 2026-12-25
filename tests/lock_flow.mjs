// Położenia uchwytów i kamieni odczytujemy ze sceny. Przepływ wody i ruch
// statków oblicza gra. Przesuwamy zegar przeglądarki, bez zmieniania symulacji.
export async function lockFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}, hasTouch:true});
  try {
    const page = await ctx.newPage();
    // Kolejkę i plansze od 41 przechodzi queue_flow.mjs. Dawne misje 1–15 idą tu w kolejności trasy.
    const done = Array.from({length:36},(_,i) => i+17);
    const {events} = await attachKidsEnv(page,{stateBox:{raw:JSON.stringify({done})}});
    await page.clock.install({time:new Date("2026-12-19T10:00:00Z")});
    await page.clock.pauseAt(new Date("2026-12-19T10:00:01Z"));
    await page.goto("https://kids.local/rzeka-i-sluza/index.html");
    await startGame(page);
    const advance = ms => page.clock.runFor(ms);

    async function tap(kind, index) {
      const [x,y] = await page.evaluate(([kind,index]) => {
        const box = canvas.getBoundingClientRect();
        let pos;
        if (kind === "boat") pos = boatPosition(lock.ships.find(s => s.id === index));
        else if (kind === "shutter") pos = shutterPos();
        else pos = {x:wallX(index), y:kind === "gate" ? handleY(lock.walls[index]) : H-39};
        return [box.left + pos.x, box.top + pos.y];
      }, [kind,index]);
      await page.touchscreen.tap(x,y);
    }

    async function rock(col, row) {
      const [from,to] = await page.evaluate(({col,row}) => {
        const box = canvas.getBoundingClientRect();
        return [sourcePos(), position({b:1,col,row})].map(p => [box.x+p.x,box.y+p.y]);
      }, {col,row});
      await page.mouse.move(...from);
      await page.mouse.down();
      await page.mouse.move(...to, {steps:6});
      await page.mouse.up();
    }

    async function equalize(i) {
      await tap("valve", i);
      await advance(3600);
      await tap("valve", i);
      assert(await page.evaluate(i => matched(i), i), "Nie wyrównały się poziomy wody przy bramie " + i);
    }
    async function cross(i, boat) {
      const before = await page.evaluate(id => lock.ships.find(s => s.id === id).zone, boat);
      if (!await page.evaluate(i => matched(i), i)) await equalize(i);
      await tap("gate",i);
      await tap("boat",boat);
      await advance(1200);
      assert(await page.evaluate(({boat,before}) => lock.ships.find(s => s.id === boat).zone !== before,
        {boat,before}), "Statek " + boat + " nie przepłynął przez bramę " + i);
      if (!await page.evaluate(() => won)) await tap("gate",i);
    }

    for (const l of await page.evaluate(() => PATH.filter(n => n<16))) {
      await advance(50);
      assert(await page.evaluate(n => level === n && !won, l), "Błędny start zadania " + l);
      if (l === 2) {
        // Odczyt obwódki z rysunku. Na starcie tylko zawór dopływu.
        const lights = () => page.evaluate(() => {
          function lit(x,y) {
            const pixels = ctx.getImageData(x+26, y-3, 5, 6).data;
            for (let p=0; p<pixels.length; p+=4) {
              if (pixels[p]>245 && pixels[p+1]>145 && pixels[p+1]<175 && pixels[p+2]<50) return true;
            }
            return false;
          }
          return {leftGate:lit(wallX(0),handleY(lock.walls[0])), rightGate:lit(wallX(1),handleY(lock.walls[1])),
            inlet:lit(wallX(1),H-39),
            confetti:!!document.querySelector("#kidsConfettiCanvas")};
        });
        const cues = await lights();
        assert(cues.inlet && !cues.leftGate && !cues.rightGate && !cues.confetti, "Co świeci na L2? " + JSON.stringify(cues));
        await page.emulateMedia({reducedMotion:"reduce"});
        await tap("boat","red");
        await advance(50);
        const early = await lights();
        await tap("valve",1);
        await advance(500);
        await tap("gate",1);
        await advance(50);
        assert(!await page.evaluate(() => lock.walls[1].open), "Brama otworzyła się przy różnicy poziomów");
        const filling = await lights();
        assert(early.inlet && !early.rightGate && !filling.inlet && !filling.rightGate,
          "Mylące wskazania po dotknięciu statku lub podczas napełniania " + JSON.stringify({early,filling}));
        await advance(3200);
        const full = await lights();
        assert(full.rightGate && !full.inlet, "Po napełnieniu powinna świecić górna brama");
      }

      if (l >= 9) {
        if (l === 10) {
          await rock(3,0);
          await advance(1600);
          assert(await page.evaluate(() => !river.rocks.length), "Bystrze nie porwało luźnego kamienia");
        }
        // Do połowy: na 12 zastawka jest na starcie zamknięta, a na 13 i 15 otwarta.
        for (let i=0; i<({12:2,13:1,15:1}[l] || 0); i++) await tap("shutter");
        await rock(1,2);
        await rock(1,1);
        // Po ustaleniu przepływu trzeba jeszcze napełnić staw albo zbiornik śluzy.
        await advance(l === 13 ? 12000 : l >= 14 ? 7500 : 5300);
        if (l >= 14) assert(await page.evaluate(() => phase === "lock"), "Brak zasilania śluzy " + l);
      }
      if (l <= 8 || l >= 14) {
        if (l === 4) {
          await tap("valve",0);
          await advance(3600);
          await tap("valve",1);
        }
        if ([5,6,8,15].includes(l)) await cross(0,"red");
        if (l === 3) await cross(0,"yellow");
        else await cross(1,"red");
        if ([7,8,15].includes(l)) await cross(2,"red");
        if (l === 15) {
          await cross(2,"yellow");
          await equalize(0);
        }
        if (l === 6 || l === 15) {
          await cross(1,"yellow");
          await cross(0,"yellow");
        }
      }
      const wins = events.levels.filter(e => e.level === l && e.success);
      assert(wins.length === 1 && wins[0].hints === 0, "Brak pojedynczej wygranej na L" + l);
      if (l === 2) assert(!await page.locator("#kidsConfettiCanvas").count(), "Konfetti mimo ograniczenia animacji");
      await page.click("#btnNext", {timeout:3000});
    }
    await page.click("#btnMode", {timeout:3000});
    await rock(1,2);
    await rock(1,1);
    await advance(5400);
    assert(events.levels.length === 15 && !events.pageErrors.length, "Ocena wolnej zabawy albo błąd gry " + events.pageErrors);
    return "15 zadań, nieszczelność, bystrze, ograniczony zapas i dwa statki";
  } finally { await ctx.close(); }
}
