// „Policz zwierzątka”: łagodna krzywa, cała trasa palcem, dawny zapis i gracze na ślepo.
// Odpowiedzi test bierze z ekranu: z rachunku i z policzonych kaczek, a nie z klucza gry. Znaczek pomaga nie policzyć kaczki dwa razy.
import {gentleCurve} from "./curve.mjs";

const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const ROUTE = [1,2,17,3,18,19,4,20,5,21,22,6,8,9,23,24,12,25,26,7,13,27,10,11,28,14,29,30,15,31,32,33,16];
const FIRST = [17,19,20,21,23,25,27,28,30,32]; // pierwsza plansza rozdziału: jeden przykład, bez oceny
const SCREENS = [[411,840],[360,740],[840,385]], step = id => ROUTE.indexOf(id)+1;

/* ---------- rachunek z danych planszy ---------- */
const results = (op,[a,b,c]) => ({dice:[a],five:[a],more:[Math.abs(a-b)],add:[a+b],sub:[a-b],ten:[10-a],fill:[10-a],leave:[a-10],
  reed:[b-a],plus:[10-a,a+b],minus:[a-10,a-b],times:[a*b],divide:[a/b],story:[a+b,a+b-c]})[op];
// O co pyta każde okienko.
const questions = op => ({plus:["fill","add"],minus:["leave","sub"],story:["add","sub"]})[op] || [op];
const crossing = (op,[a,b]) => ["add","plus","fill"].includes(op) && a<10 && a+b>10 ? "przez dziesiątkę w górę"
  : op==="leave" || ["sub","minus"].includes(op) && a>10 && a-b<10 ? "przez dziesiątkę w dół" : "";
export function uses([op,,,examples,look = {}]) {
  const asks = questions(op), barn = ["add","sub","plus","minus","story"].includes(op) || look.doors;
  return [
    ["dice","five"].includes(op) && "liczenie", op==="more" && "porównanie", asks.includes("add") && "dodawanie",
    barn && !look.open && "zamknięte drzwi", (asks.includes("sub") || op==="leave") && "odejmowanie",
    ["ten","fill","plus"].includes(op) && "ile do dziesięciu", ...new Set(examples.map(row => crossing(op,row))),
    op==="reed" && "ukryta część", op==="times" && "równe grupy", op==="divide" && "dzielenie po równo", op==="story" && "dwa kroki"
  ].filter(Boolean);
}
export const FEWER = {liczenie:2,dodawanie:2,"zamknięte drzwi":2,"ile do dziesięciu":2}; // wracają od razu w następnych rozdziałach
// Ile przykładów z rzędu daje zaliczenie i jaka jest największa liczba na planszy.
export const inRow = ([op,,,,look = {}]) => look.show || op==="divide" || questions(op).length===2 ? 1 : 2;
export const top = ([op,,,examples]) => Math.max(...examples.flatMap(row => [...row,...results(op,row)]),...questions(op).filter(q => ["ten","fill","leave"].includes(q)).map(() => 10));

