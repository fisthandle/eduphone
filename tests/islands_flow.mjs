// „Wyspy i góry”: plansze 17–49 na nowym lądzie, wplecione w trasę według trudności.
const GAME = "https://kids.local/wyspy-i-gory/index.html";
const OLD = Array.from({length:15}, (_, i) => i+1);

// Trasa od starego zapisu z kompletem 15 wypraw i jedno z wielu rozwiązań każdej planszy.
// Kreska to łamana przez pola mapy 25×25: „+” sypie, „-” kopie, „woda” otwiera źródło, „morze-3” ustawia suwak.
const ROUTE = [
  [19,"+5,14>5,9>12,8"],
  [23,"-4,18>20,18 -4,18>20,18"],
  [20,"+5,9>5,15>12,18>17,17"],
  [24,"-2,14>12,14 -12,14>12,9 -12,9>22,9"],
  [21,"+4,11>7,8 +10,6>14,6 +18,7>20,11"],
  [17,"-14,6>14,17 -14,6>14,17 -14,6>14,17"],
  [22,"-1,6>23,5 -1,6>23,5 +11,12>10,20"],
  [31,"+1,11>6,11 +13,12>18,12 woda"],
  [26,"-12,21>12,14 -12,21>12,14 +1,14>9,14 +15,15>23,15"],
  [32,"+6,7 +6,7"],
  [29,"-5,4>19,4>19,13"],
  [37,"+5,17>10,17 +18,17>23,17"],
  [33,"-15,5>22,5 +6,6>8,6 +6,6>8,6"],
  [36,"-7,12>16,12 -7,12>16,12 +4,8>4,15 +8,19>16,19"],
  [25,"-2,21>12,21>12,19>22,19 -2,21>12,21>12,19>22,19"],
  [30,"-12,6>7,8>7,19>4,19 -12,6>19,7>19,20>21,20"],
  [35,"-2,1>22,1 +4,10>5,14 +6,15>11,17 +13,17>18,15"],
  [38,"-5,11>6,5>18,4 +12,8>12,16 -19,13>18,19>6,20"],
  [42,"-12,6>7,8>7,21 -12,6>19,8>19,13>21,14>21,21"],
  [27,"-1,7>9,7 -1,7>9,7 +11,2>12,7>11,12 +8,15>8,20"],
  [41,"-14,7>14,17>21,17 +11,3>12,10 +11,3>12,10"],
  [39,"-6,8>19,8>19,5 +10,15>14,9 -18,16>5,16>5,19"],
  [43,"+10,6>12,9 +16,15>16,19"],
  [18,"-7,4>7,13 -7,4>7,13 -17,9>16,19 -17,9>16,19"],
  [40,"-8,17>3,17>3,3>7,3 -16,8>21,8>21,21>17,21 +9,10>15,15"],
  [44,"-12,17>12,24 -12,17>12,24 morze-3"],
  [46,"+5,6>7,3>16,3>19,7 morze-2"],
  [47,"-9,10>15,10 -9,13>15,13 -10,15>14,15 +9,17>15,17 +6,8>6,14 woda"],
  [45,"-7,18>15,18 -7,18>15,18 -7,18>15,18 morze-4"],
  [48,"-8,8>16,8 -8,11>16,11 +6,7>6,13 +14,16>18,12 woda"],
  [28,"-1,18>17,18 -1,18>17,18 +11,4>18,5 +19,6>19,11"],
  [49,"+5,13>10,18 +14,6>19,11 woda"],
  [34,"-1,3>22,3 +11,11>11,17 -8,13>8,9>20,9 -18,9>18,15>21,15 +7,21>9,21 +7,21>9,21"],
];
const parse = plan => plan.split(" ").map(move => move === "woda" ? {water:true} : move.startsWith("morze") ? {sea:+move.slice(5)} :
  {up:move[0] === "+", path:move.slice(1).split(">").map(spot => spot.split(",").map(Number))});

