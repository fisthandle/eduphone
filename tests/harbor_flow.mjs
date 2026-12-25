// Port i Dźwig: misje dźwigu i 31 krótkich kursów między nimi. Statek po czerwoną linię, przeciwwaga na cały kurs i równa barka.
// Dotyk jest prawdziwy, a czas gry przesuwa test. Plansze rozwiązuje osobny model, a nie planer podpowiedzi z gry.
import fs from "node:fs";
import {gentleCurve} from "./curve.mjs";
import {eyes} from "./machines_flow.mjs";

const SHAKE = +process.env.PALEC_RUCH || 7; // palec małego dziecka drży: o tyle zjeżdża w trakcie stuknięcia
const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};
const ids = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const SHIP = ids(18,27), IRON = ids(28,37), RAFT = [...ids(38,47),56], BOARDS = [...SHIP,...IRON,...RAFT], EASY = [18,19,21];
const {YARD, CHAPTERS, PATH:ROUTE} = new Function(fs.readFileSync(new URL("../kids-library/games/port-i-dzwig/yard.js",import.meta.url),"utf8")+";return {YARD,CHAPTERS,PATH};")();
const NEW = ROUTE.filter(n => BOARDS.includes(n)), MISSION = ROUTE.filter(n => !BOARDS.includes(n)), without = (...left) => ROUTE.filter(n => !left.includes(n));
const GOAL = {line:"Załaduj statek po czerwoną linię!",course:"Ustaw przeciwwagę na cały kurs!",even:"Załaduj barkę tak, żeby stała równo!"};
const SAY = {marks:"Każdy klocek zanurza statek o jedną kreskę.",crooked:"Barka stoi krzywo. Przestaw skrzynie!",
  cw:"Ciężarki z tyłu równoważą skrzynię jak na huśtawce. Dotknij plus, żeby dołożyć, lub minus, żeby zdjąć.",
  release:"Skrzynia dotyka pokładu. Lina jest jeszcze napięta. Dotknij haka, żeby go odczepić.",
  again:"Spróbuj jeszcze raz. Obserwuj, która stopa się unosi.",trim:"Barka za mocno się przechyla! Spróbuj zamienić skrzynie miejscami."};
const chapter = id => SHIP.includes(id) ? "line" : IRON.includes(id) ? "course" : "even";

// Te same zasady zapisane drugi raz, na momentach: ciężar razy odległość od środka dźwigu albo od masztu barki.
// Układ to stosy numerów skrzyń na kolejnych polach, od spodu.
export function model({at, legs, wind = 0, line, mast, free, iron, irons = [], crates, aboard = []}) {
  const mass = [...crates,...aboard.flat()], total = list => list.reduce((s,i) => s+mass[i],0);
  let next = crates.length;
  const start = at.map((_,f) => (aboard[f] || []).map(() => next++));
  const stands = (weight, load = 0, u = 0) => Math.abs(load*u-4.2*weight+wind)<=legs*(4+weight+load);
  const pull = decks => mast ? decks.reduce((s,stack,f) => s+total(stack)*Math.round((at[f]-mast)/1.1),0) : 0;
  // Barka sięga od 2.6 do 7. Ten sam przechył zanurza jej krótszy koniec wolniej.
  const floats = decks => !mast || Math.abs(pull(decks))*(pull(decks)>0 ? 7-mast : mast-2.6)<=free*Math.max(7-mast,mast-2.6);
  const ashore = decks => mass.map((_,i) => i).filter(i => !decks.flat().includes(i));
  const won = decks => line ? total(decks.flat())===line : !ashore(decks).length && !pull(decks);
  const off = (decks,i) => decks.map(stack => stack.filter(j => j!==i)), on = (decks,i,f) => decks.map((stack,g) => g===f ? [...stack,i] : stack);
  const places = decks => at.map((_,f) => f).filter(f => decks[f].length<(mast ? 2 : 1));
  // Zdjąć można tylko wierzchnią skrzynię, i to taką, którą dźwig tam udźwignie, a barka bez niej nie zatonie.
  const loose = (decks,i,weight) => decks.every((stack,f) => !stack.includes(i) || stack.at(-1)===i && stands(weight,mass[i],at[f])) && floats(off(decks,i));
  const lost = (decks,i,f,weight) => !stands(weight,mass[i],at[f]) || !floats(decks) || line && total(decks.flat())>line;
  // Wszystkie wygrane układy z najkrótszą drogą do każdego. Ruch to [skrzynia, pole], a pole -1 to magazyn.
  function wins(weight = iron) {
    const found = new Map(), seen = new Set([JSON.stringify(start)]);
    if (!stands(weight)) return found;
    for (let edge=[[start,[]]]; edge.length;) {
      const after = [];
      for (const [decks,path] of edge) for (let i=0; i<mass.length; i++) if (loose(decks,i,weight)) {
        const rest = off(decks,i), from = decks.findIndex(stack => stack.includes(i));
        for (const f of [...places(rest),-1]) {
          const to = on(rest,i,f), key = JSON.stringify(to), name = to.map(stack => stack.map(j => mass[j]).sort((a,b) => a-b).join("+") || "-").join("/");
          if (f===from || seen.has(key) || f>=0 && lost(to,i,f,weight)) continue;
          seen.add(key);
          if (!won(to)) after.push([to,[...path,[i,f]]]);
          else if (!found.has(name)) found.set(name,[...path,[i,f]]);
        }
      }
      edge = after;
    }
    return found;
  }
  // Komplet na pokładzie, dołożony z magazynu, ale zły, to nieudana próba. Późniejsze przestawianie już nie.
  function tries(path) {
    let decks = start, count = 0;
    for (const [i,f] of path) {
      const fresh = !decks.flat().includes(i);
      decks = on(off(decks,i),i,f);
      count += fresh && !won(decks) && (!ashore(decks).length || !!line && !places(decks).length);
    }
    return count;
  }
  // Kurs bez poprawek: przewrócenie, woda, przeładowanie albo pełny, ale zły ładunek kończą próbę.
  function ride(choose, weight = iron) {
    let decks = start;
    for (let t=0; t<60 && stands(weight); t++) {
      const [i,f] = choose(decks) || [];
      if (i===undefined || !loose(decks,i,weight)) return false;
      const to = on(off(decks,i),i,f);
      if (f>=0) {
        if (lost(to,i,f,weight)) return false;
        if (won(to)) return true;
        if (!ashore(to).length || line && !places(to).length) return false;
      }
      decks = to;
    }
    return false;
  }
  const row = irons.map((_,k) => k), sets = Array.from({length:1<<row.length},(_,mask) => row.filter(k => mask>>k&1)), heft = set => set.reduce((s,k) => s+irons[k],0);
  const good = row.length ? [...new Set(sets.map(heft))].filter(w => wins(w).size) : [iron];
  // Sposoby bez myślenia. Przy przeciwwadze wystarczy trafić w dobry ciężar, a skrzynie bot dostaje za darmo.
  const first = (crate,place) => decks => { const left = ashore(decks), free = places(decks); return left.length && free.length && [crate(left),place(free)]; };
  const heavy = list => list.reduce((a,b) => mass[b]>mass[a] ? b : a), sums = list => list.map((_,k) => heft(list.slice(0,k+1))), hit = weights => weights.some(w => good.includes(w));
  const bots = row.length ? {
    "po kolei":hit([...sums(row),...sums(row.toReversed())]), "wszystko na maksa":hit([heft(row)]), "dawne ustawienia 2 i 4":hit([2,4])
  } : {
    "po kolei":ride(first(left => left[0],free => free[0])) || ride(first(left => left[0],free => free.at(-1))),
    "wszystko na maksa":ride(first(heavy,free => free.at(-1))), "najcięższa najbliżej":ride(first(heavy,free => free[0]))
  };
  function luck(tries, random) {
    const any = list => list[Math.floor(random()*list.length)];
    let count = 0;
    for (let n=0; n<tries; n++) count += ride(decks => {
      const i = any(mass.map((_,i) => i).filter(i => decks.every(stack => !stack.includes(i) || stack.at(-1)===i)));
      return [i,any([...places(off(decks,i)),-1])];
    },row.length ? heft(any(sets)) : iron);
    return count/tries;
  }
  // Najkrótszy sposób: które odważniki zawiesić, gdzie co stanie i jak do tego dojść.
  const [goal,path] = [...wins(good[0])].sort((a,b) => a[1].length-b[1].length)[0];
  return {good,bots,luck,goal,path,tries:tries(path),numbers:[...mass,...irons,line || 1],answers:good.reduce((s,w) => s+wins(w).size,0),
    set:row.length ? sets.filter(set => heft(set)===good[0]).sort((a,b) => a.length-b.length)[0] : []};
}

