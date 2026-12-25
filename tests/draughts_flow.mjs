// Warcaby od pierwszego skosu do przynęty: jedna nowa rzecz na rozdział. Ruchy, obronę niebieskich i szanse graczy
// na ślepo liczy osobny model. Całą trasę, kropki, przymus bicia, nieudaną próbę, listę i stary zapis sprawdza prawdziwy dotyk.
import {createHash} from "node:crypto";
import {gentleCurve} from "./curve.mjs";

const SHAKE = +process.env.PALEC_RUCH || 0; // palec małego dziecka drży: o tyle przesuwa się w trakcie stuknięcia
const MATCHES = [21,22]; // tymi numerami gra zgłasza mecze, więc żadna zagadka nie może ich mieć
const OLD = {boards:"d1f594f6bf", sig:"20:dclu09"}; // skrót dwudziestu dawnych zagadek i ich trasy w zapisie

// Plansza to n×n znaków od lewego górnego rogu: „o” i „O” to czerwony pionek i damka, „x” i „X” niebieskie.
const RED = "oO", BLUE = "xX", known = new Map();
const spot = (n,rc) => Math.floor(rc/10)*n+rc%10;
const put = (board,i,sign) => board.slice(0,i)+sign+board.slice(i+1);
function setup({n,red,blue = [],king}) {
  let board = ".".repeat(n*n);
  for (const rc of red) board = put(board,spot(n,rc),RED[+!!king]);
  for (const rc of blue) board = put(board,spot(n,rc),"x");
  return board;
}
// Skoki i zwykłe kroki jednej strony. Pionek idzie do przodu, a bije w każdą stronę. Damka robi jedno i drugie z daleka.
function options(board,mine) {
  if (known.has(mine+board)) return known.get(mine+board);
  const n = Math.sqrt(board.length), up = mine===RED ? -1 : 1, jumps = [], walks = [];
  const at = (r,c) => r<0 || c<0 || r>=n || c>=n ? undefined : r*n+c;
  const move = (from,path,taken,back) => {
    const to = path.at(-1), king = board[from]===mine[1], crown = !king && (up<0 ? to<n : to>=n*(n-1));
    const cleared = taken.reduce((all,i) => put(all,i,"."),put(board,from,"."));
    return {from,path,taken,back,king,crown,after:put(cleared,to,crown ? mine[1] : board[from])};
  };
  [...board].forEach((sign,from) => {
    if (!mine.includes(sign)) return;
    const king = sign===mine[1], bare = put(board,from,"."); // zbite pionki leżą do końca serii i zasłaniają drogę
    const run = (i,dr,dc,limit) => { // puste pola po kolei
      const out = [];
      for (let k=1; k<=limit; k++) {
        const next = at(Math.floor(i/n)+k*dr,i%n+k*dc);
        if (bare[next]!==".") break;
        out.push(next);
      }
      return out;
    };
    const jump = (i,path,taken,back) => {
      let more = false;
      for (const dr of [-1,1]) for (const dc of [-1,1]) {
        const last = king ? run(i,dr,dc,n).at(-1) ?? i : i, foe = at(Math.floor(last/n)+dr,last%n+dc);
        if (foe===undefined || bare[foe]==="." || mine.includes(bare[foe]) || taken.includes(foe)) continue;
        for (const to of run(foe,dr,dc,king ? n : 1)) {
          more = true;
          jump(to,[...path,to],[...taken,foe],back || !king && dr!==up);
        }
      }
      if (!more && taken.length) jumps.push(move(from,path,taken,back));
    };
    jump(from,[],[],false);
    for (const dr of king ? [-1,1] : [up]) for (const dc of [-1,1]) for (const to of run(from,dr,dc,king ? n : 1)) walks.push(move(from,[to],[],false));
  });
  const most = Math.max(...jumps.map(m => m.taken.length)), legal = jumps.length ? jumps.filter(m => m.taken.length===most) : walks;
  known.set(mine+board,{jumps,walks,legal});
  return known.get(mine+board);
}
const moves = (board,mine = RED) => options(board,mine).legal;

