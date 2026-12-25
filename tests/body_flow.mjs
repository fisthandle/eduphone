// „Ciało i roślina”: każda rzecz przychodzi sama i od razu widać, co zmienia, a po nieudanej próbie widać, czego zabrakło.
// Łagodną krzywą liczy solver na prawdziwym skrypcie gry: czego nie da się pominąć i kto wygrywa, nie patrząc.
import {gentleCurve} from "./curve.mjs";

const SHAKE = +process.env.PALEC_RUCH || 7; // palec małego dziecka drży: o tyle zjeżdża w trakcie stuknięcia
const BODY = ["breath","drink","food","coat","legs"];

// Działa w oknie gry. Zwraca wszystkie sposoby na planszę, najkrótszy z nich i wyniki graczy na ślepo.
export function solver() {
  const MEALS = ["oats","apple","sweet"], GARDEN = /^(can|leaf|drain|sun|compost|bud|visit)/;
  const copy = x => ({...x,actions:[...x.actions],blooms:[...x.blooms]});
  const act = key => { s.plant = GARDEN.test(key); if (MEALS.includes(key)) interact("food"); interact(key); };
  const won = () => s.phase==="won" || s.pollinated;
  // Do końca próby, a na żywo do końca odcinka.
  const run = () => { const now = s, {round} = s; for (let i=0;i<400 && s===now && s.phase==="test" && (s.plan || s.round===round);i++) animate(.05); };
  // Co da się zrobić: posiłek to wybór z menu, kwiaty to dwa pąki, a pszczoła dwa przystanki.
  const parts = {food:board => board.menu || MEALS, flower:() => ["bud1","bud2"], bee:() => ["visit1","visit2"]};
  const moves = (board,without) => [...board.body||[],...board.garden||[]].filter(key => key!==without).flatMap(key => parts[key]?.(board) ?? key);
  const lists = (keys,length) => Array.from({length}).reduce(out => out.flatMap(list => keys.map(key => [...list,key])),[[]]);
  // Każda droga przez jedną obserwację, także bez jednego narzędzia: jaka część wygrywa i która jest najkrótsza.
  function solve(id,goal,without) {
    const board = BOARDS[id], keys = moves(board,without);
    let least;
    const note = path => { if (!least || path.flat().length<least.flat().length) least = path; };
    if (board.live) {
      const walk = (from,path) => {
        s = copy(from);
        const {round} = s, able = keys.filter(key => key!=="sun" || stage()!=="night"), tries = [0,1,2].flatMap(n => lists(able,n));
        let sum = 0;
        for (const list of tries) {
          s = copy(from); list.forEach(act); beginTest(); run();
          if (won()) { sum++; note([...path,list]); } else if (s.phase==="edit" && s.round>round) sum += walk(copy(s),[...path,list]);
        }
        return sum/tries.length;
      };
      return {chance:walk(experiment(id,[goal]),[]),least};
    }
    let tries;
    if (board.plan) {
      const times = (key,n) => keys.includes(key) ? Array.from({length:n},(_,i) => Array(i).fill(key)) : [[]];
      const meals = [[],...MEALS.filter(key => keys.includes(key)).map(key => [key])];
      tries = meals.flatMap(a => times("drink",4).flatMap(b => times("coat",board.layers ? 3 : 2).map(c => [...a,...b,...c])));
    } else tries = lists(keys,board.changes===Infinity ? 2 : board.changes ?? 2);
    let wins = 0;
    for (const list of tries) {
      s = experiment(id,[goal]); list.forEach(act);
      if (board.plan) beginTest();
      run();
      if (won()) { wins++; note([board.garden?.includes("bee") ? s.actions : list]); }
    }
    return {chance:board.changes===Infinity ? +(wins>0) : wins/tries.length,least};
  }
  // Gracz, który nie patrzy, dotyka kolejno podanych narzędzi. Zwraca, przy ilu układach obserwacji wygrywa.
  function blind(id,keys) {
    const board = BOARDS[id], orders = board.cases[1] ? [board.cases,[...board.cases].reverse()] : [board.cases];
    let wins = 0;
    for (const order of orders) {
      let n = 0;
      s = experiment(id,order);
      for (let i=0;i<9 && !won() && s.phase!=="lost";i++) {
        const now = s, amount = board.plan ? keys.length : Math.min(budget(),8);
        for (let j=0;j<amount && s===now && s.phase==="edit" && !won();j++) act(keys[n++%keys.length]);
        if (s===now && s.phase==="edit" && (s.plan || s.live)) beginTest();
        if (s===now) run();
      }
      wins += won();
    }
    return wins/orders.length;
  }
  return Object.fromEntries(PATH.map(id => {
    const board = BOARDS[id], all = board.cases.map(goal => solve(id,goal)), tools = [...board.body||[],...board.garden||[]];
    const taps = tools.flatMap(key => key==="food" ? (board.menu || MEALS)[0] : key==="flower" ? ["bud1","bud2"] : key==="bee" ? [] : key);
    return [id,{...board,tools,least:Object.fromEntries(board.cases.map((goal,i) => [goal,all[i].least])),
      chance:all.reduce((p,x) => p*x.chance,1), order:taps.length ? blind(id,taps) : 0, same:Math.max(0,...taps.map(key => blind(id,[key]))),
      needs:tools.filter(key => board.cases.some(goal => !solve(id,goal,key).least))}];
  }));
}
// Czego trzeba na planszy: narzędzi, bez których nie ma wygranej, i tego, co wynika z najkrótszego rozwiązania oraz z przebiegu próby.
export const uses = board => {
  const ways = Object.values(board.least).map(way => way.flat()), quick = !board.plan && !board.live;
  return [...board.needs, board.plan && "plan", board.live && "w drodze", !board.body && board.live?.includes("night") && "noc",
    ways.every(way => way.filter(key => key==="coat").length===2) && "warstwy",
    board.needs.some(key => BODY.includes(key)) && board.needs.some(key => !BODY.includes(key)) && "razem",
    quick && !board.needs.includes("bee") && ways.every(way => way.length===2) && "dwa braki"].filter(Boolean);
};
export const effort = board => Object.values(board.least).flat(2).length;

