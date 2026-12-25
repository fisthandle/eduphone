// „Port Przedsiębiorcy”: każde zadanie policzone osobno, łagodna krzywa, przegrane zgadywanie, trasa palcem i stary zapis.
import fs from "node:fs";
import vm from "node:vm";
import {gentleCurve} from "./curve.mjs";

const PAGE = fs.readFileSync(new URL("../kids-library/games/port-przedsiebiorcy/index.html",import.meta.url),"utf8");
const cut = (from,to) => PAGE.slice(PAGE.indexOf(from),PAGE.indexOf(to));
const {missions,CHAPTERS} = vm.runInNewContext(cut("const pack =","const FREE")+cut("const missions =","const ROUTE")+";({missions,CHAPTERS})");
const ROUTE = CHAPTERS.flatMap(([,ids]) => ids), OLD = Array.from({length:16},(_,i) => i+1), FREE = 17;

// Najmniej monet z szuflady (trzy jedynki, dwie dwójki, dwie piątki i dziesiątka), które dają kwotę.
function coins(sum) {
  let best;
  for (let ten=0;ten<=1;ten++) for (let five=0;five<=2;five++) for (let two=0;two<=2;two++) for (let one=0;one<=3;one++) {
    if (10*ten+5*five+2*two+one!==sum || best?.length<=ten+five+two+one) continue;
    best = [...Array(ten).fill(10),...Array(five).fill(5),...Array(two).fill(2),...Array(one).fill(1)];
  }
  return best;
}
const change = sale => 10*Math.floor(sale/10+1)-sale;

// Wszystkie ładunki z ceną zakupu i zyskiem w obu portach.
function plans({offers,capacity}) {
  let loads = [[]];
  for (const {stock} of offers) loads = loads.flatMap(load => Array.from({length:stock+1},(_,n) => [...load,n]));
  const ports = offers.some(({prices:[a,b]}) => a!==b) ? [0,1] : [0];
  return loads.map(load => ({load,size:load.reduce((a,b) => a+b,0)})).filter(({size}) => size && size<=capacity).flatMap(({load,size}) => ports.map(port => {
    const cost = load.reduce((sum,n,i) => sum+n*offers[i].cost,0), sale = load.reduce((sum,n,i) => sum+n*offers[i].units*offers[i].prices[port],0);
    return {load,size,port,cost,sale,profit:sale-cost};
  }));
}
const full = all => all.filter(({size}) => size===Math.max(...all.map(plan => plan.size)));

const BOARDS = Object.entries(missions).map(([id,data]) => {
  const board = {id:+id,...data};
  if (!data.offers) return {...board, sum:(data.paid ?? 0) ? data.paid-data.price-(data.extra ?? 0) : data.price};
  const all = plans(data);
  return {...board, all, wins:all.filter(plan => plan.cost<=data.budget && plan.profit>=data.target)};
});
const byId = id => BOARDS.find(board => board.id===id);

// Czego trzeba na planszy, policzone z cen, a nie z nazwy rozdziału.
function skills({offers,limit,second,paid,voyage,all,wins,budget}) {
  if (!offers) return ["monety", limit && "limit monet", paid && "reszta", second && "dwie ceny"];
  return ["zysk", offers.some(o => o.units>1) && "paczki", Math.min(...wins.map(plan => plan.size))>1 && "kilka skrzyń",
    full(all).some(plan => plan.cost>budget) && "budżet", all.some(plan => plan.port) && "dwa porty", voyage && "reszta"];
}
// Granie bez liczenia: zawsze najtańsze, najdroższe albo z najwyższą ceną sprzedaży, zawsze do tego samego portu.
const BLIND = {tanie:o => o.cost, drogie:o => -o.cost, "najwyższa cena":(o,port) => -o.prices[port]*o.units};
function blind({offers,capacity,budget,target},key,port) {
  let left = capacity, cost = 0, sale = 0;
  for (const o of offers.toSorted((a,b) => key(a,port)-key(b,port))) for (let n=0;n<o.stock && left && cost+o.cost<=budget;n++) { left--; cost += o.cost; sale += o.units*o.prices[port]; }
  return sale-cost>=target;
}
// Losowe skrzynki, aż barka będzie pełna, i losowy port. Ładunek ponad budżet to przegrana.
let seed = 7;
const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
function lucky({offers,capacity,budget,target,all}) {
  let won = 0;
  for (let game=0;game<3000;game++) {
    const left = offers.map(o => o.stock), port = random(all.some(plan => plan.port) ? 2 : 1);
    let cost = 0, sale = 0;
    for (let n=0;n<capacity;n++) {
      const can = offers.keys().filter(i => left[i]).toArray();
      if (!can.length) break;
      const i = can[random(can.length)];
      left[i]--; cost += offers[i].cost; sale += offers[i].units*offers[i].prices[port];
    }
    won += cost<=budget && sale-cost>=target;
  }
  return won/3000;
}

