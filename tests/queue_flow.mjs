// Kolejka przy śluzie: 24 plansze, na których liczy się każda kreska wody w zbiorniku.
// Dotyk jest prawdziwy, a czas gry przesuwa test. Drogę przez planszę znajduje osobny model, a nie solver z gry.
import {eyes} from "./machines_flow.mjs";

const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const FORMER = Array.from({length:15},(_,i) => i+1), BOARDS = Array.from({length:24},(_,i) => i+17), EASY = BOARDS.slice(0,4);
const ROUTE = [1,2,3,...EASY,4,5,6,...BOARDS.slice(4,12),7,8,...BOARDS.slice(12,18),9,10,11,12,13,...BOARDS.slice(18),14,15];
const RING = [255,159,25], RED = [201,70,47];
const SAY = {goal:"Przepraw wszystkie łódki!",full:"Brakuje miejsca. Co możesz zmienić?",empty:"Zapas się skończył. Spróbuj jeszcze raz."};

// Komora ma całą porcję wody albo nie ma jej wcale. Jeden krok to jedno dotknięcie koła, bramy albo łódki.
function model({start, left, right, inside = []}) {
  const n = start.length, boats = [...[...left].map(kind => [kind,1,0]), ...[...right].map(kind => [kind,-1,n+1]), ...inside]
    .map(([kind,dir,zone]) => ({size:kind==="b" ? 2 : 1,zone,home:dir>0 ? n+1 : 0}));
  const first = marks => ({wet:start.map((h,i) => h>i/2),gate:-1,wheel:-1,marks,at:boats.map(b => b.zone)});
  const even = ({wet},i) => i===0 ? !wet[0] : i===n ? wet[n-1] : wet[0] && !wet[1];
  const done = s => s.at.every((zone,j) => zone===boats[j].home);
  function moves(s) {
    const out = [];
    for (let i=0; i<=n; i++) {
      if (s.wheel===i) out.push(["valve",i,{...s,wheel:-1}]);
      else if (s.wheel<0 && s.gate<0 && !even(s,i) && (i===n ? s.marks>0 : s.wet[i])) {
        const wet = s.wet.with(i===n ? n-1 : i,i===n);
        if (i && i<n) wet[0] = true;
        out.push(["valve",i,{...s,wet,wheel:i,marks:s.marks-(i===n)}]);
      }
      if (s.gate===i) out.push(["gate",i,{...s,gate:-1}]);
      else if (s.gate<0 && even(s,i) && (s.wheel<0 || s.wheel===i)) out.push(["gate",i,{...s,gate:i}]);
    }
    boats.forEach(({size,home},j) => {
      for (const way of [1,-1]) {
        const from = s.at[j], to = from+way;
        if (from===home || to<0 || to>n+1 || s.gate!==Math.min(from,to)) continue;
        const crowd = boats.reduce((sum,b,q) => sum+(q!==j && s.at[q]===to ? b.size : 0),size);
        if (to===0 || to===n+1 || crowd<=2) out.push(["boat",j,{...s,at:s.at.with(j,to)},way]);
      }
    });
    return out;
  }
  // Najkrótsza droga przy tylu kreskach w zbiorniku. `may` zawęża, kto może ruszyć.
  function solve(marks, may = () => true) {
    const key = s => JSON.stringify(Object.values(s)), seen = new Set([key(first(marks))]);
    for (let edge=[[first(marks),[]]]; edge.length;) {
      const next = [];
      for (const [s,path] of edge) {
        if (done(s)) return path;
        for (const [kind,index,to,way] of moves(s)) {
          if (kind==="boat" && !may(s,index) || seen.has(key(to))) continue;
          seen.add(key(to));
          next.push([to,[...path,[kind,index,way]]]);
        }
      }
      edge = next;
    }
  }
  // „Jedna łódka do końca, potem następna”, i to w najlepszej kolejności.
  const alone = (s,j) => s.at.every((zone,q) => q===j || zone===boats[q].home || zone===boats[q].zone);
  // Losowe stukanie tylko w to, co się rusza.
  function luck(marks, tries, random) {
    let won = 0;
    for (let i=0; i<tries; i++) for (let s=first(marks), t=0; t<120; t++) {
      const all = moves(s);
      s = all[Math.floor(random()*all.length)]?.[2] ?? s;
      if (done(s)) { won++; break; }
    }
    return won/tries;
  }
  const least = [0,1,2,3].find(marks => solve(marks));
  return {solve,alone,luck,least,signature:[n,start,least,solve(least).length,boats.map(b => [b.size,b.zone,b.home]).sort()].join("/")};
}

