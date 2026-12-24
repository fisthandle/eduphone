// „Przeprawa” i „Przelewanie”: gesty wprost na planszy, nowe plansze na trasie, stare zapisy i głos.
// Rozwiązania liczy osobny model reguł, a całą trasę obu gier przechodzi nimi prawdziwy palec.
const RIVER = [0,1,18, 19,16,20,21, 22,23,24, 2,3,25,26, 27,28,17,29,4,30, 31,32,33, 34,35,36,37, 5,6,7,8,9, 38,10,39,11,40,12, 41,42,43,13,14,15];
const WATER = [20,21,22,23,0,3,2,1,24,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19];
// Najkrótsze rozwiązania po numerach plansz: numer ze starego zapisu ma nadal znaczyć tę samą planszę.
const CROSSINGS = [3,5,7,7,3,3,5,7,9,13,5,7,11,5,5,7,5,3,5,5,5,7,4,4,4,7,7,3,3,3,5,3,5,7,3,5,5,5,3,7,9,3,3,5];
const POURS = [2,3,2,2,3,3,4,5,5,6,4,4,5,5,6,6,7,7,8,9,1,1,2,1,3];

function shortest(start,ways,won) {
  const seen = new Set([JSON.stringify(start)]);
  for (let edge=[[start,[]]]; edge.length;) {
    const done = edge.find(([spot]) => won(spot));
    if (done) return done[1];
    edge = edge.flatMap(([spot,path]) => ways(spot).map(([move,next]) => [next,[...path,move]]))
      .filter(([next]) => !seen.has(JSON.stringify(next)) && seen.add(JSON.stringify(next)));
  }
}

// Kto kogo goni, gdy obok nie ma rolnika.
const CHASE = {wolf:"goat", goat:"cabbage", fox:"goose", goose:"grain", dog:"cat", cat:"mouse", mouse:"cheese"};
const crews = (list,n) => n ? list.flatMap((x,i) => crews(list.slice(i+1),n-1).map(rest => [x,...rest])) : [[]];
function ferry({names,farmer,weights,limit,times,keepers},{at,side,time},crew) {
  const minutes = time+(times ? Math.max(...crew.map(i => times[i])) : 0);
  if (times ? minutes>limit : weights && crew.reduce((sum,i) => sum+weights[i],0)>limit) return null;
  const next = at.map((bank,i) => crew.includes(i) ? 1-side : bank);
  const alone = names.filter((_,i) => next[i]===side);
  if (farmer && alone.some(name => alone.includes(CHASE[name]))) return null;
  const crowd = (bank,wild) => next.filter((x,i) => x===bank && i>=keepers===wild).length;
  if (keepers && [0,1].some(bank => crowd(bank,false) && crowd(bank,true)>crowd(bank,false))) return null;
  return {at:next,side:1-side,time:minutes};
}
const voyage = board => shortest({at:board.names.map((_,i) => (board.begin?.right || 0)>>i&1),side:board.begin?.side || 0,time:0}, spot => {
  const here = [...board.names.keys()].filter(i => spot.at[i]===spot.side);
  return Array.from({length:board.cap+1},(_,n) => n).filter(n => n || board.farmer)
    .flatMap(n => crews(here,n)).map(crew => [crew,ferry(board,spot,crew)]).filter(([,next]) => next);
}, spot => spot.at.every(Boolean));

function pour({type,caps},water,from,to) {
  if (typeof to==="string") return type==="faucet" ? water.with(from,to==="faucet" ? caps[from] : 0) : water;
  const much = Math.min(water[from],caps[to]-water[to]);
  return water.with(from,water[from]-much).with(to,water[to]+much);
}
const pours = (board,water) => board.caps.flatMap((_,from) => [...board.caps.keys(),"faucet","drain"]
  .filter(to => to!==from).map(to => [[from,to],pour(board,water,from,to)])).filter(([,next]) => next.join()!==water.join());
const measured = ({goals},water) => goals.every((goal,i) => goal===null || goal===water[i]);
const measure = board => shortest(board.start,water => pours(board,water),water => measured(board,water));

