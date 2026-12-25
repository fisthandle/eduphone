// Szachy, Popraw Misia i Akademia Detektywa bez czytania: nowa zasada brzmi od razu, dotknięcie obok
// dostaje odpowiedź, a po ostatnim skreśleniu widać następny krok. Prawdziwy dotyk, także stare zapisy.
import {gentleCurve} from "./curve.mjs";

// Co dziecko słyszy i widzi: zdania z podświetloną wtedy poszlaką i pulsującymi portretami, dźwięki, znaki na tablicy Misia.
function senses() {
  window.said = [];
  window.sounds = 0;
  window.marks = [];
  const note = text => {
    const line = {text, at:performance.now()};
    said.push(line);
    // Obraz dopiero po całej obsłudze dotknięcia albo zegara, nie w jej środku.
    Promise.resolve().then(() => {
      line.lit = [...document.querySelectorAll("#clues > *")].findIndex(card => card.matches(".lit"));
      line.pulse = [...document.querySelectorAll("#board .photo")].filter(el => getComputedStyle(el,"::after").animationName!=="none").length;
    });
  };
  const {speakSeq} = KidsBridge;
  for (const name of ["speak","speakCheer","speakAdd","speakLang","speakLangCheer"]) {
    const speak = KidsBridge[name];
    KidsBridge[name] = (text,...rest) => { note(text); speak(text,...rest); };
  }
  KidsBridge.speakSeq = json => { JSON.parse(json).forEach(line => note(line.text)); speakSeq(json); };
  const {start} = AudioScheduledSourceNode.prototype, {fillText} = CanvasRenderingContext2D.prototype;
  AudioScheduledSourceNode.prototype.start = function(...when) { sounds++; return start.apply(this,when); };
  CanvasRenderingContext2D.prototype.fillText = function(text,x,y) {
    if (this.canvas.id==="scene") {
      const at = this.getTransform().transformPoint({x,y});
      marks.push({text:String(text), x:at.x, y:at.y});
    }
    return fillText.apply(this,arguments);
  };
}
const spread = list => list.length ? Math.max(...list)-Math.min(...list) : 0;