export async function queueFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function play({state, viewport=TALL}, scenario) {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
      const {events,persistedState} = await attachKidsEnv(page,{stateBox:{raw:state ? JSON.stringify(state) : ""}});
      await page.addInitScript(eyes);
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      await page.goto("https://kids.local/rzeka-i-sluza/index.html");
      await startGame(page);
      const look = (fn,...args) => page.evaluate(fn,...args);
      // Skok zegara o 0,1 s to jedna klatka gry, więc długie napełnianie nie czeka na laptop.
      const wait = async ms => { for (let t=0; t<ms; t+=100) await page.clock.fastForward(100); };
      const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
      const spot = (kind,index=0) => look(([kind,index]) => {
        const box = canvas.getBoundingClientRect(), {tank} = lock.queue ? queueScene() : {}, boat = kind==="boat" && lock.ships[index];
        const [x,y] = boat ? [boatPosition(boat).x,boatPosition(boat).y-6] : kind==="tank" ? [tank.x+tank.w/2,tank.y+tank.h*.36]
          : [wallX(index),kind==="gate" ? handleY(lock.walls[index]) : H-39];
        return [box.x+x,box.y+y];
      },[kind,index]);
      // Palec małego dziecka drży: w trakcie dotknięcia zjeżdża o 10 px.
      const tap = async (kind,index) => {
        const [x,y] = await spot(kind,index);
        await finger("touchStart",[x,y]);
        await finger("touchMove",[x+7,y+7]);
        await wait(100);
        await finger("touchEnd");
        await wait(100);
      };
      const hold = async (kind,index,dx) => {
        const [x,y] = await spot(kind,index);
        await finger("touchStart",[x,y]);
        for (let i=1; i<=4; i++) { await finger("touchMove",[x+dx*i/4,y]); await wait(100); }
        return [x,y];
      };
      const drag = async (kind,index,dx) => { await hold(kind,index,dx); await finger("touchEnd"); await wait(100); };
      // Jeden krok drogi z modelu. Łódkę raz się dotyka, a raz krótko popycha.
      const go = async ([kind,index,way], push) => {
        if (kind==="boat" && (push || way!==await look(i => lock.ships[i].dir,index))) await drag("boat",index,way*42);
        else await tap(kind,index);
        await wait(kind==="valve" ? await look(i => lock.walls[i].valve,index) ? 3500 : 0 : kind==="gate" ? 400 : 900);
      };
      const at = () => look(() => ({level,won,zones:lock.ships.map(s => s.zone),heights:lock.heights.map(h => +h.toFixed(2)),marks:+(lock.tank*lock.n).toFixed(2),moves,mistakes,
        open:lock.walls.findIndex(w => w.open),wheel:lock.walls.findIndex(w => w.valve)}));
      const said = text => events.speaks.filter(s => s.text===text).length;
      const logged = name => events.actions.filter(a => a.action===name).length;
      const badge = async () => (await page.textContent("#btnHint")).trim();
      const pick = async n => { await page.click("#btnLevels"); await page.click(`#levels [data-level="${n}"]`); await wait(100); };
      // Obwódka pulsuje i na chwilę chowa się za uchwytem, więc patrzymy przez kilka klatek.
      const ring = async (kind, index, frames=6) => {
        let most = 0;
        for (let i=0; i<frames; i++) {
          if (i) await wait(100);
          most = Math.max(most,await look(([[x,y],color]) => {
            const box = canvas.getBoundingClientRect();
            return ringShare([x-box.x,y-box.y],[23,35],color);
          },[await spot(kind,index),RING]));
        }
        return most;
      };
      // Powierzchnia wody w zbiorniku odczytana z ekranu, w kreskach od dna.
      const gauge = () => look(() => {
        const {x,y,w,h} = queueScene().tank, n = canvas.width/W, {data} = ctx.getImageData((x+w-16)*n,y*n,1,h*n);
        for (let i=0; i<h*n; i++) if (data[4*i+2]-data[4*i]>90) return +((h-i/n)/h*3.35-.35).toFixed(2);
        return 0;
      });
      await wait(100);
      await scenario({page,events,look,wait,finger,spot,tap,hold,drag,go,at,said,logged,badge,pick,ring,gauge});
      assert(!events.pageErrors.length,"Błąd gry: "+events.pageErrors);
      return JSON.parse(persistedState.raw);
    } finally { await ctx.close(); }
  }

  // Pełne przeszukanie: wody co do kreski, a chodzenie „jedna po drugiej” i losowe stukanie nie wystarcza.
  let seed = 7;
  const random = () => (seed = (seed*1664525+1013904223)%2**32)/2**32;
  const rules = () => play({},async ({look}) => {
    const all = await look(() => QUEUE), seen = new Map(), wrong = [];
    for (const id of BOARDS) {
      const {solve,alone,luck,least,signature} = model(all[id]), {tank} = all[id], easy = EASY.includes(id);
      if (easy ? least>1 || tank<3 || !solve(tank,alone) : least!==tank) wrong.push(`${id}: ${tank} kresek w zbiorniku, a trzeba ${least}`);
      if (!easy && solve(tank,alone)) wrong.push(id+": da się przeprawiać po jednej łódce");
      const lucky = easy ? 0 : luck(tank,200,random);
      if (lucky>.08) wrong.push(`${id}: losowe stukanie wygrywa ${Math.round(lucky*100)} razy na 100`);
      if (seen.has(signature)) wrong.push(`${id} jest powtórką ${seen.get(signature)}`);
      seen.set(signature,id);
    }
    assert(!wrong.length,wrong.join("; "));
  });

  // Plansze idą jedna po drugiej. Zapis ma zaliczone wszystko poza nimi.
  const route = (ids, viewport) => play({viewport,state:{lang:"pl",missionIdx:0,done:ROUTE.filter(n => !ids.includes(n))}},async ({page,events,look,wait,go,at,said}) => {
    for (const id of ids) {
      const now = await look(() => level);
      assert(now===id,`Po kolei powinna być plansza ${id}, a jest ${now}`);
      const {solve,least} = model(await look(id => QUEUE[id],id)), path = solve(least);
      for (const [i,move] of path.entries()) await go(move,i%2);
      const end = await at(), used = await look(() => Math.round((lock.capacity-lock.tank)*lock.n)), win = events.levels.at(-1);
      assert(end.won && used===least,`Plansza ${id}: droga z modelu nie wygrywa albo zużywa ${used} zamiast ${least}: `+JSON.stringify({end,path:path.join(" ")}));
      assert(win.level===id && win.success && !win.mistakes && win.moves===path.length,`Plansza ${id}: zły wpis wygranej `+JSON.stringify(win));
      await page.click("#btnNext");
      await wait(100);
    }
    assert(said(SAY.goal)===1,`Ten sam cel na kolejnych planszach padł ${said(SAY.goal)} razy zamiast raz`);
  });

  // Pierwsza ciasna plansza po jednej łódce: woda się kończy, a po ↺ widać ślad poprzedniej próby.
  const oneByOne = () => play({state:{done:ROUTE.filter(n => n!==21)}},async ({look,wait,tap,go,at,said,logged,spot,gauge}) => {
    const {solve,alone} = model(await look(() => QUEUE[21])), inTank = () => look(() => {
      const {x,y,w,h} = queueScene().tank;
      return [x+12,y+h-(h/3.35),w-30,h/3.35*.55];
    });
    await look(box => remember(box,"fresh"),await inTank());
    const full = await gauge();
    for (const move of solve(2,alone)) {
      await go(move);
      if (said(SAY.empty)) break;
    }
    const lost = await at(), dry = await gauge();
    assert(!lost.won && lost.zones.includes(0) && said(SAY.empty)===1,"Po jednej łódce powinno zabraknąć wody: "+JSON.stringify({lost,empty:said(SAY.empty)}));
    assert(full>.8 && full<1.2 && Math.abs(dry)<.2,`Na ekranie zbiornik ma mieć jedną kreskę, a potem nic: ${full} → ${dry}`);
    const [x,y] = await spot("tank"), sign = await look(([x,y,color]) => {
      const box = canvas.getBoundingClientRect();
      return ringShare([x-box.x,y-box.y],[20,29],color);
    },[x,y,RED]);
    assert(sign>.8,"Na pustym zbiorniku nie widać znaku „od nowa”: "+sign);
    const clean = await look(box => motion(box,"fresh").changed,await inTank());
    await tap("tank");
    const again = await at(), trace = await look(box => motion(box,"fresh").changed,await inTank());
    assert(logged("reset")===1 && again.marks===1.35 && again.moves===0 && Math.abs(await gauge()-full)<.1,"Dotknięcie pustego zbiornika powinno zacząć planszę od nowa: "+JSON.stringify(again));
    assert(trace>.03 && trace<clean,`Po nowej próbie nie widać, kto płynął na tej kresce: ${trace}`);
    for (const move of solve(1)) await go(move);
    assert((await at()).won,"Dwie naraz powinny wystarczyć");
    await tap("tank");
    await wait(100);
    assert(logged("reset")===1,"Zbiornik po wygranej nie jest przyciskiem");
  });

  // Zapis sprzed kolejki: nic nie ginie, a pierwszy brak to nowa, krótka plansza.
  async function oldSave() {
    const old = {lang:"pl",missionIdx:9,done:[1,2,3,4,5,6,7,8,9,10],hints:{"5":2,"6":1},hintsAtWin:{"5":1}};
    const save = await play({state:old},async ({page,look,pick,badge,go,at}) => {
      const label = (await page.textContent("#btnLevels")).trim(), {level} = await at();
      assert(level===17 && label==="4/39",`Stary zapis powinien otworzyć pierwszą kolejkę jako 4/39, a otwiera ${level} jako ${label}`);
      await page.click("#btnLevels");
      const list = await page.locator("#levels button").evaluateAll(all => all.map(b => [+b.dataset.level,b.classList.contains("passed")]));
      assert(list.map(([n]) => n).join()===[...ROUTE,16].join() && list.filter(([,passed]) => passed).map(([n]) => n).sort((a,b) => a-b).join()===old.done.join(),
        "Lista plansz ma złą kolejność albo zgubiła zaliczone: "+JSON.stringify(list));
      await page.click("#btnPickerClose");
      for (const [n,left] of [[5,0],[6,1],[17,2]]) {
        await pick(n);
        assert(await badge()==="💡"+left,`Na planszy ${n} powinno zostać podpowiedzi: ${left}, jest ${await badge()}`);
      }
      for (const move of model(await look(() => QUEUE[17])).solve(1)) await go(move,true);
      await page.click("#btnNext");
      assert((await at()).level===18,"Po pierwszej kolejce powinna być druga");
    });
    const extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
    assert(!extra.length && save.done.join()===[...old.done,17].join() && save.hints[5]===2 && save.hints[6]===1 && save.hintsAtWin[5]===1,
      "Zapis zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    await play({state:{...save,missionIdx:8}},async ({at,look}) => {
      assert(await look(() => level)===9 && await look(() => store.done.length)===11,"Powtórka wybrana z listy nie przetrwała wyjścia z gry: "+await look(() => level));
    });
  }

  // Podpowiedź wskazuje jedną rzecz i nic nie robi sama. Gdy wody już nie starczy, nie zużywa się na darmo.
  async function hints() {
    const state = {done:ROUTE.filter(n => n!==22)};
    const save = await play({state},async ({page,events,at,tap,go,wait,ring,badge,said,logged}) => {
      const start = JSON.stringify(await at());
      assert(await ring("gate",0)===0,"Obwódka na bramie przed prośbą o pomoc");
      await page.click("#btnHint");
      await wait(100);
      const shown = await ring("gate",0), other = await ring("gate",1);
      assert(shown>.1 && !other && await badge()==="💡1",`Podpowiedź powinna wskazać dolną bramę: ${shown} i ${other}, ${await badge()}`);
      await page.click("#btnHint");
      await wait(100);
      await page.click("#btnHint");
      await wait(100);
      assert(await badge()==="💡0" && logged("hint")===2 && logged("hint_blocked")===1 && JSON.stringify(await at())===start,"Podpowiedź zrobiła ruch za dziecko albo przekroczyła limit");
      await page.click("#btnReset");
      assert(await badge()==="💡0","Reset oddał podpowiedzi");
    });
    assert(save.hints[22]===2,"Zapis nie pamięta zużytych podpowiedzi");
    await play({state:{done:ROUTE.filter(n => n!==24)}},async ({page,go,at,wait,badge,said,logged}) => {
      await go(["valve",1]);
      await go(["valve",1]);
      assert((await at()).marks<1 && !said(SAY.empty),"Na górze ktoś jeszcze może popłynąć, więc za wcześnie na koniec");
      await page.click("#btnHint");
      await wait(100);
      assert(said(SAY.empty)===1 && await badge()==="💡2" && !logged("hint"),"Bez wody podpowiedź powinna poradzić nową próbę i zostać na później");
    });
  }

  // Palcem: zamknięta brama, pełna komora, wycofanie, rezygnacja w pół drogi i brama dotknięta za wcześnie.
  const gestures = () => play({state:{done:ROUTE.filter(n => n!==26)}},async ({page,events,look,wait,finger,tap,hold,drag,go,at,ring,said}) => {
    const boat = i => look(i => { const s = lock.ships[i]; return {x:s.at.x,nose:s.at.x+s.half,wall:wallX(0)-12,travel:s.travel}; },i);
    const rest = await boat(0), tones = await look(() => window.tones);
    await hold("boat",0,120);
    const pushed = await boat(0);
    assert(pushed.x>rest.x+2 && pushed.nose<=pushed.wall+1,"Łódka ciągnięta w zamkniętą bramę ma podpłynąć i stanąć przed nią: "+JSON.stringify({rest,pushed}));
    await finger("touchEnd");
    await wait(200);
    assert(await ring("gate",0)>.1 && await look(() => window.tones)>tones,"Zamknięta brama nie odpowiada na łódkę");
    await wait(800);
    assert(Math.abs((await boat(0)).x-rest.x)<2 && (await at()).zones.join()==="0,0,0","Łódka powinna wrócić na miejsce");

    await go(["gate",0]);
    // Rezygnacja w pół drogi: telefon przerwał gest albo palec wrócił do łódki.
    const before = await at();
    for (const quit of ["touchCancel","touchEnd"]) {
      const [x,y] = await hold("boat",0,60);
      if (quit==="touchEnd") await finger("touchMove",[x+4,y]);
      await finger(quit);
      await wait(900);
      const after = await at();
      assert(after.zones.join()==="0,0,0" && after.moves===before.moves,`Łódka popłynęła mimo rezygnacji (${quit}): `+JSON.stringify(after));
    }

    // Druga rusza zaraz za pierwszą, trzecia się nie mieści.
    await drag("boat",0,60);
    await tap("boat",1);
    await wait(1000);
    await drag("boat",2,60);
    await wait(900);
    const crowd = await at();
    assert(crowd.zones.join()==="1,1,0" && said(SAY.full)===1 && crowd.mistakes===1,"W komorze mieszczą się dwie małe łódki: "+JSON.stringify(crowd));
    const seats = await look(() => lock.ships.slice(0,2).map(s => s.at.x));
    assert(Math.abs(seats[0]-seats[1])>40,"Dwie łódki stoją na jednym miejscu: "+seats);
    await drag("boat",1,-60);
    await wait(900);
    await tap("boat",2);
    await tap("gate",0);
    assert((await at()).open===0,"Brama nie może się zamknąć na płynącej łódce");
    await wait(1200);
    const swapped = await at();
    assert(swapped.zones.join()==="1,0,1" && swapped.open===-1,"Łódkę można wycofać, a brama dotknięta w czasie przeprawy zamyka się po niej: "+JSON.stringify(swapped));

    // Woda unosi obie łódki na oczach dziecka, a obrót telefonu niczego nie gubi.
    const low = await look(() => lock.ships[0].at.y);
    await tap("valve",1);
    await wait(1200);
    const half = await look(() => lock.ships[0].at.y);
    await page.setViewportSize(WIDE);
    await wait(2800);
    const full = await at(), top = await look(() => [lock.ships[0].at.y,waterLevelToY(1)]);
    assert(half<low-60 && full.zones.join()==="1,0,1" && full.heights[1]===1 && Math.abs(top[0]-top[1])<2,"Woda nie niesie łódek albo obrót zgubił planszę: "+JSON.stringify({low,half,full,top}));
    await go(["gate",1]);
    await tap("boat",0);
    await wait(200);
    await page.setViewportSize(TALL);
    await wait(100);
    const sail = await look(() => { const s = lock.ships[0], from = seatX(1,s.seat); return {travel:s.travel,x:s.at.x,due:from+(queueBerth(s,2).x-from)*s.travel}; });
    assert(sail.travel>.2 && Math.abs(sail.x-sail.due)<3,"Obrót w pół przeprawy wytrącił łódkę z drogi: "+JSON.stringify(sail));
  });

  // Dawny statek też płynie za palcem, ale tylko przez otwartą bramę.
  const formerBoat = () => play({state:{missionIdx:1,done:[1]}},async ({events,go,drag,wait,at,pick}) => {
    await pick(2);
    await go(["valve",1]);
    await go(["valve",1]);
    await drag("boat",0,110);
    await wait(900);
    assert((await at()).zones[0]===1 && !events.levels.length,"Statek przepłynął przez zamkniętą bramę");
    await go(["gate",1]);
    await drag("boat",0,110);
    await wait(900);
    assert(events.levels.at(-1)?.level===2,"Statek z planszy 2 nie popłynął za palcem: "+JSON.stringify(await at()));
  });

  // Zapomniana dolna brama: widać prąd do rzeki, zbiornik się opróżnia, a brama prosi o zamknięcie.
  const leak = () => play({viewport:WIDE,state:{done:ROUTE.filter(n => n!==24)}},async ({look,wait,tap,go,ring,gauge,said}) => {
    await go(["gate",0]);
    await go(["boat",0,1],true);
    const passage = await look(() => [wallX(0)-15,waterLevelToY(0)+8,30,H-84-waterLevelToY(0)]);
    const stream = async () => {
      let most = 0, way = 0;
      for (let i=0; i<6; i++) {
        await look(box => remember(box,"water"),passage);
        await wait(100);
        const {changed,shift} = await look(box => motion(box,"water"),passage);
        most = Math.max(most,changed);
        if (changed>.02) way += shift;
      }
      return {most,way};
    };
    const calm = await stream(), full = await gauge();
    await tap("valve",1);
    const early = await ring("gate",0,1), running = await stream(), late = await ring("gate",0), left = await gauge();
    assert(calm.most<.02 && running.most>.02 && running.way<0 && !early && late>.1 && left<full-.4,"Nie widać, którędy ucieka woda: "+JSON.stringify({calm,running,early,late,full,left}));
    await wait(6000);
    assert(await gauge()<.05 && said(SAY.empty)===1,"Zbiornik powinien się opróżnić i raz to powiedzieć: "+await gauge());
  });

  // Dwa otwarte koła to przelot ze zbiornika do rzeki. O zakręcenie prosi to, które zostało otwarte.
  const twoWheels = () => play({state:{done:ROUTE.filter(n => n!==26)}},async ({page,look,tap,wait,ring,gauge,at,said}) => {
    await tap("valve",1);
    await wait(3500);
    const full = await gauge();
    await tap("valve",0);
    const early = await ring("valve",1,1);
    await wait(900);
    const late = await ring("valve",1), other = await ring("valve",0), left = await gauge();
    assert(!early && late>.1 && !other && left<full-.3,"Zapomniane koło nie pokazuje, że przez nie ucieka woda: "+JSON.stringify({early,late,other,full,left}));
    await page.click("#btnHint");
    assert(said(await look(() => LINES.pl.leak))===1 && !said(SAY.empty),"Przy dwóch otwartych kołach podpowiedź ma mówić o ucieczce wody");
    await tap("valve",1);
    await wait(3500);
    const {marks,heights} = await at(), after = await ring("valve",1);
    assert(!after && marks>.3 && !heights[1],"Zakręcenie koła powinno zatrzymać ucieczkę: "+JSON.stringify({after,marks,heights}));
  });

  // Stukanie we wszystko po kolei, w kółko: otwarte naraz koła i bramy wypuszczają cały zapas.
  const blindLoop = id => play({state:{done:ROUTE.filter(n => n!==id)}},async ({look,go,tap,wait,at,said}) => {
    const n = await look(() => lock.n), over = async () => said(SAY.empty)>0 || (await at()).won;
    for (let i=0; i<30 && !await over(); i++) {
      await go(["valve",i%(n+1)]);
      await go(["gate",i%(n+1)]);
      for (const j of await look(() => lock.ships.filter(s => !s.arrived).map(s => s.id))) { await tap("boat",j); await wait(900); }
    }
    const end = await at();
    assert(!end.won && said(SAY.empty)===1,`Plansza ${id}: ślepe stukanie po kolei wygrywa albo gra bez końca `+JSON.stringify(end));
  });

  // Każda plansza na każdym ekranie: łódki w kadrze, nic się nie nakłada, w każdą da się trafić palcem.
  const layout = () => play({},async ({page,look,wait}) => {
    const wrong = [];
    for (const viewport of [TALL,NARROW,WIDE]) {
      await page.setViewportSize(viewport);
      await wait(200);
      wrong.push(...await look(ids => ids.flatMap(id => {
        load(id);
        const {tank,walls,high,scale} = queueScene(), {n,ships} = lock, bad = [], line = Array.from({length:81},(_,i) => i-40);
        for (const s of ships) {
          const {x,y,scale:own} = s.at, half = s.half*own;
          if (x-half<-1 || x+half>W+1 || y-58*own*scale<0) bad.push(`łódka ${s.id} poza ekranem`);
          const mine = p => pick(p)?.index===s.id && pick(p).kind==="boat", wide = line.filter(d => mine({x:x+d,y:y-6})).length, tall = line.filter(d => mine({x,y:y-6+d})).length;
          if (Math.min(wide,tall)<44) bad.push(`w łódkę ${s.id} trudno trafić palcem: ${wide}×${tall}`);
          for (const o of ships) if (o.id>s.id && Math.abs(o.at.y-y)<30 && Math.abs(o.at.x-x)<(half+o.half*o.at.scale)*.8) bad.push(`łódki ${s.id} i ${o.id} na sobie`);
        }
        if (walls.some((x,i) => i && x-walls[i-1]<100) || walls[0]<28 || walls[n]>W-28) bad.push("koła zbyt blisko siebie");
        if (tank.x<walls[n-1]+23 || tank.x+tank.w>walls[n]-23) bad.push("zbiornik pod uchwytem bramy");
        // Najwyższy żagiel przy pełnej komorze nie wchodzi pod zbiornik.
        if (H>W ? tank.y+tank.h>high-57*scale : tank.x<seatX(n,1)+28*scale) bad.push("żagiel zasłonięty zbiornikiem");
        return bad.map(text => `${W}×${H}, plansza ${id}: ${text}`);
      }),BOARDS));
    }
    assert(!wrong.length,wrong.join("; "));
  });

  await play({state:{done:[1,2,3]}},async ({page,look}) => {
    const now = await look(() => level);
    await page.click("#btnLevels");
    const boards = (await page.locator("#levels button").allTextContents()).filter(text => /\d/.test(text)).length;
    assert(now===17 && boards===39,`Po trzech pierwszych planszach powinna czekać kolejka przy śluzie, a na liście 39 plansz. Jest plansza ${now} z ${boards}`);
  });
  const jobs = [
    () => route(BOARDS.slice(18),TALL), () => route(BOARDS.slice(12,18),NARROW), () => route(BOARDS.slice(4,12),WIDE), () => route(EASY,TALL),
    rules, oneByOne, oldSave, hints, gestures, formerBoat, leak, twoWheels, () => blindLoop(22), () => blindLoop(37), layout,
  ];
  const problems = [];
  await Promise.all(Array.from({length:5}, async () => {
    for (let job; (job = jobs.shift());) {
      try { await job(); } catch (error) { problems.push(String(error.message).split("\nCall log")[0]); }
    }
  }));
  assert(!problems.length,"\n  "+problems.sort().join("\n  "));
  return "24 plansze wygrane palcem co do kreski wody, zła kolejność, wyciek, gesty, podpowiedzi, stary zapis i układ w 3 rozmiarach";
}