export async function crossingFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry stoi i rusza tylko na życzenie. Palec, trafianie i rysowanie są prawdziwe.
  async function open(id,save,[width,height] = [411,840]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:"reduce"});
    const page = await ctx.newPage(), stateBox = {raw:save ? JSON.stringify(save) : ""};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page);
    const finger = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    async function pull([x,y],[a,b],end = "touchEnd") {
      await finger("touchStart",[x,y]);
      for (const k of [.4,1]) await finger("touchMove",[x+(a-x)*k,y+(b-y)*k]);
      if (end) await finger(end);
    }
    async function tap(selector) {
      const at = await page.evaluate(sel => {
        const el = document.querySelector(sel), r = el?.getBoundingClientRect();
        if (!r || el.disabled || (el.offsetWidth ?? r.width)<44 || (el.offsetHeight ?? r.height)<44) return null; // wciśnięty przycisk jest przez chwilę mniejszy
        const x = r.x+r.width/2, y = r.y+r.height/2;
        window.tapped = new Promise(done => addEventListener("click",done,{once:true,capture:true})).then(() => true);
        return el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
      },selector);
      assert(at,"Nie da się dotknąć "+selector);
      await page.touchscreen.tap(...at);
      await page.evaluate(() => window.tapped);
    }
    const label = () => page.textContent("#lvlLabel");
    const begun = () => JSON.parse(events.actions.filter(a => a.action==="level_start").at(-1).detail);
    const saved = () => JSON.parse(stateBox.raw);
    // Lista po kolei: co widać na przycisku i czy da się go wybrać.
    async function list(pick) {
      await tap("#lvlLabel");
      const all = await page.locator("#lvlPickerGrid button").evaluateAll(buttons => buttons.map(b => {
        const r = b.getBoundingClientRect();
        return {text:b.textContent, open:!b.classList.contains("locked"), done:b.classList.contains("done"),
          fits:r.width>=44 && r.height>=44 && r.x>=0 && r.right<=innerWidth && r.y>=0 && r.bottom<=innerHeight};
      }));
      if (pick) await page.evaluate(n => { document.querySelectorAll("#lvlPickerGrid button")[n-1].id = "picked"; },pick);
      await tap(pick ? "#picked" : "#lvlPickerClose");
      return all;
    }
    const texts = () => page.evaluate(() => ({lines:LINES.pl, pools:Object.values(KidsStudioPools).flat(), start:Object.values(KidsStart.pl)}));
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      // Każde słowo lektora musi być całym zdaniem z tabeli, bo tylko takie da się nagrać.
      const {lines,pools,start} = await texts(), known = new Set([...Object.values(lines),...pools,...start]);
      const strange = [...events.speaks,...events.speakSeqs.flat()].map(s => s.text).filter(text => !known.has(text));
      assert(!strange.length,"Zdanie spoza LINES: "+strange[0]);
      await ctx.close();
    }
    return {ctx,page,events,finger,pull,tap,label,begun,saved,list,texts,close,said:from => events.speaks.slice(from).map(s => s.text)};
  }

  async function river(save,size) {
    const g = await open("przeprawa-rzeka",save,size), {page} = g;
    g.look = () => page.evaluate(() => {
      const r = scene.getBoundingClientRect(), edge = wide ? W*.234 : W*.187;
      const x = W/2+(pos.side-.5)*(W-2*edge-hull), host = seat(0,x,deck);
      return {past:past.length, moves, mistakes, selected, side:pos.side, right:pos.right, size, W, home:x,
        boat:[r.x+x,r.y+deck+hull*.08], farmer:[r.x+host.x,r.y+host.y], who:targets.map(p => [r.x+p.x,r.y+p.y])};
    });
    // Dopóki trwa rejs albo skok, przesuwamy zegar.
    g.rest = async () => { do await page.clock.fastForward(550); while (await page.evaluate(() => !!(trip || jump))); };
    g.board = async (i,how) => {
      const {who,boat} = await g.look();
      if (how==="tap") await page.touchscreen.tap(...who[i]); else await g.pull(who[i],boat);
      await g.rest();
    };
    g.sail = async how => {
      const {boat,side,W} = await g.look();
      if (how==="go") await g.tap("#go");
      else if (how==="tap") await page.touchscreen.tap(...boat);
      else await g.pull(boat,[boat[0]+(side ? -1 : 1)*W*.35,boat[1]]);
      await g.rest();
    };
    return g;
  }

  // Zapis kogoś, kto doszedł do tej planszy.
  const reached = id => ({solved:RIVER.slice(0,RIVER.indexOf(id))});

  async function water(save,size) {
    const g = await open("przelewanie-butelek",save,size), {page} = g;
    g.look = () => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), middle = h => h && [r.x+h.x+h.w/2,r.y+h.y+h.h/2];
      return {vols:vols.slice(), moves, held:heldIdx, faucet:middle(layout.faucet?.hit), drain:middle(layout.drain?.hit),
        bottles:layout.bottles.map(b => [r.x+b.x,r.y+b.baseY-b.bodyH*.4])};
    });
    // Lanie wody przewijamy krokami gry, bez rysowania każdej klatki.
    g.settle = async () => {
      await page.evaluate(() => { while (anim) stepPhysics(.05,performance.now()); });
      await page.clock.fastForward(60);
    };
    g.touch = async (...spots) => {
      for (const spot of spots) {
        const now = await g.look();
        await page.touchscreen.tap(...(now[spot] || now.bottles[spot]));
      }
      await g.settle();
    };
    g.carry = async (from,to) => {
      const now = await g.look(), at = spot => now[spot] || now.bottles[spot];
      await g.pull(at(from),at(to));
      await g.settle();
    };
    return g;
  }

  // Łódka idzie za palcem: puszczona za ćwiartką rzeki płynie, bliżej wraca i nic nie liczy.
  async function boatFollowsFinger() {
    const g = await river(), {page,events} = g;
    const at = async () => (await page.evaluate(() => boatAt.x))-(await g.look()).home;
    let heard = events.speaks.length;
    await g.sail("drag");
    let now = await g.look();
    assert(now.past===1 && now.moves===1 && now.side===1,"pociągnięcie łódki nie zrobiło przeprawy: "+JSON.stringify(now));
    const {lines} = await g.texts();
    assert(g.said(heard).join()===lines.back,"po pierwszym rejsie lektor ma raz przypomnieć o reszcie: "+g.said(heard));
    await g.sail("drag");
    now = await g.look();
    assert(now.past===2 && !now.side,"pociągnięcie z powrotem nie wróciło łódką");
    const {boat,farmer} = now;
    // Za krótko albo w złą stronę: łódka drgnie, odezwie się i wraca.
    await page.evaluate(() => { const real = beep; window.beeps = 0; beep = (...notes) => { beeps++; real(...notes); }; });
    for (const dx of [12,-60]) {
      const before = await page.evaluate(() => beeps);
      await g.pull(boat,[boat[0]+dx,boat[1]],null);
      await page.clock.fastForward(50);
      assert(await at()*Math.sign(dx)>3,"łódka nie drgnęła przy pociągnięciu o "+dx+": "+await at());
      await g.finger("touchEnd");
      assert(await page.evaluate(() => beeps)>before,"pociągnięcie o "+dx+" przeszło w ciszy");
      await g.rest();
      assert((await g.look()).past===2 && Math.abs(await at())<3,"pociągnięcie o "+dx+" nie odstawiło łódki na brzeg");
    }
    await g.pull(boat,[boat[0]+90,boat[1]],null);
    await page.clock.fastForward(50);
    assert(await at()>30,"łódka nie idzie za palcem: "+await at());
    await g.finger("touchCancel");
    await g.rest();
    now = await g.look();
    assert(now.past===2 && now.moves===2 && !now.mistakes && Math.abs(await at())<3,"przerwany gest policzył ruch albo zostawił łódkę na rzece");
    // Zwykłe stuknięcie w rolnika i w łódkę też wypływa.
    await page.touchscreen.tap(...farmer);
    await g.rest();
    assert((await g.look()).past===3,"stuknięty rolnik nie popłynął");
    await g.sail("tap");
    assert((await g.look()).past===4,"stuknięta łódka nie popłynęła");

    // Cała pierwsza plansza samym ciągnięciem, bez „Płyń!”.
    await g.tap("#resetBtn");
    const sway = async () => {
      const seen = [];
      await page.clock.runFor(400); // zaproszenie narasta i gaśnie łagodnie
      for (let i=0;i<8;i++) { await page.clock.fastForward(130); seen.push(await page.evaluate(() => boatAt.x)); }
      return Math.max(...seen)-Math.min(...seen);
    };
    assert(await sway()<1,"pusta łódka kołysze się na starcie");
    await g.board(0);
    assert((await g.look()).selected===1,"królik wciągnięty do łódki nie wsiadł");
    assert(await sway()>3,"łódka z pasażerem nie zaprasza do rejsu");
    heard = events.speaks.length;
    await g.sail("drag");
    assert(!g.said(heard).length,"na tej samej planszy lektor znowu przypomina o reszcie: "+g.said(heard));
    assert(await sway()>3,"łódka nie zaprasza do powrotu po resztę");
    await g.sail("drag");
    await g.board(1);
    await g.sail("drag");
    const result = events.levels.at(-1);
    assert(result?.success && result.level===1 && result.moves===3 && !result.mistakes,"plansza 1 nie przeszła bez „Płyń!”: "+JSON.stringify(result));

    // Zwierzę da się wyciągnąć, drugie się nie zmieści, a z drugiego brzegu nikt nie doskoczy.
    await goNext(page,"#nextBtn");
    const {who,boat:ship} = await g.look();
    await g.board(0);
    const [seated] = (await g.look()).who;
    await g.pull(seated,who[0]);
    await g.rest();
    assert((await g.look()).selected===0,"wyciągnięta gęś została w łódce");
    await g.board(0);
    heard = events.speaks.length;
    await g.board(1);
    assert((await g.look()).selected===1 && g.said(heard).join()===lines.full,"pełna łódka nie odpowiada: "+g.said(heard));
    // Pasażer ciągnięty na drugi brzeg zabiera łódkę ze sobą.
    const rider = (await g.look()).who[0];
    await g.pull(rider,[rider[0]+140,rider[1]]);
    await g.rest();
    now = await g.look();
    assert(now.past===1 && now.right===1,"pasażer pociągnięty za rzekę nie popłynął");
    await g.sail("drag");
    heard = events.speaks.length;
    await g.pull((await g.look()).who[0],ship);
    await g.rest();
    assert((await g.look()).selected===0 && g.said(heard).join()===lines.away,"zwierzę bez łódki nie odpowiada: "+g.said(heard));
    assert(await sway()<1,"łódka kołysze się, choć nikt na nią nie czeka");
    // Odłożone na własnym brzegu wraca na miejsce.
    const goat = (await g.look()).who[2];
    await g.pull(goat,[goat[0]+20,goat[1]-90]);
    await g.rest();
    now = await g.look();
    assert(!now.selected && Math.hypot(now.who[2][0]-goat[0],now.who[2][1]-goat[1])<4,"koza odłożona na trawę nie wróciła na miejsce");
    await g.close();
  }

  // Powód powrotu widać na brzegu i w pasku reguł. Po trzeciej kłótni „Łatwiej” cofa po trasie.
  async function quarrel() {
    const g = await river(reached(2)), {page,events} = g;
    assert(await g.label()==="11/44" && g.begun().level===3 && g.begun().step===11,"wilk, koza i kapusta powinny być jedenaste: "+await g.label());
    const {lines} = await g.texts();
    // Czerwone piksele krzyżyka nad parą.
    const cross = () => page.evaluate(() => {
      const x = (targets[1].x+targets[2].x)/2, y = Math.min(targets[1].y,targets[2].y)-size*.95;
      const {data} = ctx.getImageData((x-size*.4)*ratio,y*ratio,size*.8*ratio,size*.8*ratio);
      let red = 0;
      for (let i=0;i<data.length;i+=4) if (data[i]>190 && data[i+1]<80 && data[i+2]<80) red++;
      return red;
    });
    const before = await g.look(), gap = spots => Math.hypot(spots[1][0]-spots[2][0],spots[1][1]-spots[2][1]);
    for (let fail=1;fail<=3;fail++) {
      assert(await page.isHidden("#easier"),"„Łatwiej” jest już po próbie "+(fail-1));
      await g.board(0,"tap");
      const heard = events.speaks.length;
      await page.touchscreen.tap(...before.boat);
      for (let i=0;i<4;i++) await page.clock.fastForward(300);
      const now = await g.look();
      assert(gap(now.who)<before.size && gap(before.who)>before.size*1.5,"koza nie podeszła do kapusty: "+Math.round(gap(now.who)));
      assert(await cross()>60,"nad kozą i kapustą nie świeci się krzyżyk");
      assert((await page.locator("#rules .hot").allTextContents()).join()==="🐐✕🥬","pasek reguł nie wskazuje pary");
      if (fail===1) assert(g.said(heard).join()===lines.goat_cabbage,"kłótnię tłumaczy jedno zdanie: "+g.said(heard));
      await g.rest();
      const after = await g.look();
      assert(!after.past && !after.moves && after.mistakes===fail && !after.right && Math.abs(gap(after.who)-gap(before.who))<4,"po kłótni nie wszystko wróciło na start");
      assert(!await page.locator("#rules .hot").count(),"para świeci się po powrocie");
    }
    await g.tap("#easier");
    assert(await g.label()==="10/44" && g.begun().level===25,"„Łatwiej” nie cofa po trasie: "+await g.label());
    const all = await g.list(13);
    assert(all.length===44 && all.filter(b => b.open).length===13,"z listy da się wybrać "+all.filter(b => b.open).length+" plansz zamiast 13");
    assert(g.begun().level===26 && await g.label()==="13/44","trzynaste na liście to nie pies, kot i mysz");
    await g.close();
  }

  // „Łatwiej” znika po ↺. Gdy dziecko dalej błądzi, pulsuje przycisk, który widać.
  async function stillStuck() {
    const g = await river(reached(2)), exit = () => g.page.locator("[data-kids-exit]").evaluateAll(all => all.map(b => b.id).join());
    const fail = async () => { await g.board(0,"tap"); await g.sail("tap"); await g.rest(); };
    for (let i=0;i<3;i++) await fail();
    assert(await exit()==="easier","po trzech kłótniach nie pulsuje „Łatwiej”: "+await exit());
    await g.tap("#resetBtn");
    await fail();
    assert(await exit()==="lvlLabel" || await g.page.isVisible("#"+await exit()),"pulsuje schowany przycisk: "+await exit());
    await g.close();
  }

  // Waga i most: odmowa słowem i powrót łódki, a nie cisza.
  async function refusals() {
    const but = id => ({solved:RIVER.filter(i => i!==id)});
    let g = await river(but(5));
    const {lines} = await g.texts();
    await g.sail("drag");
    assert(g.said(-1).join()===lines.row && !(await g.look()).mistakes,"pusta łódka nie pyta o wioślarza: "+g.said(-1));
    await g.board(1);
    await g.board(2);
    await g.sail("drag");
    let now = await g.look();
    assert(now.past===0 && now.mistakes===1 && now.selected===6 && g.said(-1).join()===lines.heavy,"ciężka łódka nie wróciła na brzeg: "+g.said(-1));
    await g.close();

    g = await river(but(13));
    await g.sail("tap");
    assert(g.said(-1).join()===lines.lamp,"latarnia bez nikogo milczy: "+g.said(-1));
    await g.board(0);
    await g.board(1,"tap");
    await g.sail("drag");
    now = await g.look();
    assert(now.past===1 && now.right===3,"latarnia nie przeprowadziła pary przez most");
    await g.close();

    // Rycerz z misiem na początek i na dojście całej reszty zabraknie światła. To jedna pomyłka,
    // a dalszy marsz po ciemku i cofanie już jej nie mnożą.
    g = await river(but(13));
    for (const i of [2,3]) await g.board(i);
    await g.sail("drag");
    assert((await g.look()).mistakes===1 && g.said(-1).join()===lines.dark,"ruch, po którym zabraknie światła, nie jest pomyłką: "+g.said(-1));
    await g.board(2);
    await g.sail("tap");
    assert((await g.look()).past===2,"nie da się iść dalej po ciemku");
    for (const left of [1,0]) {
      await g.tap("#undoBtn");
      await g.rest();
      now = await g.look();
      assert(now.past===left && now.mistakes===1,"dalszy marsz albo cofanie liczy się jako pomyłka: "+JSON.stringify([now.past,now.mistakes]));
    }
    await crossRiver(g,13,0);
    const {success,level,mistakes} = g.events.levels.at(-1) || {};
    assert(success && level===14 && mistakes===1,"w wyniku mostu nie ma jednej pomyłki: "+JSON.stringify(g.events.levels));
    await g.close();
  }

  // Kran i zlew działają w obu kolejnościach, a każde dotknięcie coś robi.
  async function tapFirst() {
    let g = await water({solved:[20,21,22,23]});
    const {page,events} = g, {lines} = await g.texts();
    assert(g.begun().level===1,"zapis nie otworzył planszy z butelkami 5 i 2: "+JSON.stringify(g.begun()));
    const vols = async () => (await g.look()).vols.join();
    let heard = events.speaks.length;
    await g.touch("faucet");
    assert(g.said(heard).join()===lines.pick,"stuknięty kran milczy: "+JSON.stringify(g.said(heard)));
    await page.clock.runFor(300);
    assert(await page.evaluate(() => bottlePhys.every(b => b.lift>4)),"butelki nie unoszą się do kranu");
    await g.touch(0);
    assert(await vols()==="5,0","kran, potem butelka: butelka nie jest pełna, tylko "+await vols());
    heard = events.speaks.length;
    await g.touch("drain",0);
    assert(await vols()==="0,0","zlew, potem butelka: woda została, "+await vols());
    assert(!g.said(heard).length,"to samo zdanie padło dwa razy w cztery sekundy");
    await g.touch(0,"faucet");
    assert(await vols()==="5,0","butelka, potem kran przestały działać");
    // Drugie stuknięcie zakręca kran, więc butelka tylko się wybiera.
    await g.touch("faucet","faucet",1);
    assert(await vols()==="5,0" && (await g.look()).held===1,"zakręcony kran nadal leje");
    await g.touch(1);
    await g.carry("faucet",1);
    assert(await vols()==="5,2","kran przeciągnięty do butelki nie nalał: "+await vols());
    await g.carry("drain",1);
    assert(await vols()==="5,0","zlew przeciągnięty do butelki nie wylał: "+await vols());
    // Cofnięcie i nowy start zakręcają kran.
    await g.touch("faucet");
    await g.tap("#undoBtn");
    await g.touch(0);
    assert(await vols()==="5,2" && (await g.look()).held===0,"po cofnięciu kran nadal czeka na butelkę");
    await g.touch(0);
    await g.tap("#fillBtn");
    await g.tap("#resetBtn");
    await g.touch(0);
    assert(await vols()==="0,0","po starcie od nowa kran nadal czeka na butelkę");
    await g.touch(0);
    await g.tap("#fillBtn");
    await g.touch(0);
    assert(await vols()==="5,0","przycisk kranu, potem butelka: "+await vols());
    await g.close();

    // Trzy ruchy wystarczą. Po pięciu przelaniach tam i z powrotem wygrana jest, ale nie samodzielna.
    g = await water({solved:[20,21,22,23,0,3,2,1]});
    for (let n=0;n<5;n++) for (const way of [[0,1],[1,0]]) await g.carry(...way);
    for (const way of [[0,1],["drain",1],[0,1]]) await g.carry(...way);
    const {success,level,moves,mistakes} = g.events.levels.at(-1) || {};
    assert(success && level===25 && moves===13 && mistakes===2,"Błądzenie liczy się jak opanowanie: "+JSON.stringify(g.events.levels));
    await g.close();

    // Bez kranu: pusta butelka odpowiada też na przeciąganie.
    g = await water({solved:[20]});
    assert(g.begun().level===22 && g.begun().scored===false && g.begun().practice===true,"druga plansza trasy to nie oswojenie z przelewaniem: "+JSON.stringify(g.begun()));
    heard = g.events.speaks.length;
    await g.carry(1,0);
    assert(g.said(heard).join()===lines.dry,"przeciągnięta pusta butelka milczy");
    // Żarówka działa też tam, gdzie jedyny ruch jest ostatni.
    await g.tap("#hintBtn");
    assert(await g.page.textContent("#hintBtn")==="💡1" && g.saved().hints[22]===1 && (await g.look()).vols.join()==="3,0","żarówka na planszy z jednym ruchem nic nie pokazuje");
    await g.close();
  }

  // Stare zapisy: zaliczenia, gwiazdki i zużyte żarówki zostają przy swoich planszach, a start jest na nowych.
  async function oldSaves() {
    let g = await river({solved:[0,1,2],hints:{0:2,3:1},hintsAtWin:{0:2},maxUnlocked:3,curLevel:3,courseSig:"16:stary"});
    assert(await g.label()==="3/44" && g.begun().level===19,"stary zapis przeprawy nie otworzył nowej planszy: "+await g.label());
    let all = await g.list(12);
    assert(all.map((b,i) => b.done ? i+1 : 0).filter(Boolean).join()==="1,2,11","zaliczenia przeprawy są przy złych planszach");
    assert(all.filter(b => b.open).length===14,"otwarte plansze przeprawy: "+all.filter(b => b.open).length+" zamiast 14");
    assert(g.begun().level===4 && await g.page.textContent("#hintBtn")==="💡1","lis, gęś i ziarno odzyskały żarówkę");
    await g.list(1);
    assert(await g.page.textContent("#hintBtn")==="💡0","pierwsza plansza przeprawy odzyskała żarówki");
    assert(g.saved().solved.join()==="0,1,2" && g.saved().hints[0]===2 && g.saved().hintsAtWin[0]===2,"zapis przeprawy się zmienił");
    // Powtórka zaliczonej planszy przetrwa wyjście z gry.
    const later = g.saved();
    await g.close();
    g = await river(later);
    assert(await g.label()==="1/44","wybrana powtórka zginęła po wyjściu");
    await g.close();

    g = await water({lang:"pl",solved:[0,1],stars:{0:3,1:2},hints:{1:2,3:1},hintsAtWin:{1:2},maxUnlocked:2,curLevel:2,courseSig:"20:stary"});
    assert(await g.label()==="1/25" && g.begun().level===21,"stary zapis przelewania nie otworzył nowej planszy: "+await g.label());
    all = await g.list(7);
    assert(all.map((b,i) => b.done ? i+1 : 0).filter(Boolean).join()==="5,8","zaliczenia przelewania są przy złych planszach");
    assert(all[4].text.endsWith("⭐⭐⭐") && !all[7].text.endsWith("⭐⭐⭐"),"gwiazdki są przy złych planszach");
    assert(all.length===25 && all.filter(b => b.open).length===11,"otwarte plansze przelewania: "+all.filter(b => b.open).length+" zamiast 11");
    assert(g.begun().level===3 && await g.page.textContent("#hintBtn")==="💡1","plansza z trzema butelkami odzyskała żarówkę");
    await g.list(5);
    assert(await g.page.textContent("#hintBtn")==="💡","plansza z butelkami 5 i 2 odzyskała żarówki");
    const {solved,stars,hints} = g.saved();
    assert(solved.join()==="0,1" && stars[0]===3 && stars[1]===2 && hints[1]===2 && hints[3]===1,"zapis przelewania się zmienił");
    await g.close();

    // Nowy gracz ma na start cztery plansze, jak dotąd.
    for (const start of [river,water]) {
      g = await start();
      all = await g.list();
      assert(all.filter(b => b.open).length===4,"nowy zapis otwiera "+all.filter(b => b.open).length+" plansz zamiast 4");
      await g.close();
    }
  }

  // Odcinek trasy najkrótszą drogą z osobnego modelu. Pozostałe plansze są już zaliczone.
  // Każdy ruch idzie innym gestem: ciągnięcie, stuknięcie i przycisk mają znaczyć to samo.
  async function route(path,best,from,to,play,start) {
    const g = await start({solved:path.filter((_,k) => k<from || k>=to)}), {page,events} = g;
    for (let k=from;k<to;k++) {
      const id = path[k], info = g.begun();
      assert(await g.label()===(k+1)+"/"+path.length && info.level===id+1 && info.step===k+1,"na miejscu "+(k+1)+" stoi plansza "+JSON.stringify(info));
      const moves = await play(g,id,k);
      assert(moves===best[id],"plansza "+id+" ma "+moves+" ruchów zamiast "+best[id]);
      const result = events.levels.at(-1);
      assert(events.levels.length===k-from+1 && result.success && result.level===id+1 && result.moves===moves && !result.mistakes && !result.hints,
        "zły wynik planszy "+id+": "+JSON.stringify(result));
      await page.clock.fastForward(600); // okno wygranej otwiera się z opóźnieniem
      if (k<to-1) await goNext(page,"#nextBtn");
    }
    assert(events.progress.at(-1).done && events.progress.at(-1).score===path.length,"koniec trasy nie jest końcem");
    // Każde zdanie przelewania jest już nagrane. Bez paczki głosowej nie ma czego sprawdzać.
    if (start===water) {
      const mute = await page.evaluate(said => KidsBridge.hasVoiceClip(LINES.pl.intro,"pl-PL") ? said.filter(s => !KidsBridge.hasVoiceClip(s.text,s.lang)) : [],
        [...events.speaks,...events.speakSeqs.flat()]);
      assert(!mute.length,"brakuje nagrania: "+JSON.stringify(mute));
    }
    await g.close();
  }
  async function crossRiver(g,id,k) {
    const board = await g.page.evaluate(i => { const {names,cap,farmer,weights,limit,times,keepers,begin} = LEVELS[i]; return {names,cap,farmer,weights,limit,times,keepers,begin}; },id);
    const path = voyage(board);
    for (const [n,crew] of path.entries()) {
      const {right} = await g.look();
      for (const i of crew) await g.board(i,(n+i+k)%2 ? "tap" : "drag");
      await g.sail(["drag","tap","go"][(n+k)%3]);
      assert((await g.look()).right===crew.reduce((mask,i) => mask^1<<i,right),"plansza "+id+", rejs "+(n+1)+": zły brzeg");
    }
    return path.length;
  }
  async function pourWater(g,id,k) {
    const board = await g.page.evaluate(i => LEVELS[i],id), path = measure(board);
    let now = board.start;
    for (const [n,[from,to]] of path.entries()) {
      now = pour(board,now,from,to);
      // Pierwsze pięć plansz przechodzi samym przeciąganiem.
      if (k<5 || (n+k)%2) await g.carry(from,to); else await g.touch(from,to);
      assert((await g.look()).vols.join()===now.join(),"plansza "+id+", ruch "+(n+1)+": "+(await g.look()).vols+" zamiast "+now);
    }
    return path.length;
  }

  // Nowe plansze i to, że od ósmego miejsca losowe przelewanie przegrywa.
  async function boards() {
    let g = await river();
    const {ferries,chapters} = await g.page.evaluate(() => ({chapters:CHAPTERS.map(([,boards]) => boards),
      ferries:LEVELS.map(({names,cap,farmer,weights,limit,times,keepers,begin,practice}) => ({names,cap,farmer,weights,limit,times,keepers,begin,practice}))}));
    assert(ferries.length===44 && chapters.flat().join()===RIVER.join() && await g.label()==="1/44","trasa przeprawy: "+chapters.flat());
    // Jedna zasada na rozdział, a każda na co najmniej trzech planszach. Liczba miejsc rośnie raz i nie wraca.
    const rule = b => b.times ? "most" : b.weights ? "waga" : b.keepers ? "straż" : b.farmer ? "rolnik "+b.cap : "bez rolnika";
    for (const boards of chapters) {
      const rules = new Set(boards.map(id => rule(ferries[id])));
      assert(boards.length>=3 && rules.size===1,"rozdział miesza zasady: "+boards+" → "+[...rules]);
    }
    const order = RIVER.map(id => rule(ferries[id])).filter((x,i,list) => x!==list[i-1]);
    assert(order.join()==="rolnik 1,rolnik 2,bez rolnika,waga,straż,most","zasady wracają albo zmieniają kolejność: "+order);
    // Pierwsza kłótnia jest jedna, a druga dochodzi dopiero po niej.
    const fights = chapters.slice(0,4).map(boards => boards.map(id => ferries[id].names.filter(name => ferries[id].names.includes(CHASE[name])).length));
    assert(JSON.stringify(fights)==="[[0,0,0],[1,1,1,1],[2,2,2],[2,2,2,2]]","kłótnie dochodzą za szybko: "+JSON.stringify(fights));
    await g.close();
    g = await water();
    const bottles = await g.page.evaluate(() => LEVELS);
    assert(bottles.length===25 && await g.label()==="1/25","przelewanie ma "+bottles.length+" plansz zamiast 25");
    await g.close();
    let seed = 7;
    const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
    // Losowy gracz nie przejdzie połowy przeprawy. Plansz, na których nie da się pomylić, nie oceniamy.
    let lost = 0;
    for (const id of RIVER) {
      const board = ferries[id], crossings = Array.from({length:board.cap+1},(_,n) => n).filter(n => n || board.farmer);
      let lucky = 0;
      for (let game=0;game<200;game++) {
        let spot = {at:board.names.map((_,i) => (board.begin?.right || 0)>>i&1),side:board.begin?.side || 0,time:0};
        for (let n=0;n<3*CROSSINGS[id] && !spot.at.every(Boolean);n++) {
          const here = [...board.names.keys()].filter(i => spot.at[i]===spot.side), ways = crossings.flatMap(n => crews(here,n));
          spot = ferry(board,spot,ways[random(ways.length)]) || spot;
        }
        if (spot.at.every(Boolean)) lucky++;
      }
      if (lucky<35) lost++;
      assert(lucky<60 || board.practice,"losowy gracz wygrywa ocenianą planszę "+id+" "+lucky+" razy na 200");
    }
    assert(lost>22,"losowy gracz przegrywa tylko "+lost+" z 44 plansz przeprawy");
    for (const id of WATER.slice(7)) {
      const board = bottles[id];
      let lucky = 0;
      for (let game=0;game<200;game++) {
        for (let water=board.start,n=0;n<3*POURS[id] && !measured(board,water);n++) {
          const ways = pours(board,water);
          water = ways[random(ways.length)][1];
          if (measured(board,water)) lucky++;
        }
      }
      assert(lucky<35,"losowe przelewanie wygrywa planszę "+id+" "+lucky+" razy na 200");
    }
  }

  // Trzy ekrany: lista mieści się cała, palec ma w co trafić, a pod ⬅ nic nie leży.
  async function screens() {
    for (const size of [[411,840],[360,740],[840,385]]) for (const [start,solved] of [[river,RIVER],[water,WATER]]) {
      const g = await start({solved:solved.slice(0,-1)},size), where = size.join("×");
      const all = await g.list(solved.length-1);
      assert(all.every(b => b.open && b.fits),where+": lista plansz się nie mieści");
      const hidden = await g.page.evaluate(() => [...document.querySelectorAll("button")].filter(b => {
        const r = b.getBoundingClientRect();
        return b.offsetParent && (r.x<68 && r.y<56 || r.right>innerWidth || r.bottom>innerHeight);
      }).map(b => b.id));
      assert(!hidden.length,where+": pod ⬅ albo poza ekranem jest "+hidden);
      await g.close();
    }
  }

  const problems = [], jobs = [
    ["Przeprawa, łódka za palcem",boatFollowsFinger], ["Przeprawa, kłótnia",quarrel], ["Przeprawa, odmowa",refusals], ["Przeprawa, wyjście",stillStuck],
    ["Przelewanie, kran i zlew",tapFirst], ["Stare zapisy",oldSaves], ["Plansze",boards], ["Ekrany",screens],
    ...[[0,7],[7,12],[12,18],[18,25],[25,30],[30,33],[33,36],[36,39],[39,44]].map(([a,b]) => ["Trasa przeprawy "+(a+1)+"–"+b,() => route(RIVER,CROSSINGS,a,b,crossRiver,river)]),
    ...[[0,12],[12,16],[16,20],[20,23],[23,25]].map(([a,b]) => ["Trasa przelewania "+(a+1)+"–"+b,() => route(WATER,POURS,a,b,pourWater,water)])
  ];
  await Promise.all(Array.from({length:6},async () => {
    for (let job;(job = jobs.shift());) await job[1]().catch(error => problems.push(job[0]+": "+String(error.message).split("\n")[0]));
  }));
  assert(!problems.length,"\n    "+problems.sort().join("\n    "));
  return "44 przeprawy i 25 pomiarów dotykiem, gesty, kłótnie, kran w obu kolejnościach i stare zapisy";
}