export async function cluesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas i animacje stoją, a przewija je test, więc wynik nie zależy od tempa komputera. Palec i rysowanie są prawdziwe.
  async function open(id,{state,width = 411,height = 840} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const stateBox = {raw:state ? JSON.stringify(state) : ""};
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(senses);
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Animation.enable");
    await cdp.send("Animation.setPlaybackRate",{playbackRate:0});
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    async function centre(where) {
      if (typeof where!=="string") return where;
      const box = await page.locator(where).boundingBox();
      return [box.x+box.width/2,box.y+box.height/2];
    }
    // Sam wysłany dotyk niczego nie dowodzi, dopiero `click` w grze.
    async function touch(where) {
      const at = await centre(where);
      await page.evaluate(() => { window.tapped = new Promise(done => addEventListener("click",() => done(true),{once:true,capture:true})); });
      await page.touchscreen.tap(...at);
      const clicked = page.evaluate(() => window.tapped);
      assert(await Promise.race([clicked,new Promise(done => setTimeout(done,6000))]),id+": połknięte dotknięcie "+where);
    }
    async function drag(from,to,held) {
      const [a,b] = [await centre(from),await centre(to)];
      await finger("touchStart",a);
      for (const k of [.2,.5,.8,1]) await finger("touchMove",a.map((v,i) => v+(b[i]-v)*k));
      await held?.();
      await finger("touchEnd");
    }
    let mark = 0;
    return {page, events, touch, drag, stateBox,
      wait:ms => page.clock.runFor(ms),
      skip:ms => page.clock.fastForward(ms),
      actions:name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      // Zdania od poprzedniego pytania.
      heard:async () => {
        const all = await page.evaluate(() => said), fresh = all.slice(mark);
        mark = all.length;
        return fresh;
      },
      close:async () => {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        await ctx.close();
        assert(!errors.length,id+": "+errors.join(", "));
      }};
  }
  const texts = list => list.map(line => line.text);

  // Zapis z siedmioma dawnymi planszami, sprzed kursu figur.
  const OLD_CHESS = {curLevel:7, maxUnlocked:7, solved:[0,1,2,3,4,5,6], hintsUsedByLevel:{7:2}, best:{0:3,1:2}, courseSig:"36:130chjm"};

  // Nowa figura mówi, jak chodzi. Kropki i kołysanie przypominają to bez słów.
  // Każda figura zaczyna dziś własny rozdział, więc dawne plansze 2–8 otwiera z listy stary zapis.
  async function chess(state) {
    const g = await open("szachy-mario",{state}), {page,events,touch,wait} = g, lines = await page.evaluate(() => LINES.pl);
    const square = sq => '[data-sq="'+sq+'"]';
    // Ile jest kropek, ile razy przygasają w ciągu sekundy i w które strony przechyla się figura.
    const look = sq => page.evaluate(sq => {
      const over = (el,read) => Array.from({length:41},(_,k) => {
        for (const move of el?.getAnimations({subtree:true}) || []) move.currentTime = 25*k;
        return read();
      });
      const piece = document.querySelector(sq+" .piece-svg"), legal = document.querySelectorAll("#grid .legal");
      const lean = over(piece,() => {
        const {a,b} = new DOMMatrix(getComputedStyle(piece).transform);
        return Math.atan2(b,a)*180/Math.PI;
      });
      const glow = over(legal[0],() => legal.length && +getComputedStyle(legal[0],"::after").opacity);
      return {dots:legal.length, blinks:glow.filter((light,k) => light<.5 && glow[k-1]>=.5).length,
        left:Math.min(...lean), right:Math.max(...lean), still:!lean.at(-1)};
    },square(sq));
    const rocks = seen => seen.left<-4 && seen.right>4 && seen.still && seen.blinks>=2;
    const pick = async nr => {
      const button = '.p-btn[data-level="'+nr+'"]';
      await touch("#lvlLabel");
      await page.locator(button).scrollIntoViewIfNeeded();
      await touch(button);
    };
    await startGame(page);
    const ROUTES = [["rookGoal","a4 e4"],["bishop","c3 e1"],["queen","d4 d2 b2"],["knight","b3 d4 e2"],["pair","d2 e3 e3 e4 d3 c2 c2 b1"]];
    for (const [i,[rule,route]] of ROUTES.entries()) {
      const nr = i+1;
      if (!i===!!state) continue;
      if (state) await pick(nr);
      const voice = texts(await g.heard());
      assert(voice.at(-1)===lines[rule] && voice.filter(text => text===lines[rule]).length===1,
        "Szachy "+nr+": zamiast zasady nowej figury lektor mówi "+JSON.stringify(voice.at(-1)));
      assert(rule==="pair" || await page.locator("#grid .legal").count(),"Szachy "+nr+": nie widać, dokąd idzie nowa figura");
      if (rule==="knight") {
        await touch(square("d4"));
        const wrong = await look("a1");
        assert(rocks(wrong) && wrong.dots===2,"Szachy 4: zły ruch bez kołysania i mrugających kropek "+JSON.stringify(wrong));
        assert(g.actions("mistake").length===1 && !(await g.heard()).length,"Szachy 4: pierwszy zły ruch ma być bez słów");
        await wait(1100);
        const calm = await look("a1");
        assert(calm.dots===2 && !calm.blinks,"Szachy 4: po sekundzie kropki mają zostać i nie mrugać "+JSON.stringify(calm));
      }
      for (const sq of route.split(" ")) {
        await touch(square(sq));
        await wait(1100);
      }
      assert(events.levels.at(-1)?.success && events.levels.at(-1).level===nr,"Szachy "+nr+": droga nie kończy planszy");
      await goNext(page,"#nextBtn");
    }
    if (!state) return g.close();

    // Dalej kropek nie ma. Dotknięta figura pokazuje je na 2 sekundy, a po złym ruchu mrugają przez sekundę.
    await pick(8);
    const guard = texts(await g.heard()).filter(text => text===lines.guard).length;
    assert(guard===1,"Szachy 6–8: zasada o strażnikach ma paść raz, przy pierwszej takiej planszy, padła "+guard+" razy");
    assert(!(await look("c2")).dots,"Szachy 8: kropki od razu na planszy");
    const sounds = await page.evaluate(() => window.sounds);
    await touch(square("c2"));
    const [now,later,after] = [await look("c2"),await wait(1900) || await look("c2"),await wait(200) || await look("c2")];
    assert(now.dots && later.dots && !after.dots && !now.blinks,"Szachy 8: dotknięta figura nie pokazuje ruchów na 2 s "+JSON.stringify([now,later,after]));
    assert(await page.evaluate(() => window.sounds)>sounds,"Szachy 8: dotknięta figura milczy");
    await g.drag(square("c2"),square("a6"));
    const [wrong,soon,end] = [await look("c2"),await wait(900) || await look("c2"),await wait(200) || await look("c2")];
    assert(rocks(wrong) && soon.blinks>=2 && !end.dots,"Szachy 8: zły ruch "+JSON.stringify([wrong,soon,end]));
    await touch("#resetBtn");
    await pick(7);
    assert(!(await g.heard()).length,"Szachy: ta sama zasada nie ma się powtarzać po resecie ani na sąsiedniej planszy");
    const [star,task] = await page.evaluate(() => ["#icon svg","#task"].map(sel => document.querySelector(sel).getBoundingClientRect().toJSON()));
    assert(star.right<=task.left+1,"Szachy: gwiazdka zasłania zadanie");
    await g.close();
  }
  async function oldChess() {
    const g = await open("szachy-mario",{state:OLD_CHESS});
    await startGame(g.page);
    const first = await g.page.textContent("#lvlLabel");
    await g.touch("#lvlLabel");
    await g.page.locator('.p-btn[data-level="8"]').scrollIntoViewIfNeeded();
    await g.touch('.p-btn[data-level="8"]');
    await g.touch("#hintBtn");
    const saved = JSON.parse(g.stateBox.raw), [gap,place] = await g.page.evaluate(() => [PATH.findIndex(id => id>6)+1+"/"+PATH.length,stepOf(7)+1+"/"+PATH.length]);
    assert(first===gap && await g.page.textContent("#lvlLabel")===place && await g.page.textContent("#hintBtn")==="💡0" && g.actions("hint_blocked").length===1
      && saved.solved.join()==="0,1,2,3,4,5,6" && saved.best[1]===2,"Szachy: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
    await g.close();
  }

  // Czy układ rozwiązuje lekcję: z samego opisu, bez sprawdzania z gry.
  function solves({type,start,total,unit,goal,first,jump,driver,direction,star,walls},values) {
    if (type==="scale") return values[0]+values[1]===total;
    if (type==="robot") {
      let x = 0, y = 2;
      return values.every(way => {
        x += [0,1,0,-1][way];
        y += [-1,0,1,0][way];
        return x>=0 && x<4 && y>=0 && y<3 && !walls.some(([a,b]) => a===x && b===y);
      }) && x===star[0] && y===star[1];
    }
    const only = {pattern:i => unit[i%unit.length], word:i => goal[i], clock:i => (first+jump*(i+1)-1)%12+1,
      // Sąsiednie koła kręcą się przeciwnie, licząc od napędzanego.
      gear:i => (Math.abs((i<driver ? i : i+1)-driver)%2 ? -1 : 1)*direction}[type];
    return values.every((v,i) => v===only(i));
  }
  const changes = ({start},values) => values.filter((v,i) => v!==start[i]).length;
  // Wszystkie rozwiązania, od najbliższego temu, co ułożył Miś. Zero zmian znaczy, że Miś ma rację.
  const answers = lesson => Array.from({length:lesson.choices.length**lesson.start.length},(_,code) =>
    lesson.start.map((_,i) => lesson.choices[Math.floor(code/lesson.choices.length**i)%lesson.choices.length]))
    .filter(values => solves(lesson,values)).sort((a,b) => changes(lesson,a)-changes(lesson,b));
  // Trasa Misia i jego lekcje, prosto z gry.
  const teddy = (async () => {
    const g = await open("popraw-misia");
    const data = await g.page.evaluate(() => ({chapters:CHAPTERS.map(([,ids]) => ids), lessons:Object.fromEntries(CHAPTERS.flatMap(([,ids]) => ids).map(id => [id,lesson(id,"pl")]))}));
    await g.close();
    return data;
  })();
  // „Dlaczego?” dochodzi po pierwszym rozdziale, a przy nowym rodzaju zadania od jego drugiej lekcji.
  const asksWhy = (chapters,lessons,id) => {
    const route = chapters.flat(), step = route.indexOf(id);
    return step>=chapters[0].length && route.slice(0,step).some(n => lessons[n].type===lessons[id].type);
  };
  async function bearCurve() {
    const {chapters,lessons} = await teddy, route = chapters.flat(), errors = id => changes(lessons[id],answers(lessons[id])[0]);
    // „Dlaczego?” i zegary wracają w następnych rozdziałach, więc na początek wystarczają im dwie plansze.
    // Kciuk „Miś ma rację” jest czynny od pierwszej lekcji, więc nie liczy się jako nowość.
    gentleCurve(assert,"miś",chapters,{uses:id => {
      const p = lessons[id];
      return [p.type, asksWhy(chapters,lessons,id) && "dlaczego", p.type==="clock" && p.first+p.jump*p.start.length>12 && "przez dwunastą"];
    }, fewer:{"dlaczego":2,"clock":2}});
    assert(route.length===24 && new Set(route).size===24,"Trasa Misia: "+route);
    for (const type of new Set(route.map(id => lessons[id].type))) {
      const [first,...rest] = route.filter(id => lessons[id].type===type);
      assert(errors(first)===1 && rest.every(id => lessons[id].start.length>=lessons[first].start.length),"Miś, pierwsza lekcja rodzaju "+type+" ("+first+") nie jest najprostsza");
    }
    // Od 5. kroku ocenianej lekcji nie wygra ani sam kciuk, ani losowy układ. Jednej strzałki z trzech gra nie ocenia.
    for (const id of route.slice(4)) {
      const {start,choices,practice} = lessons[id], luck = answers(lessons[id]).length/choices.length**start.length;
      assert(errors(id) || asksWhy(chapters,lessons,id),"Miś, lekcja "+id+": wystarcza kciuk");
      assert(luck<.3===!practice,"Miś, lekcja "+id+": losowy układ trafia raz na "+Math.round(1/luck)+", a ocena jest "+(practice ? "wyłączona" : "włączona"));
    }
  }
  // Popraw Misia: z liczbą w ręku świeci to, co da się zmienić, a tablica zawsze odpowiada.
  // `from` i `to` to kroki trasy.
  async function bear(from,to) {
    const {chapters,lessons} = await teddy, route = chapters.flat();
    const g = await open("popraw-misia",{state:from>1 ? {level:route[from-1], done:route.slice(0,from-1)} : undefined}), {page,events,touch,wait,skip} = g;
    await startGame(page);
    const glowing = () => page.evaluate(() => [...document.querySelectorAll("#targets button")].filter(b => getComputedStyle(b).animationName!=="none").length);
    const look = () => page.evaluate(() => ({values:values.join(), moves, sounds, marks:marks.length, scene:document.querySelector("#scene").toDataURL()}));
    // Dotknięcie obok klocków niczego nie zmienia, ale widać i słychać odpowiedź. Potem tablica wraca do spokoju.
    async function beside(where,act) {
      const before = await look(), logged = g.actions("beside").length;
      await act();
      await wait(130);
      const during = await look();
      await skip(900);
      const after = await look(), place = "Misiu, dotknięcie "+where+": ";
      assert(after.values===before.values && after.moves===before.moves,place+"zmieniło klocki albo liczbę ruchów");
      assert(during.scene!==before.scene && after.sounds>before.sounds,place+"tablica milczy i stoi");
      assert(after.scene===before.scene,place+"tablica nie wróciła na miejsce");
      assert(g.actions("beside").length===logged+1,place+"brak śladu w dzienniku gry");
      return page.evaluate(from => marks.slice(from),before.marks);
    }
    await wait(50);
    const {x,y,width,height} = await page.locator("#stage").boundingBox(), spot = (a,b) => [x+width*a,y+height*b];

    if (from===1) {
      assert(!await page.evaluate(() => marks.some(mark => mark.text==="?")),"Miś 1: znak zapytania wygląda jak puste miejsce na liczbę");
      await page.tap('#tray [data-value="4"]');
      assert(await glowing()===2,"Miś 1: z liczbą w ręku mają pulsować 2 klocki, pulsuje "+await glowing());
      for (const [where,at] of [["nad lewą szalką",[.13,.3]],["w środek wagi",[.5,.42]],["w miejsce znaku",[.5,.27]]]) await beside(where,() => touch(spot(...at)));
      const moved = await beside("w przybitą piątkę",() => touch(spot(.24,.42)));
      const five = moved.filter(mark => mark.text==="5"), two = moved.filter(mark => mark.text==="2");
      assert(spread(five.map(m => m.x))>1.5 && !spread(five.map(m => m.y)),"Miś 1: przybita piątka nie drży w miejscu");
      assert(spread(two.map(m => m.y))>5,"Miś 1: klocki do wymiany nie podskakują");
      assert(await glowing()===2,"Miś 1: dotknięcie obok zabrało liczbę z ręki");

      // To samo przeciąganiem: w trakcie świecą klocki, upuszczenie obok dostaje odpowiedź.
      await page.tap('#tray [data-value="4"]');
      await beside("po przeciągnięciu",() => g.drag('#tray [data-value="1"]',spot(.13,.42),async () =>
        assert(await glowing()===2,"Miś 1: przeciągana liczba nie podświetla klocków")));
      assert(await glowing()===2,"Miś 1: przed pierwszą zmianą mają pulsować 2 klocki");
      await page.tap('#tray [data-value="3"]');
      await touch("#targets button:last-child");
      await touch("#check");
      await skip(3000);
      const [win] = events.levels;
      assert(win?.success && !win.mistakes && win.moves===2,"Miś 1: 2 i 3 mają zrównoważyć piątkę "+JSON.stringify(events.levels));
      await g.heard();
      await goNext(page,"#actions .forward");
    }

    for (let n=Math.max(from,2); n<=to; n++) {
      const lesson = await page.evaluate(() => ({...p, level})), [goal] = answers(lesson), count = lesson.start.length;
      const opens = chapters.some(ids => ids[0]===lesson.level), begun = g.actions("level_start").at(-1);
      assert(lesson.level===route[n-1] && goal?.length===count,"Miś "+n+": otwarta lekcja "+lesson.level+", rozwiązanie "+goal);
      assert(begun.level===lesson.level && begun.step===n && await page.textContent("#levels")==="▦ "+n+"/"+route.length,"Miś "+n+": krok w dzienniku i na ekranie "+JSON.stringify(begun));
      const voice = texts(await g.heard());
      assert(voice.length===1 && voice[0]===await page.textContent("#say"),"Miś "+n+": na początku lektor mówi "+JSON.stringify(voice));
      await wait(50);
      await page.locator("#tray [data-value]").first().tap();
      assert(await glowing()===count,"Miś "+n+": świeci "+await glowing()+" z "+count);
      const free = await page.evaluate(() => {
        const r = document.querySelector("#stage").getBoundingClientRect();
        for (let b=.06; b<1; b+=.06) for (let a=.04; a<1; a+=.06) {
          const at = [r.x+r.width*a,r.y+r.height*b];
          if (document.elementFromPoint(...at)?.id==="targets") return at;
        }
      });
      await beside("obok w lekcji "+n,() => touch(free));
      await page.locator("#tray .chosen").tap();
      assert(await glowing()===(opens ? count : 0),"Miś "+n+": poświata bez liczby w ręku");
      const put = async values => {
        const now = await page.evaluate(() => [...values]);
        for (const [i,v] of values.entries()) if (v!==now[i]) {
          await page.locator("#tray [data-value]").evaluateAll((all,v) => all.findIndex(b => b.dataset.value===String(v)),v)
            .then(k => page.locator("#tray [data-value]").nth(k).tap());
          await touch("#targets button:nth-child("+(i+1)+")");
        }
      };
      // Zły układ najpierw: waga pokazuje, która strona jest cięższa, a kciuk pod błędną lekcją nie wygrywa.
      const wrongFirst = lesson.type==="scale" || changes(lesson,goal)>0;
      if (lesson.type==="scale") {
        // Po sprawdzeniu zostaje znak, która strona jest cięższa. Znak zapytania nie wraca po zmianie.
        await put([5,5]);
        await touch("#check");
        await skip(3000);
        assert((await page.evaluate(() => marks)).at(-4).text==="<","Miś "+n+": po sprawdzeniu brak znaku na wadze");
      } else if (wrongFirst) {
        await touch("#right");
        await skip(4000);
        assert(g.actions("mistake").at(-1)?.level===lesson.level && !events.levels.some(l => l.level===lesson.level),"Miś "+n+": kciuk wygrywa lekcję z błędem");
      }
      await put(goal);
      await wait(50);
      assert(!await page.evaluate(() => marks.some(mark => mark.text==="?")),"Miś "+n+": wrócił znak zapytania");
      await touch(changes(lesson,goal) ? "#check" : "#right");
      await skip(4000);
      const bubbles = await page.locator("#tray .bubble").count();
      assert(bubbles===(asksWhy(chapters,lessons,lesson.level) ? 3 : 0),"Miś "+n+": po rozwiązaniu jest "+bubbles+" dymków „Dlaczego?”");
      if (bubbles) {
        const pictures = await page.evaluate(() => [...document.querySelectorAll("#tray canvas")].map(c => c.toDataURL()));
        assert(new Set(pictures).size===3,"Miś "+n+": dwa dymki „Dlaczego?” wyglądają tak samo");
        await touch("#tray .bubble:nth-child("+(1+await page.evaluate(() => why.order.indexOf(0)))+")");
      }
      const win = events.levels.at(-1);
      assert(win?.success && win.level===lesson.level && win.mistakes===Number(wrongFirst),"Miś "+n+": lekcja nie kończy się poprawnym rozwiązaniem "+JSON.stringify(win));
      await g.heard();
      if (n<to) await goNext(page,"#actions .forward");
    }
    await g.close();
  }
  // Zapis sprzed ułożenia lekcji rozdziałami: zaliczenia i podpowiedzi zostają przy swoich lekcjach, a gra zaczyna od pierwszej niezaliczonej na trasie.
  async function oldBear() {
    const route = (await teddy).chapters.flat(), old = {lang:"pl", level:7, done:[1,2,3,4,5,6], used:{2:1,4:2}, hintsAtWin:{2:1,4:2}, courseSig:"18:16bkqnx"};
    for (const [width,height] of [[411,840],[360,740],[840,385]]) {
      const g = await open("popraw-misia",{width, height, state:old}), {page} = g, size = width+"×"+height, start = route.find(id => !old.done.includes(id));
      await startGame(page);
      const at = async id => "▦ "+(route.indexOf(id)+1)+"/24★ 6/24"===await page.textContent("#levels")+await page.textContent("#count");
      assert(await at(start) && await page.textContent("#hintBtn")==="💡2",size+", Miś: stary zapis otwiera "+await page.textContent("#levels"));
      await g.touch("#levels");
      const list = await page.evaluate(() => [...document.querySelectorAll("#grid button")].map(b => {
        const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b;
        return {done:b.matches(".done"), open:!b.disabled && hit && r.width>=44 && r.height>=44 && r.x>=0 && r.right<=innerWidth && r.bottom<=innerHeight && !(r.x<68 && r.y<56)};
      }));
      assert(list.length===24 && list.every((b,i) => b.open && b.done===old.done.includes(route[i])),size+", Miś: lista po starym zapisie "+JSON.stringify(list));
      await g.touch("#grid button >> nth="+route.indexOf(4));
      await g.touch("#hintBtn");
      const saved = JSON.parse(g.stateBox.raw);
      assert(await at(4) && await page.textContent("#hintBtn")==="💡0" && g.actions("hint_blocked").length===1 && saved.done.join()===old.done.join() && saved.used[4]===2,
        size+", Miś: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
      await g.close();
    }
  }

  // Kto pasuje, widać na portretach: kolor szalika, czapka, okulary, gwiazdka. Słowa poszlaki mówią, czego szukać.
  const suspects = page => page.evaluate(() => {
    const signs = [[/czerwon|red/,"#ed3340"],[/zielon|green/,"#11ac65"],[/żółt|yellow/,"#ffcf1e"],[/czapk|hat/,'"#h"'],[/okular|glasses/,'"#o"'],[/gwiazdk|star/,'"#s"']];
    const clues = [...document.querySelectorAll("#clues .clue")].map(card => card.getAttribute("aria-label"));
    return [...document.querySelectorAll("#board .photo")].map(photo => clues.every(clue =>
      photo.innerHTML.includes(signs.find(([word]) => word.test(clue))[1])!==/^Nie|not|no star/.test(clue)));
  });
  const photo = i => "#board .photo:nth-child("+(i+1)+")";
  const scene = page => page.evaluate(() => {
    const photos = [...document.querySelectorAll("#board .photo")], where = test => photos.flatMap((el,i) => test(el) ? [i] : []);
    return {tool:document.querySelector("#tools [aria-pressed=true]").id, out:where(el => el.matches(".out")).join(),
      pulse:where(el => getComputedStyle(el,"::after").animationName!=="none").join(), solved:document.querySelector("#folder").open};
  });
  // Pytanie, co robić, a potem każda poszlaka ze swoją kartką. Każde zdanie ma czas wybrzmieć.
  function toured(voice,keys,lines,clues) {
    assert(texts(voice).join("|")===keys.map(key => lines[key]).join("|"),"Akademia: na początku brzmi "+JSON.stringify(texts(voice))+" zamiast "+keys.join(", "));
    for (const [i,line] of voice.entries()) {
      const card = i-(voice.length-clues);
      assert((card<0 || line.lit===card) && !line.pulse,"Akademia: przy „"+line.text+"” świeci kartka "+(line.lit+1)+" i pulsuje portretów: "+line.pulse);
      const gap = i && line.at-voice[i-1].at, need = i && 550+70*voice[i-1].text.length;
      assert(gap>=need && gap<=need+2500,"Akademia: „"+line.text+"” po "+gap+" ms");
    }
  }
  // Cała droga przez 12 spraw z postaciami: skreślenie niepasujących samo prowadzi do wskazania.
  // Dalsze sprawy, ze świadkiem i ze skarbami, sprawdza witness_flow.mjs.
  async function detective() {
    const g = await open("akademia-detektywa"), {page,events,touch,wait} = g, lines = await page.evaluate(() => LINES.pl);
    assert(texts(await g.heard()).join()===lines.cookie,"Akademia: na karcie ma być samo pytanie");
    await wait(9000);
    assert(!(await g.heard()).length,"Akademia: poszlaki brzmią, zanim widać planszę");
    await startGame(page);
    let picks = 0;
    for (let n=1; n<=12; n++) {
      await wait(15_000);
      const voice = await g.heard();
      if (n===1) toured(voice,["start","red","noHat"],lines,2);
      else if (n===2) toured(voice,["letter","start","glasses","noStar"],lines,2);
      else assert(voice.length<=1 && !texts(voice).includes(lines.start),"Akademia "+n+": oprowadzanie ma być tylko w dwóch pierwszych sprawach");
      const ready = await scene(page);
      assert(n>2 || ready.pulse==="0,1,2" && !await page.locator("#clues .lit").count(),"Akademia "+n+": po ostatniej poszlace mają zapraszać portrety "+JSON.stringify(ready));
      const fits = await suspects(page), guilty = fits.indexOf(true), innocent = fits.flatMap((ok,i) => ok ? [] : [i]);
      assert(innocent.length===fits.length-1,"Akademia "+n+": poszlaki nie wskazują jednej osoby");
      for (const [k,i] of innocent.entries()) {
        const sounds = await page.evaluate(() => window.sounds);
        await touch(photo(i));
        const now = await scene(page), last = k===innocent.length-1;
        assert(await page.evaluate(() => window.sounds)>sounds,"Akademia: stempel bez dźwięku");
        assert(now.tool===(last ? "point" : "cross") && now.out.split(",").length===k+1 && now.pulse===(last ? String(guilty) : ""),
          "Akademia "+n+": po "+(k+1)+". skreśleniu "+JSON.stringify(now));
      }
      const prompt = texts(await g.heard());
      picks += prompt.length;
      assert(prompt.every(text => text===lines.pick),"Akademia "+n+": po ostatnim skreśleniu lektor mówi "+prompt);
      assert(events.levels.length===n-1 && !(await scene(page)).solved,"Akademia "+n+": gra wskazała za dziecko");
      await touch(photo(guilty));
      const result = events.levels.at(-1);
      assert(result?.success && result.level===n && !result.mistakes && result.moves===fits.length,"Akademia "+n+": "+JSON.stringify(result));
      await g.heard();
      if (n<12) await touch("#folder .play");
    }
    assert(picks===2,"Akademia: „Dotknij rozwiązania” ma paść na dwóch planszach, padło "+picks+" razy");
    await g.close();
  }
  // Skreślony właściwy sprawca nie jest ślepą uliczką. Po angielsku, z wejściem przez pomoc.
  async function mistaken() {
    const g = await open("akademia-detektywa",{state:{lang:"en"}, width:360, height:740}), {page,events,touch,wait} = g;
    const lines = await page.evaluate(() => LINES.en);
    await page.tap("#kidsStartHelp");
    await wait(9000);
    await g.heard();
    const closed = page.evaluate(() => new Promise(done => document.querySelector("#help").addEventListener("close",() => done(),{once:true})));
    await touch("#help .play");
    await closed;
    await wait(15_000);
    toured(await g.heard(),["start","red","noHat"],lines,2);
    const fits = await suspects(page), guilty = fits.indexOf(true), [first,second] = [0,1,2].filter(i => i!==guilty);
    await touch(photo(guilty));
    // Dwa szybkie stuknięcia w tę samą osobę: drugie nie jest jeszcze wskazaniem.
    await touch(photo(first));
    await touch(photo(first));
    const wrong = await scene(page);
    assert(wrong.tool==="point" && wrong.pulse===String(second) && !g.actions("mistake").length,"Akademia: skreślony sprawca, zostaje "+JSON.stringify(wrong));
    assert(texts(await g.heard()).join()===lines.pick,"Akademia: brak „"+lines.pick+"”");
    await wait(700);
    await touch(photo(second));
    const checked = await g.heard(), shown = await scene(page);
    assert(checked[0].text===lines.try && checked.length===2 && checked[1].lit>=0 && shown.tool==="cross" && !shown.pulse && !shown.solved,
      "Akademia: zły wybór nie pokazuje poszlaki "+JSON.stringify([checked,shown]));
    // Skreślone wszystkie troje. Cofnięcie jednego X znowu zostawia jedną osobę do wskazania.
    await touch(photo(second));
    assert((await scene(page)).out==="0,1,2","Akademia: nie da się skreślić ostatniej osoby");
    await touch(photo(guilty));
    const again = await scene(page);
    assert(again.tool==="point" && again.pulse===String(guilty) && !(await g.heard()).length,"Akademia: po cofnięciu skreślenia "+JSON.stringify(again));
    await wait(700);
    await touch(photo(guilty));
    assert(events.levels.at(-1)?.success && events.levels.at(-1).mistakes===1,"Akademia: poprawione wskazanie nie rozwiązuje sprawy");
    // W drugiej sprawie lista spraw przerywa oprowadzanie, a powrót do pierwszej go nie powtarza.
    await touch("#folder .play");
    await wait(4000);
    await g.heard();
    await touch("#lvlLabel");
    await wait(15_000);
    assert(!texts(await g.heard()).includes(lines.glasses),"Akademia: poszlaki brzmią pod listą spraw");
    await touch("#levels button >> nth=0");
    await wait(15_000);
    assert(!(await g.heard()).length,"Akademia: oprowadzanie drugi raz w tej samej sprawie");
    await g.close();
  }
  async function oldCase() {
    const g = await open("akademia-detektywa",{width:840, height:385, state:{level:5, lang:"pl", solved:[1,2,3,4], hints:{3:1,5:2}, courseSig:"18:16bkqnx"}});
    await startGame(g.page);
    const at = await g.page.evaluate(() => ROUTE.indexOf(5));
    await g.touch("#lvlLabel");
    await g.touch("#levels button >> nth="+at);
    await g.touch("#hintBtn");
    const saved = JSON.parse(g.stateBox.raw);
    assert(saved.level===5 && (await g.page.textContent("#lvlLabel")).trim()===String(at+1) && await g.page.textContent("#hintBtn")==="💡0" && g.actions("hint_blocked").length===1
      && saved.solved.join()==="1,2,3,4" && saved.hints[5]===2,"Akademia: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
    await g.close();
  }

  const problems = [];
  await Promise.all([chess(),chess(OLD_CHESS),oldChess(),bearCurve(),bear(1,8),bear(9,16),bear(17,24),oldBear(),detective(),mistaken(),oldCase()]
    .map(part => part.catch(error => problems.push(String(error.message).split("\n")[0]))));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return "szachy 1–5 i 8, łagodna trasa i 24 lekcje Misia, 12 spraw, 3 stare zapisy";
}
