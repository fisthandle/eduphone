// Liczby od 11 do 100: nazwy w „Policz zwierzątka”, pakowanie dziesiątki i dziesięć nowych plansz w „Sadzie”.
// Test patrzy na ekran jak dziecko: czyta napisy i liczy obrazki rysowane na płótnie, a dziesiątki i jedności rozkłada sam.
const PL = ["jeden","dwa","trzy","cztery","pięć","sześć","siedem","osiem","dziewięć","dziesięć","jedenaście","dwanaście",
  "trzynaście","czternaście","piętnaście","szesnaście","siedemnaście","osiemnaście","dziewiętnaście"];
const PL_TENS = ["dwadzieścia","trzydzieści","czterdzieści","pięćdziesiąt","sześćdziesiąt","siedemdziesiąt","osiemdziesiąt","dziewięćdziesiąt"];
const EN = ["one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen",
  "fifteen","sixteen","seventeen","eighteen","nineteen"];
const EN_TENS = ["twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const words = (small,tens,hundred) => n => n===100 ? hundred : n<20 ? small[n-1] :
  tens[Math.floor(n/10)-2]+(n%10 ? " "+small[n%10-1] : "");
const pl = words(PL,PL_TENS,"sto"), en = words(EN,EN_TENS,"one hundred");
const NAMES = new Set(range(1,100).flatMap(n => [pl(n),en(n)]));

const ROUTE = [1,2,3,4,18,19,20,21,22,23,5,6,7,24,25,26,27,8,9,10,11,12,13,14,15,16,17];
const SCREENS = [[411,840],[360,740],[840,385]]; // nowe plansze na zmianę: pion, wąski, poziom
const PRACTICE = [18,19,23];                 // głos liczy razem z dzieckiem, więc bez oceny
const BLUE = "#17658d", RED = "#bc2d2e";     // kolory dziesiątek i jedności na stole
const GROUP = "Wybierz Spakuj. Dziesięć jabłek zmieni się w jedną skrzynkę.";
const STACK = "Spakuj dziesięć skrzynek na paletę. To cała setka!";

export async function tensFlow(browser,{attachKidsEnv,assert}) {
  // Czas prowadzi zatrzymany zegar, los ma stałe ziarno, a palec, trafianie i rysowanie są prawdziwe.
  async function open(id,state,[width,height] = SCREENS[0]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(20000); // na zajętym komputerze zwykłe dotknięcie potrafi czekać kilka sekund
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      let seed = 7;
      Math.random = () => { seed = seed+0x6d2b79f5|0; let t = Math.imul(seed^seed>>>15,seed|1); t ^= t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/2**32; };
      window.said = [];
      for (const name of ["speak","speakCheer","speakLang","speakLangCheer","speakAdd","speakSeq"]) {
        const old = KidsBridge[name];
        KidsBridge[name] = function(line) {
          said.push(...(name==="speakSeq" ? JSON.parse(line).map(item => item.text) : [String(line)]));
          return old.apply(this,arguments);
        };
      }
      // Ostatnia klatka płótna: każdy napis i obrazek z miejscem w pikselach CSS.
      window.shot = {ink:[],pics:[]};
      const proto = CanvasRenderingContext2D.prototype, {fillText,drawImage} = proto;
      const place = (ctx,x,y) => {
        const p = ctx.getTransform().transformPoint({x,y}), k = ctx.canvas.width/ctx.canvas.clientWidth;
        return {x:p.x/k,y:p.y/k,alpha:ctx.globalAlpha};
      };
      proto.fillText = function(text,x,y) {
        if (this.canvas.id==="scene") shot.ink.push({text:String(text),color:this.fillStyle,...place(this,x,y)});
        return fillText.apply(this,arguments);
      };
      proto.drawImage = function(image,x,y,w,h) {
        if (this.canvas.id==="scene") {
          if (!x && !y) window.shot = {ink:[],pics:[]}; // tło zaczyna nową klatkę
          else shot.pics.push({kind:{140:"apple",420:"crate"}[image.width] || "pallet",...place(this,x+w/2,y+h/2)});
        }
        return drawImage.apply(this,arguments);
      };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000); // zegar rusza od razu, więc chwila zatrzymania ma duży zapas
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await page.locator("#kidsStartPlay").tap();
    const game = {page, events, stateBox, taps:0,
      saved: () => JSON.parse(stateBox.raw),
      heard: () => page.evaluate(() => said.splice(0)),
      wait: ms => page.clock.runFor(ms),
      logs: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      async look() {
        await page.clock.runFor(20);
        return page.evaluate(() => ({...shot, deck, field, below:shot.ink.filter(t => t.x>=deck.x && t.y>=deck.y).map(t => t.text)}));
      },
      async press(selector,ms = 60) {
        game.taps++;
        await page.locator(selector).tap({force:selector==="#btnHint"}); // zużyta żarówka ma aria-disabled, ale reaguje
        await page.clock.fastForward(ms);
      },
      async touch({x,y},ms = 700) {
        const box = await page.locator("#scene").boundingBox();
        game.taps++;
        await page.touchscreen.tap(box.x+x,box.y+y);
        await page.clock.fastForward(ms);
      },
      async pick(label,times = 1) {
        for (let i=0;i<times;i++) {
          const spot = (await game.look()).ink.find(t => t.text===label);
          assert(spot,"Na planszy nie ma przycisku "+label);
          await game.touch(spot);
        }
      },
      pack: () => game.press("#pack",1000),
      send: () => game.press("#send",1400),
      async close() {
        assert(!events.pageErrors.length && !events.consoleErrors.length,[...events.pageErrors,...events.consoleErrors].join(" "));
        await ctx.close();
      }
    };
    return game;
  }
  const all = range(1,27);
  const orchard = (level,extra = {},screen) => open("sad-i-skrzynki",{done:all.filter(n => n!==level),...extra},screen);
  // Liczba z auta: osobno narysowane cyfry w polu sadu, z lewej albo z prawej połowy.
  const sign = ({ink,field,deck},half) => ink.filter(t => /^\d$/.test(t.text) && !(t.x>=deck.x && t.y>=deck.y) &&
    (half===undefined || (t.x>field.w/2)===!!half)).sort((a,b) => a.x-b.x);
  const read = marks => Number(marks.map(t => t.text).join(""));
  // Ładunek policzony z obrazka: pełne skrzynki i luźne jabłka poniżej paska, a na stole poniżej nagłówków.
  const cargo = ({pics,deck},top = 97) => {
    const lying = pics.filter(p => p.x>=deck.x && p.y>=deck.y+top && p.alpha===1);
    return 10*lying.filter(p => p.kind==="crate").length+lying.filter(p => p.kind==="apple").length;
  };

  async function farm() {
    const game = await open("policz-zwierzatka",{farm:{level:5}}), {page} = game;
    await game.wait(1700);
    const facts = () => page.evaluate(() => ({kind,a,b,right:expected.at(-1),tray:options[active]}));
    const tap = async n => { await page.locator(".choice").getByText(String(n),{exact:true}).tap(); await game.wait(30); };
    await game.heard();
    let {right,tray} = await facts();
    const [first,second] = tray.filter(n => n!==right);
    await page.locator("#board button.animal").first().tap();
    assert(!(await game.heard()).length,"Lektor liczy kaczki za dziecko");
    await tap(first);
    assert((await game.heard()).join()===pl(first),"Dotknięta odpowiedź "+first+" nie mówi swojej nazwy");
    await tap(first);
    await tap(second);
    await tap(first);
    assert((await game.heard()).join()===pl(second),"Ta sama liczba powinna być powiedziana tylko raz w zadaniu");
    await page.locator("#check").tap();
    await game.wait(30);
    let heard = await game.heard();
    assert(heard[0]===pl(right) && heard.length===2,"Po pomyłce lektor nie czyta właściwej liczby: "+heard);
    await page.locator("#check").tap();
    await game.wait(1700);
    ({right} = await facts());
    await game.heard();
    await tap(right);
    await page.locator("#check").tap();
    await game.wait(30);
    heard = await game.heard();
    assert(heard.length===2 && heard.every(line => line===pl(right)),"Po dobrej odpowiedzi lektor nie czyta liczby: "+heard);

    // Wszystkie 64 przykłady: wynik i kafelki 1–20 mają nazwę w obu językach, a gdy jest paczka głosowa, także nagranie.
    const {tasks,lines,clips} = await page.evaluate(() => ({tasks:missions.flatMap(([kind,,,list]) => list.map(row => [kind,...row])),lines:LINES,
      clips:said && Object.values(LINES.pl).some(text => KidsBridge.hasVoiceClip(text,"pl-PL"))}));
    const solve = {dice:a=>[a],five:a=>[a],more:(a,b)=>[Math.abs(a-b)],add:(a,b)=>[a+b],sub:(a,b)=>[a-b],ten:a=>[10-a],fill:a=>[10-a],
      reed:(a,b)=>[b-a],plus:(a,b)=>[10-a,a+b],minus:(a,b)=>[a-10,a-b],times:(a,b)=>[a*b],divide:(a,b)=>[a/b],story:(a,b,c)=>[a+b,a+b-c]};
    assert(tasks.length===64 && tasks.every(([kind,...row]) => solve[kind](...row).every(n => n>=1 && n<=20)),"Wynik poza nazwanymi liczbami");
    for (const n of range(1,20)) {
      assert(lines.pl["n"+n]===pl(n) && lines.en["n"+n]===en(n),"Zła nazwa liczby "+n);
      assert(!clips || await page.evaluate(text => KidsBridge.hasVoiceClip(text,"pl-PL"),pl(n)),"Brakuje nagrania „"+pl(n)+"”");
    }
    await game.close();
  }

  // Właściwa liczba z dziesiątką luzem: podpowiedź o pakowaniu, bez błędu i bez żarówki.
  async function loose(level,goal) {
    const game = await orchard(level), {page} = game, start = level===14 ? 90 : 0;
    const tens = level<5 ? 0 : Math.floor((goal-start)/10), counter = level<5;
    await game.pick("+10",tens);
    await game.pick("+1",goal-start-10*tens);
    if (counter) assert(!(await game.look()).below.includes("✓"),"„✓” na planszy "+level+", choć dziesiątka leży luzem");
    await game.heard();
    let stage = GROUP;
    for (;;) {
      await game.send();
      const heard = await game.heard(), check = game.logs("check").at(-1);
      assert(heard.join()===stage,"Plansza "+level+" przy właściwej liczbie mówi: "+heard);
      assert(["group","stack"].includes(check.key) && await page.locator("#pack.guide").count(),"„Spakuj 10” nie pulsuje na planszy "+level);
      assert(await page.textContent("#btnHint")==="💡2","Podpowiedź o pakowaniu zużyła żarówkę");
      while (await page.locator("#pack").isEnabled() && (await page.evaluate(() => packType()===0)) === (stage===GROUP)) await game.pack();
      if (level!==14 || stage===STACK) break;
      stage = STACK;
    }
    if (counter) assert((await game.look()).below.includes("✓"),"Brak „✓” po spakowaniu na planszy "+level);
    await game.send();
    const last = game.events.levels.at(-1);
    assert(last?.success && last.level===level && !last.mistakes && !last.hints,"Plansza "+level+" po spakowaniu: "+JSON.stringify(last));
    await game.close();
  }

  // Rachunki: dodawanie z dwóch koszy i odejmowanie do auta, aż do zaliczenia. „Wyślij” rzucało tu wyjątek.
  async function sum(level,answer,take = 0) {
    const game = await orchard(level), {page} = game;
    const choose = async () => game.press("#answers button >> nth="+(await page.locator("#answers button").allTextContents()).indexOf(String(answer)));
    if (level>=10) await choose();
    if (!take) {
      for (const i of [0,1]) await game.touch(await page.evaluate(i => source(i),i),900);
      await game.pack();
    }
    while (take) {
      const {pics,deck} = await game.look(), lying = kind => pics.findLast(p => p.kind===kind && p.x>=deck.x && p.y>=deck.y+97 && p.alpha===1);
      if (take>=10) { await game.pick("−10"); take -= 10; }
      else if (lying("apple")) { await game.touch(lying("apple")); take--; }
      else { await game.touch(lying("crate")); await game.press("#unpack",1000); }
    }
    if (level<10) await choose();
    await game.send();
    const last = game.events.levels.at(-1);
    assert(last?.success && last.level===level && !last.mistakes && (await game.look()).below.some(t => t.endsWith("= "+answer)),
      "Plansza "+level+" z dobrym wynikiem: "+JSON.stringify(last));
    await game.press("#send");
    assert(game.logs("level_start").at(-1).level!==level,"„Dalej” nie wychodzi z planszy "+level);
    await game.close();
  }

  // Jedno zamówienie rozwiązane z samego ekranu. Zwraca liczbę z zamówienia.
  async function serveOne(game,level,turn) {
    const {page} = game, before = await game.look(), silent = await game.heard();
    const inside = [21,22,26,27].includes(level), counted = PRACTICE.includes(level), text = await page.textContent("#say");
    let goal;
    game.taps = 0;
    if ([21,22].includes(level)) {
      goal = cargo(before,52);
      const tray = await page.locator("#answers button").allTextContents();
      assert(tray.length===4 && new Set(tray).size===4 && tray.includes(String(goal)),`Plansza ${level}: ładunek ${goal}, odpowiedzi ${tray}`);
      assert(!sign(before).length && !before.below.some(t => /\d/.test(t)),"Plansza "+level+" pokazuje liczbę przed wysłaniem");
      await game.press("#answers button >> nth="+tray.indexOf(String(goal)));
    } else if (level>=26) {
      const [left,right] = [sign(before,0),sign(before,1)], numbers = [read(left),read(right)];
      goal = Math.max(...numbers);
      assert(numbers[0]!==numbers[1],"Dwa takie same ładunki: "+numbers);
      assert(new Set([...left,...right].map(t => t.color)).size===1,"Kolory cyfr porównują za dziecko");
      const at = numbers.indexOf(goal) ? right : left;
      await game.touch({x:at.reduce((sum,t) => sum+t.x,0)/at.length,y:at[0].y});
    } else {
      const marks = sign(before), [tens,ones] = [Math.floor(read(marks)/10),read(marks)%10];
      goal = read(marks);
      assert(level<24 ? silent.at(-1)===pl(goal) : new Set(marks.map(t => t.color)).size===1,
        `Plansza ${level}, zamówienie ${goal}: ${silent} ${JSON.stringify(marks)}`);
      if (level===18) {
        for (let n=11;n<=goal;n++) {
          await game.pick("+1");
          assert((await game.heard()).join()===(n===11 ? "dziesięć,jedenaście" : pl(n)),"Głos nie liczy razem z dzieckiem: "+n);
        }
      } else if (level===19) {
        for (let n=14;n>=goal;n--) {
          await game.touch((await game.look()).pics.findLast(p => p.kind==="apple" && p.y>before.deck.y+90));
          assert((await game.heard()).join()===pl(n),"Głos nie liczy wstecz: "+n);
        }
      } else {
        for (let i=1;i<=tens;i++) {
          await game.pick("+10");
          assert((await game.heard()).join()===(level===23 ? pl(10*i) : ""),"Zły głos przy dziesiątkach na planszy "+level);
          await game.pack();
        }
        if (ones) await game.pick("+1",ones);
      }
    }
    // Przed „Wyślij” nic nie mówi ani nie pokazuje, że to już.
    const ready = await game.look(), heard = await game.heard();
    if (!counted) {
      assert(!heard.length && !silent.some(line => level!==20 && NAMES.has(line)),`Plansza ${level} mówi przed wysłaniem: ${silent} | ${heard}`);
      assert(!ready.below.some(t => /✓|×|<|>|Na stole/.test(t)) && await page.textContent("#say")===text,`Plansza ${level} zdradza wynik: ${ready.below}`);
    }
    if (!inside) assert(cargo(ready)===goal,`Na stole ${cargo(ready)} zamiast ${goal}`);
    await game.send();
    assert(game.taps<=15,`Plansza ${level}, zamówienie ${goal}: ${game.taps} dotknięć`);
    const after = await game.heard();
    assert(after[0]===pl(goal) && after.length<=(turn===3 ? 2 : 1),`Po wysłaniu ${goal} na planszy ${level} słychać: ${after}`);
    return goal;
  }

  async function board(level) {
    const game = await orchard(level,{},SCREENS[level%3]), goals = [];
    const start = game.logs("level_start").at(-1);
    assert(start.level===level && start.step===ROUTE.indexOf(level)+1 && start.scored===!PRACTICE.includes(level) &&
      start.practice===PRACTICE.includes(level),"Zły opis planszy: "+JSON.stringify(start));
    for (let turn=1;turn<=3;turn++) {
      goals.push(await serveOne(game,level,turn));
      const last = game.events.levels.at(-1);
      if (turn<3) {
        assert(!last,"Plansza "+level+" zaliczona po "+turn+" zamówieniach");
        await game.press("#send");
      } else assert(last?.success && last.level===level && !last.mistakes && !last.hints && game.saved().done.includes(level),
        "Plansza "+level+" bez zaliczenia: "+JSON.stringify(last));
    }
    assert(new Set(goals).size===3,"Powtórzona liczba na planszy "+level+": "+goals);
    if ([24,25].includes(level)) assert(goals[1]===goals[0]%10*10+Math.floor(goals[0]/10),"Para nie zamienia cyfr: "+goals);
    await game.close();
  }

  // Szybkie „Wyślij” trzy razy: jedno ostrzeżenie, a po chwili przerwy następne.
  async function warnings() {
    const game = await orchard(18);
    const spoken = async () => (await game.heard()).filter(line => line==="Za mało jabłek. Zbierz jeszcze trochę z drzewa.").length;
    for (let i=0;i<3;i++) await game.press("#send",500);
    assert(await spoken()===1,"Ostrzeżenie powtarza się przy szybkich dotknięciach");
    await game.press("#send",5000);
    await game.press("#send");
    assert(await spoken()>=1 && !game.events.levels.length,"Po przerwie ostrzeżenie milczy");
    await game.close();
  }

  // Pomyłka: ślad i jedna poprawka przy budowaniu, od razu nowe zamówienie przy wyborze. Trzy trafienia muszą iść po kolei.
  async function mistakes() {
    const game = await orchard(24), {page} = game;
    const order = async () => read(sign(await game.look()));
    const first = await order(), {deck} = await game.look();
    await game.heard();
    await game.touch({x:deck.x+deck.w/4,y:deck.y+deck.h/2});
    assert((await game.heard()).join()==="Odczytaj liczbę i wyślij jabłka.","Cisza po dotknięciu pustego stołu");
    await game.pick("+1");
    await game.send();
    assert((await game.look()).below.includes("✗ 1") && await page.locator("#send").isDisabled(),"Nie widać śladu wysłanej liczby");
    assert(await order()===first && !game.events.levels.length,"Pierwszą pomyłkę można poprawić");
    await game.pick("+1");
    await game.send();
    let shown = await game.look();
    assert(cargo(shown)===first && game.events.levels.at(-1)?.success===false,"Po drugiej pomyłce widać właściwy układ, a zamówienie przepada");
    await game.press("#send");
    assert(await order()!==first && !cargo(await game.look()),"Po straconym zamówieniu powinna być nowa liczba i pusty stół");
    // „+1 do skutku”
    for (let i=0;i<12;i++) {
      const spot = (await game.look()).ink.find(t => t.text==="+1");
      if (spot) await game.touch(spot,300);
      if (await page.locator("#send").isEnabled()) await game.send();
    }
    assert(game.events.levels.length>=4 && game.events.levels.every(l => !l.success),"„+1 do skutku” zalicza planszę");
    await game.close();

    const quiz = await orchard(21);
    for (const good of [true,true,false,true,true,true]) {
      assert(!quiz.events.levels.some(l => l.success),"Trafienia nie muszą iść po kolei");
      const load = cargo(await quiz.look(),52), tray = quiz.page.locator("#answers button");
      const texts = await tray.allTextContents();
      await tray.nth(texts.findIndex(t => (Number(t)===load)===good)).tap();
      await quiz.send();
      shown = await quiz.look();
      assert(read(sign(shown))===load || (good && shown.ink.some(t => t.text==="✓ "+load)),"Po wysłaniu auto nie pokazuje "+load);
      if (!good) assert(shown.below.some(t => t.startsWith("✗")),"Nie widać śladu złej odpowiedzi");
      await quiz.press("#send");
    }
    assert(quiz.events.levels.at(-1).success && quiz.events.levels.at(-1).mistakes===1,"Zły zapis pomyłek: "+JSON.stringify(quiz.events.levels));
    await quiz.close();
  }

  // Dwa tysiące zamówień z losowania każdej planszy: zakres, powtórki, dotknięcia i strategie na ślepo.
  async function draws() {
    const game = await orchard(18);
    const samples = await game.page.evaluate(ids => {
      sync = announce = log = () => {}; // samo losowanie, bez zalewania dziennika i lektora
      return ids.map(id => {
        start(id);
        return Array.from({length:2000},() => { serve(); return {goal:mission.goal,numbers:mission.numbers,start:total(stock)}; });
      });
    },range(18,27));
    const share = (rows,hit) => rows.filter(hit).length/rows.length;
    for (const [i,rows] of samples.entries()) {
      const level = 18+i, used = rows.map(r => level>=26 ? r.numbers : [r.goal]);
      assert(used.every((now,k) => !used.slice(Math.max(0,k-3),k).flat().some(n => now.includes(n))),"Plansza "+level+" powtarza liczbę z trzech ostatnich zamówień");
      const [low,high] = {18:[11,15],19:[11,14],20:[16,20],21:[1,55],22:[2,51],23:[20,50],24:[12,43],25:[15,62],26:[12,98],27:[21,100]}[level];
      assert(used.flat().every(n => n>=low && n<=high),"Plansza "+level+" losuje spoza zakresu");
      if ([18,19].includes(level)) assert(rows.every(r => Math.abs(r.goal-r.start)+1<=15),"Za dużo dotknięć na planszy "+level);
      if ([20,23,24,25].includes(level)) assert(rows.every(r => !r.start && 2*Math.floor(r.goal/10)+r.goal%10+1<=15),"Za dużo dotknięć na planszy "+level);
      if ([24,25].includes(level)) assert(rows.every(r => r.goal%10 && r.goal%11),"Cyfry bez zamiany na planszy "+level);
      if ([21,22].includes(level)) for (const rank of range(0,3)) {
        const place = share(rows,r => r.numbers[rank]===r.goal), size = share(rows,r => r.numbers.toSorted((a,b) => a-b)[rank]===r.goal);
        assert(Math.max(place,size)<.3,`Plansza ${level}: stała odpowiedź trafia ${place} / ${size}`);
      }
      if (level>=26) {
        const left = share(rows,r => r.numbers[0]===r.goal), last = share(rows,r => r.numbers.toSorted((a,b) => b%10-a%10)[0]===r.goal);
        assert(left>.45 && left<.55 && last<.6,`Plansza ${level}: lewe auto wygrywa ${left}, większa ostatnia cyfra ${last}`);
      }
    }
    const lines = await game.page.evaluate(() => LINES);
    for (const n of range(1,100)) assert(lines.pl["n"+n]===pl(n) && lines.en["n"+n]===en(n),"Zła nazwa liczby "+n);
    await game.close();
  }

  // Żarówka na planszach bez ściąg: kolory cyfr do końca zamówienia, trwały limit dwóch.
  async function hints() {
    const game = await orchard(25), {page,stateBox} = game;
    const colors = async () => sign(await game.look()).map(t => t.color).join();
    await game.press("#btnHint");
    assert(await colors()===[BLUE,RED].join(),"Żarówka nie pokazuje, która cyfra to skrzynki");
    await game.pick("+1");
    assert(await colors()===[BLUE,RED].join(),"Kolory znikają po pierwszym jabłku");
    await game.press("#btnReset");
    assert(new Set((await colors()).split(",")).size===1,"Kolory zostają na następne zamówienie");
    await game.press("#btnHint");
    await game.press("#btnHint");
    assert(game.logs("hint_blocked").length===1 && game.saved().usedHints[25]===2,"Limit dwóch podpowiedzi nie działa");
    await game.close();
    const again = await open("sad-i-skrzynki",JSON.parse(stateBox.raw));
    assert(await again.page.textContent("#btnHint")==="💡0","Ponowne wejście oddaje podpowiedzi");
    await again.close();
  }

  // Zapis sprzed rozbudowy: komplet 16 plansz i zużyte żarówki.
  async function oldSave() {
    const usedHints = Array(18).fill(0);
    usedHints[2] = 1;
    usedHints[5] = 2;
    const game = await open("sad-i-skrzynki",{lang:"pl",level:17,courseSig:"16:dawna",done:range(1,16),usedHints,hintsAtWin:{5:2}}), {page} = game;
    assert(game.logs("level_start")[0].level===18,"Stary zapis powinien otworzyć pierwszą nową planszę, jest "+game.logs("level_start")[0].level);
    let {done,usedHints:kept,hintsAtWin} = game.saved();
    assert(range(1,16).every(n => done.includes(n)) && kept[2]===1 && kept[5]===2 && hintsAtWin[5]===2,"Stary zapis stracił postęp: "+game.stateBox.raw);
    assert(await page.textContent("#btnLevels")==="5/27","Zły numer na trasie: "+await page.textContent("#btnLevels"));
    await page.locator("#btnLevels").tap();
    const tiles = page.locator("#pickerGrid button");
    assert(await tiles.count()===27 && await page.locator("#pickerGrid .done").count()===16,"Lista plansz nie zgadza się z zapisem");
    await tiles.nth(ROUTE.indexOf(5)).tap();
    await game.press("#btnHint");
    assert(await page.textContent("#btnHint")==="💡0" && game.logs("hint_blocked").length===1,"Zużyte podpowiedzi wróciły");
    await game.close();
  }

  // Cała trasa: wygraną wywołuje stan gry, a „Dalej” i kolejne zamówienia prawdziwy przycisk.
  async function route() {
    const game = await open("sad-i-skrzynki",{});
    for (const id of ROUTE.slice(0,-1)) for (let turn=0;turn<(id>=18 ? 3 : 1);turn++) {
      await game.page.evaluate(() => { ready = () => true; answer = arithmetic() ? result() : 0; send(); });
      await game.page.clock.fastForward(1400);
      await game.press("#send");
    }
    const steps = game.logs("level_start").map(d => d.level);
    assert(steps.join()===ROUTE.join(),"Trasa: "+steps);
    assert(await game.page.textContent("#btnLevels")==="27/27" && game.events.progress.at(-1).done,"Koniec trasy bez wolnego sadu");
    await game.close();
  }

  async function english() {
    const game = await orchard(18,{lang:"en"}), [goal,number] = await game.heard();
    assert(goal==="The shop is waiting for apples." && NAMES.has(number),"Angielskie zamówienie: "+goal+" "+number);
    await game.pick("+1");
    assert((await game.heard()).join()==="ten,eleven","Głos nie liczy po angielsku");
    await game.page.locator("#btnLang").tap();
    await game.wait(30);
    assert((await game.heard())[0]==="Sklep czeka na jabłka.","Zmiana języka nie powtarza zamówienia");
    await game.close();
  }

  const jobs = [["Policz",farm],...[[3,10],[4,13],[5,24],[6,37],[7,52],[14,124]].map(([level,goal]) => ["Sad "+level,() => loose(level,goal)]),
    ...[[8,13],[9,23],[10,43],[11,5,7],[12,24,8],[13,26,15]].map(task => ["Sad "+task[0],() => sum(...task)]),
    ...range(18,27).map(level => ["Sad "+level,() => board(level)]),["Pomyłki",mistakes],["Ostrzeżenia",warnings],["Losowanie",draws],["Żarówka",hints],
    ["Stary zapis",oldSave],["Trasa",route],["Po angielsku",english]];
  const problems = [], queue = [...jobs];
  await Promise.all(range(1,5).map(async () => {
    for (let job; (job = queue.shift());) await job[1]().catch(e => problems.push(job[0]+": "+String(e.message).split("\n")[0]));
  }));
  assert(!problems.length,problems.length+" z "+jobs.length+"\n    "+problems.join("\n    "));
  return "nazwy liczb, pakowanie, 30 zamówień dotykiem, 20 tys. losowań, strategie na ślepo, stary zapis";
}
