// „Wykop” w koparce: 31 krótkich plansz, na których liczy się każde nabranie.
// Dotyk jest prawdziwy, a czas gry przesuwa test. Drogę przez planszę znajduje osobny model ziemi, a nie solver z gry.
import {eyes} from "./machines_flow.mjs";

const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const EASY = [14,15,16,44,17];
const ROUTE = [...EASY,1,2,18,19,3,20,21,4,22,23,5,24,25,26,6,27,28,7,29,30,31,8,32,33,34,9,35,36,37,10,38,39,11,40,41,12,42,43];
// Krótkie plansze w kolejności z trasy. STARTS zaczynają coś nowego, a na SPARE paliwa jest o jedno nabranie więcej, niż trzeba.
const BOARDS = ROUTE.filter(n => n>13), STARTS = [14,44,18,22,30,37], SPARE = [18,19,20,21,22,23,30,31];
const without = (...ids) => ({done:ROUTE.filter(n => !ids.includes(n))});
const RING = [252,181,38], RED = [201,70,47], HINT = [255,210,60], WHITE = [255,253,244], INK = [35,57,75];
const SAY = {empty:"Zapas się skończył. Spróbuj jeszcze raz.",heavy:"Za ciężko! Spróbuj jeszcze raz.",here:"Spróbuj nabrać tutaj.",last:"To weź na końcu.",again:"Zacznij od początku."};
const HELP = {tank:["Tyle razy możesz jeszcze nabrać.","You can scoop this many more times."],crate:["Tyle klocków uniesie wywrotka.","The truck can carry this many blocks."]};
const GOALS = {stone:"Załaduj kamień na wywrotkę.",stones:"Załaduj oba kamienie.",chest:"Wydobądź skarb spod ziemi.",pond:"Wykop staw wzdłuż kreski.",load:"Załaduj wywrotkę do pełna."};
const goalOf = (id, {ground, pond}) => GOALS[pond ? "pond" : !ground.includes("*") ? "load" : BOARDS.indexOf(id)>BOARDS.indexOf(21) ? "chest" : ground.split("*").length>2 ? "stones" : "stone"];

const nearest = (list, far) => { const least = Math.min(...list.map(far)); return list.filter(one => far(one)<=least+1e-9); };

// Kolumna ziemi to cztery porcje od góry. Ruszają się piasek, glina, kamień i to, co trzeba wydobyć.
const SOFT = "sgk*", WEIGHT = {s:1,g:2,k:3,"*":1}, LONGEST = 6;
const columns = text => [0,1,2,3,4].map(c => text.split("/").map(row => row[c]).join(""));
const depth = column => (column+"#").search(/[^.]/);
const put = (column, r, ch) => column.slice(0,r)+ch+column.slice(r+1);
const rows = soil => [0,1,2,3].map(r => soil.map(column => column[r]).join("")).join("/");
const heft = list => list.reduce((sum,ch) => sum+WEIGHT[ch],0);
// Wszystko opada na to, co leży niżej. Piasek z wierzchu zsuwa się też do sąsiedniego dołu głębszego o dwie porcje.
function settle(soil) {
  for (;;) {
    soil = soil.map(column => column.replace(/[.sgk*]+/g,loose => loose.replaceAll(".","").padStart(loose.length,".")));
    const top = soil.map(depth), slides = soil.flatMap((column,c) => column[top[c]]!=="s" ? []
      : [c-1,c+1].filter(to => top[to]>=top[c]+2).map(to => ({c,to,drop:top[to]-top[c]})));
    if (!slides.length) return soil;
    const {c,to} = slides.reduce((best,one) => one.drop>best.drop ? one : best);
    soil = soil.with(c,put(soil[c],top[c],".")).with(to,put(soil[to],top[to]-1,"s"));
  }
}
// Nabranie to [szeroka?, kolumna, rząd]. Wąska bierze z góry albo z boku, z głębszego dołu obok.
function take(soil, [big,c,r]) {
  const cells = big ? [c-1,c,c+1] : [c];
  return {got:cells.map(i => soil[i][r]).filter(ch => ch!=="."),soil:settle(soil.map((column,i) => cells.includes(i) ? put(column,r,".") : column))};
}
// Skąd łyżka bierze tę porcję: 0 z góry, a 1 i -1 z głębszego dołu po prawej i po lewej.
function sideOf(soil, [big,c,r]) {
  const top = soil.map(depth);
  return big || r===top[c] ? 0 : top[c+1]>r ? 1 : -1;
}
function model({ground, pond, load, wide}) {
  const first = columns(ground), hole = pond && columns(pond);
  function moves(soil) {
    const top = soil.map(depth), out = [];
    for (let c=0; c<5; c++) for (let r=0; r<4; r++)
      if (SOFT.includes(soil[c][r]) && (r===top[c] || top[c-1]>r || top[c+1]>r)) out.push([false,c,r]);
    for (let c=1; wide && c<4; c++) {
      const three = soil.slice(c-1,c+2), r = Math.min(...three.map(depth));
      if (r<4 && three.every(column => ".sgk*".includes(column[r]))) out.push([true,c,r]);
    }
    return out;
  }
  // Miejsca, o które chodzi: skarby albo ziemia w zaznaczonym stawie.
  const goals = soil => soil.flatMap((column,c) => [...column].flatMap((ch,r) => (hole ? hole[c][r]==="x" && ch!=="." : ch==="*") ? [[c,r]] : []));
  // Mniej niż zero to przeciążenie. Bez skarbu wywrotka ma być załadowana do pełna.
  const missing = (soil, weight) => load && (weight>load || !goals(soil).length) ? load-weight : goals(soil).length;
  // Pełne przeszukanie warstwami: najmniej nabrań i jedna z najkrótszych dróg do wygranej (albo do przeciążenia).
  function solve(end = left => !left) {
    let edge = new Map([["",{soil:first,weight:0,path:[]}]]);
    for (let least=1; least<=LONGEST; least++) {
      const next = new Map();
      for (const at of edge.values()) for (const move of moves(at.soil)) {
        const {got,soil} = take(at.soil,move), weight = at.weight+heft(got), left = missing(soil,weight), path = [...at.path,move];
        if (end(left)) return {least,path};
        if (left>0) next.set(soil.join("/"),{soil,weight,path});
      }
      edge = next;
    }
    return {};
  }
  // Ślepe sposoby zawężają możliwe nabrania, a z reszty wybiera los. Bez skarbu i stawu „najbliższe” to te przy wywrotce.
  const cells = ([big,c,r]) => (big ? [c-1,c,c+1] : [c]).map(i => [i,r]), aims = soil => load && !goals(soil).length ? [[4,0]] : goals(soil);
  const bots = {
    "losowo":all => all,
    "po kolei od lewej":all => nearest(all,([big,c,r]) => 10*(c-big)+r),
    "po kolei od wywrotki":all => nearest(all,([big,c,r]) => 10*(4-c-big)+r),
    "najbliższe najpierw":(all, soil) => nearest(all,move => Math.min(...cells(move).flatMap(([c,r]) => aims(soil).map(([x,y]) => Math.hypot(x-c,y-r))))),
    "prosto w dół":(all, soil) => {
      const above = all.filter(([big,c,r]) => !big && r===depth(soil[c]) && goals(soil).some(([x]) => x===c));
      return above.length ? above : all;
    },
    ...wide && {"zawsze szeroka łyżka":all => all.filter(([big]) => big)},
    ...load && {"najcięższe najpierw":(all, soil) => nearest(all,move => -heft(take(soil,move).got)),"najlżejsze najpierw":(all, soil) => nearest(all,move => heft(take(soil,move).got))}
  };
  // Ile razy na sto wygrywa ślepy sposób: średnia ze wszystkich nabrań, które mógłby wylosować.
  function luck(bot, scoops = 9) {
    const known = new Map();
    const chance = (soil, weight, left) => {
      const key = soil.join("/")+left, list = left ? bot(moves(soil),soil) : [];
      if (!known.has(key)) known.set(key,list.reduce((sum,move) => {
        const next = take(soil,move), total = weight+heft(next.got), rest = missing(next.soil,total);
        return sum+(rest>0 ? chance(next.soil,total,left-1) : rest===0 ? 1 : 0)/list.length;
      },0));
      return known.get(key);
    };
    return 100*chance(first,0,scoops);
  }
  // Czy wygra ten, kto tą samą łyżką kopie wciąż w jednym miejscu.
  function rut([big,c], scoops = 9) {
    let soil = first, weight = 0, left = 1;
    for (let i=0; i<scoops && left>0; i++) {
      const move = moves(soil).find(one => one[0]===big && one[1]===c);
      if (!move) return false;
      const next = take(soil,move);
      soil = next.soil; weight += heft(next.got); left = missing(soil,weight);
    }
    return !left;
  }
  const seenFrom = side => [first,hole ?? []].map(all => side(all).join("/")).join(" ").replace("#","g")+load;
  return {first,moves,solve,bots,luck,rut,still:settle(first).join()===first.join(),signature:[seenFrom(all => all),seenFrom(all => all.toReversed())].sort()[0]};
}

