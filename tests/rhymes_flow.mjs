// Rymy w „Znajdź pary”: zdjęcia leżą odkryte, dwa dotknięte stają się parą, a wiatrak sprawdza dopiero całość.
// Zegar gry stoi, palec i rysowanie są prawdziwe. Rym liczymy tu osobno z pisowni, a nie z plików gry.
import fs from "node:fs";

const read = name => fs.readFileSync(new URL("../kids-library/games/znajdz-pary/"+name,import.meta.url),"utf8");
const FIRST = 101, SIZES = [[411,840],[360,740],[840,385]];
const words = text => text ? text.split(" ") : [];
const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

// Głoski od ostatniej akcentowanej samogłoski: rz=ż, ó=u, ch=h, ą=om/on przed zwartą, bezdźwięcznie na końcu i przed bezdźwięczną.
const DULL = {b:"p",d:"t",g:"k",w:"f",z:"s",ź:"ś",ż:"š"};
function sounds(word) {
  const s = [...word.replace(/rz/g,"ż").replace(/cz/g,"č").replace(/sz/g,"š").replace(/ch/g,"h").replace(/ó/g,"u")
    .replace(/ą(?=[bp])/g,"om").replace(/ę(?=[bp])/g,"em").replace(/ą/g,"on").replace(/ę/g,"en")];
  for (let i=s.length-1;i>=0;i--) if ((i===s.length-1 || "ptkfsśšcćčh".includes(s[i+1])) && DULL[s[i]]) s[i] = DULL[s[i]];
  return s;
}
function tail(word) {
  const s = sounds(word), vowel = i => "aeiouy".includes(s[i]);
  const beats = s.map((_,i) => i).filter(i => vowel(i) && !(s[i]==="i" && i+1<s.length && vowel(i+1)));
  return s.slice(beats.at(-2) ?? beats[0]).join("");
}
const rhyme = (a,b) => a!==b && tail(a)===tail(b);
// Znaczenia do sprytu na ślepo „łącz to, co podobne znaczeniem albo początkiem”.
const KINDS = [
  "chmura noc błyskawica planeta", "dom szkoła sklep", "tata balerina mama wróżka", "dłoń broda głowa łapa", "tulipany mak choinka",
  "kura koń słoń kot pszczoła pies lama sowa smok mysz motyl kanarek kaczuszka żyrafa papuga lew rak krowa ryba ośmiornica żaba koty biedronka świnka koza lis krokodyl wrona ptak mrówka",
  "rower autobus ciężarówka żaglówka samoloty rakieta skuter kareta wagon karetka", "zegar zegarek telefony telefon zegary komputer",
  "jagoda malina sok chleb cebula ser ryż miód gruszka banany lody winogrona kanapka sałata marchewka galaretka pomidor truskawka",
  "płot wanna zlew schody gąbka", "łopata młot konewka", "woda fontanna lód góra", "kubek mapa globus skarbonka parasol lina rura",
  "buty but korony okulary korona kapelusz piżama czapka skarpetka", "piłka kula huśtawka bombka", "kanapa lampa koc szafa"
].map(words);
const alike = (a,b) => (sounds(a)[0]===sounds(b)[0])+KINDS.some(list => list.includes(a) && list.includes(b));

// Wieszanie bez słuchania: najpierw to, co najbardziej podobne według `like`, remisy losem.
function blind(groups,table,like,random) {
  const left = [...table], done = [];
  const best = moves => { const top = Math.max(...moves.map(m => m[1])), list = moves.filter(m => m[1]===top); return list[Math.floor(random()*list.length)][0]; };
  for (const given of [...groups].sort((a,b) => b.length-a.length)) {
    const moves = given.length ? left.map(w => [[w],Math.max(...given.map(g => like(g,w)))])
      : left.flatMap((a,i) => left.slice(i+1).map(b => [[a,b],like(a,b)]));
    const add = best(moves);
    add.forEach(w => left.splice(left.indexOf(w),1));
    done.push([...given,...add]);
  }
  return done;
}

