// „Warsztat twórczy”: farby, lustra i rytmy, od dwóch kropli do całej orkiestry. Trasę test przechodzi palcem i tylko z tego, co widać i słychać:
// kolor dobiera do próbki, odbicie i obrót liczy tu od nowa z kratek na płótnie, a melodię rozpoznaje z zagranych dźwięków.
// Dotknięcia bez skutku i rozmiar próbki sprawdza replies_flow.mjs.
import {gentleCurve} from "./curve.mjs";

const PHONE = [411,840], NARROW = [360,740], WIDE = [840,385];
// Czego uczy polecenie: lustro z prawej, woda pod spodem, oba lustra naraz albo skrzydła obracane w prawo.
const AXES = {"|":[19,20,7,26,11],"-":[21,8],"+":[22,23,9],"@":[24,25,10]};
const NAMES = {"|":"lustro","-":"woda","+":"dwa lustra","@":"obrót"};
const axisOf = id => Object.keys(AXES).find(axis => AXES[axis].includes(id));
const TEMPO = .46;

// Kratki, które mają mieć ten sam kolor co dana kratka: odbicia albo kolejne ćwierci obrotu w prawo.
function family(axis,n,[x,y]) {
  const turn = ([x,y]) => [n-1-y,x], quarter = turn([x,y]), half = turn(quarter);
  return {"|":[[n-1-x,y]],"-":[[x,n-1-y]],"+":[[n-1-x,y],[x,n-1-y],[n-1-x,n-1-y]],"@":[quarter,half,turn(half)]}[axis];
}
// Gotowa część wzoru: lewa połowa, górna połowa albo lewa górna ćwiartka.
const inGiven = (axis,n,[x,y]) => (axis==="-" || x<n/2) && (axis==="|" || y<n/2);

// Działa w stronie. Zapisuje każdy zagrany dźwięk: jaki instrument i kiedy ma zabrzmieć.
function ear() {
  window.played = [];
  const set = AudioParam.prototype.setValueAtTime, tone = OscillatorNode.prototype.start, noise = AudioBufferSourceNode.prototype.start;
  AudioParam.prototype.setValueAtTime = function(value,at) { this.pitch ??= value; return set.call(this,value,at); };
  OscillatorNode.prototype.start = function(at) {
    const name = {153:"drum",784:"high",523:"low"}[Math.floor(this.frequency.pitch)];
    if (name) played.push([name,at]);
    return tone.call(this,at);
  };
  AudioBufferSourceNode.prototype.start = function(at) {
    if (!played.some(([name,since]) => name==="clap" && at-since<.05)) played.push(["clap",at]);
    return noise.call(this,at);
  };
}