function boardsAreSound(assert) {
  assert([...ROUTE].sort((a,b) => a-b).join()===BOARDS.map(b => b.id).join() && !ROUTE.includes(FREE) && OLD.every(id => ROUTE.includes(id)),"Trasa zgubiła zadanie albo zawiera wolny port");
  const passed = {};
  for (const board of BOARDS) {
    const name = "Zadanie "+board.id+": ";
    if (!board.offers) {
      const need = coins(board.sum)?.length;
      assert(board.sum>0 && need && (!board.limit || need===board.limit),name+"kwota "+board.sum+", monet "+need+" przy limicie "+board.limit);
      continue;
    }
    const best = Math.max(...board.all.filter(plan => plan.cost<=board.budget).map(plan => plan.profit)), chance = lucky(board);
    assert(board.wins.length && (board.target===best || board.id===13),name+"cel "+board.target+", a najlepszy zysk to "+best);
    assert(board.voyage ? board.wins.every(plan => coins(change(plan.sale))) : true,name+"reszty nie da się wydać");
    assert(!!board.practice===(chance>.25),name+"zgadywanie wygrywa w "+Math.round(chance*100)+"% prób");
    assert(!board.guide || board.practice,name+"paski monet zdradzają zysk na ocenianej planszy");
    for (const [who,key] of Object.entries(BLIND)) for (const port of [0,1]) {
      const won = blind(board,key,port);
      passed[who+port] = (passed[who+port] || 0)+won;
      assert(!won || board.practice || OLD.includes(board.id),name+"wygrywa granie „"+who+"”");
    }
  }
  for (const [who,n] of Object.entries(passed)) assert(n*2<ROUTE.length,"Granie „"+who+"” przechodzi "+n+" z "+ROUTE.length+" zadań");
  assert(BOARDS.filter(b => b.practice).length*3<=ROUTE.length,"Za dużo zadań bez oceny");
  gentleCurve(assert,"Port",CHAPTERS.map(([,ids]) => ids.map(byId)),{uses:skills,effort:b => b.offers ? full(b.all).length : coins(b.sum).length});
  for (const [icon,ids] of CHAPTERS) ids.forEach((id,i) => assert(!byId(id).guide || i<2,"Rozdział "+icon+": pomocnicze paski ma dalsza plansza "+id));
}