export async function bodyFlow(browser,{attachKidsEnv,startGame,assert}) {
  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(size,state = {}) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox:{raw:JSON.stringify(state)}});
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/cialo-i-roslina/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = async ms => { for (let t=0;t<ms;t+=80) await page.clock.fastForward(80); };
    const look = () => page.evaluate(() => ({level:s.level,goal:s.goal,phase:s.phase,round:s.round,plant:s.plant,actions:s.actions.join(),fruit:s.fruit,
      bad:[...document.querySelectorAll("#vitals .bad")].map(el => el.textContent).join()}));
    // Palec leży na ekranie dłużej niż klatkę, więc zmiana wysokości planszy zdążyłaby przerwać gest.
    async function drag(from,to) {
      await finger("touchStart",from);
      await run(120);
      for (let i=1;i<=4;i++) await finger("touchMove",[from[0]+(to[0]-from[0])*i/4,from[1]+(to[1]-from[1])*i/4]);
      await finger("touchEnd");
      await run(120);
    }
    const tap = ([x,y]) => drag([x,y],[x+SHAKE*.8,y+SHAKE*.6]);
    const press = async id => {
      const box = await page.locator(id).boundingBox();
      await tap([box.x+box.width/2,box.y+box.height/2]);
    };
    // Miejsce narzędzia albo punktu sceny na ekranie.
    const spot = where => page.evaluate(where => {
      const [x,y] = Array.isArray(where) ? where : targets().find(t => t[0]===where)?.slice(1) ?? [], r = canvas.getBoundingClientRect();
      return x===undefined ? null : [r.left+ox+x*scale,r.top+oy+y*scale];
    },where);
    // Jedna zmiana, jaką robi dziecko. Pszczołę i chmurę się prowadzi, posiłek wybiera z menu, a drugi organizm jest za przyciskiem.
    async function change(key) {
      const {level,plant} = await look(), side = BODY.includes(key) || ["oats","apple","sweet"].includes(key) ? "#body" : "#plant";
      if (plant!==(side==="#plant")) await press(side);
      if (["oats","apple","sweet"].includes(key)) await tap(await spot("food"));
      const at = key.startsWith("visit") ? await spot("bee") ?? await spot("bud"+await page.evaluate(() => s.beeTo)) : await spot(key);
      assert(at,`Misja ${level}: na planszy nie ma „${key}”`);
      if (key.startsWith("visit")) await drag(at,await page.evaluate(n => { const r = canvas.getBoundingClientRect(); return [r.left+ox+flowers[n][0]*scale,r.top+oy+flowers[n][1]*scale]; },+key.at(-1)));
      else if (key==="sun") await drag(at,[at[0]+(await page.evaluate(() => s.light==="shade") ? -70 : 70),at[1]]);
      else await tap(at);
    }
    const until = async done => { for (let t=0;t<16000;t+=240) { const now = await look(); if (done(now)) return now; await run(240); } return look(); };
    const starts = () => events.actions.filter(e => e.action==="level_start").map(e => JSON.parse(e.detail));
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    return {page,events,run,look,drag,tap,press,spot,change,until,starts,clean,close:() => ctx.close()};
  }

  const first = await open([411,840]);
  let boards, PATH, CHAPTERS, mute;
  try {
    assert(await first.page.evaluate(() => typeof CHAPTERS!=="undefined" && typeof BOARDS!=="undefined"),"Misje nie są podzielone na rozdziały, więc prawie każda ma coś nowego");
    // Rysowanie i zapis są tu zbędne: liczą się tylko reguły gry.
    await first.page.evaluate(() => { refresh = build = beat = () => {}; for (const name in KB) if (name!=="load") KB[name] = () => {}; });
    boards = await first.page.evaluate("("+solver+")()");
    ({PATH,CHAPTERS} = await first.page.evaluate(() => ({PATH,CHAPTERS})));
    mute = await first.page.evaluate(() => PATH.flatMap(id => [...BOARDS[id].cases,...BOARDS[id].hints||[],BOARDS[id].win||"green"]).filter(key => !LINES.pl[key] || !LINES.en[key]));
  } finally { await first.close(); }

  // Krzywa: na planszy dochodzi najwyżej jedna rzecz, także wśród narzędzi, które tylko kuszą.
  function curve() {
    const stuck = PATH.filter(id => Object.values(boards[id].least).some(list => !list));
    assert(!stuck.length,"Nie da się przejść misji "+stuck.join(", "));
    const wrong = [], known = new Set(), last = {};
    // Jedno narzędzie to jedno dotknięcie, więc po planszy „zobacz” od razu przychodzi wybór między nim a znanym.
    // Nowe sposoby próby (plan, zmiany w drodze, zapas na noc) ćwiczy się na trzech planszach albo więcej.
    gentleCurve(assert,"Ciało i roślina",CHAPTERS.map(([,ids]) => ids.map(id => boards[id])),
      {uses,effort,fewer:{breath:1,coat:1,sun:1,leaf:1,bee:1,drink:2,food:2,legs:2,can:2,drain:2,flower:2,warstwy:2}});
    // Rzecz, od której zaczyna się rozdział, jest potrzebna na każdej jego planszy.
    const met = new Set();
    for (const [,ids] of CHAPTERS) {
      const [thing] = uses(boards[ids[0]]).filter(x => !met.has(x));
      if (thing) wrong.push(...ids.filter(id => !uses(boards[id]).includes(thing)).map(id => `Misja ${id}: da się ją przejść bez „${thing}”, a tego uczy rozdział`));
      ids.forEach(id => uses(boards[id]).forEach(x => met.add(x)));
    }
    for (const [i,id] of PATH.entries()) {
      const board = boards[id], at = `Misja ${id}, krok ${i+1}: `, fresh = board.tools.filter(key => !known.has(key));
      if (fresh.length>1) wrong.push(at+"naraz pojawiają się "+fresh.join(" i "));
      if (fresh.length && board.tools.length>1 && fresh[0]!=="flower") wrong.push(at+fresh[0]+" nie pokazuje się najpierw samo");
      for (const key of board.needs) {
        if (last[key]===1 && i+1>known[key]+2) wrong.push(at+key+" wraca dopiero po "+(i+1-known[key])+" planszach");
        last[key] = (last[key]||0)+1;
        if (last[key]===1) known[key] = i+1;
      }
      board.tools.forEach(key => known.add(key));
      // Kto nie patrzy, wygrywa tylko tam, gdzie gra nie ocenia.
      const easy = board.chance>=.3 || board.order>=.5 || board.same>=.5;
      if (easy!==!!board.practice) wrong.push(at+(easy ? "wygrywa ją ktoś, kto nie patrzy, a jest oceniana" : "trzeba ją rozumieć, a nie jest oceniana")+` (losowo ${(100*board.chance).toFixed(1)}%)`);
    }
    assert(!wrong.length,wrong.join("; "));
    assert(!mute.length,"Brakuje zdań: "+mute.join(", "));
    for (const [name,passed] of Object.entries({losowo:"chance","po kolei":"order","w kółko to samo":"same"})) {
      const sum = PATH.reduce((n,id) => n+boards[id][passed],0);
      assert(sum<PATH.length/2,`Gracz „${name}” przechodzi ${sum.toFixed(1)} z ${PATH.length} plansz, a połowa trasy znaczy „Opanowane”`);
    }
    return Math.max(...["chance","order","same"].map(passed => PATH.reduce((n,id) => n+boards[id][passed],0)));
  }

  // Wszystkie nowe misje po kolei, palcem, na zmianę w pionie i w poziomie. Poprawę widać na postaci albo na roślinie.
  // Do tego szósta, bo jeden łyk wystarczał na niej tylko na styk, i szesnasta, bo zamyka trasę.
  const NEW = PATH.filter(id => id>17 || id===6 || id===16), OLD = PATH.filter(id => !NEW.includes(id));
  async function trail() {
    const g = await open([411,840],{done:OLD});
    // Twarz w całości, a z rośliny po łatce ze środka dwóch dużych liści, tam gdzie leżą zdrowe. Niebo i bańki zmieniają się zawsze.
    const keep = name => g.page.evaluate(name => {
      const k = canvas.width/canvas.clientWidth, spots = s.plant ? [[-68,-20,12,12],[54,-61,12,12]] : [[-52,-190,104,84]];
      (window.kept ??= {})[name] = spots.flatMap(([x,y,w,h]) => [...canvas.getContext("2d").getImageData((ox+x*scale)*k,(oy+y*scale)*k,w*scale*k,h*scale*k).data]);
    },name);
    const differ = (a,b) => g.page.evaluate(([a,b]) => { let sum = 0; for (let i=0;i<kept[a].length;i++) sum += Math.abs(kept[a][i]-kept[b][i]); return sum/kept[a].length; },[a,b]);
    try {
      for (const [n,[,ids]] of CHAPTERS.entries()) {
        await g.page.setViewportSize(n%2 ? {width:840,height:385} : {width:360,height:740});
        for (const id of ids.filter(id => NEW.includes(id))) {
          const board = boards[id], at = `Misja ${id}, krok ${PATH.indexOf(id)+1}: `, before = g.events.levels.length;
          await g.run(400);
          const start = g.starts().at(-1);
          assert(start.level===id && start.step===PATH.indexOf(id)+1 && start.scored===!board.practice && !!start.practice===!!board.practice,at+"zły początek "+JSON.stringify(start));
          assert((await g.page.textContent("#btnLevels")).includes(start.step+"/"+PATH.length),at+"na ekranie jest inny numer: "+await g.page.textContent("#btnLevels"));
          const lesson = board.tools.length===1 && !board.plan && !board.live && !board.needs.includes("bee");
          if (lesson) await keep("lack");
          for (const _ of board.cases) {
            const {goal} = await g.look();
            for (const [round,list] of board.least[goal].entries()) {
              for (const key of list) await g.change(key);
              if (board.plan || board.live) await g.press("#nextBtn");
              await g.until(now => now.phase==="won" || now.phase==="lost" || now.goal!==goal || now.round>round && now.phase==="edit" || now.fruit===1);
            }
          }
          if (board.needs.includes("bee")) await g.tap(await g.spot("fruit"));
          const end = await g.until(now => now.phase==="won" || now.phase==="lost");
          assert(end.phase==="won",at+"najkrótsze rozwiązanie nie wygrywa palcem: "+JSON.stringify(end));
          assert(g.events.levels.length===before+1 && g.events.levels.at(-1).level===id && g.events.levels.at(-1).success,at+"brak zapisanej wygranej");
          if (lesson) {
            await g.run(800);
            await keep("well");
            await g.run(400);
            await keep("later");
            const [change,noise] = [await differ("lack","well"),await differ("well","later")];
            // Zdrowy liść też się kołysze (około 7), a chory ma inny kolor albo zwisa (ponad 60).
            assert(change>noise*1.5+(board.garden ? 20 : 2),`${at}na ${board.garden ? "liściach" : "twarzy"} nie widać poprawy (zmiana ${change.toFixed(1)}, zwykły ruch ${noise.toFixed(1)})`);
          }
          await g.press("#nextBtn");
        }
      }
      assert((await g.look()).level===17,"Po całej trasie „Dalej” nie otwiera wolnego laboratorium");
      g.clean();
    } finally { await g.close(); }
  }

  // Zapis sprzed zmiany: to, co zaliczone i zużyte, zostaje, a gra zaczyna od pierwszej nowej planszy.
  async function oldSave() {
    const g = await open([411,840],{lang:"pl",level:9,done:[1,2,3,4,5,6,7,8],hints:{3:2,9:1}});
    try {
      assert((await g.look()).level===PATH[0],"Gra nie zaczyna od pierwszego braku na trasie, tylko od misji "+(await g.look()).level);
      await g.press("#btnLevels");
      const list = await g.page.evaluate(() => [...document.querySelectorAll("#grid button")].map(b => ({id:+b.dataset.level,done:b.textContent.includes("✓"),off:b.disabled})));
      assert(list.map(b => b.id).join()===[...PATH,17].join(),"Lista nie idzie w kolejności trasy: "+list.map(b => b.id));
      assert(list.filter(b => b.done).map(b => b.id).sort((a,b) => a-b).join()==="1,2,3,4,5,6,7,8" && !list.some(b => b.off),"Stare zaliczenia zniknęły z listy albo misja jest zamknięta");
      for (const [id,left] of [[3,0],[9,1],[18,2]]) {
        await g.page.click(`[data-level="${id}"]`);
        assert(await g.page.textContent("#btnHint")==="💡"+left,`Misja ${id}: zostały nie te podpowiedzi: `+await g.page.textContent("#btnHint"));
        await g.page.click("#btnLevels");
      }
      // Ostatnia nowa misja przed zaliczoną „1”: „Dalej” omija to, co już jest zrobione.
      const before = PATH[PATH.indexOf(1)-1], after = PATH.slice(PATH.indexOf(1)).find(id => id>17);
      await g.page.click(`[data-level="${before}"]`);
      for (const _ of boards[before].cases) {
        const {goal} = await g.look();
        await g.change(boards[before].least[goal][0][0]);
        await g.until(now => now.phase==="won" || now.goal!==goal);
      }
      await g.press("#nextBtn");
      assert((await g.look()).level===after,`Po misji ${before} „Dalej” otwiera ${(await g.look()).level}, a nie pierwszą niezaliczoną ${after}`);
      g.clean();
    } finally { await g.close(); }
  }

  // Lista: da się dotknąć każdej misji, nic nie leży pod strzałką ⬅ ani za krawędzią.
  async function lists() {
    for (const size of [[411,840],[360,740],[840,385]]) {
      const g = await open(size,{level:16,done:PATH.filter(id => id!==16)});
      try {
        assert((await g.look()).level===16,"Zaliczenia nowych misji nie wróciły z zapisu: gra otwiera misję "+(await g.look()).level);
        await g.press("#btnLevels");
        const wrong = await g.page.evaluate(() => {
          const out = [], list = document.getElementById("grid"), play = document.getElementById("btnPlay").getBoundingClientRect();
          const inside = b => { const r = b.getBoundingClientRect(), box = list.getBoundingClientRect(); return r.top>=box.top-1 && r.bottom<=box.bottom+1 && r.bottom<=play.top+1; };
          if (!inside(list.querySelector("[aria-pressed=true]"))) out.push("bieżąca misja jest poza widokiem");
          for (const b of list.querySelectorAll("button")) {
            b.scrollIntoView({block:"center"});
            const r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
            if (r.width<44 || r.height<44) out.push(b.textContent+" ma "+Math.round(r.width)+"×"+Math.round(r.height));
            if (!inside(b) || !b.contains(top) || r.left<0 || r.right>innerWidth || r.left<68 && r.top<56) out.push(b.textContent+" jest nie do dotknięcia");
          }
          return out;
        });
        assert(!wrong.length,size.join("×")+", lista: "+wrong.slice(0,6).join(", "));
        g.clean();
      } finally { await g.close(); }
    }
  }

  // Nieudana próba: widać, czego zabrakło, a następna zaczyna się od dotkniętego narzędzia.
  async function lost() {
    for (const size of [[360,740],[840,385]]) {
      const name = size.join("×")+": ", g = await open(size,{level:1,done:PATH.filter(id => id!==1)});
      // Usta: ile ciemnych punktów jest tam, gdzie zdrowe dziecko ma tylko kreskę uśmiechu.
      const mouth = () => g.page.evaluate(() => {
        const k = canvas.width/canvas.clientWidth;
        const {data} = canvas.getContext("2d").getImageData((ox-10*scale)*k,(oy-132*scale)*k,20*scale*k,14*scale*k);
        let dark = 0;
        for (let i=0;i<data.length;i+=4) if (data[i]<175 && data[i+1]<110) dark++;
        return dark/(data.length/4);
      });
      try {
        await g.run(300);
        const gasping = await mouth();
        assert((await g.look()).bad==="",name+"wskaźnik alarmuje przed próbą");
        // Dotknięcie obok narzędzi niczego nie zmienia i nie zabiera zmiany.
        await g.tap(await g.spot([60,215]));
        assert((await g.look()).phase==="edit" && !(await g.look()).actions,name+"dotknięcie tła zabrało zmianę");
        await g.change("drink");
        await g.change("drink");
        await g.run(2100);
        const end = await g.look();
        assert(end.phase==="lost" && end.bad==="Tlen",name+"po dwóch łykach ma alarmować sam tlen, a jest: "+JSON.stringify(end));

        // Płuca zaczynają nową próbę i od razu się liczą. Puste tło tylko wskazuje „Powtórz”.
        await g.run(1100);
        await g.tap(await g.spot([60,215]));
        assert((await g.look()).phase==="lost",name+"dotknięcie tła skasowało wynik próby");
        await g.change("breath");
        const again = await g.look();
        assert(again.phase==="edit" && again.actions==="breath" && !again.bad,name+"dotknięte płuca nie zaczęły nowej próby: "+JSON.stringify(again));
        await g.change("drink");
        await g.run(2900);
        assert((await g.look()).phase==="won" && g.events.levels.map(e => e.success).join()==="false,true",name+"oddech i woda nie wygrywają");
        const smile = await mouth();
        assert(gasping>smile+.1,`${name}dziecko bez tlenu i wody uśmiecha się tak samo jak zdrowe (${gasping.toFixed(2)} i ${smile.toFixed(2)})`);
        g.clean();
      } finally { await g.close(); }
    }
  }

  const blind = Math.round(curve());
  await trail();
  await oldSave();
  await lists();
  await lost();
  return `${PATH.length} plansz w ${CHAPTERS.length} rozdziałach, ${NEW.length} przeszedł palec, na ślepo najwyżej ${blind}; stary zapis cały, objawy i poprawę widać`;
}
