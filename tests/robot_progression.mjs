// Niezależny solver. Wierzchołkiem jest pozycja robota wraz ze stanem
// zamków i skarbów, krawędzią jest cały klocek na półce (także F1 × n).
function solve(L) {
  const keys = [...L.rows.join("")].map((s,i) => s === "*" ? i : -1).filter(i => i >= 0);
  const target = (1 << keys.length) - 1;
  function walk(start, steps) {
    let {r,c,mask} = start;
    for (const d of steps) {
      if (d === "L") c--; else if (d === "R") c++; else if (d === "U") r--; else r++;
      const tile = L.rows[r]?.[c];
      if (!tile || "#~!".includes(tile) || tile === "g" && !(mask & 256) || tile === "b" && !(mask & 512)) return;
      if (tile === "k") mask |= 256;
      if (tile === "p") mask |= 512;
      if (tile === "*") mask |= 1 << keys.indexOf(r * L.cols + c);
      if (tile === "G") return (mask & target) === target ? {win:true} : null;
    }
    return {r,c,mask};
  }
  function blocks(dirs, repeat) {
    const list = [];
    for (let n=1; n<=repeat; n++) for (const d of dirs) list.push(d + (n===1 ? "" : n));
    return list;
  }
  const main = blocks(L.fnSize ? "UDLRF" : "UDLR",L.repeat);
  const parts = blocks("UDLR", L.fnRepeat);
  // Liczymy każde naciśnięcie kierunku, mnożnika i wywołania. START ma
  // stały koszt. Krótszy zapis nie zawsze oznacza mniej dotknięć.
  const patterns = !L.fnSize ? [[]] : L.fixed?.length === 2 ? [L.fixed] :
    (L.fixed?.length ? L.fixed : parts).flatMap(first => [[first], ...parts.map(second => [first,second])]);
  const expand = x => x[0].repeat(Number(x[1] || 1));
  let best;
  for (const fn of patterns) {
    const pattern = fn.map(expand).join("");
    const moves = main.map(x => [x, x[0]==="F" ? pattern.repeat(Number(x[1] || 1)) : expand(x)]);
    const cost = fn.slice(L.fixed?.length || 0).join("").length + Number(fn.length < L.fnSize);
    if (cost >= (best?.cost ?? Infinity)) continue;
    // Osobny zbiór na każdą liczbę zajętych miejsc. Ta sama pozycja
    // osiągnięta taniej, ale z pełną półką, nie zastępuje stanu z wolnym miejscem.
    let layer = [{r:L.start[0],c:L.start[1],mask:0,program:[],cost}];
    for (let depth=0; depth<L.limit && layer.length; depth++) {
      const next = new Map();
      for (const st of layer) {
        for (const [command,steps] of moves) {
          const cost = st.cost + command.length;
          if (cost >= (best?.cost ?? Infinity)) continue;
          const to = walk(st,steps);
          if (!to) continue;
          const program = st.program.concat(command);
          if (to.win) {
            best = {fn,main:program,cost};
          } else {
            const id = (to.r*L.cols+to.c)*1024+to.mask;
            if (cost < (next.get(id)?.cost ?? Infinity)) next.set(id,{...to,program,cost});
          }
        }
      }
      layer = [...next.values()];
    }
  }
  return best;
}

