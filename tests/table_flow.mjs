// „Zmień Regułę i Rytm”, rozdział „Tabelka”: wszystkie plansze prawdziwym dotykiem, ślad po sprawdzeniu, kosz,
// dzwonek, żarówka, stare zapisy i gracze, którzy patrzą tylko na jedną cechę.
import fs from "node:fs";
import vm from "node:vm";

const BOARDS = new URL("../kids-library/games/zmien-regule/boards.js", import.meta.url);
const SIZES = [[411,840],[360,740],[840,385]];
const RULES = Array.from({length:15},(_,i) => i+1), FIRST = 17;

// --- Niezależny model: zna tylko zapis planszy, a zakryte tabliczki odgaduje z tego, co widać ---
const traits = (text,isCard) => {
  const find = letters => [...text].find(ch => letters.includes(ch)) || "";
  return [find("RBYG"),find("sctq"),find("123") || (isCard ? "1" : "")];
};
const fits = (plate,card) => plate.every((x,k) => !x || x===card[k]);
const clash = (a,b) => a.some((x,k) => x && b[k] && x!==b[k]);
const SINGLE = ["RBYG","sctq","123"].flatMap((letters,k) => [...letters].map(x => ["","",""].with(k,x)));
const PAIRS = SINGLE.flatMap(a => SINGLE.filter(b => a.findIndex(Boolean)<b.findIndex(Boolean)).map(b => a.map((x,k) => x || b[k])));

function readBoard([goal,text],i) {
  const [rows,cols,grid,belt,bin] = text.split("|").map(part => part.trim());
  const lying = grid.split(" / ").flatMap((row,r) => row.split(" ").flatMap((code,c) => code==="." ? [] : [[code,r+","+c]]));
  const board = {nr:FIRST+i,goal,text,rows:rows.split(" "),cols:cols.split(" "),lying,belts:belt.split(" / ").map(x => x.split(" ")),bin:!!bin};
  board.cells = board.rows.flatMap((_,r) => board.cols.map((_,c) => r+","+c));
  board.free = board.cells.filter(cell => !lying.some(([,at]) => at===cell));
  board.spare = !bin && board.belts[0].length>board.free.length; // więcej kart niż pól: część jest niepotrzebna
  const plans = new Map();
  for (const rows of axis(board,board.rows,0)) for (const cols of axis(board,board.cols,1)) {
    const plan = layout(board,rows,cols);
    if (plan) plans.set(JSON.stringify(plan),{plan,rows,cols});
  }
  return {...board,count:plans.size,...plans.values().next().value};
}
function axis({lying,rows,cols},plates,side) {
  const wide = [...rows,...cols].some(p => p[0]!=="?" && traits(p).filter(Boolean).length>1);
  return plates.reduce((sets,plate,i) => {
    const near = lying.filter(([,at]) => at.split(",")[side]==i).map(([code]) => traits(code,true));
    const words = plate[0]!=="?" ? [traits(plate)] : [...SINGLE,...(wide ? PAIRS : [])].filter(w => near.every(card => fits(w,card)));
    return sets.flatMap(set => words.filter(w => set.every(v => clash(v,w))).map(w => [...set,w]));
  },[[]]);
}
const spotIn = (rows,cols,code) => {
  const card = traits(code,true), r = rows.findIndex(p => fits(p,card)), c = cols.findIndex(p => fits(p,card));
  return r<0 || c<0 ? "bin" : r+","+c;
};
// Układ po każdym sprawdzeniu: [karta, pole]. `null`, gdy przy tym odczytaniu zadania nie da się skończyć.
function layout({spare,lying,belts,bin,free},rows,cols) {
  const first = belts[0].map(code => [code,spotIn(rows,cols,code)]);
  if (spare) {
    const fills = free.map(cell => first.filter(([,at]) => at===cell));
    return fills.every(x => x.length) ? [fills.flat()] : null;
  }
  const legal = placed => (bin || placed.every(([,at]) => at!=="bin")) && new Set(placed.map(([code,at]) => at==="bin" ? code : at)).size===placed.length;
  if (!legal([...lying,...first])) return null;
  if (!belts[1]) return [first];
  const second = [...lying,...first].filter(([,at]) => at!=="bin").map(([code]) => code).concat(belts[1]).map(code => [code,spotIn(cols,rows,code)]);
  return legal(second) ? [first,second] : null;
}

