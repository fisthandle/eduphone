// Szachy, Popraw Misia i Akademia Detektywa bez czytania: nowa zasada brzmi od razu, dotknięcie obok
// dostaje odpowiedź, a po ostatnim skreśleniu widać następny krok. Prawdziwy dotyk, także stare zapisy.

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
  // Po planszy 4 idzie dziś kurs figur, więc dawne 5–8 otwiera z listy stary zapis.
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
    if (state) await pick(5);
    for (const [i,[rule,route]] of ROUTES.entries()) {
      if (i<4===!!state) continue;
      const voice = texts(await g.heard()), nr = i+1;
      assert(voice.at(-1)===lines[rule] && voice.filter(text => text===lines[rule]).length===1,
        "Szachy "+nr+": zamiast zasady nowej figury lektor mówi "+JSON.stringify(voice.at(-1)));
      assert(await page.locator("#grid .legal").count(),"Szachy "+nr+": nie widać, dokąd idzie nowa figura");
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
    const saved = JSON.parse(g.stateBox.raw);
    assert(first==="5/108" && await g.page.textContent("#lvlLabel")==="80/108" && await g.page.textContent("#hintBtn")==="💡0" && g.actions("hint_blocked").length===1
      && saved.solved.join()==="0,1,2,3,4,5,6" && saved.best[1]===2,"Szachy: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
    await g.close();
  }

  // Rozwiązanie lekcji z samego opisu, bez sprawdzania z gry.
  function lessonAnswer({type,start,total,unit,goal,first,jump,driver,direction,star,walls}) {
    if (type==="scale") return [1,2,3,4,5].filter(a => total-a>0 && total-a<6).map(a => [a,total-a])[0];
    if (type==="pattern") return start.map((_,i) => unit[i%unit.length]);
    if (type==="word") return goal;
    if (type==="clock") return start.map((_,i) => (first+jump*(i+1)-1)%12+1);
    // Sąsiednie koła kręcą się przeciwnie, licząc od napędzanego.
    if (type==="gear") return start.map((_,i) => (Math.abs((i<driver ? i : i+1)-driver)%2 ? -1 : 1)*direction);
    for (let code=0; code<4**start.length; code++) {
      const program = start.map((_,i) => Math.floor(code/4**i)%4);
      let x = 0, y = 2;
      const safe = program.every(way => {
        x += [0,1,0,-1][way];
        y += [-1,0,1,0][way];
        return x>=0 && x<4 && y>=0 && y<3 && !walls.some(([a,b]) => a===x && b===y);
      });
      if (safe && x===star[0] && y===star[1]) return program;
    }
  }
  // Popraw Misia: z liczbą w ręku świeci to, co da się zmienić, a tablica zawsze odpowiada.
  async function bear(from,to) {
    const done = Array.from({length:from-1},(_,i) => i+1);
    const g = await open("popraw-misia",{state:from>1 ? {level:from, done} : undefined}), {page,events,touch,wait,skip} = g;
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
      await goNext(page,"#actions .forward");
    }

    for (let n=Math.max(from,2); n<=to; n++) {
      const lesson = await page.evaluate(() => ({...p, level})), goal = lessonAnswer(lesson), count = lesson.start.length;
      assert(lesson.level===n && goal?.length===count,"Miś "+n+": otwarta lekcja "+lesson.level+", rozwiązanie "+goal);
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
      assert(await glowing()===(n<=2 ? count : 0),"Miś "+n+": poświata bez liczby w ręku");
      const put = async values => {
        const now = await page.evaluate(() => [...values]);
        for (const [i,v] of values.entries()) if (v!==now[i]) {
          await page.locator("#tray [data-value]").evaluateAll((all,v) => all.findIndex(b => b.dataset.value===String(v)),v)
            .then(k => page.locator("#tray [data-value]").nth(k).tap());
          await touch("#targets button:nth-child("+(i+1)+")");
        }
      };
      const wrongFirst = lesson.type==="scale";
      if (wrongFirst) {
        // Po sprawdzeniu zostaje znak, która strona jest cięższa. Znak zapytania nie wraca po zmianie.
        await put([5,5]);
        await touch("#check");
        await skip(3000);
        assert((await page.evaluate(() => marks)).at(-4).text==="<","Miś "+n+": po sprawdzeniu brak znaku na wadze");
      }
      await put(goal);
      await wait(50);
      assert(!await page.evaluate(() => marks.some(mark => mark.text==="?")),"Miś "+n+": wrócił znak zapytania");
      await touch(goal.join()===lesson.start.join() ? "#right" : "#check");
      await skip(4000);
      if (n>=6) await touch("#tray .bubble:nth-child("+(1+await page.evaluate(() => why.order.indexOf(0)))+")");
      const win = events.levels.at(-1);
      assert(win?.success && win.level===n && win.mistakes===Number(wrongFirst),"Miś "+n+": lekcja nie kończy się poprawnym rozwiązaniem "+JSON.stringify(win));
      if (n<to) await goNext(page,"#actions .forward");
    }
    await g.close();
  }
  async function oldBear() {
    const g = await open("popraw-misia",{width:840, height:385, state:{lang:"pl", level:4, done:[1,2,3], used:{2:1,4:2}, courseSig:"18:16bkqnx"}});
    await startGame(g.page);
    await g.touch("#hintBtn");
    const saved = JSON.parse(g.stateBox.raw);
    assert(await g.page.textContent("#levels")==="▦ 4/18" && await g.page.textContent("#count")==="★ 3/18" && await g.page.textContent("#hintBtn")==="💡0"
      && g.actions("hint_blocked").length===1 && saved.done.join()==="1,2,3" && saved.used[4]===2,"Miś: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
    await g.close();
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
  // Sprawy ze świadkiem (19–42) są już zaliczone, więc trasa je omija. Sprawdza je witness_flow.mjs.
  async function detective() {
    const g = await open("akademia-detektywa",{state:{solved:Array.from({length:24},(_,i) => i+19)}}), {page,events,touch,wait} = g, lines = await page.evaluate(() => LINES.pl);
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
    await touch("#levels button:first-child");
    await wait(15_000);
    assert(!(await g.heard()).length,"Akademia: oprowadzanie drugi raz w tej samej sprawie");
    await g.close();
  }
  async function oldCase() {
    const g = await open("akademia-detektywa",{width:840, height:385, state:{level:5, lang:"pl", solved:[1,2,3,4], hints:{3:1,5:2}, courseSig:"18:16bkqnx"}});
    await startGame(g.page);
    // Sprawa 5 jest teraz dziesiąta na trasie.
    await g.touch("#lvlLabel");
    await g.touch("#levels button:nth-child(10)");
    await g.touch("#hintBtn");
    const saved = JSON.parse(g.stateBox.raw);
    assert(saved.level===5 && (await g.page.textContent("#lvlLabel")).trim()==="10" && await g.page.textContent("#hintBtn")==="💡0" && g.actions("hint_blocked").length===1
      && saved.solved.join()==="1,2,3,4" && saved.hints[5]===2,"Akademia: stary zapis zgubił postęp albo podpowiedzi "+g.stateBox.raw);
    await g.close();
  }

  const problems = [];
  await Promise.all([chess(),chess(OLD_CHESS),oldChess(),bear(1,6),bear(7,13),bear(14,18),oldBear(),detective(),mistaken(),oldCase()]
    .map(part => part.catch(error => problems.push(String(error.message).split("\n")[0]))));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return "szachy 1–5 i 8, 18 lekcji Misia, 12 spraw, 3 stare zapisy";
}