// Misja dźwigu: ustawienia [nogi, przeciwwaga], które stoją przez cały kurs, z pustym hakiem i z każdą skrzynią od wieży do jej pola.
// Dwie skrzynie stoją tak, żeby barka się nie przechyliła: way to pola w kolejności ładowania.
function crane({loads, slots, gear = 2, wall, rail, wind = 0, gust = 0}) {
  const holds = ([legs,iron],load,u) => [-gust,gust].every(push => Math.abs(load*u-4.2*iron+wind+push)<=[1,1.8,2.4][legs]*(4+iron+load));
  const all = ids(0,!gear ? 0 : wall || rail ? 1 : 2).flatMap(legs => (gear>1 ? [0,2,4,6,8] : [0]).map(iron => [legs,iron]));
  const [way] = [slots,slots.toReversed()].filter(way => loads.length<2 || loads.every((_,k) => Math.abs(loads.slice(0,k+1).reduce((s,load,i) => s+load*(way[i]-4.8),0))<=4.3));
  const empty = all.filter(set => holds(set,0,0)), full = all.filter(set => loads.every((load,k) => holds(set,load,1.5) && holds(set,load,way[k])));
  return {all,empty,full,way,whole:empty.filter(set => full.includes(set))};
}
// Co na planszy jest do opanowania: z danych kursu albo z tego, co w misji da się ustawić.
function skills(id, missions) {
  const plan = YARD[id], {gear = 2, loads, wall, rail, wind, gust, brake} = missions[id] || {}, aboard = plan?.aboard?.flat().length || 0;
  if (plan) return [plan.line && "czerwona linia",plan.line && plan.crates.length+aboard>plan.at.length && "wybór skrzyń",aboard && "skrzynie już stoją",
    plan.irons && "odważniki na cały kurs",plan.irons && plan.crates.length>1 && "jeden zestaw na dwie skrzynie",plan.mast && "równa barka",plan.wind && "wiatr"];
  return [gear && "nogi",gear>1 && "przeciwwaga",(wall || rail) && "mur",(wind || gust) && "wiatr",loads.length>1 && "dwie skrzynie na barce",
    brake && "odczepianie",!crane(missions[id]).whole.length && "zmiana w drodze"];
}

