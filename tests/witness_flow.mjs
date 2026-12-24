// Akademia Detektywa, „Zapytaj świadka”: poszlak nie ma, trzeba je zdobyć pytaniami. Liczy się tylko trafny wybór pytań.
// Czas i animacje stoją, a przewija je test, więc wynik nie zależy od tempa komputera. Palec i rysowanie są prawdziwe.
const ID = "akademia-detektywa", FIRST = 19, CASES = 24, LAST = FIRST+CASES-1;
const sorted = list => [...list].sort().join("");
const pairs = list => list.flatMap((a,i) => list.slice(i+1).map(b => [a,b]));
const sets = (list,size) => size ? list.flatMap((a,i) => sets(list.slice(i+1),size-1).map(rest => [a,...rest])) : [[]];
const orders = (list,size) => size ? list.flatMap(a => orders(list.filter(b => b!==a),size-1).map(rest => [a,...rest])) : [[]];
// Co widać na obrazku, gdy patrzy się na jeden znak: kolor szalika albo „ma / nie ma”. Osobny zapis, nie funkcja z gry.
const look = (person,sign) => sign==="w" ? person[0] : person.slice(1).includes(sign);
const alike = (a,b,signs) => signs.every(sign => look(a,sign)===look(b,sign));

export async function witnessFlow(browser,{attachKidsEnv,startGame,assert}) {
  async function open({state,width = 411,height = 840,begin = true} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage();
    page.setDefaultTimeout(30_000); // na zajętym komputerze zwykłe dotknięcie potrafi czekać kilka sekund
    const stateBox = {raw:JSON.stringify(state)};
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.said = [];
      window.sounds = 0;
      const {speakSeq} = KidsBridge, {start} = AudioScheduledSourceNode.prototype;
      for (const name of ["speak","speakCheer","speakAdd","speakLang","speakLangCheer"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { said.push(text); speak(text,...rest); };
      }
      KidsBridge.speakSeq = json => { said.push(...JSON.parse(json).map(line => line.text)); speakSeq(json); };
      AudioScheduledSourceNode.prototype.start = function(...when) { sounds++; return start.apply(this,when); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+ID+"/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate",{playbackRate:0});
    if (begin) await startGame(page);
    let mark = 0;
    const g = {page, events, stateBox, wait:ms => page.clock.runFor(ms),
      // Sam wysłany dotyk niczego nie dowodzi, dopiero `click` w grze.
      async touch(where) {
        const box = await page.locator(where).boundingBox();
        await page.evaluate(() => { window.tapped = new Promise(done => addEventListener("click",() => done(true),{once:true,capture:true})); });
        await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
        const clicked = page.evaluate(() => window.tapped);
        assert(await Promise.race([clicked,new Promise(done => setTimeout(done,20_000))]),"Połknięte dotknięcie "+where);
      },
      pick:async id => {
        await g.touch("#lvlLabel");
        await g.touch(`#levels button:nth-child(${await page.evaluate(id => ROUTE.indexOf(id)+1,id)})`);
      },
      actions:name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      heard:async () => { const all = await page.evaluate(() => said), fresh = all.slice(mark); mark = all.length; return fresh; },
      // To, co widzi dziecko, plus zapis osób z ekranu.
      see:() => page.evaluate(() => {
        const photos = [...document.querySelectorAll("#board .photo")], where = test => photos.flatMap((el,i) => test(el) ? [i] : []);
        const glow = el => getComputedStyle(el,"::after").animationName!=="none";
        const signs = [...document.querySelectorAll("#clues > *")];
        return {level, people:current.candidates, out:where(el => el.matches(".out")).join(), lit:where(el => el.matches(".lit")).join(), pulse:where(glow).join(),
          signs:signs.map(el => el.dataset.sign || "").join(), cards:signs.flatMap(el => el.dataset.clue || []), glowing:signs.filter(glow).length,
          trace:signs.map(el => el.querySelectorAll(".heads svg:not(.gone)").length).join(), step:document.querySelector("#lvlLabel").textContent.trim(),
          left:document.querySelectorAll("#asks svg:not(.used)").length, tool:document.querySelector("#tools [aria-pressed=true]")?.id,
          asleep:document.querySelector("#owl").matches(".asleep"), solved:document.querySelector("#folder").open};
      }),
      close:async () => {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        await ctx.close();
        assert(!errors.length,"Błędy strony: "+errors.join(", "));
      }};
    return g;
  }
  const photo = i => `#board .photo:nth-child(${i+1})`, sign = s => `#clues [data-sign="${s}"]`;
  const isNew = page => page.evaluate(() => typeof ROUTE!=="undefined" && !!current.signs);

  // Wszystkie sprawy prawdziwym dotykiem, tak jak rozwiązuje je ktoś, kto patrzy i myśli: pyta o znaki, które rozróżniają wszystkich.
  async function thinker(from,to) {
    const others = Array.from({length:LAST},(_,i) => i+1).filter(id => id<from || id>to);
    const g = await open({state:{solved:others,level:1}}), {page,events} = g, lines = await page.evaluate(() => LINES.pl);
    assert(await isNew(page),"Brak spraw ze świadkiem: gra otworzyła sprawę "+(await page.evaluate(() => level)));
    for (let id=from; id<=to; id++) {
      await g.wait(12_000);
      const voice = await g.heard();
      assert(id>=from+2 || voice.includes(lines.witness),"Sprawa "+id+": lektor nie mówi, co robić: "+voice);
      const start = await g.see(), {people} = start, all = "whos".split("");
      assert(start.level===id && !start.cards.length && sorted(start.signs.split(","))===sorted(all),"Sprawa "+id+": na początku "+JSON.stringify(start));
      assert(new Set(people).size===people.length,"Sprawa "+id+": dwie takie same osoby");
      if (id<FIRST+2) assert(start.glowing===4 && !start.pulse,"Sprawa "+id+": najpierw mają pulsować znaki "+JSON.stringify(start));
      const good = sets(all,start.left).filter(chosen => pairs(people).every(([a,b]) => !alike(a,b,chosen)));
      assert(good.length===1,"Sprawa "+id+": zestawów pytań, które rozróżniają wszystkich, jest "+good.length);
      const asked = [];
      let fitting = people;
      for (const s of good[0]) {
        const same = p => fitting.filter(q => look(q,s)===look(p,s)).length, most = Math.max(...fitting.map(same));
        await g.touch(sign(s));
        asked.push(s);
        const [answer] = await g.heard(), clue = Object.keys(lines).find(key => lines[key]===answer), now = await g.see();
        fitting = fitting.filter(p => (/^no/.test(clue) ? !look(p,s) : s==="w" ? clue.startsWith({r:"red",g:"green",y:"yellow"}[p[0]]) : look(p,s)));
        assert(fitting.length===most,`Sprawa ${id}: po pytaniu ${s} zostaje ${fitting.length}, a mogło ${most}`);
        assert(now.cards.includes(clue) && now.cards.length===asked.length && now.left===start.left-asked.length && !now.signs.includes(s),"Sprawa "+id+": odpowiedź „"+answer+"” nie leży na stole "+JSON.stringify(now));
        assert(!now.out,"Sprawa "+id+": gra skreśla za dziecko");
        if (id<FIRST+2) assert(now.pulse==="0,1" && !now.glowing,"Sprawa "+id+": po odpowiedzi mają pulsować portrety "+JSON.stringify(now));
      }
      assert(fitting.length===1,"Sprawa "+id+": po dobrych pytaniach pasuje "+fitting.length);
      assert((await g.see()).asleep,"Sprawa "+id+": pytania się skończyły, a sowa nie śpi");
      const guilty = people.indexOf(fitting[0]);
      for (const i of people.keys()) if (i!==guilty) await g.touch(photo(i));
      const last = await g.see();
      assert(last.tool==="point" && last.pulse===String(guilty) && !last.solved,"Sprawa "+id+": po skreśleniu innych "+JSON.stringify(last));
      await g.touch(photo(guilty));
      const result = events.levels.at(-1);
      assert((await g.see()).solved && result.success && result.level===id && !result.mistakes && !result.hints,"Sprawa "+id+": "+JSON.stringify(result));
      assert(await page.locator("#proof button").count()===asked.length,"Sprawa "+id+": dowód nie pokazuje pytań po kolei");
      await g.heard();
      if (id<to) await g.touch("#folder .play");
    }
    await g.close();
    return to-from+1;
  }

  // Każdy możliwy zestaw pytań w każdej sprawie, potem wskazanie kogoś, kto pasuje. Wygrywa dokładnie jeden,
  // a od czwartej sprawy nie trafia w niego pytanie po kolei ani szalik i dalej po kolei. Kliknięcia idą prosto w przyciski gry.
  async function guesser() {
    const g = await open({state:{solved:[1,2]}}), {page,events} = g;
    assert(await isNew(page),"Brak spraw ze świadkiem");
    const results = await page.evaluate(({FIRST,LAST}) => {
      const sets = (list,size) => size ? list.flatMap((a,i) => sets(list.slice(i+1),size-1).map(rest => [a,...rest])) : [[]];
      const tap = selector => document.querySelector(selector).click();
      const out = [];
      for (let id=FIRST; id<=LAST; id++) {
        start(id);
        const signs = [...document.querySelectorAll("#clues .sign")].map(el => el.dataset.sign), count = document.querySelectorAll("#asks svg").length;
        const play = (chosen,point) => {
          start(id);
          chosen.forEach(s => tap(`[data-sign="${s}"]`));
          tap("#point");
          point();
          const won = document.querySelector("#folder").open;
          document.querySelector("#folder").close();
          return won;
        };
        const cards = () => [...document.querySelectorAll("#clues .clue")].map(el => el.dataset.clue);
        const fitting = () => current.candidates.findIndex(p => cards().every(clue => fits(p,clue)));
        const wins = sets(signs,count).filter(chosen => play(chosen,() => document.querySelectorAll(".photo")[fitting()].click())).map(chosen => chosen.join(""));
        const hasty = [...current.candidates.keys()].filter(i => play([],() => document.querySelectorAll(".photo")[i].click())).length;
        out.push({id,signs:signs.join(""),count,wins,hasty,people:current.candidates,culprit:current.culprit});
      }
      return out;
    },{FIRST,LAST});
    const ladder = [[2,1,3],[3,1,2],[4,2,7],[5,2,3],[6,3,4],[8,3,5]].flatMap(([people,count,times]) => Array(times).fill(people+"/"+count));
    const steps = results.map(r => r.people.length+"/"+r.count).join();
    assert(steps===ladder.join(),"Drabina osób i pytań: "+steps);
    for (const {id,signs,count,wins,hasty,people,culprit} of results) {
      assert(wins.length===1 && !hasty,`Sprawa ${id}: wygrywa zestawów ${wins.length} (${wins}), a bez pytania ${hasty}`);
      // W żadnej kolejności pytań świadek nie zdradza więcej, niż musi: zawsze zostaje największa grupa.
      for (const order of orders([...signs],count)) order.reduce((fitting,s) => {
        const same = p => fitting.filter(q => look(q,s)===look(p,s)), kept = same(culprit);
        assert(fitting.every(p => same(p).length<=kept.length),`Sprawa ${id}: przy pytaniach ${order.join("")} odpowiedź „${s}” zostawia za mało osób`);
        return kept;
      },people);
      if (id<FIRST+3) continue;
      const rest = signs.replace("w",""), blind = [signs.slice(0,count),signs.slice(-count),...count>1 ? ["w"+rest.slice(0,count-1),"w"+rest.slice(1-count)] : []];
      assert(!blind.some(b => sorted(b)===sorted(wins[0])),`Sprawa ${id}: wystarcza pytać po kolei, znaki ${signs}, dobre ${wins[0]}`);
    }
    assert(sorted(new Set(results.slice(0,3).map(r => r.wins[0])))==="hos","Pierwsze trzy sprawy mają pytać o trzy różne rzeczy");
    // Od szóstej sprawy odruch „najpierw szalik, a dalej zawsze tak samo” przegrywa co najmniej dwie sprawy na trzy.
    const late = results.slice(5);
    for (const order of orders([..."hos"],3)) {
      const won = late.filter(r => sorted(["w",...order].slice(0,r.count))===sorted(r.wins[0])).length;
      assert(won<=late.length/3,`Od szóstej sprawy kolejność w${order.join("")} wygrywa ${won} z ${late.length}`);
    }
    assert(results.slice(5,12).filter(r => !r.wins[0].includes("w")).length>=3,"Przy czterech osobach szalik pomaga za często");
    assert(events.levels.every(l => !l.success || !l.mistakes),"Wygrana po zgadywaniu udaje czystą");
    await g.close();
  }

  // Wskazanie przed czasem: widać drugą pasującą osobę, sprawa zaczyna się od nowa, a na znakach zostaje ślad.
  async function hasty() {
    const g = await open({state:{solved:[1,2],hints:{25:1}}}), {page,events} = g, lines = await page.evaluate(() => LINES.pl);
    assert(await isNew(page),"Brak spraw ze świadkiem");
    await g.pick(25);
    await g.wait(12_000);
    const {people} = await g.see(), [red,green,yellow] = "rgy".split("").map(c => people.filter(p => p[0]===c).length);
    assert(Math.max(red,green,yellow)>1,"Sprawa 25 nie nadaje się do tej próby");
    await g.heard();
    await g.touch(sign("w"));
    const color = people.filter(p => people.filter(q => q[0]===p[0]).length>1).map(p => people.indexOf(p));
    await g.touch(sign("h"));
    await g.heard();
    // Pytania się skończyły: kolejny znak już nic nie mówi, ale też nie milczy.
    const spent = await g.see(), sounds = await page.evaluate(() => window.sounds);
    await g.touch(sign("o"));
    const refused = await g.see();
    assert(refused.cards.join()===spent.cards.join() && await page.evaluate(() => window.sounds)>sounds && refused.pulse.length && !(await g.heard()).length,
      "Pytanie po limicie: "+JSON.stringify(refused));
    await g.touch("#point");
    await g.touch(photo(color[0]));
    const shown = await g.see(), said = await g.heard();
    assert(shown.lit===color.slice(0,2).join() && shown.cards.length===2 && !shown.solved && said.join()===lines.also,"Strzał: "+JSON.stringify([shown,said]));
    await g.wait(3000);
    assert((await g.see()).cards.length===2,"Kartki znikają, zanim da się je porównać");
    await g.wait(2500);
    const again = await g.see();
    assert(!again.cards.length && again.left===2 && again.lit===shown.lit && again.people.join()===people.join(),"Po strzale sprawa nie zaczyna się od nowa z tymi samymi osobami "+JSON.stringify(again));
    const trace = again.signs.split(",").map((s,i) => [s,+again.trace.split(",")[i]]).filter(([,n]) => n).map(([s,n]) => s+n);
    assert(sorted(trace)===sorted(["w2","h2"]),"Ślad pytań: "+trace);
    const fail = events.levels.at(-1);
    assert(fail.level===25 && !fail.success && fail.mistakes===1 && events.levels.length===1,"Strzał w dzienniku: "+JSON.stringify(events.levels));

    // Drugi strzał: dotknięcie planszy skraca czekanie, ale nie to samo stuknięcie co wskazanie. Żarówka nic nie kosztuje.
    const strike = async () => { await g.touch("#point"); await g.touch(photo(color[0])); };
    await strike();
    const second = await g.see();
    await g.touch(photo(color[0]));
    assert(second.lit.split(",").length===2 && (await g.see()).lit===second.lit && events.levels.length===1,"Podwójne stuknięcie kończy pokaz pary");
    await g.wait(800);
    await g.touch("#hintBtn");
    assert(events.levels.length===2 && !g.actions("hint").length,"Żarówka w czasie pokazu pary podpowiada, zamiast zacząć sprawę od nowa");
    assert(await page.textContent("#hintBtn")==="💡1","Nowe podejście zmienia liczbę podpowiedzi");
    // Po trzecim podejściu lista spraw pokazuje wyjście. Każde podejście liczy się raz.
    assert(!await page.locator("[data-kids-exit]").count(),"Wyjście po dwóch podejściach");
    await strike();
    await g.wait(800);
    await g.touch(sign("o"));
    assert(events.levels.length===3 && await page.locator("#lvlLabel[data-kids-exit]").count()===1,"Brak wyjścia po trzech podejściach");
    assert(!(await g.see()).cards.length,"Dotknięcie w czasie pokazu pary od razu pyta");

    // Wygrana po zgadywaniu nie udaje samodzielnej.
    const [s1,s2] = sets("whos".split(""),2).find(chosen => pairs(people).every(([a,b]) => !alike(a,b,chosen)));
    await g.touch(sign(s1));
    await g.touch(sign(s2));
    await g.touch("#point");
    const cards = (await g.see()).cards;
    await g.touch(photo(await page.evaluate(cards => current.candidates.findIndex(p => cards.every(c => fits(p,c))),cards)));
    const win = events.levels.at(-1);
    assert(win.success && win.level===25 && win.mistakes===3,"Wygrana po trzech strzałach: "+JSON.stringify(win));
    await g.close();
  }

  // Żarówka: dwie osoby, które wciąż pasują i różni je jeden znak. Limit dwóch przetrwa ↺ i ponowne wejście. Po angielsku, w poziomie.
  async function bulb() {
    const g = await open({state:{lang:"en",solved:[1,2]},width:840,height:385}), {page,stateBox} = g, lines = await page.evaluate(() => LINES.en);
    assert(await isNew(page),"Brak spraw ze świadkiem");
    await g.pick(40);
    await g.wait(12_000);
    const {people} = await g.see(), taught = [];
    for (let k=0; k<2; k++) {
      await g.heard();
      await g.touch("#hintBtn");
      const seen = await g.see(), [a,b] = seen.lit.split(",").map(i => people[i]);
      const differ = "whos".split("").filter(s => look(a,s)!==look(b,s));
      assert(seen.lit.split(",").length===2 && differ.length===1 && seen.signs.includes(differ[0]) && !seen.out && !seen.cards.length,"Podpowiedź "+(k+1)+": "+JSON.stringify([a,b,seen]));
      assert((await g.heard()).join()===lines.tip,"Podpowiedź bez „"+lines.tip+"”");
      taught.push(differ[0]);
    }
    assert(taught[0]!==taught[1],"Druga podpowiedź uczy tego samego: "+taught);
    await g.touch("#resetBtn");
    assert(await page.textContent("#hintBtn")==="💡0","↺ odnawia podpowiedzi");
    await g.touch("#owl");
    await g.wait(6000);
    assert((await g.heard()).includes(lines.witness),"Sowa nie powtarza, co robić");
    await g.touch("#helpBtn");
    assert((await g.heard()).join()===lines.interview,"Pomoc nie mówi o świadku");
    const later = await open({state:JSON.parse(stateBox.raw),width:840,height:385});
    assert((await later.see()).level===40 && await later.page.textContent("#hintBtn")==="💡0","Ponowne wejście odnawia podpowiedzi");
    await later.close();
    await g.close();
  }

  // Zapis sprzed nowych spraw: wszystkie zaliczenia i podpowiedzi zostają, a gra otwiera najniższą nową.
  async function oldSave() {
    const solved = Array.from({length:18},(_,i) => i+1);
    const g = await open({state:{level:18,lang:"pl",solved,hints:{3:1,5:2},hintsAtWin:{5:2},flow:{level:18},courseSig:"18:16bkqnx"}}), {page,stateBox} = g;
    assert(await isNew(page),"Stary zapis nie prowadzi do nowych spraw, otwarta "+(await page.evaluate(() => level)));
    const seen = await g.see(), saved = JSON.parse(stateBox.raw);
    assert(seen.level===FIRST && seen.step==="3" && saved.solved.join()===solved.join() && saved.hints[5]===2 && saved.hints[3]===1,"Stary zapis: "+JSON.stringify([seen.step,saved]));
    await g.touch("#lvlLabel");
    const list = await page.evaluate(() => [...document.querySelectorAll("#levels button")].map(b => b.matches(".done")));
    assert(list.length===18+CASES && list.filter(Boolean).length===18 && list[0] && list[1] && !list[2] && !list[3] && list[4],"Lista po starym zapisie: "+list.map(Number).join(""));
    await g.touch("#levels button:nth-child(10)");
    assert((await g.see()).level===5 && await page.textContent("#hintBtn")==="💡0","Dawna sprawa odzyskuje zużyte podpowiedzi");
    await g.close();
  }

  // Każdy skład osób w trzech układach: nic nie wystaje, nie nachodzi na siebie ani na natywną strzałkę, wszystko ma 44 px.
  async function layout(width,height) {
    const g = await open({state:{solved:[1,2]},width,height}), {page} = g;
    assert(await isNew(page),"Brak spraw ze świadkiem");
    const wrong = await page.evaluate(ids => ids.flatMap(id => {
      start(id);
      const bad = [], check = when => {
        document.querySelectorAll(".turn,.hop").forEach(el => el.classList.remove("turn","hop")); // animacje stoją, a liczy się układ po nich
        const all = [...document.querySelectorAll("#desk button")].filter(b => b.offsetParent), boxes = all.map(b => b.getBoundingClientRect());
        boxes.forEach((a,i) => {
          const name = `${id} ${when} ${all[i].id || all[i].className}`;
          if (a.left<0 || a.top<0 || a.right>innerWidth+.5 || a.bottom>innerHeight+.5) bad.push(name+" wystaje");
          if (a.width<44 || a.height<44) bad.push(name+` ma ${Math.round(a.width)}×${Math.round(a.height)}`);
          if (a.left<68 && a.top<56) bad.push(name+" pod strzałką wstecz");
          boxes.slice(i+1).forEach((b,j) => {
            if (Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) bad.push(name+" nachodzi na "+(all[i+1+j].id || all[i+1+j].className));
          });
          for (const art of all[i].querySelectorAll("svg")) {
            const r = art.getBoundingClientRect();
            if (r.left<a.left-2 || r.right>a.right+2 || r.top<a.top-2 || r.bottom>a.bottom+2 || !r.width || !r.height) bad.push(name+": rysunek poza przyciskiem");
          }
        });
        const faces = [...document.querySelectorAll("#board .photo > svg:first-child")].map(el => el.innerHTML.replace(/<\/?use[^>]*>/g,""));
        if (current.candidates.length>2 && new Set(faces).size!==faces.length) bad.push(id+": dwie takie same głowy");
        if (current.candidates.length===2 && faces[0]!==faces[1]) bad.push(id+": bliźniacy różnią się głową");
      };
      check("na początku");
      for (let k=0; k<current.questions; k++) document.querySelector("#clues .sign").click();
      check("po pytaniach");
      again();
      check("ze śladami");
      return bad;
    }),[19,22,25,31,34,40,42]);
    assert(!wrong.length,width+"×"+height+": "+[...new Set(wrong)].slice(0,6).join("; "));
    await g.close();
  }

  const problems = [];
  await Promise.all([thinker(19,26),thinker(27,33),thinker(34,38),thinker(39,42),guesser(),hasty(),bulb(),oldSave(),layout(411,840),layout(360,740),layout(840,385)]
    .map(part => part.catch(error => problems.push(String(error.message).split("\n")[0]))));
  assert(!problems.length,"\n    "+[...new Set(problems)].join("\n    "));
  return "24 sprawy dotykiem, każdy zestaw pytań, strzał ze śladem, podpowiedzi, stary zapis, 3 układy";
}
