// Poprawianie programu robota: klocek ze środka, powód zderzenia na głos, powrót z łatwiejszej trasy
// i 36 gotowych programów z jednym złym klockiem. Prawdziwy dotyk i zatrzymany zegar.
import {createHash} from "node:crypto";

const STEP = {L:[0,-1], U:[-1,0], D:[1,0], R:[0,1]};
const FIRST = 210, OLD = Array.from({length:FIRST},(_,id) => id);

// Niezależny przejazd: klocek po klocku, pole po polu, bez kodu gry.
function ride(rows, program) {
  let r = rows.findIndex(row => row.includes("S")), c = rows[r].indexOf("S"), key = false, bridge = false;
  const steps = [], stars = new Set(), all = rows.join("").split("*").length-1;
  for (const [i,block] of program.entries()) for (let n=0; n<Number(block[1] || 1); n++) {
    const [dr,dc] = STEP[block[0]], tile = rows[r+dr]?.[c+dc];
    if (!tile || "#~!".includes(tile) || tile==="g" && !key || tile==="b" && !bridge) return {steps, stop:i, why:"crash"};
    steps.push({i, edge:[[r,c],[r+dr,c+dc]].sort().join(" ")});
    r += dr;
    c += dc;
    key ||= tile==="k";
    bridge ||= tile==="p";
    if (tile==="*") stars.add(r+","+c);
    if (tile==="G") return {steps, stop:i, why:stars.size===all ? "" : "star"};
  }
  return {steps, stop:program.length-1, why:"short"};
}
// Odcinki narysowane przez jeden klocek.
const drawnBy = (rows, program, i) => [...new Set(ride(rows,program).steps.filter(s => s.i===i).map(s => s.edge))].sort().join("; ");
const blocks = repeat => ["L","U","D","R"].flatMap(d => ["",2,3,4].slice(0,repeat).map(n => d+n));
// Wszystkie podmiany jednego klocka, które doprowadzają robota do flagi.
const repairs = ({rows,program,repeat}) => program.flatMap((old,i) =>
  blocks(repeat).filter(block => block!==old && !ride(rows,program.with(i,block)).why).map(block => [i,block]));
// Najkrótszy program zwykłej trasy.
function solve({rows,limit,repeat}) {
  let layer = [[]];
  for (let n=0; n<limit; n++) {
    layer = layer.flatMap(program => blocks(repeat).map(block => [...program,block]));
    const win = layer.find(program => !ride(rows,program).why);
    if (win) return win;
    layer = layer.filter(program => ride(rows,program).why==="short");
  }
}
const digest = text => createHash("sha256").update(text).digest("hex").slice(0,16);