export async function harborFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function play({state, viewport=TALL}, scenario) {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
      const {events,persistedState} = await attachKidsEnv(page,{stateBox:{raw:state ? JSON.stringify(state) : ""}});
      await page.addInitScript(eyes);
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      await page.goto("https://kids.local/port-i-dzwig/index.html");
      await startGame(page);
      const look = (fn,arg) => page.evaluate(fn,arg);
      // Skok zegara o 80 ms to jedna klatka gry, więc jazda wózka nie czeka na laptop.
      const wait = async ms => { for (let t=0; t<ms; t+=80) await page.clock.fastForward(80); };
      const at = () => look(() => ({level,phase,x:+x.toFixed(2),danger,ballast,held,want,moves,mistakes,...(yard && {
        decks:yard.decks.map(stack => stack.map(i => yard.set[i])),open:yard.open,hung:[...yard.hung],trace:yard.trace && {...yard.trace},fell:[...yard.fell],turn:+yard.turn.toFixed(2)})}));
      const until = async (what, fn, arg) => {
        for (let t=0; t<9000; t+=80) { if (await look(fn,arg)) return; await wait(80); }
        assert(false,`Nie doczekałem się: ${what}. `+JSON.stringify(await at()));
      };
      const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
      const spot = (kind,index=0) => look(([kind,index]) => {
        const box = canvas.getBoundingClientRect(), r = rig(), slot = j => [bay(j).x,H-26], hook = r.crate || r.end;
        const [x,y] = kind==="crate" ? slot(yard.irons.length+index) : kind==="iron" ? slot(index) : kind==="field" ? [X(yard.at[index]),ground-20]
          : kind==="sky" ? [X(5.6),boom+60] : kind==="rack" ? [X(-MODEL.arm),boom+50] : (({x,y}) => [x,y])({foot:r.feet[1],plus:r.cwBtnPlus,minus:r.cwBtnMinus,trolley:r.trolley}[kind] || hook);
        return [box.x+x,box.y+y];
      },[kind,index]);
      const tap = async (kind,index) => {
        const [x,y] = await spot(kind,index), slip = SHAKE*Math.SQRT1_2;
        await finger("touchStart",[x,y]);
        await finger("touchMove",[x+slip,y+slip]);
        await wait(80);
        await finger("touchEnd");
        await wait(80);
      };
      const press = async id => { await page.tap(id); await wait(80); };
      const hold = async ([x,y],[a,b]) => {
        await finger("touchStart",[x,y]);
        for (let i=1; i<=5; i++) { await finger("touchMove",[x+(a-x)*i/5,y+(b-y)*i/5]); await wait(80); }
      };
      const turn = async viewport => { await page.setViewportSize(viewport); await until("płótno po obrocie",() => W===canvas.clientWidth && H===canvas.clientHeight && W>H===innerWidth>innerHeight); };
      const idle = () => until("hak wolny",() => phase==="done" || phase==="empty" && want<0 && yard.rise.every(t => !t));
      const lift = async i => { await tap("crate",i); await until("skrzynia "+i+" na haku",i => held===i && phase==="carrying",i); };
      const over = f => until("wózek nad polem "+f,f => x===yard.at[f] && aim===null,f);
      const carry = async (i,f) => { await lift(i); await tap("field",f); await over(f); await tap("hook"); };
      // Biała plakietka na wodzie: komplet stoi, ale coś się nie zgadza.
      const sign = () => look(() => {
        const n = canvas.height/H, top = Math.round(ground*n), {data} = ctx.getImageData(0,top,canvas.width,canvas.height-top);
        let count = 0;
        for (let i=0; i<data.length; i+=4) count += data[i]===255 && data[i+1]===244 && data[i+2]===240;
        return count>150*n*n;
      });
      // Co widać w tej chwili: poświaty, czyli „to możesz wziąć”, i wszystkie napisy.
      const drawn = () => look(() => {
        const glows = [], texts = [], real = {glow,label}, n = canvas.height/H;
        glow = (x,y,on=true) => { const m = ctx.getTransform(); if (on) glows.push([(m.a*x+m.c*y+m.e)/n,(m.b*x+m.d*y+m.f)/n].map(Math.round)); };
        label = text => { texts.push(String(text)); };
        draw();
        ({glow,label} = real);
        return {glows,texts};
      });
      const said = text => events.speaks.filter(s => s.text===text).length;
      const logged = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail || "{}"));
      const badge = async () => (await page.textContent("#btnHint")).trim();
      const pick = async n => { await page.tap("#btnLevels"); await press(`#pickerGrid [data-level="${n}"]`); };
      await wait(80);
      await scenario({page,events,look,wait,until,finger,spot,tap,press,hold,turn,idle,lift,over,carry,at,sign,drawn,said,logged,badge,pick});
      assert(!events.pageErrors.length,"Błąd gry: "+events.pageErrors);
      return JSON.parse(persistedState.raw);
    } finally { await ctx.close(); }
  }

  // Pełne przeszukanie: jedno albo dwa dobre ustawienia, a od piątej planszy żaden prosty sposób nie wystarcza.
  let seed = 11;
  const random = () => (seed = (seed*1664525+1013904223)%2**32)/2**32;
  const rules = () => play({},async ({look}) => {
    const all = await look(() => YARD), missions = await look(() => MISSIONS), wrong = [], seen = new Map();
    gentleCurve(assert,"Port",CHAPTERS,{uses:id => skills(id,missions),effort:id => YARD[id] && model(YARD[id]).path.length});
    const met = ROUTE.flatMap(id => skills(id,missions)).filter(Boolean), rare = met.filter(skill => met.filter(s => s===skill).length<3);
    if (rare.length) wrong.push("na mniej niż trzech planszach: "+new Set(rare));
    // Rozdział o nogach, o przeciwwadze i o zmianie w drodze: na każdej planszy bez tej rzeczy dźwig się przewraca.
    for (const [skill,start,spare] of [["szerokich nóg",3,([legs]) => !legs],["przeciwwagi",49,([,iron]) => !iron],["zmiany w drodze",51,() => true]])
      for (const id of CHAPTERS.find(([first]) => first===start)) if (crane(missions[id]).whole.some(spare)) wrong.push(`misję ${id} da się wygrać bez ${skill}`);
    for (const id of MISSION) if (missions[id].gear!==0) {
      const {all,whole} = crane(missions[id]);
      if (whole.length>all.length*2/3) wrong.push(`misja ${id}: stoi przy ${whole.length} z ${all.length} ustawień`);
    }
    for (const id of BOARDS) {
      const {numbers,answers,bots,luck} = model(all[id]), print = JSON.stringify({...all[id],left:0,guide:0});
      if (answers<1 || answers>2) wrong.push(`${id}: dobrych ustawień jest ${answers}`);
      if (Math.min(...numbers)<1 || Math.max(...numbers)>12) wrong.push(`${id}: liczby spoza 1–12`);
      if (seen.has(print)) wrong.push(`${id} jest powtórką ${seen.get(print)}`);
      seen.set(print,id);
      if (EASY.includes(id)) continue;
      for (const [name,won] of Object.entries(bots)) if (won) wrong.push(`${id}: wygrywa „${name}”`);
      const lucky = luck(400,random);
      if (lucky>.1) wrong.push(`${id}: losowe ruchy wygrywają ${Math.round(lucky*100)} razy na 100`);
    }
    assert(!wrong.length,wrong.join("; "));
  });

  // Plansze idą jedna po drugiej na trasie. Zapis ma zaliczone wszystko poza nimi, a drogę podaje model.
  const route = (chunk, viewport) => play({viewport,state:{lang:"pl",missionIdx:0,done:without(...chunk)}},async ({events,look,until,tap,press,hold,finger,spot,idle,over,at,said}) => {
    let turns = 0;
    for (const [step,id] of chunk.entries()) {
      const now = await look(() => level), plan = await look(id => YARD[id],id), {good,set,goal,path,tries} = model(plan);
      assert(now===id,`Na trasie powinna być plansza ${id}, a jest ${now}`);
      turns += !step || chapter(id)!==chapter(chunk[step-1]);
      const talk = Object.values(GOAL).reduce((s,text) => s+said(text),0);
      assert(talk===turns,`Plansza ${id}: cel powinien paść tylko wtedy, gdy się zmienia: ${turns} razy, a padł ${talk}`);
      for (const k of set) await tap("iron",k);
      for (const [n,[i,f]] of path.entries()) {
        // To, co stoi na pokładzie, dziecko dotyka na pokładzie. Odwiezione wraca na puste miejsce w magazynie.
        const from = await look(i => yard.decks.findIndex(stack => stack.includes(i)),i);
        await tap(from<0 ? "crate" : "field",from<0 ? i : from);
        await until("skrzynia "+i+" na haku",i => held===i && phase==="carrying",i);
        if (f<0) { await tap("crate",i); await idle(); continue; }
        // Raz dotyka pola, a raz ciągnie wiszącą skrzynię. Stawia ją dotknięciem albo przyciskiem.
        if ((n+id)%2) await tap("field",f);
        else {
          const [a,y] = await spot("hook"), [b] = await spot("field",f);
          await hold([a,y],[b,y]);
          await finger("touchEnd");
        }
        await over(f);
        if ((n+id)%3) await tap("hook"); else await press("#btnLift");
        await idle();
      }
      const end = await at(), win = events.levels.at(-1), cargo = end.decks.map(stack => stack.sort((a,b) => a-b).join("+") || "-").join("/");
      assert(end.phase==="done" && end.ballast===good[0] && cargo===goal,`Plansza ${id}: droga z modelu nie wygrywa: `+JSON.stringify({end,path}));
      assert(win.level===id && win.success && win.mistakes===tries && !win.hints,`Plansza ${id}: zły wpis wygranej, a prób było ${tries}: `+JSON.stringify(win));
      await press("#btnNext");
    }
    // Wszystko zaliczone, więc „Dalej” idzie po kolei, a na końcu trasy otwiera wolny port.
    const after = await look(() => level), due = ROUTE[ROUTE.indexOf(chunk.at(-1))+1] ?? 17;
    assert(after===due,`Po planszy ${chunk.at(-1)} powinna być ${due}, a jest ${after}`);
  });

  // Misje jedna po drugiej: stopy, ciężarki, skrzynia i hak pod palcem, a ustawienia z osobnego modelu.
  const missions = (chunk, viewport) => play({viewport,state:{lang:"pl",missionIdx:0,done:without(...chunk)}},async ({events,look,wait,until,tap,press,hold,finger,spot,at,logged,said}) => {
    const iron = async want => { while ((await at()).ballast!==want) await tap((await at()).ballast<want ? "plus" : "minus"); };
    const drive = async u => {
      const [a,y] = await spot((await at()).phase==="empty" ? "trolley" : "hook"), way = await look(u => X(u)-X(x),u);
      await hold([a,y],[a+way,y]);
      await finger("touchEnd");
      await until("wózek na miejscu "+u,u => Math.abs(x-u)<.35,u);
    };
    for (const id of chunk) {
      const mission = await look(() => ({id:level,...MISSIONS[level]})), {whole,empty,full,way} = crane(mission), start = logged("level_start").at(-1);
      assert(mission.id===id && start.level===id && start.step===ROUTE.indexOf(id)+1,`Na trasie powinna być misja ${id}: `+JSON.stringify({now:mission.id,start}));
      // Jedno ustawienie na cały kurs, a gdy go nie ma: lżejsze na pusty hak i cięższe na jazdę ze skrzynią, na tych samych nogach.
      const light = whole[0] || empty.findLast(([legs]) => full.some(set => set[0]===legs)), heavy = whole[0] || full.find(([legs]) => legs===light[0]);
      for (let n=0; n<light[0]; n++) await tap("foot");
      await iron(light[1]);
      for (const slot of way) {
        await until("dźwig stoi",() => !danger && Math.abs(angle)<.005);
        if (await look(() => x>MODEL.start+.6)) await drive(1.5);
        await tap("hook");
        await until("skrzynia na haku",() => phase==="carrying");
        await iron(heavy[1]);
        if (mission.buoy) await drive(5.5);
        await drive(slot);
        await until("dźwig stoi ze skrzynią",() => !danger && Math.abs(angle)<.005);
        await tap("hook");
        await until("skrzynia na pokładzie",() => ["contact","empty","done"].includes(phase));
        if (!mission.brake) continue;
        await iron(light[1]);
        await until("dźwig stoi przed odczepieniem",() => !danger && Math.abs(angle)<.005);
        await tap("hook");
        await until("hak odczepiony",() => ["empty","done"].includes(phase));
      }
      const win = events.levels.at(-1);
      assert((await at()).phase==="done" && win.level===id && win.success && !win.mistakes,`Misja ${id} nie wygrywa ustawieniem ${light} i ${heavy}: `+JSON.stringify(await at()));
      assert(!mission.brake || said(SAY.release)===+chunk.slice(0,chunk.indexOf(id)+1).includes(52),`Misja ${id}: o odczepianiu lektor mówi raz, na planszy 52, a powiedział ${said(SAY.release)} razy`);
      await press("#btnNext");
    }
  });

  // Plansza, która otwiera rozdział, sama pokazuje nową rzecz: świeci wieszak, a gdy dźwig się pochyli, lektor raz mówi, co robią ciężarki.
  const openings = () => play({state:{done:without(49,7,52)}},async ({look,wait,until,tap,press,hold,finger,spot,at,drawn,said}) => {
    const lit = async () => { const [x,y] = await look(() => { const {point} = rig(), p = point(-MODEL.arm,boom+42); return [p.x,p.y]; }); return (await drawn()).glows.some(([a,b]) => Math.hypot(a-x,b-y)<4); };
    const lean = async () => {
      const [x,y] = await spot("hook"), out = await look(() => X(5.2)-X(x));
      await hold([x,y],[x+out,y]);
      await until("dźwig się pochyla",() => danger===1 && angle>.01);
      await hold([x+out,y],[x,y]);
      await finger("touchEnd");
      await until("dźwig znowu stoi",() => !danger && Math.abs(angle)<.005);
    };
    assert(await lit(),"Na pierwszej planszy z przeciwwagą powinien świecić pusty wieszak");
    await tap("hook");
    await until("skrzynia na haku",() => phase==="carrying");
    await lean();
    await lean();
    assert(said(SAY.cw)===1,"O ciężarkach lektor mówi raz, a powiedział: "+said(SAY.cw));
    await tap("foot");
    await tap("plus");
    assert((await at()).ballast===2 && !await lit(),"Zawieszony ciężarek gasi zaproszenie: "+JSON.stringify(await at()));
    await press("#btnReset");
    await tap("hook");
    await until("skrzynia na haku",() => phase==="carrying");
    await lean();
    await press("#btnLevels");
    await press('#pickerGrid [data-level="7"]');
    assert(!await lit(),"Na drugiej planszy z przeciwwagą wieszak już nie zaprasza");
    await tap("hook");
    await until("skrzynia na haku",() => phase==="carrying");
    await lean();
    assert(said(SAY.cw)===1,"Po ↺ i na następnej planszy wystarcza podpis, a lektor powiedział razem: "+said(SAY.cw));
  });

  // Za ciężka i za daleko: dźwig stęka i unosi stopę. Wycofać się można do końca, a po upadku zostaje ślad.
  const tooFar = () => play({state:{done:without(18,19,20)}},async ({page,look,wait,until,tap,press,lift,over,at,logged,said,pick}) => {
    await lift(1);
    const calm = await look(() => window.tones);
    await tap("field",1);
    await until("dźwig się przechyla",() => danger===1 && angle>.01);
    const strained = await look(() => window.tones);
    await press("#btnLeft");
    await over(0);
    await until("dźwig znowu stoi",() => !danger && Math.abs(angle)<.005);
    const back = await at();
    assert(strained>=calm+3 && back.held===1 && !back.mistakes && !back.trace,"Wycofanie przed upadkiem nie powinno być błędem: "+JSON.stringify({calm,strained,back}));
    const ghost = await look(() => [X(yard.at[1])-14,high-60,28,58]);
    await look(box => remember(box,"air"),ghost);
    await tap("field",1);
    await over(1);
    await press("#btnLift");
    assert((await at()).phase==="carrying","Przechylony dźwig nie może nic postawić");
    await until("dźwig się przewrócił",() => mistakes===1);
    await until("wózek wrócił do wieży",() => x===MODEL.start && !danger && aim===null);
    const fell = await at(), {changed} = await look(box => motion(box,"air"),ghost);
    assert(fell.phase==="carrying" && fell.held===1 && fell.trace?.mass===7 && fell.trace.x===6.4 && changed>.1,"Po przewróceniu skrzynia ma zostać na haku, a w powietrzu jej ślad: "+JSON.stringify({fell,changed}));
    assert(logged("tip")[0]?.failed && said(SAY.again)===1,"Przewrócenie powinno być zapisane jako nieudana próba i raz nazwane");
    await press("#btnReset");
    assert((await at()).trace?.mass===7,"Ślad ostatniej próby powinien przetrwać ↺");
    // Na trzeciej planszy z upadkiem wystarczą obraz i podpis, a po trzecim upadku na jednej planszy jest wyjście.
    for (const [id,i,falls] of [[19,2,1],[20,1,3]]) {
      await pick(id);
      await lift(i);
      for (let n=1; n<=falls; n++) {
        await tap("field",2);
        await until("dźwig się przewrócił",n => mistakes===n,n);
        await until("wózek wrócił do wieży",() => x===MODEL.start && !danger && aim===null);
      }
    }
    await wait(800);
    assert(said(SAY.again)===2,"O upadku lektor mówi na dwóch planszach, a powiedział: "+said(SAY.again));
    assert(await page.locator("#btnLevels[data-kids-exit]").count()===1,"Po trzecim upadku lista plansz powinna pulsować");
  });

  // Czerwona linia: statek siada o kreskę za klocek. Za mało i za dużo to za każdym razem co innego do poprawienia.
  const redLine = () => play({viewport:WIDE,state:{done:without(22,23)}},async ({look,tap,press,until,idle,over,carry,at,sign,drawn,events,logged,said}) => {
    // Ile kresek zostało do wody, odczytane z ekranu między polami. Pod wodą linia blednie.
    const marks = () => look(() => {
      const n = canvas.height/H, top = Math.round((boom+80)*n), {data} = ctx.getImageData(Math.round(X((yard.at[0]+yard.at.at(-1))/2+(yard.at.length>2 ? .75 : 0))*n),top,1,Math.round(waterline()*n)-top);
      for (let i=data.length-4; i>=0; i-=4) if (data[i]>210 && data[i+1]<90 && data[i+2]<80) return Math.round((waterline()-(top+i/4)/n)/rung());
      return "pod wodą";
    });
    const before = await marks();
    await carry(2,0);
    await idle();
    const half = await marks(), early = await sign();
    await carry(3,1);
    await idle();
    const short = await at();
    assert(before===8 && half===3 && short.mistakes===1 && logged("mistake")[0].reason==="short" && said(SAY.marks)===1,"Statek ma siadać o kreskę za klocek, a niedobór trzeba nazwać: "+JSON.stringify({before,half,short}));
    const more = (await drawn()).texts;
    assert(!early && await sign(),"Znak między linią a wodą ma się pokazać dopiero przy komplecie");
    // Zamiana: skrzynia z pokładu na hak, a gdy wskażę inną, pierwsza sama wraca do magazynu.
    await tap("field",0);
    await until("piątka na haku",() => held===2 && phase==="carrying");
    assert(!await sign(),"Znak powinien zniknąć, gdy dziecko zaczyna poprawiać");
    await tap("crate",1);
    await until("szóstka na haku",() => held===1 && phase==="carrying");
    await tap("field",0);
    await over(0);
    await tap("hook");
    await idle();
    assert((await at()).phase==="done" && events.levels.at(-1).mistakes===1,"Zamiana jednej skrzyni powinna wygrać: "+JSON.stringify(await at()));
    await press("#btnNext");
    await carry(2,0);
    await idle();
    await carry(3,1);
    await idle();
    const full = await at(), sunk = await marks();
    assert(full.mistakes===1 && logged("mistake").at(-1).reason==="over" && sunk==="pod wodą","Przeładowany statek ma mieć linię pod wodą: "+JSON.stringify({full,sunk}));
    const less = (await drawn()).texts;
    assert(more.includes("↓") && !more.includes("↑") && less.includes("↑"),"Znak ma mówić, w którą stronę poprawić: "+JSON.stringify({more,less}));
    assert(less.includes("10"),"Co piąty pas na kadłubie ma mieć liczbę: "+less);
    // Skrzynia zdjęta z pokładu i wskazana w magazynie wraca na swoje miejsce.
    await tap("field",0);
    await until("ósemka na haku",() => held===2 && phase==="carrying");
    await tap("crate",2);
    await until("ósemka w magazynie",() => held<0 && phase==="empty" && want<0);
    for (const [i,f] of [[4,0],[0,2]]) { await carry(i,f); await idle(); }
    assert((await at()).phase==="done","Po poprawce statek powinien stać na linii: "+JSON.stringify(await at()));
  });

  // Przeciwwaga: zaczepy trzymają do startu, za mała i za duża przewracają w dwie strony, a plakietka pamięta z czym.
  const counterweight = () => play({state:{done:without(28,33)}},async ({look,wait,tap,press,until,lift,over,carry,idle,at,events,said}) => {
    for (const k of [0,1,2,3]) await tap("iron",k);
    await wait(400);
    const heavy = await at();
    assert(heavy.ballast===14 && !heavy.danger && !heavy.open,"Przed kursem zaczepy mają trzymać dźwig przy każdej przeciwwadze: "+JSON.stringify(heavy));
    const tags = await look(() => [[X(6.15)-22,boom-39,44,24],[X(-MODEL.arm)-22,boom+32+49,44,24]]);
    await tap("crate",0);
    await until("dźwig leci do tyłu z pustym hakiem",() => danger===-1 && held<0);
    await until("kurs od nowa",() => mistakes===1 && phase==="empty");
    const back = await at();
    assert(back.fell[0]===14 && back.held===-1 && !back.open && back.hung.length===4,"Po upadku do tyłu odważniki zostają, a kurs czeka: "+JSON.stringify(back));
    // Zdejmuje dotknięciem pustego miejsca i dotknięciem wieszaka.
    await tap("iron",1);
    await tap("rack");
    await tap("iron",2);
    await wait(400);
    for (const [name,box] of [["front",tags[0]],["back",tags[1]]]) await look(([box,name]) => remember(box,name),[box,name]);
    assert((await at()).ballast===1,"Powinna zostać sama jedynka: "+JSON.stringify(await at()));
    await lift(0);
    await tap("iron",1);
    assert((await at()).ballast===1,"W trakcie kursu przeciwwagi nie wolno zmieniać");
    await tap("field",0);
    await until("dźwig leci do przodu",() => danger===1);
    await until("kurs od nowa",() => mistakes===2 && phase==="empty");
    await wait(400);
    const under = await at(), {changed} = await look(box => motion(box,"front"),tags[0]);
    assert(under.fell[1]===1 && under.fell[0]===14 && under.decks.flat().length===0 && changed>.2,"Plakietka ma pokazać, z czym dźwig poleciał do przodu: "+JSON.stringify({under,changed}));
    await tap("iron",0);
    await tap("iron",2);
    await carry(0,0);
    await idle();
    assert(events.levels.at(-1)?.level===28 && events.levels.at(-1).mistakes===2,"Trójka powinna wystarczyć: "+JSON.stringify(await at()));
    // Dwie skrzynie jednym ustawieniem. Gdy wszystko wróci do magazynu, przeciwwagę wolno zmienić.
    await press("#btnNext");
    await tap("iron",2);
    await carry(1,0);
    await until("dziesiątka jest za ciężka dla dwójki",() => mistakes===1 && phase==="empty");
    await carry(0,0);
    await idle();
    await tap("iron",0);
    assert((await at()).ballast===2,"Piątka stoi na pokładzie, więc kurs trwa");
    await tap("field",0);
    await until("piątka na haku",() => held===0 && phase==="carrying");
    await tap("crate",0);
    await until("zaczepy trzymają",() => !yard.open);
    await tap("iron",0);
    for (const [i,f] of [[1,0],[0,1]]) { await carry(i,f); await idle(); }
    assert((await at()).phase==="done" && (await at()).ballast===3 && said(GOAL.course)===1,"Trójka: dziesiątka blisko, piątka daleko: "+JSON.stringify(await at()));
  });

  // Barka: woda na pokładzie cofa ostatni ruch, także zdjęcie skrzyni, a krzywo załadowaną wystarczy poprawić.
  const water = () => play({state:{done:without(38,44)}},async ({look,wait,tap,press,until,idle,lift,over,carry,at,sign,events,logged,said}) => {
    const deck = await look(() => [X(4.4),ground-40,X(7)-X(4.4),70]);
    await look(box => remember(box,"level"),deck);
    await carry(1,2);
    await until("woda na pokładzie",() => phase==="rolling" && yard.turn>6);
    const {changed} = await look(box => motion(box,"level"),deck);
    await until("skrzynia wraca na hak",() => phase==="carrying");
    const wet = await at();
    assert(changed>.2 && wet.held===1 && wet.mistakes===1 && wet.trace?.f===2 && !wet.decks.flat().length,"Czwórka na końcu powinna zalać barkę i wrócić na hak: "+JSON.stringify({wet,changed}));
    assert(logged("mistake")[0].reason==="water" && logged("mistake")[0].failed && said(SAY.trim)===1,"Woda powinna być zapisana i raz nazwana");
    await tap("field",0);
    await over(0);
    await tap("hook");
    await idle();
    const leaning = await at();
    assert(leaning.turn<-3 && !events.levels.length && !await sign(),"Barka ma się przechylić w stronę wieży: "+JSON.stringify(leaning));
    await carry(0,2);
    await idle();
    await carry(2,1);
    await idle();
    const crooked = await at();
    assert(crooked.phase==="empty" && crooked.mistakes===2 && said(SAY.crooked)===1 && await sign(),"Komplet na krzywej barce to jeszcze nie wygrana: "+JSON.stringify(crooked));
    await tap("field",2);
    await until("dwójka na haku",() => held===0 && phase==="carrying");
    await tap("field",1);
    await over(1);
    await tap("hook");
    await idle();
    assert((await at()).phase==="done" && events.levels.at(-1).mistakes===2,"Przestawiona dwójka powinna wyrównać barkę: "+JSON.stringify(await at()));
    await press("#btnNext");
    await tap("field",0);
    await until("barka bez trójki nabiera wody",() => phase==="rolling" && held===2);
    await until("trójka wraca na pokład",() => phase==="empty");
    const again = await at();
    assert(JSON.stringify(again.decks)==="[[3],[4]]" && again.mistakes===1 && again.trace?.f===0,"Zdjęcie skrzyni, które topi barkę, ma się cofnąć: "+JSON.stringify(again));
  });

  // Palcem: szybkie dotknięcia, skrzynia ciągnięta z magazynu, przerwany gest, puste niebo i same strzałki.
  const gestures = () => play({state:{done:without(19)}},async ({look,wait,finger,spot,tap,press,hold,until,idle,over,at}) => {
    const tones = () => look(() => window.tones), quiet = await tones();
    await tap("sky");
    assert(await tones()>quiet && (await at()).want<0,"Dotknięcie nieba powinno odpowiedzieć dźwiękiem");
    // Zmiana zdania w trakcie jazdy i chwytania: na haku kończy ostatnia wskazana.
    await tap("crate",0);
    await tap("crate",2);
    await until("hak chwyta szóstkę",() => phase==="catching");
    await tap("crate",1);
    await until("na haku jest dwójka",() => held===1 && phase==="carrying" && x===MODEL.start);
    await wait(700);
    assert(await look(() => yard.rise.every(t => !t)),"Odwieziona skrzynia powinna zjechać do magazynu");
    // Dwa szybkie stuknięcia w pole stawiają skrzynię raz i nie zabierają jej z powrotem.
    await tap("field",2);
    await over(2);
    await tap("field",2);
    await tap("field",2);
    await idle();
    await wait(800);
    assert(JSON.stringify((await at()).decks)==="[[],[],[2]]" && (await at()).phase==="empty","Podwójne stuknięcie nie powinno zabrać skrzyni: "+JSON.stringify(await at()));
    // Skrzynia i od razu pole: hak zawiezie ją tam, gdy już ją podniesie.
    await tap("crate",2);
    await tap("field",0);
    await over(0);
    await until("szóstka nad bliskim polem",() => held===2 && phase==="carrying");
    await press("#btnReset");
    assert(JSON.stringify((await at()).decks)==="[[],[],[]]","↺ powinno opróżnić pokład");
    // Ciągnięta prosto z magazynu nad pole.
    const from = await spot("crate",1), to = await spot("field",2);
    await hold(from,to);
    await until("wózek dogonił palec",() => held===1 && x>=yard.at[2]-.4);
    await finger("touchEnd");
    await over(2);
    assert((await at()).phase==="carrying","Puszczona skrzynia ma czekać nad polem");
    // Przerwany gest cofa wózek i zamówienie.
    const hook = await spot("hook");
    await hold(hook,[hook[0]-90,hook[1]]);
    assert((await at()).x<5,"Wózek powinien iść za palcem: "+(await at()).x);
    await finger("touchCancel");
    await wait(80);
    assert((await at()).x===6.4,"Przerwany gest powinien cofnąć wózek: "+(await at()).x);
    await press("#btnLift");
    await idle();
    await hold(await spot("crate",0),[from[0]+60,from[1]-200]);
    await finger("touchCancel");
    await wait(700);
    const quit = await at();
    assert(quit.want===-1 && quit.held===-1 && quit.phase==="empty","Przerwane ciągnięcie nie powinno zamawiać skrzyni: "+JSON.stringify(quit));
    // Same przyciski: ⬆ bierze pierwszą, ▶ jedzie nad kolejne pole.
    await press("#btnLift");
    await until("czwórka na haku",() => held===0 && phase==="carrying");
    await press("#btnRight");
    await press("#btnRight");
    await over(1);
    await press("#btnLift");
    await idle();
    assert(JSON.stringify((await at()).decks)==="[[],[4],[2]]","Strzałkami też da się załadować statek: "+JSON.stringify(await at()));
  });

  // Obrót telefonu w pół drogi niczego nie gubi, a po lewej stronie portu wszystko działa tak samo.
  const rotation = () => play({state:{done:without(21)}},async ({look,finger,spot,tap,hold,turn,lift,over,idle,carry,at}) => {
    await lift(0);
    await hold(await spot("hook"),[260,300]);
    await turn(WIDE);
    await finger("touchEnd");
    const turned = await at();
    assert(turned.held===0 && turned.phase==="carrying" && !await look(() => drag),"Obrót zgubił skrzynię albo zostawił palec: "+JSON.stringify(turned));
    await tap("field",0);
    await over(0);
    await tap("hook");
    await idle();
    await turn(TALL);
    await carry(2,1);
    await idle();
    await carry(1,2);
    await idle();
    assert((await at()).phase==="done","Po obrocie statek da się dokończyć: "+JSON.stringify(await at()));
  });

  // Skrzynię, która stoi na statku od początku, też można przestawić, i widać to przed pierwszym ruchem.
  const invite = () => play({state:{done:without(20)}},async ({look,tap,until,over,idle,carry,at,drawn}) => {
    const lit = async () => { const deck = await look(() => X(yard.at[0])), {glows} = await drawn(); return glows.some(([x]) => Math.abs(x-deck)<3); };
    assert(await lit(),"Skrzynia z pokładu powinna świecić tak samo jak te w magazynie");
    await tap("field",0);
    await until("jedynka na haku",() => held===2 && phase==="carrying");
    await tap("field",2);
    await over(2);
    await tap("hook");
    await idle();
    await carry(1,0);
    await idle();
    assert(!await lit(),"Skrzynia, którą dziecko samo postawiło, nie powinna już zapraszać");
    await carry(0,1);
    await idle();
    assert((await at()).phase==="done" && !(await at()).mistakes,"Jedynka na końcu, piątka przy wieży: "+JSON.stringify(await at()));
  });

  // Dwie podpowiedzi na zawsze. Wskazują jedną rzecz, a dziecko i tak robi ruch samo.
  async function hints() {
    const state = {done:without(29)};
    const save = await play({state},async ({page,look,wait,press,tap,at,badge,drawn,logged}) => {
      const lit = async () => {
        const boxes = await look(() => [0,1,2,3].map(k => [bay(k).x-20,H-60,40,34])), out = [];
        for (const [k,box] of boxes.entries()) await look(([box,k]) => remember(box,"iron"+k),[box,k]);
        return async () => { for (const [k,box] of boxes.entries()) out.push((await look(([box,k]) => motion(box,"iron"+k),[box,k])).changed>.2); return out; };
      };
      const plain = await lit(), still = JSON.stringify(await at()), legs = await look(() => [X(-yard.legs),ground-76,2*yard.legs*U,30]);
      await look(box => remember(box,"legs"),legs);
      await press("#btnHint");
      assert(await badge()==="💡1" && await look(() => highlight)==="legs","Pierwsza podpowiedź mówi o nogach dźwigu");
      await wait(640);
      const {glows} = await drawn(), feet = await look(() => [X(-yard.legs),X(yard.legs)]), {changed} = await look(box => motion(box,"legs"),legs);
      assert(changed>.1 && !glows.some(([x]) => feet.some(foot => Math.abs(x-foot)<3)),"Szerokość nóg pokazuje miarka, a stopy nie świecą, bo nie da się ich ruszyć: "+JSON.stringify({changed,glows,feet}));
      await press("#btnHint");
      await wait(320);
      const glow = await plain();
      assert(glow.join()==="false,true,false,false","Druga podpowiedź powinna wskazać odważnik 1: "+glow);
      await press("#btnHint");
      assert(await badge()==="💡0" && logged("hint").length===2 && logged("hint_blocked").length===1 && JSON.stringify(await at())===still,"Podpowiedź zrobiła ruch za dziecko albo przekroczyła limit");
      await press("#btnReset");
      assert(await badge()==="💡0","Reset oddał podpowiedzi");
    });
    assert(save.hints[29]===2,"Zapis nie pamięta zużytych podpowiedzi: "+JSON.stringify(save));
    // Podpowiedź idzie za tym, co już stoi: najpierw skrzynia, potem pole, a przy złej przeciwwadze powrót.
    await play({state:{done:without(23,33,39)}},async ({look,press,tap,lift,until,pick,badge}) => {
      const mark = async () => { await press("#btnHint"); return look(() => highlight); };
      assert(["crate0","crate3","crate4"].includes(await mark()),"Na statek podpowiedź wskazuje skrzynię z dobrego układu");
      await lift(4);
      assert(await mark()==="field0","Szóstka ma swoje miejsce najbliżej: "+await look(() => highlight));
      await pick(33);
      await tap("iron",2);
      await lift(0);
      assert(await mark()==="crate0" && (await look(() => $("say").textContent))==="Ustaw przeciwwagę na cały kurs!","Przy złej przeciwwadze trzeba wrócić ze skrzynią");
      await pick(39);
      assert(["crate0","crate1","crate2"].includes(await mark()) && await badge()==="💡1","Na barce podpowiedź też wskazuje skrzynię");
    });
  }

  // Zapis sprzed krótkich kursów: nic nie ginie, a pierwszy brak to nowa, krótka plansza.
  async function oldSave() {
    const old = {lang:"pl",missionIdx:9,done:[1,2,3,4,5,6,7,8,9,10],hints:{"5":2,"6":1},hintsAtWin:{"5":1}};
    const save = await play({state:old},async ({page,look,pick,press,badge,carry,idle,at}) => {
      const label = (await page.textContent("#btnLevels")).trim(), {level} = await at();
      assert(level===18 && label==="3/55",`Stary zapis powinien otworzyć pierwszy krótki kurs jako 3/55, a otwiera ${level} jako ${label}`);
      await page.tap("#btnLevels");
      const list = await page.locator("#pickerGrid button").evaluateAll(all => all.map(b => [+b.dataset.level,b.textContent]));
      assert(list.map(([n]) => n).join()===[...ROUTE,17].join() && list.filter(([,text]) => text.includes("⭐")).map(([n]) => n).sort((a,b) => a-b).join()===old.done.join(),
        "Lista plansz ma złą kolejność albo zgubiła zaliczone: "+JSON.stringify(list));
      await page.tap("#btnPickerClose");
      for (const [n,left] of [[5,0],[6,1],[18,2]]) {
        await pick(n);
        assert(await badge()==="💡"+left,`Na planszy ${n} powinno zostać podpowiedzi: ${left}, jest ${await badge()}`);
      }
      for (const [i,f] of [[1,0],[0,1]]) { await carry(i,f); await idle(); }
      await press("#btnNext");
      assert((await at()).level===21,"Po pierwszym kursie powinien być drugi");
    });
    const extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
    assert(!extra.length && save.done.join()===[...old.done,18].join() && save.hints[5]===2 && save.hints[6]===1 && save.hintsAtWin[5]===1,"Zapis zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    await play({state:{...save,missionIdx:8}},async ({at,look}) => {
      assert((await at()).level===9 && await look(() => store.done.length)===11,"Powtórka wybrana z listy nie przetrwała wyjścia z gry: "+(await at()).level);
    });
    // Po ostatniej planszy zostaje wolny port, a skrzynię w misji da się też pociągnąć z nabrzeża.
    await play({state:{missionIdx:0,done:[]}},async ({page,spot,hold,finger,wait,at,look}) => {
      const from = await spot("hook");
      await hold(from,[from[0]+70,from[1]-30]);
      await finger("touchEnd");
      await wait(160);
      assert((await at()).level===1 && await look(() => phase)==="lifting","Pociągnięta skrzynia z misji 1 powinna się podnieść");
    });
  }

  // Stukanie we wszystko po kolei, w kółko i bez zaczynania od nowa: skrzynia, pole, jeszcze raz pole.
  const blind = id => play({state:{done:without(id)}},async ({look,tap,until,at}) => {
    const {irons,crates,fields} = await look(() => ({irons:yard.irons.length,crates:yard.set.length,fields:yard.at.length}));
    const calm = () => until("dźwig skończył",() => phase==="done" || !danger && want<0 && aim===null && Math.abs(angle)<.005 && ["empty","carrying"].includes(phase));
    for (let i=0; i<24; i++) {
      if (irons && i%crates===0) await tap("iron",i/crates%irons);
      await tap("crate",i%crates);
      await calm();
      for (let n=0; n<2; n++) { await tap("field",i%fields); await calm(); }
    }
    const end = await at();
    assert(end.phase!=="done" && end.moves>40,`Plansza ${id}: ślepe stukanie po kolei wygrywa `+JSON.stringify(end));
  });

  // Każda plansza na każdym ekranie: wszystko w kadrze i osobno, a w każdą rzecz da się trafić palcem.
  const layout = () => play({},async ({look,turn}) => {
    const wrong = [];
    for (const viewport of [TALL,NARROW,WIDE]) {
      await turn(viewport);
      wrong.push(...await look(list => list.flatMap(id => {
        start(id);
        const bad = [], line = Array.from({length:121},(_,i) => i-60), n = yard.irons.length+yard.set.length, w = cargoW();
        const reach = (kind,index,x,y) => {
          const hit = (a,b) => { const t = touched(a,b); return a>=0 && a<=W && b>=0 && b<=H && t.kind===kind && t.index===index; };
          const wide = line.filter(d => hit(x+d,y)).length, tall = line.filter(d => hit(x,y+d)).length;
          if (!hit(x,y) || Math.min(wide,tall)<44) bad.push(`${kind} ${index} ma strefę ${wide}×${tall}`);
        };
        for (let j=0; j<n; j++) {
          const iron = j<yard.irons.length, m = iron ? yard.irons[j] : yard.set[j-yard.irons.length], {x,w:room} = bay(j);
          reach(iron ? "iron" : "crate",iron ? j : j-yard.irons.length,x,H-32);
          if (w>room-3 || H-6-cargoH(m)<ground+CEILING) bad.push(`rzecz ${m} nie mieści się w przegrodzie`);
        }
        yard.at.forEach((u,f) => {
          const {x,y} = berth(u);
          reach("field",f,x,ground-20);
          if (x-w/2<0 || x+w/2>W || (dir*(x-X(edge()))<w/2-3)) bad.push(`pole ${f} poza pokładem`);
          if (f && u-yard.at[f-1]<1.08) bad.push(`pola ${f-1} i ${f} na sobie`);
          // Najwyższa skrzynia wjeżdża nad pokład, nie zahaczając o to, co już stoi.
          if (y-stackH(yard.decks[f])<high+4) bad.push(`ładunek na polu ${f} wyżej niż wiszący`);
        });
        if (X(-MODEL.arm)-25<0 || X(-MODEL.arm)+25>W) bad.push("wieszak poza ekranem");
        return bad.map(text => `${W}×${H}, plansza ${id}: ${text}`);
      }),BOARDS));
      const small = await look(() => [...document.querySelectorAll(".hud button,.tools button")].filter(b => b.offsetParent).filter(b => { const r = b.getBoundingClientRect(); return r.width<44 || r.height<44 || r.right>innerWidth || r.bottom>innerHeight || r.left<68 && r.top<56; }).map(b => b.id));
      if (small.length) wrong.push(`${viewport.width}×${viewport.height}: za małe albo pod strzałką powrotu: ${small}`);
    }
    assert(!wrong.length,wrong.join("; "));
  });

  await play({state:{lang:"pl",missionIdx:1,done:[1,2]}},async ({page,look}) => {
    const now = await look(() => level);
    await page.tap("#btnLevels");
    const boards = await page.locator("#pickerGrid button").count();
    assert(now===18 && boards===56,`Po misjach 1 i 2 powinien czekać krótki kurs 18, a na liście 56 pozycji. Jest plansza ${now} z ${boards}`);
  });
  const jobs = [
    ...[TALL,WIDE,NARROW,WIDE,TALL,NARROW].map((viewport,i) => () => route(NEW.slice(i*5,i<5 ? i*5+5 : undefined),viewport)),
    ...[TALL,WIDE,NARROW].map((viewport,i) => () => missions(MISSION.slice(i*8,i*8+8),viewport)),
    openings, tooFar, redLine, counterweight, water, gestures, rotation, invite, hints, oldSave, layout, rules, ...[22,33,41].map(id => () => blind(id)),
  ];
  const problems = [];
  await Promise.all(Array.from({length:5}, async () => {
    for (let job; (job = jobs.shift());) {
      try { await job(); } catch (error) { problems.push(String(error.message).split("\nCall log")[0]); }
    }
  }));
  assert(!problems.length,"\n  "+problems.sort().join("\n  "));
  return "24 misje i 31 krótkich kursów wygranych palcem w 3 rozmiarach, upadki, woda, czerwona linia, przeciwwaga, gesty, podpowiedzi i stary zapis";
}