export async function tradeFlow(browser,{attachKidsEnv,startGame,assert}) {
  boardsAreSound(assert);

  async function open(size,raw) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true}), page = await ctx.newPage(), stateBox = {raw};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/port-przedsiebiorcy/index.html",{waitUntil:"load"});
    await startGame(page);
    const touch = await ctx.newCDPSession(page), wait = ms => page.clock.runFor(ms);
    const send = (type,...points) => touch.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const middle = async sel => { const b = await page.locator(sel).boundingBox(); return [b.x+b.width/2,b.y+b.height/2]; };
    // Co druga moneta i skrzynka idzie przeciągnięciem na ladę, reszta dotknięciem.
    let turn = 0;
    async function lay(i) {
      const from = await middle("#slots button:nth-child("+(i+1)+")");
      await send("touchStart",from);
      if (turn++%2) {
        const to = await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return [r.x+desk.x+desk.w/2,r.y+(desk.y*2+drawer.y)/3]; });
        for (const part of [.4,1]) await send("touchMove",[from[0]+(to[0]-from[0])*part,from[1]+(to[1]-from[1])*part]);
      }
      await send("touchEnd");
    }
    const press = async sel => { await page.touchscreen.tap(...await middle(sel)); await wait(60); };
    const starts = () => events.actions.filter(a => a.action==="level_start").map(a => JSON.parse(a.detail));
    const pay = async sum => { for (const value of coins(sum)) await lay([1,2,5,10].indexOf(value)); };
    // Ładunek podany sztukami każdego towaru z zadania. Na ekranie towary stoją w losowej kolejności.
    async function load({offers},{load,port}) {
      const shown = await page.evaluate(() => order.offers.map(o => o.name+o.cost+"/"+o.units));
      for (const [i,n] of load.entries()) for (let k=0;k<n;k++) await lay(shown.indexOf(offers[i].name+offers[i].cost+"/"+offers[i].units));
      if (await page.locator("#routes").isVisible()) await press("#routes button:nth-child("+(port+1)+")");
    }
    async function solve(board) {
      if (!board.offers) await pay(board.sum);
      else {
        const plan = board.wins.at(-1);
        await load(board,plan);
        await press("#confirm");
        await wait(1100);
        if (board.voyage) await pay(change(plan.sale));
        else return;
      }
      await press("#confirm");
    }
    return {page,events,stateBox,wait,lay,press,starts,pay,load,solve,close:() => ctx.close()};
  }
  const clean = ({events}) => { const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets]; assert(!errors.length,errors.join(", ")); };

  // Kawałek trasy: zadanie za zadaniem, prawdziwym palcem.
  async function part(ids,size,lang = "pl") {
    const g = await open(size,JSON.stringify({done:ROUTE.filter(id => !ids.includes(id)),lang}));
    for (const [k,id] of ids.entries()) {
      const board = byId(id), start = g.starts().at(-1), step = ROUTE.indexOf(id)+1;
      assert(start.level===id && start.step===step && start.practice===!!board.practice && start.scored===!board.practice,"Zły opis zadania "+id+": "+JSON.stringify(start));
      assert(await g.page.textContent("#btnLevels")===step+"/"+ROUTE.length,"Zadanie "+id+" ma zły numer: "+await g.page.textContent("#btnLevels"));
      assert(await g.page.locator("#routes").isVisible()===!!board.all?.some(plan => plan.port),"Zadanie "+id+": wybór portu stoi tam, gdzie ceny są te same, albo go brakuje");
      await g.solve(board);
      const won = g.events.levels.at(-1);
      assert(g.events.levels.length===k+1 && won.level===id && won.success && !won.mistakes,"Zadanie "+id+" nie przeszło: "+JSON.stringify(won)+" "+await g.page.getAttribute("#scene","aria-label"));
      await g.wait(500);
      if (k===ids.length-1) assert(g.events.progress.at(-1).done,"Koniec trasy nie jest końcem");
      await g.press("#confirm");
    }
    // Po wszystkim idzie się dalej trasą, a po ostatnim zadaniu do wolnego portu.
    const next = ROUTE[ROUTE.indexOf(ids.at(-1))+1];
    assert(await g.page.evaluate(() => state.level)===(next ?? FREE),"Po skończonej trasie otwiera się "+await g.page.evaluate(() => state.level));
    clean(g);
    await g.close();
  }

  // Pomyłki: za mało, za dużo, za drogo, za mały zysk. Podpowiedzi zostają zużyte po resecie i ponownym otwarciu.
  async function mistakes() {
    const g = await open({width:360,height:740},JSON.stringify({done:[...OLD],level:FREE,bank:7,port:[1,0,2],hints:{12:1}}));
    const kept = JSON.parse(g.stateBox.raw);
    assert(await g.page.evaluate(() => state.level)===18 && kept.done.join()===OLD.join() && kept.bank===7 && kept.hints[12]===1 && kept.port.join()==="1,0,2","Stary zapis stracił zaliczenia, monety albo podpowiedzi: "+g.stateBox.raw);
    assert(g.events.course.slice(0,2).join()==="16,"+ROUTE.length,"Rodzic widzi "+g.events.course);

    await g.lay(0);
    await g.press("#confirm");
    assert(!g.events.levels.length && await g.page.evaluate(() => message)==="low","Za mała zapłata przeszła");
    await g.lay(3);
    await g.press("#confirm");
    assert(!g.events.levels.length && await g.page.evaluate(() => message)==="high","Za duża zapłata przeszła");
    // Dobra kwota, ale cztery monety zamiast dwóch.
    await g.press("#undo"); await g.press("#undo");
    for (const i of [1,1,0,0]) await g.lay(i);
    await g.press("#confirm");
    assert(!g.events.levels.length && await g.page.evaluate(() => message)==="limit","Przeszła zapłata ponad limit monet");

    // Droższa cena sprzedaży to jeszcze nie większy zysk. Po nieudanym rejsie ten sam dzień od nowa.
    const board = byId(33), over = {load:[1,1,0],port:0}, poor = board.all.find(plan => plan.cost<=board.budget && plan.profit<board.target && plan.size===1);
    await g.page.evaluate(id => begin(id),33);
    await g.load(board,over);
    await g.press("#confirm");
    assert(!g.events.levels.length && await g.page.evaluate(() => message)==="over","Ładunek ponad budżet wypłynął");
    await g.press("#undo"); await g.press("#undo");
    await g.load(board,poor);
    await g.press("#confirm");
    await g.wait(1100);
    let last = g.events.levels.at(-1);
    assert(last.level===33 && !last.success && await g.page.evaluate(() => phase)==="retry","Zysk poniżej celu przeszedł: "+JSON.stringify(last));
    await g.wait(500);
    await g.press("#confirm");
    for (let i=0;i<3;i++) await g.press("#btnHint");
    await g.press("#btnReset");
    assert(await g.page.textContent("#btnHint")==="💡0" && g.events.actions.some(a => a.action==="hint_blocked"),"Trzecia podpowiedź albo reset odnowił limit");
    await g.solve(board);
    last = g.events.levels.at(-1);
    assert(last.success && last.hints===2,"Wygrana po podpowiedziach: "+JSON.stringify(last));

    // Lista: rozdziały z obrazkami, wolny port na końcu, a dotknięcie numeru otwiera zadanie.
    await g.press("#btnLevels");
    assert(await g.page.locator("#options div").count()===CHAPTERS.length+1 && await g.page.locator("#options button").count()===ROUTE.length+1,"Lista nie pokazuje rozdziałów");
    assert(await g.page.locator("#options .done").count()===OLD.length+1 && await g.page.textContent("#options .current")===ROUTE.indexOf(33)+1+" ✓","Lista źle zaznacza zaliczone zadania");
    await g.press("#options div:nth-child(5) button:first-of-type");
    assert(await g.page.evaluate(() => state.level)===25,"Dotknięty numer nie otworzył zadania");
    await g.press("#btnLevels");
    await g.press("#options div:last-child button");
    assert(await g.page.evaluate(() => state.level)===FREE && g.starts().at(-1).mode==="sandbox" && !g.starts().at(-1).scored,"Wolny port się nie otwiera");
    clean(g);
    await g.close();
  }

  const chapters = (from,to) => CHAPTERS.slice(from,to).flatMap(([,ids]) => ids);
  await Promise.all([
    part(chapters(0,4),{width:411,height:840}),
    part(chapters(4,8),{width:360,height:740},"en"),
    part(chapters(8),{width:840,height:385}),
    mistakes()
  ]);
  return ROUTE.length+" zadań palcem, najwyżej jedna nowość na planszy, zgadywanie przegrywa";
}