export async function islandsFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true,isMobile:true});
  // Zapis sprzed rozbudowy: komplet wypraw i zużyte podpowiedzi.
  const stateBox = {raw:JSON.stringify({lang:"pl",level:15,courseSig:"15:x",done:OLD,hints:{4:2,9:1},hintsAtWin:{4:2}})};
  let page, events, cdp;
  const open = async () => {
    await page?.close();
    page = await ctx.newPage();
    page.setDefaultTimeout(15_000);
    ({events} = await attachKidsEnv(page,{stateBox}));
    cdp = await ctx.newCDPSession(page);
    await page.goto(GAME,{waitUntil:"load"});
    await startGame(page);
  };
  const seen = check => page.waitForFunction(check,null,{timeout:30_000}).then(() => true,() => false);
  const step = () => page.locator("#btnLevels").textContent();
  const level = () => page.evaluate(() => level);

  // Teren jest rzutowany ukośnie: szukamy na ekranie miejsca, w którym palec trafia w dane pole.
  // Wystarczą załamania kreski, bo gra łączy punkty jak przy szybkim ruchu palca.
  const aim = path => page.evaluate(path => {
    const box = canvas.getBoundingClientRect(), offsets = Float32Array.from(cells,i => lift(surface(i)));
    return path.map(([x,y]) => {
      const clientX = box.left+(x+.5)*box.width/W, hits = [];
      for (let row=y-1.2; row<y+1.2; row+=.04) {
        const clientY = box.top+row*box.height/W;
        if (clientY>box.top && clientY<box.bottom && point({clientX,clientY},offsets)===at(x,y)) hits.push(clientY);
      }
      return {x:clientX,y:hits[hits.length>>1]};
    });
  },path);
  async function stroke(path) {
    const [first,...rest] = await aim(path);
    const touch = (type,spot) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:spot ? [spot] : []});
    await touch("touchStart",first);
    for (const spot of rest) await touch("touchMove",spot);
    await page.waitForTimeout(90); // nawet krótkie dotknięcie palca tyle trwa
    await touch("touchEnd");
  }
  async function turn(w,h) {
    await page.setViewportSize({width:w,height:h});
    // Gra ma się najpierw przerysować w nowym rozmiarze.
    await page.waitForFunction(w => {
      const box = canvas.getBoundingClientRect();
      return innerWidth === w && box.width === width && box.height === viewH;
    },w);
  }
  async function play(plan) {
    for (const {water,sea,up,path} of parse(plan)) {
      if (water) await page.tap("#rain");
      else if (sea !== undefined) {
        await page.locator("#sea").fill(String(sea));
        await page.tap("#checkSea");
      } else {
        const tool = up ? "#raise" : "#dig";
        if (await page.getAttribute(tool,"aria-pressed") !== "true") await page.tap(tool);
        await stroke(path);
      }
    }
  }

  try {
    await open();
    assert(await level() > 16,"Po komplecie 15 wypraw gra powinna otworzyć pierwszą nową planszę, jest "+await level());

    // Stare zaliczenia i zużyte podpowiedzi zostają, chociaż na ekranie numer to już krok trasy.
    await page.tap("#btnLevels");
    const tiles = await page.locator("#choices button").evaluateAll(all => all.map(b => ({
      id:+b.dataset.level, solved:b.classList.contains("solved"), name:b.ariaLabel
    })));
    assert(tiles.length === 49 && new Set(tiles.map(t => t.id)).size === 49 && tiles.every(t => t.name),"Lista powinna mieć 49 nazwanych wypraw");
    assert(tiles.filter(t => t.solved).map(t => t.id).sort((a,b) => a-b).join() === OLD.join(),"Stare zaliczenia przeszły na inne plansze");
    assert(tiles.at(-1).id === 16,"Swobodna zabawa powinna zostać na końcu listy pod swoim numerem");
    await page.tap('#choices [data-level="9"]');
    assert(await page.textContent("#btnHint") === "💡1","Plansza 9 powinna pamiętać jedną zużytą podpowiedź");
    await page.evaluate(() => loadMission(4));
    assert(await page.textContent("#btnHint") === "💡0","Plansza 4 powinna pamiętać dwie zużyte podpowiedzi");

    // Układ i lista w trzech rozmiarach, na planszy z największą liczbą narzędzi.
    for (const [width,height] of [[360,740],[840,385],[411,840]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(() => loadMission(45));
      const small = await page.evaluate(() => [...document.querySelectorAll("header button,#tools button,#replay,#sea")].filter(b => b.offsetParent).filter(b => {
        const r = b.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.left<0 || r.right>innerWidth || r.bottom>innerHeight;
      }).map(b => b.id));
      assert(!small.length,`${width}×${height}: za małe albo ucięte: ${small}`);
      assert(await page.evaluate(() => canvas.clientHeight*canvas.clientWidth > innerWidth*innerHeight*.35),`${width}×${height}: plansza jest za mała`);
      await page.tap("#btnLevels");
      const bad = await page.evaluate(() => {
        const box = $("pickerOverlay").getBoundingClientRect();
        return [...$("choices").children].filter(b => {
          const r = b.getBoundingClientRect();
          return r.width<44 || r.height<44 || r.left<box.left || r.right>box.right || b.scrollWidth>b.clientWidth;
        }).length;
      });
      assert(!bad,`${width}×${height}: ${bad} kafelków wypraw jest za małych albo uciętych`);
      await page.tap("#closePicker");
    }

    // Pierwsza nowa plansza: jest tylko wiaderko. Pudło je opróżnia i nic nie zalicza.
    await page.tap("#btnLevels");
    await page.tap('#choices [data-level="19"]');
    assert(!await page.isVisible("#dig") && await page.textContent("#bucket") === "🪣 13","Na „Atolu” jest tylko wiaderko ziemi, bez kilofa");
    await page.waitForTimeout(100);
    const spoken = events.speaks.length;
    await stroke([[6,14],[17,13]]);
    assert(await page.evaluate(() => !done && bucket<1 && $("btnReset").classList.contains("guide")),"Ziemia wsypana w głębinę: bez wygranej, a ↺ zaprasza do nowej próby");
    // Widać i słychać, czego brakuje: znaczek w ramce, kółko wokół latarni i jedno zdanie.
    assert(await page.evaluate(() => marker?.i===lamp && [...$("goals").children].every(badge => badge.classList.contains("guide")!==badge.classList.contains("ok"))),"Puste wiaderko nie pokazuje, czego brakuje");
    const SPENT = "Ziemia się skończyła. Strzałka oddaje ją całą!";
    const heard = () => events.speaks.slice(spoken).map(s => s.text).join("|");
    assert(heard() === SPENT && JSON.parse(events.actions.at(-1).detail).failed,"Puste wiaderko bez wyspy to nieudana próba z jednym zdaniem: "+heard());
    await page.tap("#btnReset");
    assert(await page.evaluate(() => bucket===MAPS[level].soil && ghost.length===1),"Po resecie wiaderko jest pełne, a na mapie zostaje ślad poprzedniej próby");
    await page.waitForTimeout(100);
    await stroke([[6,14],[17,13]]);
    await page.tap("#btnReset");
    assert(heard() === SPENT,"Druga nieudana próba i reset niczego nie powtarzają: "+heard());

    // Podpowiedzi: druga wskazuje miejsce, trzeciej nie ma, a limit przeżywa reset i ponowne wejście.
    await page.tap("#btnHint");
    assert(await page.evaluate(() => marker===null && $("say").textContent===LINES.pl.shoal),"Pierwsza wskazówka na skąpym wiaderku mówi o płytkiej wodzie i nie pokazuje jeszcze miejsca");
    await page.tap("#btnHint");
    const [before,after] = await page.evaluate(() => {
      const [x,y] = MAPS[level].look, shown = marker?.i===at(x,y), land = height.join();
      $("btnHint").click();
      return [shown,height.join()===land && $("btnHint").textContent];
    });
    assert(before && after === "💡0","Druga wskazówka wskazuje miejsce, a trzecia niczego nie zmienia");
    await page.tap("#btnReset");
    await open();
    assert(await level() === ROUTE[0][0] && await page.textContent("#btnHint") === "💡0","Limit podpowiedzi nie przetrwał ponownego wejścia");

    // Cała nowa trasa prawdziwym dotykiem, przyciskiem „Dalej”.
    for (const [k,[id,plan]] of ROUTE.entries()) {
      assert(await level() === id,`Po ${ROUTE[k-1]?.[0]} powinna przyjść plansza ${id}, jest ${await level()}`);
      assert(await page.evaluate(() => !solved()),`Plansza ${id} jest wygrana na starcie`);
      if (id === 23) {
        // Goła skała nie ustępuje kilofowi, ale odpowiada iskrami. Miękka ziemia obok daje się kopać.
        const rock = () => page.evaluate(() => cells.filter(i => floor[i]>0).map(i => height[i]).join());
        const land = await rock();
        for (let n=0;n<3;n++) await stroke([[2,8],[12,8],[22,8]]);
        assert(await rock() === land && await page.evaluate(() => !done && chips && bucket>0),"Skała powinna się oprzeć kilofowi i pokazać iskry");
        await page.tap("#btnReset");
      }
      if (id === 24) {
        // Krótsza droga obok domku w obniżeniu wpuszcza statek, ale i morze na podwórko.
        await play("-2,19>12,19 -12,19>12,8 -12,8>22,8");
        assert(await page.evaluate(() => map.channel.length>0 && !done && houses.some(map.wet)),"Kanał tuż przy domku w obniżeniu powinien go zalać");
        await page.tap("#btnReset");
        // Obrót w połowie planszy niczego nie gubi.
        const [first,...rest] = plan.split(" "), land = () => page.evaluate(() => height.join()+bucket);
        await play(first);
        const kept = await land();
        await turn(840,385);
        assert(await land() === kept,"Obrót ekranu zmienił wykopany kanał");
        await play(rest[0]);
        await turn(411,840);
        await play(rest.slice(1).join(" "));
      } else await play(plan);
      assert(await seen(() => done),`Plansza ${id}: rozwiązanie dotykiem nie wygrywa, `+await page.evaluate(() => map.goals.map(g => g.icon+(g.pass ? "+" : "-")).join(" ")+" 🪣"+bucket+" 🌊"+seaLevel));
      // Morze zdążyło zalać polder, więc woda za domkniętym wałem nie znika od razu: wypompowuje ją wiatrak.
      if (id === 36) assert(await page.evaluate(() => mill!==null && !map.wet(mill)),"Woda za wałem zniknęła bez wiatraka");
      if (id === 22) {
        await page.evaluate(() => loadMission(22));
        await page.tap("#btnLang");
        assert(await page.textContent("#say") === "Let the ship pass. Connect the houses.","Plansza łącząca dwa pomysły ma własny cel w obu językach");
        await page.tap("#btnLang");
        await play(plan);
      }
      if (id === 19 || id === 34) {
        const start = JSON.parse(events.actions.filter(a => a.action === "level_start").at(-1).detail), shown = await step();
        assert(start.level === id && start.step === (id === 19 ? 4 : 48) && shown === start.step+"/49",`Ekran i dziennik powinny podawać ten sam krok trasy, jest ${shown} i ${start.step}`);
      }
      await goNext(page,"#next");
      if (id === 19) {
        // Zaliczenie nowej planszy zostaje po wyjściu z gry.
        await open();
        assert(await level() === ROUTE[1][0] && await page.evaluate(() => completed.has(19)),"Po wyjściu z gry zaliczenie planszy 19 przepadło");
      }
    }
    assert(await level() === 16,"Po ostatniej wyprawie „Dalej” prowadzi do swobodnej zabawy");
    const saved = JSON.parse(stateBox.raw);
    assert(saved.done.length === 48 && saved.hints[4] === 2 && saved.hintsAtWin[4] === 2,"Zapis zgubił zaliczenia albo zużyte podpowiedzi");
    const won = events.levels.filter(e => e.success).map(e => e.level);
    assert(ROUTE.slice(1).every(([id]) => won.includes(id)),"Dziennik powinien zapisywać stałe numery plansz: "+won);

    // Ślepe strategie: losowe kreski, samo kopanie, kreska od znaczka do znaczka, sam suwak
    // i kreski, które wygrały na wcześniejszej planszy tego samego pomysłu.
    const blind = await page.evaluate(route => {
      let seed = 7;
      const random = n => {
        seed = seed+0x6d2b79f5|0;
        let t = Math.imul(seed^seed>>>15,seed|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)%n;
      };
      const draw = (up,...spots) => {
        const painted = new Float32Array(N);
        spots.forEach((b,n) => {
          const a = spots[n-1] ?? b, dx = X(b)-X(a), dy = Y(b)-Y(a), steps = Math.max(1,Math.abs(dx),Math.abs(dy));
          for (let k=0;k<=steps;k++) sculpt(at(X(a)+Math.round(dx*k/steps),Y(a)+Math.round(dy*k/steps)),up,painted);
        });
        if (idea===7) { seaLevel=3; trapped.fill(-Infinity); } // jak po wypompowaniu
        updateMap();
      };
      const start = n => { level=n; terrain(n); flowing=true; updateMap(); };
      const tide = () => idea===13 && [-5,-4,-3,-2,-1,0,1,2,3,4,5].some(v => { seaLevel=v; updateMap(); return solved(); });
      const wins = {los:{},kilof:{},znaczki:{},suwak:{},powtorka:{}};
      for (const [k,[n]] of route.entries()) for (const [other,moves] of route.slice(0,k)) if (MAPS[n].like===MAPS[other].like) {
        start(n);
        for (const {sea,up,path} of moves) if (path) draw(up,...path.map(([x,y]) => at(x,y))); else if (sea!==undefined) { seaLevel=sea; updateMap(); }
        if (solved()) wins.powtorka[n]=other;
      }
      for (const n of Object.keys(MAPS).map(Number)) {
        const soil = !!MAPS[n].soil;
        for (const [name,chance] of [["los",45],["kilof",0]]) if (!soil || name==="los") for (let t=0;t<30;t++) {
          start(n);
          for (let k=0;k<12 && !solved();k++) {
            draw(soil || random(100)<chance,random(N),random(N));
            if (idea===13) { seaLevel=random(11)-5; updateMap(); }
          }
          if (solved()) wins[name][n]=(wins[name][n]||0)+1;
        }
        start(n);
        if (tide()) wins.suwak[n]=1;
        const spots = [...houses,...targets,...sources,...ship,...(lamp===null ? [] : [lamp])];
        for (const a of spots) for (const b of spots) if (a<b) for (const up of soil ? [true] : [true,false]) {
          start(n); draw(up,a,b); draw(up,a,b);
          if (idea!==13 ? solved() : tide()) wins.znaczki[n]=1;
        }
      }
      return wins;
    },ROUTE.map(([id,plan]) => [id,parse(plan)]));
    const lucky = Object.values(blind.los).concat(Object.values(blind.kilof));
    assert(!["suwak","znaczki","powtorka"].some(name => Object.keys(blind[name]).length),"Wygrywa sam suwak, kreska między znaczkami albo powtórka z innej planszy: "+JSON.stringify(blind));
    assert(lucky.every(n => n<=3) && lucky.reduce((a,b) => a+b,0)<=20,"Losowe kreski wygrywają za często (na 30 prób): "+JSON.stringify(blind));
    assert(!events.pageErrors.length && !events.missingAssets.length,"Błędy gry: "+events.pageErrors.concat(events.missingAssets));
    return `33 nowe plansze dotykiem, trasa 48 wypraw, stary zapis, skały, obrót, limit podpowiedzi; losowe wygrane ${lucky.reduce((a,b) => a+b,0)}`;
  } finally {
    await ctx.close();
  }
}