export async function diggingFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function play({state, viewport=TALL}, scenario) {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
      const {events,persistedState} = await attachKidsEnv(page,{stateBox:{raw:state ? JSON.stringify(state) : ""}});
      await page.addInitScript(eyes);
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      await page.goto("https://kids.local/koparka-hydrauliczna/index.html");
      const look = (fn,...args) => page.evaluate(fn,...args);
      const card = await look(() => { const {textContent:text, children} = document.getElementById("kidsStartPictures"); return {text,drawn:[...children].filter(el => el.matches("canvas") && el.offsetHeight>=30).length}; });
      await startGame(page);
      const wait = async ms => { for (let t=0; t<ms; t+=100) await page.clock.fastForward(100); };
      const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
      // Środek porcji ziemi na ekranie.
      const middle = (c, r) => look(([x,y]) => {
        const box = canvas.getBoundingClientRect();
        return [box.x+view.x+k*x,box.y+view.y+k*y];
      },[column(c),row(r)+19]);
      // O obrocie gra dowiaduje się w prawdziwym czasie, więc na nowy rozmiar płótna trzeba poczekać.
      const turn = async size => {
        await page.setViewportSize(size);
        while (!await look(size => { const box = canvas.getBoundingClientRect(); return innerWidth===size.width && box.width===W && box.height===H; },size)) await new Promise(done => setTimeout(done,20));
        await wait(200);
      };
      const place = id => look(id => {
        const t = targets.findLast(t => t.id===id), box = canvas.getBoundingClientRect();
        return t && [box.x+t.x,box.y+t.y];
      },id);
      // Palec małego dziecka drży: w trakcie dotknięcia zjeżdża o 9 px.
      const tap = async ([x,y]) => {
        await finger("touchStart",[x,y]);
        await finger("touchMove",[x+7,y+5]);
        await wait(100);
        await finger("touchEnd");
        await wait(100);
      };
      const press = async id => tap(await place(id));
      const at = () => look(() => ({n:s.n,x:s.x,y:s.y,won:s.won,ground:s.ground,hold:s.hold,bed:s.bed,used:s.scoops?.length,mistakes:s.mistakes,moves:s.moves}));
      // Prowadzi łyżkę przez kolejne miejsca sceny. Palec trzyma ją tam, gdzie ją złapał.
      const lead = async (stops, end = "touchEnd") => {
        const start = await place("bucket"), {x,y} = await at(), zoom = await look(() => k);
        let last = start;
        await finger("touchStart",start);
        for (const [u,v] of stops) {
          const next = [start[0]+(u-x)*zoom,start[1]+(v-y)*zoom];
          await finger("touchMove",[(last[0]+next[0])/2,(last[1]+next[1])/2]);
          await finger("touchMove",last = next);
        }
        await wait(100);
        if (end) { await finger(end); await wait(100); }
      };
      const tapBucket = () => press("bucket");
      const column = c => 198+40*(c+.5), row = r => 277+38*r, SKY = 150;
      // Nabranie w miejscu z modelu. Z góry raz z wysoka, a raz po opuszczeniu na dno, z boku z głębszego dołu obok.
      const scoop = async ([big,c,r], soil, low) => {
        if (await look(() => s.wide)!==big) await press(big ? "wide" : "narrow");
        const {x} = await at(), side = sideOf(soil,[big,c,r]);
        const stops = [[x,SKY],[column(c+side),SKY]];
        if (side) stops.push([column(c+side),row(r)+2],[column(c)+2*side,row(r)+2]);
        else if (low) stops.push([column(c),row(r)-20]);
        await lead(stops);
        await tapBucket();
      };
      const toTruck = async end => lead([[(await at()).x,SKY],[434,SKY],[434,195]],end);
      const pour = async () => { await toTruck(); await tapBucket(); await wait(700); };
      const dig = async (path, soil) => {
        for (const move of path) { await scoop(move,soil); await pour(); soil = take(soil,move).soil; }
        return soil;
      };
      const board = async id => { const rules = await look(id => DIGS[id],id); return {...rules,...model(rules)}; };
      const said = text => events.speaks.filter(s => s.text===text).length;
      const logged = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail));
      const failed = () => logged("try_again").filter(a => a.failed).map(a => a.reason).join();
      const badge = async () => (await page.textContent("#btnHint")).trim();
      const pick = async n => { await page.click("#btnLevels"); await page.click(`#pickerGrid [data-level="${n}"]`); await wait(100); };
      // Udział obwódki danego koloru dookoła punktu. Pulsuje, więc patrzymy przez kilka klatek.
      const ring = async (spot, reach, color, frames = 4) => {
        let most = 0;
        for (let i=0; i<frames; i++) {
          if (i) await wait(100);
          most = Math.max(most,await look(([[x,y],reach,color]) => {
            const box = canvas.getBoundingClientRect();
            return ringShare([x-box.x,y-box.y],reach,color);
          },[spot,reach,color]));
        }
        return most;
      };
      // Porcje w żółtej ramce podpowiedzi.
      const marked = async () => {
        const out = [];
        for (let c=0; c<5; c++) for (let r=0; r<4; r++) if (await ring(await middle(c,r),[13,22],HINT,2)>.5) out.push([c,r]);
        return out.join(" ");
      };
      // Czy w tym prostokącie płótna coś się samo rusza: pulsuje albo płynie.
      const stirs = async box => {
        let most = 0;
        await look(box => remember(box,"still"),box);
        for (let i=0; i<3; i++) { await wait(100); most = Math.max(most,(await look(box => motion(box,"still"),box)).changed); }
        return most;
      };
      const around = async (id, reach) => { const [x,y] = await place(id), [u,v] = await look(() => { const box = canvas.getBoundingClientRect(); return [box.x,box.y]; }); return [x-u-reach,y-v-reach,2*reach,2*reach]; };
      // Prostokąt porcji na płótnie, do porównywania klatek.
      const cell = (c, r, w = 1, h = 1) => look(([x,y,w,h]) => [view.x+k*x,view.y+k*y,k*w,k*h],[198+40*c,277+38*r,40*w,38*h]);
      // Ile nabrań paliwa widać w kanistrze: wysokość żółtego słupka przy jego lewym brzegu.
      const gauge = () => look(() => {
        const n = canvas.width/W, rows = Math.min(30,(Math.min(H*.62,200)-30)/s.dig.fuel), h = Math.round(rows*s.dig.fuel*n), {data} = c.getImageData(21*n,24*n,1,h);
        let full = 0;
        for (let i=0; i<h; i++) if (data[4*i+2]<150) full++;
        return +(full/n/rows).toFixed(1);
      });
      await wait(100);
      await scenario({page,events,card,marked,stirs,around,look,wait,turn,finger,middle,place,tap,press,at,lead,tapBucket,column,row,SKY,scoop,toTruck,pour,dig,board,said,logged,failed,badge,pick,ring,cell,gauge});
      assert(!events.pageErrors.length,"Błąd gry: "+events.pageErrors);
      return JSON.parse(persistedState.raw);
    } finally { await ctx.close(); }
  }

  // Każda plansza przeszukana do końca. Jedno nabranie w zapasie jest na wejściu w zasadę i wszędzie tam,
  // gdzie ślepe sposoby i tak nie wystarczają. Na pozostałych paliwa jest co do nabrania.
  const rules = () => play({},async ({look}) => {
    const all = await look(() => DIGS), seen = new Map(), wrong = [];
    let before = 0;
    for (const id of BOARDS) {
      if (!all[id]) { wrong.push(id+": nie ma takiej planszy"); continue; }
      const {first,moves,solve,bots,luck,rut,still,signature} = model(all[id]), {least} = solve(), easy = EASY.includes(id), {ground,fuel,load} = all[id];
      if (!least) { wrong.push(id+": nie da się przejść"); continue; }
      const blind = scoops => easy ? [] : [
        ...Object.entries(bots).map(([name,bot]) => [name,luck(bot,scoops)]).filter(([,won]) => won>10).map(([name,won]) => `${id}: „${name}” wygrywa ${won.toFixed()} razy na 100`),
        ...[0,1,2,3,4].flatMap(c => [[false,c],[true,c]]).filter(way => rut(way,scoops)).map(([big,c]) => `${id}: wygrywa kopanie wciąż w jednym miejscu (${big ? "szeroką " : ""}${c})`)
      ];
      const due = easy || load ? undefined : SPARE.includes(id) || !blind(least+1).length ? least+1 : least;
      if (fuel!==due) wrong.push(`${id}: paliwa na ${fuel}, a powinno być na ${due}`);
      wrong.push(...blind(fuel));
      if (SPARE.includes(id) && moves(first).some(move => !(model({...all[id],ground:rows(take(first,move).soil)}).solve().least<fuel))) wrong.push(id+": już pierwsze nabranie potrafi przekreślić planszę");
      // Wywrotka uniesie co do klocka najlżejszą drogę do skarbu. Najkrótsza jest za ciężka.
      if (load && ground.includes("*") && (model({...all[id],load:load-1}).solve().least || model({...all[id],load:0}).solve().least>=least)) wrong.push(`${id}: nośność ${load} nie wymaga szukania lżejszej drogi`);
      if (load && !solve(left => left<0).least) wrong.push(id+": wywrotki nie da się przeciążyć");
      if (!still) wrong.push(id+": ziemia osuwa się przed pierwszym ruchem");
      if (!STARTS.includes(id) && least<before) wrong.push(`${id}: krótsza od poprzedniej w rozdziale`);
      before = least;
      if (seen.has(signature)) wrong.push(`${id} jest powtórką ${seen.get(signature)}`);
      seen.set(signature,id);
    }
    assert(!wrong.length,wrong.join("; "));
  });

  // Plansze idą jedna po drugiej palcem. Zapis ma zaliczone wszystko poza nimi.
  const route = (ids, viewport) => play({viewport,state:without(...ids)},async ({page,events,look,wait,at,scoop,pour,board}) => {
    const goals = [];
    for (const id of ids) {
      const {n} = await at();
      assert(n===id,`Po kolei powinna być plansza ${id}, a jest ${n}`);
      const rules = await board(id), {least,path} = rules.solve();
      let soil = rules.first;
      for (const [i,move] of path.entries()) {
        const next = take(soil,move);
        await scoop(move,soil,i%2);
        const {hold} = await at();
        assert(hold.join()===next.got.join(),`Plansza ${id}, nabranie ${i+1} (${move}): w łyżce jest „${hold}”, a powinno być „${next.got}”`);
        await pour();
        soil = next.soil;
      }
      const end = await at(), win = events.levels.at(-1);
      assert(end.won && end.used===least && columns(end.ground.match(/.{5}/g).join("/")).join()===soil.join(),`Plansza ${id}: droga z modelu nie wygrywa albo ziemia leży inaczej: `+JSON.stringify({end,soil}));
      assert(win.level===id && win.success && !win.mistakes && win.moves===end.moves,`Plansza ${id}: zły wpis wygranej `+JSON.stringify(win));
      goals.push(goalOf(id,rules));
      await page.click("#btnNext");
      await wait(100);
    }
    const heard = events.speaks.map(s => s.text).filter(text => Object.values(GOALS).includes(text)).join(" ");
    const due = goals.filter((text,i) => text!==goals[i-1]).join(" ");
    assert(heard.startsWith(due),`Cel powinien padać tylko wtedy, gdy się zmienia: „${heard}” zamiast „${due}”`);
  });

  // Dwie pierwsze plansze pokazują gest bez słów: łyżka, wywrotka i znowu łyżka. Potem pierścieni już nie ma.
  const firstSteps = () => play({},async ({page,wait,at,middle,tap,place,ring,scoop,toTruck,tapBucket,pour,board}) => {
    const [bucket,truck] = [() => place("bucket"),() => place("bed")], round = [18,28];
    const {first,solve} = await board(14), next = await board(15);
    assert(await ring(await bucket(),round,RING)>.5 && await ring(await truck(),round,RING)<.2,"Pierwsza plansza nie zaprasza do łyżki");
    // Dotknięty kamień wskazuje łyżkę, ale tylko do chwili, gdy ona już coś nabierze.
    await tap(await middle(2,0));
    await scoop(solve().path[0],first);
    assert(await ring(await truck(),round,RING)>.4 && await ring(await bucket(),round,RING)<.2,"Z pełną łyżką obwódka powinna czekać na wywrotce");
    await toTruck();
    assert(await ring(await bucket(),round,RING)>.4,"Nad wywrotką obwódka powinna wrócić na łyżkę");
    await tapBucket();
    await wait(700);
    assert((await at()).won,"Pierwszy kamień nie wjechał na wywrotkę");
    await page.click("#btnNext");
    await wait(100);
    const second = await at(), again = await ring(await bucket(),round,RING);
    assert(second.n===15 && again>.5,`Na drugiej planszy też ma być zaproszenie: ${second.n}, ${again}`);
    await scoop(next.solve().path[0],next.first);
    await tapBucket();
    await pour();
    assert(await ring(await bucket(),round,RING)>.4 && await ring(await truck(),round,RING)<.2,"Po wysypaniu obwódka powinna wrócić z wywrotki na łyżkę");
    await page.click("#btnLevels");
    await page.click('#pickerGrid [data-level="16"]');
    await wait(100);
    assert(await ring(await bucket(),round,RING)<.2,"Od trzeciej planszy zaproszenie nie jest potrzebne");
  });

  // 44: gotowy dół, a kamień w jego ścianie. Gest bez słów prowadzi w dół i w bok. Wyjęcie od góry też jest dobre.
  const sideways = () => play({state:without(44)},async ({page,events,stirs,wait,at,lead,tapBucket,middle,place,ring,cell,column,row,SKY,toTruck,dig,board,pick}) => {
    const {n} = await at(), label = (await page.textContent("#btnLevels")).trim(), round = [18,28], spoken = events.speaks.length;
    assert(n===44 && label==="4/43",`Po planszy 16 powinna być 44 jako 4/43, a jest ${n} jako ${label}`);
    const {first} = await board(44), way = [await stirs(await cell(2,1,1,2)),await stirs(await cell(2,3,1.5,1))];
    assert(Math.min(...way)>.01 && await ring(await middle(3,3),round,RING)>.4,`Gest nie pokazuje drogi w dół i w bok: ${way}`);
    await lead([[column(2),SKY],[column(2),row(3)+2]]);
    await lead([[column(3)-2,row(3)+2]]);
    assert(await ring(await place("bucket"),round,RING)>.4,"Przy kamieniu obwódka powinna poprosić o dotknięcie łyżki");
    await tapBucket();
    assert((await at()).hold.join()==="*" && await ring(await place("bed"),round,RING)>.4,"Łyżka powinna wyjąć kamień z boku i dostać zaproszenie nad wywrotkę");
    await toTruck();
    assert(events.speaks.length===spoken,"Gest miał być bez słów: "+events.speaks.slice(spoken).map(s => s.text));
    await tapBucket();
    await wait(700);
    const side = await at();
    assert(side.won && side.used===1,"Ruch w bok nie kończy planszy: "+JSON.stringify(side));
    await pick(44);
    await dig([[false,3,1],[false,3,2],[false,3,3]],first);
    const top = await at();
    assert(top.won && top.used===3,"Kamień wyjęty od góry też ma się liczyć: "+JSON.stringify(top));
  });

  // Dotknięcie łyżki tam, gdzie wisi, nigdy nie szkodzi. Nad wywrotką niczego nie nabiera, tylko pokazuje wykop,
  // a ramka „to nabiorę” czeka, aż dziecko ruszy łyżkę.
  const firstTap = () => play({},async ({look,at,lead,tapBucket,middle,place,ring,column,SKY,board,pick}) => {
    const wrong = [], ids = Object.keys(await look(() => DIGS)).map(Number);
    for (const id of ids) {
      await pick(id);
      const rules = await board(id), {first,fuel,load} = rules;
      const framed = async () => { for (const c of [0,1,2,3,4]) if (depth(first[c])<4 && await ring(await middle(c,depth(first[c])),[13,22],WHITE,2)>.5) return true; };
      const early = await framed();
      await tapBucket();
      const {ground,used,hold} = await at();
      if (!fuel && !load) {
        if (!model({...rules,ground:ground.match(/.{5}/g).join("/")}).solve().least) wrong.push(id+": pierwsze dotknięcie przekreśla planszę");
        continue;
      }
      if (early) wrong.push(id+": ramka czeka, zanim dziecko ruszy łyżkę");
      if (used || hold.length) wrong.push(id+": pierwsze dotknięcie już nabiera");
      else if (await ring(await place("pit"),[18,30],RING)<.4) wrong.push(id+": dotknięta łyżka nie pokazuje wykopu");
      const loose = [4,3,2].find(c => SOFT.includes(first[c][depth(first[c])]));
      await lead([[column(4),SKY],[column(loose),SKY]]);
      if (!await framed()) wrong.push(id+": po ruchu nie widać, co weźmie łyżka");
    }
    assert(ids.length===BOARDS.length && !wrong.length,ids.length+" plansz; "+wrong.join("; "));
  });

  // Jedno zbędne nabranie mieści się w zapasie.
  const spare = () => play({state:without(18)},async ({at,dig,board}) => {
    const rules = await board(18), soil = await dig([[false,0,0]],rules.first);
    await dig(model({...rules,ground:rows(soil)}).solve().path,soil);
    const end = await at();
    assert(end.won && end.used===rules.fuel && end.used===rules.solve().least+1,"Plansza 18 nie wybacza jednego zbędnego nabrania: "+JSON.stringify(end));
  });

  // Rura z góry i z boku: widać i słychać od razu, łyżka odskakuje, a dół i paliwo zostają.
  const pipe = () => play({state:without(22)},async ({events,look,wait,finger,at,lead,scoop,pour,board,cell,column,row,SKY,failed,gauge}) => {
    const {first,solve} = await board(22), {path} = solve(), box = await cell(2,1);
    const hit = async (stops, times) => {
      const before = await at(), fuel = await gauge(), tones = await look(() => window.tones);
      await look(box => remember(box,"pipe"),box);
      await lead(stops,"");
      const after = await at(), {changed} = await look(box => motion(box,"pipe"),box);
      assert(after.mistakes===times && failed()===Array(times).fill("water").join(),`Uderzenie w rurę to jedna pomyłka: ${after.mistakes}, „${failed()}”`);
      assert(await look(() => window.tones)>tones+1 && changed>.04,`Uderzenia w rurę nie widać albo nie słychać: ${changed}`);
      assert(after.y<stops.at(-1)[1]-15 && after.ground===before.ground && after.used===before.used && await gauge()===fuel,"Łyżka ma odskoczyć, a dół i paliwo zostać: "+JSON.stringify({before,after}));
      await finger("touchEnd");
      await wait(1500);
      assert((await look(box => motion(box,"pipe"),box)).changed>.03,"Ślad po uderzeniu zniknął");
    };
    await hit([[column(2),SKY],[column(2),row(2)]],1);
    let soil = first;
    for (const [i,move] of path.entries()) {
      // Po dwóch nabraniach obok rury jest dół. Łyżka wepchnięta w bok też w nią uderza.
      if (i===2) await hit([[column(1),SKY],[column(1),row(1)+2],[column(2)+6,row(1)+2]],2);
      await scoop(move,soil);
      await pour();
      soil = take(soil,move).soil;
    }
    const win = events.levels.at(-1);
    assert(win?.success && win.mistakes===2,"Po uderzeniach plansza ma dać się dokończyć: "+JSON.stringify(win));
  });

  // Przewód, korzenie i mur odpowiadają po swojemu, a ziemia nad nimi zostaje na miejscu.
  const obstacles = () => play({state:without(23)},async ({look,wait,at,lead,dig,board,pick,failed,column,row,SKY}) => {
    const cases = [[23,[],3,0,"leaves"],[24,[[false,1,0]],1,1,"brick"],[28,[[false,2,0]],2,1,"crack"]];
    for (const [id,path,c,r,reason] of cases) {
      await pick(id);
      await dig(path,(await board(id)).first);
      const before = await at(), tones = await look(() => window.tones), old = failed();
      await lead([[before.x,SKY],[column(c),SKY],[column(c),row(r)+20]]);
      const after = await at();
      assert(failed()===[old,reason].filter(Boolean).join() && await look(() => window.tones)>tones+1 && after.ground===before.ground && !after.hold.length,
        `Plansza ${id}: uderzenie (${reason}) bez odpowiedzi: `+JSON.stringify({odpowiedzi:failed(),before,after}));
      await wait(200);
    }
  });

  // Kopanie prosto w dół: piasek się zsuwa, paliwo się kończy, a po ↺ widać, gdzie wtedy brała łyżka.
  // Trzy przegrane rundy to trzy podejścia, więc dopiero po trzeciej pulsuje lista plansz.
  const dry = () => play({state:without(18)},async ({page,look,at,dig,place,tap,board,said,logged,failed,ring,cell,gauge}) => {
    const {first,solve,fuel} = await board(18), down = [], pit = await cell(0,0,5,4), exits = () => page.locator("[data-kids-exit]").count();
    for (let soil=first; down.length<fuel; soil=take(soil,down.at(-1)).soil) down.push([false,3,depth(soil[3])]);
    await look(box => remember(box,"fresh"),pit);
    assert(await gauge()===fuel,`W kanistrze powinno być widać ${fuel} nabrania, a jest ${await gauge()}`);
    for (let round=1; round<=3; round++) {
      await dig(down,first);
      const lost = await at(), sign = await place("again");
      assert(!lost.won && lost.used===fuel && said(SAY.empty)===round && await gauge()<.3,"Bez paliwa powinien być koniec rundy: "+JSON.stringify({lost,mowa:said(SAY.empty),paliwo:await gauge()}));
      assert(sign && await ring(sign,[21,29],RED)>.8,"Na pustym kanistrze nie widać znaku „od nowa”");
      const dug = (await look(box => motion(box,"fresh"),pit)).changed;
      assert(await exits()===0,`Wyjście pulsuje już w ${round}. rundzie`);
      await tap(sign);
      const again = await at(), trace = (await look(box => motion(box,"fresh"),pit)).changed;
      assert(logged("reset").length===round && !again.used && !again.bed.length && await gauge()===fuel,"↺ na kanistrze ma zacząć planszę od nowa: "+JSON.stringify(again));
      assert(trace>.005 && trace<dug/2,`Po ↺ nie widać śladu poprzedniej próby: ${trace} przy ${dug} po kopaniu`);
    }
    assert(await exits()===1 && !failed(),`Po trzech rundach powinna pulsować lista plansz: ${await exits()}, „${failed()}”`);
    await dig(solve().path,first);
    assert((await at()).won && await exits()===0,"Po wygranej nic już nie odsyła do innej planszy");
  });

  // Na 37 i 38 pierwsza porcja i jej klocki w skrzyni zapalają się razem, dalej już nie. Za ciężki ładunek kończy rundę:
  // nadmiar jest czerwony, a znak ↺ stoi obok skrzyni, więc widać ją całą.
  const heavy = () => play({state:without(37,38,39)},async ({look,wait,at,stirs,around,cell,dig,scoop,toTruck,tapBucket,pick,place,tap,board,said,logged,ring}) => {
    const block = i => look(i => {
      const box = canvas.getBoundingClientRect(), cols = Math.min(4,s.dig.load), left = W-21*cols-18, foot = 26+21*Math.ceil(s.dig.load/cols);
      return [box.x+left+21*(i%cols+.5),box.y+foot-21*(Math.floor(i/cols)+.5)];
    },i);
    for (const id of [39,38,37]) {
      await pick(id);
      const {first,solve} = await board(id);
      await scoop(solve().path[0],first);
      await toTruck();
      await tapBucket();
      await wait(1000);
      const lights = async () => { const [x,y] = await block(0), box = await look(() => { const {x,y} = canvas.getBoundingClientRect(); return [x,y]; }); return [await stirs([x-box[0]-14,y-box[1]-14,28,28]),await stirs(await around("bed",15))]; };
      const lit = await lights();
      await wait(2500);
      const out = await lights();
      assert((id===39 ? Math.max(...lit)<.005 : Math.min(...lit)>.02) && Math.max(...out)<.005,`Plansza ${id}: porcja i jej klocek mają się na chwilę zapalić razem tylko na 37 i 38: ${lit}, potem ${out}`);
    }
    await pick(37);
    const {first,solve,load} = await board(37);
    await dig(solve(left => left<0).path,first);
    const lost = await at(), sign = await place("again"), full = heft(lost.bed), left = (await block(0))[0]-10.5;
    assert(!lost.won && said(SAY.heavy)===1 && !said(SAY.empty) && full>load,"Przeciążona wywrotka powinna zakończyć rundę: "+JSON.stringify(lost));
    assert(sign && await ring(sign,[21,29],RED)>.8,"Przy przeciążonej skrzyni nie widać znaku „od nowa”");
    assert(sign[0]+28<left-8,`Znak „od nowa” zasłania skrzynię w klockach: ${sign[0]} przy ${left}`);
    for (let i=0; i<full; i++) assert((await ring(await block(i),[0,6],RED,1)>.8)===(i>=load),`Klocek ${i+1} z ${full} ma zły kolor, a wywrotka uniesie ${load}`);
    await tap(sign);
    assert(logged("reset").length===1 && !(await at()).bed.length && !await look(() => s.out),"↺ przy skrzyni ma zacząć planszę od nowa");
  });

  // Pierwsza podpowiedź pokazuje koniec planu i stronę, z której wziąć ostatnią porcję, a druga początek. Środek zostaje dla dziecka.
  async function hints() {
    const save = await play({state:without(20)},async ({page,wait,at,board,middle,ring,marked,badge,said,logged}) => {
      const {first,solve} = await board(20), {path} = solve(), [,c,r] = path.at(-1), start = JSON.stringify(await at());
      const side = sideOf(path.slice(0,-1).reduce((soil,move) => take(soil,move).soil,first),path.at(-1)), spots = [[c,r-1],[c-1,r],[c+1,r]];
      const arrow = async ([c,r]) => ring(await middle(c,r),[0,12],HINT,2), from = side ? [c+side,r] : [c,r-1];
      assert(!await marked(),"Ramka świeci przed prośbą o pomoc");
      await page.click("#btnHint");
      await wait(100);
      assert(await marked()===`${c},${r}` && said(SAY.last)===1 && !said(SAY.here) && await badge()==="💡1",`Pierwsza podpowiedź ma pokazać ostatnie nabranie (${c},${r}), a świeci: ${await marked()}, ${await badge()}`);
      for (const spot of spots) assert((await arrow(spot)>.7)===(spot.join()===from.join()),`Strzałka ma pokazać, że ostatnią porcję bierze się od ${from}: ${spot} ma ${await arrow(spot)}`);
      assert(await ring(await middle(c,r),[0,10],INK,2)<.3,"Podpowiedź numeruje nabrania");
      await page.click("#btnHint");
      await wait(100);
      assert(await marked()===path[0].slice(1).join() && said(SAY.here)===1,"Druga podpowiedź ma pokazać tylko pierwsze nabranie, a świeci: "+await marked());
      await page.click("#btnHint");
      await wait(100);
      assert(await badge()==="💡0" && logged("hint").length===2 && logged("hint_blocked").length===1 && JSON.stringify(await at())===start,"Podpowiedź zrobiła ruch za dziecko albo przekroczyła limit");
      await page.click("#btnReset");
      await wait(100);
      assert(await badge()==="💡0" && !await marked(),"Reset oddał podpowiedzi");
    });
    assert(save.hints[20]===2,"Zapis nie pamięta zużytych podpowiedzi");
    await play({state:without(18,19,33)},async ({page,wait,at,dig,board,marked,press,place,tap,pick,badge,said,logged}) => {
      const rules = await board(18), soil = await dig([[false,0,0],[false,0,1]],rules.first);
      assert(!(model({...rules,ground:rows(soil)}).solve().least<=rules.fuel-2),"Dwa zbędne nabrania miały przekreślić planszę 18");
      assert(!await place("again"),"Znak „od nowa” zdradza za wcześnie, że się nie uda");
      await page.click("#btnHint");
      await wait(100);
      assert(await badge()==="💡2" && !logged("hint").length && said(SAY.again)===1,"Gdy paliwa już nie starczy, podpowiedź ma poradzić nową próbę i zostać na później");
      await tap(await place("again"));
      assert(logged("reset").length===1 && !(await at()).bed.length,"Znak na kanistrze nie zaczyna od nowa");
      // Gdy brakuje jednego nabrania, pierwsza podpowiedź pokazuje je od razu.
      await pick(19);
      const {first,solve} = await board(19), {path} = solve();
      await dig(path.slice(0,-1),first);
      await page.click("#btnHint");
      await wait(100);
      assert(await marked()===path.at(-1).slice(1).join() && said(SAY.here)===1 && !said(SAY.last),"Ostatnie brakujące nabranie ma być pokazane od razu, a świeci: "+await marked());
      // Ramka na trzy porcje zostaje, gdy dziecko idzie po szeroką łyżkę.
      await pick(33);
      for (let i=0; i<2; i++) await page.click("#btnHint");
      const frame = await marked();
      await press("wide");
      assert(frame && await marked()===frame,`Ramka szerokiej łyżki znika po jej założeniu: „${frame}”, potem „${await marked()}”`);
    });
  }

  // Kto idzie tylko za żarówkami, nie skończy planszy: po dwóch podpowiedziach ma za sobą jedno nabranie.
  const bulbs = () => play({state:without(18,19,20,21)},async ({page,wait,at,board,pick,scoop,pour,marked}) => {
    const wrong = [];
    for (const id of [18,19,20,21]) {
      await pick(id);
      const {first,moves} = await board(id);
      let soil = first;
      for (let i=0; i<2; i++) {
        await page.click("#btnHint");
        await wait(100);
        const spots = (await marked()).split(" ");
        for (let move; (move = moves(soil).find(([,c,r]) => spots.includes(c+","+r))); soil = take(soil,move).soil) {
          spots.splice(spots.indexOf(move.slice(1).join()),1);
          await scoop(move,soil);
          await pour();
        }
      }
      const {won,used} = await at();
      if (won || used!==1) wrong.push(`${id}: ${won ? "wygrana" : "nabrań"} po ${used}`);
    }
    assert(!wrong.length,"Same żarówki prowadzą przez planszę. "+wrong.join("; "));
  });

  // Druga łyżka na półce pulsuje, dopóki dziecko jej nie założy. Potem już nie, także gdy wróci wąska.
  const invites = () => play({state:without(30,31,32)},async ({pick,press,stirs,around}) => {
    for (const id of [30,31]) {
      await pick(id);
      const calm = await stirs(await around("narrow",28)), calls = await stirs(await around("wide",38));
      await press("wide");
      const on = await stirs(await around("wide",38));
      await press("narrow");
      const back = await stirs(await around("wide",38));
      assert(calls>.01 && !calm && !on && !back,`Plansza ${id}: zaproszenie do drugiej łyżki ${calls}, na wąskiej ${calm}, po założeniu ${on}, po powrocie do wąskiej ${back}`);
    }
    await pick(32);
    assert(!await stirs(await around("wide",38)),"Od planszy 32 druga łyżka nie powinna już zapraszać");
  });

  // „?” objaśnia kanister i skrzynię w klockach tylko tam, gdzie są. Wskaźniki i łyżki rysuje sama gra, także na karcie startowej.
  const help = () => play({state:without(14,18,30,37)},async ({page,card,wait,pick,said}) => {
    assert(card.drawn===1 && !card.text.includes("🚜"),"Karta startowa ma pokazać łyżkę z gry zamiast traktora: "+JSON.stringify(card));
    for (const [lang,ids] of [[0,[14,18,30,37]],[1,[30,37]]]) {
      if (lang) await page.click("#btnLang");
      for (const id of ids) {
        await pick(id);
        await page.click("#btnHelp");
        await wait(100);
        const list = await page.locator("#helpLegend button").evaluateAll(all => all.map(b => {
          const art = b.querySelector("canvas"), box = b.getBoundingClientRect(), at = art?.getBoundingClientRect();
          const inked = art && art.getContext("2d").getImageData(0,0,art.width,art.height).data.filter((v,i) => i%4===3 && v>200).length/art.width/art.height;
          return {name:b.getAttribute("aria-label"),text:b.textContent,shown:!!art && inked>.2 && at.height>=30 && at.left>=box.left && at.right<=box.right && at.top>=box.top && at.bottom<=box.bottom};
        }));
        const extra = {18:["tank"],30:["tank"],37:["crate"]}[id] ?? [], due = Object.keys(HELP).filter(key => list.some(b => b.name===HELP[key][lang]));
        assert(due.join()===extra.join() && !list.some(b => b.text.includes("🚜")),`Pomoc na planszy ${id} objaśnia „${due}” zamiast „${extra}” albo pokazuje traktor`);
        for (const key of extra) {
          assert(list.find(b => b.name===HELP[key][lang]).shown,`Pomoc na planszy ${id}: rysunku „${key}” nie widać na przycisku`);
          await page.locator(`#helpLegend [aria-label="${HELP[key][lang]}"]`).click();
          assert(said(HELP[key][lang])>0,"Przycisk w pomocy milczy: "+HELP[key][lang]);
        }
        await page.click("#btnHelpPlay");
      }
    }
  });

  // Zapis sprzed „Wykopów”: nic nie ginie, a pierwszy brak to pierwsza krótka plansza.
  async function oldSave() {
    const old = {lang:"pl",level:9,last:9,done:[1,2,3,4,5,6,7,8],hints:{"5":2,"6":1},hintsAtWin:{"5":1}};
    const save = await play({state:old},async ({page,at,dig,board,badge,pick}) => {
      const label = (await page.textContent("#btnLevels")).trim(), {n} = await at();
      assert(n===14 && label==="1/43",`Stary zapis powinien otworzyć pierwszy wykop jako 1/43, a otwiera ${n} jako ${label}`);
      await page.click("#btnLevels");
      const list = await page.locator("#pickerGrid button").evaluateAll(all => all.map(b => [+b.dataset.level,b.classList.contains("done")]));
      assert(list.map(([n]) => n).join()===[...ROUTE,13].join() && list.filter(([,done]) => done).map(([n]) => n).sort((a,b) => a-b).join()===old.done.join(),
        "Lista plansz ma złą kolejność albo zgubiła zaliczone: "+JSON.stringify(list));
      await page.click("#btnPickerClose");
      for (const [n,left] of [[5,0],[6,1],[14,2]]) {
        await pick(n);
        assert(await badge()==="💡"+left,`Na planszy ${n} powinno zostać podpowiedzi: ${left}, jest ${await badge()}`);
      }
      const {first,solve} = await board(14);
      await dig(solve().path,first);
      await page.click("#btnNext");
      assert((await at()).n===15,"Po pierwszym wykopie powinien być drugi");
    });
    const extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
    assert(!extra.length && save.done.join()===[...old.done,14].join() && save.hints[5]===2 && save.hints[6]===1 && save.hintsAtWin[5]===1,
      "Zapis zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    await play({state:{...save,level:8,last:8}},async ({at,look}) => {
      assert((await at()).n===8 && await look(() => store.done.length)===9,"Powtórka wybrana z listy nie przetrwała wyjścia z gry: "+(await at()).n);
    });
    // Zapis z trasy 42 plansz: czeka nowa plansza 44, a po niej ta, na której dziecko stało. Podpowiedzi się nie odnawiają.
    const recent = {lang:"pl",level:19,last:19,done:[14,15,16,17,1,2,18],hints:{"18":2,"19":1},hintsAtWin:{"18":2},courseSig:"42:14ybsez"};
    const kept = await play({state:recent},async ({page,at,dig,board,badge,pick}) => {
      const label = (await page.textContent("#btnLevels")).trim(), {n} = await at();
      assert(n===44 && label==="4/43",`Zapis z 42 planszami powinien otworzyć 44 jako 4/43, a otwiera ${n} jako ${label}`);
      const {first,solve} = await board(44);
      await dig(solve().path,first);
      await page.click("#btnNext");
      assert((await at()).n===19 && await badge()==="💡1",`Po planszy 44 powinna wrócić 19 z jedną podpowiedzią, a jest ${(await at()).n} i ${await badge()}`);
      await pick(18);
      assert(await badge()==="💡0","Zużyte podpowiedzi na 18 wróciły: "+await badge());
    });
    assert(kept.done.join()===[...recent.done,44].join() && kept.hints[18]===2 && kept.hints[19]===1 && kept.hintsAtWin[18]===2,"Zapis z 42 planszami zgubił dane: "+JSON.stringify(kept));
  }

  // Palcem: rezygnacja, wysoka burta, pełna łyżka daleko od wywrotki, dotknięta ziemia i obrót telefonu.
  const gestures = () => play({state:without(16)},async ({look,wait,turn,tap,at,lead,tapBucket,column,SKY,scoop,pour,board,middle,place,ring,cell,logged,failed}) => {
    const {first,solve} = await board(16), {path} = solve(), start = await at(), tones = () => look(() => window.tones);
    await lead([[column(2),SKY],[column(3),SKY]],"touchCancel");
    const back = await at();
    assert(back.x===start.x && back.y===start.y && back.moves===start.moves,"Przerwany gest powinien cofnąć łyżkę: "+JSON.stringify(back));

    let heard;
    for (const [what,c,r] of [["ziemia",3,1],["pusta okolica",4,-3]]) {
      heard = await tones();
      await tap(await middle(c,r));
      assert(await tones()>heard && (await at()).ground===start.ground && await ring(await place("bucket"),[24,38],RING)>.4,`Dotknięta ${what} ma się odezwać i wskazać łyżkę`);
      await wait(3000);
    }

    // Porcja znika z ziemi dopiero w łyżce, a piasek obok zsuwa się na oczach dziecka.
    await scoop(path[0],first);
    const full = await at();
    assert(full.hold.length===1 && full.used===1,"Dotknięcie łyżki nie nabrało ziemi: "+JSON.stringify(full));
    heard = await tones();
    await tapBucket();
    assert((await at()).hold.length===1 && await tones()>heard && await ring(await place("bed"),[24,38],RING)>.4,"Pełna łyżka daleko od wywrotki ma wskazać, dokąd jechać");

    // Wywrotka z wysoką burtą: niżej łyżka o nią stuka, a dopiero górą wchodzi.
    heard = await tones();
    await lead([[column(4),SKY],[column(4),235],[436,235]]);
    const low = await at();
    assert(low.x<390 && await tones()>heard && !low.mistakes,"Nisko prowadzona łyżka ma oprzeć się o burtę: "+JSON.stringify(low));
    await turn(WIDE);
    const turned = await at();
    assert(turned.hold.join()===low.hold.join() && turned.ground===low.ground && turned.used===1,"Obrót telefonu zgubił planszę: "+JSON.stringify(turned));
    await pour();
    assert((await at()).bed.length===1,"Po obrocie nie da się wysypać ziemi");

    let soil = take(first,path[0]).soil;
    await scoop(path[1],soil);
    soil = take(soil,path[1]).soil;
    const slid = [0,1,2,3,4].flatMap(c => [0,1,2,3].filter(r => soil[c][r]==="s" && first[c][r]!=="s").map(r => [c,r]));
    assert(slid.length,"Ta plansza miała pokazać zsuwający się piasek");
    const box = await cell(...slid[0]);
    await look(box => remember(box,"sand"),box);
    await wait(700);
    assert((await look(box => motion(box,"sand"),box)).changed>.3,"Piasek przeskoczył na miejsce, zamiast się zsunąć");
    await turn(TALL);
    await pour();
    const end = await at();
    assert(end.won && !failed() && !logged("reset").length,"Plansza z obrotami i próbami powinna się skończyć wygraną: "+JSON.stringify({end,failed:failed()}));
  });

  // Szeroka łyżka bierze trzy porcje, ale staje na przewodzie. Wąska wchodzi obok niego.
  const buckets = () => play({viewport:WIDE,state:without(30)},async ({look,wait,finger,middle,place,press,at,lead,tapBucket,scoop,pour,board,ring,column,row,failed}) => {
    const {first} = await board(30), hill = [true,3,1], wide = [true,3,2], beside = [false,2,3];
    let soil = take(first,hill).soil;
    await scoop(hill,first);
    await pour();
    await scoop(wide,soil);
    soil = take(soil,wide).soil;
    const {hold} = await at();
    await press("narrow");
    assert(hold.length===3 && await look(() => s.wide) && await ring(await place("bed"),[24,38],RING)>.4,`Szeroka ma wziąć trzy porcje, a pełnej nie da się zdjąć: ${hold}`);
    await pour();
    await lead([[column(3),150],[column(3),row(3)+20]]);
    await tapBucket();
    assert(failed()==="crack,crack" && (await at()).ground[3*5+2]==="*","Szeroka łyżka, opuszczona i dotknięta, powinna uderzać w przewód: "+failed());
    // Łyżkę można też przeciągnąć z półki na maszynę.
    const from = await place("narrow"), to = await middle(2,0);
    await finger("touchStart",from);
    for (const q of [.3,.6,1]) await finger("touchMove",[from[0]+(to[0]-from[0])*q,from[1]+(to[1]-from[1])*q]);
    await finger("touchEnd");
    await wait(100);
    assert(!await look(() => s.wide),"Przeciągnięta z półki wąska łyżka nie założyła się");
    await scoop(beside,soil);
    assert((await at()).hold.join()==="*","Wąska łyżka powinna zmieścić się obok przewodu");
  });

  // Misje 10–12 prowadzi się tym samym gestem: ciągnę łyżkę, a potem jej dotykam.
  const missions = () => play({state:without(10,11,12)},async ({page,events,wait,at,lead,tapBucket,press,pick}) => {
    const fit = async (part, slot) => { await press(part); await press(slot); };
    const carry = async (...stops) => { await tapBucket(); await lead(stops); await tapBucket(); await wait(900); };
    const ready = {
      10:async () => { await fit("loose","coupler"); await carry([224,170],[384,170]); },
      11:async () => { await lead([[222,225]]); await carry([222,120],[384,120],[384,185]); },
      12:async () => { await press("vent"); await fit("oil","inlet"); await fit("check","valve"); await fit("s8","spring"); await carry([224,120],[384,120],[384,200]); }
    };
    for (const n of [10,11,12]) {
      await pick(n);
      await ready[n]();
      const win = events.levels.at(-1);
      assert(win?.level===n && win.success && !win.mistakes,`Misja ${n} nie przeszła wspólnym gestem: `+JSON.stringify({win,stan:await at()}));
      await page.click("#btnNext");
      await wait(100);
    }
  });

  // Każda plansza na każdym ekranie: wykop, maszyna i wskaźniki w kadrze, w łyżkę i przyciski da się trafić.
  const layout = () => play({},async ({page,look,turn}) => {
    const wrong = [];
    for (const viewport of [TALL,NARROW,WIDE]) {
      await turn(viewport);
      wrong.push(...await look(ids => ids.flatMap(id => {
        load(id);
        const bad = [], line = Array.from({length:81},(_,i) => i-40), {fuel, load:most} = s.dig, side = shelf.wide ? shelf.w : 0, foot = shelf.wide ? 0 : shelf.h;
        const at = (x,y) => [view.x+k*x,view.y+k*y], meet = (a,b) => a[0]<b[2] && b[0]<a[2] && a[1]<b[3] && b[1]<a[3];
        const scene = [...at(7,60),...at(520,432)], cab = [...at(10,168),...at(126,318)], tank = fuel && [10,0,94,32+fuel*Math.min(30,(Math.min(H*.62,200)-30)/fuel)];
        const cargo = most && [W-side-110,8,W-side-8,50+21*Math.ceil(most/4)];
        if (scene[0]<-1 || scene[1]<-1 || scene[2]>W-side+1 || scene[3]>H-foot+1) bad.push("wykop albo maszyna poza ekranem");
        if (tank && (meet(tank,cab) || cargo && meet(tank,cargo))) bad.push("kanister zasłania maszynę albo skrzynię");
        if (cargo && (meet(cargo,[...at(396,rimY()-20),...at(522,318)]) || meet(cargo,[...at(s.x-30,s.y-8),...at(s.x+30,s.y+45)]))) bad.push("skrzynia w klockach zasłania wywrotkę albo łyżkę");
        const grip = (dx,dy) => onArm({x:s.x+dx/k,y:s.y+16+dy/k})==="bucket";
        if (Math.min(line.filter(d => grip(d,0)).length,line.filter(d => grip(0,d)).length)<44) bad.push("w łyżkę trudno trafić palcem");
        const parts = targets.filter(t => t.part);
        if (parts.length!==(s.dig.wide ? 2 : 0) || parts.some(t => t.x<shelf.x+24 || t.y<shelf.y+24 || t.x>W-24 || t.y>H-24)) bad.push("łyżki na półce: "+parts.length);
        return bad.map(text => `${W}×${H}, plansza ${id}: ${text}`);
      }),BOARDS));
      for (const [open,close,all] of [["#btnLevels","#btnPickerClose","#pickerGrid button"],["#btnHelp","#btnHelpPlay","#helpLegend button"]]) {
        await look(() => load(30));
        await page.click(open);
        const small = await page.locator(all).evaluateAll(all => all.map(b => b.getBoundingClientRect()).filter(b => b.width<44 || b.height<44 || b.left<0 || b.right>innerWidth).length);
        const cut = await page.locator("dialog[open]").evaluate(box => box.scrollHeight>box.clientHeight);
        if (cut) wrong.push(`${viewport.width}×${viewport.height}: okno ${open} trzeba przewijać`);
        if (small) wrong.push(`${viewport.width}×${viewport.height}: ${small} przycisków w ${open} jest za małych albo poza ekranem`);
        await page.click(close);
      }
    }
    assert(!wrong.length,wrong.join("; "));
  });

  const list = () => play({},async ({page,look}) => {
    const first = await look(() => s.n);
    await page.click("#btnLevels");
    const many = await page.locator("#pickerGrid button").count();
    assert(first===14 && many===44,`Na początku trasy powinien czekać pierwszy „Wykop”, a na liście 43 plansze i warsztat. Jest plansza ${first} i ${many} pozycji`);
  });
  const jobs = [
    () => route(BOARDS.slice(23),WIDE), () => route(BOARDS.slice(16,23),NARROW), () => route(BOARDS.slice(9,16),TALL), () => route(BOARDS.slice(0,9),NARROW),
    list, firstTap, dry, pipe, rules, gestures, hints, oldSave, heavy, buckets, obstacles, missions, firstSteps, layout, sideways, spare, bulbs, invites, help,
  ];
  const problems = [];
  await Promise.all(Array.from({length:5}, async () => {
    for (let job; (job = jobs.shift());) {
      try { await job(); } catch (error) { problems.push(String(error.message).split("\nCall log")[0]); }
    }
  }));
  assert(!problems.length,"\n  "+problems.sort().join("\n  "));
  return "31 wykopów wygranych palcem, ruch w bok za gestem, spokojny start, zapas paliwa, przeszkody, przeciążenie, podpowiedzi, pomoc, stary zapis i układ w 3 rozmiarach";
}
