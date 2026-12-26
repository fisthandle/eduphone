// Żarówka na zwykłych trasach robota. Przed własnym przejazdem przypomina cel, potem świeci miejsce na planszy,
// a za drugim razem pokazuje klocek. Wybrane trasy przechodzi palec, a wszystkie 210 ocenia niezależny solver.
const STEP = {L:[0,-1], U:[-1,0], D:[1,0], R:[0,1]};
const CRASH = -1, POOR = -2, WIN = -3;
const times = block => Number(block[1] || 1);
const choices = (dirs,repeat) => [...dirs].flatMap(d => ["",2,3,4].slice(0,repeat).map(n => d+n));
const spread = (block,fn) => (block[0]==="F" ? fn.map(part => spread(part)).join("") : block[0]).repeat(times(block));
const starts = (list,head) => head.every((block,i) => list[i]===block);
const blocksOf = program => program.split(" ").filter(Boolean);

// Niezależny robot. Stan to pole i maska zebranych rzeczy.
function world(b) {
  const W = b.rows[0].length, H = b.rows.length, tiles = b.rows.join("");
  const bag = [...tiles].flatMap((tile,at) => "*kp".includes(tile) ? [at] : []);
  const holds = (got,tile) => bag.some((at,n) => tiles[at]===tile && got>>n&1);
  function walk(state,dirs) {
    let at = state%64, got = state>>6;
    for (const d of dirs) {
      const r = Math.floor(at/W)+STEP[d][0], c = at%W+STEP[d][1], tile = r<0 || c<0 || r>=H || c>=W ? "#" : tiles[at = r*W+c];
      if ("#~!".includes(tile) || tile==="g" && !holds(got,"k") || tile==="b" && !holds(got,"p")) return CRASH;
      if ("*kp".includes(tile)) got |= 1<<bag.indexOf(at);
      if (tile==="G") return bag.every((star,n) => tiles[star]!=="*" || got>>n&1) ? WIN : POOR;
    }
    return at+64*got;
  }

  // Krok po kroku: który klocek (i) i która część wzoru (j) rysuje odcinek i co robot przy tym dostaje.
  function trace(main,fn) {
    const steps = [];
    let state = tiles.indexOf("S");
    for (const [i,block] of main.entries()) for (let n=0; n<times(block); n++)
      for (const [j,part] of block[0]==="F" ? fn.entries() : [[-1,block[0]]]) for (let m=0; m<times(part); m++) {
        const next = walk(state,part[0]), r = Math.floor(state%64/W), c = state%64%W, to = [r+STEP[part[0]][0],c+STEP[part[0]][1]];
        steps.push({i, j, edge:b.rows[to[0]]?.[to[1]] ? [[r,c],to].sort().join(" ") : "", end:next,
          thing:next===WIN || next===POOR || next>=0 && next>>6!==state>>6 ? to.join() : ""});
        if (next<0) return steps;
        state = next;
      }
    return steps;
  }

  // Wszystkie programy, które mieszczą się na półkach i dowożą robota do flagi. Na 210 trasach jest ich niecały tysiąc.
  const parts = choices("LUDR",b.fnRepeat), fixed = b.fixed || [], all = [];
  let patterns = [fixed];
  for (let n=fixed.length; n<b.fnSize; n++) patterns = patterns.flatMap(fn => parts.map(part => [...fn,part]));
  for (const fn of patterns) {
    const known = new Map(), blocks = choices(b.fnSize ? "LUDRF" : "LUDR",b.repeat).map(block => [block,spread(block,fn)]);
    const ends = (state,room) => {
      const key = state*8+room;
      if (!known.has(key)) known.set(key,blocks.flatMap(([block,dirs]) => {
        const next = walk(state,dirs);
        return next===WIN ? [[block]] : next<0 || room===1 ? [] : ends(next,room-1).map(rest => [block,...rest]);
      }));
      return known.get(key);
    };
    all.push(...ends(tiles.indexOf("S"),b.limit).map(main => ({fn,main})));
  }
  return {all, trace};
}

