// „Warsztat Elektryka”: początek da się przejść samym dotykaniem, a działającego obwodu nic nie gasi przed wygraną.
const SIDES = [[0,-1],[1,0],[0,1],[-1,0]];
const ENDS = {bend:[0,1], tee:[0,1,2], spdt:[3,0,2]}; // pozostałe części są proste
const NAMES = {wire:"przewód", bend:"kolanko", switch:"klucz"};
const ends = p => (ENDS[p.kind] || [3,1]).map(d => (d+p.rot)%4);
function beside({cols},i,d) {
  const [dx,dy] = SIDES[d], x = i%cols+dx;
  return x<0 || x>=cols ? -1 : i+dx+dy*cols;
}

// Oko dziecka: każdy koniec części trafia w koniec przykręconego sąsiada albo w otwarte gniazdo.
const fits = (view,i) => !!view.parts[i] && ends(view.parts[i]).every(d => {
  const j = beside(view,i,d);
  return view.open[j] || view.parts[j] && ends(view.parts[j]).includes((d+2)%4);
});

// Niezależny obwód: od plusa baterii po stykających się końcach. Pętla jest dobra, gdy wraca do baterii.
function loop(view) {
  const battery = view.parts.findIndex(p => p?.kind==="battery"), passed = [];
  let i = battery, way = ends(view.parts[i])[1];
  do {
    i = beside(view,i,way);
    if (!view.parts[i] || !ends(view.parts[i]).includes((way+2)%4)) return [];
    passed.push(view.parts[i].kind);
    way = ends(view.parts[i]).find(d => d!==(way+2)%4);
  } while (i!==battery);
  return passed;
}
const layout = parts => parts.map(p => p ? p.kind+ends(p).sort() : "-").join(" ");
function solutions(view) {
  const found = [], holes = view.open.flatMap((open,i) => open ? [i] : []);
  (function put(k,parts,left) {
    if (k===holes.length) { if (loop({...view,parts}).includes("bulb")) found.push(layout(parts)); return; }
    for (const kind in left) if (left[kind]) for (let rot=0; rot<(kind==="bend" ? 4 : 2); rot++) {
      put(k+1,parts.with(holes[k],{kind,rot}),{...left,[kind]:left[kind]-1});
    }
  })(0,view.parts,view.stock);
  return found;
}
const orders = list => list.length<2 ? [list] : list.flatMap((x,i) => orders(list.toSpliced(i,1)).map(rest => [x,...rest]));

// Obwody od 6. planszy. Wielka litera leży poziomo, mała pionowo: bateria, lampka, klucz (s), dzwonek (z),
// kuchnia, sypialnia (m), ogród i wiatrak (f). „<” i „>” to przełączniki schodowe.
const CIRCUITS = {
  6: ["┌B┐","l.l","└─┘"], 7: ["┌B┐","├L┤","└L┘"], 8: ["┌B┐","├K┤","s.│","└M┘"], 9: ["┌B┐","s.s","└L┘"],
  10: ["┌B┐","z.│","├S┤","└S┘"], 11: ["┌BB┐","└LL┘"], 12: ["┌B┐","│.│","└F┘"],
  14: [".┌──┐.","┌<..>┐","│└──┘│","└B─L─┘"], 15: ["┌B┐","├L┤","├L┤","└F┘"], 16: ["┌┬┐","gbk","│├┤","gbm","││s","└┴┘"],
};
const SHORTS = {5:7, 13:11}; // przewód, który robi zwarcie w popsutych instalacjach
const DRAWN = {"└":["bend",0],"┌":["bend",1],"┐":["bend",2],"┘":["bend",3],"├":["tee",0],"┬":["tee",1],"┤":["tee",2],"┴":["tee",3],
  "─":["wire",0],"│":["wire",1],"<":["spdt",0],">":["spdt",2]};
const LETTERS = {b:"battery",l:"bulb",s:"switch",z:"buzzer",k:"kitchen",m:"bedroom",g:"garden",f:"fan"};
const drawn = ch => DRAWN[ch] || [LETTERS[ch.toLowerCase()],Number(ch===ch.toLowerCase())];
const isLever = kind => kind==="switch" || kind==="spdt";

