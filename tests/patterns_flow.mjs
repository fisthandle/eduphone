// „Co dalej? Wzory”: łagodna krzywa, cała trasa palcem, stary zapis i gracze na ślepo.
// Solver zna tylko to, co widać na ekranie, i szuka najprostszej reguły, którą obrazek choć raz potwierdza.
import {gentleCurve} from "./curve.mjs";

const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const ROUTE = [1,2,3,4,5,6,7,8,9,17,18,19,20,10,21,11,12,22,13,23,24,14,15,25,26,16];
const FIRST = [4,7,17,19,21,22,24,25]; // pierwsza plansza rozdziału: jedna wygrana, bez oceny
const step = id => ROUTE.indexOf(id)+1;

/* ---------- co widać i co z tego wynika ---------- */
// Klocki rzędami; null to okienko. Kształty mają nazwy z barwą na początku, np. redRound.
export function readBoard() {
  const tile = el => {
    const label = el.querySelector("svg")?.getAttribute("aria-label");
    return label ? Object.keys(labels).find(name => labels[name]===label) : /^\d+$/.test(el.textContent) ? +el.textContent : null;
  };
  const rows = name => [...document.querySelectorAll(name+" .strip")].map(strip => [...strip.querySelectorAll(".slot")].map(tile));
  return {rows:rows(".target"), source:rows(".source").flat(), tray:[...document.querySelectorAll(".choice")].map(tile)};
}
const parts = tile => String(tile).split(/(?=[RS])/); // redRound → red, Round
const shapes = seen => seen.some(tile => /Round|Square/.test(tile));
const known = list => list.filter(x => x!==null);
// Najkrótszy powtarzający się kawałek. Kawałek widziany tylko raz to zgadywanie, a nie reguła.
function piece(seen) {
  for (let length=1; length<seen.length; length++) {
    const same = i => new Set(known(seen.filter((_,j) => (j-i)%length===0)));
    if (known(seen).length>length && seen.every((_,i) => same(i).size===1)) return {at:i => [...same(i)][0], length, proof:known(seen).length-length};
  }
}
function numberLine(seen,longest) {
  const jumps = range(-5,5).filter(Boolean), line = cycle => seen.map((_,i) => range(1,i).reduce((n,k) => n+cycle[(k-1)%cycle.length],seen[0]));
  for (const cycles of [jumps.map(a => [a]),jumps.flatMap(a => jumps.map(b => [a,b]))].slice(0,longest)) {
    const fit = cycles.filter(cycle => line(cycle).every((n,i) => seen[i]===null || seen[i]===n));
    const pairs = seen.filter((n,i) => i && n!==null && seen[i-1]!==null).length;
    if (fit.length===1 && pairs>fit[0].length) return {at:i => line(fit[0])[i], length:fit[0].length, proof:pairs-fit[0].length, jumps:fit[0]};
  }
}
// Reguła planszy. without wyłącza jedną rzecz: pokazuje, czy bez niej da się planszę rozwiązać.
export function solve({rows,source},without) {
  const seen = rows.flat(), stairs = rows.length===4 && rows.every((row,i) => row.length===i+1), hole = seen.indexOf(null);
  if (without==="luka w środku") return piece(seen.map((x,i) => i<hole ? x : null));
  if (source.length) {
    const fruit = piece(source), under = i => known(seen.filter((_,j) => source[j]===source[i]))[0];
    return without==="ten sam rytm" ? piece(seen) : fruit && {...fruit,at:under};
  }
  if (typeof seen[0]==="number") {
    const rule = numberLine(seen,without==="dwa skoki na zmianę" ? 1 : 2);
    return without==="większy skok" && rule?.jumps.some(jump => Math.abs(jump)>1) ? undefined : rule;
  }
  if (stairs && without!=="schodki") {
    const start = i => [0,1,1,3,3,3,6,6,6,6][i], kinds = rows.map(row => new Set(known(row))), spare = known(seen).length-new Set(known(seen)).size;
    const own = kinds.every(kind => kind.size<2) && piece(kinds.map(kind => [...kind][0] ?? null));
    if (own) return {...own,at:i => own.at([0,1,3,6].indexOf(start(i))),proof:spare};
    return {at:i => known(rows.map(row => row[i-start(i)] ?? null))[0],length:new Set(known(seen)).size,proof:spare};
  }
  const whole = piece(seen);
  if (!shapes(seen)) return whole;
  const sides = [0,1].map(k => piece(seen.map(x => x && parts(x)[k])));
  if (without==="kolor" || without==="kształt") return undefined; // zostają dwa klocki, które różnią się tylko pominiętą cechą
  return whole || sides.every(Boolean) && {at:i => sides.map(side => side.at(i)).join(""),length:Math.max(...sides.map(side => side.length)),proof:Math.min(...sides.map(side => side.proof))};
}
export const answers = view => { const rule = solve(view); return view.rows.flat().flatMap((x,i) => x===null ? [rule?.at(i)] : []); };
const varying = seen => shapes(seen) ? [0,1].filter(k => new Set(known(seen).map(x => parts(x)[k])).size>1).length : 0;
// Co trzeba umieć na planszy, odczytane z obrazka i z reguły.
export function uses(view) {
  const seen = view.rows.flat(), rule = solve(view), many = varying(seen);
  const middle = seen.some((x,i) => x===null && known(seen.slice(i)).length);
  return [
    seen.at(-1)===null && "co dalej", middle && "luka w środku", view.source.length && "ten sam rytm",
    many>0 && "rytm cechy", many===2 && "dwie cechy", view.rows.length===4 && view.rows[3].length===4 && view.rows[0].length===1 && "schodki",
    typeof seen[0]==="number" && "liczby", rule?.jumps?.some(jump => Math.abs(jump)>1) && "większy skok", rule?.jumps?.length===2 && "dwa skoki na zmianę"
  ].filter(Boolean);
}