export async function robotProgression(browser, {attachKidsEnv, startGame, goNext, assert}) {
  const ctx = await browser.newContext({viewport:{width:360,height:740}, hasTouch:true});
  const url = "https://kids.local/pomoz-robotowi/index.html";
  const open = async stateBox => {
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:new Date("2026-01-02T10:00:00Z")});
    await page.clock.pauseAt(new Date("2026-01-02T10:00:01Z"));
    await page.goto(url);
    await startGame(page);
    return {page, events};
  };
  // Rzeczywisty dotyk w środku widocznego przycisku, także po zmianie
  // półki (ukrycie mnożników wpływa na układ planszy w pionie).
  async function tap(page, selector) {
    const point = await page.evaluate(sel => {
      const el = document.querySelector(sel);
      if (!el || el.disabled) return;
      const r = el.getBoundingClientRect();
      const x = r.x + r.width/2, y = r.y + r.height/2;
      if (el.contains(document.elementFromPoint(x,y))) return [x,y];
    }, selector);
    if (!point) throw Error("Niedostępny przycisk " + selector + " na kroku " + await page.textContent("#lvlBadge"));
    await page.touchscreen.tap(...point);
  }
  async function play(page, board, solution) {
    const add = async block => {
      if (block[1]) await tap(page,'[data-n="' + block[1] + '"]');
      await tap(page,'[data-d="' + block[0] + '"]');
    };
    for (const b of solution.fn.slice(board.fixed?.length || 0)) await add(b);
    if (solution.fn.length < board.fnSize) await tap(page, "#main .tab");
    for (const b of solution.main) await add(b);
    await tap(page,"#goBtn");
    // Jedna klatka na każdy rzeczywisty krok, bez omijania symulacji.
    const n = await page.evaluate(() => run?.frames.length || 0);
    for (let i=0;i<n;i++) await page.clock.fastForward(380);
    assert(await page.isVisible("#win"),"Robot nie dotarł do flagi, krok " + board.step + " " + JSON.stringify(solution));
  }
  try {
    // Gotowe programy do naprawy (210–245) przechodzi repair_flow.mjs. Tu są już zaliczone i gra je omija.
    const repaired = Array.from({length:36},(_,i) => 210+i);
    const {page, events} = await open({raw:JSON.stringify({solved:repaired})});
    const whole = await page.evaluate(() => path.map(id => ({...LEVELS[id], id})));
    const course = whole.filter(b => !repaired.includes(b.id));
    const solutions = course.map(solve);
    assert(course.length >= 24 && new Set(whole.map(b => b.id)).size === whole.length,"Powtarzające się identyfikatory");
    assert(new Set(whole.map(b => b.rows.join("/"))).size === whole.length,"Powtarzająca się plansza");
    // Dołożone trasy mają numery od 198. Starsze numery są w zapisach dzieci i nie mogą zmienić planszy.
    assert(await page.evaluate(() => LEVELS.length===246 && LEVELS[74].rows.join("/")==="S*../~##./.G.." && LEVELS[74].step===73 && path.indexOf(198)===60),"Nowe trasy przesunęły dawne numery");
    let largest = 0;
    for (const [i,b] of course.entries()) {
      const s = solutions[i];
      assert(b.rows.every(r => r.length === b.cols) && s, "Niepoprawna trasa " + b.step);
      if (i) largest = Math.max(largest, s.cost-solutions[i-1].cost);
      assert(largest <= 2, "Skok o "+largest+" dotknięcia na kroku " + b.step);
      assert(s.cost >= 2 && whole[b.step-1] === b, "Trywialny lub błędnie ponumerowany krok " + b.step);
      if (b.fnSize) assert(!solve({...b,fnSize:0,fixed:undefined}),"Pominięto F1 na kroku " + b.step);
    }
    for (const [i,b] of course.entries()) {
      if (i%6 === 0) {
        const [width,height] = [[360,740],[411,840],[840,385]][b.lesson%3];
        await page.setViewportSize({width,height});
      }
      assert(await page.textContent("#lvlBadge")===b.step+"/"+whole.length, "Błędny numer widocznej trasy " + b.step);
      const start = JSON.parse(events.actions.filter(a => a.action === "level_start").at(-1).detail);
      assert(start.level===b.id+1 && start.step===b.step, "Zła tożsamość kroku " + b.step + ": " + JSON.stringify(start));
      if (b.fixed?.length || (!b.fnSize && b.limit===1)) assert(!start.scored,"Samouczek został oceniony");
      await play(page,b,solutions[i]);
      assert(events.levels.at(-1)?.level === b.id+1 && events.levels.at(-1).success,"Brak przejścia kroku "+b.step);
      await goNext(page,"#nextBtn");
    }
    assert(events.progress.at(-1).done && events.levels.length===course.length && !events.pageErrors.length,
      "Niespójny koniec kursu " + events.pageErrors);
    await page.close();

    // Gdy dochodzą nowe trasy, wracamy na pierwszy niezaliczony krok i połykamy już rozwiązane.
    const solved = Array.from({length:19},(_,i) => i);
    const save = {raw:JSON.stringify({curLevel:19,maxUnlocked:19,solved,hintsUsed:{19:2}})};
    let {page:old, events:log} = await open(save);
    assert(await old.evaluate(() => lvl===path[2] && L.step===3 && state.maxUnlocked===2),
      "Po dołożeniu tras nie cofnięto na pierwszy niezaliczony krok 3");
    for (let s = 3; s <= 6; s++) {
      const b = await old.evaluate(() => ({...L, id:lvl}));
      assert(b.step === s, "Nieoczekiwany krok " + b.step + " zamiast " + s);
      await play(old, b, solve(b));
      await goNext(old, "#nextBtn");
    }
    assert(await old.evaluate(() => L.step===8 && lvl===path[7]),
      "Gra nie połknęła wcześniej zaliczonego kroku 7 (id 2)");
    // Wracać wolno wszędzie, a do przodu najwyżej dwie plansze za pierwszym brakiem (krok 8).
    await tap(old,"#lvlBadge");
    const fnStep = await old.evaluate(() => firstPatternLesson*GROUP);
    const open8 = await old.$$eval("#pickerGrid button",list => list.map(b => !b.disabled).join());
    const solvedNow = JSON.parse(save.raw).solved;
    assert(open8===whole.map((b,pos) => pos<=9 || solvedNow.includes(b.id)).join() && open8.split(",").includes("false"),
      "Lista plansz wpuszcza dalej niż dwie plansze za krokiem 8 albo zamyka zaliczone: "+open8);
    // Plansza na samej granicy: po wygranej „Dalej” wraca do pierwszego braku zamiast iść dalej.
    const edge = [9,8].find(pos => !solvedNow.includes(whole[pos].id));
    await old.locator("#pickerGrid button").nth(edge).tap();
    const far = await old.evaluate(() => ({...L, id:lvl}));
    assert(far.id===whole[edge].id, "Lista nie otworzyła kroku " + (edge+1));
    // 🔀 zostaje w lekcji i omija zamknięte trasy.
    const base = edge - edge%6, ring = [1,2,3,4,5].map(k => base + (edge-base+k)%6);
    const sibling = ring.find(pos => pos<=9 || solvedNow.includes(whole[pos].id));
    await tap(old,"#otherBtn");
    assert(await old.evaluate(() => lvl)===whole[sibling].id, "🔀 z kroku " + (edge+1) + " nie otworzyło kroku " + (sibling+1));
    await tap(old,"#lvlBadge");
    await old.locator("#pickerGrid button").nth(edge).tap();
    await play(old, far, solve(far));
    await goNext(old, "#nextBtn");
    assert(await old.evaluate(() => lvl===path[7]), "„Dalej” przeskoczyło za granicę zamiast wrócić na krok 8");
    const firstLog = log;
    await old.close();
    // Zapamiętana plansza daleko z przodu (zapis sprzed limitu) nie otwiera się: gra zaczyna od pierwszego braku.
    // Tak samo odłożony powrót ↩, a 🐢 z dalekiej zaliczonej planszy nie schodzi na zamkniętą lekcję.
    const aheadSave = JSON.parse(save.raw), farDone = whole[60].id;
    aheadSave.solved = [...aheadSave.solved, farDone];
    const ahead = {raw:JSON.stringify({...aheadSave, curLevel:whole[40].id, returnTo:whole[41].id})};
    const {page:back} = await open(ahead);
    assert(await back.evaluate(() => lvl===path[7] && state.returnTo===undefined) && await back.isHidden("#backBtn"),
      "Gra otworzyła zapamiętaną planszę albo powrót ↩ za granicą");
    await tap(back,"#lvlBadge");
    await back.locator("#pickerGrid button").nth(60).tap();
    await tap(back,"#easyBtn");
    const easyId = await back.evaluate(() => lvl), easyPos = whole.findIndex(b => b.id===easyId);
    assert(easyPos<=9 || aheadSave.solved.includes(whole[easyPos].id), "🐢 otworzyło zamknięty krok " + (easyPos+1));
    await back.close();
    // Dalej gra rozgrzewka F1 (krok fnStep+1), a po niej trasa 20 (id 19), więc zapis dostaje zaliczoną drogę do nich.
    const through = JSON.parse(save.raw), oldStepIdx = whole.findIndex(b => b.id===19);
    assert(fnStep < oldStepIdx, "Rozgrzewka F1 stoi za trasą 20");
    through.solved = [...new Set([...through.solved, ...whole.slice(0,oldStepIdx).filter((b,pos) => pos!==fnStep).map(b => b.id)])];
    save.raw = JSON.stringify(through);
    ({page:old, events:log} = await open(save));
    // Sprawdź zachowanie gotowego wzoru F1 i trwałość limitu 2💡 na starej trasie 20 (id 19).
    await tap(old,"#lvlBadge");
    await old.locator("#pickerGrid button").nth(fnStep).tap();
    const warmup = await old.evaluate(() => L), warmupId = await old.evaluate(() => lvl);
    assert(warmup.fixed?.length===2 && !warmup.fixed.some(x=>x.length>1),"Brak rozgrzewki z gotowym wzorem");
    await tap(old,"#clearBtn");
    assert(await old.locator("#fn button.fixed:disabled").count()===2,"Reset usunął gotowy wzór");
    await play(old,warmup,solve(warmup));
    await goNext(old,"#nextBtn");
    await tap(old,"#lvlBadge");
    await old.locator("#pickerGrid button").nth(oldStepIdx).tap();
    assert(await old.evaluate(() => lvl===19) && await old.isDisabled("#hintBtn"),"Utracony postęp lub limit 💡 trasy 20");
    await tap(old,"#easyBtn");
    await tap(old,"#otherBtn");
    const alt = await old.evaluate(() => lvl);
    assert(alt!==19 && firstLog.levels.length+log.levels.length===6 && solved.every(i=>JSON.parse(save.raw).solved.includes(i)),
      "Zmiana poziomu dopisała ocenę lub zgubiła sukcesy");
    await old.close();
    const {page:again} = await open(save);
    assert(await again.evaluate(() => lvl)===alt,"Po ponownym otwarciu nie ma wybranego ćwiczenia");
    await tap(again,"#lvlBadge");
    const done = new Set([...through.solved, warmupId].filter(id => whole.some(b => b.id===id))).size;
    assert(await again.locator("#pickerGrid button.done").count()===done,"Brak znaczników rozwiązanych tras");
    await tap(again,"#closePicker");
    return course.length+" rozwiązań przez dotyk, powrót na pierwszy niezaliczony krok i połykanie zaliczonych";
  } finally { await ctx.close(); }
}