export async function wiringFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Zegar stoi i rusza tylko na polecenie, a palec, trafianie i rysowanie są prawdziwe.
  async function open(state,size = {width:411,height:840}) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      window.beeps = 0;
      OscillatorNode.prototype.start = function() { window.beeps++; return start.apply(this,arguments); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/warsztat-elektryka/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const middle = selector => page.evaluate(selector => {
      const r = document.querySelector(selector).getBoundingClientRect();
      return [r.x+r.width/2, r.y+r.height/2];
    },selector);
    const tool = kind => middle("#tool_"+kind);
    const wait = ms => page.clock.fastForward(ms);
    async function press(point,hold) {
      const down = finger("touchStart",point);
      if (hold) { await down; await wait(hold); }
      await Promise.all([down,finger("touchEnd")]);
    }
    async function drag([x,y],[x2,y2]) {
      await finger("touchStart",[x,y]);
      for (const k of [.3,.7,1]) await finger("touchMove",[x+(x2-x)*k,y+(y2-y)*k]);
      await finger("touchEnd");
    }
    // Tylko to, co widać: środki pól, ułożenie części, pasek i znak „Działa”.
    let spots;
    async function look() {
      const view = await page.evaluate(async () => {
        // Pasek innej wysokości zmienia rozmiar planszy dopiero w następnej klatce.
        if (canvas.clientWidth!==cw || canvas.clientHeight!==ch) await new Promise(done => new ResizeObserver(done).observe(canvas));
        const box = canvas.getBoundingClientRect();
        return {
          nr:level.id, cols:level.cols, stock:{...stock}, moves,
          parts:board.map(p => p && {kind:p.kind,rot:p.rot,on:p.on}),
          open:board.map((p,i) => socket(i) && !p?.fixed),
          spots:board.map((_,i) => [box.x+offX+(i%level.cols+.5)*scale, box.y+offY+(Math.floor(i/level.cols)+.5)*scale]),
          works:document.querySelector("#statusChip").matches(".ok"),
        };
      });
      spots = view.spots;
      return view;
    }
    const at = i => spots[i];
    const won = nr => events.levels.filter(l => l.success && l.level===nr).length;
    const said = () => events.speaks.length+events.speakSeqs.length;
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      await ctx.close();
    }
    return {page,events,stateBox,finger,at,middle,tool,wait,press,drag,look,won,said,close,
      tap:(i,hold) => press(at(i),hold)};
  }

  // Dziecko, które patrzy: stuka w gniazdo, aż część pasuje, i idzie do następnego.
  async function tapping(nr) {
    const g = await open({levelIdx:nr-1,done:[1,2,3].slice(0,nr-1)});
    const start = await g.look(), sockets = start.open.flatMap((open,i) => open ? [i] : []), good = solutions(start);
    assert(good.length===(nr===4 ? 2 : 1),"Plansza "+nr+" ma "+good.length+" rozwiązań");
    let games = 0, most = 0;
    for (const style of ["gniazdo po gnieździe","najpierw wszystkie gniazda","jedno dotknięcie za dużo"]) for (const order of orders(sockets)) {
      const quiet = g.said(), name = "Plansza "+nr+", "+style+" ("+order.join(", ")+"): ";
      let view = await g.look(), taps = 0, extra = style==="jedno dotknięcie za dużo";
      const tap = async i => {
        taps++;
        await g.tap(i);
        view = await g.look();
        if (nr<4) assert(view.works===good.includes(layout(view.parts)),name+"gra i niezależny obwód nie zgadzają się po "+taps+" dotknięciach");
      };
      if (style==="najpierw wszystkie gniazda") for (const i of order) if (!view.works) await tap(i);
      for (let round=0; round<3 && !view.works; round++) for (const i of order) {
        for (let n=0; !view.works && !fits(view,i); n++) {
          assert(n<12,name+"w gnieździe "+i+" leży "+(NAMES[view.parts[i]?.kind] || "pustka")+", w pasku zostało: "+
            Object.values(view.stock).reduce((a,b) => a+b)+", a kolejne dotknięcia nic nie dają");
          await tap(i);
        }
        if (extra && !view.works) {
          extra = false;
          await tap(i);
          while (!view.works && !fits(view,i) && taps<40) await tap(i);
        }
        const lever = view.parts.findIndex(p => p?.kind==="switch");
        if (nr===4 && good.includes(layout(view.parts))) while (!view.works && taps<40) await tap(lever);
      }
      assert(view.works && good.includes(layout(view.parts)),name+"po "+taps+" dotknięciach obwód nadal nie działa");
      assert(g.said()===quiet,name+"lektor komentuje dotknięcia");
      await g.wait(800);
      assert(g.won(nr)===++games,name+"działający obwód nie daje wygranej");
      most = Math.max(most,taps);
      await g.press(await g.middle("#btnReset"));
    }
    await g.close();
    return most;
  }

  // Przez chwilę między zapaleniem a wygraną nic nie psuje obwodu, a palec oparty o planszę nie wstrzymuje wygranej.
  async function calm() {
    const g = await open({});
    await g.look();
    const [first,second,bin,hint,reset] = [g.at(3),g.at(8),await g.tool("remove"),await g.middle("#btnHint"),await g.middle("#btnReset")];
    for (const [name,touch] of Object.entries({
      stuknięcie:() => g.tap(8), "zdjęcie części":() => g.drag(first,bin), "zamiana części":() => g.drag(first,second),
      podpowiedź:() => g.press(hint), "oparty palec":() => g.finger("touchStart",first),
    })) {
      for (const i of [3,3,8,8,8,8]) await g.tap(i);
      const lit = await g.look(), before = g.won(1);
      assert(lit.works,"Sześć dobrych dotknięć nie zapala lampki na planszy 1");
      await g.wait(200);
      await touch();
      const now = await g.look();
      assert(now.works && layout(now.parts)===layout(lit.parts),name+" psuje działający obwód");
      await g.wait(600);
      assert(g.won(1)===before+1 && !g.events.levels.at(-1).hints,name+" zabiera wygraną albo zużywa podpowiedź");
      if (name==="oparty palec") await g.finger("touchEnd");
      await g.press(reset);
    }
    await g.close();
  }

  // Cztery dotknięcia w to samo miejsce: miedź, drewno, guma i grafit.
  async function samples() {
    const g = await open({levelIdx:2,done:[1,2]});
    const hole = (await g.look()).open.indexOf(true);
    for (let n=0; n<4; n++) await g.tap(hole);
    const seen = (await g.page.locator("#palette .qty").allTextContents()).join(" ").trim();
    assert(seen==="☀️ 🌑 🌑 🌗 1","Cztery dotknięcia próbki pokazały „"+seen+"” zamiast: jasno, ciemno, ciemno, słabo");
    await g.wait(800);
    assert(g.won(3)===1,"Trzy różne wyniki nie kończą planszy z próbkami");
    await g.close();
  }

  // Przeciągnięcie na zajęte gniazdo zamienia części, także z paska. Przykręconych nic nie rusza.
  async function swapping() {
    const g = await open({levelIdx:1,done:[1]});
    const kinds = async () => { const {parts,stock} = await g.look(); return [parts[0]?.kind,parts[9]?.kind,stock.wire,stock.bend].join(); };
    await g.look();
    await g.tap(0);
    const [x,y] = g.at(0);
    await g.finger("touchStart",[x,y]);
    await g.finger("touchMove",[x+12,y+12]);
    await g.finger("touchEnd");
    assert((await g.look()).parts[0].rot===1,"Stuknięcie z poślizgiem kilku milimetrów przepada");
    await g.press(await g.tool("bend"));
    await g.tap(9);
    assert(await kinds()==="wire,bend,1,0","Nie udało się położyć przewodu i kolanka");
    await g.drag(g.at(0),g.at(9));
    assert(await kinds()==="bend,wire,1,0","Część przeciągnięta na zajęte gniazdo nie zamienia się miejscem");
    assert((await g.look()).parts[9].rot===1,"Zamiana obróciła przeciągniętą część");
    await g.drag(await g.tool("wire"),g.at(0));
    assert(await kinds()==="wire,wire,0,1","Część z paska nie zastępuje tej w gnieździe");
    const {moves} = await g.look();
    await g.drag(g.at(0),g.at(10));
    await g.drag(g.at(0),g.at(0).map(v => v+20));
    const same = await g.look();
    assert(await kinds()==="wire,wire,0,1" && same.parts[10].kind==="bulb" && same.moves===moves,"Upuszczenie na lampkę albo z powrotem zmieniło planszę");
    await g.close();
  }

  // To, czego nie da się ruszyć, też odpowiada: drgnięciem, stuknięciem i pulsowaniem gniazd. Bez ruchu i bez głosu.
  async function answering() {
    const g = await open({levelIdx:2,done:[1,2]});
    const picture = i => g.page.evaluate(i => {
      const k = canvas.width/canvas.clientWidth, x = offX+(i%level.cols)*scale, y = offY+Math.floor(i/level.cols)*scale;
      let sum = 0;
      for (const [n,v] of ctx.getImageData(x*k,y*k,scale*k,scale*k).data.entries()) sum = (sum*31+v*(n%7+1))%1e9;
      return sum;
    },i);
    const {parts,open:sockets,moves} = await g.look(), lamp = parts.findIndex(p => p?.kind==="bulb"), hole = sockets.indexOf(true);
    await g.page.clock.runFor(500);
    const still = [await picture(lamp),await picture(hole)], quiet = g.said(), beeps = await g.page.evaluate(() => beeps);
    await g.page.clock.runFor(200);
    assert(await picture(lamp)===still[0] && await picture(hole)===still[1],"Plansza 3 rusza się bez dotknięcia");
    await g.tap(lamp);
    await g.page.clock.runFor(60);
    assert(await picture(lamp)!==still[0],"Dotknięta lampka nawet nie drgnie");
    assert(await g.page.evaluate(() => beeps)===beeps+1,"Dotknięta lampka milczy");
    assert(await picture(hole)!==still[1],"Po dotknięciu lampki gniazdo nie pokazuje, że jest wolne");
    await g.page.clock.runFor(2000);
    assert(await picture(lamp)===still[0] && await picture(hole)===still[1],"Reakcja nie znika");
    // Pociągnięcie za lampkę, dotknięcie tła pod torem i zużyta część w pasku to też gesty.
    await g.drag(g.at(lamp),g.at(hole));
    const [x,y] = g.at(hole);
    await g.press([x,y+110]);
    const after = await g.look();
    assert(after.moves===moves && layout(after.parts)===layout(parts) && g.said()===quiet,"Reakcja zmieniła planszę albo uruchomiła lektora");
    await g.tap(hole);
    await g.press(await g.tool("copper"));
    assert(await g.page.evaluate(() => beeps)===beeps+5,"Pociągnięta lampka, puste tło albo zużyta część w pasku milczy");
    await g.close();
  }

  // Plansze 5–16 prawdziwym dotykiem. Klucze ustawiamy na planszy: luźny się obraca, a wpięty przełącza.
  // Naprawy (numery 18–47), które stoją między 5. a 6., są już zaliczone: przechodzi je repairs_flow.mjs.
  async function route() {
    const g = await open({levelIdx:4,done:[1,2,3,4,...Array.from({length:30},(_,i) => 18+i)]},{width:360,height:740});
    for (let nr=5; nr<=16; nr++) {
      let view = await g.look();
      assert(view.nr===nr,"Zamiast planszy "+nr+" otworzyła się "+view.nr);
      if (SHORTS[nr]) {
        // Awaria: przytrzymanie zdejmuje przewód, który robi zwarcie, a dotknięcie włącza baterię.
        await g.tap(SHORTS[nr],600);
        await g.tap(view.parts.findIndex(p => p?.kind==="battery"));
      } else {
        const cells = CIRCUITS[nr].flatMap((row,y) => [...row].flatMap((ch,x) => ch==="." ? [] : [[y*view.cols+x,...drawn(ch)]]));
        const levers = cells.filter(([,kind]) => isLever(kind)).map(([i]) => i);
        // Klucze idą pierwsze, bo dopóki są luźne, każde dotknięcie je obraca. Reszta rodzajami, żeby rzadziej sięgać do paska.
        cells.sort((a,b) => isLever(b[1])-isLever(a[1]) || a[1].localeCompare(b[1]));
        for (const [n,[i,kind,rot]] of cells.entries()) {
          if (kind!==cells[n-1]?.[1]) await g.press(await g.tool(kind));
          await Promise.all(Array.from({length:rot+1},() => g.tap(i)));
          view = await g.look();
          assert(view.parts[i]?.kind===kind && view.parts[i].rot===rot && !view.parts[i].on,
            "Plansza "+nr+": "+(isLever(kind) ? "luźny klucz nie obraca się od dotknięcia" : "część "+kind+" nie stoi tak, jak trzeba"));
        }
        const battery = cells.find(([,kind]) => kind==="battery")[0];
        // Każde ustawienie kluczy po kolei. Pod żaglami zamiast tego odwracamy baterię.
        for (const i of nr===12 ? [battery,battery] : [0,1,0].flatMap(k => levers[k] ?? [])) {
          if ((await g.look()).works) break;
          await g.tap(i);
          const now = (await g.look()).parts[i];
          assert(!isLever(now.kind) || ends(now).join()===ends(view.parts[i]).join(),"Plansza "+nr+": wpięty klucz obrócił się zamiast przełączyć");
        }
      }
      await g.wait(800);
      assert(g.won(nr)===1,"Plansza "+nr+": poprawny obwód nie daje wygranej");
      await goNext(g.page,"#btnNext");
    }
    assert((await g.look()).nr===17,"Po ostatniej planszy nie otwiera się wolny warsztat");
    await g.close();
  }

  // Trzydzieści dotknięć na ślepo w otwarte gniazda. Zamiana części nie może układać obwodu za dziecko.
  async function blind() {
    const g = await open({});
    const rate = (nr,games) => g.page.evaluate(({nr,games}) => {
      let seed = nr, wins = 0;
      const random = n => { // mulberry32
        let t = seed += 0x6d2b79f5;
        t = Math.imul(t^t>>>15,t|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)%n;
      };
      KB.save = KB.logAction = KB.speak = playSfx = () => {};
      for (let game=0; game<games; game++) {
        loadLevel(nr-1);
        const sockets = board.flatMap((p,i) => socket(i) && (!p?.fixed || p.tripped) ? [i] : []);
        for (let n=0; n<30 && !valid; n++) edit(sockets[random(sockets.length)],selectedTool,"tap");
        wins += valid;
      }
      return Math.round(100*wins/games);
    },{nr,games});
    const first = await rate(1,1000);
    assert(first<=62,"Na planszy 1 stukanie na ślepo wygrywa "+first+"% prób");
    for (let nr=5; nr<=16; nr++) {
      const lucky = await rate(nr,60);
      assert(lucky<=5,"Na planszy "+nr+" stukanie na ślepo wygrywa "+lucky+"% prób");
    }
    await g.close();
    return first;
  }

  // Zapis sprzed zmiany: zaliczenia i zużyte podpowiedzi zostają, a plansza 4 daje się dokończyć.
  async function saved() {
    const old = {hints:{1:1,4:2,6:1},hintsAtWin:{1:1,6:1},lang:"pl",courseSig:"16:lq4y9c",levelIdx:3,done:[1,2,3,6]};
    const g = await open(old);
    assert((await g.look()).nr===4 && await g.page.textContent("#btnHint")==="💡0","Stary zapis otwiera się na innej planszy albo odnawia podpowiedzi");
    await g.press(await g.middle("#btnHint"));
    assert(g.events.actions.at(-1).action==="hint_blocked","Zużyta podpowiedź znów działa");
    for (const i of [3,3,3,7,7,10,10]) await g.tap(i);
    await g.wait(800);
    assert(g.won(4)===1 && g.events.levels.at(-1).hints===2,"Plansza 4 ze starego zapisu nie daje się dokończyć");
    const now = JSON.parse(g.stateBox.raw);
    assert(now.done.join()==="1,2,3,6,4" && JSON.stringify(now.hints)===JSON.stringify(old.hints),"Zapis zgubił zaliczenia albo podpowiedzi: "+g.stateBox.raw);
    await goNext(g.page,"#btnNext");
    assert((await g.look()).nr===5,"Po planszy 4 nie otwiera się następna niezaliczona");
    await g.close();
  }

  const parts = {"dotykanie 1":() => tapping(1),"dotykanie 2":() => tapping(2),"dotykanie 4":() => tapping(4),
    "spokojna wygrana":calm,próbki:samples,zamiana:swapping,odpowiedzi:answering,"plansze 5–16":route,"na ślepo":blind,"stary zapis":saved};
  const results = await Promise.allSettled(Object.values(parts).map(part => part()));
  const wrong = results.flatMap((r,i) => r.status==="rejected" ? [Object.keys(parts)[i]+": "+String(r.reason?.message || r.reason).split("\n")[0]] : []);
  assert(!wrong.length,wrong.join("\n  "));
  const [a,b,c,,,,,,lucky] = results.map(r => r.value);
  return "42 przejścia plansz 1, 2 i 4 (najwyżej "+[a,b,c].join("/")+" dotknięć), 12 dalszych obwodów, na ślepo "+lucky+"%";
}
