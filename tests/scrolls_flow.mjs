// Krótkie zwoje przed dawnymi planszami: jedno słowo, dwa (z plansz 1–3 najpierw jedno), trzy i cztery. Do tego przeniesienie zapisu,
// w którym zaliczenia były bitami jednej liczby.
const GAME = "https://kids.local/czytanie-przygoda/index.html";
const phones = {pion:[411,840], waski:[360,740], poziom:[840,385]};
const span = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
// Od 61 są strony książek, które sprawdza booksFlow.
const ROUTE = [...span(17,28),...span(1,3),...span(29,60),...span(4,16),...span(61,100)];
const PLACES = [12,3,12,12,9,4,4,4];
const before = id => ROUTE.slice(0,ROUTE.indexOf(id));

// Słownik spisany tutaj, a nie wzięty z gry: test rozumie zwój tak jak czytające dziecko.
const NOUNS = {
  pl:{kot:"cat",ryb:"fish",sow:"owl",smok:"dragon",koł:"wheel",kub:"mug",lamp:"lamp",kosz:"basket",jabłk:"apple",młot:"hammer",
    klucz:"key",dzban:"jug",drzwi:"door",skrzyni:"chest",książk:"book",klejnot:"gem",otwórz:"key",zapal:"torch",napraw:"hammer"},
  en:{cat:"cat",fish:"fish",owl:"owl",dragon:"dragon",wheel:"wheel",mug:"mug",lamp:"lamp",basket:"basket",apple:"apple",hammer:"hammer",
    key:"key",jug:"jug",door:"door",chest:"chest",book:"book",gem:"gem",open:"key",light:"torch",fix:"hammer"}
};
const LOOKS = {
  pl:{mał:"small",duż:"big",biał:"white",niebiesk:"blue",brązow:"wood",zielon:"green",czerwon:"red",złot:"gold"},
  en:{small:"small",big:"big",white:"white",blue:"blue",brown:"wood",green:"green",red:"red",golden:"gold"}
};
// „Otwórz niebieskie drzwi.” → klucz i niebieskie drzwi. Czasownik narzędzia zastępuje jego nazwę.
function meaning(text,lang) {
  const find = (table,word) => table[Object.keys(table).find(stem => lang==="en" ? word===stem : word.startsWith(stem))];
  const things = [];
  let look;
  for (const word of text.toLowerCase().replace(".","").split(" ")) {
    look = find(LOOKS[lang],word) ?? look;
    const type = find(NOUNS[lang],word);
    if (type) { things.push({type,look}); look = undefined; }
  }
  return things;
}
const looks = (thing,look) => look==="small" || look==="big" ? thing.small===(look==="small") : thing.color===look;
const fits = ({type,look}) => thing => thing.type===type && (!look || looks(thing,look));

function dice(seed) {
  const next = () => (seed = seed*16807%2147483647)/2147483647;
  return {next, below:n => Math.floor(next()*n), pick:list => list[Math.floor(next()*list.length)]};
}
// Stary zapis: zaliczenia jako bity, żarówki po numerze planszy. Co któreś pole jest zepsute, a czasem cały plik.
function oldSave({next,below,pick}) {
  if (next()<.06) return pick(["","null","[]","7",'"x"',"{",'{"done":7,"hints":{"1":2']);
  const odd = value => next()<.12 ? pick([null,"x","5",-3,7.5,1e12,true,[],{},{4:null}]) : value;
  const some = make => Object.fromEntries(span(1,16).filter(() => next()<.4).map(id => [id,odd(make(id))]));
  const save = {lang:pick(["pl","en"]), level:odd(1+below(16)), done:odd(below(65536)), hints:odd(some(() => below(3))),
    hintsAtWin:odd(some(() => below(3))), attempts:odd(some(() => ({mistakes:below(5),moves:below(9),elapsed:below(9000)}))),
    reviewWords:odd({1:"owl",2:"cat",3:"fish"}), detour:odd({at:4,back:9}), detours:odd(below(5)), courseSig:odd("16:lq4y9c"),
    flow:odd({level:4,cleanStreak:1,missStreak:0,lastReview:false,history:odd([{level:1,ok:true,clean:true,t:0}])}),
    reviews:odd(some(() => [below(20000),below(4)])), reviewDay:odd(below(20000))};
  for (const key of Object.keys(save)) if (next()<.08) delete save[key];
  return JSON.stringify(save);
}
// Tak czytała ten zapis dawna gra.
function oldProgress(raw) {
  let save;
  try { save = JSON.parse(raw); } catch {}
  const {done,hints} = save ?? {};
  return {done:span(1,16).filter(id => done & 1<<(id-1)), used:span(1,16).map(id => hints?.[id]>=2 ? 2 : hints?.[id]>=1 ? 1 : 0)};
}