// Dobry początek to najdłuższy, który ma wspólny z którymś rozwiązaniem. Wzór F1 liczy się przed trasą.
function trouble({all},b,main,fn) {
  const common = (list,other) => { let n = 0; while (n<list.length && list[n]===other[n]) n++; return n; };
  const known = Math.max(...all.map(s => common(fn,s.fn)));
  if (known<b.fnSize) return {shelf:"fn", n:known, bad:known<fn.length, plans:all.filter(s => starts(s.fn,fn.slice(0,known)))};
  const mine = all.filter(s => starts(s.fn,fn)), n = Math.max(...mine.map(s => common(main,s.main)));
  return {shelf:"main", n, bad:n<main.length, plans:mine.filter(s => starts(s.main,main.slice(0,n)))};
}
const edges = steps => [...new Set(steps.map(s => s.edge).filter(Boolean))].sort().join("; ");

// Dwie podpowiedzi po kolei: czy każda mówi prawdę i czy druga dodaje coś do pierwszej. Zwraca opis kłamstwa.
function lie(w,T,b,main,fn,[one,two]) {
  const {shelf,n,bad,plans} = trouble(w,b,main,fn), list = shelf==="fn" ? fn : main, spot = shelf+" "+(n+1);
  const by = steps => steps.filter(s => (shelf==="fn" ? s.j : s.i)===n);
  // Pierwszy odcinek brakującego klocka i pierwsza rzecz, którą da się dzięki niemu zdobyć.
  const next = plans.map(s => {
    const steps = w.trace(s.main,s.fn), from = steps.findIndex(step => by([step]).length);
    const size = shelf==="fn" ? times(s.fn[n]) : by(steps).length;
    return {piece:edges(steps.slice(from,from+size)), thing:steps.slice(from).find(step => step.thing).thing};
  });
  const drawn = bad ? by(w.trace(main,fn)) : [];
  if (drawn.length ? one.piece!==edges(drawn) || one.thing : one.piece || !next.some(s => s.thing===one.thing))
    return "pierwsza świeci „"+one.piece+"” i „"+one.thing+"”, a dobry początek kończy się przed "+spot;
  if (two.thing!==one.thing) return "druga gasi to, co świeciła pierwsza";
  if (one.slots!==(bad ? "" : spot) || two.slots!==one.slots) return "miejsce na nowy klocek: „"+one.slots+"” i „"+two.slots+"” zamiast "+spot;
  // Pusta półka zaprasza też bez żarówki: przy jednym miejscu do liczb, a na dwóch pierwszych trasach do wszystkich czterech strzałek.
  const loops = [2,3,4].slice(0,(shelf==="fn" ? b.fnRepeat : b.repeat)-1).join(), own = !main.length && !b.fnSize && b.limit===1 ? loops : "";
  if (one.blocks || one.times!==own || one.keys%4 || two.keys%4) return "za wcześnie mruga klocek, liczba albo strzałka: "+JSON.stringify([one,two]);
  const again = bad && plans.some(s => s[shelf][n]!==list[n] && s[shelf][n][0]===list[n][0] && times(s[shelf][n])>1);
  if (two.times!==(again ? loops : own)) return "druga mruga liczbami „"+two.times+"”, a sama liczba "+(again ? "wystarczy" : "nie wystarczy");
  if (two.blocks!==(bad ? spot : "")) return "druga mruga klockiem „"+two.blocks+"” zamiast "+(bad ? spot : "świecić dalszą trasę");
  if (bad ? two.piece!==edges(drawn) : !next.some(s => s.piece===two.piece && s.thing===one.thing)) return "druga świeci „"+two.piece+"”, a tędy nie da się dojechać";
  // Zdanie też musi pasować do planszy.
  const fits = {
    full:main.length===b.limit, fix:drawn.length, next:one.thing, build:shelf==="fn" && !n, complete:shelf==="fn" && n===1 && !bad,
    times:again, sample:plans.some(s => s[shelf][n][0]==="F"), change:bad, lay:!bad && two.piece
  };
  for (const h of [one,two]) if (h.said.length!==1 || !fits[Object.keys(fits).find(key => T[key]===h.said[0])]) return "lektor mówi nie na temat: "+h.said.join(" ");
  if (one.said[0]===two.said[0]) return "dwa razy to samo zdanie: "+one.said[0];
  if ([one,two].some(h => h.program!==[...fn,"|",...main].join(" "))) return "podpowiedź zmieniła program na "+two.program;
  return one.left==="💡1" && two.left==="💡0" ? "" : "zły licznik: "+one.left+" i "+two.left;
}

