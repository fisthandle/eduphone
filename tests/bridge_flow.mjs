// „Cztery w rzędzie”: małe plansze, 40 zagadek między nimi a pułapkami i żeton na żetonie. Listę czyta z gry, a dobre pola liczy od nowa.
// Zegar gry stoi, a palec i rysowanie są prawdziwe.
import {gentleCurve} from "./curve.mjs";
const range = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
// Numery jak w dzienniku: 17 i 18 to mecze, więc nowe zagadki mają 19–58, a na trasie stoją między starymi.
const FIRST_LARGE = 19, BASICS = range(19,38), CHOICE = range(39,50), TRAPS = range(51,58), FRESH = range(19,58);
// Dopisane małe plansze: po dwie do „zatrzymaj” i do pułapek, jedna do „dokończ”. I dwie z żetonem na żetonie.
const MINIS = [63,64,65,59,60], STACKS = [61,62];
const ROUTE = [1,2,63,3,64,65,...BASICS,...CHOICE,59,4,60,...TRAPS,5,6,7,...range(9,16),...STACKS,8];

// Model małej planszy: pola, na których ta strona kończy trójkę, i pole dobre dla celu, przy każdej odpowiedzi Misia.
const TRIOS = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const trio = (b,side) => range(0,8).filter(i => !b[i] && TRIOS.some(line => line.includes(i) && line.every(j => j===i || b[j]===side)));
const goodSmall = (b,goal) => goal==="win" ? trio(b,1) : goal==="block" ? trio(b,-1) : range(0,8).filter(i => {
  const next = b.with(i,1);
  return !b[i] && !trio(next,-1).length && range(0,8).filter(j => !next[j]).every(j => trio(next.with(j,-1),1).length);
});
const turned = b => [b,...Array(7)].map((_,k) => range(0,8).map(i => {
  let [x,y] = [i%3,Math.floor(i/3)];
  if (k>3) x = 2-x;
  for (let n=0;n<k%4;n++) [x,y] = [2-y,x];
  return b[y*3+x];
}).join()).sort()[0];

// Własny model dużej planszy: linię liczy od położonego żetonu, a pułapkę sprawdza na wszystkich odpowiedziach Misia.
const WAYS = [["poziom",0,1],["wieża",1,0],["skos",1,1],["skos",1,-1]];
const free = b => range(0,6).map(col => range(0,5).map(row => (5-row)*7+col).find(i => !b[i])).filter(i => i!==undefined);
const runs = (b,i,side) => WAYS.map(([name,dr,dc]) => {
  let run = 1;
  for (const way of [1,-1]) {
    let r = Math.floor(i/7)+dr*way, c = i%7+dc*way;
    for (;r>=0 && r<6 && c>=0 && c<7 && b[r*7+c]===side;r+=dr*way,c+=dc*way) run++;
  }
  return [name,run];
});
const fours = (b,i,side) => runs(b,i,side).filter(([,run]) => run>=4).map(([name]) => name);
const wins = (b,side) => free(b).filter(i => fours(b,i,side).length);
const good = (b,goal) => free(b).filter(i => {
  if (goal==="win") return fours(b,i,1).length;
  const next = b.with(i,1);
  if (wins(next,-1).length) return false;
  return goal==="block" || free(next).every(reply => wins(next.with(reply,-1),1).length);
});
// Kolumna, w której ta strona ma najdłuższą linię. Przy remisie bliżej środka.
const fromCentre = b => free(b).sort((x,y) => Math.abs(x%7-3)-Math.abs(y%7-3));
const grow = (b,side,choices = fromCentre(b)) => {
  const length = i => Math.max(...runs(b,i,side).map(([,run]) => run));
  return choices.reduce((best,i) => length(i)>length(best) ? i : best);
};
const scored = ({goal}) => !["win","block"].includes(goal); // jeden ruch da się trafić na chybił trafił
const BOTS = {
  "od lewej":b => free(b)[0],
  "środek":b => fromCentre(b)[0],
  "nad ostatnim żetonem Misia":(b,seed) => free(b).find(i => i%7===+seed.at(-1)) ?? fromCentre(b)[0],
  "zawsze kończ":b => grow(b,1),
  "zawsze blokuj":b => grow(b,-1)
};

