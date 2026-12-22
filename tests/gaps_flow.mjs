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
  zero("przelewanie-butelek", 0, () => { solved = () => true; anim = {i:0, nextVols:vols.slice()}; finishAnim(); }),
  zero("przeprawa-rzeka", 0, () => finish()),
  zero("kolorowe-szybki", 0, () => { differences = () => []; round.layers.push({card:0,turn:0}); $("checkBtn").onclick(); }, {next:"#checkBtn"}),
  zero("warcaby-trener", 20, () => finish(1), {extra:{match:6}}),
  zero("cztery-w-rzedzie", 16, () => finish(1), {at:"index", next:"#next", extra:{mode:"large"}}),
  one("akademia-detektywa", 0, () => win(current.candidates[0],0), {done:"solved", next:"#folder .play"}),
  one("cialo-i-roslina", 16, () => { s.index = 99; finish(); }, {next:"#nextBtn"}),
  one("czytanie-przygoda", 16, () => { state.done |= 1<<(level-1); }, {hidden:true, bits:true, extra:{detour:{at:4,back:9}}}),
  one("elektromagnes-zlomowisko", 16, () => win()),
  one("popraw-misia", 18, () => finish(), {next:"#actions .forward"}),
  one("slowka-mario", 12, () => finish(), {at:"mission", done:"completed", next:"#againBtn", extra:{mode:"learn"}}),
  one("stocznia-i-lodz", 16, () => finish(), {at:"missionIdx", shift:1}),
  one("zegar-i-dzien", 16, () => { offset = () => 0; check(); }, {next:"#action"}),
  one("zmien-regule", 15, () => win(), {next:"#play"}),
  one("port-przedsiebiorcy", 16, () => settle(), {next:"#confirm", wait:450}),
  one("labirynt-palcem", 24, () => finish(), {extra:{review:20}}),
  one("fabryka-pogody", 15, () => { world.settled = 9; moves = 1; check(); }, {next:"#btnNext"}),
  one("kola-zebate", 16, () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("teatr-cieni", 14, () => finishMission(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("warsztat-elektryka", 16, () => finishMission(), {at:"levelIdx", shift:1, next:"#btnNext"}),
  one("koparka-hydrauliczna", 12, () => finish(), {next:"#btnNext"}),
  one("kosmodrom-orbity", 16, () => { finish({...preview,path:[]},"win"); ui(); }, {next:"#start"}),
  one("krojownia-ulamki", 16, () => { finish(); sync(); }, {next:"#btnNext"}),
  one("lustra-i-peryskop", 16, () => { result = {...solve(m), won:true}; evaluateShot(); sync(); }, {next:"#btnNext"}),
  one("misje-poza-ekranem", 24, () => { sheet.open || sheet.showModal(); panel.className = "rating"; finish("ok"); },
    {at:"missionId", mapped:true}),
  one("mosty-i-kratownice", 16, () => {
    solve = () => ({forces:[]});
    cars = convoy(mission,vehicle); phase = "drive"; progress = 99; advance(0);
  }, {at:"story", next:"#btnNext"}),
  one("piaskownica-materialow", 14, () => { measure = () => true; moves = 1; check(); check(); check(); }),
  one("port-i-dzwig", 16, () => {
    placed = mission.loads.slice(1).map(mass => ({x:0,mass}));
    finishDrop(); sync();
  }, {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("rzeka-i-sluza", 15, () => finish(), {at:"missionIdx", shift:1, next:"#btnNext"}),
  one("sad-i-skrzynki", 0, () => { ready = () => true; send(); }, {next:"#send", wait:1700}),
  one("tangram-ksztalty", 19, () => { pieces.forEach(p => { p.placed = true; }); solved = () => true; checkWin(); syncUi(); }, {next:"#btnNext"}),
  one("wahadlo-przesylka", 16, () => { sim.phase = "win"; finish(); }, {next:"#run"}),
  one("warsztat-tworczy", 16, () => win("winMirror"), {next:"#nextBtn"}),
  one("wiatrak-i-pradnica", 16, () => complete()),
  one("wnetrze-pianina", 16, () => { cents = () => 0; rows.forEach(r => { r.heard = true; }); check(0); }, {next:"#btnNext"}),
  one("wynalazki-misia", 0, () => { machine = createMachine(design); machine.goals[0].hit = true; finish(true); }),
  one("wyspy-i-gory", 15, () => { solved = () => true; commitMove("raise",300); }),
];

export async function gapsFlow(browser, {attachKidsEnv, startGame, goNext, assert}) {
  async function check(ctx, game, first = game.base+2, second = game.base+5, wrap = false) {
    const {id, base, at, shift = 0} = game;
    // 0 = liczba plansz nieistotna dla testu. Dla zawijania zapis zalicza z zapasem cały pakiet (najdłuższy ma 96).
    const count = wrap ? 96 : game.count || 12;
    const levels = Array.from({length:count},(_,i) => i+base);
    const solved = levels.filter(n => n !== first && n !== second);
    const old = {...game.extra, [at]:count-1+base-shift, maxUnlocked:1,
      [game.done]:game.bits ? solved.reduce((sum,n) => sum | 1<<(n-1),0) :
        game.mapped ? Object.fromEntries(solved.map(n => [n,{selfEval:"ok"}])) : solved};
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
        return start ? JSON.parse(start.detail).level-1+base : page.evaluate(() => state.missionId ?? state.mission);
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
    await page.evaluate(`(${game.win})()`);
    if (game.wait) await page.waitForTimeout(game.wait);
    if (game.hidden) await page.evaluate(sel => document.querySelector(sel).click(),game.next);
    else {
      if (wrap) await page.waitForFunction(() => window.KidsAutoAdvance.isActive(),null,{timeout:4000});
      await goNext(page,game.next);
    }
    assert(await level() === second, `${id}: po ${first} „Dalej” powinno ominąć zaliczone i otworzyć ${second}, jest ${await level()}`);
    assert(!events.pageErrors.length,id+": "+events.pageErrors.join(" "));
    await page.close();

    // Bez nowych poziomów wybór zaliczonej planszy do powtórki przetrwa wyjście z gry.
    const state = JSON.parse(stateBox.raw);
    assert(state.courseSig, id+": zapis nie pamięta trasy: "+stateBox.raw);
    stateBox.raw = JSON.stringify({...state,[at]:base-shift});
    const again = await open();
    assert(await again.level() === base, `${id}: powtórka powinna zostać na ${base}, jest ${await again.level()}`);
    await again.page.close();
  }
  const queue = [...GAMES], problems = [];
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
  return GAMES.length+" gier: najpierw braki, potem dalej";
}
