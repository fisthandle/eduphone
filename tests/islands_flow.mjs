// „Wyspy i góry”: rozdziały po jednej nowości, każda wyprawa prawdziwym dotykiem, stary zapis i gracze na ślepo.
import {gentleCurve} from "./curve.mjs";
const GAME = "https://kids.local/wyspy-i-gory/index.html";

// Rozwiązanie z najmniejszą liczbą prostych kresek, jaką znalazł osobny solver. Klucz to stały numer wyprawy.
// Kreska to łamana przez pola mapy 25×25: „+” sypie, „-” kopie, „woda” otwiera źródło, „morze-3” ustawia suwak.
const SOLVED = {
  1:"+20,24>7,5", 2:"+7,12>17,12", 3:"-5,12>19,12", 4:"-12,6>1,7 -21,10>7,7 +8,24>10,9", 5:"-6,16>23,13 +21,12>10,12",
  6:"-6,8>16,17 +14,17>15,9 +15,10>15,9", 7:"-1,5>23,5 +2,18>22,18 -1,3>23,3", 8:"-2,17>22,18 +11,4>13,9 -14,3>17,18",
  9:"-7,9>3,0 +11,16>11,6 -14,8>20,20", 10:"-12,6>20,24 -3,21>10,8", 11:"-12,5>12,22 +7,9>17,9", 12:"-2,7>23,7 +19,10>19,21", 13:"morze-2",
  14:"-21,19>10,21 +11,14>21,10", 15:"-23,20>3,20 -19,9>16,6 +17,13>0,10 -24,0>2,8 +11,7>12,18 +15,9>5,16", 17:"-14,6>14,17 -14,6>14,17 -14,6>14,17",
  18:"-7,4>7,13 -7,4>7,13 -17,9>16,19 -17,9>16,19", 19:"+7,8>3,19", 20:"+2,9>21,23", 21:"+3,10>20,9", 22:"-20,9>7,9 +12,15>12,24",
  23:"-4,18>20,18 -4,18>20,18", 24:"-1,14>22,11 -1,14>22,11", 25:"-17,19>4,18 -17,19>4,18 -19,20>4,18", 26:"-6,21>20,4 +21,15>0,8 -6,21>20,4",
  27:"-17,12>0,2 +21,3>11,14 -12,15>3,0 +6,22>16,10", 28:"-17,18>2,16 +24,12>13,1 -0,10>14,20", 29:"-20,12>20,1 -0,0>18,4",
  30:"-5,20>22,19 +13,16>21,16 -9,3>6,22 -10,7>5,21", 31:"+3,19>18,14 woda", 32:"+6,7 +6,7", 33:"-15,5>22,5 +6,6>8,6 +6,6>8,6",
  34:"-11,4>1,22 -20,0>0,3 +24,13>12,22 -24,0>8,5 +14,22>21,2 +17,4>6,17", 35:"-8,1>3,24 +6,10>9,13 +3,8>19,17", 36:"-13,19>0,10 +5,9>17,16",
  37:"+20,13>6,13", 38:"-1,17>20,17 +9,9>4,14 -7,7>22,3", 39:"-1,18>13,15 +18,10>5,10 -10,7>16,7", 40:"-4,16>5,5 -19,22>19,0 +14,12>10,12",
  41:"-12,4>14,10 -9,9>18,16 +10,14>6,3", 42:"-14,3>21,18 -9,1>4,20", 43:"+10,9>15,24", 44:"-12,17>12,24 -12,17>12,24 morze-3",
  45:"-4,20>19,18 +15,5>15,9 morze-1", 46:"+17,5>3,3 morze-2", 47:"-23,18>8,12 +7,20>13,17 -17,11>11,10 +3,19>5,6 woda",
  48:"-8,8>16,8 -8,11>16,11 +6,7>6,13 +14,16>18,12 woda", 49:"+18,6>1,23 woda", 50:"+9,15>9,7", 51:"+9,6>15,18 +11,10>13,14", 52:"-10,8>10,16",
  53:"-13,5>20,5 +8,9>8,16", 54:"-9,13>15,13 +5,5>8,7", 55:"-4,6>20,6 -4,6>20,6", 56:"-19,20>20,9", 57:"-5,4>6,20", 58:"+11,8>15,8",
  59:"+13,12>18,12 woda", 60:"-5,14>19,13", 61:"-18,13>18,22", 62:"+16,9>16,15", 63:"+9,11>15,11", 64:"-12,21>12,15", 65:"+15,8>15,15",
  66:"+12,9>12,16", 67:"-16,4>22,4 +8,9>8,16", 68:"-3,11>14,11 -3,11>14,11",
  69:"-9,14>15,14 +10,6>14,6 woda"
};
const parse = plan => plan.split(" ").map(move => move === "woda" ? {water:true} : move.startsWith("morze") ? {sea:+move.slice(5)} :
  {up:move[0] === "+", path:move.slice(1).split(">").map(spot => spot.split(",").map(Number))});
