// „Labirynt palcem”: krzywa trasy, stare zapisy i lista. Wszystkie narysowane labirynty i próbkę wylosowanych przechodzi prawdziwy palec.
// Drogę liczy osobny model reguł z danych planszy, a nie solver gry.
import {createHash} from "node:crypto";
import {gentleCurve} from "./curve.mjs";
// Labirynty 1–24 losuje numer planszy. Ukończony labirynt ma zostać taki sam także wtedy, gdy zmieni się trasa.
const GENERATED = "ceac17 d0972a 3b9213 bfddec 540838 df27fd 995a24 0fe430 6c649c 43eff7 1d8395 8f7132 eb2dd6 1b811b 3ce1cf fb1857 388cf0 9b8d1a 85bdf6 19415e 9595bb 1065af 6ec5db f56bf4".split(" ");
const print = ({n,links,goal,cross,gates,items,rings}) => createHash("sha1").update(JSON.stringify([n,links,goal,cross,gates,items,rings])).digest("hex").slice(0,6);

// Ruch na sąsiednie pole. Na wiadukcie nie da się skręcić, wir przenosi na drugi koniec, a brama czeka na swój klucz albo przycisk.
const gateAt = ({gates},a,b) => gates.find(gate => gate.a===Math.min(a,b) && gate.b===Math.max(a,b));
function move(board,{at,lane,have},to) {
  const way = Math.abs(at-to)===1 ? 1 : 2, gate = gateAt(board,at,to), {items,rings,cross} = board;
  if (lane && way!==lane || gate && !(have>>items.findIndex(item => item.kind===gate.kind)&1)) return null;
  const cell = rings[to] ?? to, item = items.findIndex(thing => thing.at===cell);
  return {via:to, at:cell, lane:cell===cross ? way : 0, have:item<0 ? have : have|1<<item};
}
const START = {at:0,lane:0,have:0}, home = ({goal,items},{at,have}) => at===goal && have===(1<<items.length)-1;
// Najkrótsza droga. Bez wyjętych przejść: without(skąd, dokąd, brama).
function route(board,without = () => false) {
  const name = ({at,lane,have}) => [at,lane,have].join(), queue = [START], seen = new Set([name(START)]);
  for (const now of queue) {
    if (home(board,now)) {
      const path = [];
      for (let step=now;step.from;step=step.from) path.unshift(step);
      return path;
    }
    for (const to of board.links[now.at]) {
      const next = !without(now.at,to,gateAt(board,now.at,to)) && move(board,now,to);
      if (!next || seen.has(name(next))) continue;
      seen.add(name(next));
      queue.push({...next,from:now});
    }
  }
}
// Czego trzeba na planszy: rzecz liczy się wtedy, gdy bez niej nie ma drogi do skrzyni, a zaułek, gdy najkrótsza droga wraca po własnych śladach.
function needs(board) {
  const way = route(board), spots = [START,...way].map(({at,lane}) => at+"/"+lane), stars = board.items.filter(item => item.kind==="star").length;
  const lost = without => !route(board,without), locked = kind => lost((a,b,gate) => gate?.kind===kind);
  return [stars && "gwiazdka", new Set(spots).size<spots.length && "zaułek", stars>1 && "druga gwiazdka", locked("gold") && "klucz", locked("blue") && "drugi klucz",
    lost((a,b) => b in board.rings) && "wir", locked("switch") && "przycisk", lost((a,b) => b===board.cross) && "wiadukt",
    way.some(({via,from}) => !lost((a,b) => a+b===via+from.at && Math.abs(a-b)===Math.abs(via-from.at))) && "dwie drogi"];
}
// Gracz na ślepo zawraca dopiero w zaułku i ma trzy razy tyle kroków, ile trzeba. Na rozwidleniu stronę podaje mu pick.
function blind(board,pick) {
  let now = START, back;
  for (let left=3*route(board).length;left && !home(board,now);left--) {
    const ways = board.links[now.at].map(to => move(board,now,to)).filter(Boolean), on = ways.filter(({via}) => via!==back);
    const next = pick(on.length ? on : ways,now);
    back = next.via===next.at ? now.at : undefined;
    now = next;
  }
  return home(board,now);
}