export async function repairFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Scenariusze skaczą listą po całej trasie, a ta wpuszcza dalej dopiero po zaliczeniu drogi.
  const ALL = {solved:Array.from({length:FIRST+36},(_,id) => id)};
  async function visit({save = ALL,view = {width:411,height:840},begin = startGame},play) {
    const ctx = await browser.newContext({viewport:view,hasTouch:true});
    try {
      const stateBox = {raw:save ? JSON.stringify(save) : ""}, page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      const {events} = await attachKidsEnv(page,{stateBox});
      await page.addInitScript(() => {
        window.tones = 0;
        const tone = AudioContext.prototype.createOscillator;
        AudioContext.prototype.createOscillator = function() { window.tones++; return tone.call(this); };
      });
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      await page.goto("https://kids.local/pomoz-robotowi/index.html",{waitUntil:"load"});
      await begin(page);

      async function tap(selector) {
        const {x,y,problem} = await page.evaluate(sel => {
          const el = document.querySelector(sel), r = el?.getBoundingClientRect();
          if (!r) return {problem:"nie ma go"};
          const x = r.x+r.width/2, y = r.y+r.height/2, top = document.elementFromPoint(x,y);
          return {x, y, problem:el.disabled ? "nieczynny" : el.offsetWidth<44 || el.offsetHeight<44 ? "za mały "+el.offsetWidth+"×"+el.offsetHeight
            : el.contains(top) ? "" : "zasłania go "+(top?.id || top?.className)};
        },selector);
        assert(!problem,selector+" na planszy "+await page.textContent("#lvlBadge")+": "+problem);
        await page.touchscreen.tap(x,y);
        await page.clock.fastForward(20);
      }
      async function put(program) {
        for (const [d,n] of program.split(" ")) {
          if (n) await tap('[data-n="'+n+'"]');
          await tap('[data-d="'+d+'"]');
        }
      }
      // Cała jazda, a przy porażce także powrót na start. Jedno przesunięcie zegara to najwyżej jeden krok.
      async function ran() { while (await page.evaluate(() => !!run)) await page.clock.fastForward(1000); }
      await play({
        page, events, stateBox, tap, put, ran,
        slot: (i,shelf = "prog") => tap("#"+shelf+" > :nth-child("+(i+1)+")"),
        async start() { await tap("#goBtn"); await ran(); },
        async go(id) {
          await tap("#lvlBadge");
          await page.locator("#pickerGrid button").nth(await page.evaluate(n => path.indexOf(n),id)).tap();
          assert(await page.evaluate(() => lvl)===id,"lista plansz nie otworzyła trasy "+id);
        },
        // `typeof`, bo na grze bez unoszenia klocków test ma paść przez zachowanie, a nie przez brak zmiennej.
        board: () => page.evaluate(() => ({...L, id:lvl, lifted:typeof held==="undefined" ? null : held?.i ?? null, trail:hint?.frames.length || 0, driving:!!run, mistakes})),
        program: (shelf = "main") => page.evaluate(name => code[name].join(" "),shelf),
        said: text => events.speaks.filter(s => s.text===text).length,
        actions: name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}")),
        saved: () => JSON.parse(stateBox.raw),
        blinking: () => page.evaluate(() => [...document.querySelectorAll("#prog > *")].flatMap((el,i) => el.matches(".suggest,:has(.suggest)") ? [i+1] : []).join()),
        // Kolor planszy w połowie drogi między sąsiednimi polami: tam widać świecący odcinek.
        edges: () => page.evaluate(() => {
          const {data,width} = canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height), out = {};
          L.rows.forEach((row,r) => [...row].forEach((_,c) => {
            for (const [dr,dc] of [[0,1],[1,0]]) {
              if (!L.rows[r+dr]?.[c+dc]) continue;
              const x = Math.round((ox+(c+.5+dc/2)*cell)*dpr), y = Math.round((oy+(r+.5+dr/2)*cell)*dpr);
              out[r+","+c+" "+(r+dr)+","+(c+dc)] = [...data.slice((y*width+x)*4,(y*width+x)*4+3)];
            }
          }));
          return out;
        })
      });
      assert(!events.pageErrors.length && !events.consoleErrors.length,[...events.pageErrors,...events.consoleErrors].join(" "));
    } finally {
      await ctx.close();
    }
  }
  const lit = (before,after) => Object.keys(before).filter(k => Math.hypot(...before[k].map((v,i) => v-after[k][i]))>60).sort().join("; ");

  // Klocek ze środka programu: świeci swoim odcinkiem, a strzałka wchodzi na jego miejsce.
  const gap = () => visit({},async g => {
    await g.go(80);
    const {rows} = await g.board();
    await g.put("R2 D2 L D");
    const dark = await g.edges();
    await g.slot(2);
    const shown = lit(dark,await g.edges());
    await g.put("L2");
    assert(await g.program()==="R2 D2 L2 D","strzałka nie trafiła w dziurę po trzecim klocku: "+await g.program());
    assert(shown===drawnBy(rows,["R2","D2","L","D"],2),"na planszy świeci nie ten odcinek, co trzeba: "+shown);

    // Krotność można wybrać przed dotknięciem klocka. Inny klocek, puste miejsce i ↶ odkładają uniesiony.
    await g.tap('[data-n="3"]');
    await g.slot(0);
    await g.slot(1);
    await g.put("D");
    assert(await g.program()==="R2 D3 L2 D","zmiana klocka zgubiła krotność albo poprzedni klocek: "+await g.program());
    await g.slot(1);
    await g.tap("#undoBtn");
    assert(await g.program()==="R2 D3 L2 D","↶ usunęło klocek zamiast odłożyć uniesiony");
    await g.slot(1);
    await g.slot(1);
    assert(await g.program()==="R2 L2 D","drugie stuknięcie nie usunęło klocka: "+await g.program());
    await g.slot(0);
    await g.slot(3);
    await g.put("U");
    assert(await g.program()==="R2 L2 D U","po stuknięciu w puste miejsce strzałka nie trafiła na koniec: "+await g.program());
    await g.tap("#clearBtn");

    // 💡 nie czerwieni dobrego programu, a START z uniesionym klockiem jedzie nim całym.
    await g.put("R2 D2 L2 D2");
    await g.tap("#hintBtn");
    assert(!await g.page.locator("#prog .err").count(),"💡 oznacza dobry klocek jako błędny");
    await g.slot(1);
    await g.start();
    assert(await g.page.isVisible("#win") && g.events.levels.at(-1).level===81,"START z uniesionym klockiem zgubił część trasy");
  });

  // Dziura działa też w F1 (świeci każde powtórzenie) i na przewijanej półce własnej planszy.
  const elsewhere = () => visit({view:{width:360,height:740}},async g => {
    await g.go(await g.page.evaluate(() => path[lessons.indexOf("★ Ułóż parę")*GROUP]));
    await g.put("U R F F");
    const dark = await g.edges(), {rows} = await g.board();
    await g.slot(1,"fn");
    const shown = lit(dark,await g.edges()), route = ["U","R","U","R"];
    assert(shown===[1,3].map(i => drawnBy(rows,route,i)).sort().join("; "),"klocek F1 nie świeci w obu powtórzeniach: "+shown);
    await g.put("L");
    assert(await g.program("fn")==="U L" && await g.program()==="F F","zmiana w F1 dołożyła klocek: "+await g.program("fn"));

    await g.tap("#buildBtn");
    await g.tap("#playCustomBtn");
    await g.put("R R U U R U D U");
    await g.slot(6);
    await g.put("R4");
    assert(await g.program()==="R R U U R U R4 U","dziura nie działa na przewijanej półce: "+await g.program());
  });

  // Powód zderzenia pada na głos, ale nie co chwilę. Sprawdzanie po kawałku nie jest błędem.
  const voice = () => visit({},async g => {
    const T = await g.page.evaluate(() => LINES.pl);
    await g.go(80);
    await g.put("L");
    await g.start();
    await g.start();
    assert(g.said(T.wall)===1,"powód dwóch takich samych zderzeń powinien paść raz, padł "+g.said(T.wall)+" razy");
    await g.page.clock.fastForward(4500);
    await g.start();
    assert(g.said(T.wall)===2 && g.actions("mistake").length===3,"po chwili powód zderzenia już nie pada");

    await g.go(79);
    for (const part of ["R2","D2","L2"]) {
      await g.put(part);
      await g.start();
    }
    assert(g.said(T.short)===1,"„za krótko” powinno paść raz na planszy, padło "+g.said(T.short)+" razy");
    assert(!await g.page.locator("#easyBtn.suggest").count(),"🐢 pulsuje, choć trasa była tylko sprawdzana po kawałku");
    await g.put("D2");
    await g.start();
    assert(await g.page.isVisible("#win") && g.events.levels.at(-1).mistakes===0 && g.actions("mistake").length===3,
      "sprawdzanie po kawałku liczy się jako błąd: "+JSON.stringify(g.events.levels.at(-1)));
  });

  const full = () => visit({view:{width:840,height:385}},async g => {
    const T = await g.page.evaluate(() => LINES.pl);
    await g.go(80);
    await g.put("R D L U");
    const before = await g.page.evaluate(() => tones);
    await g.put("R R");
    assert(await g.program()==="R D L U" && await g.page.textContent("#say")===T.full && g.said(T.full)===1,
      "pełna półka nie mówi, że brakuje miejsca: "+await g.page.textContent("#say"));
    assert(await g.page.evaluate(() => tones)>before+1,"klocek, który się nie mieści, milczy");
  });

  // 🐢 stoi tam, gdzie ↩, więc seria stuknięć nie może przeskakiwać dalej ani wracać.
  const turtle = () => visit({},async g => {
    await g.go(80);
    const starts = () => g.actions("level_start").length;
    const before = starts(), at = await g.page.locator("#easyBtn").boundingBox();
    for (let i=0; i<5; i++) {
      await g.page.touchscreen.tap(at.x+at.width/2,at.y+at.height/2);
      await g.page.clock.fastForward(200);
    }
    assert(starts()===before+1,"pięć szybkich 🐢 zmieniło planszę "+(starts()-before)+" razy");
    assert(!await g.page.isVisible("#easyBtn"),"na łatwiejszej trasie nadal stoi 🐢 zamiast ↩");
    await g.page.clock.fastForward(1000);
    await g.tap("#backBtn");
    assert((await g.board()).id===80 && await g.page.isVisible("#easyBtn") && !await g.page.isVisible("#backBtn"),"↩ nie wróciło na odłożoną trasę");

    // Po ukończeniu łatwiejszej trasy ↩ czeka już tylko w okienku wygranej.
    await g.page.clock.fastForward(1000);
    await g.tap("#easyBtn");
    const easier = await g.board();
    assert(!easier.program && easier.id===204,"🐢 z układania prowadzi do trasy "+easier.id+" zamiast do poprzedniej lekcji układania");
    await g.put(solve(easier).join(" "));
    await g.start();
    assert(await g.page.isVisible("#returnBtn") && g.saved().returnTo===undefined,"po łatwiejszej trasie nie ma powrotu albo wisi on dalej w zapisie");
    assert(!await g.page.isVisible("#backBtn") && await g.page.isVisible("#easyBtn"),"obok okienka wygranej zostało drugie, nieczynne ↩");
    await g.page.tap("#returnBtn");
    assert((await g.board()).id===80 && await g.page.isVisible("#easyBtn"),"okienko wygranej nie wróciło na odłożoną trasę");
  });

  // Plansze naprawiania bez grania: dokładnie jedna podmiana, ślepe strategie i nienaruszone stare trasy.
  const boards = () => visit({},async g => {
    const {list,path} = await g.page.evaluate(() => ({path, list:LEVELS.map((level,id) => ({...level, id}))}));
    const broken = list.filter(b => b.program);
    assert(broken.length===36,"programów do naprawy powinno być 36, jest "+broken.length);
    assert(broken.every((b,k) => b.id===FIRST+k) && [0,1,2,3,4,5].map(k => path.indexOf(FIRST+6*k)).join()==="66,84,102,120,144,168",
      "plansze naprawiania mają inne numery albo stoją w innym miejscu trasy");
    assert(digest(OLD.map(id => list[id]).map(b => [b.rows.join("/"),b.limit,b.fnSize,(b.fixed || []).join(" "),b.repeat,b.fnRepeat].join("|")).join("\n"))==="2e20e5e7a447bd74"
      && digest(path.filter(id => id<FIRST).join())==="f22722e052f429be","dawna trasa zmieniła numer, treść albo kolejność");
    const obvious = [0,0,0,0,0,0];
    for (const [k,b] of broken.entries()) {
      const name = "naprawa "+b.id+" "+b.rows.join("/")+" "+b.program.join(" ");
      const wins = repairs(b), end = ride(b.rows,b.program);
      assert(end.why && wins.length===1,name+": działających podmian jest "+wins.length);
      assert(b.limit===b.program.length && b.limit<=6,name+": program nie wypełnia półki albo się na niej nie mieści");
      assert(blocks(b.repeat).every(block => ride(b.rows,[...b.program,block]).why),name+": wystarczy dołożyć klocek na końcu");
      assert(1/(b.limit*(4*b.repeat-1))<.12,name+": za łatwo trafić na oślep");
      if (wins[0][0]===end.stop) obvious[Math.floor(k/6)]++;
    }
    assert(obvious.join()==="4,0,0,0,0,0","bot „wymień klocek, na którym robot stanął” wygrywa w lekcjach "+obvious.join());
  });

  // Dwie lekcje naprawiania po kolei: zły klocek, dobra strzałka, START. Przed nimi wszystko zaliczone.
  const course = (k,view) => {
    const mine = Array.from({length:12},(_,n) => FIRST+12*k+n);
    const solved = Array.from({length:FIRST+36},(_,id) => id).filter(id => !mine.includes(id));
    return visit({view,save:{courseSig:"starsza trasa",curLevel:80,maxUnlocked:91,solved}},async g => {
      for (const id of mine) {
        const b = await g.board();
        assert(b.id===id && b.program,"po poprzedniej naprawie otworzyła się trasa "+b.id+" zamiast "+id);
        const [[i,block]] = repairs(b), warmup = i===ride(b.rows,b.program).stop;
        const seen = g.actions("level_start").at(-1);
        assert(seen.level===id+1 && seen.scored===!warmup && seen.practice===warmup,"zła ocena rozgrzewki: "+JSON.stringify(seen));
        // Dwie pierwsze naprawy zapraszają: mrugają wszystkie klocki po pokazie, a potem strzałki.
        await g.ran();
        const invites = id<FIRST+2;
        assert(await g.blinking()===(invites ? b.program.map((_,n) => n+1).join() : ""),"na naprawie "+id+" mrugają klocki "+await g.blinking());
        await g.slot(i);
        assert(await g.page.locator(".pad .suggest").count()===(invites ? 4 : 0),"na naprawie "+id+" źle mrugają strzałki");
        await g.put(block);
        await g.start();
        const win = g.events.levels.at(-1);
        assert(await g.page.isVisible("#win") && win?.level===id+1 && win.success && !win.mistakes && !win.hints && win.moves===1,
          "naprawa "+id+" nie przechodzi po zamianie klocka "+(i+1)+" na "+block+": "+JSON.stringify(win));
        if (id!==mine.at(-1)) await goNext(g.page,"#nextBtn");
      }
      assert(g.events.levels.length===12 && g.events.progress.at(-1).done,"kurs naprawiania nie kończy trasy");
    });
  };

  // Zasady naprawiania: pokaz, jedna podmiana naraz, cofanie po śladzie i dwie podpowiedzi.
  // Naprawy 223–227 są zaliczone, żeby lista wpuściła na następną lekcję (228).
  const rules = () => visit({save:{courseSig:"starsza trasa",solved:OLD.concat(Array.from({length:18},(_,n) => FIRST+n).filter(id => id!==222))},
    begin:async page => {
      await page.clock.fastForward(3000);
      await page.tap("#kidsStartHelp");
      await page.clock.fastForward(3000);
      assert(await page.evaluate(() => lvl===222 && !run),"pokaz ruszył za kartą startową albo za pomocą");
      await page.tap("#play");
    }},async g => {
    const T = await g.page.evaluate(() => LINES.pl), {rows,program} = await g.board(), original = program.join(" ");
    const [[bad]] = repairs({rows,program,repeat:1}), end = ride(rows,program);
    await g.page.clock.fastForward(1000);
    assert((await g.board()).driving,"po zamknięciu pomocy robot nie pokazuje programu");
    await g.ran();
    let b = await g.board();
    assert(b.trail===end.steps.length+1 && b.mistakes===0 && !g.actions("mistake").length && g.said(T.water)===0 && g.said(T.repair)===1,
      "pokaz liczy się jak próba albo nie zostawia śladu: "+JSON.stringify(b));
    assert(await g.page.locator("#prog > .err:nth-child("+(end.stop+1)+")").count()===1,"po pokazie nie widać, na którym klocku robot stanął");

    // Bez wybranego klocka strzałka niczego nie zmienia. START powtarza pokaz.
    await g.page.clock.fastForward(4500);
    await g.put("D D");
    assert(await g.program()===original && g.said(T.repair)===2,"strzałka zmieniła program bez wybranego klocka albo nic nie powiedziała");
    await g.start();
    assert((await g.board()).mistakes===0,"powtórka pokazu liczy się jako błąd");

    // Przed własną próbą 💡 tylko powtarza pokaz.
    await g.tap("#hintBtn");
    assert((await g.board()).driving && !g.saved().hintsUsed[222] && await g.page.textContent("#hintBtn")==="💡2","💡 przed próbą zużywa podpowiedź");

    // Dotknięcie w trakcie pokazu działa od razu, a zmienić można tylko jeden klocek.
    await g.slot(0);
    b = await g.board();
    assert(!b.driving && b.lifted===0 && b.trail===end.steps.length+1,"dotknięcie nie przerwało pokazu: "+JSON.stringify([b.driving,b.lifted,b.trail]));
    await g.put("D");
    assert(await g.program()==="D R R D D","podmiana pierwszego klocka: "+await g.program());
    await g.start();
    assert((await g.board()).mistakes===1 && g.actions("mistake").length===1,"zła podmiana nie jest błędem");
    await g.slot(1);
    assert(await g.program()===original && (await g.board()).trail===end.steps.length+1,"poprzednia podmiana nie wróciła na miejsce: "+await g.program());
    await g.put("U");
    await g.slot(1);
    await g.slot(1);
    assert(await g.program()==="R U R D D" && (await g.board()).lifted===null,"drugie stuknięcie usunęło klocek z gotowego programu");

    // ↶ cofa się po śladzie: własna podmiana, potem coraz wcześniejsze klocki.
    const back = [];
    for (let i=0; i<4; i++) {
      await g.tap("#undoBtn");
      back.push((await g.board()).lifted);
    }
    assert(back.join()===[1,0,null,end.stop].join() && await g.program()===original,"↶ zatrzymało się na klockach "+back);

    // 💡 pokazuje zły kawałek trasy, potem mruga jego klockiem. Strzałki nie wybiera i nie odnawia się po ↺.
    await g.tap("#undoBtn");
    await g.tap("#undoBtn");
    await g.tap("#clearBtn");
    assert((await g.board()).driving && g.actions("reset").length===1,"↺ nie pokazuje programu od nowa");
    await g.ran();
    const dark = await g.edges();
    await g.tap("#hintBtn");
    const shown = lit(dark,await g.edges());
    assert(shown===drawnBy(rows,program,bad) && await g.blinking()==="","pierwsza podpowiedź powinna wskazać tylko kawałek trasy: "+shown);
    await g.tap("#hintBtn");
    assert(await g.blinking()===String(bad+1) && await g.program()===original && g.said(T.change)===1,"druga podpowiedź wskazuje klocki "+await g.blinking()+" albo zmienia program");
    await g.tap("#clearBtn");
    assert(await g.page.isDisabled("#hintBtn") && g.saved().hintsUsed[222]===2,"↺ odnowiło podpowiedzi");
    await g.slot(bad);
    await g.put("D");
    await g.start();
    const win = g.events.levels.at(-1);
    assert(win?.success && win.hints===2 && win.mistakes===1,"błędna ocena naprawy z pomocą: "+JSON.stringify(win));

    // Kto kończy obok flagi, też się pomylił: gotowego programu nie sprawdza się po kawałku.
    await goNext(g.page,"#nextBtn");
    await g.go(228);
    await g.slot(2);
    await g.put("L");
    await g.start();
    assert((await g.board()).mistakes===1,"nieudana naprawa bez stłuczki nie liczy się jako błąd");

    // Żółw z naprawiania prowadzi do łatwiejszego naprawiania, a z pierwszej lekcji do samych strzałek.
    for (const [id,easier] of [[228,222],[210,0]]) {
      if ((await g.board()).id!==id) await g.go(id);
      await g.page.clock.fastForward(1000);
      await g.tap("#easyBtn");
      assert((await g.board()).id===easier,"🐢 z "+id+" prowadzi do "+(await g.board()).id);
    }
  });

  // Zapis sprzed nowych plansz: zaliczenia i zużyte podpowiedzi zostają, a naprawianie czeka po najniższych brakach.
  const oldSave = () => {
    const done = OLD.filter(id => id<198 && id!==100).concat(198,199,200,201);
    return visit({view:{width:360,height:740},save:{courseSig:"210:abc",curLevel:80,maxUnlocked:79,returnTo:75,solved:done,hintsUsed:{80:2,202:1},hintsAtWin:{80:2}}},async g => {
      const s = g.saved();
      assert((await g.board()).id===202 && done.every(id => s.solved.includes(id)) && s.solved.length===done.length
        && s.hintsUsed[80]===2 && s.hintsUsed[202]===1 && s.hintsAtWin[80]===2 && s.returnTo===undefined,"stary zapis otworzył się inaczej: "+g.stateBox.raw);
      assert(await g.page.textContent("#hintBtn")==="💡1","stary zapis odnowił podpowiedzi");
      for (const id of [202,203]) {
        const b = await g.board();
        assert(b.id===id,"po starym zapisie kolejność tras jest inna: "+b.id);
        await g.put(solve(b).join(" "));
        await g.start();
        await goNext(g.page,"#nextBtn");
      }
      assert((await g.board()).id===FIRST,"po szóstej trasie nie czeka pierwsza naprawa");
      await g.go(80);
      assert(await g.page.isDisabled("#hintBtn"),"stara trasa odzyskała podpowiedzi");
    });
  };

  const parts = await Promise.allSettled([gap(),elsewhere(),voice(),full(),turtle(),boards(),
    course(0,{width:411,height:840}),course(1,{width:360,height:740}),course(2,{width:840,height:385}),rules(),oldSave()]);
  const failed = parts.filter(p => p.status==="rejected").map(p => p.reason.message);
  assert(!failed.length,failed.join(" | "));
  return "klocek ze środka świeci i daje się podmienić, powód na głos, trasa po kawałku bez kary, 🐢 zamienia się w ↩, 36 napraw z jedną podmianą, stary zapis cały";
}