/* ---------- to, co widać ---------- */
export function readScreen() {
  const count = (selector,root = document) => root.querySelectorAll(selector).length, all = selector => [...document.querySelectorAll("#board "+selector)];
  const lines = document.querySelectorAll("#equation .steps > div"), text = el => el.textContent.replace(/\s+/g," ").trim();
  return {
    lines:lines.length ? [...lines].map(text) : [text(document.querySelector("#equation"))],
    barns:all(".house").map(el => +el.querySelector(".doors b")?.textContent || count(".inside .animal",el)), closed:all(".house.closed").length,
    pens:all(".pen").map(el => count(".animal",el)), frames:all(".frame").map(el => [count(".animal:has(svg)",el),count(".animal",el)]),
    out:all(".out").map(el => count(".animal",el)), signs:all(".sign").map(text), pond:all(".pond .animal").length, hidden:all(".reeds .animal").length,
    carrots:all("#basket .animal").length, rabbits:all(".rabbit").length, ducks:all(".animal:has(svg)").length
  };
}
const value = text => new Function("return "+text.replace(/−/g,"-").replace(/×/g,"*").replace(/÷/g,"/"))();
function answers(view) {
  if (view.pens.length) return [Math.abs(view.pens[0]-view.pens[1])];
  if (view.lines[0]==="?") return [view.ducks];
  const found = [];
  for (const line of view.lines) {
    const fit = range(1,20).filter(n => { const [left,right] = line.replace("□",found[0]).replace("?",n).split("=").map(value); return left===right; });
    if (fit.length!==1) throw new Error("Rachunek bez jednej odpowiedzi: "+line);
    found.push(fit[0]);
  }
  return found;
}
// Liczby z rachunku mają oparcie w obrazie: kaczki, drzwi, miejsca albo marchewki.
function picture(op,view) {
  const {barns,frames,out,signs,pond,carrots,rabbits,lines} = view, [first,second] = (lines[0].match(/\d+/g) || []).map(Number), full = frames.reduce((n,[ducks]) => n+ducks,0);
  if (["add","plus"].includes(op)) return (frames.length ? full : barns[0])===first && out[0]===(second===10 ? out[0] : second) && signs[0]==="+";
  if (op==="sub") return (frames.length ? full+out[0] : view.closed ? barns[0] : barns[0]+out[0])===first && out[0]===second && signs[0]==="−";
  if (op==="minus") return barns[0]===first && signs[0]==="−";
  if (op==="leave") return full===first && frames[0].join()==="10,10";
  if (["ten","fill"].includes(op)) return frames[0][0]===first && frames[0][1]===10;
  if (op==="reed") return pond===first;
  if (op==="times") return /×/.test(lines[0]) ? barns.length===first && barns.every(n => n===second) : barns.join()===lines[0].match(/\d+/g).join();
  if (op==="divide") return carrots===first && rabbits===second;
  if (op==="story") return barns[0]===first && out[0]===second && signs[0]==="+";
  return true;
}