// Na planszy z gwiazdą niebieskie stoją, gdzie indziej odpowiadają na każdy ruch.
const limit = level => level.turns || 1, star = level => level.target===undefined ? -1 : spot(level.n,level.target);
// Po ruchu czerwonych: 1 to wygrana, 0 porażka, a lista to plansze, z których najgorszą dla dziecka wybiorą niebieskie.
function after(level,{after:board,path},left) {
  if (star(level)>=0) return path.at(-1)===star(level) ? 1 : left>1 && moves(board).length ? [board] : 0;
  if (!/x/i.test(board)) return 1;
  const replies = moves(board,BLUE);
  if (level.safe) return +!replies[0]?.taken.length;
  return left>1 && replies.length ? replies.map(reply => reply.after) : 0;
}
function wins(level,move,left,skill = () => true) {
  const next = after(level,move,left);
  return next===1 || !!next && next.every(board => moves(board).filter(skill).some(m => wins(level,m,left-1,skill)));
}
const answers = (level,skill = () => true,left = limit(level)) => moves(setup(level)).filter(skill).filter(m => wins(level,m,left,skill));
const shortest = level => [1,2,3,4,5].find(left => answers(level,undefined,left).length);
function luck(level,board = setup(level),left = limit(level)) {
  const list = moves(board);
  return list.reduce((sum,move) => {
    const next = after(level,move,left);
    return sum+(next && (next===1 || Math.min(...next.map(b => luck(level,b,left-1)))));
  },0)/(list.length || 1);
}
// Gracz z jedną stałą zasadą. Niebieskie bronią się najlepiej, jak umieją.
const beaten = (level,pick,board = setup(level),left = limit(level)) => {
  const list = moves(board), next = list.length && after(level,pick(list,level.n),left);
  return next===1 || !!next && next.every(b => beaten(level,pick,b,left-1));
};
const far = (m,n) => Math.abs(Math.floor(m.from/n)-Math.floor(m.path.at(-1)/n));
const BOTS = {
  "pierwszy z brzegu":list => list[0],
  "ostatni z brzegu":list => list.at(-1),
  "jak najdalej":(list,n) => list.reduce((best,m) => far(m,n)>far(best,n) ? m : best)
};

// Wszystko, na co dziecko może trafić na planszy, także po złym ruchu.
function uses(level) {
  const met = new Set(level.n===8 ? ["duża plansza"] : []), plan = star(level)<0 && !level.safe;
  (function look(board,left) {
    const {jumps,walks,legal} = options(board,RED);
    if (jumps.length && walks.length) met.add("przymus bicia");
    if (jumps.some(m => m.taken.length<legal[0].taken.length)) met.add("najdłuższa seria");
    for (const move of legal) {
      met.add(move.taken.length ? move.king ? "damka bije" : "bicie" : move.king ? "damka leci" : "skos");
      if (move.back) met.add("bicie w tył");
      if (move.taken.length>1) met.add("seria");
      if (move.crown) met.add("korona");
      if (star(level)<0 && moves(move.after,BLUE)[0]?.taken.length) met.add("niebieskie biją");
      const next = after(level,move,left);
      if (!next || next===1) continue;
      if (plan) met.add("dwa ruchy");
      next.forEach(b => look(b,left-1));
    }
  })(setup(level),limit(level));
  // Oddany pionek: po biciu to wymiana, po zwykłym kroku przynęta.
  const firsts = plan ? answers(level) : [];
  if (firsts.length && firsts.every(m => moves(m.after,BLUE)[0]?.taken.length)) met.add(firsts[0].taken.length ? "wymiana" : "przynęta");
  return [...met];
}
// Gracz, który tego jeszcze nie umie. Dla zasad wystarcza, że na planszy działają.
const WITHOUT = {
  skos:m => m.king || m.taken.length, bicie:m => m.king || !m.taken.length, "bicie w tył":m => !m.back, seria:m => m.taken.length<2,
  korona:m => !m.crown, "damka leci":m => !m.king || m.taken.length, "damka bije":m => !m.king || !m.taken.length
};
const mirror = ({n,red,blue = [],king,target,safe}) => {
  const flip = rc => rc-rc%10+n-1-rc%10, view = turn => JSON.stringify([n,!!king,!!safe,target===undefined ? -1 : turn(target),...[red,blue].map(list => list.map(turn).sort())]);
  return [view(rc => rc),view(flip)].sort()[0];
};