export async function mazeFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open(save,[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), page = await ctx.newPage(), stateBox = {raw:save ? JSON.stringify(save) : ""};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.goto("https://kids.local/labirynt-palcem/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const finger = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const label = () => page.textContent("#levels"), bulb = () => page.textContent("#hint");
    const begun = () => JSON.parse(events.actions.filter(a => a.action==="level_start").at(-1).detail);
    // Plansza taka, jaką gra właśnie pokazuje.
    const board = () => page.evaluate(() => ({n:m.n,links:m.links.map(to => [...to].sort((a,b) => a-b)),goal:m.goal,cross:m.cross,rings:Object.fromEntries(m.portals),
      gates:[...m.gates.values()].map(({a,b,kind}) => ({a:Math.min(a,b),b:Math.max(a,b),kind})),items:[...m.items].map(([at,{kind}]) => ({at,kind}))}));
    const place = async () => {
      const {x,y,unit,n} = await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return {x:r.x+pad,y:r.y+pad,unit,n:m.n}; });
      return cell => [x+(cell%n+.5)*unit,y+(Math.floor(cell/n)+.5)*unit];
    };
    // Najkrótsza droga jednym ciągiem. Po wyjściu z wiru trzeba złapać bohatera od nowa.
    async function walk() {
      const path = route(await board()), at = await place();
      let held = false;
      for (const {via,at:cell,from} of path) {
        if (!held) await finger("touchStart",at(from.at));
        await finger("touchMove",at(via));
        held = via===cell;
        if (!held) await finger("touchEnd");
      }
      await finger("touchEnd");
      return path.length;
    }
    // Lista po rozdziałach: co widać na przyciskach i czy palec w nie trafi.
    async function list(pick) {
      await page.tap("#levels");
      const rows = await page.locator(".chapter").evaluateAll(all => all.map(row => [...row.querySelectorAll("button")].map(b => {
        const r = b.getBoundingClientRect(), x = r.x+r.width/2, y = r.y+r.height/2;
        return {step:+b.textContent,done:b.classList.contains("done"),fits:b.offsetWidth>=44 && b.offsetHeight>=44 && b.contains(document.elementFromPoint(x,y)) && !(r.x<68 && r.y<56)};
      })));
      await page.tap(pick ? `.chapter button >> nth=${pick-1}` : "#back");
      return rows;
    }
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      // Każde słowo lektora musi być zdaniem z tabeli, bo tylko takie da się nagrać.
      const known = new Set(await page.evaluate(() => [LINES.pl,LINES.en,KidsStart.pl,KidsStart.en,...Object.values(KidsStudioPools)].flatMap(texts => Object.values(texts))));
      const strange = events.speaks.map(s => s.text).filter(text => !known.has(text));
      assert(!strange.length,"zdanie spoza LINES: "+strange[0]);
      await ctx.close();
    }
    return {page,events,finger,label,bulb,begun,board,place,walk,list,close,saved:() => JSON.parse(stateBox.raw)};
  }

  // Trasa taka, jaką pokazuje lista, a rozdziały takie, jak kropki nad planszą.
  const g = await open(), chapters = [], boards = {}, started = {};
  for (let k=0;;k++) {
    const dot = await g.page.evaluate(k => {
      $("levels").click();
      const button = document.querySelectorAll("#map button")[k];
      button?.click();
      return button && [...$("dots").children].findIndex(dot => dot.classList.contains("current"));
    },k);
    if (dot===undefined) break;
    const start = g.begun(), id = start.level;
    if (!dot) chapters.push([]);
    chapters.at(-1).push(id);
    [boards[id],started[id]] = [await g.board(),start];
  }
  await g.close();
  const trail = chapters.flat(), step = id => trail.indexOf(id)+1, added = trail.filter(id => id>24);

  // Na planszy dochodzi najwyżej jedna rzecz, najpierw na małej planszy, a oceniamy tylko to, czego nie wygrywa się na oślep.
  function curve() {
    assert([...trail].sort((a,b) => a-b).join()===trail.map((_,i) => i+1).join(),"na trasie brakuje planszy albo jest dwa razy: "+trail);
    const changed = GENERATED.map((mark,i) => print(boards[i+1])===mark ? 0 : i+1).filter(Boolean);
    assert(!changed.length,"dotychczasowe labirynty wyglądają inaczej: "+changed);
    // Gwiazdka na początku leży wprost na drodze, więc wystarczą dwie plansze.
    gentleCurve(assert,"labirynt",chapters,{uses:id => needs(boards[id]),effort:id => route(boards[id]).length,fewer:{gwiazdka:2}});
    // Klucz, wir, przycisk i wiadukt dziecko poznaje osobno, na planszy, na której trudno się zgubić.
    for (const thing of ["klucz","wir","przycisk","wiadukt"]) {
      const id = trail.find(id => needs(boards[id]).includes(thing)), first = needs(boards[id]).filter(Boolean);
      assert(first.length===1 && started[id].practice,thing+" przychodzi od razu z innymi rzeczami albo na dużej planszy "+id+": "+first);
    }
    let seed = 7, biggest = 5, lucky = 0, orderly = 0;
    const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
    for (const id of trail) {
      const at = "krok "+step(id)+", plansza "+id+": ", board = boards[id], {n} = board, {scored,practice,optimal} = started[id];
      assert(started[id].step===step(id) && optimal===route(board).length,at+"zły start "+JSON.stringify(started[id]));
      assert(n<=biggest+1,at+"labirynt jest nagle większy, "+n+" zamiast "+biggest);
      // Jeden gracz losuje, drugi bierze zawsze pierwszą wolną stronę: w prawo, w dół, w lewo, w górę.
      const odds = Array.from({length:400}).filter(() => blind(board,ways => ways[random(ways.length)])).length/400;
      const first = blind(board,(ways,{at}) => [1,n,-1,-n].map(side => ways.find(({via}) => via-at===side)).find(Boolean));
      assert(scored===!practice && (practice ? id>24 && odds>.25 : step(id)<5 || odds<.3 && !(first && id>24)),
        at+"losowo wygrywa się "+Math.round(odds*100)+" razy na 100, zawsze w tę samą stronę: "+first+", a ocena: "+scored);
      biggest = Math.max(biggest,n);
      lucky += odds;
      orderly += first;
    }
    assert(Math.max(lucky,orderly)<trail.length/2,"gracze na ślepo przechodzą "+lucky.toFixed(1)+" i "+orderly+" plansz z "+trail.length);
  }

  // Palec przechodzi wskazane plansze po kolei, a „Dalej” omija to, co już zaliczone.
  async function walkAll(ids) {
    const g = await open({done:trail.filter(id => !ids.includes(id))}), {page,events} = g;
    for (const [k,id] of ids.entries()) {
      assert(await g.label()===step(id)+"/"+trail.length && g.begun().level===id,"zamiast planszy "+id+" otwiera się "+g.begun().level);
      const steps = await g.walk(), result = events.levels.at(-1);
      assert(events.levels.length===k+1 && result.success && result.level===id && result.moves===steps && !result.mistakes && !result.hints,
        "palec nie przeszedł planszy "+id+" najkrótszą drogą, "+steps+" pól: "+JSON.stringify(result));
      // Na narysowanych planszach kroki porównujemy tylko tam, gdzie do skrzyni prowadzi więcej niż jedna droga.
      const ways = needs(boards[id]).includes("dwie drogi"), text = await page.textContent("#say");
      assert(id<25 || text.includes("Najkrócej: "+steps)===ways,"plansza "+id+" po wygranej mówi: "+text);
      if (k<ids.length-1) await goNext(page,"#next");
    }
    const {score,done} = events.progress.at(-1) || {};
    assert(done && score===trail.length && events.course.join()===score+","+score,"po ostatnim labiryncie trasa nie jest skończona: "+JSON.stringify(events.progress.at(-1)));
    await g.close();
  }

  // Skrzynia stoi zaraz za zerwanym mostem: palec prosto do niej nie przechodzi, a po przycisku tak.
  async function brokenBridge() {
    const id = 33, g = await open({done:trail.filter(other => other!==id)}), {page,events,finger} = g, at = await g.place();
    const [gate] = boards[id].gates, column = () => page.evaluate(() => p.x);
    await finger("touchStart",at(0));
    for (const cell of [gate.a,gate.b,boards[id].goal]) await finger("touchMove",at(cell));
    assert(gate.a>0 && await column()<gate.b && !events.levels.length,"bohater przeszedł przez zerwany most");
    assert(await page.textContent("#say")===await page.evaluate(() => LINES.pl.returnHero),"palec za mostem, a gra nie prosi o powrót");
    await finger("touchEnd");
    await page.tap("#reset");
    await g.walk();
    assert(events.levels.at(-1)?.success,"po naciśnięciu przycisku most nadal nie puszcza");
    await g.close();
  }

  // Stary zapis: zaliczenia i zużyte podpowiedzi zostają przy swoich labiryntach.
  async function oldSave() {
    const hintCounts = Array(25).fill(0);
    [hintCounts[1],hintCounts[3],hintCounts[14]] = [2,1,1];
    let g = await open({lang:"pl",courseSig:"24:stary",done:[1,2,3,7,13],level:14,review:0,hintCounts,hintsAtWin:{1:2}});
    assert(g.begun().level===25 && g.begun().step===3 && await g.bulb()==="💡 2","stary zapis nie otworzył pierwszego nowego labiryntu: "+JSON.stringify(g.begun()));
    await g.page.tap("#hint");
    await g.page.tap("#reset");
    const rows = await g.list(step(3));
    assert(rows.map(row => row.length).join()===chapters.map(ids => ids.length).join() && rows.flat().every((b,i) => b.step===i+1),"lista nie idzie po rozdziałach trasy");
    assert(rows.flat().filter(b => b.done).map(b => b.step).join()===[1,2,3,7,13].map(step).join(),"zaliczone są inne labirynty: "+rows.flat().filter(b => b.done).map(b => b.step));
    for (const [id,left] of [[3,1],[25,1],[1,0],[14,1]]) {
      if (id!==3) await g.list(step(id));
      assert(g.begun().level===id && await g.bulb()==="💡 "+left,"labirynt "+id+" ma "+await g.bulb()+" zamiast "+left);
    }
    const later = g.saved();
    assert(later.done.join()==="1,2,3,7,13" && later.hintCounts[1]===2 && later.hintsAtWin[1]===2,"zapis się zmienił: "+JSON.stringify(later));
    await g.close();
    g = await open(later);
    assert(g.begun().level===14,"po powrocie do gry zamiast wybranego labiryntu jest "+g.begun().level);
    await g.close();
    g = await open();
    assert(await g.label()==="1/"+trail.length && g.begun().level===trail[0],"nowy gracz zaczyna od "+await g.label());
    await g.close();
  }

  // Trzy ekrany: lista mieści się cała, każdy rozdział ma swój obrazek, a po wygranej nic nie wychodzi poza ekran ani pod ⬅.
  async function screen(size) {
    const last = added.at(-1), g = await open({done:trail.filter(id => id!==last)},size), {page} = g;
    await g.walk();
    const outside = await page.evaluate(() => [...document.querySelectorAll("button, #scene, #message")].filter(b => {
      const r = b.getBoundingClientRect();
      return b.offsetParent && (r.x<68 && r.y<56 || r.x<0 || r.right>innerWidth || r.bottom>innerHeight);
    }).map(b => b.id));
    assert(!outside.length && await page.isVisible("#next"),"pod ⬅ albo poza ekranem jest "+outside);
    await page.tap("#levels");
    const pictures = await page.locator(".chapter canvas").evaluateAll(all => new Set(all.map(c => c.toDataURL())).size);
    await page.tap("#back");
    const rows = await g.list(), missed = rows.flat().filter(b => !b.fits).map(b => b.step);
    assert(pictures===chapters.length && !missed.length,"obrazków jest "+pictures+", a palec nie trafi na liście w "+missed);
    await g.close();
  }

  const sample = [1,3,8,11,13,17,20,24], problems = [], jobs = [
    ["Krzywa",curve], ["Zerwany most",brokenBridge], ["Stary zapis",oldSave], ["Nowe labirynty",() => walkAll(added)], ["Dotychczasowe labirynty",() => walkAll(sample)],
    ...[[411,840],[360,740],[840,385]].map(size => ["Ekran "+size.join("×"),() => screen(size)])
  ];
  await Promise.all(Array.from({length:4},async () => {
    for (let job;(job = jobs.shift());) await Promise.resolve().then(job[1]).catch(error => problems.push(job[0]+": "+String(error.message).split("\n")[0]));
  }));
  assert(!problems.length,"\n    "+problems.sort().join("\n    "));
  return trail.length+" labiryntów w "+chapters.length+" rozdziałach, z tego palcem "+added.length+" narysowanych i "+sample.length+" wylosowanych, stary zapis i lista na trzech ekranach";
}
