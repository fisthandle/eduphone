// Akademia Detektywa: łagodna trasa, „Zapytaj świadka” (poszlak nie ma, trzeba je zdobyć pytaniami, więc liczy się
// tylko trafny wybór pytań) i skarby. Dwanaście pierwszych spraw sprawdza clues_flow.mjs.
// Czas i animacje stoją, a przewija je test, więc wynik nie zależy od tempa komputera. Palec i rysowanie są prawdziwe.
import {gentleCurve} from "./curve.mjs";

const ID = "akademia-detektywa", FIRST = 19, CASES = 24, LAST = FIRST+CASES-1, ALL = 58;
const OTHERS = Array.from({length:ALL},(_,i) => i+1).filter(id => id<FIRST || id>LAST); // wszystko poza świadkiem
const sorted = list => [...list].sort().join("");
const pairs = list => list.flatMap((a,i) => list.slice(i+1).map(b => [a,b]));
const sets = (list,size) => size ? list.flatMap((a,i) => sets(list.slice(i+1),size-1).map(rest => [a,...rest])) : [[]];
const orders = (list,size) => size ? list.flatMap(a => orders(list.filter(b => b!==a),size-1).map(rest => [a,...rest])) : [[]];
// Co widać na obrazku, gdy patrzy się na jeden znak: kolor szalika albo „ma / nie ma”. Osobny zapis, nie funkcja z gry.
const look = (person,sign) => sign==="w" ? person[0] : person.slice(1).includes(sign);
const alike = (a,b,signs) => signs.every(sign => look(a,sign)===look(b,sign));
// Znak na kartce ze skarbami i jego znaczenie. Też osobny zapis: K klucz, D klejnot, C korona, P perła, a skrzynie
// od lewej to czerwona, niebieska, zielona i żółta.
const step = (row,a,b) => row.indexOf(b)-row.indexOf(a);
const near = (a,b) => ["obok",row => Math.abs(step(row,a,b))===1], left = (a,b) => ["na lewo",row => step(row,a,b)>0];
const not = (id,chest) => ["nie",row => row[chest]!==id], edge = id => ["na skraju",row => row[0]===id || row.at(-1)===id];
const CARDS = {keyRed:not("K",0), gemBlue:not("D",1), crownRed:not("C",0), crownBlue:not("C",1), nearCG:near("C","D"), nearGK:near("D","K"), nearCK:near("C","K"),
  nearPK:near("P","K"), leftKG:left("K","D"), leftCG:left("C","D"), edgeC:edge("C"), edgeD:edge("D"), eitherP:["albo–albo",row => row.indexOf("P")<2],
  betweenK:["między",row => step(row,"C","K")*step(row,"K","P")>0], eitherKC:["tylko jedno",row => (row[2]==="K")!==(row[0]==="C")]};