function courseIsSound({levels,chapters,dots},assert) {
  const path = chapters.flat(), ids = Object.keys(levels).map(Number), chance = Object.fromEntries(ids.map(id => [id,luck(levels[id])]));
  assert(path.length===new Set(path).size && ids.every(id => path.includes(id)) && path.length===ids.length,"Warcaby: na trasie jest "+path.length+" z "+ids.length+" zagadek");
  // Koronie i najdłuższej serii wystarczą dwie własne plansze: obie wracają w dalszych rozdziałach.
  gentleCurve(assert,"Warcaby",chapters,{uses:id => uses(levels[id]), effort:id => Math.round(100/chance[id])/100, fewer:{"najdłuższa seria":2, korona:2}});
  assert(!ids.some(id => MATCHES.includes(id+1)),"Warcaby: zagadka ma numer meczu");
  const old = createHash("sha1").update(JSON.stringify(ids.filter(id => id<20).map(id => mirror(levels[id])))).digest("hex").slice(0,10);
  assert(old===OLD.boards,"Warcaby: dawna zagadka zmieniła treść, więc stare zaliczenie trafi na inną planszę ("+old+")");
  const learned = new Set(), shapes = new Map(), won = Object.fromEntries(Object.keys(BOTS).map(bot => [bot,[]]));
  for (const boards of chapters) {
    const [thing] = uses(levels[boards[0]]).filter(t => !learned.has(t));
    for (const [k,id] of boards.entries()) {
      const level = levels[id], at = "Krok "+(path.indexOf(id)+1)+" ("+level.title+"): ", places = [...level.red,...level.blue || []];
      if (star(level)>=0) places.push(level.target);
      assert(new Set(places).size===places.length && places.every(rc => rc%10<level.n && rc<10*level.n && (Math.floor(rc/10)+rc%10)%2),at+"złe ustawienie");
      const min = shortest(level);
      assert(min,at+"nie ma rozwiązania w "+limit(level)+" ruchach");
      // Limit ruchów nie odrzuca żadnej drogi, którą pionek może dojść do gwiazdy.
      assert(star(level)<0 || answers(level,m => !m.king,9).every(m => wins(level,m,limit(level))),at+"limit odrzuca dobrą drogę");
      assert(uses(level).includes(thing) && (!WITHOUT[thing] || !answers(level,WITHOUT[thing]).length),at+"da się przejść bez rzeczy, której uczy rozdział: "+thing);
      assert(!!level.practice===chance[id]>1/3+1e-9,at+(level.practice ? "jest bez powodu rozgrzewką" : "sama się rozwiązuje, a jest oceniana")+", losowo "+Math.round(100*chance[id])+"%");
      if (star(level)<0 && !level.safe) assert(min===2 && moves(setup(level)).every(m => !/x/i.test(m.after) || moves(m.after,BLUE).length),at+"niebieskie nie mają ruchu albo wystarcza jeden skok");
      assert(!shapes.has(mirror(level)),at+"to ta sama plansza co "+shapes.get(mirror(level))+", najwyżej w lustrze");
      shapes.set(mirror(level),level.title);
      // Kropki leżą na pierwszych planszach nowego ruchu, a znikają, gdy dziecko już go zna.
      const shown = thing==="skos" ? 3 : WITHOUT[thing] || ["przymus bicia","najdłuższa seria"].includes(thing) ? 2 : 0;
      assert(dots.includes(id)===k<shown,at+"kropki "+(k<shown ? "zniknęły, zanim dziecko poznało ruch" : "podpowiadają znany ruch"));
      for (const [bot,pick] of Object.entries(BOTS)) won[bot].push([beaten(level,pick),!level.practice && path.indexOf(id)>3]);
    }
    uses(levels[boards[0]]).forEach(t => learned.add(t));
  }
  assert(learned.size===chapters.length,"Warcaby: rozdziałów jest "+chapters.length+", a nowych rzeczy "+learned.size);
  const random = path.reduce((sum,id) => sum+chance[id],0);
  assert(random<path.length/2,"Warcaby: gracz losowy przechodzi "+random.toFixed(1)+" z "+path.length+" zagadek");
  for (const [bot,list] of Object.entries(won)) {
    const all = list.filter(([ok]) => ok).length, scored = list.filter(([,counts]) => counts), hits = scored.filter(([ok]) => ok).length;
    assert(all<path.length/2 && hits<=scored.length*.4,"Warcaby: gracz „"+bot+"” przechodzi "+all+" z "+path.length+" zagadek, w tym "+hits+" z "+scored.length+" ocenianych");
  }
}