export async function bridgeFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const contexts = [];
  async function open(save,{size = [411,840],luck = .5,html} = {}) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    contexts.push(ctx);
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const stateBox = {raw:JSON.stringify(save)}, {events} = await attachKidsEnv(page,{stateBox});
    if (html) await page.route("**/index.html",route => route.fulfill({contentType:"text/html",body:html}));
    // Stały los: wiadomo, kiedy gra zaproponuje powtórkę. Telefon nie ma myszy, a Chromium dokłada jej ruch po stuknięciu.
    await page.addInitScript(value => {
      Math.random = () => value;
      addEventListener("pointermove",event => event.pointerType==="mouse" && event.stopImmediatePropagation(),true);
    },luck);
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    const answer = await page.goto("https://kids.local/cztery-w-rzedzie/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    let heard = 0;
    return {
      page,events,finger,html:await answer.text(),
      wait:ms => page.clock.runFor(ms),
      read:selector => page.textContent(selector),
      board:() => page.evaluate(() => b.join()),
      last:name => JSON.parse(events.actions.filter(a => a.action===name).at(-1)?.detail || "{}"),
      saved:() => JSON.parse(stateBox.raw),
      said() {
        const fresh = events.speaks.slice(heard).map(line => line.text);
        heard = events.speaks.length;
        return fresh.join(" | ");
      },
      async drop(i) {
        const point = await page.evaluate(i => {
          const r = canvas.getBoundingClientRect();
          return [r.x+ox+(i%rule.cols+.5)*unit,r.y+oy+(Math.floor(i/rule.cols)+.5)*unit];
        },i);
        await finger("touchStart",point);
        await finger("touchEnd");
      },
      // Przeglądarka wysyła kliknięcie chwilę po podniesieniu palca.
      async press(selector) {
        await page.evaluate(() => { window.clicked = false; addEventListener("click",() => { window.clicked = true; },{once:true,capture:true}); });
        await page.tap(selector);
        await page.waitForFunction(() => window.clicked);
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        await ctx.close();
        assert(!errors.length,"Błędy gry: "+errors.join(", "));
      }
    };
  }

  // Zagadki prosto z gry, sprawdzone niezależnie od niej: legalna partia, jedna dobra kolumna, bez powtórek i bez nawyku, który wystarcza.
  const levels = new Map(), hits = {};
  let html, oldRoute;
  async function data() {
    const g = await open({lang:"pl"});
    html = g.html;
    const [list,sig,chapters] = await g.page.evaluate(() => [Object.entries(LEVELS).map(([id,level]) => ({nr:+id+1,...level})),KidsCourse.signature([...Array(16).keys()]),
      typeof CHAPTERS!=="undefined" && CHAPTERS.map(({puzzles}) => puzzles.map(({id}) => id+1))]);
    oldRoute = sig;
    for (const level of list) levels.set(level.nr,level);
    await g.close();
    const absent = [...FRESH,...MINIS,...STACKS].filter(nr => !levels.has(nr));
    assert(!absent.length,"Brakuje zagadek o numerach "+absent.join(", ")+", gra ma ich "+levels.size);
    assert(chapters.flat().join()===ROUTE.join(),"Inna trasa: "+chapters.flat());
    gentleCurve(assert,"cztery",chapters.map(list => list.map(nr => levels.get(nr))),{uses:({goal,small,choice}) =>
      [goal==="block" && "obrona",!small && "żetony, które spadają",choice && "wybór: wygrać czy bronić",goal==="fork" && "dwie drogi naraz",goal==="stack" && "żeton na żetonie Misia"]});

    const seen = new Map();
    let before;
    // Kto stuka kolumny po kolei i cofa, nie może tak nazbierać trzech samodzielnych wygranych, czyli „opanowane”.
    const lucky = [];
    for (const nr of ROUTE) {
      const level = levels.get(nr), {seed,goal,small} = level, name = "Zagadka "+nr;
      if (small) {
        before = undefined;
        const b = Array(9).fill(0), said = () => trio(b,1).length+" i "+trio(b,-1).length;
        [...seed].forEach((digit,n) => { assert(!b[digit],name+": dwa pionki na jednym polu"); b[digit] = n%2 ? -1 : 1; });
        const [right,...more] = goodSmall(b,goal), twin = turned(b);
        assert(right!==undefined && !more.length && seed.length===4,name+": dobrych pól jest "+(right===undefined ? 0 : more.length+1));
        assert(!seen.has(twin),name+" to obrócona plansza "+seen.get(twin));
        // Zagadka 1 zostaje, choć Miś też może skończyć. Dalej na planszy jest tylko to, czego dotyczy zadanie.
        assert(nr===1 || (goal==="win" ? trio(b,-1).every(i => i===right) : !trio(b,1).length && (goal==="block" || !trio(b,-1).length)),name+": gotowe linie dziecka i Misia: "+said());
        seen.set(twin,nr);
        Object.assign(level,{start:b,right});
        continue;
      }
      let b = Array(42).fill(0);
      [...seed].forEach((digit,n) => {
        const i = free(b).find(i => i%7===+digit), side = n%2 ? -1 : 1;
        assert(i!==undefined && !fours(b,i,side).length,name+": to nie jest zwykła partia, żeton "+(n+1));
        b = b.with(i,side);
      });
      const twin = [b,b.map((_,i) => b[i-i%7+6-i%7])].map(String).sort()[0];
      assert(!seen.has(twin),name+" to ta sama plansza co "+seen.get(twin)+", może w lustrze");
      seen.set(twin,nr);
      const [right,...more] = good(b,goal==="stack" ? "fork" : goal);
      const pair = b.with(right,1);
      const lines = goal==="win" ? fours(b,right,1) : goal==="block" ? fours(b,right,-1) : wins(pair,1).flatMap(i => fours(pair,i,1));
      const task = goal.replace("stack","fork")+" "+[...new Set(lines)].sort().join("+"), fresh = FRESH.includes(nr);
      assert(!(before && (fresh || before.fresh)) || before.task!==task,name+": to samo zadanie i kierunek co zagadkę wcześniej, "+task);
      before = {task,fresh};
      Object.assign(level,{start:b,right});
      if (scored(level)) {
        const now = pair.with(wins(pair,-1)[0] ?? wins(pair,1)[0],-1), next = wins(now,1);
        if (free(b).indexOf(right)+free(now).findIndex(i => next.includes(i))<2) lucky.push(nr);
      }
      if (STACKS.includes(nr)) {
        const [only,...others] = wins(pair,1), now = pair.with(only,-1);
        assert(!more.length && !wins(b,1).length && !wins(b,-1).length && !others.length,name+": zagadkę wygrywa coś innego niż żeton na żetonie Misia");
        assert(wins(now,1).join()===String(only-7) && fours(pair,only,1).join()==="skos",name+": Miś blokuje "+fours(pair,only,1)+", a wygrane pola to "+wins(now,1));
      }
      if (!fresh) continue;

      const mine = wins(b,1).length, bears = wins(b,-1).length;
      assert(right!==undefined && !more.length && seed.length%2===0,name+": dobrych kolumn jest "+(right===undefined ? 0 : more.length+1));
      assert(goal===(TRAPS.includes(nr) ? "fork" : mine ? "win" : "block"),name+": cel „"+goal+"” nie pasuje do planszy");
      assert(TRAPS.includes(nr) ? !mine && !bears && seed.length<=10 : CHOICE.includes(nr) ? bears : !mine!==!bears,name+": plansza nie z tego etapu");
      for (const wrong of free(b).filter(i => i!==right)) {
        const next = b.with(wrong,1), reply = wins(next,-1)[0] ?? wins(next,1)[0] ?? right;
        assert(fours(next,reply,-1).length || !wins(next.with(reply,-1),1).length,name+": po złej kolumnie "+wrong%7+" nadal można wygrać");
      }
      const stage = BASICS.includes(nr) ? "basics" : CHOICE.includes(nr) ? "choice" : "traps";
      for (const [bot,move] of Object.entries(BOTS)) {
        const row = hits[bot] ??= {basics:0,choice:0,traps:0};
        row[stage] += move(b,seed)===right;
      }
    }
    assert(lucky.length<3,"Kolumny po kolei dają samodzielne wygrane w ocenianych zagadkach "+lucky);
    const tasks = BASICS.map(nr => levels.get(nr).goal);
    assert(tasks.slice(0,4).every(goal => goal==="win") && tasks.filter(goal => goal==="win").length===10,"Pierwszy etap to nie 10 razy „dokończ” i 10 razy „zatrzymaj”: "+tasks);
    for (const bot of ["od lewej","środek","nad ostatnim żetonem Misia"]) {
      const sum = Object.values(hits[bot]).reduce((x,y) => x+y);
      assert(sum*4<=FRESH.length,"Bot „"+bot+"” trafia w "+sum+" z "+FRESH.length+" zagadek");
    }
    for (const bot of ["zawsze kończ","zawsze blokuj"]) {
      assert(hits[bot].choice*2<=CHOICE.length,"W „wygraj czy zatrzymaj” bot „"+bot+"” trafia "+hits[bot].choice+" razy na "+CHOICE.length);
    }
  }

  // Cała trasa od pustego zapisu: kolejność, liczniki, napisy i to, kiedy odzywa się lektor. Wygrane wpisuje stan gry.
  async function route() {
    const g = await open({lang:"pl"}), words = await g.page.evaluate(() => LINES.pl);
    const texts = {}, boards = {};
    let goal;
    for (const [k,nr] of ROUTE.entries()) {
      const where = "Krok "+(k+1)+" trasy", {level:opened,scored:counts = true,practice = false} = g.last("level_start");
      assert(opened===nr,where+": otwarta zagadka "+opened+" zamiast "+nr);
      assert(counts===scored(levels.get(nr)) && practice!==counts,where+": zagadka na jeden ruch to ćwiczenie, a pułapka się liczy");
      const level = levels.get(nr), kind = CHOICE.includes(nr) ? "choice" : level.goal;
      assert(await g.read("#level")===(k+1)+"/"+ROUTE.length && await g.read("#score")==="⭐ "+k+" / "+ROUTE.length,
        where+": liczniki „"+await g.read("#level")+"” i „"+await g.read("#score")+"”");
      const say = await g.read("#say"), said = g.said();
      const key = level.small ? null : {win:"fourGoal",block:"blockGoal",fork:"twoGoal",stack:"twoGoal"}[kind];
      if (key) assert(say===words[key],where+": cel „"+say+"” zamiast „"+words[key]+"”");
      // Nowy cel pada zawsze, a ten sam najwyżej na dwóch planszach.
      boards[say] = (boards[say] || 0)+1;
      const expected = say!==goal || boards[say]<=2 ? say : "";
      assert(said===expected,where+": lektor mówi „"+said+"” zamiast „"+expected+"”");
      goal = say;
      if (FRESH.includes(nr)) (texts[kind] ??= new Set()).add([await g.read("#heading"),say,await g.page.getAttribute("#board","aria-label")].join(" / "));
      await g.page.evaluate(() => finish(1));
      g.said();
      if (k<ROUTE.length-1) await goNext(g.page,"#next");
    }
    // O wyborze nie może mówić żaden napis: ten sam, gdy trzeba wygrać i gdy trzeba bronić, i inny niż w pierwszym etapie.
    const [neutral] = texts.choice;
    assert(texts.choice.size===1 && !texts.win.has(neutral) && !texts.block.has(neutral),"Napis zdradza, co zrobić: "+[...texts.choice].join(" | "));
    assert([...texts.win].join()!==[...texts.block].join(),"„Dokończ” i „zatrzymaj” mają ten sam napis");
    assert(JSON.stringify(g.events.progress.slice(-2))===JSON.stringify([{score:ROUTE.length-1,done:false},{score:ROUTE.length,done:true}]),
      "Postęp na końcu trasy: "+JSON.stringify(g.events.progress.slice(-2)));
    await goNext(g.page,"#next");
    assert(g.last("level_start").level===18,"Po całej trasie nie zaczyna się mecz 6×7");
    await g.close();
  }

  // Pierwsza duża plansza układa się na oczach dziecka: żetony wpadają po jednym, każdy na dół swojej kolumny.
  async function falling(g,start) {
    const board = async () => (await g.board()).split(",").map(Number);
    let count = 0, before = await board();
    assert(!before.some(Boolean),"Pierwsza duża plansza od razu stoi gotowa");
    await g.drop(38); // dotknięcie w trakcie pokazu niczego nie psuje
    for (let n=0;n<60 && count<start.filter(Boolean).length;n++) {
      await g.wait(60);
      const now = await board(), added = now.flatMap((v,i) => v!==before[i] ? [i] : []);
      assert(added.length<2 && added.every(i => now[i]===(count%2 ? -1 : 1) && free(before).includes(i)),"Żeton "+(count+1)+" nie spadł na dół kolumny: "+added);
      count += added.length;
      before = now;
    }
    assert(before.join()===start.join() && !g.events.actions.some(a => a.action==="move"),"Pokaz spadania ułożył inną planszę: "+before);
    await g.wait(60);
  }

  // Każda nowa zagadka prawdziwym dotykiem: najbardziej kusząca zła kolumna, odpowiedź Misia, cofnięcie i dobra kolumna.
  const spoken = new Set();
  async function play(numbers,size,lang) {
    const g = await open({lang,solved:[...levels.keys()].filter(nr => !numbers.includes(nr)).map(nr => nr-1)},{size});
    const words = await g.page.evaluate(() => LINES[state.lang]);
    const pulsing = () => g.page.evaluate(() => getComputedStyle($("undo")).animationName!=="none");
    // Krycie nad kolumną, tam gdzie po cofnięciu zostaje blady żeton.
    const above = i => g.page.evaluate(col => {
      const s = unit*pixel, side = Math.round(s*.4);
      const {data} = ctx.getImageData(Math.round(ox*pixel+(col+.5)*s-side/2),Math.round(oy*pixel-.78*s-side/2),side,side);
      return data.reduce((sum,v,n) => n%4===3 ? sum+v : sum,0)/side/side;
    },i%7);
    for (const nr of numbers) {
      const {goal,start,right} = levels.get(nr), name = "Zagadka "+nr;
      if (nr===FIRST_LARGE) await falling(g,start);
      assert(g.last("level_start").level===nr && await g.board()===start.join(),name+": otwarta inna zagadka albo inny układ");
      // Tam, gdzie trzeba wygrać, kusi obrona, a tam, gdzie trzeba bronić albo zaplanować, własna najdłuższa linia.
      const move = grow(start,goal==="win" ? -1 : 1,fromCentre(start).filter(i => i!==right)), next = start.with(move,1);
      await g.page.clock.fastForward(5000);
      g.said();
      await g.drop(move);
      await g.wait(2300);
      assert(!g.events.levels.some(level => level.level===nr),name+": zła kolumna "+move%7+" zaliczyła zagadkę");
      const reply = g.last("computer_move").i, answers = [wins(next,-1),wins(next,1),[right]].find(list => list.length);
      const lost = next.with(reply,-1), won = fours(next,reply,-1).length;
      assert(answers.includes(reply) && await g.board()===lost.join(),name+": Miś nie wykorzystał złego ruchu, zagrał "+reply%7);
      const key = won ? (reply===move-7 ? "danger" : "counterWin") : wins(lost,-1).length>1 ? "counterFork" : "counterBlock", said = g.said();
      spoken.add(key);
      assert(said===words[key] && await g.read("#say")===words[key],name+", zła kolumna "+move%7+": „"+said+"” zamiast „"+words[key]+"”");
      assert(await pulsing() && await g.page.evaluate(() => line.length)===(won ? 4 : 0),name+": nie widać skutku złego ruchu");

      // Dotknięcie planszy tylko cofa, także nad dobrą kolumną. Nad złą zostaje blady żeton.
      await g.drop(right);
      await g.wait(700);
      assert(await g.board()===start.join() && !await pulsing(),name+": pozycja nie wróciła");
      const mark = await above(move), clean = await above(right);
      assert(mark>40 && mark<130 && !clean,name+": brak śladu złego żetonu, krycie "+mark+" i "+clean);

      await g.drop(right);
      if (goal==="fork") {
        await g.wait(2300);
        const now = start.with(right,1).with(g.last("computer_move").i,-1);
        assert(await g.board()===now.join() && wins(now,1).length,name+": Miś zamknął obie drogi");
        await g.drop(wins(now,1)[0]);
      }
      await g.wait(900);
      const result = g.events.levels.at(-1);
      assert(result?.level===nr && result.success && result.mistakes===1 && !result.hints,name+": zły wynik "+JSON.stringify(result));
      if (nr!==numbers.at(-1)) await goNext(g.page,"#next");
    }
    assert(numbers.every(nr => g.saved().solved.includes(nr-1)),"Zapis zgubił zaliczenia: "+g.saved().solved);
    // Zapis miał już wszystko inne, więc po ostatniej brakującej zagadce czeka mecz, a nie powtarzanie starych.
    await goNext(g.page,"#next");
    assert(g.last("level_start").level===18,"Po ostatniej brakującej zagadce "+numbers.at(-1)+" otwiera się "+g.last("level_start").level+", nie mecz");
    await g.close();
  }

  // Dopisane plansze dotykiem: złe pole, potem dobre. Pułapki i żeton na żetonie mają dwa ruchy dziecka.
  async function added(numbers,size,lang) {
    const g = await open({lang,solved:ROUTE.filter(nr => !numbers.includes(nr)).map(nr => nr-1)},{size}), words = await g.page.evaluate(() => LINES[state.lang]);
    for (const nr of numbers) {
      const {goal,small,start,right} = levels.get(nr), name = "Zagadka "+nr, finish = small ? trio : wins;
      assert(g.last("level_start").level===nr && g.last("level_start").step===ROUTE.indexOf(nr)+1 && await g.board()===start.join(),name+": otwarta inna zagadka: "+JSON.stringify(g.last("level_start")));
      const wrong = (small ? range(0,8).filter(i => !start[i]) : free(start)).find(i => i!==right);
      await g.drop(wrong);
      await g.wait(2300);
      const easy = small && goal!=="fork";
      assert(!g.events.levels.some(level => level.level===nr) && await g.page.evaluate(() => retry)===!easy,name+": złe pole "+wrong+" zaliczyło zagadkę albo nie pokazało skutku");
      // W zadaniu na jeden ruch pionek sam spada. W pułapce trzeba cofnąć.
      if (!easy) { await g.drop(right); await g.wait(700); }
      assert(await g.board()===start.join(),name+": pozycja nie wróciła");
      await g.drop(right);
      if (!["win","block"].includes(goal)) {
        await g.wait(2300);
        const reply = g.last("computer_move").i, now = start.with(right,1).with(reply,-1), next = finish(now,1);
        assert(await g.board()===now.join() && next.length && (goal!=="stack" || next.join()===String(reply-7)),name+": po odpowiedzi Misia wygrywa "+next);
        const line = words[goal==="stack" ? "finishStack" : "finishFork"];
        assert(await g.read("#say")===line,name+": „"+await g.read("#say")+"” zamiast „"+line+"”");
        await g.drop(next[0]);
      }
      await g.wait(900);
      const result = g.events.levels.at(-1);
      assert(result?.level===nr && result.success && result.mistakes===1 && !result.hints,name+": zły wynik "+JSON.stringify(result));
      if (nr!==numbers.at(-1)) await goNext(g.page,"#next");
    }
    await g.close();
  }

  // Zapis z szesnastoma zagadkami otwiera pierwszą nową. Podpowiedzi pod 16 i 17 należą do meczów.
  async function old() {
    const save = {lang:"pl",mode:"large",index:15,courseSig:oldRoute,solved:range(0,15),hints:{4:2,15:1,16:2,17:1},hintsAtWin:{4:2},
      matches:{small:{strength:3,streak:1,wins:4,losses:2,draws:1},large:{strength:2,streak:0,wins:2,losses:0,draws:0}}};
    let g = await open(save);
    const counters = async () => [await g.read("#level"),await g.read("#hint"),await g.read("#score")].join(", ");
    assert(g.last("level_start").level===63 && await counters()==="3/"+ROUTE.length+", 💡2, ⭐ 16 / "+ROUTE.length,"Stary zapis otwiera: "+await counters());
    for (let n=0;n<3;n++) {
      await g.page.evaluate(() => finish(1));
      await goNext(g.page,"#next");
    }
    assert(g.last("level_start").level===19 && await counters()==="7/"+ROUTE.length+", 💡2, ⭐ 19 / "+ROUTE.length,"Po dopisanych małych planszach otwiera się: "+await counters());
    const {start,right} = levels.get(19);
    await falling(g,start);
    for (const left of ["💡1","💡0"]) {
      await g.press("#hint");
      assert(await g.page.evaluate(() => hint)===right && await g.board()===start.join() && await g.read("#hint")===left,"Żarówka nie wskazuje dobrej kolumny albo sama gra");
      await g.press("#reset");
      await falling(g,start);
    }
    const kept = g.saved();
    await g.close();
    g = await open(kept);
    assert(await g.read("#hint")==="💡0" && g.last("level_start").level===19,"Powrót do gry odnowił podpowiedzi: "+await counters());
    await falling(g,start);
    await g.drop(right);
    await g.wait(900);
    assert(g.events.levels.at(-1).success && g.events.levels.at(-1).hints===2,"Zły wynik po podpowiedziach: "+JSON.stringify(g.events.levels.at(-1)));
    for (const [mode,expected] of [["small","★ 3, 💡0, 4 : 2"],["large","★ 2, 💡1, 2 : 0"]]) {
      await g.press("#"+mode);
      assert(await counters()===expected,"Mecz „"+mode+"” po starym zapisie: "+await counters());
    }
    const {solved,hints,hintsAtWin,matches} = g.saved();
    assert(JSON.stringify([solved,hints,hintsAtWin,matches])===JSON.stringify([[...save.solved,62,63,64,18],{...save.hints,18:2},{...save.hintsAtWin,18:2},save.matches]),
      "Stary zapis stracił dane: "+JSON.stringify(g.saved()));
    await g.close();
  }

  // Gra bez ostatniej zagadki: każdy licznik ma sam zmaleć, a po nowej ostatniej ma przyjść mecz.
  async function shorter() {
    const cut = html.replace(/\n.*seed:"55241620465614".*/,""), total = ROUTE.length-1;
    assert(cut!==html,"Nie udało się wyjąć ostatniej zagadki");
    const g = await open({lang:"en",solved:ROUTE.slice(0,-2).map(nr => nr-1)},{html:cut});
    const counters = [await g.read("#level"),await g.read("#score")];
    await g.press("#help");
    counters.push((await g.read("#legend button")).match(/\d+\/\d+/)[0]);
    await g.press("#play");
    await g.page.evaluate(() => finish(1));
    counters.push(...Object.values(g.events.progress.at(-1)));
    await goNext(g.page,"#next");
    counters.push(g.last("level_start").level);
    const expected = [total+"/"+total,"⭐ "+(total-1)+" / "+total,"1/"+total,total,true,18];
    assert(counters.join()===expected.join(),"Liczba plansz jest wpisana na sztywno: "+counters.join(", ")+" zamiast "+expected.join(", "));
    await g.close();
  }

  // Powtórka po błędzie cofa o dwa kroki trasy, nie o dwa numery, i oddaje dziecku jego miejsce.
  async function review() {
    const g = await open({lang:"pl",solved:ROUTE.slice(0,7).map(nr => nr-1)},{luck:.1}), {start,right} = levels.get(20);
    await g.drop(free(start).find(i => i!==right));
    await g.wait(2300);
    await g.drop(right);
    await g.wait(700);
    await g.drop(right);
    await g.wait(900);
    const opened = [];
    for (let n=0;n<2;n++) {
      await goNext(g.page,"#next");
      opened.push(g.last("level_start").level);
      await g.page.evaluate(() => finish(1));
    }
    assert(opened.join()==="65,21","Po błędzie na zagadce 20 otwierają się "+opened.join(" i ")+" zamiast 65 i 21");
    await g.close();
  }

  // Lista plansz: cała trasa w rozdziałach, wszystko da się dotknąć i przewinąć palcem.
  async function list(size) {
    const g = await open({lang:"pl",solved:ROUTE.slice(0,19).map(nr => nr-1)},{size}), name = "Lista "+size.join("×")+": ";
    await g.press("#level");
    const {buttons,titles,area,close} = await g.page.evaluate(() => {
      const box = el => { const {x,y,right,bottom} = el.getBoundingClientRect(); return {x,y,right,bottom}; };
      return {
        buttons:[...document.querySelectorAll("#levels button")].map(el => ({...box(el),text:el.innerText,cut:el.scrollWidth>el.clientWidth || el.scrollHeight>el.clientHeight,
          solved:el.classList.contains("solved"),current:el.classList.contains("current")})),
        titles:[...$("levels").children].filter(el => el.tagName!=="BUTTON").map(el => el.textContent.trim()),
        area:box($("levels")),
        close:(({x,y,right,bottom}) => document.elementFromPoint((x+right)/2,(y+bottom)/2)===$("close") && bottom<=innerHeight)(box($("close")))
      };
    });
    assert(buttons.map(btn => parseInt(btn.text)).join()===range(1,ROUTE.length).join(),name+"numery "+buttons.map(btn => btn.text).join(" "));
    assert(titles.length===7 && titles.every(Boolean),name+"rozdziały: "+titles.join(", "));
    const bad = buttons.find((btn,i) => {
      const next = buttons[i+1];
      return btn.right-btn.x<44 || btn.bottom-btn.y<44 || btn.cut || btn.x<area.x || btn.right>area.right+.5 || next && next.y<btn.bottom && next.x<btn.right;
    });
    assert(!bad,name+"przycisk za mały, ucięty albo zasłonięty: "+JSON.stringify(bad));
    assert(buttons.every((btn,k) => btn.solved===(k<19)) && buttons.filter(btn => btn.current).length===1 && buttons[19].current,name+"złe zaznaczenia");
    assert(buttons[19].y>=area.y && buttons[19].bottom<=area.bottom && close,name+"nie widać bieżącej zagadki albo powrotu");
    const middle = [(area.x+area.right)/2,(area.y+area.bottom)/2], from = await g.page.evaluate(() => $("levels").scrollTop);
    await g.finger("touchStart",middle);
    for (const dy of [20,50,90]) await g.finger("touchMove",[middle[0],middle[1]-dy]);
    await g.finger("touchEnd");
    await g.page.waitForFunction(top => $("levels").scrollTop>top+40,from).catch(() => assert(false,name+"nie da się przewinąć palcem"));
    // Zagadka 51 ma na trasie zupełnie inny krok niż numer.
    const step = ROUTE.indexOf(51);
    await g.page.evaluate(k => document.querySelectorAll("#levels button")[k].scrollIntoView({block:"center",behavior:"instant"}),step);
    await g.press("#levels button >> nth="+step);
    assert(g.last("level_pick").level===51 && g.last("level_start").level===51 && await g.read("#level")===(step+1)+"/"+ROUTE.length,name+"otwarta zła zagadka");
    await g.close();
  }

  // Raport ma pokazać wszystkie braki, ale gra się dopiero zagadki, które przeszły sprawdzenie.
  const problems = [], note = error => problems.push(String(error.message).split("\n")[0]);
  await data().catch(note);
  const parts = [route,old,shorter,...[[411,840],[360,740],[840,385]].map(size => () => list(size))];
  if (!problems.length) parts.unshift(() => play(range(19,28),[411,840],"pl"),() => play(range(29,38),[360,740],"en"),
    () => play(CHOICE,[840,385],"pl"),() => play(TRAPS,[411,840],"en"),() => added(MINIS,[360,740],"pl"),() => added(STACKS,[840,385],"en"),review);
  await Promise.all(Array.from({length:4},async () => {
    for (let part; (part = parts.shift());) await part().catch(note);
  }));
  await Promise.all(contexts.map(ctx => ctx.close()));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  assert(["counterWin","counterBlock"].every(key => spoken.has(key)),"Nie padły odpowiedzi na złe ruchy: "+[...spoken]);
  return (FRESH.length+MINIS.length+STACKS.length)+" zagadek dotykiem, "+Object.entries(hits).map(([bot,row]) => bot+" "+Object.values(row).join("/")).join(", ");
}
