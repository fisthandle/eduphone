// Książeczki 61–100: cztery strony historii i „Pamiętasz?”. Tekst milczy, dopóki strona nie jest rozwiązana,
// a odpowiedź wynika z całej strony, nie z ostatniego zdania. Do wcześniejszych stron można zajrzeć bez kary.
const GAME = "https://kids.local/czytanie-przygoda/index.html";
const phones = {pion:[411,840], waski:[360,740], poziom:[840,385]};
const span = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
// Zwoje, także dwa ostatnie miejsca na trasie: Las Skarbów stoi między trzecią a czwartą książką.
const SCROLLS = [...span(1,60),...span(101,115)], before = id => [...SCROLLS,...span(61,id-1)];
const stepOf = page => page+(page<76 ? 7 : 15);
const TITLES = ["Głodny smok","Zgubiony klucz","Ciemna wieża","Urodziny sowy","Noc w porcie","Skarb na wyspie","Kot detektyw","Listy i znaki"];

// Spisane z kartek, a nie z gry. Najpierw to, co wynika z całej strony, potem to, co pasuje do samego ostatniego zdania.
// „a>b” to przeciągnięcie, samo „a” dotknięcie, „|” rozdziela rzeczy, „/” całe ruchy, a „key~book” to klucz leżący obok książki.
const STORY = {
  61:["apple>dragon","apple|fish>dragon|cat"], 62:["fish-small>cat","fish-small|fish-big>cat"],
  63:["jug>dragon","jug|mug|mug-blue>dragon"], 64:["book>owl","book|apple|jug|key>owl"],
  66:["key~book>cat","key>cat"], 67:["key>chest-blue","key>chest-blue|chest-red"],
  68:["gem>dragon","gem>dragon|cat|owl"], 69:["torch|dragon>lamp-green","torch|dragon>lamp-green|lamp-red|lamp-blue"],
  71:["torch>lamp-big","torch>lamp-big|lamp-small|owl"], 72:["key>door-blue","key>door-blue|door-gold"],
  73:["key>chest-small","key>chest-small|chest-big|door-blue"], 74:["hammer>wheel-small","hammer>wheel-small|wheel-big|wheel-blue"],
  76:["mug-blue>cat","mug-blue|mug-red>cat"], 77:["book-blue>dragon","book-blue|lamp|hammer|mug-red>dragon"],
  78:["torch>lamp","torch|dragon|dragon-small>lamp"], 79:["apple-red>dragon","apple-red|apple-green|apple-gold>dragon"],
  81:["hammer>wheel-big","hammer>wheel-big|wheel-small|chest"], 82:["apple>dragon, fish>cat","apple>dragon/fish>cat|owl, fish>cat|owl"],
  83:["torch|dragon>lamp, apple>dragon","torch|dragon>lamp, apple>dragon|cat|cat-small"],
  84:["gem>jug, key>basket","gem>jug|basket|mug, key>jug|basket|mug"],
  86:["key>chest-blue","key>chest-blue|chest-red"], 87:["key-blue>chest-blue","key|key-red|key-blue>chest-blue"],
  88:["gem>dragon","gem>dragon|owl|fish"], 89:["book>owl, apple>dragon","book|apple|mug>owl, book|apple|mug>dragon"],
  91:["cat","cat|dragon|owl"], 92:["mug-blue>dragon","mug-blue|mug-red|mug-white>dragon"],
  93:["key-blue>door","key|key-red|key-blue>door"], 94:["jug","jug|mug|basket|chest-open"],
  96:["torch>lamp-green","torch>lamp-green|lamp-red|lamp-blue"], 97:["key>owl","key>owl|cat"],
  98:["apple>jug","apple>jug|mug|basket"], 99:["key>door-red","key>door-red|door-green|door-blue"]
};
// Tu tekst sam mówi o dwóch („stoją dwie skrzynie”, „komuś innemu” niż kot), więc trzecia rzecz by mu przeczyła.
const TWO = [86,97];
// „Pamiętasz?”: odpowiedzi na trzy pytania i strony, na których są.
const QUIZ = {
  65:["dragon cat book",[1,2,4]], 70:["book gem dragon",[1,3,3]], 75:["lamp-small hammer wheel",[1,4,4]], 80:["dragon mug-red cat",[2,1,4]],
  85:["dragon basket jug",[3,4,4]], 90:["key-blue dragon owl",[2,3,3]], 95:["cat mug-blue jug",[1,2,4]], 100:["owl dragon mug",[1,2,3]]
};
const answers = id => QUIZ[id][0].split(" ");
const steps = (id,which = 0) => STORY[id][which].split(", ").map(step => step.split("/").map(move => move.split(">").map(part => part.split("|"))));

