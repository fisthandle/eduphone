// Po dołożeniu poziomów gra startuje od najniższego braku, a „Dalej” omija zaliczone plansze.
// Stary zapis: zaliczone wszystko poza 3. i 6. krokiem, dziecko stoi na końcu trasy. Trasę podaje sama gra.
// Wygraną wywołuje stan gry, a przejście dalej jej prawdziwy przycisk. Ruchy sprawdzają pozostałe scenariusze.
const zero = (id, win, extra = {}) => ({id, win, base:0, at:"curLevel", done:"solved", next:"#nextBtn", ...extra});
const one = (id, win, extra = {}) => ({id, win, base:1, at:"level", done:"done", next:"#next", ...extra});
const GAMES = [
  zero("lustro-kolorow", () => { checkWin = () => true; finishIfWon(); }),
  zero("klocki-mario", () => { pieces.forEach(p => { p.placed = true; }); handleWin(); }),
  zero("skarb-mario", () => {
    targetSet = new Set(boxes.map(([r,c]) => key(r,c)));
    boxes = [];
    for (const [r,c] of [[0,1],[1,0],[0,-1],[-1,0]]) if (!won) step(r,c);
  }),
  zero("wieza-rur", () => {
    isAllWon = canMove = () => true;
    const from = tubes.findIndex(t => t.length);
    tapTube(from); tapTube((from+1)%tubes.length);
  }, {extra:{mode:"sort"}}),
  zero("przelewanie-butelek", () => { solved = () => true; anim = {i:0, nextVols:vols.slice()}; finishAnim(); }),
  zero("przeprawa-rzeka", () => finish()),
  zero("kolorowe-szybki", () => { differences = () => []; round.layers.push({card:0,turn:0}); $("checkBtn").onclick(); }, {next:"#checkBtn"}),
  zero("niespodzianka", () => { now.gift = 0; finish(); }, {base:1}),
  zero("atomy-na-lodzie", () => { won = true; finish(); }),
  zero("winda-i-pietra", () => { won = true; finish(); }, {base:1}),
  zero("warcaby-trener", () => finish(1), {extra:{match:6}}),
  zero("cztery-w-rzedzie", () => finish(1), {at:"index", next:"#next", extra:{mode:"large"}}),
  one("akademia-detektywa", () => win(current.candidates[0],0), {done:"solved", next:"#folder .play"}),
  one("cialo-i-roslina", () => { s.index = 99; finish(); }, {next:"#nextBtn"}),
  one("czytanie-przygoda", () => { state.done.push(level); }, {hidden:true, extra:{detour:{at:4,back:9}}, review:true}),
  one("elektromagnes-zlomowisko", () => win()),
  one("popraw-misia", () => finish(), {next:"#actions .forward"}),
  one("slowka-mario", () => finish(), {at:"mission", done:"completed", next:"#againBtn", extra:{mode:"learn"}, review:true}),
  one("stocznia-i-lodz", () => finish(), {at:"missionIdx", shift:1}),
  one("zegar-i-dzien", () => { offset = () => 0; mission.lit = 2; check(); }, {next:"#action", review:true, from:1}), // koło dnia przed zegarem wygrywa się inaczej
  one("zmien-regule", () => win(), {next:"#play"}),
  one("port-przedsiebiorcy", () => settle(), {next:"#confirm", wait:450, review:true}),
  one("labirynt-palcem", () => finish(), {extra:{review:20}}),
  one("fabryka-pogody", () => { world.settled = 9; moves = 1; check(); }, {next:"#btnNext"}),
  one("kola-zebate", () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("teatr-cieni", () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("warsztat-elektryka", () => finishMission(), {at:"levelIdx", shift:1, next:"#btnNext"}),
  one("koparka-hydrauliczna", () => finish(), {next:"#btnNext"}),
  one("film-misia", () => { round.tape = board.good[0].slice(); win(develop(round.tape),9); hurry(); }, {next:"#nextBtn"}),
  one("kosmodrom-orbity", () => { finish({...preview,path:[]},"win"); ui(); }, {next:"#start"}),
  // Numery plansz od 101 gra zapisuje wprost. Wygrana to poprawne kolory w rozpoczętej mapie.
  one("geografia-mario", () => {
    const [paints,names] = MAPA.boards[state.curLevel-101], ids = names.split(" ");
    const lines = Object.fromEntries(ids.map(id => [id,MAPA.PL.r[id].flat(2).map(n => n<0 ? ~n : n)]));
    const pairs = ids.flatMap((a,i) => ids.slice(i+1).filter(b => lines[a].some(n => lines[b].includes(n))).map(b => [a,b]));
    let n = 0, fill;
    do { fill = Object.fromEntries(ids.map((id,i) => [id,Math.floor(n/paints**i)%paints])); n++; } while (pairs.some(([a,b]) => fill[a]===fill[b]));
    state.round.fill = fill;
    Painting.enter();
  }, {base:101, at:"curLevel", done:"solved", next:"#goBtn", ownIds:true}),
  one("krojownia-ulamki", () => { finish(); sync(); }, {next:"#btnNext"}),
  one("lustra-i-peryskop", () => { result = {...solve(m), won:true}; evaluateShot(); sync(); }, {next:"#btnNext"}),
  one("misje-poza-ekranem", () => { sheet.open || sheet.showModal(); panel.className = "rating"; finish("ok"); },
    {at:"missionId", mapped:true}),
  one("mosty-i-kratownice", () => {
    solve = () => ({forces:[]});
    cars = convoy(mission,vehicle); phase = "drive"; progress = 99; advance(0);
  }, {at:"story", next:"#btnNext"}),
  one("piaskownica-materialow", () => { measure = () => true; moves = 1; check(); check(); check(); }),
  one("port-i-dzwig", () => {
    placed = mission.loads.slice(1).map(mass => ({x:0,mass}));
    finishDrop(); sync();
  }, {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("rzeka-i-sluza", () => finish(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("sad-i-skrzynki", () => { ready = () => true; send(); }, {next:"#send", wait:1700, review:true}),
  one("tangram-ksztalty", () => { pieces.forEach(p => { p.placed = true; }); solved = () => true; checkWin(); syncUi(); }, {next:"#btnNext"}),
  one("wahadlo-przesylka", () => { sim.phase = "win"; finish(); }, {next:"#run"}),
  one("warsztat-tworczy", () => win("winMirror"), {next:"#nextBtn"}),
  one("wiatrak-i-pradnica", () => complete()),
  one("wnetrze-pianina", () => { cents = () => 0; rows.forEach(r => { r.heard = true; }); check(0); }, {next:"#btnNext"}),
  one("wynalazki-misia", () => { machine = createMachine(design); machine.goals[0].hit = true; finish(true); }),
  one("wyspy-i-gory", () => { solved = () => true; commitMove("raise",300); }),
  one("kto-kogo-karmi", () => finish(), {next:"#nextBtn"}),
  zero("budowle-i-cienie", () => finish(), {base:1}),
  one("wieza-muzykantow", () => finish(), {next:"#nextBtn"}),
  one("szkielet-pod-ziemia", () => { run.digs = board.sites.map(s => s.skull); judge(); }, {next:"#nextBtn", wait:3200}),
];

// Gry, które same układają drogę. Zapis z trzema zaliczonymi planszami.
const OWN = {
  "doprowadz-wode":{solved:[0,1,2]},
  "uloz-obrazek":{solved:[0,1,2]},
  "pomoz-robotowi":{solved:[0,1,2]},
  "sudoku-mario":{solved:[0,1,2]},
  "szachy-mario":{solved:[0,1,2]},
  "wyjedz-autkiem":{solved:[0,1,2]},
  "pociag-glosek":{completed:[0,1,2]},
  "policz-zwierzatka":{farm:{level:4}},
  "wzory-i-rytmy":{maxUnlocked:3},
  "waga-z-klockami":{curLevel:4,maxUnlocked:3}
};

export async function gapsFlow(browser, {games, attachKidsEnv, startGame, goNext, assert}) {
  async function check(ctx, game, wrap = false) {
    const {id, base, at, shift = 0} = game;
    const stateBox = {raw:""};
    const open = async () => {
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      const {events} = await attachKidsEnv(page,{stateBox});
      await page.addInitScript(() => {
        let course;
        Object.defineProperty(window,"KidsCourse",{get:() => course,set(value) {
          const {track} = course = value;
          course.track = (state,ids,...rest) => { window.__route = typeof ids === "number" ? Array.from({length:ids},(_,i) => i+1) : ids; return track(state,ids,...rest); };
        }});
      });
      await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
      await startGame(page);
      const level = async () => {
        await page.waitForTimeout(60);
        const start = events.actions.filter(a => a.action === "level_start").at(-1);
        return start ? JSON.parse(start.detail).level-(game.ownIds ? 0 : 1-base) : page.evaluate(() => state.missionId ?? state.mission);
      };
      return {page, events, level};
    };
    const fresh = await open(), route = await fresh.page.evaluate(() => window.__route);
    await fresh.page.close();
    const step = n => route[route.indexOf(game.from ?? route[0])+n];
    const first = step(2), second = step(wrap ? 0 : 5), solved = route.filter(n => n !== first && n !== second);
    stateBox.raw = JSON.stringify({...game.extra, [at]:route.at(-1)-shift, maxUnlocked:1,
      [game.done]:game.mapped ? Object.fromEntries(solved.map(n => [n,{selfEval:"ok"}])) : solved});
    // Wyjście przed wygraną nie może zgubić braku.
    const lowest = wrap ? second : first;
    const peek = await open();
    assert(await peek.level() === lowest, `${id}: stary zapis powinien otworzyć ${lowest}, jest ${await peek.level()}`);
    await peek.page.close();
    if (wrap) stateBox.raw = JSON.stringify({...JSON.parse(stateBox.raw),[at]:first-shift,maxUnlocked:first});
    const {page, events, level} = await open();
    assert(await level() === first, `${id}: stary zapis powinien otworzyć ${first}, jest ${await level()}`);
    const [before, total] = events.course || [];
    assert(before > 0 && before < total, `${id}: ze starym zapisem rodzic widzi ${before} z ${total}`);
    await page.evaluate(`(${game.win})()`);
    if (game.wait) await page.waitForTimeout(game.wait);
    const advance = p => game.hidden ? p.evaluate(sel => document.querySelector(sel).click(),game.next) : goNext(p,game.next);
    if (wrap) await page.waitForFunction(() => window.KidsAutoAdvance.isActive(),null,{timeout:4000});
    await advance(page);
    assert(await level() === second, `${id}: po ${first} „Dalej” powinno ominąć zaliczone i otworzyć ${second}, jest ${await level()}`);
    assert(game.hidden || events.course[0] === before+1, `${id}: po wygranej rodzic nadal widzi ${events.course.join(" z ")}`);
    assert(!events.pageErrors.length,id+": "+events.pageErrors.join(" "));
    await page.close();

    // Bez nowych poziomów wybór zaliczonej planszy do powtórki przetrwa wyjście z gry.
    const state = JSON.parse(stateBox.raw);
    assert(state.courseSig, id+": zapis nie pamięta trasy: "+stateBox.raw);
    const start = step(0), next = step(1);
    stateBox.raw = JSON.stringify({...state,[at]:start-shift});
    const again = await open();
    assert(await again.level() === start, `${id}: powtórka powinna zostać na ${start}, jest ${await again.level()}`);
    await again.page.close();
    if (!game.review) return;

    // Po dniu zaliczona plansza wraca raz na początek wizyty, a „Dalej” prowadzi od niej zwykłą drogą.
    // Plansza, która wróciła już raz, czeka trzy dni.
    const today = Math.floor(Date.now()/86400000);
    stateBox.raw = JSON.stringify({...JSON.parse(stateBox.raw),[at]:second-shift,reviews:{[start]:[today-1,1],[next]:[today-1,0]}});
    const later = await open();
    assert(await later.level() === next, `${id}: po dniu powinna wrócić plansza ${next}, jest ${await later.level()}`);
    const opened = JSON.parse(stateBox.raw).reviews[next];
    assert(opened[1] === 0, `${id}: samo wejście wydłużyło odstęp: ${opened}`);
    await later.page.evaluate(`(${game.win})()`);
    if (game.wait) await later.page.waitForTimeout(game.wait);
    await advance(later.page);
    assert(await later.level() === second, `${id}: po powtórce „Dalej” powinno otworzyć ${second}, jest ${await later.level()}`);
    await later.page.close();
    const met = JSON.parse(stateBox.raw).reviews[next];
    assert(met[0] === today && met[1] === 1, `${id}: następny odstęp nie jest dłuższy: ${met}`);
    stateBox.raw = JSON.stringify({...JSON.parse(stateBox.raw),reviews:{[start]:[today-9,0]}});
    const twice = await open();
    assert(await twice.level() === second, `${id}: druga powtórka tego samego dnia, otwarta ${await twice.level()}`);
    await twice.page.close();
  }
  const chosen = GAMES.filter(g => games.includes(g.id));
  const queue = [...chosen], problems = [];
  await Promise.all(Object.entries(OWN).filter(([id]) => games.includes(id)).map(async ([id,saved]) => {
    const ctx = await browser.newContext();
    const open = async raw => {
      const page = await ctx.newPage(), {events} = await attachKidsEnv(page,{stateBox:{raw}});
      await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
      for (const end = Date.now()+6000; !events.course && Date.now()<end;) await page.waitForTimeout(50);
      return {page, events};
    };
    // Podpis paczki plansz: bez niego gra uzna zapis za dawny i zacznie od nowa.
    const {page} = await open("{}");
    const courseSig = await page.evaluate(() => typeof LEVEL_KEYS === "undefined" ? undefined : KidsCourse.signature(LEVEL_KEYS));
    const {events} = await open(JSON.stringify({...saved,courseSig}));
    if (events.course?.[0] !== 3) problems.push(id+" → po trzech planszach rodzic widzi "+events.course?.join(" z "));
    await ctx.close();
  }));
  await Promise.all(Array.from({length:4}, async () => {
    const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true});
    try {
      while (queue.length) {
        const game = queue.shift();
        const failed = e => problems.push(game.id+" → "+String(e.message).split("\n")[0]);
        await check(ctx,game).catch(failed);
        // Brak na samym początku to nie koniec pakietu: „Dalej” ma iść samo, bez ↺.
        if (["lustro-kolorow","przeprawa-rzeka","kolorowe-szybki"].includes(game.id)) {
          await check(ctx,game,true).catch(failed);
        }
      }
    } finally {
      await ctx.close();
    }
  }));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return chosen.length+" gier: najpierw braki, potem dalej, powtórki po dniach: "+chosen.filter(g => g.review).length;
}