export async function draughtsFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar gry stoi i rusza tylko z testem, a gra nie czeka na koniec animacji. Palec, pola i przyciski są prawdziwe.
  async function open(state,{width = 411,height = 840} = {}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const stateBox = {raw:state ? JSON.stringify(state) : ""}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.clicks = 0;
      window.addEventListener("click",() => { clicks++; },true);
      const {animate} = Element.prototype;
      Element.prototype.animate = function(...how) { return Object.defineProperty(animate.apply(this,how),"finished",{value:Promise.resolve()}); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/warcaby-trener/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const g = {page, events,
      saved:() => JSON.parse(stateBox.raw),
      actions:kind => events.actions.filter(a => a.action===kind).map(a => JSON.parse(a.detail || "{}")),
      said:text => events.speaks.filter(line => line.text===text).length,
      label:() => page.textContent("#lvlLabel"),
      async tap(where) {
        const box = await page.locator(typeof where==="number" ? '#grid [data-idx="'+where+'"]' : where).boundingBox();
        const [x,y] = [box.x+box.width/2,box.y+box.height/2], before = await page.evaluate(() => clicks);
        await finger("touchStart",[x,y]);
        await page.clock.runFor(45);
        if (SHAKE) await finger("touchMove",[x-SHAKE*.8,y+SHAKE*.6]);
        await page.clock.runFor(45);
        await finger("touchEnd");
        // Dotknięcie dochodzi do gry chwilę później. Potem ruch, odpowiedź komputera i okno wygranej.
        for (let i=0; i<200 && await page.evaluate(() => clicks)===before; i++) await page.clock.runFor(5);
        do await page.clock.runFor(100); while (await page.evaluate(() => busy));
        await page.clock.runFor(700);
      },
      // Plansza tak, jak ją widać.
      look:() => page.evaluate(() => {
        const cells = [...document.querySelectorAll("#grid .cell")], where = sel => cells.flatMap((cell,i) => cell.matches(sel) ? i : []);
        return {board:cells.map(cell => { const p = cell.querySelector(".piece"); return !p ? "." : (p.matches(".blue") ? "xX" : "oO")[+p.matches(".king")]; }).join(""),
          dots:where(".legal"), rings:where(".mandatory"), selected:where(".selected"), star:where(":has(.target)"), steps:document.querySelector("#tally").textContent.split("👣").length-1,
          stuck:document.querySelector("#undoBtn").matches(".retry"), won:document.querySelector("#win").matches(".show")};
      }),
      // Cały ruch: pionek, a potem kolejne pola. Jedyna czerwona bierka jest już wybrana.
      async move({from,path}) {
        if (!(await g.look()).selected.includes(from)) await g.tap(from);
        const {dots} = await g.look();
        for (const to of path) await g.tap(to);
        return dots;
      },
      // Rozwiązanie szuka model, a nie gra. Zwraca kropki sprzed pierwszego ruchu.
      async solve(level) {
        let dots;
        for (let left=limit(level); left; left--) {
          const {board,won} = await g.look(), move = moves(board).find(m => wins(level,m,left));
          if (won) break;
          assert(move,level.title+": gra ustawiła planszę, z której model nie wygrywa: "+board);
          const seen = await g.move(move);
          dots ??= {seen,want:[...new Set(moves(board).filter(m => m.from===move.from).map(m => m.path[0]))].sort((a,b) => a-b)};
        }
        const end = await g.look();
        assert(end.won,level.title+": rozwiązanie z modelu nie wygrywa w grze, zostaje "+JSON.stringify(end));
        return dots;
      },
      async pick(id) {
        await g.tap("#lvlLabel");
        await page.locator(".p-btn").nth(path.indexOf(id)).tap();
      },
      async close() {
        const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
        await ctx.close();
        assert(!errors.length,"Warcaby: "+errors.join(", "));
      }};
    return g;
  }
  // Rozdziały tak, jak widać je na liście. W starej grze lista była jedna.
  const probe = await open(), {levels,titles,dots} = await probe.page.evaluate(() => {
    openLevelPicker();
    const titles = [[]];
    for (const el of document.querySelectorAll("#lvlPickerGrid > *")) el.matches("h2") ? titles.push([]) : titles.at(-1).push(el.getAttribute("aria-label").split(". ")[1]);
    return {titles, levels:{...LEVELS}, dots:typeof DOTTED==="undefined" ? [] : DOTTED};
  });
  await probe.close();
  const named = Object.fromEntries(Object.entries(levels).map(([id,{title}]) => [title,+id]));
  const chapters = titles.filter(list => list.length).map(list => list.map(title => named[title])), path = chapters.flat();
  courseIsSound({levels,chapters,dots},assert);
  const everything = path.slice(), without = (...ids) => everything.filter(id => !ids.includes(id));
  const at = id => path.indexOf(id)+1, label = id => at(id)+"/"+path.length+" ▾";

  // Cała trasa palcem: od pustego zapisu, „Dalej” po „Dalej”, aż do meczu.
  async function route() {
    const g = await open(), {page,events} = g;
    await startGame(page);
    for (const id of path) {
      const level = levels[id], begun = g.actions("level_start").at(-1), start = await g.look();
      assert(await g.label()===label(id) && begun.level===id+1 && begun.step===at(id),"Trasa: miał być krok "+at(id)+", jest "+await g.label()+" "+JSON.stringify(begun));
      assert(!!begun.practice===!!level.practice && (begun.scored===false)===!!level.practice,level.title+": gra źle mówi, czy plansza się liczy");
      assert(start.board===setup(level) && start.star.join()===String(level.target===undefined ? "" : star(level)) && !start.rings.length,level.title+": gra ustawia inną planszę: "+start.board);
      assert(start.steps===(level.turns || 0),level.title+": ślady stóp pokazują "+start.steps+" ruchów");
      const {seen,want} = await g.solve(level);
      assert(seen.join()===(dots.includes(id) ? want.join() : ""),level.title+": kropki leżą na polach ["+seen+"], a pionek może iść na ["+want+"]");
      const result = events.levels.at(-1);
      assert(result.level===id+1 && result.success && !result.mistakes,level.title+": zły wynik "+JSON.stringify(result));
      await goNext(page,"#nextBtn");
    }
    assert(events.levels.length===path.length && /Łatwy/.test(await g.label()) && events.course.join()===[path.length,path.length].join(),"Po ostatniej zagadce ma się zacząć mecz: "+await g.label()+" "+events.course);
    for (const goal of ["Doprowadź pionek do gwiazdy.","Doleć damką do gwiazdy.","Nie daj zbić swojego pionka.","Zbij wszystkie niebieskie w dwóch ruchach."]) {
      assert(g.said(goal)===2,"„"+goal+"” słychać "+g.said(goal)+" razy zamiast dwóch");
    }
    await g.close();
  }

  // Pomyłka nic nie psuje: pionek, który nie może iść, drży, a złota obwódka i kropki pokazują, co wolno.
  async function rules() {
    const g = await open({solved:without(26), curLevel:26}), {page} = g;
    await startGame(page);
    const cell = rc => spot(6,rc);
    async function refused(id,taps,want,cue) {
      if (await g.label()!==label(id)) await g.pick(id);
      const before = (await g.look()).board, heard = g.said(cue);
      for (const rc of taps) await g.tap(cell(rc));
      const {board,rings,dots} = await g.look();
      assert(board===before && JSON.stringify([rings,dots])===JSON.stringify(want.map(list => list.map(cell))) && g.said(cue)===heard+1,
        levels[id].title+": po złym dotknięciu obwódki ["+rings+"], kropki ["+dots+"], „"+cue+"” "+(g.said(cue)-heard)+" razy");
      await g.solve(levels[id]);
      const {success,mistakes} = g.events.levels.at(-1);
      assert(success && mistakes===1,levels[id].title+": po pomyłce plansza ma się dać skończyć");
      await page.clock.runFor(5000);
    }
    await refused(26,[21],[[34],[]],"Masz bicie! Przeskocz niebieski pionek.");
    await refused(35,[12],[[34],[52]],"Zbij jak najwięcej pionków.");
    await refused(34,[25],[[],[43,45]],"Popatrz na zielone kropki."); // na trzeciej planszy rozdziału kropek nie było
    // Zły ruch widać do końca: skok pod przymusem odciąga pionek od gwiazdy, a ↩ cofa po jednym ruchu.
    async function lost(id,steps,back) {
      await g.pick(id);
      const start = (await g.look()).board, mistakes = g.actions("mistake").length;
      for (const [k,rc] of steps.entries()) {
        assert(!(await g.look()).stuck,levels[id].title+": próba kończy się przed ruchem "+(k+1));
        await g.tap(cell(rc));
      }
      const now = await g.look(), last = g.actions("mistake").at(-1);
      assert(now.stuck && !now.won && g.actions("mistake").length===mistakes+1 && last.failed && last.level===id+1,levels[id].title+": przegrana próba nie kończy się prośbą o cofnięcie");
      assert(await page.textContent("#goal")==="↩ Cofnij ruch",levels[id].title+": nie widać, co zrobić po przegranej");
      for (let k=0; k<back; k++) await g.tap("#undoBtn");
      assert((await g.look()).board===start && !(await g.look()).stuck,levels[id].title+": ↩ nie wraca na początek");
      await g.solve(levels[id]);
      await page.clock.runFor(5000);
    }
    await lost(27,[32,10],2);
    await lost(25,[45],1); // pionek stanął przed zajętym polem i nie ma ruchu
    await lost(43,[23],1); // niebieski zbija
    await lost(45,[34],1);
    assert(g.said("Cofnij ostatni ruch, żeby spróbować inaczej.")===4,"Radę po przegranej słychać "+g.said("Cofnij ostatni ruch, żeby spróbować inaczej.")+" razy zamiast czterech");
    // Trzy przegrane na jednej planszy, z samym ↩ między próbami: pulsuje lista, z której można pójść dalej.
    await g.pick(43);
    for (let k=0; k<3; k++) {
      assert(!await page.locator("[data-kids-exit]").count(),"Lista pulsuje już po "+k+" przegranych");
      await g.tap(cell(23));
      await g.tap("#undoBtn");
    }
    assert(await page.locator("#lvlLabel[data-kids-exit]").count()===1,"Po trzech przegranych nie widać wyjścia z planszy");
    // Żarówka nie przepada, gdy droga już jest stracona: gra radzi cofnąć ruch.
    await g.pick(34);
    await g.tap(cell(43));
    await g.tap("#hintBtn");
    assert((await g.look()).stuck && await page.textContent("#hintBtn")==="💡2","Żarówka w straconej pozycji ma wskazać ↩ i zostać: "+await page.textContent("#hintBtn"));
    await g.tap("#undoBtn");
    await g.tap("#hintBtn");
    const hinted = await page.evaluate(() => hint);
    assert(hinted===cell(45) && await page.textContent("#hintBtn")==="💡1","Żarówka ma pokazać drogę do gwiazdy, a pokazuje pole "+hinted);
    await g.close();
  }

  // Zapisy z dawnej trasy: zaliczenia, zużyte żarówki i siła komputera zostają, a gra otwiera pierwszy brak.
  async function saves() {
    const old = Array.from({length:20},(_,id) => id);
    const middle = {solved:old.slice(0,8), curLevel:8, hints:{3:2,8:1}, strength:1, match:0, courseSig:OLD.sig};
    const late = {solved:old, curLevel:19, hints:{19:1,match6:2}, strength:2, match:6, courseSig:OLD.sig};
    await Promise.all([middle,late].map(async state => {
      const g = await open(state), {page} = g, first = path.find(id => !state.solved.includes(id));
      await startGame(page);
      const {solved,hints,strength} = g.saved();
      assert(await g.label()===label(first) && g.actions("level_start").at(-1).level===first+1,"Stary zapis ma otworzyć krok "+at(first)+", jest "+await g.label());
      assert(JSON.stringify([solved,hints,strength])===JSON.stringify([state.solved,state.hints,state.strength]),"Stary zapis zgubił postęp: "+JSON.stringify(g.saved()));
      await g.tap("#lvlLabel");
      const stars = await page.locator(".p-btn.done").evaluateAll(list => list.map(b => b.getAttribute("aria-label")));
      assert(stars.join()===path.filter(id => state.solved.includes(id)).map(id => at(id)+". "+levels[id].title).join(),"Gwiazdki stoją przy złych zagadkach: "+stars);
      await page.tap("#lvlPickerClose");
      const bulb = () => page.textContent("#hintBtn");
      if (state===middle) {
        await g.pick(8);
        assert(await bulb()==="💡1","Zagadka 8 zgubiła zużytą żarówkę");
        await g.pick(3);
        await page.tap("#hintBtn");
        assert(await bulb()==="💡0" && g.actions("hint_blocked").length===1,"Zagadka 3 odnowiła żarówki");
      } else {
        await page.tap("#small");
        assert(await bulb()==="💡0" && /Mistrz/.test(await g.label()) && g.actions("level_start").at(-1).level===21,"Mecz zgubił żarówki, siłę albo numer");
      }
      await g.close();
    }));
  }

  // Lista rozdziałów na trzech ekranach: każdy numer da się dotknąć, a bieżący widać od razu.
  async function list() {
    await Promise.all([[411,840],[360,740],[840,385]].map(async ([width,height]) => {
      const g = await open({solved:without(18), curLevel:18},{width,height}), {page} = g;
      await startGame(page);
      await page.tap("#lvlLabel");
      const bad = await page.evaluate(([width,height]) => {
        const close = document.querySelector("#lvlPickerClose"), out = [];
        const box = el => { const {left,top,right,bottom} = el.getBoundingClientRect(); return {left,top,right,bottom}; };
        const reach = (el,name) => {
          const {left,top,right,bottom} = box(el), hit = document.elementFromPoint((left+right)/2,(top+bottom)/2);
          if (hit!==el || right-left<44 || bottom-top<44 || left<0 || top<0 || right>width || bottom>height || left<68 && top<56) out.push(name+" "+[left,top,right,bottom].map(Math.round));
        };
        reach(document.querySelector(".p-btn.cur"),"bieżąca");
        for (const b of document.querySelectorAll(".p-btn")) {
          b.scrollIntoView({block:"center"});
          reach(b,b.textContent);
          if (b.scrollWidth>b.clientWidth) out.push(b.textContent+" nie mieści się w ramce");
          reach(close,"zamknięcie przy "+b.textContent);
        }
        return out;
      },[width,height]);
      assert(!bad.length,"Lista zagadek "+width+"×"+height+": "+bad.slice(0,4).join("; "));
      await g.close();
    }));
  }
  await Promise.all([route(),rules(),saves(),list()]);
}
