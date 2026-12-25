// Liczby od 11 do 100: nazwy w „Policz zwierzątka”, a w „Sadzie” łagodna krzywa, pakowanie, zamówienia i rachunki.
// Test patrzy na ekran jak dziecko: czyta napisy i liczy obrazki rysowane na płótnie, a dziesiątki i jedności rozkłada sam.
import {gentleCurve} from "./curve.mjs";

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

const ROUTE = [1,2,3,4,18,19,20,21,22,23,5,6,7,24,25,26,27,8,9,10,28,29,30,31,32,33,11,12,13,14,15,34,35,16,17];
const DRAWN = range(18,27);                  // plansza to trzy losowane zamówienia
const SCREENS = [[411,840],[360,740],[840,385]]; // plansze na zmianę: pion, wąski, poziom
const PRACTICE = [18,19,23,28,31,34];        // bez oceny: głos liczy razem z dzieckiem albo gra pokazuje nowy gest
const BLUE = "#17658d", RED = "#bc2d2e";     // kolory dziesiątek i jedności na stole
const GROUP = "Wybierz Spakuj. Dziesięć jabłek zmieni się w jedną skrzynkę.";
const STACK = "Spakuj dziesięć skrzynek na paletę. To cała setka!";

/* ---------- solver i krzywa ---------- */
// Plansza jako liczby: s to jabłka, skrzynki i palety na stole, t ile jeszcze chce każde auto, i wybrane auto, b kosze.
const digits = n => [n%10,Math.floor(n/10)%10,Math.floor(n/100)], total = s => s[0]+10*s[1]+100*s[2];
function moves(m,{s,t,i,b}) {
  const out = [], wide = m.columns ?? 2;
  const go = (name,change) => { const next = structuredClone({s,t,i,b}); change(next); out.push([name,next]); };
  b.forEach((n,k) => n && go("kosz",x => { x.b[k] = 0; x.s = x.s.map((v,j) => v+digits(n)[j]); }));
  if (!m.add && !m.take) for (const n of m.picks ?? [1,10]) if (total(s)+n<=[10,99,999][wide-1]) go("+"+n,x => { x.s[0] += n; });
  for (const [k,pack,open] of [[0,"spakuj","otwórz skrzynkę"],[1,"na paletę","otwórz paletę"]].slice(0,wide-1)) {
    if (s[k]>=10) go(pack,x => { x.s[k] -= 10; x.s[k+1]++; });
    if (s[k+1]) go(open,x => { x.s[k+1]--; x.s[k] += 10; });
  }
  // Trzech pełnych palet nie da się odłożyć: tam trzeba najpierw jedną otworzyć.
  if (!m.add) s.forEach((n,k) => n && !(k===2 && n===3) && !(m.take && t[i]<10**k) && go("−"+10**k,x => { x.s[k]--; if (m.take) x.t[i] -= 10**k; }));
  if (t.length===2) go("drugie auto",x => { x.i = 1-i; });
  return out;
}
// Najmniej dotknięć, a ze steps najmniej kroków: powtarzany ten sam gest to jeden krok. ban wyklucza gesty.
function solve(m,{steps, ban = []} = {}) {
  const ranks = [[{x:{s:digits(m.stock || 0),t:m.take || [],i:0,b:m.add || []},path:[]}]], done = new Set();
  const goal = m.add ? m.add[0]+m.add[1] : m.goal;
  for (let cost=0; cost<ranks.length; cost++) for (const {x,path} of ranks[cost] || []) {
    const last = path.at(-1), key = JSON.stringify(x)+(steps ? last : "");
    if (done.has(key) || x.s[0]>39 || x.s[1]>19) continue;
    done.add(key);
    if (!x.b.some(Boolean) && x.s[0]<10 && x.s[1]<10 && (m.take ? !x.t.some(Boolean) : total(x.s)===goal)) return {cost,path};
    for (const [name,next] of moves(m,x)) if (!ban.includes(name))
      (ranks[cost+(steps ? +(name!==last) : name.startsWith("otwórz") ? 2 : 1)] ??= []).push({x:next,path:[...path,name]});
  }
}
// Czego trzeba na planszy: z jej danych albo z solvera, gdy bez danego gestu nie ma rozwiązania.
function uses(m) {
  const inside = ["read","compare"].includes(m.task), hard = m.cases ? {...m,goal:m.cases.at(-1).at(-1)} : m;
  const needs = (...ban) => !inside && !solve(hard,{ban}), picking = needs("+1","+10");
  return [
    picking && "zbieranie", needs("spakuj") && "pakowanie", picking && !m.picks && "+10", !m.take && needs("−1","−10","−100") && "odkładanie",
    {count:"liczenie na głos",read:"odczytanie ładunku",pair:"liczba bez głosu",compare:"porównanie aut"}[m.task],
    m.add && "dodawanie", m.take?.length===1 && "odejmowanie", needs("otwórz skrzynkę") && "rozpakowanie", m.predict && "najpierw wynik",
    (needs("na paletę") || needs("otwórz paletę")) && "paleta", m.take?.length===2 && "dwa auta"
  ];
}
// Kroki liczymy w rachunkach, na palecie i przy dwóch autach. Wcześniej plansze różnią się rodzajem pytania.
const effort = m => m.add || m.take || m.columns===3 ? solve(m,{steps:true}).cost+(m.add || m.take?.length===1 ? 1 : 0) : undefined;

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
  const orchard = (level,extra = {},screen) => open("sad-i-skrzynki",{done:ROUTE.filter(n => n!==level),...extra},screen);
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
    const game = await open("policz-zwierzatka",{farm:{level:5},solved:range(1,33).filter(n => n!==5)}), {page} = game;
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

    // Wszystkie przykłady: wynik i kafelki 1–20 mają nazwę w obu językach, a gdy jest paczka głosowa, także nagranie.
    const {tasks,lines,clips} = await page.evaluate(() => ({tasks:missions.flatMap(([kind,,,list]) => list.map(row => [kind,...row])),lines:LINES,
      clips:said && Object.values(LINES.pl).some(text => KidsBridge.hasVoiceClip(text,"pl-PL"))}));
    const solve = {dice:a=>[a],five:a=>[a],more:(a,b)=>[Math.abs(a-b)],add:(a,b)=>[a+b],sub:(a,b)=>[a-b],ten:a=>[10-a],fill:a=>[10-a],leave:a=>[a-10],
      reed:(a,b)=>[b-a],plus:(a,b)=>[10-a,a+b],minus:(a,b)=>[a-10,a-b],times:(a,b)=>[a*b],divide:(a,b)=>[a/b],story:(a,b,c)=>[a+b,a+b-c]};
    assert(tasks.length>64 && tasks.every(([kind,...row]) => solve[kind](...row).every(n => n>=1 && n<=20)),"Wynik poza nazwanymi liczbami");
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

  // Krzywa z danych gry. Zbieranie, pakowanie i paleta mają po dwie długie plansze, a jedna losowana to trzy zamówienia.
  async function curve() {
    const game = await orchard(28), {list,chapters} = await game.page.evaluate(() => ({list:missions,chapters:CHAPTERS}));
    await game.close();
    const jumps = [], fewer = {zbieranie:2, pakowanie:2, paleta:2};
    for (const id of DRAWN) for (const thing of uses(list[id])) fewer[thing] ??= 1;
    gentleCurve((ok,text) => ok || jumps.push(text),"Sad",chapters.map(ids => ids.map(id => list[id]).filter(m => !m.free)),{uses,effort,fewer});
    assert(!jumps.length,jumps.join("; "));
  }

  // Jeden ruch z solvera wykonany palcem na tym, co widać.
  async function act(game,move) {
    const shown = await game.look(), {pics,deck,ink,field} = shown;
    const lying = kind => pics.findLast(p => p.kind===kind && p.x>=deck.x && p.y>=deck.y+52 && p.alpha===1);
    if (move==="kosz") await game.touch(await game.page.evaluate(() => source(baskets.findIndex(Boolean))),900);
    else if (move==="spakuj") await game.pack();
    else if (move==="−1") await game.touch(lying("apple"));
    else if (move.startsWith("−")) await game.pick(move);
    else if (move==="drugie auto") await game.touch(sign(shown,ink.find(t => t.text==="↶").x<field.w/2).at(-1));
    else {
      await game.touch(lying(move==="otwórz paletę" ? "pallet" : "crate"));
      await game.press("#unpack",1000);
    }
  }
  const choose = async ({page,press},number) => press("#answers button >> nth="+(await page.locator("#answers button").allTextContents()).indexOf(String(number)));

  // Dodawanie z dwóch koszy, odejmowanie do auta i dwa auta: droga z solvera, ruchy palcem, aż do zaliczenia.
  async function sum(level) {
    const game = await orchard(level,{},SCREENS[level%3]), {page} = game, start = game.logs("level_start").at(-1);
    const m = await page.evaluate(id => missions[id],level), one = m.take?.length!==2;
    const left = m.add ? m.add[0]+m.add[1] : m.take.reduce((n,k) => n-k,m.stock);
    assert(start.level===level && start.step===ROUTE.indexOf(level)+1 && start.practice===PRACTICE.includes(level) && start.scored!==start.practice,
      "Zły opis planszy: "+JSON.stringify(start));
    assert(await page.isVisible("#answers")===!!m.predict,"Zła chwila wyboru wyniku na planszy "+level);
    if (m.predict) await choose(game,left);
    for (const move of solve(m).path) await act(game,move);
    if (one && !m.predict) await choose(game,left);
    const ready = await game.look();
    assert(cargo(ready,52)===left && (m.take || []).every(n => ready.ink.some(t => t.text===n+" / "+n)),`Plansza ${level}: na stole ${cargo(ready,52)} zamiast ${left}`);
    await game.send();
    const last = game.events.levels.at(-1);
    assert(last?.success && last.level===level && !last.mistakes && (!one || (await game.look()).below.some(t => t.endsWith("= "+left))),
      "Plansza "+level+" z dobrym wynikiem: "+JSON.stringify(last));
    await game.press("#send");
    assert(game.logs("level_start").at(-1).level!==level,"„Dalej” nie wychodzi z planszy "+level);
    await game.close();
  }

  // Dawny komplet 26 plansz: gra otwiera pierwsze odejmowanie, a zdania i świecenie przychodzą wtedy, gdy nowy gest jest potrzebny.
  async function gestures() {
    const usedHints = Array(28).fill(0), old = ROUTE.filter(n => n<28 && n!==17);
    usedHints[12] = 2;
    const game = await open("sad-i-skrzynki",{lang:"pl",level:17,courseSig:"27:dawna",done:old,usedHints}), {page} = game;
    const {shop,deliver,undo,answer,openBox,otherTruck,predict} = await page.evaluate(() => LINES.pl);
    const heard = async (lines,why) => { const now = (await game.heard()).slice(-lines.length); assert(now.join()===lines.join(),why+": "+now); };
    const cue = async (line,why) => assert(await page.textContent("#say")===line,why+": "+await page.textContent("#say"));
    const pick = async id => {
      await page.locator("#btnLevels").tap();
      await page.locator("#pickerGrid button").nth(ROUTE.indexOf(id)).tap();
      assert(game.logs("level_start").at(-1).level===id,"Lista plansz nie otwiera "+id);
    };
    assert(game.logs("level_start")[0].level===28 && await page.textContent("#btnLevels")==="21/35","Dawny komplet otwiera "+await page.textContent("#btnLevels"));
    await heard([pl(3),deliver],"Pierwsze odejmowanie");
    await game.touch({x:30,y:30});
    await heard([shop,pl(3),deliver],"Puste miejsce nie powtarza zamówienia");
    for (let n=0;n<3;n++) await act(game,"−1");
    await heard([answer],"Po załadowaniu auta");
    await act(game,"−1");
    await heard([undo],"Jabłko za dużo");
    assert(!await page.isVisible("#answers"),"Wynik można wybrać przy złym ładunku");
    await game.touch(sign(await game.look()).at(-1));
    await cue(answer,"Po cofnięciu");
    await choose(game,13);
    await game.send();
    assert(!game.events.levels.length,"Zły wynik zalicza odejmowanie");
    await choose(game,12);
    await game.send();
    assert(game.events.levels.at(-1)?.success,"Poprawiony wynik nie zalicza planszy");
    await game.press("#send");
    assert(game.logs("level_start").at(-1).level===29,"Po pierwszym odejmowaniu gra otwiera "+game.logs("level_start").at(-1).level);

    await pick(31);
    await heard([pl(3),openBox],"Pierwsze rozpakowanie");
    await game.press("#btnReset");
    await heard([pl(3)],"„Od nowa” powtarza objaśnienie");
    let shown = await game.look();
    assert(!shown.ink.some(t => t.text==="−10"),"Przy pierwszym rozpakowaniu obok leży zła droga");
    await game.touch(shown.pics.find(p => p.kind==="crate" && p.y>=shown.deck.y+97));
    assert(await page.locator("#unpack.guide").isEnabled(),"Po wyborze skrzynki nożyczki nie świecą");
    await game.press("#unpack",1000);
    assert(cargo(await game.look())===10,"Ze skrzynki nie wysypało się dziesięć jabłek");
    for (let n=0;n<3;n++) await act(game,"−1");
    await choose(game,7);
    await game.send();

    await pick(34);
    await game.heard();
    for (let n=0;n<2;n++) await act(game,"−1");
    await heard([otherTruck],"Po pierwszym aucie");
    await act(game,"drugie auto");
    await heard([pl(3)],"Drugie auto nie mówi swojej liczby");
    for (let n=0;n<3;n++) await act(game,"−1");
    await game.send();
    assert(old.concat(28,31,34).every(n => game.saved().done.includes(n)) && game.saved().done.length===29,"Zapis: "+game.saved().done);

    await pick(11);
    shown = await game.look();
    await game.heard();
    await act(game,"−1");
    await heard([predict],"Cisza po dotknięciu jabłka przed wyborem wyniku");
    assert(cargo(await game.look())===cargo(shown),"Przed wyborem wyniku jabłko odjechało");
    await pick(12);
    assert(await page.textContent("#btnHint")==="💡0","Zużyte podpowiedzi wróciły");
    await game.close();
  }

  // Kto na nowych ocenianych planszach dotyka czegokolwiek i w końcu wysyła, przegrywa. To kod gry, tylko bez animacji i głosu.
  async function luck() {
    const game = await orchard(29);
    const shares = await game.page.evaluate(ids => {
      sync = say = speak = log = save = tone = () => {};
      KB.logLevel = KB.report = () => {};
      return ids.map(id => {
        let won = 0;
        for (let play=0;play<400;play++) {
          start(id);
          for (let sent=false;!sent;anim = null) {
            const open = [0,1].filter(k => stock[k] && (!k || minusVisible(k))).map(k => () => remove(k));
            if (stock[1]) open.push(() => regroup(1,0));
            if (packType()===0) open.push(() => regroup(0,1));
            if (shipped[activeTruck].length) open.push(undo);
            if (shipped.length===2) open.push(() => { activeTruck = 1-activeTruck; });
            if (arithmetic() && cargo()===order()) for (const button of $("answers").children) open.push(() => respond(Number(button.textContent)));
            if (!arithmetic() || answer!==null) open.push(() => { send(); sent = true; });
            any(open)();
          }
          won += closed==="won";
        }
        return won/400;
      });
    },[29,30,32,33,35]);
    assert(Math.max(...shares)<=.05,"Losowe dotykanie zalicza nowe plansze: "+shares);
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
    },DRAWN);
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
    assert(await page.textContent("#btnLevels")==="5/35","Zły numer na trasie: "+await page.textContent("#btnLevels"));
    await page.locator("#btnLevels").tap();
    const tiles = page.locator("#pickerGrid button");
    assert(await tiles.count()===ROUTE.length && await page.locator("#pickerGrid .done").count()===16,"Lista plansz nie zgadza się z zapisem");
    await tiles.nth(ROUTE.indexOf(5)).tap();
    await game.press("#btnHint");
    assert(await page.textContent("#btnHint")==="💡0" && game.logs("hint_blocked").length===1,"Zużyte podpowiedzi wróciły");
    await game.close();
  }

  // Cała trasa: wygraną wywołuje stan gry, a „Dalej” i kolejne zamówienia prawdziwy przycisk.
  async function route() {
    const game = await open("sad-i-skrzynki",{});
    for (const id of ROUTE.slice(0,-1)) for (let turn=0;turn<(DRAWN.includes(id) ? 3 : 1);turn++) {
      await game.page.evaluate(() => { ready = () => true; answer = arithmetic() ? result() : 0; send(); });
      await game.page.clock.fastForward(1400);
      await game.press("#send");
    }
    const steps = game.logs("level_start").map(d => d.level);
    assert(steps.join()===ROUTE.join(),"Trasa: "+steps);
    assert(await game.page.textContent("#btnLevels")==="35/35" && game.events.progress.at(-1).done,"Koniec trasy bez wolnego sadu");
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
    ["Krzywa",curve],...[8,9,10,11,12,13,16,...range(28,35)].map(level => ["Sad "+level,() => sum(level)]),
    ...DRAWN.map(level => ["Sad "+level,() => board(level)]),["Nowe gesty",gestures],["Na ślepo",luck],["Pomyłki",mistakes],["Ostrzeżenia",warnings],["Losowanie",draws],["Żarówka",hints],
    ["Stary zapis",oldSave],["Trasa",route],["Po angielsku",english]];
  const problems = [], queue = [...jobs];
  await Promise.all(range(1,5).map(async () => {
    for (let job; (job = queue.shift());) await job[1]().catch(e => problems.push(job[0]+": "+String(e.message).split("\n")[0]));
  }));
  assert(!problems.length,problems.length+" z "+jobs.length+"\n    "+problems.join("\n    "));
  return "łagodna krzywa, nazwy liczb, pakowanie, 15 rachunków i 30 zamówień dotykiem, 20 tys. losowań, gracze na ślepo, dwa stare zapisy";
}