const layouts = (items,given = {}) => orders([...items],items.length).filter(row => Object.entries(given).every(([i,id]) => row[i]===id));
const allows = (cards,row) => cards.every(card => CARDS[card][1](row));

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
        await page.locator(where).scrollIntoViewIfNeeded();
        const box = await page.locator(where).boundingBox();
        await page.evaluate(() => { window.tapped = new Promise(done => addEventListener("click",() => done(true),{once:true,capture:true})); });
        await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
        const clicked = page.evaluate(() => window.tapped);
        assert(await Promise.race([clicked,new Promise(done => setTimeout(done,20_000))]),"Połknięte dotknięcie "+where);
      },
      async drag(from,to) {
        const [a,b] = await Promise.all([from,to].map(async where => { const box = await page.locator(where).boundingBox(); return [box.x+box.width/2,box.y+box.height/2]; }));
        const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
        await finger("touchStart",a);
        for (const k of [.2,.6,1]) await finger("touchMove",a.map((v,i) => v+(b[i]-v)*k));
        await finger("touchEnd");
      },
      pick:async id => {
        await g.touch("#lvlLabel");
        await g.touch("#levels button >> nth="+await page.evaluate(id => ROUTE.indexOf(id),id));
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
  const photo = i => `#board .photo:nth-child(${i+1})`, sign = s => `#clues [data-sign="${s}"]`, slot = i => `#board .slot:nth-child(${i+1})`;
  const isNew = page => page.evaluate(() => typeof ROUTE!=="undefined" && !!current.signs);

  // Trasa z danych spraw: jedna nowa rzecz na rozdział, każdy znak najpierw sam na kartce, a układów przybywa po trochu.
  async function curve() {
    const g = await open({state:{}});
    const {chapters,cases} = await g.page.evaluate(() => ({chapters:CHAPTERS, cases:LEVELS.map(({items,given,clues,questions,candidates,practice}) => ({items,given,clues,questions,candidates,practice}))}));
    await g.close();
    const route = chapters.flat(), about = id => cases[id-1], kind = c => c.questions ? "sowa" : c.items ? "skarby" : "poszlaki";
    // Czerwone „nie” znają wszystkie sprawy z postaciami, więc na kartkach ze skarbami nie jest nowe.
    assert(cases.filter(c => kind(c)==="poszlaki").every(c => c.clues.some(clue => /^no/.test(clue))),"Sprawa z postaciami bez czerwonego znaku");
    // Ile jest możliwych odpowiedzi: układów skarbów, osób albo zestawów pytań razy osób.
    const ways = c => c.items ? layouts(c.items,c.given).length : c.candidates.length*(c.questions ? sets([..."whos"],c.questions).length : 1);
    const uses = id => {
      const c = about(id);
      return [kind(c), c.questions>1 && "drugie pytanie", c.questions>2 && "trzecie pytanie", c.items?.length>3 && "cztery skrzynie",
        ...new Set(c.items ? c.clues.map(card => CARDS[card][0]==="nie" ? "poszlaki" : CARDS[card][0]) : [])];
    };
    // Cztery skrzynie i „albo–albo” wracają w następnych rozdziałach, więc na początek wystarczają im dwie plansze.
    gentleCurve(assert,"akademia",chapters,{uses, effort:id => about(id).items && ways(about(id)), fewer:{"cztery skrzynie":2,"albo–albo":2}});
    assert(route.length===ALL && cases.length===ALL && new Set(route).size===ALL,"Trasa ma "+route.length+" spraw, a jest ich "+cases.length);
    const met = new Set(), before = {};
    let lucky = 0;
    for (const [i,id] of route.entries()) {
      const c = about(id), at = "Krok "+(i+1)+" (sprawa "+id+"): ", all = ways(c), last = before[kind(c)] ?? all;
      assert(all<=4*last,at+"możliwości jest "+all+", a przedtem było "+last);
      before[kind(c)] = all;
      lucky += 1/all;
      // Na ślepo nie da się wygrać ocenianej sprawy. Tam, gdzie zostają dwa układy, gra nie ocenia.
      assert(!!c.practice===(all<3),at+"losowa odpowiedź trafia raz na "+all+", a ocena jest "+(c.practice ? "wyłączona" : "włączona"));
      assert(i<4 || c.practice || all>3,at+"losowa odpowiedź trafia raz na "+all);
      if (!c.items) continue;
      const rows = layouts(c.items,c.given), wins = rows.filter(row => allows(c.clues,row));
      assert(wins.length===1,at+"kartki pozwalają na "+wins.length+" układów");
      for (const card of c.clues) assert(rows.filter(row => allows(c.clues.filter(other => other!==card),row)).length>1,at+"kartka "+card+" jest zbędna");
      for (const thing of uses(id).slice(1)) if (thing && thing!=="cztery skrzynie" && thing!=="poszlaki" && !met.has(thing)) {
        assert(c.clues.length===1,at+"znak „"+thing+"” pierwszy raz jest w towarzystwie: "+c.clues);
        met.add(thing);
      }
    }
    assert(met.size===6 && lucky<route.length/2,"Znaków jest "+met.size+", a losowy gracz wygrywa średnio "+lucky.toFixed(1)+" spraw");
  }

  // Skarby palcem: na zmianę przeciąganie i dotykanie. Najpierw zły układ, żeby świeciła kartka, która się nie zgadza, potem dobry.
  async function treasures(part) {
    const probe = await open({state:{},begin:false});
    const route = await probe.page.evaluate(() => ROUTE.filter(id => LEVELS[id-1].items));
    await probe.close();
    const size = Math.ceil(route.length/4), mine = route.slice(part*size,(part+1)*size);
    const g = await open({state:{solved:Array.from({length:ALL},(_,i) => i+1).filter(id => !mine.includes(id))}}), {page,events} = g, lines = await page.evaluate(() => LINES.pl);
    const lit = () => page.evaluate(() => [...document.querySelectorAll("#clues .lit")].map(el => [el.dataset.clue,el.matches(".error")]));
    const now = () => page.evaluate(() => slots.map(id => id || ".").join(""));
    for (const [n,id] of mine.entries()) {
      const {items,given,clues,practice,step:place} = await page.evaluate(() => ({...current,step:stepOf(level)})), chests = items.length, at = "Skarby "+id+": ";
      const begun = g.actions("level_start").at(-1);
      assert(begun.level===id && begun.step===place && begun.scored===!practice && begun.practice===!!practice && (await g.see()).step===String(place),at+"na początku "+JSON.stringify(begun));
      const closed = Object.entries(given).map(([i,id]) => [+i,id]), start = await now();
      assert(closed.every(([i,id]) => start[i]===id) && [...start.slice(0,chests)].filter(c => c!==".").length===closed.length,at+"na początku w skrzyniach "+start);
      // Kartkę z nowym znakiem lektor czyta sam, z podświetleniem.
      if (practice) {
        for (let k=0; k<12 && !(await lit()).length; k++) await g.wait(500);
        assert((await lit()).join()===clues[0]+",false" && (await g.heard()).includes(lines[clues[0]]),at+"lektor nie czyta kartki "+clues[0]);
      }
      await g.wait(12_000);
      assert(!(await lit()).length,at+"po oprowadzaniu nadal świeci kartka");
      await g.heard();
      const glowing = () => page.evaluate(() => [...document.querySelectorAll("#board .slot")].filter(el => getComputedStyle(el,"::after").animationName!=="none").length);
      if (id===route[0] || id===route[1]) assert(await glowing()===chests-closed.length,at+"skarby nie zapraszają do dotknięcia");
      // Zamkniętej skrzyni nic nie rusza, ale słychać i widać odmowę.
      for (const [i] of closed) {
        const free = chests+[...start.slice(chests)].findIndex(c => c!=="."), sounds = await page.evaluate(() => window.sounds);
        await g.drag(slot(i),slot(i ? 0 : 1));
        await g.drag(slot(free),slot(i));
        await g.touch(slot(free));
        await g.touch(slot(i));
        await g.touch(slot(free));
        assert(await now()===start && g.actions("locked").length>=3 && await page.evaluate(() => window.sounds)>sounds,at+"zamknięta skrzynia puściła skarb: "+start+" → "+await now());
      }
      const rows = layouts(items,given), good = rows.find(row => allows(clues,row)).join("");
      // Układ, w którym nie zgadza się jedna kartka, a jeśli takiego nie ma, to jak najmniej.
      const broken = row => clues.filter(card => !allows([card],row)), bad = rows.filter(row => broken(row).length).sort((a,b) => broken(a).length-broken(b).length)[0];
      const put = async (goal,byTap) => {
        for (const [i,id] of [...goal].entries()) {
          const from = (await now()).indexOf(id);
          if (from===i) continue;
          if (byTap) { await g.touch(slot(from)); await g.touch(slot(i)); } else await g.drag(slot(from),slot(i));
        }
        assert((await now()).startsWith(goal),at+"palec ułożył "+await now()+" zamiast "+goal);
      };
      assert(await page.locator("#check").isDisabled(),at+"można sprawdzić puste skrzynie");
      await put(bad.join(""),n%2);
      await g.touch("#check");
      const shown = await lit();
      assert(shown.length===1 && shown[0][1] && broken(bad).includes(shown[0][0]) && !(await g.see()).solved,at+"przy układzie "+bad.join("")+" świeci "+shown+", a nie zgadza się "+broken(bad));
      assert((await g.heard()).join()===[lines.try,lines[shown[0][0]]].join(),at+"po błędzie lektor nie czyta tej kartki");
      await put(good,!(n%2));
      await g.touch("#check");
      const win = events.levels.at(-1);
      assert((await g.see()).solved && win.success && win.level===id && win.mistakes===1 && !win.hints,at+"układ "+good+" nie wygrywa "+JSON.stringify(win));
      const chain = await page.evaluate(() => [...document.querySelectorAll("#proof b")].map(el => el.textContent));
      assert(chain.length===clues.length && chain[0].startsWith(rows.length+" ") && chain.at(-1).endsWith(" 1"),at+"dowód liczy "+chain);
      await g.heard();
      if (id!==mine.at(-1)) await g.touch("#folder .play");
    }
    await g.close();
  }

  // Wszystkie sprawy ze świadkiem prawdziwym dotykiem, tak jak rozwiązuje je ktoś, kto patrzy i myśli: pyta o znaki, które rozróżniają wszystkich.
  async function thinker(from,to) {
    const others = Array.from({length:ALL},(_,i) => i+1).filter(id => id<from || id>to);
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
    const g = await open({state:{solved:OTHERS}}), {page,events} = g;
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
    const g = await open({state:{solved:OTHERS,hints:{25:1}}}), {page,events} = g, lines = await page.evaluate(() => LINES.pl);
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
    const g = await open({state:{lang:"en",solved:OTHERS},width:840,height:385}), {page,stateBox} = g, lines = await page.evaluate(() => LINES.en);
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

  // Zapisy sprzed świadka i sprzed ułożenia trasy rozdziałami: zaliczenia i podpowiedzi zostają przy swoich sprawach,
  // wszystko jest otwarte, a gra zaczyna od pierwszej niezaliczonej na trasie.
  async function oldSaves() {
    const first = Array.from({length:18},(_,i) => i+1);
    for (const [state,start,spent] of [
      [{level:18,solved:first,hints:{3:1,5:2},courseSig:"18:16bkqnx"},19,5],
      [{level:7,solved:[1,2,19,20,3,21,4,22,23,5,24,25,6,26,27],hints:{13:2,24:1},courseSig:"42:e70edw"},7,13]
    ]) {
      const g = await open({state:{lang:"pl",hintsAtWin:{},flow:{level:18},...state}}), {page,stateBox} = g;
      const route = await page.evaluate(() => ROUTE), seen = await g.see(), saved = JSON.parse(stateBox.raw);
      assert(seen.level===start && seen.step===String(route.indexOf(start)+1) && saved.solved.join()===state.solved.join() && JSON.stringify(saved.hints)===JSON.stringify(state.hints),
        "Stary zapis otwiera sprawę "+seen.level+" jako "+seen.step+": "+stateBox.raw);
      await g.touch("#lvlLabel");
      const list = await page.evaluate(() => [...document.querySelectorAll("#levels button")].map(b => [b.matches(".done"),b.disabled]));
      assert(list.length===ALL && list.every(([done,shut],i) => !shut && done===state.solved.includes(route[i])),"Lista po starym zapisie: "+list.map(([done]) => +done).join(""));
      await g.touch("#levels button >> nth="+route.indexOf(spent));
      assert((await g.see()).level===spent && await page.textContent("#hintBtn")==="💡0","Sprawa "+spent+" odzyskuje zużyte podpowiedzi");
      await g.close();
    }
  }

  // Każdy skład osób i skarbów w trzech układach: nic nie wystaje, nie nachodzi na siebie ani na natywną strzałkę, wszystko ma 44 px.
  async function layout(width,height) {
    const g = await open({state:{solved:OTHERS},width,height}), {page} = g;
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
      if (current.items) return bad;
      for (let k=0; k<current.questions; k++) document.querySelector("#clues .sign").click();
      check("po pytaniach");
      again();
      check("ze śladami");
      return bad;
    }),[19,22,25,31,34,40,42,43,45,49,50,54,16]);
    assert(!wrong.length,width+"×"+height+": "+[...new Set(wrong)].slice(0,6).join("; "));
    // Lista spraw przewija się w pionie. Każda sprawa ma 44 px, a zielony przycisk żadnej nie zasłania.
    await g.touch("#lvlLabel");
    const hidden = await page.evaluate(() => {
      const list = document.querySelector("#levels"), play = document.querySelector("#picker .play").getBoundingClientRect();
      const here = document.querySelector("#levels .current").getBoundingClientRect(), box = list.getBoundingClientRect(), bad = [];
      if (here.top<box.top || here.bottom>box.bottom) bad.push("otwarta sprawa jest poza listą");
      if (play.bottom>innerHeight || play.top<box.bottom || list.scrollWidth>list.clientWidth) bad.push("lista nie mieści się w oknie");
      for (const b of list.querySelectorAll("button")) {
        b.scrollIntoView({block:"nearest"});
        const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if (r.width<44 || r.height<44 || hit!==b || r.x<68 && r.y<56) bad.push("sprawa "+b.textContent);
      }
      return bad;
    });
    assert(!hidden.length,width+"×"+height+", lista: "+hidden);
    await g.close();
  }

  const problems = [];
  await Promise.all([curve(),...[0,1,2,3].map(treasures),thinker(19,26),thinker(27,33),thinker(34,38),thinker(39,42),guesser(),hasty(),bulb(),oldSaves(),
    layout(411,840),layout(360,740),layout(840,385)]
    .map(part => part.catch(error => problems.push(String(error.message).split("\n")[0]))));
  assert(!problems.length,"\n    "+[...new Set(problems)].join("\n    "));
  return "łagodna trasa 58 spraw, 22 układy skarbów i 24 sprawy z sową dotykiem, każdy zestaw pytań, strzał ze śladem, podpowiedzi, 2 stare zapisy, 3 ekrany";
}