export async function rhymesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Plansze z polem `by` łączy głoska, a nie rym: sprawdza je onsets_flow.mjs.
  const {BOARDS,RHYMES} = new Function(read("boards.js")+";return {BOARDS:BOARDS.filter(b => !b.by),RHYMES}")();
  const lines = new Function(read("index.html").match(/const LINES = \{[\s\S]*?\n\} \};/)[0]+"return LINES.pl")();

  /* ---------- plansze na papierze ---------- */
  const every = new Set(BOARDS.flatMap(b => [...words((b.hung || []).join(" ")),...words(b.photos),...words(b.gust?.come)]));
  const family = Object.fromEntries(RHYMES.flatMap((row,i) => words(row).map(cut => [cut.replace("|",""),i])));
  assert(BOARDS.length===30,"Plansz rymów jest "+BOARDS.length);
  for (const a of every) {
    assert(lines[a]===a,"Lektor nie ma słowa „"+a+"”, więc zdjęcie milczy");
    for (const b of every) if (a<b) assert(rhyme(a,b)===(a in family && family[a]===family[b]),a+" i "+b+": gra i wymowa mówią co innego o rymie");
  }
  let seed = 7;
  const random = () => (seed = seed*48271%2147483647)/2147483647;
  BOARDS.forEach((b,i) => {
    const level = FIRST+i, hung = (b.hung || []).map(words), table = words(b.photos);
    const unique = (groups,photos) => {
      const all = [...groups.flat(),...photos], kin = new Map();
      for (const w of all) kin.set(tail(w),[...(kin.get(tail(w)) || []),w]);
      const sets = [...kin.values()].filter(list => list.length>1);
      assert(sets.length===groups.length && groups.every(g => !g.length || sets.some(s => s.length===g.length+1 && g.every(w => s.includes(w))))
        && sets.filter(s => s.length===2).length===groups.filter(g => g.length<2).length,level+": na planszy jest inny rym niż zaplanowany: "+JSON.stringify(sets));
      return sets;
    };
    const groups = [...hung,...Array(b.pairs).fill([])], sets = unique(groups,table);
    if (b.gust) {
      const gone = words(b.gust.gone), holes = sets.filter(s => s.some(w => gone.includes(w))).map(s => s.filter(w => !gone.includes(w)));
      assert(holes.flat().length===gone.length,level+": wiatr porywa zdjęcie, które nie wisi");
      unique([...holes,...Array(b.gust.pairs).fill([])],[...table.filter(w => !sets.flat().includes(w)),...words(b.gust.come)]);
    }
    if (level<105) return;
    for (let n=0;n<80;n++) assert(!blind(groups,table,alike,random).every(g => g.every(w => tail(w)===tail(g[0]))),
      level+": wygrywa ten, kto łączy podobne znaczeniem albo początkiem, bez słuchania");
  });

  /* ---------- prawdziwa gra ---------- */
  async function open(save,[width,height] = SIZES[0],reducedMotion = "reduce") {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion});
    const page = await ctx.newPage(), stateBox = {raw:save ? JSON.stringify(save) : ""}, heard = [];
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    // Kolejność wypowiedzi z obu kanałów: jedna kwestia to lista tekstów czytanych jeden po drugim.
    events.speaks.push = line => (heard.push([line.text]),Array.prototype.push.call(events.speaks,line));
    events.speakSeqs.push = list => (heard.push(list.map(item => item.text)),Array.prototype.push.call(events.speakSeqs,list));
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/znajdz-pary/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page), finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = ms => page.clock.runFor(ms);
    // Zdjęcia lecą w prawdziwym czasie, więc palec czeka, aż dolecą.
    const settled = () => page.evaluate(() => Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => {}))));
    const photo = word => `.photo[data-word="${word}"]:not(.gone)`;
    async function point(selector) {
      await settled();
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect(), p = r && [r.x+r.width/2,r.y+r.height/2];
        return p && el.contains(document.elementFromPoint(...p)) ? p : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      return at;
    }
    async function press(selector) {
      await page.touchscreen.tap(...await point(selector));
      await run(60);
    }
    async function tap(...list) { for (const w of list) await press(photo(w)); }
    async function drag(from,to) {
      const a = await point(from), b = Array.isArray(to) ? to : await point(to);
      await finger("touchStart",a);
      for (let i=1;i<=6;i++) await finger("touchMove",[a[0]+(b[0]-a[0])*i/6,a[1]+(b[1]-a[1])*i/6]);
      await finger("touchEnd");
      await run(60);
    }
    const look = () => settled().then(() => page.evaluate(() => [...document.querySelectorAll(".photo:not(.gone)")].map(p => {
      const r = p.getBoundingClientRect(), name = p.querySelector("b");
      return {word:p.dataset.word,hung:p.classList.contains("hung"),told:getComputedStyle(name).opacity==="1",held:p.classList.contains("held"),
        trace:!!p.querySelector(".trace"),end:name.querySelector("i").textContent,box:[r.x,r.y,r.width,r.height].map(Math.round)};
    })));
    // Goły kawałek stołu, jak najdalej od zdjęć.
    const bare = () => page.evaluate(() => {
      const desk = document.querySelector("#desk"), r = desk.getBoundingClientRect(), mid = [...document.querySelectorAll(".photo,#fan")].map(p => { const b = p.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]; });
      const free = Array.from({length:400},(_,i) => [r.x+r.width*(i%20+.5)/20,r.y+r.height*((i/20|0)+.5)/20]).filter(p => document.elementFromPoint(...p)===desk);
      const far = p => Math.min(...mid.map(m => Math.hypot(m[0]-p[0],m[1]-p[1])));
      return free.sort((a,b) => far(b)-far(a))[0];
    });
    const hung = async () => (await look()).filter(p => p.hung).map(p => p.word).sort();
    const has = selector => page.locator(selector).count().then(n => n>0);
    const shown = selector => page.locator(selector).isVisible();
    // Dziecko, które słyszy: łączy wolne zdjęcia z tym, z czym się rymują.
    async function pair() {
      for (let n=0;n<9;n++) {
        const all = await look(), open = all.filter(p => !p.hung), find = p => all.find(q => rhyme(p.word,q.word) && (!q.hung || q.told));
        const first = open.find(find);
        if (!first) return;
        await tap(first.word,find(first).word);
      }
    }
    const saved = () => JSON.parse(stateBox.raw || "{}");
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    const errors = () => [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
    const start = async () => { await startGame(page); await run(60); };
    return {page,ctx,events,heard,stateBox,run,point,press,tap,drag,bare,look,hung,has,shown,pair,saved,actions,errors,start,photo};
  }
  // Gra otwiera najniższą niezaliczoną planszę, więc wszystkie wcześniejsze są zaliczone. Między blokami rymów stoją głoski: też zaliczone.
  const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
  const at = (curLevel,more = {}) => ({rhymes:{curLevel,solved:[...range(FIRST,curLevel-1),...range(131,166)],hints:{},...more}});

  const parts = {
    // Karty zostają bez zmian, a wejście w rymy jest obok nich. Rozgrzewka tłumaczy się sama.
    "karty i rozgrzewka":async open => {
      const g = await open();
      await g.start();
      assert(same(g.heard,[["Znajdź wszystkie pary kart."]]),"Karty mówią na wejściu co innego: "+JSON.stringify(g.heard));
      assert(await g.page.locator(".card").count()===6 && !await g.shown("#lvlLabel") && !await g.shown("#resetBtn"),"Karty nie wyglądają tak jak dotąd");
      await g.press('.card[data-idx="0"]');
      await g.press('.card[data-idx="1"]');
      assert(!g.stateBox.raw.includes("rhymes"),"Same karty nie powinny dopisywać rymów do zapisu");
      assert(await g.shown("#rhymeBtn"),"Obok dotychczasowego trybu nie ma przycisku z uchem, więc rymów nie da się włączyć");
      await g.press("#rhymeBtn");
      assert(same(g.heard.at(-1),[lines.goal]) && await g.page.locator(".photo").count()===3 && !await g.shown("#grid"),"Ucho nie otwiera rozgrzewki z trzema zdjęciami");
      const first = g.actions("level_start").at(-1);
      assert(first.level===101 && first.step===1 && first.track==="Rymy" && first.practice===true && first.scored===false,"Zły początek rozgrzewki: "+JSON.stringify(first));
      await g.run(4000);
      const three = words(BOARDS[0].photos);
      assert(same(g.heard.at(-1),three),"Na rozgrzewce zdjęcia nie przedstawiają się same");
      await g.tap("dom");
      assert(same(g.heard.at(-1),["dom"]) && (await g.look()).find(p => p.held)?.word==="dom","Dotknięte zdjęcie ma powiedzieć nazwę i się unieść, także w trakcie przedstawiania");
      await g.tap("dom","kura");
      assert(same(await g.hung(),["dom","kura"]) && same(g.heard.at(-1),["dom","kura"]),"Dwa dotknięte zdjęcia nie stały się parą");
      // Przepięcie: para z tym, co już wisi, a dawny towarzysz wraca na stół.
      await g.tap("chmura","kura");
      assert(same(await g.hung(),["chmura","kura"]),"Po przepięciu wiszą "+await g.hung());
      assert(!g.events.levels.length && (await g.look()).every(p => !p.told),"Gra ocenia albo pokazuje napis przed sprawdzeniem");
      assert(await g.has("#fan.ready"),"Wiatrak nie zaprasza, choć klipsy są zajęte");
      const before = g.heard.length, stops = g.events.stopSpeaks, starts = g.actions("level_start").length;
      await g.press("#fan");
      await g.run(2500);
      assert(g.heard.length===before+1 && same([...g.heard.at(-1)].sort(),["chmura","kura"]) && !g.events.levels.length,"Wynik ma czekać, aż lektor przeczyta parę");
      await g.run(2500);
      assert(g.events.stopSpeaks===stops && g.actions("level_start").length===starts,"Coś ucięło czytanie pary");
      const won = g.events.levels.at(-1);
      assert(won?.level===101 && won.success && !won.mistakes && !won.hints,"Rozgrzewka zapisała "+JSON.stringify(won));
      const pic = (await g.look()).filter(p => p.told);
      assert(pic.length===2 && pic.every(p => p.end==="ura"),"Po sprawdzeniu brakuje napisu z wyróżnioną końcówką");
      assert(g.heard.length===before+2 && same(g.heard.at(-1),[lines.rhymes]),"Po pierwszym rymie, zamiast pochwały, ma paść, czym rym jest: "+JSON.stringify(g.heard.slice(before)));
      await g.run(9000);
      assert(g.actions("level_start").at(-1).level===102 && g.actions("level_start").at(-1).scored===true && await g.page.locator(".photo").count()===5,"Po wygranej nie przyszła następna plansza");
      assert(same(g.heard.at(-1),[lines.goal]),"Cel ma paść jeszcze na drugiej planszy");
    },

    // Kto nie zna rymów, po pierwszej wygranej w kartach sam do nich trafia. Potem o zabawie decyduje przycisk na pasku.
    "z kart do rymów":async open => {
      const g = await open(), called = () => g.has("#rhymeBtn.fresh");
      assert(!await called(),"Ucho pulsuje pod kartą startową, gdzie go nie widać");
      await g.start();
      assert(await called(),"Po karcie startowej nic nie zaprasza do rymów");
      const win = async () => {
        const ids = await g.page.evaluate(() => cards.map(c => c.id));
        for (const id of new Set(ids)) for (const [i] of [...ids.entries()].filter(([,v]) => v===id)) await g.press('.card[data-idx="'+i+'"]');
        await g.run(400);
        await goNext(g.page,"#againBtn");
        await g.run(60);
      };
      await win();
      assert(await g.shown("#rhymes") && g.actions("level_start").at(-1)?.level===101 && same(g.heard.at(-1),[lines.goal]),
        "Pierwsza wygrana w kartach nie prowadzi do rymów: "+JSON.stringify([await g.shown("#rhymes"),g.actions("level_start").at(-1),g.heard.at(-1)]));
      await g.press("#memoryBtn");
      await win();
      assert(!await g.shown("#rhymes") && await g.page.locator(".card:not(.matched)").count()>5,"Karty wybrane przyciskiem znów uciekły do rymów");
    },

    // Zmyłki: podobne znaczeniem albo początkiem spadają, zostaje ślad, a ocena jest dopiero po całości.
    "zmyłki i palec":async open => {
      const g = await open(at(105),SIZES[0],"no-preference");
      await g.start();
      // Koń leci na sznurek nad dłonią. Palec, który w tej chwili dotyka dłoni, ma podnieść dłoń, a nie konia.
      const palm = await g.point(g.photo("dłoń"));
      await g.page.evaluate(() => document.querySelectorAll(".photo").forEach(p => { p.style.transitionDuration = "30s"; }));
      await g.tap("kot","koń");
      const above = await g.page.evaluate(([x,y]) => {
        const flights = document.getAnimations().filter(a => a.transitionProperty==="transform");
        return Array.from({length:100},(_,i) => i*300).some(t => {
          flights.forEach(a => { a.pause(); a.currentTime = t; });
          return document.elementFromPoint(x,y).closest(".photo")?.dataset.word==="koń";
        });
      },palm);
      assert(above,"Lecący koń nie przesłania dłoni, więc ten krok niczego nie sprawdza");
      await g.page.touchscreen.tap(...palm);
      await g.run(60);
      await g.page.evaluate(() => {
        document.getAnimations().filter(a => a.transitionProperty==="transform").forEach(a => a.finish());
        document.querySelectorAll(".photo").forEach(p => { p.style.transitionDuration = ""; });
      });
      assert((await g.look()).find(p => p.held)?.word==="dłoń" && same(await g.hung(),["kot","koń"]),"Dotknięcie trafiło w przelatujące zdjęcie, a nie w to, które leży pod palcem");
      await g.press("#fan");
      assert(!g.events.levels.length && !await g.has("#fan.ready"),"Wiatrak ocenia, choć zostały wolne klipsy");
      await g.tap("płot");
      await g.press("#fan");
      await g.run(12_000);
      let now = await g.look(), lost = g.events.levels.at(-1);
      assert(!(await g.hung()).length && lost?.level===105 && !lost.success && lost.mistakes===4,"Złe pary nie spadły albo źle policzone: "+JSON.stringify(lost));
      assert(same(now.filter(p => p.trace).map(p => p.word).sort(),["dłoń","kot","koń","płot"]),"Brakuje śladu ostatniej próby");
      // Palec: zdjęcie na zdjęcie, na wolny klips, z powrotem na stół i ledwie drgnięcie.
      await g.drag(g.photo("kot"),g.photo("płot"));
      assert(same(await g.hung(),["kot","płot"]),"Przeciągnięcie na drugie zdjęcie nie robi pary: "+await g.hung());
      await g.drag(g.photo("koń"),".clip.empty");
      assert(same(await g.hung(),["kot","koń","płot"]),"Zdjęcia nie da się powiesić na wolnym klipsie");
      // Zdjęcie przepięte na drugi sznurek zostawia dawną parę: samotna połówka wraca na stół.
      await g.drag(g.photo("płot"),g.photo("koń"));
      assert(same(await g.hung(),["koń","płot"]),"Porzucona połówka pary została na klipsie: "+await g.hung());
      await g.drag(g.photo("kot"),g.photo("płot"));
      await g.drag(g.photo("koń"),".clip.empty");
      assert(same(await g.hung(),["kot","koń","płot"]),"Po powrotnym przepięciu wiszą "+await g.hung());
      await g.drag(g.photo("koń"),g.photo("buty"));
      assert(same(await g.hung(),["buty","kot","koń","płot"]),"Wiszące zdjęcie nie przyjmuje drugiego: "+await g.hung());
      await g.drag(g.photo("buty"),await g.bare());
      assert(same(await g.hung(),["kot","koń","płot"]),"Zdjęcia nie da się zdjąć na stół");
      const [x,y] = await g.point(g.photo("dłoń"));
      await g.drag(g.photo("dłoń"),[x+4,y+3]);
      assert((await g.look()).find(p => p.held)?.word==="dłoń","Drżący palec to nadal dotknięcie");
      await g.tap("koń");
      const before = g.heard.length;
      await g.press("#fan");
      await g.run(1400);
      await g.tap("pies"); // niecierpliwe dotknięcie: wynik od razu, a pies mówi swoje
      await g.run(60);
      lost = g.events.levels.at(-1);
      assert(lost.success && lost.mistakes===4 && g.saved().rhymes.solved.includes(105) && g.heard.slice(before).some(list => same(list,["pies"])),
        "Dotknięcie w trakcie sprawdzania ma od razu pokazać wynik: "+JSON.stringify(lost));
    },

    // Podpowiedź czyta trzy porównania, niczego nie wiesza, a limit przeżywa reset i ponowne wejście.
    "podpowiedź":async open => {
      let g = await open(at(113));
      await g.start();
      await g.press("#hintBtn");
      assert(g.actions("hint_early").length===1 && !g.saved().rhymes.hints[113],"Podpowiedź nie czeka na własną próbę");
      await g.tap("koń","korony");
      for (let n=1;n<=2;n++) {
        const wall = await g.hung();
        await g.press("#hintBtn");
        const said = g.heard.at(-1), asked = said.filter((_,i) => i%2===0), offered = said.filter((_,i) => i%2);
        assert(said.length===6 && new Set(asked).size===1 && offered.filter(w => rhyme(w,asked[0])).length===1,"Podpowiedź ma dać do porównania trzy słowa, w tym jeden rym: "+said);
        await g.run(9000);
        assert(same(await g.hung(),wall) && g.saved().rhymes.hints[113]===n,"Podpowiedź ruszyła zdjęcia albo nie została policzona");
        if (n===1) await g.press("#resetBtn");
        if (n===1) assert(!(await g.hung()).length && g.actions("reset").length===1,"Od nowa nie zdejmuje zdjęć");
      }
      const save = g.saved();
      g = await open(save);
      await g.start();
      await g.tap("koń","korony");
      await g.press("#hintBtn");
      assert(g.actions("hint_blocked").length===1 && g.saved().rhymes.hints[113]===2 && g.heard.at(-1)[0].startsWith("Podpowiedzi"),"Limit podpowiedzi odnowił się po ponownym wejściu");
      await g.press("#resetBtn");
      await g.pair();
      await g.press("#fan");
      await g.run(20_000);
      assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Wygrana nie pamięta podpowiedzi: "+JSON.stringify(g.events.levels.at(-1)));
    },

    // „Dołóż trzecie”: dwa słowa już wiszą i nie dają się zdjąć.
    "trójka":async open => {
      const g = await open(at(116));
      await g.start();
      assert(same(g.heard[0],[lines.third]) && same((await g.look()).filter(p => p.told).map(p => p.word).sort(),["kot","płot"]),"Dwa wiszące słowa nie proszą o trzecie");
      await g.drag(g.photo("kot"),g.photo("koza"));
      assert(same(await g.hung(),["kot","płot"]),"Podane słowo dało się ruszyć");
      await g.drag(g.photo("młot"),g.photo("płot"));
      await g.pair();
      assert(same(await g.hung(),["komputer","kot","młot","płot","skuter"]),"Trzecie słowo nie zawisło obok: "+await g.hung());
      await g.press("#fan");
      await g.run(16_000);
      assert(g.events.levels.at(-1).success && !g.events.levels.at(-1).mistakes,"Trójka nie została przyjęta");
    },

    // Wiatr porywa zdjęcie i to samo słowo szuka nowego rymu, a dawne obce znajduje swój.
    ...Object.fromEntries([123,130].map(level => ["wiatr "+level,async open => {
      const {gust} = BOARDS[level-FIRST], gone = words(gust.gone), come = words(gust.come);
      const g = await open(at(level));
      await g.start();
      await g.pair();
      await g.press("#fan");
      await g.run(45_000);
      const left = await g.look(), names = left.map(p => p.word);
      assert(!g.events.levels.length && gone.every(w => !names.includes(w)) && come.every(w => names.includes(w)),level+": wiatr nie zmienił zdjęć: "+names);
      assert(g.heard.some(list => same(list,[lines.gust])) && come.every(w => g.heard.flat().includes(w)),level+": nowe zdjęcia milczą");
      assert(!g.actions("reset").length && await g.page.locator(".clip.empty").count()===gone.length+2*gust.pairs,level+": zła liczba wolnych klipsów");
      await g.pair();
      await g.press("#fan");
      await g.run(30_000);
      const end = g.events.levels.at(-1);
      assert(end?.level===level && end.success && !end.mistakes && g.saved().rhymes.solved.includes(level),level+": po wietrze "+JSON.stringify(end));
    }])),

    // Stary zapis: karty zostają na swoim stopniu, a po dołożeniu plansz wracamy do najniższej niezaliczonej z tym samym limitem podpowiedzi.
    "stary zapis":async open => {
      let g = await open({skill:4,curLevel:4,maxUnlocked:3,seenIntro:true});
      await g.start();
      const kept = () => { const {skill,curLevel,maxUnlocked,seenIntro} = g.saved(); return {skill,curLevel,maxUnlocked,seenIntro}; };
      await g.press("#rhymeBtn");
      assert(same(kept(),{skill:4,curLevel:4,maxUnlocked:3,seenIntro:true}),"Rymy zmieniły postęp kart: "+JSON.stringify(g.saved()));
      // Strona potrafi ruszyć, zanim okno aplikacji dostanie rozmiar.
      g = await open(g.saved(),[1,1]);
      await g.page.setViewportSize({width:411,height:840});
      await g.start();
      assert(same(g.heard[0],[lines.goal]) && await g.shown("#lvlLabel") && await g.page.locator(".photo").count()===3,"Kto zna już rymy, ma od nich zaczynać");
      await g.run(4000);
      await g.tap("dom");
      assert((await g.look()).find(p => p.held)?.word==="dom","Zdjęcia nie ułożyły się, gdy okno dostało rozmiar");
      await g.press("#memoryBtn");
      const cards = await g.page.locator(".card").count();
      assert([6,8].includes(cards) && !await g.shown("#rhymes") && same(kept(),{skill:4,curLevel:4,maxUnlocked:3,seenIntro:true}),"Powrót do kart zgubił stopień");
      g = await open(at(120,{solved:[101,102,104],hints:{103:2},courseSig:"29:stara"}));
      await g.start();
      assert(g.actions("level_start").at(-1).level===103,"Po dołożeniu plansz start ma być na najniższej niezaliczonej");
      await g.pair();
      await g.press("#hintBtn");
      assert(g.actions("hint_blocked").length===1 && same(g.saved().rhymes.solved,[101,102,104]),"Stary zapis zgubił zaliczenia albo zużyte podpowiedzi");
    },

    // Trzecie nieudane podejście: pulsuje lista, z której da się wybrać inną planszę.
    "wyjście, lista i pomoc":async open => {
      const g = await open(at(106));
      await g.start();
      for (let n=0;n<3;n++) {
        assert(!await g.has("[data-kids-exit]"),"Wyjście pulsuje już po "+n+" podejściach");
        await g.tap("mama","malina","sok","sowa");
        await g.press("#fan");
        await g.run(12_000);
      }
      assert(await g.has("#lvlLabel[data-kids-exit]"),"Po trzech podejściach nic nie wskazuje wyjścia");
      await g.press("#lvlLabel");
      assert(await g.page.locator("#levels .numbers button").count()===30,"Lista nie ma wszystkich plansz");
      await g.press('[data-level="110"]');
      assert(g.actions("level_start").at(-1).level===110 && !await g.shown("#picker"),"Z listy nie da się wybrać planszy");

      // Pomoc objaśnia każdy przycisk i nie mówi niczego, czego lektor nie ma na liście.
      await g.press("#helpBtn");
      assert(same(g.heard.at(-1),[lines.rhymes]),"Pomoc w rymach mówi o kartach");
      const tiles = await g.page.locator(".v-item").count(), help = new Set();
      for (let n=1;n<=tiles;n++) { await g.press(`.v-item:nth-child(${n})`); help.add(g.heard.at(-1)[0]); }
      assert(help.size===tiles && tiles===9,"Pomoc ma "+tiles+" obrazków i "+help.size+" różnych objaśnień");
      await g.press("#vPlayBtn");
      const known = new Set(Object.values(lines));
      const shared = await g.page.evaluate(() => [KidsStart.pl.help,KidsStart.pl.repeat,...Object.values(KidsStudioPools).flat()]);
      const strange = g.heard.flat().filter(text => !known.has(text) && !shared.includes(text));
      assert(!strange.length,"Lektor mówi coś spoza listy nagrań: "+strange);
    },

    // Trzy ekrany: nic nie wychodzi poza planszę, nie nakłada się i nie wchodzi pod natywne ⬅. Obrót nie rusza zdjęć.
    ...Object.fromEntries(SIZES.map((size,n) => ["ekran "+size.join("×"),async open => {
      let g;
      for (const level of [101,113,118]) {
        g = await open(at(level),size);
        await g.start();
        const room = await g.page.locator("#rhymes").boundingBox(), fan = await g.page.locator("#fan").boundingBox();
        const boxes = [...(await g.look()).map(p => p.box),[fan.x,fan.y,fan.width,fan.height]];
        for (const [i,[x,y,w,h]] of boxes.entries()) {
          assert(w>=44 && x>=room.x-1 && y>=room.y-1 && x+w<=room.x+room.width+1 && y+h<=room.y+room.height+1,size+" plansza "+level+": zdjęcie wychodzi za planszę "+[x,y,w,h]);
          for (const [X,Y,W,H] of boxes.slice(i+1)) assert(x+w<=X+1 || X+W<=x+1 || y+h<=Y+1 || Y+H<=y+1,size+" plansza "+level+": zdjęcia zachodzą na siebie");
        }
        const bar = await g.page.evaluate(() => [...document.querySelectorAll(".rail button")].filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return [b.id,r.x,r.y,r.width,r.height]; }));
        assert(bar.length===5 && bar.every(([,x,y,w,h]) => w>=44 && h>=44 && (x>=68 || y>=56) && x+w<=size[0] && y+h<=size[1]),size+": przycisk za mały albo pod strzałką: "+JSON.stringify(bar));
      }
      if (n) return;
      await g.tap("dłoń","koń");
      await g.page.setViewportSize({width:840,height:385});
      const inside = async () => {
        const room = await g.page.locator("#rhymes").boundingBox();
        return room.width>room.height && (await g.look()).every(({box:[x,y,w,h]}) => x>=room.x-1 && y>=room.y-1 && x+w<=room.x+room.width+1 && y+h<=room.y+room.height+1);
      };
      for (let i=0;i<60 && !await inside();i++) await g.page.waitForTimeout(50); // nowy układ liczy się dopiero przy następnym rysowaniu
      assert(await inside(),"Po obrocie zdjęcia wychodzą poza planszę");
      assert(same(await g.hung(),["balerina","dłoń","gruszka","kaczuszka","koń","malina","słoń"]),"Obrót ekranu zdjął zdjęcia ze sznurka");
    }]))
  };
  // Cztery strony naraz, żeby nie zagłuszyć scenariuszy z innych procesów.
  const queue = Object.entries(parts), wrong = [];
  await Promise.all(Array.from({length:4},async () => {
    for (let next; (next = queue.shift());) {
      const [name,play] = next, games = [];
      await play(async (...args) => (games.push(await open(...args)),games.at(-1))).catch(error => wrong.push(name+": "+String(error.message).split("\n")[0]));
      for (const {ctx,errors} of games) {
        if (errors().length) wrong.push(name+": błąd strony "+errors().join("; "));
        await ctx.close();
      }
    }
  }));
  assert(!wrong.length,wrong.join("\n    "));
  return BOARDS.length+" plansz na papierze, "+Object.keys(parts).length+" scen palcem";
}