export async function studioFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  async function open([width,height],save) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,deviceScaleFactor:2}), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const stateBox = {raw:save ? JSON.stringify(save) : ""}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(ear);
    await page.goto("https://kids.local/warsztat-tworczy/index.html",{waitUntil:"load"});
    await startGame(page);
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail));
    // Palec trafia w środek tego, co widać na wierzchu, także w wyszarzoną żarówkę.
    async function tap(selector) {
      const at = await page.evaluate(selector => {
        const el = document.querySelector(selector), r = el?.getBoundingClientRect(), x = r?.x+r?.width/2, y = r?.y+r?.height/2;
        return el?.contains(document.elementFromPoint(x,y)) && [x,y];
      },selector);
      assert(at,"Nie da się dotknąć "+selector+" na planszy "+await level());
      await page.touchscreen.tap(...at);
    }
    const level = () => page.evaluate(() => state.level);
    const heard = () => page.evaluate(() => window.played);

    // Farby: krople w kolorach, które razem dają próbkę, potem kółko w misce i pędzel na obrazku.
    async function paint() {
      const drops = await page.evaluate(() => {
        const sample = getComputedStyle($("target")).backgroundColor.replace(/ /g,""), found = [];
        (function mix(drops) {
          if (drops.length>1 && rgb(drops)===sample) found.push(drops);
          if (drops.length<3) for (let i=drops.at(-1) ?? 0;i<tubeNames.length;i++) mix([...drops,i]);
        })([]);
        return found;
      });
      assert(drops.length===1,"Próbkę planszy "+await level()+" dają mieszanki: "+JSON.stringify(drops));
      for (const i of drops[0]) await tap("#tube"+i);
      await tap("#mixBtn");
      await page.waitForFunction(() => mixed);
      await tap("#paintBtn");
      return drops[0];
    }

    // Kolor każdej kratki prosto z płótna. Środek kratki po kropkach ma kolor kropki, a jej brzeg jest jeszcze pusty.
    const grid = () => page.evaluate(() => {
      const board = $("board"), c = board.getContext("2d"), size = board.width/n, box = board.getBoundingClientRect();
      const near = (x,y) => {
        const [r,g,b] = c.getImageData(Math.round(x),Math.round(y),1,1).data;
        const far = color => [1,3,5].reduce((sum,k,j) => sum+Math.abs(parseInt(color.slice(k,k+2),16)-[r,g,b][j]),0);
        const best = colors.map(far);
        return Math.min(...best)<30 ? best.indexOf(Math.min(...best)) : 0;
      };
      const tiles = Array.from({length:n},(_,y) => Array.from({length:n},(_,x) => ({at:[box.x+(x+.5)*box.width/n,box.y+(y+.5)*box.height/n],
        color:near((x+.2)*size,(y+.5)*size),dot:near((x+.5)*size,(y+.5)*size)})));
      return {n,tiles};
    });
    async function pick(color) {
      if (await page.getAttribute("#color"+color,"aria-pressed")!=="true") await tap("#color"+color);
    }
    // Zwraca, ile kratek trzeba było pomalować samemu.
    async function draw(id) {
      const axis = axisOf(id), {n,tiles} = await grid(), name = "Plansza "+id+": ";
      const all = tiles.flatMap((row,y) => row.map((_,x) => [x,y])), part = all.filter(at => inGiven(axis,n,at)), look = ([x,y]) => tiles[y][x];
      const dots = part.filter(at => look(at).dot && !look(at).color);
      if (dots.length) {
        assert(!all.some(at => look(at).color),name+"zanim dziecko zacznie, coś jest już pomalowane");
        for (const at of dots) {
          await pick(look(at).dot);
          await page.touchscreen.tap(...look(at).at);
          const now = (await grid()).tiles;
          for (const [x,y] of [at,...family(axis,n,at)]) assert(now[y][x].color===look(at).dot,name+"kratka "+at+" nie odbija się w "+[x,y]);
        }
        return dots.length;
      }
      let painted = 0;
      for (const at of part) for (const [x,y] of family(axis,n,at)) {
        if (tiles[y][x].color===look(at).color) continue;
        await pick(look(at).color);
        await page.touchscreen.tap(...tiles[y][x].at);
        painted++;
      }
      return painted;
    }

    // Miejsce pola w siatce rytmu: kolumna 0 to obrazki instrumentów.
    const field = (row,column) => page.evaluate(([row,column]) => {
      const box = $("beats").getBoundingClientRect(), {columns,block,width,height} = gridGeometry(), at = column-1;
      return [box.x+(column ? at%columns*50+75 : 25)*box.width/width,box.y+(Math.floor(at/columns)*block*(column>0)+49+row*50)*box.height/height];
    },[row,column]);
    // Który wiersz jak brzmi, mówi dotknięcie obrazka po lewej.
    async function instruments() {
      const names = [];
      for (let row=0;row<await page.evaluate(() => rows.length);row++) {
        const before = (await heard()).length;
        await page.touchscreen.tap(...await field(row,0));
        await page.waitForFunction(count => played.length>count,before);
        names.push((await heard())[before][0]);
      }
      return names;
    }
    // Melodia z głośnika: w którym kroku co zagrało. Każda zaczyna się dźwiękiem, a nie ciszą.
    async function listen() {
      const before = (await heard()).length;
      const {calls,first} = await page.evaluate(() => ({calls:$("modelBtn").matches(".invite"),
        first:CHAPTERS.find(ids => modeOf(ids[0])==="music").includes(state.level)}));
      assert(calls===first,"Przycisk wzoru na planszy "+await level()+(calls ? " pulsuje także po pierwszym rozdziale z muzyką" : " nie zaprasza, zanim dziecko go posłucha"));
      await tap("#modelBtn");
      await page.waitForFunction(() => !playback,null,{timeout:10000});
      assert(!await page.evaluate(() => $("modelBtn").matches(".invite")),"Przycisk wzoru zaprasza jeszcze po wysłuchaniu");
      const notes = (await heard()).slice(before), since = Math.min(...notes.map(([,at]) => at));
      return new Set(notes.map(([name,at]) => name+Math.round((at-since)/TEMPO)));
    }
    // Zwraca, ile kroków trzeba rozpoznać ze słuchu, i wszystko, co zagrało.
    async function play() {
      const names = await instruments(), tune = await listen(), {steps,on,fixed} = await page.evaluate(() => ({steps:n,on:[...cells],fixed:cells.map((_,i) => locked(i))}));
      const wrong = new Set();
      for (const [row,name] of names.entries()) for (let step=0;step<steps;step++) {
        const i = row*steps+step, sounds = tune.has(name+step);
        if (sounds===!!on[i]) continue;
        assert(!fixed[i],"Gotowy początek melodii "+await level()+" nie zgadza się ze wzorem");
        wrong.add(step);
        await page.touchscreen.tap(...await field(row,step+1));
      }
      return {tune:[...tune],names,steps,wrong:wrong.size,free:fixed.filter(f => !f).length/names.length};
    }

    async function solve(id) {
      const mode = await page.evaluate(() => mode);
      const result = mode==="paint" ? {drops:await paint()} : mode==="pixels" ? {painted:await draw(id)} : await play();
      if (mode!=="paint") await tap("#checkBtn");
      await page.waitForSelector("#nextBtn");
      return {id,mode,...result};
    }
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,actions,tap,level,heard,grid,field,instruments,listen,solve,stateBox,clean,close:() => ctx.close()};
  }
  async function using(size,save,play) {
    const g = await open(size,save);
    try { const result = await play(g); g.clean(); return result; }
    finally { await g.close(); }
  }

  const facts = await using(PHONE,null,({page}) => page.evaluate(() => ({chapters:CHAPTERS,path:PATH,free:FREE,practice:PRACTICE,
    modes:PATH.map(modeOf),names:PATH.map(id => LINES.pl["m"+id]),intros:PATH.map(id => lessons[id]),lines:LINES.pl})));
  const {path} = facts, stepOf = id => path.indexOf(id)+1;
  assert(path.length===34 && new Set(path).size===34 && !path.includes(17) && Array.from({length:16},(_,i) => i+1).every(id => path.includes(id)),"Trasa zgubiła dawną planszę: "+path);
  assert(new Set(facts.names).size===34 && facts.intros.every(key => facts.lines[key]),"Plansza bez nazwy albo bez polecenia");

  // Cała trasa palcem, kawałkami na trzech ekranach: od pierwszej planszy bez zapisu, dalej z zaliczonym początkiem.
  async function walk(size,ids) {
    const before = path.slice(0,stepOf(ids[0])-1), seen = [];
    await using(size,before.length ? {level:before.at(-1),lang:"pl",done:before,hints:{},gallery:[],studio:"pixels"} : null,async g => {
      for (const id of ids) {
        const now = g.actions("level_start").at(-1), practice = facts.practice.includes(id);
        assert(now.level===id && now.step===stepOf(id) && now.practice===practice && now.scored===!practice,"Zamiast planszy "+id+" (krok "+stepOf(id)+") jest "+JSON.stringify(now));
        assert((await g.page.textContent("#lvlLabel")).includes(stepOf(id)+" / 34"),"Licznik planszy "+id+": "+await g.page.textContent("#lvlLabel"));
        seen.push(await g.solve(id));
        const result = g.events.levels.at(-1);
        assert(result?.level===id && result.success && !result.mistakes,"Plansza "+id+" po dobrym rozwiązaniu: "+JSON.stringify(result));
        if (id!==ids.at(-1)) await goNext(g.page,"#nextBtn");
      }
      assert(JSON.parse(g.stateBox.raw).done.join()===[...before,...ids].join(),"Zapis po trasie: "+g.stateBox.raw);
    });
    return seen;
  }
  const from = id => path.indexOf(id), slices = [[PHONE,0,from(22)],[NARROW,from(22),from(29)],[WIDE,from(29),from(32)],[PHONE,from(32)]];
  const seen = (await Promise.all(slices.map(([size,...cut]) => walk(size,path.slice(...cut))))).flat(), board = id => seen.find(b => b.id===id);

  // Jedna nowa rzecz na planszę, policzona z tego, co trzeba było zrobić palcem.
  const parts = mode => facts.chapters.filter(ids => board(ids[0]).mode===mode).map(ids => ids.map(board));
  gentleCurve(assert,"Farby",parts("paint"),{fewer:{"trzy krople":2,"trzy farby":2},
    uses:({drops}) => ["mieszanie",drops.length>2 && "trzy krople",new Set(drops).size>2 && "trzy farby"]});
  gentleCurve(assert,"Lustra",parts("pixels"),{fewer:{woda:2,naprawianie:2},effort:({painted}) => painted,
    uses:({id}) => [NAMES[axisOf(id)],["repairOne","repair"].includes(facts.intros[stepOf(id)-1]) && "naprawianie"]});
  gentleCurve(assert,"Muzyka",parts("music"),{fewer:{melodia:2,"gotowy początek":2,"zła nuta":2,"bębenek z melodią":2},effort:({free}) => free,
    uses({tune,names,steps,wrong,free}) {
      const tones = names.includes("high"), beats = names.includes("drum"), at = tune.map(sound => sound.replace(/\D/g,""));
      return [beats && "rytm",tones && "melodia",free<steps && "gotowy początek",!beats && free===steps && wrong===1 && "zła nuta",
        tones && beats && "bębenek z melodią",new Set(at).size<at.length && "dwa dźwięki naraz"];
    }});

  // Gracz bez pomysłu. Losuje każdą planszę od nowa i niczego nie słucha ani nie odbija.
  const guess = () => using(PHONE,null,async ({page}) => {
    const wins = await page.evaluate(() => Object.fromEntries(PATH.filter(id => modeOf(id)!=="paint").map(id => {
      const bots = mode => mode==="pixels"
        ? [...new Set(goal)].map(color => cells.map((value,i) => locked(i) ? value : color))
        : [cells.map((value,i) => locked(i) ? value : 1),cells.map((value,i) => locked(i) ? value : 0),cells.slice(),
          cells.map((value,i) => locked(i) ? value : +(i<n)),cells.map((value,i) => locked(i) ? value : +(i%n%rows.length===Math.floor(i/n)))];
      let best = 0;
      const won = Array(8).fill(0);
      for (let k=0;k<120;k++) {
        start(id);
        bots(mode).forEach((cells,b) => { won[b] += cells.every((value,i) => value===goal[i]); });
      }
      return [id,Math.max(...won)/120];
    })));
    for (const [id,rate] of Object.entries(wins)) assert(rate<.3,"Plansza "+id+" daje się wygrać bez słuchania i patrzenia: "+rate);
  });

  // Bez wysłuchania wzoru gra nie ocenia, nawet gdy wszystko stoi dobrze.
  const deaf = () => using(PHONE,{level:12,lang:"pl",done:path.filter(id => id!==27),hints:{},gallery:[],studio:"pixels"},async g => {
    const answer = await g.page.evaluate(() => goal.flatMap((on,i) => on ? [i] : []));
    for (const i of answer) await g.page.touchscreen.tap(...await g.field(0,i+1));
    await g.tap("#checkBtn");
    assert(!g.events.levels.length && await g.page.textContent("#message")===facts.lines.listenFirst,"Rytm zaliczony bez słuchania");
    await g.listen();
    await g.tap("#checkBtn");
    assert(g.events.levels.at(-1)?.success,"Rytm po wysłuchaniu nie przechodzi");
  });

  // Trzy pudła: „Łatwiej” prowadzi na poprzednią planszę tego samego rodzaju. Podpowiedź pokazuje kropkę, a zużytych nie oddaje ↺.
  const help = () => using(PHONE,{level:20,lang:"pl",done:path.slice(0,stepOf(7)-1),hints:{},gallery:[],studio:"pixels"},async g => {
    assert(await g.level()===7,"Zapis z dwoma zaczarowanymi lustrami otwiera "+await g.level());
    for (let i=0;i<3;i++) await g.tap("#checkBtn");
    assert((await g.page.textContent("#easier"))===facts.lines.m20,"Po trzech pudłach łatwiejsza plansza to "+await g.page.textContent("#easier"));
    await g.tap("#easier");
    assert(await g.level()===20,"„Łatwiej” prowadzi na "+await g.level());
    await g.tap("#lvlLabel");
    await g.tap("#level19");
    const marks = [];
    for (let i=0;i<3;i++) { await g.tap("#hintBtn"); marks.push(await g.page.evaluate(() => [hint%n,Math.floor(hint/n),goal[hint]])); }
    assert(marks.every(([x,,color]) => x<2 && color) && marks[0].join()!==marks[1].join() && marks[1].join()===marks[2].join(),"Podpowiedzi w lustrze: "+JSON.stringify(marks));
    await g.tap("#resetBtn");
    assert(await g.page.textContent("#hintBtn")==="💡0" && JSON.parse(g.stateBox.raw).hints[19]===2,"↺ oddaje podpowiedzi");
  });

  // Dawny zapis z 16 planszami: nic nie ginie, a gra po kolei pokazuje to, co nowe. Potem wolna pracownia.
  const old = () => using(PHONE,{level:16,lang:"pl",done:Array.from({length:16},(_,i) => i+1),hints:{7:2},gallery:[],studio:"pixels",courseSig:"16:lq4y9c"},async g => {
    assert(g.events.course.join()==="16,34","Rodzic widzi "+g.events.course);
    for (const id of [18,19,20,21]) {
      assert(await g.level()===id,"Dawny zapis prowadzi na "+await g.level()+" zamiast "+id);
      await g.solve(id);
      await goNext(g.page,"#nextBtn");
    }
    const {done,hints} = JSON.parse(g.stateBox.raw);
    assert(done.length===20 && hints[7]===2 && await g.level()===22,"Dawny zapis po czterech nowych: "+g.stateBox.raw);
    await g.tap("#lvlLabel");
    await g.tap("#level17");
    await g.page.waitForFunction(() => state.level===17);
    const studio = g.actions("level_start").at(-1);
    assert(studio.level===17 && studio.mode==="sandbox" && studio.scored===false && !("step" in studio),"Wolna pracownia: "+JSON.stringify(studio));
  });

  // Lista plansz i siatki na trzech ekranach.
  const layout = size => using(size,{level:7,lang:"pl",done:path.filter(id => id!==30),hints:{},gallery:[],studio:"pixels"},async g => {
    const misfits = () => g.page.evaluate(() => [...document.querySelectorAll($("modal").open ? "#modal button" : "#app button")].flatMap(el => {
      const r = el.getBoundingClientRect();
      if (!el.checkVisibility()) return [];
      return r.width<43.9 || r.height<43.9 || r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight || r.left<68 && r.top<56
        ? [(el.id || el.textContent)+" "+[r.x,r.y,r.width,r.height].map(Math.round)] : [];
    }).join("; "));
    const small = await g.page.evaluate(() => {
      const now = state.level, found = Object.keys(songs).map(id => {
        start(+id);
        const {width,height} = gridGeometry(), box = $("beats").getBoundingClientRect();
        return [id,Math.min(50*box.width/width,50*box.height/height)];
      }).filter(([,side]) => side<44);
      start(now);
      return found.map(([id,side]) => id+": "+Math.round(side)+" px");
    });
    assert(!small.length,"Za małe pola rytmu na "+size+", plansza "+small);
    assert(!await misfits(),"Na "+size+": "+await misfits());
    await g.tap("#lvlLabel");
    const list = await g.page.evaluate(() => [...document.querySelectorAll("#levels button")].map(b => b.id.slice(5)+(b.matches(".completed") ? "✓" : "")));
    assert(list.join()===[...path.map(id => id+(id===30 ? "" : "✓")),17].join(),"Lista plansz: "+list);
    assert(!await misfits(),"Lista na "+size+": "+await misfits());
  });

  await Promise.all([guess(),deaf(),help(),old(),...[PHONE,NARROW,WIDE].map(layout)]);
  return path.length+" plansz palcem, odbicia i melodie rozpoznane od nowa, "+facts.practice.length+" bez oceny";
}