export async function bulbFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Scenariusze skaczą listą po całej trasie, a ta wpuszcza dalej dopiero po zaliczeniu drogi.
  const ALL = Array.from({length:246},(_,id) => id);
  async function visit({save = {solved:ALL},view = {width:411,height:840}},play) {
    const ctx = await browser.newContext({viewport:view,hasTouch:true});
    try {
      const stateBox = {raw:save ? JSON.stringify(save) : ""};
      async function open() {
        const page = await ctx.newPage();
        page.setDefaultTimeout(15_000);
        const {events} = await attachKidsEnv(page,{stateBox});
        await page.clock.install({time:0});
        await page.clock.pauseAt(600_000);
        await page.goto("https://kids.local/pomoz-robotowi/index.html",{waitUntil:"load"});
        await startGame(page);

        async function tap(selector) {
          const {x,y,problem} = await page.evaluate(sel => {
            const el = document.querySelector(sel), r = el?.getBoundingClientRect();
            if (!r) return {problem:"nie ma go"};
            const x = r.x+r.width/2, y = r.y+r.height/2, top = document.elementFromPoint(x,y);
            return {x, y, problem:el.disabled ? "nieczynny" : el.offsetWidth<44 || el.offsetHeight<44 ? "za mały" : el.contains(top) ? "" : "zasłania go "+(top?.id || top?.className)};
          },selector);
          assert(!problem,selector+" na planszy "+await page.textContent("#lvlBadge")+": "+problem);
          await page.touchscreen.tap(x,y);
          await page.clock.fastForward(20);
        }
        async function put(program) {
          for (const [d,n] of blocksOf(program)) {
            if (n) await tap('[data-n="'+n+'"]');
            await tap('[data-d="'+d+'"]');
          }
        }
        // Kolory planszy w miejscach, które zapalają się z odcinkiem (z boku, bo środkiem biegnie cienki ślad trasy)
        // i z obwódką pola (osiem stron).
        const look = async () => {
          // Po zmianie układu gra czyści płótno i rysuje je w następnej klatce, więc czekamy na jedno i drugie.
          await page.evaluate(() => new Promise(done => new ResizeObserver((_,watch) => { watch.disconnect(); done(); }).observe(canvas)));
          await page.clock.fastForward(20);
          return page.evaluate(() => {
            const {data,width} = ctx.getImageData(0,0,canvas.width,canvas.height), spots = {};
            const color = (r,c) => { const at = Math.round((oy+(r+.5)*cell)*dpr)*width+Math.round((ox+(c+.5)*cell)*dpr); return [...data.slice(at*4,at*4+3)]; };
            L.rows.forEach((row,r) => [...row].forEach((_,c) => {
              for (const [dr,dc] of [[0,1],[1,0]]) if (L.rows[r+dr]?.[c+dc]) spots[r+","+c+" "+(r+dr)+","+(c+dc)] = [[color(r+dr/2+.11*dc,c+dc/2+.11*dr)]];
              spots[r+","+c] = [0,1,2,3,4,5,6,7].map(k => [.32,.36,.4,.44,.48].map(far => color(r+far*Math.sin(k*Math.PI/4),c+far*Math.cos(k*Math.PI/4))));
            }));
            return spots;
          });
        };
        // Obwódkę mogą z jednej strony zasłaniać ślad trasy albo podstawka flagi.
        const lit = (dark,now) => Object.keys(now).filter(spot => now[spot].filter((way,i) => way.some((color,j) => Math.hypot(...color.map((v,k) => v-dark[spot][i][j][k]))>60)).length>=now[spot].length*.75);
        const blinks = () => page.evaluate(() => {
          const on = sel => [...document.querySelectorAll(sel)].filter(el => el.matches(".suggest,:has(.suggest)"));
          const place = (el,shelf) => shelf+" "+([...el.parentElement.children].indexOf(el)+1);
          const shelves = [["main","#prog"],["fn","#fn"]];
          return {
            blocks:shelves.flatMap(([shelf,sel]) => on(sel+" > button").map(el => place(el,shelf))).join(),
            slots:shelves.flatMap(([shelf,sel]) => on(sel+" > span").map(el => place(el,shelf))).join(),
            times:on("#loops button:enabled").map(el => el.dataset.n).join(), keys:on(".pad button").length, go:on("#goBtn:enabled").length,
            left:document.querySelector("#hintBtn").textContent, program:[...code.fn,"|",...code.main].join(" ")
          };
        });
        const g = {
          page, events, tap, put, look, stateBox, close:() => page.close(),
          // Cała jazda i powrót na start. Jedno przesunięcie zegara to najwyżej jeden krok.
          async start() { await tap("#goBtn"); while (await page.evaluate(() => !!run)) await page.clock.fastForward(1000); },
          async go(id) {
            await tap("#lvlBadge");
            await page.locator("#pickerGrid button").nth(await page.evaluate(n => path.indexOf(n),id)).tap();
            await page.clock.fastForward(20);
            assert(await page.evaluate(() => lvl)===id,"lista plansz nie otworzyła trasy "+id);
          },
          board: () => page.evaluate(() => ({...L, id:lvl})),
          said: () => events.speaks.map(s => s.text),
          hints: () => events.actions.filter(a => a.action==="hint").length,
          saved: () => JSON.parse(stateBox.raw),
          // Co zmieniło się na planszy od podanego obrazu, co mruga i co mówi lektor.
          async bulb(dark) {
            dark ??= await look();
            const heard = events.speaks.length;
            await tap("#hintBtn");
            const seen = lit(dark,await look());
            return {piece:seen.filter(spot => spot.includes(" ")).sort().join("; "), thing:seen.filter(spot => !spot.includes(" ")).join("; "), ...await blinks(), said:events.speaks.slice(heard).map(s => s.text)};
          }
        };
        return g;
      }
      const g = await open();
      await play(g,open);
      assert(!g.events.pageErrors.length && !g.events.consoleErrors.length,[...g.events.pageErrors,...g.events.consoleErrors].join(" "));
    } finally {
      await ctx.close();
    }
  }

  // Przed własnym przejazdem żarówka przypomina cel i zaprasza tak, jak zaczyna się dana plansza. Niczego nie zużywa.
  const asleep = view => visit({view},async g => {
    // Bez pośpiechu: mruganie, które na telefonie trwa trzy sekundy, tutaj nie zdąży się skończyć samo.
    await g.page.addStyleTag({content:".suggest { animation-duration:999s }"});
    // Trasa, co mruga przy pustej półce, pierwszy klocek.
    for (const [id,invites,block] of [[198,"arrows","R"],[6,"loops","R"],[132,"pattern","F"],[150,"arrows",""]]) {
      await g.go(id);
      const {title,fixed = []} = await g.board();
      for (const put of block ? ["",block] : [""]) {
        await g.put(put);
        for (let i=0; i<2; i++) {
          await g.page.evaluate(() => document.querySelectorAll(".suggest").forEach(el => el.getAnimations().forEach(a => a.finish())));
          const seen = await g.bulb(), moving = await g.page.evaluate(() => [...document.querySelectorAll(".suggest")].every(el => el.getAnimations().length));
          assert(seen.left==="💡2" && !g.hints() && !Object.keys(g.saved().hintsUsed || {}).length,"💡 przed własnym przejazdem zużywa podpowiedź na trasie "+id);
          assert(seen.said.join()===title,"💡 przed przejazdem nie powtarza celu trasy "+id+": "+seen.said);
          assert(!seen.piece && !seen.thing && !seen.blocks && !seen.slots && seen.program===[...fixed,"|",...put ? [put] : []].join(" "),"💡 przed przejazdem coś zdradza albo zmienia program: "+JSON.stringify(seen));
          const shown = [seen.go && "start", seen.times && "loops", seen.keys===4 && "arrows", seen.keys===1 && "pattern"].filter(Boolean).join();
          assert(shown===(put ? "start" : invites) && moving,"na trasie "+id+" z półką „"+put+"” zaprasza: "+shown+(moving ? "" : ", ale nie mruga od nowa"));
        }
      }
    }
  });

  // Trasa, program, wzór F1 i to, co ma być widać: [odcinek albo rzecz, zdanie] po pierwszej i drugiej, a na końcu, co wtedy mruga.
  const cases = [
    [[198,"R2 D2 L","","2,1 2,2","full","2,1 2,2","change","main 3"],
     [200,"D R","","0,0 1,0","fix","0,0 1,0","times","main 1 ×2,3"],
     // Dobry początek: najpierw świeci flaga, potem brakujący odcinek.
     [201,"D2","","3,0","next","2,0 2,1; 2,1 2,2","lay","main 2"],
     // Robot wypada z planszy na trzecim klocku, a zły jest już pierwszy.
     [2,"L L L","","2,1 2,2","fix","2,1 2,2","change","main 1"],
     [6,"R","","1,0 1,1","full","1,0 1,1","times","main 1 ×2"]],
    [[150,"U R","","1,1","build","1,0 2,0","lay","fn 1"],
     [151,"F F","D D","1,0 2,0","fix","1,0 2,0","change","fn 2"],
     [152,"R D","R D","0,0 0,1","full","0,0 0,1","sample","main 1"],
     [153,"F","L D","2,0","next","1,0 1,1; 1,0 2,0","sample","main 2"],
     // Do złego wzoru robot nawet nie dojechał, więc świeci cel, a nie odcinek.
     [155,"R F","D U","1,1","next","1,1","change","fn 1"],
     [163,"F","U R","1,0 1,1; 1,0 2,0","full","1,0 1,1; 1,0 2,0","times","main 1 ×2"],
     [172,"F","","1,2","complete","0,2 1,2","lay","fn 2"]],
    // Pusta półka: po porażce dziecko skasowało wszystko i pyta, od czego zacząć.
    [[90,"","","0,1","next","0,0 0,1","lay","main 1"],
     [14,"","","0,0","next","0,0 1,0; 1,0 2,0","lay","main 1"],
     [193,"R2 F F","D R","1,2 1,3","fix","1,2 1,3","times","fn 2 ×2,3,4"]]
  ];
  const fingers = (list,view) => visit({view},async g => {
    const T = await g.page.evaluate(() => LINES.pl), wrong = [];
    for (const [id,main,fn,place,first,piece,second,blink] of list) {
      await g.go(id);
      const b = await g.board(), w = world(b), pattern = [...b.fixed || [],...blocksOf(fn)], name = id+" „"+main+"”"+(fn && " F1 „"+fn+"”");
      await g.put(fn);
      if (pattern.length<b.fnSize) await g.tap("#main .tab");
      // Do obudzenia żarówki wystarczy dowolny nieudany przejazd, więc pusta półka zaczyna od złego klocka.
      await g.put(main || "D");
      await g.start();
      if (!main) await g.tap("#clearBtn");
      const heard = g.said().at(-1), dark = await g.look(), hints = [await g.bulb(dark),await g.bulb(dark)], [one,two] = hints;
      const seen = [one.piece || one.thing,one.said.join(),two.piece || two.thing,two.said.join(),(two.blocks || two.slots)+(two.times && " ×"+two.times)];
      const wanted = [place,T[first],piece,T[second],blink];
      const bad = lie(w,T,b,blocksOf(main),pattern,hints);
      if (seen.join(" | ")!==wanted.join(" | ")) wrong.push(name+": "+seen.join(" | ")+" zamiast "+wanted.join(" | "));
      else if (bad) wrong.push(name+": "+bad);
      if (one.said[0]===heard) wrong.push(name+": lektor powtarza zdanie sprzed podpowiedzi");
      if (await g.page.locator(".slot.err").count()) wrong.push(name+": czerwona ramka konkuruje z podpowiedzią");
      if (!await g.page.isDisabled("#hintBtn") || g.saved().hintsUsed[id]!==2) wrong.push(name+": po dwóch podpowiedziach żarówka działa dalej");
    }
    assert(!wrong.length,wrong.join(" ; "));
  });

  // Dziecko idzie za podpowiedziami: podnosi mrugający klocek, wybiera liczbę i strzałkę, kończy trasę i wygrywa.
  const follow = () => visit({},async g => {
    for (const [id,fn,main,...fixes] of [
      [200,"","D R",["#prog",1,"D2"],["#prog",2,"R2"],["#prog",3,"U"]],
      [193,"D R","R2 F F",["#fn",2,"R2"],["#prog",3,"D2"],["#prog",4,"F2"]]
    ]) {
      await g.go(id);
      await g.put(fn+" "+main);
      await g.start();
      await g.bulb();
      const {blocks} = await g.bulb();
      assert(blocks===(fn ? "fn " : "main ")+fixes[0][1],"na trasie "+id+" mruga klocek „"+blocks+"”");
      for (const [shelf,n,block] of fixes) {
        await g.tap(shelf+" > :nth-child("+n+")");
        await g.put(block);
        assert(!await g.page.locator(".slot.suggest").count(),"po poprawce klocek mruga dalej na trasie "+id);
      }
      await g.start();
      const win = g.events.levels.at(-1);
      assert(win?.success && win.level===id+1 && win.hints===2,"poprawka według podpowiedzi nie wygrywa trasy "+id+": "+JSON.stringify(win));
      await goNext(g.page,"#nextBtn");
    }
  });

  // Limit, zapis i wygrana: podpowiedzi nie wracają po ↺ ani po ponownym wejściu, a gotowego programu żarówka nie zdradza za darmo.
  const memory = () => {
    const before = {courseSig:"starsza trasa",solved:ALL,curLevel:24,maxUnlocked:2,hintsUsed:{1:2,198:1},hintsAtWin:{1:2},best:7};
    return visit({view:{width:360,height:740},save:before},async (g,open) => {
      const s = g.saved(), T = await g.page.evaluate(() => LINES.pl);
      assert(before.solved.every(id => s.solved.includes(id)) && s.hintsUsed[1]===2 && s.hintsUsed[198]===1 && s.hintsAtWin[1]===2 && s.best===7,"stary zapis zgubił zaliczenia albo podpowiedzi: "+g.stateBox.raw);
      const fields = Object.keys(s).filter(key => key!=="returnTo").sort().join();
      await g.go(1);
      assert(await g.page.isDisabled("#hintBtn"),"stara trasa odzyskała podpowiedzi");
      await g.go(198);
      await g.put("R2 D2 L");
      await g.start();
      await g.tap("#clearBtn");
      await g.put("R2 D2 L");
      const two = await g.bulb();
      assert(two.blocks==="main 3" && two.left==="💡0" && g.saved().hintsUsed[198]===2,"po jednej zużytej podpowiedzi kolejna nie jest drugą: "+JSON.stringify(two));
      await g.tap("#clearBtn");
      assert(await g.page.isDisabled("#hintBtn"),"↺ odnowiło podpowiedzi");
      await g.close();

      const again = await open();
      assert((await again.board()).id===198 && await again.page.isDisabled("#hintBtn"),"ponowne wejście odnowiło podpowiedzi");
      await again.put("R2 D2 R");
      await again.start();
      const win = again.events.levels.at(-1);
      assert(win?.success && win.level===199 && win.hints===2 && !win.mistakes && again.saved().hintsAtWin[198]===2,"zła ocena trasy z pomocą: "+JSON.stringify(win));
      assert(Object.keys(again.saved()).filter(key => key!=="returnTo").sort().join()===fields,"zapis dostał nowe pola: "+Object.keys(again.saved()));

      await goNext(again.page,"#nextBtn");
      // Program już dobry, tylko niesprawdzony: mruga START, a podpowiedź zostaje na trudniejszą chwilę.
      await again.go(80);
      await again.put("R2 D2 L2");
      await again.start();
      await again.put("D2");
      for (const line of [T.preview,(await again.board()).title]) {
        const ready = await again.bulb();
        assert(ready.go && ready.left==="💡2" && !ready.piece && !ready.thing && !ready.blocks && ready.said.join()===line,"przy gotowym programie żarówka pokazuje coś innego niż START: "+JSON.stringify(ready));
      }

      // „Brakuje miejsca” padło przed chwilą przy pełnej półce, więc żarówka mówi co innego.
      await again.go(6);
      await again.put("R");
      await again.start();
      await again.put("R");
      assert(again.said().at(-1)===T.full,"pełna półka milczy");
      const one = await again.bulb();
      assert(one.said.length===1 && one.said[0]!==T.full,"żarówka powtarza zdanie, które właśnie padło: "+one.said);
    });
  };

  // Każda z 210 tras: pusta półka, błędny klocek, dobry początek i kroki bez pętli. Dotknięcia robi ten sam kod co palec,
  // tylko bez czekania na animacje, a światła czytamy z rozkazu dla planszy (obraz sprawdzają trasy przechodzone palcem).
  let proved = 0;
  const proof = part => visit({},async g => {
    const [all,T] = await g.page.evaluate(() => [path.map(id => ({...LEVELS[id], id})).filter(b => !b.program),LINES.pl]);
    assert(all.length===210,"zwykłych tras powinno być 210, jest "+all.length);
    const wrong = [];
    let count = 0;
    for (const b of all.filter((_,i) => i%3===part)) {
      const w = world(b), fixed = b.fixed || [], shortest = w.all.toSorted((x,y) => x.main.length-y.main.length)[0];
      assert(shortest,"trasy "+b.id+" nie da się przejść");
      if (b.fnSize) assert(w.all.every(s => s.main.some(block => block[0]==="F")),"trasa "+b.id+" obywa się bez wzoru");
      const states = new Map(), add = (main,fn = shortest.fn) => {
        // Gotowy program to nie pytanie o pomoc, a ★ bez wzoru nie da się położyć.
        if (w.trace(main,fn).at(-1)?.end!==WIN && (fn.length || !main.some(block => block[0]==="F"))) states.set(main+"|"+fn,[main,fn]);
      };
      const blocks = choices(b.fnSize ? "LUDRF" : "LUDR",b.repeat);
      const dead = (main,fn) => !w.all.some(s => starts(s.fn,fn) && starts(s.main,main));
      add([]);
      add([],fixed);
      for (const block of blocks) if (dead([block],shortest.fn)) add([block]);
      for (const s of [shortest,w.all.at(-1)]) for (let n=1; n<s.main.length; n++) {
        const good = s.main.slice(0,n);
        add(good,s.fn);
        const block = blocks.find(block => dead([...good,block],s.fn));
        if (block) add([...good,block],s.fn);
      }
      add(shortest.main.flatMap(block => Array(times(block)).fill(block[0])).slice(0,b.limit));
      if (b.fnSize) {
        add([...spread("F",shortest.fn)].slice(0,b.limit));
        add([...spread("F",shortest.fn)].slice(0,b.limit),fixed);
        for (let n=fixed.length; n<b.fnSize; n++) {
          const good = shortest.fn.slice(0,n);
          add(["F"],good);
          const bad = choices("LUDR",b.fnRepeat).filter(part => dead([],[...good,part]));
          for (const part of bad) add(["F"],[...good,part]);
          add([],[...good,bad[0]]);
        }
      }
      const answers = await g.page.evaluate(({id,states,fixed,size,waking}) => {
        const click = sel => document.querySelector(sel).click(), said = [], bridge = KidsBridge.speak;
        KidsBridge.speak = text => said.push(text);
        const fill = (main,fn) => {
          click("#clearBtn");
          const put = ([d,n]) => { if (n) click('[data-n="'+n+'"]'); click('[data-d="'+d+'"]'); };
          fn.slice(fixed).forEach(put);
          if (fn.length<size) click("#main .tab");
          main.forEach(put);
        };
        const press = () => {
          said.length = 0;
          click("#hintBtn");
          const frames = clue?.frames || [], spots = sel => [...document.querySelectorAll(sel)];
          const blink = (shelf,sel,tag) => [...document.querySelector(sel).children].flatMap((el,i) => el.matches(tag+":is(.suggest,:has(.suggest))") ? [shelf+" "+(i+1)] : []);
          return {
            piece:[...new Set(frames.flatMap(({from:{r,c},d}) => {
              const to = [r+DIRS[d][0],c+DIRS[d][1]];
              return L.rows[to[0]]?.[to[1]] ? [[[r,c],to].sort().join(" ")] : [];
            }))].sort().join("; "),
            thing:clue?.spot ? clue.spot.r+","+clue.spot.c : "",
            blocks:[...blink("main","#prog","button"),...blink("fn","#fn","button")].join(), slots:[...blink("main","#prog","span"),...blink("fn","#fn","span")].join(),
            times:spots("#loops button.suggest:enabled").map(el => el.dataset.n).join(), keys:spots(".pad .dir.suggest").length,
            left:document.querySelector("#hintBtn").textContent, program:[...code.fn,"|",...code.main].join(" "), said:[...said]
          };
        };
        startStory(id);
        fill(...waking);
        click("#goBtn");
        for (let now = performance.now(); run;) advance(now += 1000);
        const answers = states.map(([main,fn]) => {
          fill(main,fn);
          const pair = [press(),press()];
          delete state.hintsUsed[id];
          return pair;
        });
        KidsBridge.speak = bridge;
        return answers;
      },{id:b.id, states:[...states.values()], fixed:fixed.length, size:b.fnSize, waking:[[blocks.find(block => w.trace([block],shortest.fn).at(-1).end!==WIN)],shortest.fn]});
      for (const [i,[main,fn]] of [...states.values()].entries()) {
        const bad = lie(w,T,b,main,fn,answers[i]);
        if (bad) wrong.push("trasa "+b.id+" „"+main.join(" ")+"”"+(b.fnSize ? " F1 „"+fn.join(" ")+"”" : "")+": "+bad);
      }
      count += states.size;
    }
    proved += count;
    assert(!wrong.length,wrong.length+" z "+count+" podpowiedzi kłamie albo się powtarza, np. "+wrong.slice(0,3).join(" ; "));
  });

  const tall = {width:411,height:840}, narrow = {width:360,height:740}, wide = {width:840,height:385};
  const parts = [() => proof(0),() => proof(1),() => proof(2),() => fingers(cases[1],narrow),() => fingers(cases[0],tall),() => fingers(cases[2],wide),follow,memory,() => asleep(tall),() => asleep(wide)];
  const failed = [];
  await Promise.all(Array.from({length:4},async () => {
    while (parts.length) await parts.shift()().catch(e => failed.push(e.message));
  }));
  assert(!failed.length,failed.join(" | "));
  return "210 tras, "+proved+" programów po dwie różne i prawdziwe podpowiedzi, "+cases.flat().length+" przypadków palcem";
}