const FIRST_WORDS = {KOŁO:"wheel",SOWA:"owl",RYBA:"fish"}; // zwój 17

export async function scrollsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open(state,{phone = "pion",card} = {}) {
    const [width,height] = phones[phone], ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const stateBox = {raw:JSON.stringify(state)}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      // Osobno to, co mówi lektor, dźwięki gry i napisy na planszy.
      window.voices = [];
      window.tones = 0;
      window.drawn = [];
      const tone = OscillatorNode.prototype.start, write = CanvasRenderingContext2D.prototype.fillText;
      OscillatorNode.prototype.start = function(...at) { tones++; return tone.apply(this,at); };
      CanvasRenderingContext2D.prototype.fillText = function(text,...at) { drawn.push(text); return write.call(this,text,...at); };
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd","speakSeq"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { voices.push(text); speak(text,...rest); };
      }
      // Losowanie zawsze to samo, więc bot na ślepo nie wygra raz na jakiś czas.
      let seed = 5;
      Math.random = () => (seed = seed*16807%2147483647)/2147483647;
    });
    // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto(GAME,{timeout:30000});
    if (!card) await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const g = {
      page, events,
      wait: ms => page.clock.fastForward(ms),
      saved: () => JSON.parse(stateBox.raw),
      heard: () => page.evaluate(() => voices.splice(0).join("|")),
      // Dokładnie to i nic więcej powiedział lektor od poprzedniego sprawdzenia.
      async hears(expected,when) {
        const now = await g.heard();
        assert(now===expected,when+": słychać „"+now+"” zamiast „"+expected+"”");
      },
      look: () => page.evaluate(() => {
        const box = canvas.getBoundingClientRect(), words = document.querySelector("#words");
        return {level, won, mistakes, text:words.textContent, syllables:[...words.querySelectorAll("i")].map(i => i.textContent).join("-"),
          seals:document.querySelectorAll("#seals:not([hidden]) .set").length, tones, step:document.querySelector("#btnLevels").textContent,
          bulbs:document.querySelector("#btnHint").textContent,
          things:props.filter(p => !p.delivered).map(({id,type,color,small,x,y}) => ({id,type,color,small,at:[box.x+x,box.y+y]}))};
      }),
      // Palec leży na ekranie ok. 0,1 s, a gra w tym czasie rysuje dalej. Przy stuknięciu drży o 2 mm.
      async finger(from,to,shake = 10) {
        await send("touchStart",from);
        await page.clock.runFor(50);
        for (const [x,y] of to ? [.3,.7,1].map(k => [(to[0]-from[0])*k,(to[1]-from[1])*k]) : [[shake*.8,-shake*.6]]) await send("touchMove",[from[0]+x,from[1]+y]);
        await page.clock.runFor(50);
        await send("touchEnd");
      },
      async move(...ids) {
        const {things} = await g.look();
        await g.finger(...ids.map(id => things.find(p => p.id===id).at));
      },
      // Robi dokładnie to, co jest napisane na zwoju.
      async obey(lang = "pl") {
        const {level,text,things} = await g.look(), found = meaning(text,lang).map(part => things.filter(fits(part)));
        assert(found.length && found.every(list => list.length===1),"Zwój "+level+" „"+text+"” pasuje do "+found.map(list => list.length));
        await g.finger(...found.map(([p]) => p.at));
      },
      // Pudło: coś, o czym polecenie nie mówi.
      async miss() {
        await g.finger(...await page.evaluate(() => {
          const box = canvas.getBoundingClientRect(), rules = mission().steps[step];
          return props.filter(p => !p.delivered && !rules.some(rule => matches(p,rule))).slice(0,rules.length).map(p => [box.x+p.x,box.y+p.y]);
        }));
      },
      // Przez mapę: najpierw miejsce, potem numer.
      async visit(id) {
        const at = ROUTE.indexOf(id);
        let place = 0;
        for (let left=at;left>=PLACES[place];) left -= PLACES[place++];
        await page.tap("#btnLevels");
        await page.locator("#places button").nth(place).tap();
        await page.locator("#pickerGrid button",{hasText:new RegExp("^"+(at+1)+"$")}).tap();
        assert((await g.look()).level===id,"Mapa otworzyła inną planszę niż "+id);
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,"Błędy strony: "+errors.join(", "));
        await ctx.close();
      }
    };
    return g;
  }

  // Zaliczenia i zużyte żarówki z losowych starych zapisów. Co trzeci otwieramy jeszcze raz, już z nową listą.
  async function oldSaves(seed,count) {
    const ctx = await browser.newContext(), page = await ctx.newPage(), random = dice(seed);
    page.setDefaultTimeout(15000);
    const {events} = await attachKidsEnv(page);
    await page.addInitScript(() => {
      KidsBridge.loadState = () => sessionStorage.save;
      KidsBridge.saveState = json => { sessionStorage.save = json; };
      sessionStorage.save ??= "";
    });
    await page.goto(GAME,{timeout:30000});
    const progress = () => page.evaluate(ids => {
      const now = {level, done:state.done, list:JSON.parse(sessionStorage.save).done};
      now.used = ids.map(id => { level = id; return used(); });
      return now;
    },span(1,16));
    for (let i=0;i<count;i++) {
      const raw = oldSave(random), {done,used} = oldProgress(raw), first = ROUTE.find(id => !done.includes(id));
      await page.evaluate(raw => { sessionStorage.save = raw; },raw);
      for (const when of i%3 ? ["pierwsze"] : ["pierwsze","drugie"]) {
        await page.reload();
        const now = await progress().catch(e => ({error:e.message.split("\n")[0]}));
        // Przy drugim otwarciu może już wrócić zaliczona plansza do powtórki.
        assert((now.level===first || when==="drugie") && JSON.stringify([now.done,now.list,now.used])===JSON.stringify([done,done,used]) && !events.pageErrors.length,
          when+" otwarcie zapisu "+raw+" dało "+JSON.stringify(now)+" zamiast "+JSON.stringify({level:first,done,used})+" "+events.pageErrors);
      }
    }
    await ctx.close();
  }

  // To samo oczami dziecka: zielone numery na mapie i żarówki na planszach. Śmieci w nowej liście niczego nie dodają.
  async function oldMap() {
    const g = await open({lang:"pl",level:9,done:0b100011111,hints:{1:2,5:1,9:2},hintsAtWin:{1:2},courseSig:"16:lq4y9c"}), {page} = g;
    const now = await g.look();
    assert(now.level===17 && now.step==="1/100" && now.bulbs==="💡2","Stary zapis otwiera "+now.level+" "+now.step+" "+now.bulbs);
    await page.tap("#btnLevels");
    const green = [];
    for (const tile of await page.locator("#places button").all()) {
      await tile.tap();
      green.push(await page.locator("#pickerGrid .done").allTextContents());
    }
    assert(green.join(" ")===" 13,14,15   48 49 53 ","Zielone numery ze starego zapisu: "+JSON.stringify(green));
    await page.tap("#close");
    for (const [id,step,bulbs] of [[1,13,0],[4,48,2],[5,49,1],[9,53,0]]) {
      await g.visit(id);
      const now = await g.look();
      assert(now.step===step+"/100" && now.bulbs==="💡"+bulbs,"Zwój "+id+" ze starego zapisu: "+now.step+" "+now.bulbs);
    }
    // Powtórka nie wyprzedza trasy: dawne długie zwoje nie zaczynają wizyty, dopóki przed nimi są krótkie do przeczytania.
    const old = {...g.saved(),level:17,reviews:Object.fromEntries(g.saved().done.map(id => [id,[-5,0]])),reviewDay:-5};
    await g.close();
    const later = await open(old);
    assert((await later.look()).level===17,"Po przerwie gra zaczyna od dawnej powtórki "+(await later.look()).level);
    await later.close();
    const odd = await open({done:[1,"2",2.5,999,null,17,17],level:17});
    assert(odd.saved().done.join()==="17,1","Uszkodzona lista: "+odd.saved().done);
    await odd.close();
  }

  // Pierwszy krótki zwój: cisza przed próbą, ślad pomyłki i dwie pieczęcie z rzędu.
  async function firstScroll() {
    const g = await open({lang:"pl",level:3,done:7},{card:true}), {page} = g, names = FIRST_WORDS;
    const goal = await page.textContent("#kidsStartGoal");
    await g.hears(goal,"Karta startowa");
    await startGame(page);
    const start = await g.look(), first = start.text;
    assert(start.level===17 && start.things.length===4 && names[first] && !start.syllables && start.seals===0,"Po trzecim zwoju: "+JSON.stringify(start));
    await page.tap("#words");
    let now = await g.look();
    assert(now.syllables.replace("-","")===first && now.syllables.includes("-") && now.tones===1,"Dotknięty zwój: "+now.syllables+", dźwięki "+now.tones);
    await g.hears("","Dotknięty zwój");

    await page.evaluate(() => { drawn = []; });
    await g.move("cat");
    await g.wait(100);
    now = await g.look();
    assert(now.mistakes===1 && now.text===first && now.tones===2 && await page.evaluate(() => drawn.includes("KOT")),"Po pomyłce nie ma nazwy wskazanej rzeczy albo dźwięku");
    await g.hears("","Pomyłka");
    await g.move(names[first]);
    await g.hears(first.toLowerCase(),"Pierwsze trafienie");
    await g.move(names[first]);
    now = await g.look();
    assert(!now.won && now.seals===1 && now.text===first && !g.events.levels.length,"Jedno trafienie nie kończy zwoju: "+JSON.stringify(now));
    await g.wait(1500);
    now = await g.look();
    const second = now.text;
    assert(second!==first && names[second] && !now.syllables && now.seals===1,"Potem pyta o drugie słowo: "+now.text+" "+now.syllables);

    // Obrót telefonu niczego nie gubi.
    await page.setViewportSize({width:840,height:385});
    await page.waitForFunction(() => W>H);
    now = await g.look();
    assert(now.text===second && now.seals===1 && now.mistakes===1,"Obrót zgubił pieczęć albo słowo: "+JSON.stringify(now));

    // Pomyłka zrywa serię: znów trzeba trzech trafień, za każdym razem w inne słowo niż przed chwilą.
    await g.move("cat");
    assert((await g.look()).seals===0,"Pomyłka zostawiła pieczęć");
    await g.hears("","Druga pomyłka");
    for (let hit=0, last="";hit<3;hit++) {
      const {text,won} = await g.look();
      assert(!won && text!==last && names[text],"Po trafieniach: "+hit+" zwój pyta o "+text+" po "+last);
      await g.move(names[last = text]);
      await g.hears(text.toLowerCase(),"Trafione słowo");
      await g.wait(1500);
    }
    const [won,...more] = g.events.levels;
    assert(won?.level===17 && won.success && won.mistakes===2 && !won.hints && !more.length,"Wynik: "+JSON.stringify(g.events.levels));
    assert(g.saved().done.join()==="1,2,3,17","Zapis po wygranej: "+g.saved().done);
    await goNext(page,"#next");
    assert((await g.look()).level===18,"Po 17 powinien być 18");
    await g.close();
  }

  // Polecenie: stuknięcie i puszczenie obok nic nie kosztują, a zwierzę można też przyciągnąć do rzeczy.
  async function firstOrder() {
    const g = await open({lang:"pl",level:41,done:before(41)}), {page} = g, tones = async () => (await g.look()).tones;
    await g.hears(await page.evaluate(() => LINES.pl.drag),"Pierwsze polecenie");
    const {things} = await g.look(), [x,y] = things.find(p => p.id==="fish").at;
    await g.finger([x,y],null,0);
    await g.hears(await page.evaluate(() => LINES.pl.drag),"Stuknięta rzecz");
    const quiet = await tones();
    await g.move("owl");
    assert(await tones()>quiet,"Stuknięte zwierzę milczy");
    await g.finger([x,y],[205,y]);
    assert((await g.look()).mistakes===0,"Stuknięcie albo puszczenie obok policzyło się jak pomyłka");
    await g.move("fish","cat");
    await g.wait(600);
    assert((await g.look()).mistakes===1,"Ryba dla kota powinna być pomyłką");
    await g.hears("","Pomyłka");
    await g.move("owl","fish");
    assert((await g.look()).won,"Sowa przyciągnięta do ryby to też dobra odpowiedź");
    await g.hears("Daj rybę sowie.","Wykonane polecenie");
    await g.close();
  }

  // Zgadujący schodzi o jeden szczebel, nie do trzech znanych słów, a potem wraca do odłożonego zwoju.
  async function rungs() {
    const g = await open({lang:"pl",level:18,done:ROUTE}), {page} = g;
    for (let i=0;i<6;i++) await g.miss();
    await g.wait(3000);
    assert((await g.look()).level===18,"Z najkrótszych zwojów nie ma dokąd schodzić");
    for (const [id,from,to] of [[22,17,19],[33,20,28],[45,29,40],[55,41,52],[5,53,60],[12,4,7]]) {
      await g.wait(5000); // tę samą radę lektor powtarza dopiero po 4,5 s
      await g.visit(id);
      if (id===33) {
        for (let i=0;i<5;i++) { await g.wait(5100); await g.miss(); }
        await g.wait(3000);
        assert((await g.look()).level===33,"Powolne pomyłki to nie zgadywanie");
      }
      await g.heard();
      for (let i=0;i<4;i++) await g.miss();
      await g.hears(await page.evaluate(() => LINES.pl.easier),"Zgadywanie na "+id);
      await g.wait(3000);
      const {level} = await g.look();
      assert(level>=from && level<=to,"Zgadywanie na "+id+" prowadzi na "+level+" zamiast "+from+"–"+to);
      if (id!==33) continue;
      for (let i=0;i<3;i++) { await g.obey(); await g.wait(2000); }
      await goNext(page,"#next");
      assert((await g.look()).level===33,"Po krótszym zwoju gra nie wróciła do odłożonego");
    }
    await g.close();
  }

  // Trasa: każdy zwój trzeba przeczytać, lektor czyta go raz i dopiero po trafieniu.
  async function route(lang,ids) {
    const g = await open({level:3,done:ROUTE.filter(id => !ids.includes(id))}), {page} = g;
    if (lang==="en") { await page.tap("#btnLang"); await g.heard(); } // gra zawsze otwiera się po polsku
    const cues = await page.evaluate(lang => ["goal","pair","drag"].map(key => LINES[lang][key]),lang);
    for (const id of ids) {
      const early = await g.heard(), start = await g.look();
      assert(start.level===id && start.step===ROUTE.indexOf(id)+1+"/100","Zamiast zwoju "+id+" jest "+start.level+" "+start.step);
      assert(!early || cues.includes(early),"Zwój "+id+" odezwał się przed próbą: "+early);
      for (let hits=id<41 ? 3 : 1;hits;hits--) {
        const {text,won} = await g.look();
        assert(!won,"Zwój "+id+" skończył się za wcześnie");
        await g.obey(lang);
        assert((await g.heard()).toUpperCase()===text,"Zwój "+id+" „"+text+"” przeczytany inaczej");
        await g.wait(2000);
      }
      await goNext(page,"#next");
    }
    assert(g.events.levels.map(l => l.level).join()===ids.join() && g.events.levels.every(l => l.success && !l.mistakes && !l.hints),"Wyniki: "+JSON.stringify(g.events.levels));
    await g.close();
  }

  // Tabela: jedno rozwiązanie w obu językach, a obok zawsze coś, co różni się tylko jednym słowem.
  async function table() {
    const g = await open({done:ROUTE}), {order,rows,LINES,cut} = await g.page.evaluate(() => ({order:ORDER, LINES, cut:syllables.pl,
      rows:levels.map(({items,ask},i) => ({id:i+1,ask,things:items?.split(" ").map(id => prop(id))})).slice(16,60)}));
    assert(order.join()===ROUTE.join() && rows.length===44,"Trasa: "+order);
    const kinds = [["cat","owl","dragon"],["basket","mug","jug","chest"],["key","torch","hammer"]], seen = new Set();
    for (const {id,ask,things} of rows) for (const lang of ["pl","en"]) {
      const texts = (ask || ["q"+id]).map(key => LINES[lang][key]), size = things.length;
      assert(size===(id<25 || [29,30,32,33,35,36,38,39].includes(id) ? 4 : 6),"Zwój "+id+" ma "+size+" rzeczy");
      for (const [nr,text] of texts.entries()) {
        const where = "Zwój "+id+" „"+text+"”: ", parts = meaning(text,lang);
        assert(parts.length===(ask ? 1 : 2) && parts.every(part => things.filter(fits(part)).length===1),where+"nie ma jednego rozwiązania");
        if (nr<2) { // trzeci to powtórka: bywa też w innych zwojach
          assert(id<29 || !seen.has(text.toLowerCase()),where+"taki tekst już był");
          seen.add(text.toLowerCase());
        }
        // Bez cechy: przy rzeczy do podania stoi inna rzecz, przy zwierzęciu inne zwierzę, przy narzędziu inne narzędzie.
        const tool = /^(otwórz|zapal|napraw|open|light|fix)/i.test(text);
        parts.forEach(({type,look},i) => {
          const others = things.filter(p => p.type!==type), kind = kinds.find(list => list.includes(type));
          assert(look ? others.some(p => looks(p,look)) && things.some(p => p.type===type && !looks(p,look)) :
            i || tool ? others.some(p => kind.includes(p.type)) : others.length>1,where+"słowo „"+(look || type)+"” można pominąć");
        });
        if (lang==="pl") for (const word of text.toUpperCase().replace(".","").split(" ")) for (const part of cut[word] || [word]) {
          assert((cut[word] || [word]).join("")===word && part.replace(/I(?=[AĄEĘOÓUY])/g,"").match(/[AĄEĘIOÓUY]/g)?.length===1,where+"sylaby "+cut[word]);
        }
      }
    }
    assert(new Set(rows.map(r => r.things.map(p => p.id).sort().join())).size===44,"Dwa zwoje mają tę samą scenę");
    await g.close();
  }

  // Rzeczy, zwój, pieczęcie i mapa mieszczą się na każdym telefonie i są wygodnym celem.
  async function shapes(phone) {
    const g = await open({lang:"pl",level:17,done:ROUTE},{phone}), {page} = g, [width,height] = phones[phone];
    for (const id of [17,24,28,37,40,52,60,14]) {
      await g.visit(id);
      const bad = await page.evaluate(([width,height]) => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect(), box = rect("#scene"), scroll = rect("#scroll"), words = document.querySelector("#words");
        const inside = r => r.left>=0 && r.top>=0 && r.right<=width && r.bottom<=height, bad = [];
        if (!inside(scroll) || scroll.height<44 || scroll.left<68 && scroll.top<56 || words.scrollWidth>words.clientWidth) bad.push("zwój");
        for (const b of document.querySelectorAll("#seals:not([hidden]) b")) {
          const seal = b.getBoundingClientRect(), covers = r => r.left<seal.right && seal.left<r.right && r.top<seal.bottom && seal.top<r.bottom;
          if (!inside(seal) || [...words.querySelectorAll("span")].some(word => covers(word.getBoundingClientRect()))) bad.push("pieczęć na literach albo za ekranem");
        }
        if (size<44) bad.push("za małe rzeczy");
        for (const p of props) {
          if (box.top+p.y-size*.5<scroll.bottom || box.left+p.x-size*.5<0 || box.left+p.x+size*.5>width || box.top+p.y+size*.5>height) bad.push(p.id+" wystaje");
          for (const q of props) if (q!==p && Math.abs(p.x-q.x)<size && Math.abs(p.y-q.y)<size) bad.push(p.id+" na "+q.id);
        }
        return bad;
      },[width,height]);
      assert(!bad.length,phone+", zwój "+id+": "+bad.join(", "));
    }
    await page.tap("#btnLevels");
    for (const tile of await page.locator("#places button").all()) {
      await tile.tap();
      const bad = await page.evaluate(() => {
        const dialog = document.querySelector("#pickerOverlay"), frame = dialog.getBoundingClientRect();
        return [...dialog.querySelectorAll("button")].filter(b => {
          const r = b.getBoundingClientRect();
          return r.width<44 || r.height<44 || r.left<frame.left || r.right>frame.right || r.top<frame.top || r.bottom>frame.bottom || b.scrollWidth>b.clientWidth;
        }).map(b => b.textContent);
      });
      assert(!bad.length,phone+", mapa nie mieści: "+bad.join(", "));
    }
    await g.close();
  }

  // Kto dotyka po kolei zamiast czytać, prawie nigdy nie przechodzi czysto.
  async function blind() {
    const mine = [20,24,28,29,32,36,40,42,47,54,59], g = await open({lang:"pl",level:20,done:ROUTE}), clean = [];
    for (const id of mine) {
      const before = g.events.levels.length;
      await g.visit(id);
      for (let i=0;;i++) {
        const {level,won,mistakes,things} = await g.look();
        if (won) {
          const noted = g.events.levels.at(-1).mistakes;
          assert(g.events.levels.length>before && noted===(id<41 && mistakes===1 ? 2 : mistakes),"Zwój "+id+": pudeł "+mistakes+", w dzienniku "+noted);
          if (noted<=1) clean.push(id);
        }
        if (won || level!==id) break;
        assert(i<60,"Bot utknął na "+id);
        const n = things.length, spots = id<41 ? [i%n] : [Math.floor(i/(n-1))%n,(Math.floor(i/(n-1))+1+i%(n-1))%n];
        await g.finger(...spots.map(k => things[k].at));
        await g.wait(2500);
      }
    }
    assert(clean.length<=2,"Dotykanie po kolei przechodzi czysto na "+clean);
    // Jeden zły obrazek na krótkim zwoju: dalej można zgadnąć z tego, co zostało, więc nie jest to czysta wygrana.
    await g.visit(17);
    await g.move("cat");
    for (let hit=0;hit<3;hit++) {
      await g.wait(1500);
      await g.move(FIRST_WORDS[(await g.look()).text]);
    }
    const once = g.events.levels.at(-1);
    assert(once.level===17 && once.success && once.mistakes===2,"Jedno pudło na krótkim zwoju zapisało się jako "+JSON.stringify(once));
    await g.close();
  }

  // Po kilka stron naraz, żeby laptop nadążał z wczytywaniem.
  await Promise.all([1,2,3,4].map(part => oldSaves(part*7919,55)));
  await Promise.all([oldMap(),firstScroll(),firstOrder(),table()]);
  await Promise.all([rungs(),blind(),route("pl",[17,20,25,28,29,34,37,40,41,44,47,50,52,53,54,58,60]),route("en",[18,23,27,31,36,39,43,44,47,51,52,55,56,59])]);
  await Promise.all(Object.keys(phones).map(shapes));
  return "220 starych zapisów bez strat, 44 krótkie zwoje czytane po cichu, trzy trafienia z rzędu i szczeble w dół";
}