// Każdy odcinek łamanej to osobna kreska, a puszczenie wody i suwak liczą się jak jedna.
const effort = id => parse(SOLVED[id]).reduce((sum,{path}) => sum+Math.max(1,(path?.length ?? 0)-1),0);

// Zapis zrobiony przez grę sprzed rozdziałów: jedenaście pierwszych kroków dawnej trasy, podpowiedzi na wyprawach 4 i 22.
const OLD = {lang:"pl",level:22,courseSig:"48:180xfzf",done:[1,2,3,19,23,20,24,4,21,5,17],hints:{4:2,22:1},hintsAtWin:{4:2}};

export async function islandsFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true,isMobile:true});
  const stateBox = {raw:JSON.stringify(OLD)};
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
  const level = () => page.evaluate(() => level);
  const step = () => page.textContent("#btnLevels");
  const finger = (type,...spots) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:spots});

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
    await finger("touchStart",first);
    for (const spot of rest) await finger("touchMove",spot);
    await page.waitForTimeout(90); // nawet krótkie dotknięcie palca tyle trwa
    await finger("touchEnd");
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
  const pick = async id => {
    await page.tap("#btnLevels");
    await page.tap(`#choices [data-level="${id}"]`);
  };
  // Lista wypraw widziana oczami dziecka: jeden rząd to jeden rozdział.
  async function list() {
    await page.tap("#btnLevels");
    const tiles = await page.evaluate(() => {
      const all = [...document.querySelectorAll("#choices button")], rows = [...new Set(all.map(b => b.parentElement))];
      return all.map(b => ({id:+b.dataset.level,row:rows.indexOf(b.parentElement),name:b.ariaLabel,solved:b.classList.contains("solved"),label:b.innerText.trim()}));
    });
    await page.tap("#closePicker");
    return tiles;
  }

  // Czego trzeba na wyprawie: widać to po znaczkach celów, przyciskach i terenie.
  const needs = ids => page.evaluate(ids => Object.fromEntries(ids.map(id => {
    loadMission(id);
    const shown = id => $(id).offsetParent !== null, goals = map.goals.map(g => g.icon), has = icon => goals.includes(icon);
    const dig = shown("dig"), bucket = shown("bucket");
    const own = [MAPS[id]?.goal,MAPS[id]?.hint,MAPS[id]?.win].filter(Boolean);
    return [id,{silent:!$("say").textContent || own.some(key => !LINES.pl[key] || !LINES.en[key]), free:dig && !bucket, won:solved(), things:Object.entries({
      "wyspa":has("🏝️"), "sucha droga":has("🥾"), "kilof":dig, "statek":has("⛵"),
      "budowanie z wykopu":dig && bucket && shown("raise"), "mało ziemi":bucket && !dig,
      "skała":dig && cells.some(i => bare(i) && height[i]>seaLevel), "suchy domek":has("🏠") || has("🏘️"),
      "śnieg":has("❄️"), "źródło":shown("rain"), "dwa sady":goals.filter(icon => icon === "🍎").length === 2, "dwie odnogi":has("↙️"),
      "poziom morza":shown("sea"), "przypływ":shown("tide"), "wysoka fala":has("🧱"), "zatoka":idea === 4 && has("⚓"),
      "powódź":idea === 11, "falochron":idea === 12, "dwie rzeki":has("🟤"), "jezioro w kraterze":idea === 14
    }).filter(([,needed]) => needed).map(([thing]) => thing)}];
  })),ids);

  // Układ i lista w trzech rozmiarach, na wyprawie z największą liczbą narzędzi.
  async function screens() {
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
        const box = $("choices").getBoundingClientRect(), close = $("closePicker").getBoundingClientRect(), problems = [];
        const inside = r => r.left>=box.left && r.right<=box.right && r.top>=box.top-1 && r.bottom<=box.bottom+1;
        if (!inside(document.querySelector("#choices .current").getBoundingClientRect())) problems.push("bieżącej wyprawy nie widać od razu");
        if (close.height<44 || close.top<box.bottom || close.bottom>innerHeight) problems.push("„Wróć” jest ucięte albo zasłania wyprawy");
        for (const b of document.querySelectorAll("#choices button")) {
          b.scrollIntoView({block:"nearest"});
          const r = b.getBoundingClientRect(), icon = b.parentElement.firstElementChild;
          if (r.width<44 || r.height<44 || !inside(r) || r.left<68 && r.top<56 || r.left<icon.getBoundingClientRect().right || b.scrollWidth>b.clientWidth || icon.scrollWidth>icon.clientWidth+1 ||
            document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)!==b) problems.push("kafelek "+b.textContent);
        }
        $("choices").scrollTop = 0;
        return problems;
      });
      assert(!bad.length,`${width}×${height}: lista wypraw: ${bad}`);
      // Lista przesuwa się palcem, a przesunięcie nie otwiera wyprawy.
      const [x,y] = await page.evaluate(() => { const r = $("choices").getBoundingClientRect(); return [r.x+r.width*.3,r.bottom-30]; });
      await finger("touchStart",{x,y});
      for (let k=1;k<=6;k++) {
        await page.waitForTimeout(16);
        await finger("touchMove",{x,y:y-20*k});
      }
      await finger("touchEnd");
      assert(await seen(() => $("choices").scrollTop>40) && await page.isVisible("#closePicker"),`${width}×${height}: lista wypraw nie przesuwa się palcem`);
      await page.tap("#closePicker");
    }
  }

  // Skąpe wiaderko: pudło je opróżnia i nic nie zalicza, a limit podpowiedzi przeżywa reset i wyjście z gry.
  async function scarcity() {
    await pick(19);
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

    // Podpowiedzi: druga wskazuje miejsce, trzeciej nie ma.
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
    assert(await level() === 19 && await page.textContent("#btnHint") === "💡0","Limit podpowiedzi nie przetrwał ponownego wejścia");
  }

  // Jedna wyprawa od początku do wygranej.
  async function solve(id,place,{practice}) {
    const start = JSON.parse(events.actions.filter(a => a.action === "level_start").at(-1).detail), shown = await step();
    assert(start.level === id && start.step === place && shown.startsWith(place+"/"),`Wyprawa ${id} jest na kroku ${place}, a ekran i dziennik podają ${shown} i ${start.step}`);
    assert(start.scored === !practice && start.practice === practice,`Wyprawa ${id}: dziennik źle opisuje rozgrzewkę: `+JSON.stringify(start));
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
    }
    if (id === 22) {
      // Obrót w połowie wyprawy niczego nie gubi, a cel jest po polsku i po angielsku.
      await page.tap("#btnLang");
      assert(await page.textContent("#say") === "Let the ship pass. Connect the houses.","Wyprawa łącząca dwa pomysły ma własny cel w obu językach");
      await page.tap("#btnLang");
      const [first,...rest] = SOLVED[id].split(" "), land = () => page.evaluate(() => height.join()+bucket);
      await play(first);
      const kept = await land();
      await turn(840,385);
      assert(await land() === kept,"Obrót ekranu zmienił wykopany kanał");
      await play(rest.join(" "));
      await turn(411,840);
    } else await play(SOLVED[id]);
    assert(await seen(() => done),`Wyprawa ${id}: rozwiązanie dotykiem nie wygrywa, `+await page.evaluate(() => map.goals.map(g => g.icon+(g.pass ? "+" : "-")).join(" ")+" 🪣"+bucket+" 🌊"+seaLevel));
  }

  // Ślepi gracze na prawdziwych regułach gry: losowe kreski, samo kopanie, kreska między znaczkami, sam suwak
  // i kreski, które wygrały na wcześniejszej wyprawie z tym samym pomysłem.
  const blind = route => page.evaluate(route => {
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
    return route.map(([id,moves],k) => {
      let seed = id, luck = 0;
      const random = n => {
        seed = seed+0x6d2b79f5|0;
        let t = Math.imul(seed^seed>>>15,seed|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)%n;
      };
      start(id);
      const tools = only ? [only==="raise" ? 100 : 0] : [45,0], cheats = [];
      for (const chance of tools) {
        let wins = 0;
        for (let game=0;game<40;game++) {
          start(id);
          for (let k=0;k<12 && !solved();k++) {
            if (only!=="sea") draw(random(100)<chance,random(N),random(N));
            if (idea===13) { seaLevel=random(11)-5; updateMap(); }
          }
          wins += solved();
        }
        luck = Math.max(luck,wins/40);
      }
      start(id);
      if (tide()) cheats.push("sam suwak");
      const spots = [...houses,...targets,...sources,...ship,...(lamp===null ? [] : [lamp])];
      for (const a of spots) for (const b of spots) if (a<b) for (const up of only ? [only==="raise"] : [true,false]) {
        start(id); draw(up,a,b); draw(up,a,b);
        if (solved() || tide()) cheats.push("kreska między znaczkami");
      }
      for (const [other,old] of route.slice(0,k)) if ((MAPS[id]?.like ?? id)===(MAPS[other]?.like ?? other)) {
        start(id);
        for (const {sea,up,path} of old) if (path) draw(up,...path.map(([x,y]) => at(x,y))); else if (sea!==undefined) { seaLevel=sea; updateMap(); }
        if (solved()) cheats.push("powtórka wyprawy "+other);
      }
      return {id,practice,luck,cheats:[...new Set(cheats)]};
    });
  },route.map(id => [id,parse(SOLVED[id])]));

  try {
    await open();
    const opened = await level(), tiles = await list(), route = tiles.map(t => t.id).slice(0,-1), chapters = [];
    for (const {id,row} of tiles.slice(0,-1)) (chapters[row] ??= []).push(id);

    // Jedna nowość na rozdział, a nowy rozdział nie zaczyna się trudniej, niż skończył się poprzedni.
    const boards = await needs(route);
    gentleCurve(assert,"wyspy",chapters,{uses:id => boards[id].things,effort,
      // Po dwie: sypanie na wyspę i na drogę to ten sam gest, a kilof, statek i wał wracają na każdej następnej wyprawie z kopaniem albo z zatoką.
      fewer:{"wyspa":2,"sucha droga":2,"kilof":2,"statek":2,"wysoka fala":2}});
    const wrong = (what,check) => assert(!route.some(id => check(boards[id])),what+": "+route.filter(id => check(boards[id])));
    wrong("Wyprawy bez zdania lektora",b => b.silent);
    wrong("Wyprawy wygrane na starcie",b => b.won);
    wrong("Kilof bez wiaderka, chociaż pomoc obiecuje, że ziemia do niego trafia",b => b.free);

    // Stare zaliczenia i zużyte podpowiedzi zostają przy swoich wyprawach, a gra zaczyna od pierwszego braku.
    assert(tiles.at(-1).id === 16 && new Set(route).size === route.length && tiles.every((t,k) => t.name && t.label.startsWith(k+1)),"Lista powinna mieć nazwane kafelki po kolei i kreator na końcu");
    assert(route.length === Object.keys(SOLVED).length && route.every(id => SOLVED[id]),"Na trasie jest wyprawa bez rozwiązania w teście: "+route.filter(id => !SOLVED[id]));
    assert(tiles.filter(t => t.solved).map(t => t.id).sort((a,b) => a-b).join() === OLD.done.toSorted((a,b) => a-b).join(),"Stare zaliczenia przeszły na inne wyprawy");
    const gaps = route.filter(id => !OLD.done.includes(id));
    assert(opened === gaps[0],"Stary zapis powinien otworzyć pierwszą niezaliczoną wyprawę, a otworzył "+opened);
    for (const [id,left] of [[4,"💡0"],[22,"💡1"]]) {
      await pick(id);
      assert(await level() === id && await page.textContent("#btnHint") === left,`Wyprawa ${id} powinna pamiętać zużyte podpowiedzi`);
    }
    await screens();
    await scarcity();

    // Cała trasa przyciskiem „Dalej”, a zaliczone wcześniej wyprawy z listy.
    const report = await blind(route), practice = id => report.find(b => b.id === id).practice;
    await pick(gaps[0]);
    for (const [k,id] of gaps.entries()) {
      assert(await level() === id,`Po ${gaps[k-1]} powinna przyjść wyprawa ${id}, jest ${await level()}`);
      await solve(id,route.indexOf(id)+1,{practice:practice(id)});
      if (id === 36) {
        // Gdy morze zdąży zalać polder, woda za domkniętym wałem nie znika od razu: wypompowuje ją wiatrak.
        await page.tap("#btnReset");
        await play("-7,12>16,12 -7,12>16,12 +4,8>4,15 +8,19>16,19");
        assert(await seen(() => done) && await page.evaluate(() => mill!==null && !map.wet(mill)),"Woda za wałem zniknęła bez wiatraka");
      }
      await goNext(page,"#next");
      if (k === 1) {
        await open();
        assert(await level() === gaps[2] && await page.evaluate(id => completed.has(id),id),"Po wyjściu z gry zaliczenie wyprawy przepadło");
      }
    }
    assert(await level() === 16,"Po ostatniej wyprawie „Dalej” prowadzi do kreatora świata");
    const sandbox = JSON.parse(events.actions.filter(a => a.action === "level_start").at(-1).detail);
    assert(sandbox.scored === false && !sandbox.practice,"Kreator świata nie jest ani oceniany, ani rozgrzewką");
    for (const id of OLD.done) {
      await pick(id);
      await solve(id,route.indexOf(id)+1,{practice:practice(id)});
    }
    const saved = JSON.parse(stateBox.raw);
    assert(saved.done.length === route.length && saved.hints[4] === 2 && saved.hintsAtWin[4] === 2,"Zapis zgubił zaliczenia albo zużyte podpowiedzi");
    const won = events.levels.filter(e => e.success).map(e => e.level);
    assert(gaps.slice(2).concat(OLD.done).every(id => won.includes(id)),"Dziennik powinien zapisywać stałe numery wypraw: "+won);

    // Rozgrzewka to wyprawa, której nie da się naprawdę przegrać. Na pozostałych ślepi gracze przegrywają i nie dochodzą do połowy trasy.
    const odds = ({id,luck}) => id+": "+Math.round(100*luck)+"%", warmups = report.filter(b => b.practice), scored = report.filter(b => !b.practice);
    assert(warmups.every(b => b.luck>.25),"Rozgrzewka, na której można przegrać, powinna być oceniana: "+warmups.filter(b => b.luck<=.25).map(odds));
    assert(scored.every(b => b.luck<=.25 && !b.cheats.length),"Wygrana na ślepo: "+scored.filter(b => b.luck>.25 || b.cheats.length).map(b => odds(b)+" "+b.cheats));
    const lucky = warmups.length+scored.reduce((sum,b) => sum+b.luck,0);
    assert(lucky<route.length/2,`Ślepy gracz przechodzi średnio ${lucky.toFixed(1)} z ${route.length} wypraw, czyli połowę trasy`);
    assert(!events.pageErrors.length && !events.missingAssets.length,"Błędy gry: "+events.pageErrors.concat(events.missingAssets));
    return `${chapters.length} rozdziałów, ${route.length} wypraw dotykiem, stary zapis, skały, obrót, limit podpowiedzi; na ślepo ${lucky.toFixed(1)} wyprawy`;
  } finally {
    await ctx.close();
  }
}