// Gracz, który patrzy na jedną cechę (0 kolor, 1 kształt, 2 liczba) albo na żadną. Z `scan` kładzie po kolei, bez losowania.
function blindWins(board,feature,random,scan) {
  let {rows,cols} = board, lying = new Map(board.lying.map(([code,at]) => [at,code]));
  const near = (code,cell) => {
    const [r,c] = cell.split(","), k = feature, want = rows[r][k] || cols[c][k];
    return k===undefined || !want || want===traits(code,true)[k];
  };
  const take = list => list.splice(scan ? 0 : random(list.length),1)[0];
  for (const [stage,belt] of board.belts.entries()) {
    const cards = [...belt];
    if (stage) {
      [rows,cols] = [cols,rows];
      if (feature!==undefined) for (const [at,code] of lying) if (!near(code,at)) { lying.delete(at); cards.unshift(code); }
    }
    let free = board.cells.filter(cell => !lying.has(cell));
    if (scan==="columns") free.sort((a,b) => a[2]-b[2] || a[0]-b[0]);
    if (scan==="back") free.reverse();
    if (board.spare) {
      for (const cell of free) {
        const pool = cards.filter(code => near(code,cell)), code = take(pool.length ? pool : [...cards]);
        cards.splice(cards.indexOf(code),1);
        if (spotIn(rows,cols,code)!==cell) return false;
      }
      return true;
    }
    for (const code of cards) {
      const pool = free.filter(cell => near(code,cell));
      if (board.bin && (feature===undefined && !scan || !pool.length)) pool.push("bin");
      const cell = take(pool.length ? pool : [...free]);
      if (cell!==spotIn(rows,cols,code)) return false;
      free = free.filter(x => x!==cell);
      if (cell!=="bin") lying.set(cell,code);
    }
    if (stage && [...lying].some(([at,code]) => spotIn(rows,cols,code)!==at)) return false;
  }
  return true;
}
function boardsAreSound(boards,assert) {
  assert(boards.length===32,"Rozdział ma mieć 32 plansze, a ma "+boards.length);
  assert(new Set(boards.map(b => b.text)).size===32,"Dwie plansze są takie same");
  let seed = 11;
  const random = n => { seed = Math.imul(seed^seed>>>13,1597334677)+0x6d2b79f5|0; return ((seed^seed>>>16)>>>0)%n; };
  for (const b of boards) {
    assert(b.count===1,"Plansza "+b.nr+" ma "+b.count+" różnych rozwiązań zgodnych z tym, co widać");
    assert(!b.spare || b.plan[0].length===b.free.length,"Plansza "+b.nr+": na jeden brak pasują dwie karty");
    if (b.nr<21) continue; // rozgrzewka bez oceny
    for (const [feature,name] of [[undefined,"na chybił trafił"],[0,"tylko kolor"],[1,"tylko kształt"],[2,"tylko liczba"]]) {
      let lucky = 0;
      for (let game=0;game<400;game++) lucky += blindWins(b,feature,random);
      assert(lucky<=32,"Plansza "+b.nr+": gracz „"+name+"” trafia od razu "+lucky+" razy na 400");
      for (const scan of ["rows","columns","back"]) assert(!blindWins(b,feature,random,scan),"Plansza "+b.nr+" ulega układaniu po kolei: "+name+", "+scan);
    }
  }
}