export async function patternsFlow(browser,{attachKidsEnv,goNext,assert}) {
  // Los ma stałe ziarno, zegar stoi, a palec, trafianie i układ strony są prawdziwe.
  async function open(state,[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(20000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      let seed = 11;
      Math.random = () => { seed = seed+0x6d2b79f5|0; let t = Math.imul(seed^seed>>>15,seed|1); t ^= t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/2**32; };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/wzory-i-rytmy/index.html",{waitUntil:"load"});
    await page.locator("#kidsStartPlay").tap();
    const game = {page, events,
      saved: () => JSON.parse(stateBox.raw),
      look: () => page.evaluate(readBoard),
      logs: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
      begun: () => game.logs("level_start").at(-1),
      badge: () => page.textContent("#skillBadge"),
      hints: () => page.textContent("#hintBtn"),
      async put(tile) {
        const at = (await game.look()).tray.indexOf(tile);
        assert(at>=0,`Na tacy nie ma ${tile}: plansza ${game.begun().level}`);
        await page.locator(".choice").nth(at).tap();
      },
      // Jeden wzór: właściwe klocki albo jeden zły.
      async pattern(right = true) {
        const wanted = answers(await game.look());
        for (const [i,tile] of wanted.entries()) await game.put(right || i ? tile : (await game.look()).tray.find(other => other!==tile));
        await page.locator("#checkBtn").tap();
      },
      // Od pierwszego wzoru do gwiazdki. Zwraca, ile wzorów było trzeba.
      async star() {
        const before = events.levels.length;
        for (let count=1;;count++) {
          await fits(game);
          await game.pattern();
          assert(await page.locator("#stage.good,#stage.done").count(),`Plansza ${game.begun().level} nie przyjmuje reguły widocznej na obrazku: ${JSON.stringify(await game.look())}`);
          if (events.levels.length>before) return count;
          await goNext(page,"#checkBtn");
        }
      },
      async close() {
        assert(!events.pageErrors.length && !events.consoleErrors.length,[...events.pageErrors,...events.consoleErrors].join(" "));
        await ctx.close();
      }
    };
    return game;
  }
  // Całość mieści się w ramce, okienka są na palec, a słupki stoją na swoich liczbach.
  async function fits(game) {
    const lost = await game.page.evaluate(() => {
      const box = el => el.getBoundingClientRect(), frame = box(document.querySelector("#board")), out = [];
      for (const el of document.querySelectorAll("#board .slot,#board i")) {
        const r = box(el);
        if (r.left<frame.left-2 || r.right>frame.right+2 || r.top<frame.top-2 || r.bottom>frame.bottom+2) out.push("poza ramką "+(el.textContent || el.tagName));
      }
      for (const el of document.querySelectorAll(".gap,.choice")) if (Math.min(box(el).width,box(el).height)<44) out.push("mniej niż 44 px: "+Math.round(box(el).width));
      for (const el of document.querySelectorAll(".tower")) if (el.querySelectorAll("i").length!==(+el.textContent || 0)) out.push("słupek inny niż liczba "+el.textContent);
      return [...new Set(out)];
    });
    assert(!lost.length,`Plansza ${game.begun().level}: ${lost.join(", ")}`);
  }

  // Każda plansza wiele razy: jedna reguła, zawsze widoczna, i najwyżej jedna nowa rzecz.
  async function curve() {
    const game = await open({});
    const {chapters,boards} = await game.page.evaluate(read => {
      const look = new Function("return ("+read+")()");
      return {chapters:CHAPTERS, boards:Object.fromEntries(CHAPTERS.flat().map(id => [id,Array.from({length:60},() => {
        level = id;
        passed = 0;
        startBoard();
        return {...look(),right:round.holes.map(i => round.values[i]),wins:wins()};
      })]))};
    },readBoard.toString());
    await game.close();
    const all = id => [...new Set(boards[id].flatMap(uses))];
    for (const id of chapters.flat()) for (const view of boards[id]) {
      assert(answers(view).join()===view.right.join(),`Plansza ${id}: z obrazka wychodzi ${answers(view)}, a gra chce ${view.right}: ${JSON.stringify(view.rows)}`);
    }
    gentleCurve(assert,"Wzory",chapters,{uses:all,effort:id => boards[id][0].right.length*boards[id][0].wins,fewer:{"rytm cechy":2}});
    // Liczby na planszy i na tacy sięgają najwyżej o dziesięć dalej niż dotąd.
    let far = 10;
    for (const id of chapters.flat()) {
      const top = Math.max(0,...boards[id].flatMap(({rows,tray}) => known([...rows.flat(),...tray])).filter(Number));
      assert(top<=far+10,`Plansza ${id} ma liczby do ${top}, a dotąd były do ${far}`);
      far = Math.max(far,top);
    }
    let met = [];
    for (const [first,...rest] of chapters) {
      const thing = all(first).find(x => !met.includes(x));
      met = [...met,...all(first)];
      // Na pierwszej planszy cały kawałek (albo oba skoki) widać co najmniej dwa razy.
      for (const view of boards[first]) {
        const {length,proof} = solve(view);
        assert(proof>=length,`Plansza ${first} zaczyna rozdział „${thing}”, a wzór widać na niej tylko raz: ${JSON.stringify(view.rows)}`);
      }
      // Na pozostałych bez nowości ani rusz.
      if (["ten sam rytm","luka w środku","schodki","większy skok","dwa skoki na zmianę"].includes(thing)) for (const id of rest) for (const view of boards[id]) {
        const rule = solve(view,thing), seen = view.rows.flat(), guess = seen.flatMap((x,i) => x===null ? [rule?.at(i)] : []);
        assert(guess.join()!==view.right.join(),`Plansza ${id} wychodzi bez „${thing}”: ${JSON.stringify(view.rows)}`);
      }
      // Cechy: na tacy leży bliźniak, który różni się tylko barwą, i drugi, który różni się tylko kształtem.
      if (/cech/.test(thing)) for (const id of [first,...rest]) for (const {tray,right} of boards[id]) for (const tile of right) for (const k of [0,1]) {
        assert(tray.some(other => parts(other)[k]!==parts(tile)[k] && parts(other)[1-k]===parts(tile)[1-k]),`Plansza ${id}: wystarczy jedna cecha`);
      }
    }
    assert(chapters.flat().join()===ROUTE.join(),"Trasa: "+chapters.flat());
  }

  // Dziennik i zapis całej drogi: numery kroków, plansze bez oceny, powtórki tylko z przebytej trasy.
  function walked(game,route,wins) {
    const begun = game.logs("level_start"), own = begun.filter(e => !e.review);
    assert(own.map(e => e.level).join()===route.join(),"Kolejność plansz: "+own.map(e => e.level));
    for (const e of begun) assert(e.step===step(e.level) && e.practice===FIRST.includes(e.level) && e.scored!==e.practice,"Zły opis planszy: "+JSON.stringify(e));
    for (const [i,e] of begun.entries()) if (e.review) assert(e.step<=begun.slice(0,i).findLast(x => !x.review).step,"Powtórka wybiega przed trasę: "+e.level);
    for (const [id,count] of wins) assert(count===(FIRST.includes(id) ? 1 : 2),`Plansza ${id} dała gwiazdkę po ${count} wzorach`);
  }

  // Od zera do końca, w poziomie. Losowe powtórki dziecko rozwiązuje tak samo.
  async function wholeRoute() {
    const game = await open({},[840,385]), {page} = game, wins = [];
    for (let guard=0; guard<60; guard++) {
      const {level,review} = game.begun(), badge = await game.badge();
      assert(badge===(review ? "↻ " : "★ ")+step(level)+"/26","Numer na ekranie: "+badge+" na planszy "+level);
      wins.push([level,await game.star()]);
      if (await page.locator("#stage.done").count()) break;
      await goNext(page,"#checkBtn");
    }
    walked(game,ROUTE,wins);
    assert(game.logs("level_start").some(e => e.review),"Na całej trasie nie było ani jednej powtórki");
    assert(await page.textContent("#goal")==="26 / 26 ★" && game.events.course.join()==="26,26" && game.events.progress.at(-1).done,"Koniec trasy: "+game.events.course);
    // Drugi raz od początku: po kolei, a zaliczone zostaje zaliczone.
    await goNext(page,"#checkBtn");
    await game.star();
    assert(game.begun().level===1 && game.saved().curLevel===2 && game.saved().solved.length===26,"Druga runda: "+JSON.stringify(game.saved()));
    await game.close();
  }

  // Dawny komplet 1–16: do nadrobienia jest tylko dziesięć nowych, a finał przychodzi po ostatniej z nich.
  async function oldComplete() {
    const game = await open({curLevel:16,skill:16,maxUnlocked:16,hintsByLevel:{16:2},hintsAtWin:{16:2}},[360,740]), {page} = game;
    const missing = ROUTE.filter(id => id>16), wins = [];
    assert(game.events.course.join()==="16,26","Dawny komplet to "+game.events.course);
    for (const id of missing) {
      while (game.begun().review) {
        await game.star();
        await goNext(page,"#checkBtn");
      }
      assert(game.begun().level===id && await game.hints()==="💡2",`Zamiast planszy ${id} jest ${game.begun().level}, podpowiedzi ${await game.hints()}`);
      wins.push([id,await game.star()]);
      await goNext(page,"#checkBtn");
    }
    walked(game,[...missing,1],wins);
    assert(game.events.course.join()==="26,26","Po nadrobieniu: "+game.events.course);
    await game.close();
  }

  // Dawny zapis ze środka gry: 1–11 zaliczone, podpowiedzi zużyte na 10 i 12.
  async function oldMiddle() {
    const game = await open({curLevel:12,skill:12,maxUnlocked:11,hintsByLevel:{10:2,12:1},hintsAtWin:{10:2}}), {page} = game;
    assert(game.events.course.join()==="11,26" && await game.badge()==="★ 10/26" && game.begun().level===17,"Dawne 11 plansz otwiera "+await game.badge());
    // Trzy pomyłki z rzędu cofają o jeden krok trasy, a wygrana wraca tam, gdzie było trudno.
    for (let miss=0; miss<3; miss++) {
      await game.pattern(false);
      assert(await page.locator("#stage.bad").count(),"Zły klocek przechodzi");
      await goNext(page,"#checkBtn");
    }
    assert(game.begun().level===9,"Po trzech pomyłkach gra otwiera "+game.begun().level);
    const visited = [];
    while (game.begun().level!==12) {
      visited.push(game.begun().level);
      await game.star();
      await goNext(page,"#checkBtn");
      while (game.begun().review) {
        await game.star();
        await goNext(page,"#checkBtn");
      }
    }
    assert(visited.join()==="9,17,18,19,20,21","Najpierw braki, a są: "+visited);
    assert(await game.hints()==="💡1","Zużyta podpowiedź wróciła: "+await game.hints());
    const {solved} = game.saved();
    assert(solved.length===16 && range(1,11).every(id => solved.includes(id)),"Zapis: "+solved);
    await page.locator("#hintBtn").tap();
    // Wizyta przerwana w pół planszy wraca na tę samą.
    const again = await open(game.saved());
    assert(again.begun().level===12 && await again.hints()==="💡0" && again.events.course.join()==="16,26","Wznowienie: "+JSON.stringify(again.begun()));
    await again.close();
    await game.close();
  }

  // Słupek rośnie razem z liczbą, także upuszczoną prosto na jego miejsce.
  async function towers() {
    const game = await open({solved:ROUTE.filter(id => id!==22)}), {page} = game;
    const heights = () => page.locator(".tower").evaluateAll(all => all.map(el => el.querySelectorAll("i").length));
    const start = await heights(), [first,second] = answers(await game.look()), {tray} = await game.look();
    assert(start.slice(4).join()==="0,0" && start[1]-start[0]===1,"Słupki na początku: "+start);
    const wrong = tray.find(n => n!==first);
    await game.put(wrong);
    assert((await heights())[4]===wrong,"Po złej liczbie słupek: "+await heights());
    // Drugą liczbę dziecko przeciąga na słupek, a potem poprawia pierwszą.
    const from = await page.locator(".choice").nth((await game.look()).tray.indexOf(second)).boundingBox(), to = await page.locator(".tower").nth(5).boundingBox();
    const cdp = await page.context().newCDPSession(page), touch = (type,...at) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:at.map(([x,y]) => ({x,y}))});
    const [x,y] = [from.x+from.width/2,from.y+from.height/2], [a,b] = [to.x+to.width/2,to.y+to.height*.4];
    await touch("touchStart",[x,y]);
    for (let i=1; i<=8; i++) await touch("touchMove",[x+(a-x)*i/8,y+(b-y)*i/8]);
    await touch("touchEnd");
    assert((await heights()).slice(4).join()===[wrong,second].join(),"Po przeciągnięciu na słupek: "+await heights());
    await page.locator(".gap").first().tap();
    await game.put(first);
    assert((await heights()).slice(4).join()===[first,second].join(),"Po poprawce: "+await heights());
    await page.locator("#checkBtn").tap();
    assert(game.events.levels.at(-1)?.success,"Poprawione schody nie dają gwiazdki");
    await game.close();
  }

  // Kto wybiera na ślepo, zawsze to samo miejsce, po kolei albo ten sam klocek co obok, nie zdobędzie gwiazdki.
  async function luck() {
    const game = await open({}), scored = ROUTE.slice(4).filter(id => !FIRST.includes(id));
    const shares = await game.page.evaluate(ids => {
      const players = {
        losowo:() => Math.floor(Math.random()*4), "to samo miejsce":() => 0, "po kolei":turn => turn%4,
        "jak klocek obok":(turn,tray,near) => { const at = tray.indexOf(near); return at<0 ? 0 : at; }
      };
      return Object.entries(players).flatMap(([name,choose]) => ids.map(id => {
        let won = 0;
        for (let play=0; play<1500; play++) {
          let before, turn = 0, ok = true;
          for (let part=0; part<2 && ok; part++) {
            const next = freshPuzzle(id,before);
            const placed = [...next.values];
            for (const [i,hole] of next.holes.entries()) placed[hole] = next.trays[i][choose(turn++,next.trays[i],placed[hole-1])];
            ok = next.holes.every(hole => placed[hole]===next.values[hole]);
            before = next;
          }
          won += ok;
        }
        return [name,id,won/1500];
      }));
    },scored);
    const lucky = shares.filter(([,,share]) => share>.05);
    assert(!lucky.length,"Na ślepo wychodzą: "+JSON.stringify(lucky));
    // Powtórka po wygranej: co piąta, i zawsze z wcześniejszej części trasy.
    const again = await game.page.evaluate(ids => {
      const visits = [];
      startLevel = (id,isReview) => isReview && visits.push([level,id]);
      for (const id of ids) for (let play=0; play<100; play++) {
        [level,phase,passed] = [id,"good",wins()];
        document.querySelector("#checkBtn").onclick();
      }
      return visits;
    },ROUTE);
    const ahead = again.filter(([from,to]) => step(to)>=step(from));
    assert(again.length>ROUTE.length*10 && !ahead.length,`Powtórek jest ${again.length}, a przed trasę wybiegają: ${JSON.stringify(ahead.slice(0,5))}`);
    await game.close();
  }

  await curve();
  await luck();
  await towers();
  await wholeRoute();
  await oldComplete();
  await oldMiddle();
  return "26 plansz w 9 rozdziałach, cała trasa palcem, dawne zapisy, słupki i gracze na ślepo";
}