export async function countingFlow(browser,{attachKidsEnv,goNext,assert}) {
  // Los ma stałe ziarno, zegar stoi, a palec, trafianie i układ strony są prawdziwe.
  async function open(state,[width,height] = SCREENS[0]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(20000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      let seed = 5;
      Math.random = () => { seed = seed+0x6d2b79f5|0; let t = Math.imul(seed^seed>>>15,seed|1); t ^= t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/2**32; };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/policz-zwierzatka/index.html",{waitUntil:"load"});
    await page.locator("#kidsStartPlay").tap();
    const game = {page, events,
      saved: () => JSON.parse(stateBox.raw),
      look: () => page.evaluate(readScreen),
      begun: () => JSON.parse(events.actions.findLast(a => a.action==="level_start").detail),
      starts: () => events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail)),
      badge: () => page.textContent("#skillBadge"),
      hints: () => page.textContent("#hintBtn"),
      heard: () => events.speaks.length+events.speakSeqs.length,
      pick: n => page.locator(".choice").getByText(String(n),{exact:true}).tap(),
      check: () => page.locator("#check").tap(),
      // Drzwi zamykają się po chwili, więc najpierw mija pokaz.
      watch: () => page.clock.fastForward(1700),
      async close() {
        assert(!events.pageErrors.length && !events.consoleErrors.length,[...events.pageErrors,...events.consoleErrors].join(" "));
        await ctx.close();
      }
    };
    return game;
  }
  const only = (id,extra = {}) => ({solved:ROUTE.filter(n => n!==id),farm:{level:id},...extra});
  // Wszystko mieści się na scenie, a to, czego dziecko dotyka, jest na palec.
  async function fits({page,begun}) {
    const lost = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), scene = box(document.querySelector(".scene")), out = [];
      for (const el of document.querySelectorAll("#board .animal,#board .house,#board .coop,#board .pen,#board .rabbit,#equation,.slot")) {
        const r = box(el);
        if (r.left<scene.left || r.right>scene.right+1 || r.top<scene.top || r.bottom>scene.bottom+1) out.push("poza sceną: "+el.className);
      }
      for (const el of document.querySelectorAll("#board button,.choice,.slot,.rail button,#check")) {
        const {width,height} = box(el);
        if (width && Math.min(width,height)<(el.matches(".animal") ? 36 : 44)) out.push(`za małe (${Math.round(width)}×${Math.round(height)}): ${el.className || el.id}`);
      }
      return [...new Set(out)];
    });
    assert(!lost.length,`Plansza ${begun().level}: ${lost.join(", ")}`);
  }

  async function curve() {
    const game = await open({}), {chapters,missions} = await game.page.evaluate(() => ({chapters:CHAPTERS,missions}));
    await game.close();
    const board = id => missions[id-1], look = id => board(id)[4] || {};
    gentleCurve(assert,"Policz",chapters,{uses:id => uses(board(id)),effort:id => top(board(id)),fewer:FEWER});
    const asked = new Set();
    for (const [n,chapter] of chapters.entries()) for (const [i,id] of chapter.entries()) {
      const [op,,,examples] = board(id), found = examples.map(row => results(op,row));
      assert(!!look(id).show===FIRST.includes(id) && (!look(id).show || !i),`Plansza ${id} bez oceny stoi w złym miejscu`);
      assert(i || chapter.every(other => top(board(other))>=top(board(id))),`Rozdział ${n+1} zaczyna się od największych liczb (plansza ${id})`);
      // Po pomyłce dziecko dostaje inny przykład, więc stara odpowiedź nie może znowu pasować.
      assert(examples.length>2 && found.flat().every(x => Number.isInteger(x) && x>0 && x<=20) && new Set(found.map(x => x.at(-1))).size===found.length,
        `Plansza ${id}: wyniki ${JSON.stringify(found)}`);
      // Dwa pytania naraz dopiero wtedy, gdy każde było już samo.
      const kinds = questions(op);
      if (kinds.length>1) assert(kinds.every(kind => asked.has(kind+crossing(op,examples[0]))),`Plansza ${id} łączy pytania, których nie było osobno`);
      else for (const row of examples) asked.add(op+crossing(op,row)).add(op);
      // Bez przekraczania dziesiątki te plansze nie wychodzą.
      if (chapter.some(other => [23,25].includes(other))) assert(examples.every(row => crossing(op,row)),`Plansza ${id} mieści się w dziesięciu`);
      else if (chapter[0]!==32 && step(id)<step(23)) assert(!examples.some(row => crossing(op,row)),`Plansza ${id} za wcześnie przechodzi przez dziesiątkę`);
    }
    assert(chapters.flat().join()===ROUTE.join() && missions.length===ROUTE.length,"Trasa: "+chapters.flat());
    assert(FIRST.length<ROUTE.length/2,"Połowa trasy bez oceny");
    return board;
  }

  // Znaczki na kaczkach: bez numerów, bez głosu, bez podpowiadania wyniku.
  async function markAll({page,heard},n) {
    const ducks = page.locator("#board button.animal[aria-label=Kaczka]"), equation = await page.textContent("#equation"), spoken = heard();
    assert(await ducks.count()===n,"Nie da się policzyć całego stada dotykiem");
    for (const duck of await ducks.all()) await duck.tap();
    const flags = await ducks.evaluateAll(all => all.map(el => el.getAttribute("aria-pressed")==="true" && (el.textContent+getComputedStyle(el,"::after").content).replace(/["\s]/g,"")));
    assert(flags.every(mark => mark==="✓"),"Dotknięcie powinno dać znak bez numeru: "+flags);
    assert(await page.textContent("#equation")===equation && await page.locator("#check").isDisabled() && spoken===heard() && !/\d/.test(await page.innerText("#board")),
      "Zaznaczanie zmieniło odpowiedź, odczytało wynik lub pokazało liczbę");
    await ducks.first().tap();
    assert(await page.locator("#board button.animal[aria-pressed=true]").count()===n-1,"Nie da się odznaczyć pojedynczej kaczki");
  }

  // Jeden przykład rozwiązany z samego ekranu.
  async function example(game,board) {
    const {page} = game, {level} = game.begun(), [op] = board(level), look = board(level)[4] || {}, late = ["sub","plus","minus","story","add"].includes(op) && (op==="sub" || !look.open);
    if (late) {
      const before = await game.look();
      assert(before.closed===0 && before.ducks>=+before.lines[0].match(/\d+/)[0] && await page.locator("#check").isDisabled(),`Plansza ${level}: przed zamknięciem drzwi nie widać stada`);
      await game.watch();
    }
    await fits(game);
    const view = await game.look(), wanted = answers(view);
    assert(picture(op,view),`Plansza ${level}: obrazek nie zgadza się z rachunkiem ${JSON.stringify(view)}`);
    assert(view.closed===(["add","sub","plus","minus","story"].includes(op) && !look.open ? 1 : look.doors ? view.barns.length : 0),`Plansza ${level}: drzwi`);
    if ([1,2,4,19,25].includes(level)) await markAll(game,view.ducks);
    if (op==="more") await page.locator(".pen").nth(view.pens[0]>view.pens[1] ? 0 : 1).tap();
    if (op==="fill") for (let i=0;i<wanted[0];i++) await page.locator(look.nest ? ".out button >> nth=0" : "button[data-cell]:not(:has(svg)) >> nth=0").tap();
    if (op==="divide") for (let i=0;i<view.carrots;i++) await page.locator(".rabbit").nth(i%view.rabbits).tap();
    for (const [i,n] of wanted.entries()) {
      // Drugie okienko świeci samo, a historia przechodzi do drugiego obrazka.
      if (i) assert(await page.locator(".slot").nth(i).evaluate(el => el.classList.contains("current")),`Plansza ${level}: drugie okienko czeka na dotknięcie`);
      if (i && look.open) {
        const now = await game.look();
        assert(now.signs.join()==="−" && now.barns[0]+now.out[0]===wanted[0] && now.barns[0]===wanted[1],"Drugi krok historii: "+JSON.stringify(now));
        await fits(game);
      }
      await game.pick(n);
    }
    await game.check();
    assert((await page.textContent("#result")).includes("✓"),`Plansza ${level} odrzuca ${wanted} przy ${view.lines}`);
    await fits(game);
    if (level===2) assert(await page.textContent("#equation")==="5 + "+(wanted[0]-5)+" = "+wanted[0],"Brak rozkładu po sprawdzeniu");
  }
  // Od pierwszego przykładu do zaliczenia. Zwraca, ile przykładów było trzeba.
  async function board(game,data) {
    const before = game.events.levels.length, {level,review} = game.begun();
    for (let count=1;;count++) {
      await example(game,data);
      if (game.events.levels.length>before || review) return count;
      await goNext(game.page,"#check");
      assert(game.begun().level===level,`Plansza ${level} nie daje drugiego przykładu`);
    }
  }
  async function walk(game,data,route) {
    const seen = [];
    for (let guard=0; seen.length<route.length; guard++) {
      assert(guard<80,"Trasa nie ma końca: "+seen);
      const {level,review} = game.begun(), badge = await game.badge();
      assert(badge===(review ? "↻ " : "")+step(level)+"/33","Numer na ekranie: "+badge+" na planszy "+level);
      if (!review) assert(level===route[seen.length],`Po ${seen.at(-1)} jest ${level} zamiast ${route[seen.length]}`);
      await game.page.setViewportSize(Object.fromEntries(SCREENS[guard%3].map((n,i) => [i ? "height" : "width",n])));
      const count = await board(game,data), need = inRow(data(level));
      if (!review) {
        assert(count===need,`Plansza ${level} zaliczona po ${count} przykładach zamiast ${need}`);
        seen.push(level);
      }
      await goNext(game.page,"#check");
    }
    for (const [i,e] of game.starts().entries()) {
      const practice = FIRST.includes(e.level);
      assert(e.step===step(e.level) && e.practice===practice && e.scored===(!practice && !e.review),"Zły opis planszy: "+JSON.stringify(e));
      if (e.review) assert(e.step<=game.starts().slice(0,i).findLast(x => !x.review).step+1,"Powtórka wybiega przed trasę: "+e.level);
    }
  }

  async function wholeRoute(data) {
    const game = await open({}), {page} = game;
    await walk(game,data,ROUTE);
    assert(await page.isVisible("#win") && await page.textContent("#total")==="33 / 33" && game.events.course.join()==="33,33" && game.events.progress.at(-1).done,"Brak pucharu na końcu trasy");
    assert(game.events.levels.length===33 && game.events.levels.every(e => e.success && !e.hints),"Fałszywe próby: "+JSON.stringify(game.events.levels));
    await page.locator("#againBtn").tap();
    assert(game.begun().level===1 && game.saved().solved.length===33,"„Jeszcze raz” kasuje zaliczone plansze");
    await board(game,data);
    await goNext(page,"#check");
    assert(game.saved().farm.level===2 && game.saved().solved.length===33,"Druga runda: "+JSON.stringify(game.saved().farm));
    await game.close();
  }

  async function oldSaves(data) {
    // Dawny puchar: siedemnaście nowych plansz do nadrobienia, a potem znowu puchar.
    const all = await open({farm:{level:16,index:2,first:false,errors:0,moves:0,seconds:0,review:0,done:true},hintsUsed:{16:2},hintsAtWin:{16:2}},SCREENS[1]);
    assert(!await all.page.isVisible("#win") && all.events.course.join()==="16,33","Po dawnym pucharze: "+all.events.course);
    await walk(all,data,ROUTE.filter(id => id>16));
    assert(await all.page.isVisible("#win") && all.events.course.join()==="33,33","Po nadrobieniu braków: "+all.events.course);
    await all.close();

    // Dawny środek gry: plansze 1–5 zaliczone, na szóstej jeden przykład już był dobry. Podpowiedzi zużyte na 3 i 6.
    const game = await open({farm:{level:6,index:2,first:true,firstSlot:1,errors:2,moves:9,seconds:40,review:0},hintsUsed:{3:2,6:1},hintsAtWin:{3:2}});
    assert(game.events.course.join()==="5,33" && await game.badge()==="3/33" && await game.hints()==="💡2","Dawne pięć plansz otwiera "+await game.badge());
    await walk(game,data,[17,18,19,20,21,22]);
    assert(game.events.levels[0].mistakes===0 && game.begun().level===6 && await game.hints()==="💡1","Dalej jest "+JSON.stringify(game.begun())+", podpowiedzi "+await game.hints());
    assert([...game.saved().solved].sort((a,b) => a-b).join()==="1,2,3,4,5,17,18,19,20,21,22","Zapis: "+game.saved().solved);
    await game.close();

    // Zaczęta plansza wraca na drugi przykład, a jej podpowiedzi zostają zużyte.
    const half = await open({...only(5),farm:{level:5,index:1,first:true,firstSlot:0,errors:0,moves:3,seconds:9,review:0},hintsUsed:{5:2}});
    assert(half.begun().example===1 && await half.hints()==="💡0","Wznowienie: "+JSON.stringify(half.begun()));
    await example(half,data);
    assert(half.events.levels.at(-1)?.success && half.events.levels.at(-1).hints===2 && await half.page.textContent("#check")==="🏆 Puchar","Drugi przykład po wznowieniu nie zalicza");
    await half.close();
  }

  // Dziesięć miejsc: kaczki wchodzą i wychodzą, a jedenasta już się nie zmieści. Pomyłka i „Od nowa” niczego nie zdradzają.
  async function places(data) {
    const game = await open(only(23)), {page} = game, outside = page.locator(".out button"), free = page.locator("button[data-cell]:not(:has(svg))");
    const {frames:[[ducks]],out:[waiting]} = await game.look();
    await free.last().tap();
    assert(await outside.count()===waiting-1 && await free.count()===9-ducks,"Dotknięte miejsce nie wpuszcza kaczki");
    await page.locator("button[data-cell]:has(svg)").tap();
    assert(await outside.count()===waiting && await free.count()===10-ducks,"Kaczka nie wraca na podwórko");
    for (let i=0;i<waiting;i++) await outside.first().tap();
    const full = await game.look();
    assert(full.frames[0][0]===10 && full.out[0]===ducks+waiting-10,"W dziesięciu miejscach stoi "+full.frames[0]);
    await game.pick(10-ducks);
    await page.locator("#resetBtn").tap();
    assert((await game.look()).out[0]===waiting && await page.locator("#check").isDisabled(),"„Od nowa” zostawia kaczki w środku");
    await game.close();

    const wrong = await open(only(24,{hintsUsed:{}}));
    await wrong.page.locator("#hintBtn").tap();
    const sum = answers(await wrong.look())[0], other = (await wrong.page.locator(".choice").allTextContents()).map(Number).find(n => n!==sum);
    await wrong.pick(other);
    await wrong.check();
    assert(!(await wrong.page.textContent("#result")).includes("✓") && wrong.events.levels.at(-1).success===false && (await wrong.look()).frames.map(([n]) => n).join()==="10,"+(sum-10),
      "Po pomyłce nie widać pełnej dziesiątki i reszty: "+JSON.stringify((await wrong.look()).frames));
    await goNext(wrong.page,"#check");
    assert(await wrong.hints()==="💡1" && answers(await wrong.look())[0]!==sum,"Po pomyłce wraca ten sam wynik albo podpowiedź");
    await wrong.close();
  }

  // Kto klika na ślepo, nie zaliczy żadnej ocenianej planszy od piątego kroku. Odpowiedzi losuje i ocenia kod gry, tylko bez rysowania i głosu.
  async function luck() {
    const scored = ROUTE.slice(4).filter(id => !FIRST.includes(id)), game = await open(only(16));
    const shares = await game.page.evaluate(ids => {
      board.innerHTML = '<i class="pen"></i><i class="pen"></i>';
      drawBoard = drawInput = badge = preview = say = save = log = () => {};
      KidsStart.goal = () => false;
      KB.speak = KB.speakSeq = KB.logLevel = KB.report = KidsLab.sfx = () => {};
      const die = n => Math.floor(Math.random()*n);
      const players = {losowo:tray => tray[die(6)], "pierwszy kafelek":tray => tray[0], "największa liczba":tray => Math.max(...tray), "po kolei":(tray,turn) => tray[turn%6]};
      return Object.entries(players).flatMap(([name,choose]) => ids.map(id => {
        let won = 0;
        for (let play=0; play<1000; play++) {
          goTo(id);
          run.index = die(missions[id-1][3].length);
          state.solved = [];
          for (let turn=0, good=true; good && !state.solved.length;) {
            start();
            showing = false;
            selectedPen = die(2);
            if (kind==="fill") filled = new Set(expected[0]===10-a ? Array(10-a).keys() : []);
            if (kind==="divide") for (let i=0; i<a; i++) portions[die(b)]++;
            values = options.map(tray => choose(tray,turn++));
            check.disabled = false;
            submit();
            good = document.querySelector("#result").textContent.startsWith("✓");
          }
          won += state.solved.length;
        }
        return [name,id,won/1000];
      }));
    },scored);
    const lucky = shares.filter(([,,share]) => share>.05);
    assert(!lucky.length,"Na ślepo wychodzą: "+JSON.stringify(lucky));
    assert(shares.some(([,,share]) => share>0),"Gracze na ślepo w ogóle nie grają");
    // Kto liczy dobrze, zalicza zawsze, a powtórkę dostaje tylko z przebytej trasy.
    const again = await game.page.evaluate(ids => ids.flatMap(id => Array.from({length:100},() => {
      goTo(id);
      run.first = true;
      state.solved = [];
      start();
      showing = false;
      selectedPen = a>b ? 0 : 1;
      filled = new Set(Array(kind==="fill" ? 10-a : 0).keys());
      portions.fill(expected[0]);
      values = expected;
      check.disabled = false;
      submit();
      return {id,next:run.level,review:run.review,won:state.solved.join()===String(id)};
    })),ROUTE);
    const reviews = again.filter(x => x.review), ahead = reviews.filter(x => step(x.review)>=step(x.next));
    assert(again.every(x => x.won) && reviews.length>ROUTE.length*5 && !ahead.length,`Powtórek jest ${reviews.length}, a przed trasę wybiegają: ${JSON.stringify(ahead.slice(0,5))}`);
    await game.close();
  }

  const data = await curve();
  await luck();
  await places(data);
  await oldSaves(data);
  await wholeRoute(data);
  return "33 plansze w 12 rozdziałach, cała trasa palcem, dawne zapisy, dziesięć miejsc i gracze na ślepo";
}