// Nazwy rzeczy w tekście: po nich widać, że odpowiedź na pytanie naprawdę jest na podanej stronie.
const NAMES = {
  pl:{cat:"kot",fish:"ryb",owl:"sow",dragon:"smok",wheel:"koł",mug:"kub",lamp:"lamp",basket:"kosz",hammer:"młot",key:"klucz",jug:"dzban",chest:"skrzyni",
    book:"książk|czyta",gem:"klejnot",small:"mał",white:"biał",blue:"niebiesk",red:"czerwon",gold:"złot"},
  en:{cat:"cat",fish:"fish",owl:"owl",dragon:"dragon",wheel:"wheel",mug:"mug",lamp:"lamp",basket:"basket",hammer:"hammer",key:"key",jug:"jug",chest:"chest",
    book:"book|read",gem:"gem",small:"small",white:"white",blue:"blue",red:"red",gold:"gold"}
};
const BOXES = ["basket","jug","mug","chest"], ALIVE = ["cat","fish","owl","dragon"];
// Co pasuje do samego pytania: „kto” to ktoś żywy, „w czym” to coś, do czego można włożyć.
const asksFor = (question,{type}) => /^Kto/.test(question) ? ALIVE.includes(type) : /kubka/.test(question) ? type==="mug" : /klucz otworzył/.test(question) ? type==="key" :
  /lampa/.test(question) ? type==="lamp" : /W czym|Gdzie/.test(question) ? BOXES.includes(type) : !ALIVE.includes(type);