export async function tableFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry stoi i rusza tylko na życzenie, a palec i rysowanie są prawdziwe.
  async function open(size,save) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(save)};
    page.setDefaultTimeout(10_000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000); // zegar rusza od razu, więc chwila zatrzymania ma duży zapas
    await page.goto("https://kids.local/zmien-regule/index.html",{waitUntil:"load"});
    await startGame(page);
    await page.evaluate(() => { window.heard = 0; const play = sound; sound = (...x) => { heard++; return play(...x); }; });
    const cdp = await ctx.newCDPSession(page), wait = ms => page.clock.runFor(ms);
    const send = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    // Co widać na planszy: karty, pola i kosz we współrzędnych ekranu.
    const look = () => page.evaluate(() => {
      const {left,top} = canvas.getBoundingClientRect(), spot = ({x,y}) => [x+left,y+top];
      return {
        cards:Object.fromEntries(table.cards.map(card => [card.code,{at:card.at==="bin" ? "bin" : card.at?.join(),loose:card.loose,fixed:!!card.fixed,xy:spot(card),k:card.k}])),
        cells:Object.fromEntries(table.rows.flatMap((_,r) => table.cols.map((_,c) => [r+","+c,spot(fieldSpot([r,c]))]))),
        plates:Object.fromEntries([...table.rows.map((p,i) => ["r"+i,spot(p)]),...table.cols.map((p,i) => ["c"+i,spot(p)])]),
        bin:view.bin && spot({x:view.bin.x+view.bin.w/2,y:view.bin.y+view.bin.h/2}), s:view.s,
        lit:[...table.rows.map((p,i) => ["r"+i,p]),...table.cols.map((p,i) => ["c"+i,p])].filter(([,p]) => p.glow>.6).map(([name]) => name).join()
      };
    });
    async function tap([x,y]) { await send("touchStart",[x,y]); await send("touchEnd"); await wait(40); }
    async function press(selector) {
      const button = page.locator(selector), box = await button.boundingBox();
      // Wciśnięty przycisk jest przez chwilę mniejszy.
      assert(box && await button.evaluate(b => Math.min(b.offsetWidth,b.offsetHeight))>=44,"Za mały albo ukryty przycisk "+selector);
      await tap([box.x+box.width/2,box.y+box.height/2]);
    }
    // Dotknięcie karty i pola, a przy `drag` przeciągnięcie. Karta w ręce wystaje nad palec.
    async function put(code,cell,drag) {
      const now = await look(), from = now.cards[code].xy, to = cell==="bin" ? now.bin : now.cells[cell];
      if (!drag) { await tap(from); await tap(to); }
      else {
        await send("touchStart",from);
        for (const t of [.3,.7,1]) { await send("touchMove",[from[0]+(to[0]-from[0])*t,from[1]+(to[1]+20-from[1])*t]); await wait(20); }
        await send("touchEnd");
      }
      await wait(260);
    }
    const act = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
    async function solve(board,drag) {
      for (const [stage,plan] of board.plan.entries()) {
        for (const [code,cell] of plan) if ((await look()).cards[code].at!==cell) await put(code,cell,drag);
        assert(await page.locator("#action.ready").count()===1,"Plansza "+board.nr+": haczyk nie zapalił się po ułożeniu kart");
        await press("#action");
        await wait(stage<board.plan.length-1 ? 3200 : 2400);
      }
    }
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,stateBox,look,tap,press,put,solve,wait,act,clean,heard:() => page.evaluate(() => heard),
      level:() => page.evaluate(() => state.level), saved:() => JSON.parse(stateBox.raw),
      go:nr => page.evaluate(n => dialog ? closeModal(n) : start(n),nr), close:() => ctx.close()};
  }

  // Zapis sprzed rozdziału: warsztat jest pod 16, a najniższym brakiem staje się pierwsza tabelka.
  async function chapter() {
    const old = {level:16,lang:"pl",done:RULES,hints:{3:1,9:2},hintsAtWin:{3:1}};
    const g = await open(SIZES[0],old), {page} = g;
    try {
      await g.press("#lvlLabel");
      const list = () => page.locator("#options button").allTextContents();
      if (await page.locator("#tablesTab").count()) await g.press("#tablesTab");
      assert((await list()).some(x => x.includes("17")),"Na liście nie ma planszy 17, są: "+(await list()).join(" "));
      assert((await list()).length===32,"Rozdział „Tabelka” nie ma 32 plansz na liście");
      await g.press("#rulesTab");
      assert((await list()).length===16 && (await list())[15].includes("16"),"Pierwszy rozdział zmienił plansze 1–16");
      await g.press("#play");
      assert(await g.level()===17 && (await page.textContent("#lvlLabel")).includes("17/48"),"Stary zapis nie prowadzi do planszy 17");
      const now = g.saved();
      assert(now.done.join()===RULES.join() && now.hints[3]===1 && now.hints[9]===2 && now.hintsAtWin[3]===1,"Stary zapis zgubił zaliczenia albo zużyte podpowiedzi");
      g.clean();
    } finally {
      await g.close();
    }
  }
  await chapter();
  const {LESSONS} = vm.runInNewContext(fs.readFileSync(BOARDS,"utf8")+";({LESSONS})");
  const boards = Object.entries(LESSONS).flatMap(([goal,list]) => list.map(text => [goal,text])).map(readBoard);
  boardsAreSound(boards,assert);
  const board = nr => boards[nr-FIRST];
  const ready = nr => ({level:nr,lang:"pl",done:[...RULES,...boards.map(b => b.nr).filter(n => n<nr)]});

  // Zapis z zaliczonym wszystkim przed planszą otwiera właśnie ją.
  async function openAt(size,nr) {
    const g = await open(size,ready(nr));
    assert(await g.level()===nr,"Zapis z planszami sprzed "+nr+" otworzył "+await g.level());
    return g;
  }

  // Wszystkie plansze: rozwiązanie z modelu, palcem, w trzech rozmiarach. Co druga przeciąganiem.
  async function route(size,part) {
    const g = await open(size,{...ready(part[0].nr),lang:size[0]===840 ? "en" : "pl"}), {events,page} = g;
    try {
      // Miejsce dla palca na wszystkich planszach. Po dzwonku na taśmę może wrócić każda karta.
      const rooms = await page.evaluate(slots => TABLES.map((_,i) => {
        start(FIRST_TABLE+i);
        const {x,y,w,h,s} = view, belt = Array.from({length:slots[i]},(_,slot) => spotOf({slot}));
        return {s,W,H,frame:{x:x+w/2,y:y+h/2,w,h},belt,rest:[...table.rows,...table.cols].map(plateSpot).concat(table.rows.flatMap((_,r) => table.cols.map((_,c) => fieldSpot([r,c]))))};
      }),boards.map(b => b.belts.flat().length+(b.belts[1] ? b.lying.length : 0)));
      for (const [i,{s,W,H,frame,belt,rest}] of rooms.entries()) {
        const at = "Plansza "+boards[i].nr+" na "+size+": ", k = belt[0].k;
        assert(s>=52 && k>=52,at+"za małe pole ("+s.toFixed(1)+") albo karta ("+k.toFixed(1)+")");
        assert(belt.every(a => a.x-k/2>=0 && a.x+k/2<=W && a.y+k/2<=H && (Math.abs(a.x-frame.x)>=(frame.w+k)/2 || Math.abs(a.y-frame.y)>=(frame.h+k)/2)),
          at+"karta z taśmy wystaje poza ekran albo leży na tabelce");
        assert(belt.every((a,j) => belt.every((b,l) => j===l || Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))>=52)),at+"karty leżą za ciasno dla palca");
        assert(rest.every(({x,y}) => x>0 && x+s/2<=W && y>0 && y+s/2<=H),at+"pole albo tabliczka poza ekranem");
      }
      for (const b of part) {
        await g.go(b.nr);
        await g.wait(900);
        const start = g.act("level_start").at(-1), before = events.levels.length;
        assert(start.level===b.nr && start.scored===b.nr>20 && !!start.practice===b.nr<21,"Zły opis planszy "+b.nr+": "+JSON.stringify(start));
        if (b.nr===FIRST) await g.wait(4500);
        await g.solve(b,b.nr%2);
        const result = events.levels.at(-1);
        assert(events.levels.length===before+1 && result.success && result.level===b.nr && !result.mistakes && !result.hints,
          "Plansza "+b.nr+" na "+size+" nie przyjęła rozwiązania: "+JSON.stringify(result)+" "+b.text);
        assert(g.saved().done.includes(b.nr),"Plansza "+b.nr+" nie zapisała zaliczenia");
      }
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Pierwsza tabelka pokazuje zasadę bez słów: karta podskakuje, świeci jej wiersz, potem kolumna, i wpada tam, gdzie się spotkały.
  async function meeting() {
    const g = await open(SIZES[1],{level:4,lang:"pl",done:[1,2,3]}), {page,events} = g;
    try {
      assert(await g.level()===4,"Zapis z trzema zaliczeniami powinien otworzyć planszę 4");
      await page.evaluate(() => win());
      await goNext(page,"#play");
      assert(await g.level()===FIRST,"Po planszy 4 „Dalej” nie prowadzi do pierwszej tabelki");
      const goal = await page.evaluate(() => LINES.pl[TABLES[0].goal]);
      assert(events.speaks.at(-1).text===goal,"Tabelka nie podała celu: "+events.speaks.at(-1).text);
      const seen = [], first = board(FIRST).belts[0][0], where = new Map(board(FIRST).plan[0]).get(first);
      for (let t=0;t<34;t++) {
        await g.wait(100);
        const {lit,cards} = await g.look(), now = (lit || "-")+(cards[first].at ? "!" : "");
        if (now!==seen.at(-1)) seen.push(now);
      }
      const [r,c] = where.split(",");
      assert(seen.join(" ").includes("r"+r+" r"+r+",c"+c+" r"+r+",c"+c+"!"),"Pokaz ma zapalić wiersz, potem kolumnę, a potem położyć kartę: "+seen.join(" "));
      let now = await g.look();
      assert(now.cards[first].at===where && now.cards[first].fixed && Object.values(now.cards).filter(card => card.at).length===1,"Pokaz ma położyć jedną kartę");
      assert(events.speaks.at(-1).text===goal,"Pokaz ma obyć się bez dodatkowych słów");
      // Dotknięcie w trakcie pokazu od razu go kończy i bierze kartę.
      await g.press("#resetBtn");
      await g.wait(1500);
      const [code,cell] = board(FIRST).plan[0].find(([code]) => code!==first);
      await g.put(code,cell);
      now = await g.look();
      assert(now.cards[first].fixed && now.cards[code].at===cell,"Dotknięcie w trakcie pokazu przepadło");
      // Żarówka też kończy pokaz i świeci już na wiersz następnej karty.
      await g.press("#resetBtn");
      await g.wait(1500);
      await g.press("#hintBtn");
      await g.wait(500);
      now = await g.look();
      const second = new Map(board(FIRST).plan[0]).get(board(FIRST).belts[0][1]);
      assert(now.cards[first].fixed && now.lit==="r"+second[0],"Żarówka w trakcie pokazu świeci na „"+now.lit+"” zamiast na wiersz "+second[0]);
      await g.solve(board(FIRST));
      assert(events.levels.at(-1).level===FIRST && events.levels.at(-1).success,"Pierwsza tabelka nie zaliczyła się po pokazie");
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Ocena dopiero po haczyku. Karta z jedną dobrą cechą zostaje w pół drogi wzdłuż dobrego wiersza albo kolumny.
  async function trace() {
    const b = boards.find(b => b.nr>20 && b.plan.length===1 && !b.bin && !b.spare && b.plan[0].length>=5), {nr} = b;
    const g = await openAt(SIZES[0],nr), {page,events} = g;
    try {
      await g.wait(900);
      const plan = b.plan[0], good = new Map(plan), spare = () => g.look().then(({cards}) => b.free.filter(cell => !Object.values(cards).some(card => card.at===cell)));
      // Za wczesny haczyk nie ocenia: słychać go, a czekające karty podskakują.
      await g.put(...plan[0]);
      const talk = events.speaks.length, heard = await g.heard();
      await g.press("#action");
      assert(!g.act("check").length && !events.levels.length && await g.heard()>heard,"Za wczesny haczyk ocenił planszę albo milczał");
      // Trzy karty źle: jedna w dobrym wierszu, jedna w dobrej kolumnie, jedna całkiem obok.
      const wrong = [], used = new Set([good.get(plan[0][0])]);
      for (const [name,near] of [["row",(a,z) => a[0]===z[0] && a[2]!==z[2]],["col",(a,z) => a[0]!==z[0] && a[2]===z[2]],["",(a,z) => a[0]!==z[0] && a[2]!==z[2]]]) {
        const pair = plan.slice(1).filter(([code]) => !wrong.some(x => x[0]===code))
          .flatMap(([code,at]) => b.free.filter(cell => !used.has(cell) && near(cell,at)).map(cell => [code,cell,name]))[0];
        wrong.push(pair);
        used.add(pair[1]);
        await g.put(pair[0],pair[1]);
      }
      for (const [code] of plan) if (!(await g.look()).cards[code].at) await g.put(code,(await spare()).find(cell => good.get(code)===cell) ?? (await spare())[0]);
      const before = await g.look(), misses = plan.filter(([code,at]) => before.cards[code].at!==at).length;
      assert(!Object.values(before.cards).some(card => card.loose),"Układanie zdradza błąd przed haczykiem");
      await g.press("#action");
      await g.wait(2200);
      const after = await g.look();
      for (const [code,cell,name] of wrong) {
        const {at,loose,xy} = after.cards[code], [x,y] = after.cells[cell];
        assert((loose || "")===name,"Karta "+code+" na "+cell+": ślad „"+loose+"” zamiast „"+name+"”");
        if (name) assert(Math.abs(xy[0]-x-(name==="row" ? after.s/2 : 0))<2 && Math.abs(xy[1]-y-(name==="col" ? after.s/2 : 0))<2,"Karta "+code+" nie wysunęła się w pół drogi");
        else assert(!at,"Karta bez dobrej cechy nie wróciła na taśmę");
      }
      assert(plan.every(([code,at]) => before.cards[code].at!==at || after.cards[code].fixed),"Dobra karta nie została na miejscu");
      let result = events.levels.at(-1);
      assert(events.levels.length===1 && !result.success && result.mistakes===misses+1,"Nieudane sprawdzenie: "+JSON.stringify(result)+" przy "+misses+" złych kartach");
      assert(events.speaks.length===talk,"Lektor komentuje nieudaną próbę: "+events.speaks.at(-1).text);
      // Nowa karta na polu, z którego wysunął się ślad, odsyła go na taśmę. Potem poprawka i wygrana.
      await g.solve(b,true);
      result = events.levels.at(-1);
      assert(events.levels.length===2 && result.success && result.mistakes===misses+1,"Poprawiona tabelka: "+JSON.stringify(result));
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Żarówka świeci na wiersz, potem na kolumnę jednej karty, a kładzie ją dziecko. Dwie sztuki na planszę, na zawsze.
  async function bulb() {
    const b = boards.find(b => b.nr>20 && b.bin), {nr} = b;
    let g = await openAt(SIZES[0],nr);
    try {
      await g.wait(900);
      const [[code,cell]] = b.plan[0].filter(([,at]) => at!=="bin"), [r,c] = cell.split(",");
      await g.tap((await g.look()).cards[code].xy); // wybrana karta dostaje podpowiedź
      await g.press("#hintBtn");
      await g.wait(500);
      assert((await g.look()).lit==="r"+r,"Pierwsza podpowiedź ma zapalić tylko wiersz "+r+": "+(await g.look()).lit);
      await g.press("#hintBtn");
      await g.wait(500);
      let now = await g.look();
      assert(now.lit==="r"+r+",c"+c && !now.cards[code].at,"Druga podpowiedź ma dodać kolumnę "+c+" i nie ruszać karty: "+now.lit);
      await g.press("#hintBtn");
      assert(g.act("hint").length===2 && g.act("hint_blocked").length===1,"Trzecia podpowiedź nie została zatrzymana");
      await g.press("#resetBtn");
      assert(await g.page.textContent("#hintBtn")==="💡0" && g.saved().hints[nr]===2,"Reset oddał podpowiedzi");
      g.clean();
      const {stateBox} = g;
      await g.close();
      g = await open(SIZES[2],JSON.parse(stateBox.raw));
      assert(await g.level()===nr && await g.page.textContent("#hintBtn")==="💡0","Ponowne wejście oddało podpowiedzi albo zgubiło planszę");

      // Kosz: karta, która ma swoje pole, wraca z niego na taśmę, a zbędna z regału wysuwa się w pół drogi.
      await g.wait(900);
      const odd = b.plan[0].find(([,at]) => at==="bin")[0], half = b.free.find(at => fits(b.rows[at[0]],traits(odd,true)) || fits(b.cols[at[2]],traits(odd,true)));
      const [lost] = b.plan[0].find(([,at]) => at===half) ?? b.plan[0].find(([,at]) => at!=="bin");
      for (const [card,at] of b.plan[0]) await g.put(card,card===lost ? "bin" : card===odd ? half : at,true);
      await g.press("#action");
      await g.wait(2200);
      now = await g.look();
      assert(!now.cards[lost].at,"Karta, która ma swoje pole, została w koszu");
      assert(now.cards[odd].at===half && now.cards[odd].loose,"Zbędna karta nie wysunęła się w pół drogi: "+JSON.stringify(now.cards[odd]));
      // Obrót ekranu niczego nie przestawia.
      const places = cards => JSON.stringify(Object.entries(cards).map(([name,{at,loose,fixed}]) => [name,at,loose,fixed]));
      await g.page.setViewportSize({width:SIZES[1][0],height:SIZES[1][1]});
      await g.wait(400);
      const turned = (await g.look()).cards, [x,y] = turned[odd].xy;
      assert(places(turned)===places(now.cards),"Obrót ekranu przestawił karty");
      // Mała wysunięta karta ma dla palca 52 px, więc łapie się ją także tuż obok brzegu.
      await g.tap([x+25,y]);
      await g.tap((await g.look()).bin);
      await g.wait(260);
      assert((await g.look()).cards[odd].at==="bin","Dotknięcie przy brzegu nie złapało wysuniętej karty");
      await g.solve(b);
      const result = g.events.levels.at(-1);
      assert(result.success && result.hints===2 && result.mistakes>=2,"Wygrana po podpowiedziach i pomyłkach: "+JSON.stringify(result));
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Dzwonek zamienia tabliczki. Karty zostają tam, gdzie leżały, i trzeba je przełożyć.
  async function bell() {
    const b = boards.find(b => b.plan.length===2 && b.lying.length>1), {nr} = b, g = await openAt(SIZES[2],nr);
    try {
      await g.wait(900);
      const signs = () => g.page.evaluate(() => [table.rows,table.cols].map(list => list.map(p => [p.color,p.shape,p.count].join()).join(" ")));
      const [rows,cols] = await signs();
      // Tabliczka świeci razem ze swoim rzędem, pole i karta z klamrami pokazują obie swoje, a dzwonek dzwoni na próbę.
      const {plates,cells} = await g.look(), field = b.free[0], [,fixed] = b.lying[0], pair = cell => "r"+cell[0]+",c"+cell[2];
      const corner = [plates.r0[0],plates.c0[1]];
      for (const [xy,lit] of [...Object.entries(plates).map(([name,xy]) => [xy,name]),[cells[field],pair(field)],[cells[fixed],pair(fixed)],[corner,""]]) {
        const heard = await g.heard();
        await g.tap(xy);
        await g.wait(250);
        assert((await g.look()).lit===lit && await g.heard()>heard,"Dotknięcie „"+(lit || "dzwonek")+"” świeci „"+(await g.look()).lit+"”, dźwięków: "+(await g.heard()-heard));
        await g.wait(900);
      }
      assert(!g.act("rule_change").length && !g.act("place").length,"Dotknięcie tabliczki albo dzwonka zmieniło planszę");
      // Karta w ręce zostaje w niej, gdy dziecko najpierw dotknie tabliczki.
      const [[inHand,home]] = b.plan[0];
      await g.tap((await g.look()).cards[inHand].xy);
      await g.tap(plates["r"+home[0]]);
      await g.wait(250);
      await g.tap(cells[home]);
      await g.wait(260);
      assert((await g.look()).cards[inHand].at===home,"Dotknięcie tabliczki wypuściło wybraną kartę");
      for (const [code,cell] of b.plan[0].slice(1)) await g.put(code,cell);
      await g.press("#action");
      await g.wait(3200);
      assert((await signs()).join("|")===cols+"|"+rows,"Po dzwonku tabliczki nie zamieniły się miejscami");
      assert(!g.events.levels.length && g.act("rule_change").length===1,"Dzwonek zaliczył planszę w połowie");
      const {cards} = await g.look();
      assert(b.belts[1].every(code => cards[code] && !cards[code].at) && Object.values(cards).every(card => !card.fixed),"Po dzwonku brakuje nowych kart albo klamry trzymają stare");
      // Stary układ z dołożonymi kartami nie przechodzi. Trzecie nieudane sprawdzenie pokazuje wyjście: pulsuje lista plansz.
      for (let n=1;n<=3;n++) {
        for (const [code,cell] of b.plan[1]) {
          const {cards} = await g.look(), taken = Object.values(cards).filter(card => !card.loose).map(card => card.at);
          if (!cards[code].at || cards[code].loose) await g.put(code,b.cells.find(at => at!==cell && !taken.includes(at)));
        }
        await g.press("#action");
        await g.wait(2600);
        assert(g.events.levels.length===n && !g.events.levels[n-1].success,"Zły układ po dzwonku przeszedł: "+JSON.stringify(g.events.levels.at(-1)));
        assert(await g.page.locator("#lvlLabel[data-kids-exit]").count()===Number(n===3),"Wyjście z planszy po "+n+" nieudanym sprawdzeniu");
      }
      await g.press("#lvlLabel");
      assert((await g.page.textContent("#options .current")).includes(nr),"Lista plansz nie otwiera się na tabelkach");
      await g.press("#play");
      await g.solve({...b,plan:b.plan.slice(1)});
      assert(g.events.levels.at(-1).success,"Po przełożeniu kart plansza się nie zaliczyła");
      g.clean();
    } finally {
      await g.close();
    }
  }

  // Trasa przeplata tabelki ze starymi planszami, a stare zapisy zostają u siebie.
  async function saves() {
    const eight = {level:9,lang:"pl",done:RULES.slice(0,8),hints:{3:1,9:2},hintsAtWin:{3:1}};
    let g = await open(SIZES[0],eight);
    try {
      assert(await g.level()===9 && await g.page.textContent("#hintBtn")==="💡0","Zapis z planszą 9 otworzył inną albo oddał podpowiedzi");
      await g.page.evaluate(() => win());
      await goNext(g.page,"#play");
      assert(await g.level()===FIRST,"Po starej planszy tabelki nie zaczynają się od pierwszej");
      const order = await g.page.evaluate(() => {
        const list = [];
        state.done = [];
        for (let n=1;n!==16 && list.length<60;n=after(n)) { list.push(n); state.done.push(n); }
        return list;
      });
      const tables = order.filter(n => n>16), rules = order.filter(n => n<16);
      assert(order.length===47 && tables.join()===boards.map(b => b.nr).join() && rules.join()===RULES.join(),"Trasa gubi albo miesza plansze: "+order);
      assert(order.slice(0,8).join()==="1,2,3,4,17,18,19,5","Tabelki nie wchodzą po planszy 4: "+order);
      const runs = order.join(" ").replace(/\b\d\b|\b1[0-5]\b/g,"-").split("-").map(x => x.trim().split(" ").filter(Boolean).length);
      assert(Math.max(...runs)<=3,"Więcej niż trzy tabelki pod rząd: "+order);
      g.clean();
      await g.close();
      // Komplet zaliczeń niczego nie otwiera od nowa.
      g = await open(SIZES[0],{level:30,lang:"en",done:[...RULES,...boards.map(b => b.nr)],hints:{30:1}});
      assert(await g.level()===30 && await g.page.textContent("#hintBtn")==="💡1","Pełny zapis nie otworzył swojej planszy");
      assert(g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.en[TABLES[13].goal]),"Angielska tabelka nie mówi po angielsku");
      g.clean();
    } finally {
      await g.close();
    }
  }

  await Promise.all([...SIZES.map((size,i) => route(size,boards.filter((_,k) => k%3===i))),meeting().then(trace),bulb().then(bell).then(saves)]);
}
