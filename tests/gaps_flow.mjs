// Po dołożeniu poziomów gra startuje od najniższego braku, a „Dalej” omija zaliczone plansze.
// Stary zapis: zaliczone wszystko poza 3. i 6. planszą, dziecko stoi na końcu trasy.
// Wygraną wywołuje stan gry, a przejście dalej jej prawdziwy przycisk. Ruchy sprawdzają pozostałe scenariusze.
const zero = (id, count, win, extra = {}) => ({id, count, win, base:0, at:"curLevel", done:"solved", next:"#nextBtn", ...extra});
const one = (id, count, win, extra = {}) => ({id, count, win, base:1, at:"level", done:"done", next:"#next", ...extra});
const GAMES = [
  zero("lustro-kolorow", 50, () => { checkWin = () => true; finishIfWon(); }),
  zero("klocki-mario", 36, () => { pieces.forEach(p => { p.placed = true; }); handleWin(); }),
  zero("skarb-mario", 32, () => {
    targetSet = new Set(boxes.map(([r,c]) => key(r,c)));
    boxes = [];
    for (const [r,c] of [[0,1],[1,0],[0,-1],[-1,0]]) if (!won) step(r,c);
  }),
  zero("wieza-rur", 32, () => {
    isAllWon = canMove = () => true;
    const from = tubes.findIndex(t => t.length);
    tapTube(from); tapTube((from+1)%tubes.length);
  }, {extra:{mode:"sort"}}),
  // early: nowsze plansze z początku trasy, które ten zapis ma już za sobą.
  zero("przelewanie-butelek", 0, () => { solved = () => true; anim = {i:0, nextVols:vols.slice()}; finishAnim(); }, {early:[20,21,22,23,24]}),
  zero("przeprawa-rzeka", 0, () => finish(), {early:Array.from({length:32},(_,i) => i+12)}),
  zero("kolorowe-szybki", 0, () => { differences = () => []; round.layers.push({card:0,turn:0}); $("checkBtn").onclick(); }, {next:"#checkBtn"}),
  zero("niespodzianka", 0, () => { now.gift = 0; finish(); }, {base:1}),
  zero("atomy-na-lodzie", 0, () => { won = true; finish(); }),
  zero("winda-i-pietra", 0, () => { won = true; finish(); }, {base:1}),
  zero("warcaby-trener", 20, () => finish(1), {extra:{match:6}}),
  zero("cztery-w-rzedzie", 58, () => finish(1), {at:"index", next:"#next", extra:{mode:"large"}}), // numery 17 i 18 mają mecze
  one("akademia-detektywa", 0, () => win(current.candidates[0],0), {done:"solved", next:"#folder .play", early:[19,20,21,22,23,24,25]}),
  one("cialo-i-roslina", 16, () => { s.index = 99; finish(); }, {next:"#nextBtn"}),
  one("czytanie-przygoda", 16, () => { state.done.push(level); }, {hidden:true, early:Array.from({length:44},(_,i) => i+17), extra:{detour:{at:4,back:9}}, review:true}),
  one("elektromagnes-zlomowisko", 16, () => win()),
  one("popraw-misia", 18, () => finish(), {next:"#actions .forward"}),
  one("slowka-mario", 20, () => finish(), {at:"mission", done:"completed", next:"#againBtn", extra:{mode:"learn"}, review:true}),
  one("stocznia-i-lodz", 16, () => finish(), {at:"missionIdx", shift:1}),
  one("zegar-i-dzien", 159, () => { offset = () => 0; check(); }, {next:"#action", review:true}), // zegar 1–29, w tym 17 to swobodna zabawa, i koło 30–159
  one("zmien-regule", 48, () => win(), {next:"#play"}), // id 1–48, w tym 16 to warsztat
  one("port-przedsiebiorcy", 16, () => settle(), {next:"#confirm", wait:450, review:true}),
  one("labirynt-palcem", 24, () => finish(), {extra:{review:20}}),
  one("fabryka-pogody", 15, () => { world.settled = 9; moves = 1; check(); }, {next:"#btnNext"}),
  one("kola-zebate", 56, () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("teatr-cieni", 14, () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("warsztat-elektryka", 47, () => finishMission(), {at:"levelIdx", shift:1, next:"#btnNext"}),
  one("koparka-hydrauliczna", 12, () => finish(), {next:"#btnNext", early:[...Array.from({length:13},(_,i) => i+14),44]}),
  one("film-misia", 0, () => { round.tape = board.good[0].slice(); win(develop(round.tape),9); hurry(); }, {next:"#nextBtn"}),
  one("kosmodrom-orbity", 16, () => { finish({...preview,path:[]},"win"); ui(); }, {next:"#start"}),
  // Numery plansz od 101 gra zapisuje wprost. Wygrana to poprawne kolory w rozpoczętej mapie.
  one("geografia-mario", 120, () => {
    const [paints,names] = MAPA.boards[state.curLevel-101], ids = names.split(" ");
    const lines = Object.fromEntries(ids.map(id => [id,MAPA.PL.r[id].flat(2).map(n => n<0 ? ~n : n)]));
    const pairs = ids.flatMap((a,i) => ids.slice(i+1).filter(b => lines[a].some(n => lines[b].includes(n))).map(b => [a,b]));
    let n = 0, fill;
    do { fill = Object.fromEntries(ids.map((id,i) => [id,Math.floor(n/paints**i)%paints])); n++; } while (pairs.some(([a,b]) => fill[a]===fill[b]));
    state.round.fill = fill;
    Painting.enter();
  }, {base:101, at:"curLevel", done:"solved", next:"#goBtn", ownIds:true}),
  one("krojownia-ulamki", 16, () => { finish(); sync(); }, {next:"#btnNext"}),
  one("lustra-i-peryskop", 16, () => { result = {...solve(m), won:true}; evaluateShot(); sync(); }, {next:"#btnNext"}),
  one("misje-poza-ekranem", 40, () => { sheet.open || sheet.showModal(); panel.className = "rating"; finish("ok"); },
    {at:"missionId", mapped:true}),
  one("mosty-i-kratownice", 16, () => {
    solve = () => ({forces:[]});
    cars = convoy(mission,vehicle); phase = "drive"; progress = 99; advance(0);
  }, {at:"story", next:"#btnNext"}),
  one("piaskownica-materialow", 14, () => { measure = () => true; moves = 1; check(); check(); check(); }),
  one("port-i-dzwig", 16, () => {
    placed = mission.loads.slice(1).map(mass => ({x:0,mass}));
    finishDrop(); sync();
  }, {at:"missionIdx", shift:1, next:"#btnNext", early:[18,19,20,21,22,23,24,28,29]}),
  one("rzeka-i-sluza", 15, () => finish(), {at:"missionIdx", shift:1, next:"#btnNext", early:[17,18,19,20]}),
  one("sad-i-skrzynki", 27, () => { ready = () => true; send(); }, {next:"#send", wait:1700, review:true}),
  one("tangram-ksztalty", 19, () => { pieces.forEach(p => { p.placed = true; }); solved = () => true; checkWin(); syncUi(); }, {next:"#btnNext"}),
  one("wahadlo-przesylka", 16, () => { sim.phase = "win"; finish(); }, {next:"#run"}),
  one("warsztat-tworczy", 16, () => win("winMirror"), {next:"#nextBtn"}),
  one("wiatrak-i-pradnica", 16, () => complete()),
  one("wnetrze-pianina", 16, () => { cents = () => 0; rows.forEach(r => { r.heard = true; }); check(0); }, {next:"#btnNext"}),
  one("wynalazki-misia", 0, () => { machine = createMachine(design); machine.goals[0].hit = true; finish(true); }),
  one("wyspy-i-gory", 49, () => { solved = () => true; commitMove("raise",300); }),
  one("kto-kogo-karmi", 110, () => finish(), {next:"#nextBtn"}),
  zero("budowle-i-cienie", 110, () => finish(), {base:1}),
  one("wieza-muzykantow", 110, () => finish(), {next:"#nextBtn"}),
  one("szkielet-pod-ziemia", 110, () => { run.digs = board.sites.map(s => s.skull); judge(); }, {next:"#nextBtn", wait:3200}),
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
  async function check(ctx, game, first = game.base+2, second = game.base+5, wrap = false) {
    const {id, base, at, shift = 0} = game;
    // 0 = liczba plansz nieistotna dla testu. Dla zawijania zapis zalicza z zapasem cały pakiet (najdłuższy ma 96).
    const count = wrap ? 96 : game.count || 12;
    const levels = [...Array.from({length:count},(_,i) => i+base), ...game.early || []];
    const solved = levels.filter(n => n !== first && n !== second);
    const old = {...game.extra, [at]:count-1+base-shift, maxUnlocked:1,
      [game.done]:game.mapped ? Object.fromEntries(solved.map(n => [n,{selfEval:"ok"}])) : solved};
    const stateBox = {raw:JSON.stringify(old)};
    const open = async () => {
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      const {events} = await attachKidsEnv(page,{stateBox});
      await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
      await startGame(page);
      const level = async () => {
        await page.waitForTimeout(60);
        const start = events.actions.filter(a => a.action === "level_start").at(-1);
        return start ? JSON.parse(start.detail).level-(game.ownIds ? 0 : 1-base) : page.evaluate(() => state.missionId ?? state.mission);
      };
      return {page, events, level};
    };
    // Wyjście przed wygraną nie może zgubić braku.
    const lowest = Math.min(first,second);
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
    stateBox.raw = JSON.stringify({...state,[at]:base-shift});
    const again = await open();
    assert(await again.level() === base, `${id}: powtórka powinna zostać na ${base}, jest ${await again.level()}`);
    await again.page.close();
    if (!game.review) return;

    // Po dniu zaliczona plansza wraca raz na początek wizyty, a „Dalej” prowadzi od niej zwykłą drogą.
    // Plansza, która wróciła już raz, czeka trzy dni.
    const today = Math.floor(Date.now()/86400000);
    stateBox.raw = JSON.stringify({...JSON.parse(stateBox.raw),[at]:second-shift,reviews:{[base]:[today-1,1],[base+1]:[today-1,0]}});
    const later = await open();
    assert(await later.level() === base+1, `${id}: po dniu powinna wrócić plansza ${base+1}, jest ${await later.level()}`);
    const opened = JSON.parse(stateBox.raw).reviews[base+1];
    assert(opened[1] === 0, `${id}: samo wejście wydłużyło odstęp: ${opened}`);
    await later.page.evaluate(`(${game.win})()`);
    if (game.wait) await later.page.waitForTimeout(game.wait);
    await advance(later.page);
    assert(await later.level() === second, `${id}: po powtórce „Dalej” powinno otworzyć ${second}, jest ${await later.level()}`);
    await later.page.close();
    const met = JSON.parse(stateBox.raw).reviews[base+1];
    assert(met[0] === today && met[1] === 1, `${id}: następny odstęp nie jest dłuższy: ${met}`);
    stateBox.raw = JSON.stringify({...JSON.parse(stateBox.raw),reviews:{[base]:[today-9,0]}});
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
          await check(ctx,game,game.base+2,game.base,true).catch(failed);
        }
      }
    } finally {
      await ctx.close();
    }
  }));
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return chosen.length+" gier: najpierw braki, potem dalej, powtórki po dniach: "+chosen.filter(g => g.review).length;
}