export async function booksFlow(browser,{attachKidsEnv,startGame,assert}) {
  async function open(state,{phone = "pion",card} = {}) {
    const [width,height] = phones[phone], ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const stateBox = {raw:JSON.stringify(state)}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.voices = [];
      window.tones = 0;
      const tone = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...at) { tones++; return tone.apply(this,at); };
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd","speakSeq"]) {
        const speak = KidsBridge[name];
        KidsBridge[name] = (text,...rest) => { voices.push(text); speak(text,...rest); };
      }
      let seed = 11;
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
      async hears(expected,when) {
        const now = await g.heard();
        assert(now===expected,when+": słychać „"+now+"” zamiast „"+expected+"”");
      },
      line: (key,lang = "pl") => page.evaluate(([key,lang]) => LINES[lang][key],[key,lang]),
      actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail)),
      look: () => page.evaluate(() => {
        const box = canvas.getBoundingClientRect(), text = selector => (document.querySelector(selector)?.innerText || "").replace(/\s+/g," ").trim();
        return {level, won, mistakes, step, tones, all:text("#words"), text:text("#words .leaf.open"), ask:text("#words .ask"), marked:text("#words mark"),
          syllables:document.querySelectorAll("#words i").length, counter:text("#btnLevels"), bulbs:text("#btnHint"), message:text("#message:not([hidden])"),
          tabs:[...document.querySelectorAll("#tabs:not([hidden]) button")].map(b => b.classList.contains("open")).join(),
          seals:document.querySelectorAll("#seals:not([hidden]) .set").length,
          lit:props.filter(p => p.at!==undefined).map(p => p.id).join(),
          things:props.filter(p => !p.delivered).map(({id,type,row,col,small,x,y}) => ({id,type,row,col,small,at:[box.x+x,box.y+y]}))};
      }),
      // Palec leży na ekranie ok. 0,1 s i drży o 2 mm, a gra w tym czasie rysuje dalej.
      async finger(from,to) {
        await send("touchStart",from);
        await page.clock.runFor(50);
        for (const [x,y] of to ? [.3,.7,1].map(k => [(to[0]-from[0])*k,(to[1]-from[1])*k]) : [[8,-6]]) await send("touchMove",[from[0]+x,from[1]+y]);
        await page.clock.runFor(50);
        await send("touchEnd");
      },
      // Pierwsza z nazwanych rzeczy. „key~book” to klucz najbliżej książki.
      async move(...ids) {
        const {things} = await g.look();
        await g.finger(...ids.map(id => {
          const [mine,near] = id.split("~"), found = things.filter(p => p.id===mine), to = near && things.find(p => p.id===near).at;
          assert(found.length,"Na scenie nie ma "+id);
          return (to ? found.sort((a,b) => Math.hypot(a.at[0]-to[0],a.at[1]-to[1])-Math.hypot(b.at[0]-to[0],b.at[1]-to[1])) : found)[0].at;
        }));
      },
      async tap(selector) {
        const box = await page.locator(selector).boundingBox();
        await g.finger([box.x+box.width/2,box.y+box.height/2]);
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        assert(!errors.length,"Błędy strony: "+errors.join(", "));
        await ctx.close();
      }
    };
    return g;
  }

  // Dziecko z całą dotychczasową drogą trafia na pierwszą stronę i niczego nie traci. Starsze zapisy zaczynają tam, gdzie zaczynały.
  async function saves() {
    const g = await open({lang:"pl",level:106,done:before(61).filter(id => id<113),hints:{5:2,60:1},courseSig:"60:1abcdef"}), now = await g.look();
    assert(now.level===61 && now.counter==="68/115" && now.text===await g.line("s61"),"Po zwojach z Portu gra otwiera "+now.level+" "+now.counter+" „"+now.text+"” zamiast strony 61");
    const {done,hints} = g.saved();
    assert(done.length===72 && JSON.stringify(hints)==='{"5":2,"60":1}',"Zapis stracił zaliczenia albo żarówki: "+JSON.stringify([done,hints]));
    await g.close();
    // Kto przeczytał 60 dawnych zwojów i dwie książki, wraca po nowe krótkie zwoje, a książki zostają przeczytane.
    for (const [save,level,counter,green] of [[{},17,"1/115",0],[{level:16,done:65535,hints:{9:2}},17,"1/115",16],[{level:71,done:span(1,70)},101,"52/115",70]]) {
      const old = await open(save), now = await old.look();
      assert(now.level===level && now.counter===counter && old.saved().done.length===green,"Zapis "+JSON.stringify(save)+" otwiera "+now.level+" "+now.counter+" i "+old.saved().done.length+" zaliczonych");
      await old.close();
    }
  }

  // Kartka mieści się bez przewijania i dzielenia wyrazów, literami co najmniej 21 px, a rzeczy leżą obok niej, nie pod nią.
  async function fits(g,phone,where) {
    const bad = await g.page.evaluate(([width,height]) => {
      const $ = s => document.querySelector(s), rect = el => el.getBoundingClientRect(), bad = [], book = rect($("#scroll")), box = rect($("#scene"));
      const seen = el => getComputedStyle(el).visibility==="visible", inside = (r,o) => r.left>=o.left-.5 && r.right<=o.right+.5 && r.top>=o.top-.5 && r.bottom<=o.bottom+.5;
      const crosses = (a,b) => a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom, screen = {left:0,top:0,right:width,bottom:height};
      const words = [...document.querySelectorAll("#words p > span, #words mark > span")].filter(seen), tabs = [...document.querySelectorAll("#tabs:not([hidden]) button")];
      // Litery, a nie pudełka: wcięcie w przepisie nasuwało słowo na słowo.
      const range = document.createRange(), ink = words.map(word => (range.selectNodeContents(word), rect(range)));
      if (words.length<3 || ink.some((a,i) => ink.some((b,j) => j<i && Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>a.height/2))) bad.push("brak słów albo jedno na drugim");
      for (const word of words) {
        if (parseFloat(getComputedStyle(word).fontSize)<21) bad.push("litery "+getComputedStyle(word).fontSize);
        if (word.getClientRects().length!==1 || !inside(rect(word),book)) bad.push("wyraz „"+word.textContent+"”");
      }
      if ($("#words").scrollWidth>$("#words").clientWidth || !inside(book,screen)) bad.push("książka");
      const top = Math.min(book.top,...tabs.map(b => rect(b).top));
      // Najdłuższa jest ostatnia: jedna książka chowa list, kartkę, przepis i drogowskaz. Na wąskim ekranie zajmuje połowę.
      if (width<height ? book.bottom-top>height*(level===100 && width<400 ? .53 : .45)+1 : book.right>width*.6) bad.push("książka zajmuje "+Math.round(book.bottom-top)+"×"+Math.round(book.width));
      for (const b of tabs) {
        const r = rect(b);
        if (r.width<44 || r.height<44 || !inside(r,screen) || r.left<68 && r.top<56 || words.some(word => crosses(r,rect(word)))) bad.push("zakładka "+b.textContent);
      }
      for (const b of document.querySelectorAll("header button")) if (b.scrollWidth>b.clientWidth || !inside(rect(b),screen)) bad.push("pasek „"+b.textContent+"”");
      if (size<44) bad.push("za małe rzeczy");
      const things = props.map(p => ({left:box.left+p.x-size/2,right:box.left+p.x+size/2,top:box.top+p.y-size/2,bottom:box.top+p.y+size/2,id:p.id}));
      things.forEach((a,i) => {
        if (!inside(a,screen) || crosses(a,book)) bad.push(a.id+" wystaje");
        if (things.some((b,j) => j<i && Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)) bad.push(a.id+" zasłania sąsiada");
      });
      return bad;
    },phones[phone]);
    assert(!bad.length,phone+", "+where+": "+[...new Set(bad)].join(", "));
  }

  // Wszystkie strony po kolei: po cichu do rozwiązania, potem lektor czyta całą kartkę, a „Dalej” działa od razu.
  async function read(lang,phone,ids = span(61,100)) {
    const g = await open({level:3,done:before(101).filter(id => !ids.includes(id))},{phone}), {page} = g;
    if (lang==="en") { await page.tap("#btnLang"); await g.heard(); } // gra zawsze otwiera się po polsku
    const cues = await page.evaluate(lang => ["page","recall"].map(key => LINES[lang][key]),lang);
    for (const id of ids) {
      const where = lang+", strona "+id, early = await g.heard(), start = await g.look();
      assert(start.level===id && start.counter===stepOf(id)+"/115",where+": jest "+start.level+" "+start.counter);
      assert(!early || cues.includes(early),where+" odezwała się przed próbą: "+early);
      if (QUIZ[id]) {
        for (const [i,answer] of answers(id).entries()) {
          const text = await g.line("s"+id+"abc"[i],lang), now = await g.look();
          assert(now.ask===text && now.seals===i && !now.text && !now.won,where+": pytanie „"+now.ask+"”, pieczęcie "+now.seals+", otwarta „"+now.text+"”");
          if (!i) await fits(g,phone,where);
          await g.move(answer);
          await g.hears(text,where+", dobra odpowiedź");
          await g.wait(i<2 ? 6000 : 1000);
        }
      } else {
        const text = await g.line("s"+id,lang);
        assert(start.text===text && !start.syllables && !start.tabs && !start.ask,where+": na kartce „"+start.text+"” zamiast „"+text+"”");
        await fits(g,phone,where);
        for (const [i,[parts]] of steps(id).entries()) {
          if (i) { await g.heard(); await g.wait(700); }
          await g.move(...parts.map(ids => ids[0]));
        }
        await g.hears(text,where+" po rozwiązaniu");
        await g.wait(1000);
      }
      const {won,mistakes} = await g.look();
      assert(won && !mistakes,where+": dobre rozwiązanie nie przeszło");
      if (id===100) break;
      await page.tap("#next");
      await g.wait(20);
      assert((await g.look()).level===id+1,where+": po dotknięciu „Dalej” gra jeszcze czeka");
    }
    assert(g.events.levels.map(l => l.level).join()===ids.join() && g.events.levels.every(l => l.success && !l.mistakes && !l.hints),"Wyniki: "+JSON.stringify(g.events.levels));
    // Po ostatniej stronie nie ma już co czytać dalej, więc otwiera się mapa.
    if (ids.at(-1)===100) {
      assert(g.events.progress.at(-1).done && g.events.course.join()==="115,115","Droga nie doszła do końca: "+JSON.stringify([g.events.progress.at(-1),g.events.course]));
      assert(/★/.test(await page.textContent("#next")),"Koniec drogi: "+await page.textContent("#next"));
      await page.tap("#next");
      await g.hears(await g.line("end",lang),"Koniec ostatniej książki");
      assert(await page.locator("#pickerOverlay[open] #shelf button.done").count()===8,"Na półce nie widać ośmiu przeczytanych książek");
    }
    await g.close();
  }

  // Ostatnie zdanie nie wystarcza, a każde logicznie dobre rozwiązanie jest dobre.
  async function judge() {
    const g = await open({lang:"pl",level:61,done:before(101)}), {page} = g, visit = id => page.evaluate(id => start(id),id);
    async function tries(id,want,...moves) {
      await visit(id);
      for (const move of moves) { await g.move(...move.split(">")); await g.wait(700); }
      const {won,mistakes} = await g.look();
      assert(won===want.won && mistakes===want.mistakes,"Strona "+id+", "+moves.join(", ")+": "+JSON.stringify({won,mistakes})+" zamiast "+JSON.stringify(want));
      if (!won) await page.evaluate(() => { delete state.attempts[level]; });
    }
    const wins = {won:true,mistakes:0}, wrong = {won:false,mistakes:1}, notYet = {won:false,mistakes:0};
    await tries(61,wrong,"fish>dragon"); // „Nakarm go”, ale ryb nie lubi
    await tries(61,wins,"dragon>apple"); // smok przyciągnięty do jabłka to też nakarmiony smok
    await tries(63,notYet,"jug>mug");    // przelanie wody do kubka to jeszcze nie picie
    await tries(63,wins,"jug>mug","mug>dragon");
    await tries(63,wrong,"mug>dragon");  // pusty kubek
    await tries(66,wrong,"key~lamp>cat");
    await tries(69,wins,"dragon>lamp-green");
    await tries(71,notYet,"torch>owl");  // sowa nie utrzyma pochodni, ale zdanie na to pozwala
    await tries(78,wrong,"dragon>lamp");
    await tries(78,wrong,"dragon-small>lamp");
    await tries(82,wrong,"fish>cat");    // kot musi poczekać
    await tries(83,wrong,"apple>dragon");
    await tries(83,wins,"dragon>lamp","apple>dragon");
    await tries(91,wrong,"owl");
    await tries(94,wrong,"mug");
    await tries(97,wrong,"key>cat");
    // Kto czyta spokojnie, a trzeci raz nie trafia, widzi, że może wybrać inną stronę.
    await visit(72);
    for (let i=0;i<3;i++) {
      assert(!await page.locator("[data-kids-exit]").count(),"Wyjście pulsuje już po "+i+" pomyłkach");
      await g.wait(6000);
      await g.move("key","door-gold");
    }
    assert(await page.locator("#btnLevels[data-kids-exit]").count(),"Po trzech pomyłkach nie widać wyjścia ze strony");
    await g.close();
  }

  // Tabela gry kontra klucz spisany z kartek: ile trafia ten, kto czyta tylko ostatnie zdanie, i czy pytań nie da się zgadnąć.
  async function table() {
    const g = await open({lang:"pl",level:61,done:before(101)}), ids = Object.keys(STORY).map(Number);
    const {LINES,cut,scenes} = await g.page.evaluate(() => ({LINES, cut:syllables.pl, scenes:Object.fromEntries(Array.from({length:40},(_,i) => i+61).map(id => {
      start(id);
      const {steps,key,quiz} = mission(), good = steps.map(([source,target]) => props.flatMap((a,i) => target ?
        props.flatMap((b,j) => i!==j && (matches(a,source) && matches(b,target)) ? [[i,j]] : []) : matches(a,source) ? [[i]] : []));
      return [id,{good,key,quiz,things:props.map(({id,type,color,small,row,col}) => ({id,type,color,small,row,col}))}];
    }))}));
    const sentences = text => text.match(/[^.!?]+[.!?]*/g).map(s => s.trim());
    for (const id of ids) {
      const {good,things,key} = scenes[id], where = "Strona "+id+": ";
      const picks = (want,i) => {
        const [mine,near] = want.split("~");
        const book = near && things.find(p => p.id===near);
        return things[i].id===mine && (!book || things[i].row===book.row && Math.abs(things[i].col-book.col)===1);
      };
      const all = moves => moves.flatMap(([from,to]) => things.flatMap((_,i) => !from.some(id => picks(id,i)) ? [] : to ? things.flatMap((_,j) => j!==i && to.some(id => picks(id,j)) ? [[i,j]] : []) : [[i]]));
      const mine = steps(id).map(all), lazy = steps(id,1).map(all);
      assert(JSON.stringify(good)===JSON.stringify(mine),where+"gra uznaje "+JSON.stringify(good)+", a z tekstu wynika "+JSON.stringify(mine));
      const luck = lazy.reduce((p,list,i) => p*list.filter(move => good[i].some(g => g.join()===move.join())).length/list.length,1);
      assert(luck<=(TWO.includes(id) ? .5 : .34),where+"samo ostatnie zdanie wystarcza w "+Math.round(luck*100)+"%");
      const texts = ["pl","en"].map(lang => sentences(LINES[lang]["s"+id]));
      assert(texts[0].length===texts[1].length && key>=1 && key<=texts[0].length,where+"zdanie "+key+" z "+texts.map(t => t.length));
    }
    for (const id of Object.keys(QUIZ).map(Number)) {
      const {good,things,quiz} = scenes[id], list = answers(id);
      assert(list.every((want,i) => good[i].length===1 && things[good[i][0][0]].id===want) && quiz.join()===QUIZ[id][1].join(),"Pytania "+id+": "+JSON.stringify([good,quiz]));
      const luck = list.reduce((p,_,i) => p/things.filter(thing => asksFor(LINES.pl["s"+id+"abc"[i]],thing)).length,1);
      assert(luck<=1/20,"Pytania "+id+" zgaduje się raz na "+Math.round(1/luck));
      // Odpowiedź jest na podanej stronie: nazwana albo jedyna, której tekst nie wyklucza.
      for (const lang of ["pl","en"]) list.forEach((want,i) => {
        const page = id-5+quiz[i], text = LINES[lang]["s"+page].toLowerCase(), [type,tint] = want.split("-"), says = word => NAMES[lang][word].split("|").some(stem => text.includes(stem));
        const rivals = scenes[page].things.filter(p => p.id!==want && (tint ? p.type===type : BOXES.includes(type) && BOXES.includes(p.type)));
        assert(says(type) && (!tint || says(tint)) || rivals.length>1 && rivals.every(p => says(tint ? p.color : p.type)),lang+", pytanie "+id+"abc"[i]+": na stronie "+page+" nie widać, że to "+want);
      });
    }
    // Sylaby: złożone dają słowo, a każda ma jedną samogłoskę.
    const words = Object.entries(LINES.pl).filter(([key]) => /^s\d/.test(key)).flatMap(([,text]) => text.toUpperCase().replace(/[.,!?]/g,"").split(" "));
    assert(words.length>400,"Za mało słów w książkach: "+words.length);
    for (const word of words) for (const part of cut[word] || [word]) {
      assert((cut[word] || [word]).join("")===word && (part.replace(/I(?=[AĄEĘOÓUY])/g,"").match(/[AĄEĘIOÓUY]/g) || []).length===(word.length===1 && !/[AIOUWZ]/.test(word) ? 0 : /^[WZ]$/.test(word) ? 0 : 1),
        "Sylaby słowa "+word+": "+cut[word]);
    }
    await g.close();
  }

  // Dotknięta kartka dzieli słowa na sylaby po cichu. Pierwsza żarówka pokazuje zdanie, druga czyta stronę, trzeciej nie ma.
  async function bulbs() {
    let g = await open({lang:"pl",level:3,done:before(62)},{card:true});
    const {page} = g;
    assert(await page.textContent("#kidsStartGoal")===await g.line("page"),"Karta: "+await page.textContent("#kidsStartGoal"));
    await startGame(page);
    await g.heard();
    const text = await g.line("s62");
    await g.tap("#words");
    let now = await g.look();
    assert(now.syllables>15 && now.text===text && now.tones===1 && now.bulbs==="💡2","Dotknięta kartka: "+JSON.stringify(now));
    await g.hears("","Dotknięta kartka");
    await page.tap("#btnReset");
    await page.tap("#btnHint");
    now = await g.look();
    assert(now.marked==="Duża ryba jest dla sowy." && now.bulbs==="💡1" && !now.won,"Pierwsza żarówka zaznacza „"+now.marked+"”");
    await g.hears("Przeczytaj jeszcze raz to zdanie.","Pierwsza żarówka");
    await page.tap("#btnHint");
    await g.hears(text,"Druga żarówka");
    await g.tap("#btnHint");
    now = await g.look();
    assert(now.bulbs==="💡0" && now.message && !now.won,"Trzecia żarówka: "+JSON.stringify(now));
    const saved = g.saved();
    await g.close();
    g = await open(saved);
    now = await g.look();
    assert(now.level===62 && now.bulbs==="💡0" && now.marked,"Po powrocie żarówki: "+now.bulbs+" „"+now.marked+"”");
    await g.close();

    // Na „Pamiętasz?” pierwsza otwiera stronę z odpowiedzią, druga ją czyta.
    const quiz = await open({lang:"pl",level:3,done:before(65)});
    await quiz.heard();
    await quiz.page.tap("#btnHint");
    assert((await quiz.look()).text===await quiz.line("s61") && (await quiz.look()).tabs==="true,false,false,false","Pierwsza żarówka nie otworzyła strony 1");
    await quiz.heard();
    await quiz.page.tap("#btnHint");
    await quiz.hears(await quiz.line("s61"),"Druga żarówka na pytaniu");
    assert(!quiz.actions("lookup").length,"Żarówka zapisała się jak zajrzenie");
    await quiz.close();
  }

  // „Pamiętasz?”: zajrzenie nic nie kosztuje, złe pytanie wraca po dwóch innych, a wyjście w środku niczego nie gubi.
  async function recall() {
    let g = await open({lang:"pl",level:3,done:before(65)}), ask = [];
    const questions = await g.page.evaluate(() => ["a","b","c"].map(q => LINES.pl["s65"+q])), {things} = await g.look();
    await g.heard();
    await g.tap("#tabs button:nth-child(3)");
    let now = await g.look();
    assert(now.text===await g.line("s63") && now.ask===questions[0] && now.tabs==="false,false,true,false","Zakładka 3 pokazuje „"+now.text+"” i pytanie „"+now.ask+"”");
    assert(JSON.stringify(now.things)===JSON.stringify(things),"Otwarcie strony przesunęło rzeczy na scenie");
    await fits(g,"pion","„Pamiętasz?” z otwartą stroną 3");
    // Obrócony telefon zostawia pytanie i otwartą stronę.
    for (const phone of ["poziom","pion"]) {
      await g.page.setViewportSize({width:phones[phone][0],height:phones[phone][1]});
      await g.page.waitForFunction(wide => W>H===wide && W===canvas.clientWidth,phone==="poziom",{polling:50});
      now = await g.look();
      assert(now.text===await g.line("s63") && now.ask===questions[0],"Po obrocie: „"+now.ask+"” i strona „"+now.text+"”");
      await fits(g,phone,"„Pamiętasz?” z otwartą stroną 3 po obrocie");
      await g.tap("#btnHelp");
      await g.heard();
      const cut = await g.page.locator("#helpOverlay button").evaluateAll(list => list.filter(b => {
        const r = b.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.top<0 || r.bottom>innerHeight || b.scrollWidth>b.clientWidth;
      }).map(b => b.textContent));
      assert(!cut.length,phone+", pomoc nie mieści: "+cut);
      await g.page.locator("#legend button",{hasText:"Zakładki"}).tap();
      await g.hears(await g.line("recall"),"Zakładki w pomocy");
      await g.tap("#play");
    }
    await g.tap("#tabs button:nth-child(1)");
    assert((await g.look()).text===await g.line("s61"),"Druga zakładka nie zmieniła strony");
    await g.tap("#tabs button:nth-child(1)");
    now = await g.look();
    assert(!now.text && now.mistakes===0 && now.bulbs==="💡2" && now.tones>=3,"Zajrzenie zmieniło wynik albo milczy: "+JSON.stringify(now));
    await g.hears("","Zaglądanie do książki");
    assert(g.actions("lookup").map(a => a.page+a.asked).join()==="3s65a,1s65a","Dziennik zajrzeń: "+JSON.stringify(g.actions("lookup")));

    async function answer(id,good) {
      const {ask:text,seals} = await g.look();
      ask.push("abc"[questions.indexOf(text)]);
      await g.move(id);
      await g.hears(good ? text : "","Odpowiedź "+id+" na „"+text+"”");
      now = await g.look();
      assert(good ? now.lit===id : now.message && now.seals===seals,"Odpowiedź "+id+" bez znaku albo ze zmienioną pieczęcią: "+JSON.stringify(now));
      await g.wait(good ? 6000 : 2500);
      // Świecąca odpowiedź podpowiadałaby, czego już nie wskazywać.
      now = await g.look();
      assert(now.won || !now.lit,"Przy następnym pytaniu dalej świeci "+now.lit);
    }
    await answer("owl",false);
    await answer("cat",true);
    assert((await g.look()).seals===1,"Jedna dobra odpowiedź to jedna pieczęć");
    // Wyjście w środku i powrót: to samo pytanie, ta sama pieczęć i pomyłka.
    const saved = g.saved();
    await g.close();
    g = await open(saved);
    now = await g.look();
    assert(now.level===65 && now.seals===1 && now.mistakes===1 && now.ask===questions[2],"Powrót do „Pamiętasz?”: "+JSON.stringify(now));
    await g.heard();
    await answer("book",true);
    assert(!(await g.look()).won,"Strona skończyła się bez odpowiedzi na pierwsze pytanie");
    await answer("dragon",true);
    now = await g.look();
    const [result] = g.events.levels;
    assert(now.won && ask.join("")==="abca" && result.level===65 && result.mistakes===2,"Kolejność pytań "+ask.join("")+", wynik "+JSON.stringify(g.events.levels));
    assert(g.saved().done.includes(65) && !g.saved().attempts[65],"Po „Pamiętasz?” zapis: "+JSON.stringify(g.saved().attempts));

    // Pytanie b po pomyłce wraca po c i a, chociaż a jest już zaliczone.
    await g.page.evaluate(() => start(70));
    questions.splice(0,3,...await g.page.evaluate(() => ["a","b","c"].map(q => LINES.pl["s70"+q])));
    ask = [];
    await g.heard();
    for (const [id,good] of [["book",true],["mug",false],["dragon",true],["book",true]]) await answer(id,good);
    assert(!(await g.look()).won && (await g.look()).seals===2,"Dwa dobre pytania zaliczyły całą stronę");
    await answer("gem",true);
    assert((await g.look()).won && ask.join("")==="abcab","Kolejność pytań: "+ask.join(""));

    // Od nowa to znowu trzy pytania, ale pomyłka zostaje i to samo pytanie nie wraca od razu.
    await g.page.evaluate(() => start(75));
    questions.splice(0,3,...await g.page.evaluate(() => ["a","b","c"].map(q => LINES.pl["s75"+q])));
    await g.heard();
    await answer("lamp-small",true);
    await answer("key",false);
    await g.tap("#btnReset");
    now = await g.look();
    assert(!now.seals && now.mistakes===1 && now.ask===questions[2],"Od nowa na „Pamiętasz?”: "+JSON.stringify(now));
    await g.close();
  }

  // Półka: osiem okładek z tytułami, pięć stron pod dotkniętą i wyraźny znak przeczytanej.
  async function shelf(phone) {
    const g = await open({lang:"pl",level:61,done:before(67)},{phone}), {page} = g, [width,height] = phones[phone];
    await page.tap("#btnLevels");
    const covers = page.locator("#shelf button");
    assert((await covers.allInnerTexts()).map(t => t.replace(/\s+/g," ").trim()).join()===TITLES.join(),"Okładki: "+await covers.allInnerTexts());
    assert(await page.locator("#shelf button.done").count()===1 && await covers.nth(0).evaluate(b => b.matches(".done")),"Przeczytana jest tylko pierwsza książka");
    for (const [nr,from] of [[0,68],[1,73],[7,111]]) {
      await covers.nth(nr).tap();
      const pages = await page.locator("#pickerGrid button").allTextContents();
      assert(pages.join()===span(from,from+4).join() && await covers.nth(nr).evaluate(b => b.matches(".active")),"Okładka "+nr+" pokazuje strony "+pages);
      const bad = await page.evaluate(([width,height]) => {
        const dialog = document.querySelector("#pickerOverlay"), frame = dialog.getBoundingClientRect();
        return [...dialog.querySelectorAll("button")].filter(b => {
          const r = b.getBoundingClientRect();
          return r.width<44 || r.height<44 || r.left<Math.max(0,frame.left) || r.right>Math.min(width,frame.right) || r.top<Math.max(0,frame.top) || r.bottom>Math.min(height,frame.bottom) || b.scrollWidth>b.clientWidth;
        }).map(b => b.textContent).concat(dialog.scrollHeight>dialog.clientHeight+1 ? ["przewijanie"] : []);
      },[width,height]);
      assert(!bad.length,phone+", mapa nie mieści: "+bad);
    }
    assert(await page.locator("#pickerGrid .done").count()===0 && await page.locator("#places button").count()===8,"Mapa zgubiła miejsca albo zaliczyła nieprzeczytane strony");
    await covers.nth(1).tap();
    assert(await page.locator("#pickerGrid .done").allTextContents().then(list => list.join())==="73","Zielone strony drugiej książki");
    await page.locator("#pickerGrid button",{hasText:"75"}).tap();
    assert((await g.look()).level===68,"Mapa otworzyła inną stronę niż 68");
    await g.close();
  }

  // Zgadujący schodzi do poprzedniej książki, a z pierwszej do zwojów z wieży. Potem wraca.
  async function rungs() {
    const g = await open({lang:"pl",level:61,done:before(101)}), {page} = g;
    for (const [id,from,to] of [[62,53,60],[65,53,60],[67,61,64],[100,91,94]]) {
      await page.evaluate(id => start(id),id);
      for (let i=0;i<4;i++) {
        await g.finger(...await page.evaluate(() => {
          const box = canvas.getBoundingClientRect(), rules = mission().steps[step];
          return props.filter(p => !p.delivered && !rules.some(rule => matches(p,rule))).slice(0,rules.length).map(p => [box.x+p.x,box.y+p.y]);
        }));
        if (QUIZ[id] && i<3) await g.wait(2500);
      }
      await g.wait(3000);
      const {level} = await g.look();
      assert(level>=from && level<=to,"Zgadywanie na stronie "+id+" prowadzi na "+level+" zamiast "+from+"–"+to);
      assert(g.saved().detour.back===id,"Gra nie pamięta, dokąd wrócić ze strony "+level);
    }
    await g.close();
  }

  await saves();
  await Promise.all([judge(),table(),bulbs(),recall(),rungs()]);
  await Promise.all(Object.keys(phones).map(shelf));
  await Promise.all(["pl","en"].flatMap(lang => Object.keys(phones).map(phone => read(lang,phone))));
  return "40 stron po polsku i angielsku na trzech ekranach, cisza przed próbą, zaglądanie bez kary i pytania, które wracają";
}
