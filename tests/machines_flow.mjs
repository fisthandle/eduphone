// Trzy maszyny, które milczały po dotknięciu: ładunek w koparce, otwarta brama w śluzie i ścianka z plasteliny.
// Dotyk jest prawdziwy, zegar przesuwa test, a obwódki, prąd wody i drżenie odczytujemy z pikseli.
import fs from "node:fs";

const GAMES = new URL("../kids-library/games/", import.meta.url);
const TALL = {width:411,height:840}, NARROW = {width:360,height:740}, WIDE = {width:840,height:385};

// Oczy testu w stronie. Obwódka to kolor widoczny dookoła punktu, ruch to różnica dwóch klatek.
export function eyes() {
  const scene = () => document.getElementById("scene");
  const pixels = (x,y,w,h) => {
    const n = scene().width/scene().clientWidth;
    return scene().getContext("2d").getImageData(Math.round(x*n),Math.round(y*n),Math.round(w*n),Math.round(h*n));
  };
  window.ringShare = ([x,y],[from,to],color) => {
    const {data,width} = pixels(x-to,y-to,2*to,2*to), n = width/(2*to), near = at => color.every((v,i) => Math.abs(data[at+i]-v)<26);
    let seen = 0;
    for (let a=0; a<36; a++) for (let r=from*n; r<to*n-1; r+=.5) {
      const u = Math.round(to*n+r*Math.cos(a*Math.PI/18)), v = Math.round(to*n+r*Math.sin(a*Math.PI/18));
      if (near(4*(v*width+u))) { seen++; break; }
    }
    return +(seen/36).toFixed(2);
  };
  const before = {};
  window.remember = (box,name) => { before[name] = pixels(...box); };
  // Ile pikseli się zmieniło i o ile punktów w bok przesunął się obraz (minus to w lewo).
  window.motion = (box,name) => {
    const now = pixels(...box), {width,height} = now, a = before[name].data, b = now.data;
    const n = scene().width/scene().clientWidth, differs = (i,j) => Math.abs(a[i]-b[j])+Math.abs(a[i+1]-b[j+1])+Math.abs(a[i+2]-b[j+2]);
    let changed = 0, best = Infinity, shift = 0;
    for (let i=0; i<a.length; i+=4) if (differs(i,i)>60) changed++;
    const reach = Math.round(7*n);
    for (let d=-reach; d<=reach; d++) {
      let sum = 0;
      for (let y=0; y<height; y+=2) for (let x=reach; x<width-reach; x++) sum += differs(4*(y*width+x),4*(y*width+x+d));
      if (sum<best || (sum===best && Math.abs(d)<Math.abs(shift))) { best = sum; shift = d; }
    }
    return {changed:+(changed/(width*height)).toFixed(3), shift:shift/n};
  };
  window.tones = 0;
  for (const {prototype} of [OscillatorNode,AudioBufferSourceNode]) {
    const start = prototype.start;
    prototype.start = function(...when) { window.tones++; return start.apply(this,when); };
  }
}

export async function machinesFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function play(id, {state, viewport=TALL} = {}, scenario) {
    const ctx = await browser.newContext({viewport,hasTouch:true,isMobile:true});
    try {
      const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
      page.setDefaultTimeout(5000);
      const {events,persistedState} = await attachKidsEnv(page,{stateBox:{raw:state ? JSON.stringify(state) : ""}});
      await page.addInitScript(eyes);
      await page.clock.install({time:new Date("2026-12-19T10:00:00Z")});
      await page.clock.pauseAt(new Date("2026-12-19T10:00:01Z"));
      await page.goto("https://kids.local/"+id+"/index.html");
      await startGame(page);
      const wait = ms => page.clock.runFor(ms);
      // Dotyk idzie innym kanałem niż wyniki gry. Dopiero klatka po nim gwarantuje, że wynik już do nas doszedł.
      const finger = async (type,...points) => {
        await cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
        await wait(16);
      };
      const drag = async ([x,y],[dx,dy],steps=6) => {
        await finger("touchStart",[x,y]);
        for (let i=1; i<=steps; i++) await finger("touchMove",[x+dx*i/steps,y+dy*i/steps]);
        await finger("touchEnd");
      };
      const pick = async n => { await page.click("#btnLevels, #levelBtn"); await page.locator(`:is(#pickerGrid, #levels) [data-level="${n}"]`).click(); await wait(50); };
      const tap = async spot => { await finger("touchStart",spot); await finger("touchEnd"); };
      const look = (fn,...args) => page.evaluate(fn,...args);
      const kept = () => JSON.parse(persistedState.raw);
      await wait(50);
      await scenario({page,events,wait,finger,drag,tap,pick,look,kept});
      assert(!events.pageErrors.length,id+": błąd gry "+events.pageErrors);
    } finally { await ctx.close(); }
  }

  // Koparka, plansze 1–9. To, co stoi przed nimi na trasie, zapis ma już za sobą.
  const ROUTE = new Function(fs.readFileSync(new URL("koparka-hydrauliczna/missions.js",GAMES),"utf8")+"; return PATH;")();
  const upTo = n => ROUTE.slice(0,ROUTE.indexOf(n));
  const RING = [252,181,38];
  function diggerTools({look,tap,wait,drag,events}) {
    const load = (i=0,dx=0) => look(([i,dx]) => {
      const box = canvas.getBoundingClientRect(), dual = s.lifts.length===2, z = dual ? .81 : 1;
      return [box.x+view.x+k*((dual ? [232,402][i] : 365)+dx*z), box.y+view.y+k*(base-s.lifts[i].h-5-22*z)];
    },[i,dx]);
    const spot = id => look(id => {
      const t = targets.find(t => t.id===id), box = canvas.getBoundingClientRect();
      return t && [box.x+t.x,box.y+t.y];
    },id);
    // Które cele mają teraz obwódkę. Rękojeść i część z półki są większe niż gniazda.
    const lit = () => look(color => [...new Set(targets.filter(t => t.id!=="load" && t.id!=="cylinder" &&
      ringShare([t.x,t.y],t.part ? [28,38] : t.id==="pump" ? [37*k,46*k] : [25*k,37*k],color)>.45).map(t => t.id))].sort().join(),RING);
    const push = async (times=1) => {
      const full = 135*await look(() => k);
      for (let i=0; i<times; i++) {
        if (await look(() => s.stroke)) await drag(await spot("pump"),[0,-full]);
        await drag(await spot("pump"),[0,full]);
      }
    };
    const fit = async (part,slot) => { await tap(await spot(part)); await tap(await spot(slot)); };
    // Lewy brzeg ładunku. Drży cały, więc w kolejnych klatkach obraz się różni.
    const shakes = async i => {
      const box = await look(i => { const dual = s.lifts.length===2, z = dual ? .81 : 1;
        return [view.x+k*((dual ? [232,402][i] : 365)-36*z),view.y+k*(base-s.lifts[i].h-5-58*z),k*24*z,k*52*z]; },i);
      let most = 0;
      for (let j=0; j<3; j++) {
        await look(box => remember(box,"load"),box);
        await wait(16);
        most = Math.max(most,await look(box => motion(box,"load").changed,box));
      }
      return most>.03;
    };
    const touches = () => events.actions.filter(a => a.action==="move" && JSON.parse(a.detail).control==="load").length;
    return {load,spot,lit,push,fit,shakes,touches};
  }

  // Kamienia nie da się unieść palcem. Każde pociągnięcie ma odpowiedzieć i pokazać, czego brakuje.
  async function stone(viewport) {
    await play("koparka-hydrauliczna",{viewport,state:{done:upTo(1)}},async game => {
      const {events,look,wait,finger,page} = game, {load,lit,push,fit,shakes,touches} = diggerTools(game);
      assert(await lit()==="oil,pump","Plansza 1 powinna zapraszać do olejarki i uchwytu, a zaprasza do: "+await lit());
      for (let i=1; i<=3; i++) {
        const [x,y] = await load(), tones = await look(() => window.tones);
        await finger("touchStart",[x,y]);
        const groans = await look(() => window.tones)>tones;
        await wait(480); // obwódka zdążyła już odlecieć znad kamienia
        for (let j=1; j<=6; j++) await finger("touchMove",[x,y-10*j]);
        const alive = {drży:await shakes(0), stęka:groans};
        await finger("touchEnd");
        assert(alive.drży && alive.stęka && touches()===i,`Kamień nie odpowiada na dotyk (${i}. raz): `+JSON.stringify({...alive,wpisy:touches()}));
      }
      await wait(600);
      assert(await lit()==="inlet,oil","Bez oleju obwódka powinna przejść na olejarkę i wlew, a świeci: "+await lit());
      await wait(4000);
      assert(await lit()==="oil,pump" && !await shakes(0),"Po chwili kamień ma się uspokoić, a zaproszenia wrócić");
      await fit("oil","inlet");
      await push();
      await wait(100);
      const [win] = events.levels;
      assert(win?.success && !win.mistakes && !win.hints,"Dotykanie kamienia nie może być pomyłką: "+JSON.stringify(events.levels));
      assert(await page.locator("#kidsConfettiCanvas").count()===1,"Po wygranej w koparce nie ma konfetti");
    });
  }

  // Każdy ładunek odpowiada na całej szerokości. Od 4. planszy świeci tylko uchwyt, nigdy część, która jest zagadką.
  async function everyLoad(viewport) {
    await play("koparka-hydrauliczna",{viewport},async game => {
      const {look,wait,pick,tap} = game, {load,lit,shakes,touches} = diggerTools(game);
      for (let n=1; n<=9; n++) {
        await pick(n);
        const lifts = await look(() => s.lifts.length);
        for (let i=0; i<lifts; i++) {
          const before = touches();
          for (const dx of [-40,40,0]) await tap(await load(i,dx));
          await wait(480);
          const shaken = [await shakes(i), lifts===2 && await shakes(1-i)];
          assert(touches()===before+3 && shaken[0] && !shaken[1],`Plansza ${n}, ładunek ${i+1}: `+JSON.stringify({wpisy:touches()-before,drży:shaken}));
        }
        const right = ["inlet,oil","vent","coupler,hose"][n-1] || "pump";
        assert(await lit()===right,`Plansza ${n}: powinno świecić ${right}, a świeci ${await lit() || "nic"}`);
        assert(await look(() => !s.mistakes && !s.won && s.lifts.every(l => !l.h)),`Plansza ${n}: samo dotknięcie ładunku coś zmieniło`);
      }
    });
  }

  // Dotyk ładunku nie zabiera miejsca częściom: wszystkie dziewięć plansz nadal da się przejść palcem bez pomyłki.
  async function nineBoards() {
    const old = {lang:"pl",hints:{"1":2,"4":1},hintsAtWin:{"2":1},level:4,last:4,done:upTo(4)};
    await play("koparka-hydrauliczna",{state:old},async game => {
      const {events,look,wait,pick,tap,page,kept} = game, {load,spot,push,fit} = diggerTools(game);
      assert(await look(() => s.n)===4 && await page.textContent("#btnHint")==="💡1","Stary zapis koparki otworzył inną planszę albo oddał podpowiedzi");
      const turn = async id => tap(await spot(id));
      const solve = [
        async () => { await fit("oil","inlet"); await push(); },
        async () => { await turn("vent"); await fit("oil","inlet"); await push(); },
        async () => { await fit("hose","coupler"); await fit("oil","inlet"); await push(); },
        async () => { await fit("c1","cylinder"); await push(3); },
        async () => { await fit("c4","cylinder"); await push(); await turn("route"); await fit("c1","cylinder"); await push(3); },
        async () => { await fit("check","valve"); await push(3); },
        async () => { await fit("s4","spring"); await push(3); },
        async () => { await fit("s4","spring"); await turn("route"); await push(2); await turn("route"); await push(2); },
        // Most jedzie za wysoko, więc czerwony kurek opuszcza go do kreski.
        async () => {
          await turn("vent"); await fit("check","valve"); await fit("s4","spring"); await push(4); await turn("drain");
          while (await look(() => s.lifts[0].h>s.lifts[0].goal+1)) await wait(50);
          await turn("drain"); await turn("route"); await push(4);
        },
      ];
      for (let n=1; n<=9; n++) {
        await pick(n);
        await tap(await load());
        await solve[n-1]();
        const wins = events.levels.filter(l => l.level===n);
        assert(wins.length===1 && wins[0].success && !wins[0].mistakes,`Plansza ${n} nie przeszła palcem: `+JSON.stringify(wins));
      }
      const save = kept(), extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
      assert(!extra.length && save.done.length===new Set([...upTo(4),1,2,3,4,5,6,7,8,9]).size && save.hints[4]===1 && save.hintsAtWin[2]===1,"Zapis koparki zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    });
  }

  // Śluza, plansze 5–8 i 14–15.
  const ALARM = [255,159,25];
  function lockTools({look,tap,wait,drag,page}) {
    const go = async (kind,index) => tap(await look(([kind,index]) => {
      const box = canvas.getBoundingClientRect();
      const p = kind==="shutter" ? shutterPos() : kind==="boat" ? boatPosition(lock.ships.find(s => s.id===index))
        : {x:wallX(index),y:kind==="gate" ? handleY(lock.walls[index]) : H-39};
      return [box.x+p.x,box.y+p.y];
    },[kind,index]));
    const fill = async i => { await go("valve",i); await wait(3600); await go("valve",i); };
    // Obwódka uchwytu i prąd w prześwicie bramy, pod lustrem wody.
    const gate = async i => {
      const boxes = await look(i => {
        const x = wallX(i), top = waterLevelToY(Math.min(lock.heights[i],lock.heights[i+1]));
        const floor = lock.n===2 && i ? waterLevelToY(.45)+27 : H-76, under = top+Math.min(22,(floor-top)/3);
        return {ring:[x,handleY(lock.walls[i])],water:[x-15,under,30,floor-under-2]};
      },i);
      const ring = await look(([at,color]) => ringShare(at,[23,35],color),[boxes.ring,ALARM]);
      // Strzałka nie zawsze jest akurat w wąskim prześwicie, więc zbieramy ruch z kilku chwil.
      let way = 0, flow = 0;
      for (let j=0; j<6; j++) {
        await look(box => remember(box,"water"),boxes.water);
        await wait(48);
        const {changed,shift} = await look(box => motion(box,"water"),boxes.water);
        flow = Math.max(flow,changed);
        if (changed>.02) way += shift;
      }
      return {ring,flow,way};
    };
    // Cień zjeżdżającej bramy w prześwicie nad wodą: raz go zakrywa, a raz odsłania. Porównujemy z czystym niebem.
    const sky = i => look(i => { const box = [wallX(i)-12,116,24,waterLevelToY(1)-134]; remember(box,"sky"); return box; },i);
    const shade = async box => {
      const seen = [];
      for (let j=0; j<24; j++) { await wait(100); seen.push(await look(box => motion(box,"sky").changed,box)); }
      return Math.max(...seen)<.02 ? "brak" : Math.max(...seen)>.9 && Math.min(...seen)<.3 ? "zjeżdża" : "stoi";
    };
    const levels = () => look(() => lock.heights.map(h => +h.toFixed(2)));
    const rock = async (col,row) => {
      const [from,to] = await look(([col,row]) => {
        const box = canvas.getBoundingClientRect();
        return [sourcePos(),position({b:1,col,row})].map(p => [box.x+p.x,box.y+p.y]);
      },[col,row]);
      await drag(from,[to[0]-from[0],to[1]-from[1]]);
    };
    const dam = async () => { await rock(1,2); await rock(1,1); await wait(7500); };
    return {go,gate,fill,dam,levels,sky,shade};
  }
  // Obwódka pulsuje i chowa się częściowo za uchwytem, a gdy jej nie ma, udział wynosi dokładnie zero.
  const marked = seen => seen.ring>.1;
  const flowsDown = seen => seen.flow>.02 && seen.way<0;
  const still = seen => !seen.ring && seen.flow<.01;

  // Na 6. górna brama zostaje otwarta za żółtą łódką, a niebieskie koło wypuszcza wodę.
  async function yellowLeak({go,fill}, wait) {
    await fill(1);
    await go("gate",1); await go("boat","yellow"); await wait(1400);
    await go("valve",0);
  }
  async function upperGate(viewport, patience) {
    await play("rzeka-i-sluza",{viewport},async game => {
      const {wait,pick} = game, tools = lockTools(game), {go,gate,levels} = tools;
      await pick(6);
      await yellowLeak(tools,wait);
      await wait(250);
      const early = await gate(1);
      assert(!early.ring && flowsDown(early),"Najpierw widać samą wodę płynącą przez bramę: "+JSON.stringify(early));
      await wait(patience);
      const late = await gate(1), other = await gate(0);
      assert(marked(late) && !other.ring && flowsDown(late) && (await levels())[1]>.95,
        `Po ${patience/1000} s otwarta brama, i tylko ona, nadal ma mieć obwódkę i strzałki: `+JSON.stringify({late,other}));
      await go("gate",1);
      await wait(4000);
      const after = await gate(1);
      assert(still(after) && (await levels())[1]<.05,"Po zamknięciu bramy obwódka i strzałki znikają, a woda opada: "+JSON.stringify({after,woda:await levels()}));
    });
  }

  // Próba otwarcia drugiej bramy. Gdy statek czeka na tę otwartą, obwódka mignie jak dawniej. Gdy już przepłynął, zostaje.
  async function secondGate() {
    await play("rzeka-i-sluza",{},async game => {
      const {events,wait,pick} = game, {go,gate,fill} = lockTools(game);
      const refused = async () => {
        await go("gate",0);
        await wait(100);
        const seen = [marked(await gate(1))];
        await wait(3500);
        seen.push(marked(await gate(1)));
        return seen.join();
      };
      await pick(6);
      await fill(1); await go("gate",1); await wait(400);
      assert(await refused()==="true,false","Obwódka każe zamknąć bramę, przez którą statek ma dopiero wpłynąć");
      await go("valve",0); await wait(2000);
      const open = await gate(1);
      assert(flowsDown(open) && !open.ring,"Gdy statek czeka na otwartą bramę, winne jest koło, a nie ona: "+JSON.stringify(open));
      await go("valve",0); await wait(300);
      await go("boat","yellow"); await wait(1400);
      assert(await refused()==="true,true","Po pomyłce obwódka ma czekać na zamknięcie bramy");
      assert(events.actions.filter(a => a.action==="mistake").length===2,"Pomyłki przy drugiej bramie liczą się inaczej niż dotąd");
    });
  }

  // Brama zapomniana za statkiem, a woda leci przez następny zawór. Na 7 to środkowa i z góry wody nie ubywa.
  // Na pozostałych dolna, więc woda ucieka do rzeki, aż skończy się zapas.
  const forget = {
    5:async ({go,fill}) => { await fill(0); await go("gate",0); await go("boat","red"); },
    7:async ({go,fill}) => { await fill(1); await go("gate",1); await go("boat","red"); },
    8:async ({go}) => { await go("gate",0); await go("boat","red"); },
    14:async ({go,dam}) => { await dam(); await go("gate",0); },
    15:async ({go,dam}) => { await go("shutter"); await dam(); await go("gate",0); await go("boat","red"); },
  };
  async function forgottenGate(n, viewport) {
    await play("rzeka-i-sluza",{viewport},async game => {
      const {events,look,wait,pick} = game, tools = lockTools(game), {go,gate} = tools, open = n===7 ? 1 : 0;
      await pick(n);
      await forget[n](tools);
      await wait(1400);
      const quiet = await gate(open);
      assert(await look(i => phase==="lock" && lock.walls[i].open,open) && still(quiet),`Plansza ${n}: sama otwarta brama to jeszcze nie błąd `+JSON.stringify(quiet));
      await go("valve",open+1);
      await wait(250);
      const running = await gate(open);
      assert(flowsDown(running),`Plansza ${n}: przez otwartą bramę nie widać uciekającej wody `+JSON.stringify(running));
      await wait(5000);
      const later = await gate(open);
      assert(marked(later) && (n===7 ? flowsDown(later) : later.flow<.01),`Plansza ${n}: brama ma czekać z obwódką, także po wypłynięciu wody `+JSON.stringify(later));
      await go("valve",open+1);
      assert(marked(await gate(open)),`Plansza ${n}: zakręcenie koła nie zamyka bramy, więc obwódka zostaje`);
      await go("gate",open);
      await wait(700);
      assert(still(await gate(open)) && !events.levels.length,`Plansza ${n}: po zamknięciu bramy obwódka zostaje`);
    });
  }

  // Druga podpowiedź pokazuje więcej niż pierwsza, ale sama nic nie robi. Stary zapis ma już jedną zużytą.
  async function lockHint(nr) {
    const old = {lang:"pl",missionIdx:5,hints:{"5":2,...(nr===2 && {"6":1})},hintsAtWin:{"5":1},done:[1,2,3,4,5,17,18,19,20]};
    await play("rzeka-i-sluza",{state:old},async game => {
      const {page,events,look,wait,kept} = game, tools = lockTools(game), {go,gate,fill,sky,shade} = tools;
      const badge = () => page.textContent("#btnHint"), board = () => look(() => JSON.stringify([level,moves,mistakes,lock.walls.map(w => [w.open,w.valve])]));
      assert(await look(() => level)===6 && await badge()==="💡"+(3-nr),`Stary zapis śluzy: plansza ${await look(() => level)}, ${await badge()}`);
      await yellowLeak(tools,wait);
      await wait(700);
      const clean = await sky(1), before = await board(), spoken = events.speaks.length;
      assert(await shade(clean)==="brak","Cień bramy pojawił się bez proszenia o pomoc");
      await page.click("#btnHint");
      await wait(100);
      const seen = await shade(clean), marks = await gate(1);
      const said = events.speaks.slice(spoken).map(s => s.text).join(), first = await look(() => LINES.pl.isolate);
      assert(said && (said===first)===(nr===1),`${nr}. podpowiedź mówi: „${said}”`);
      assert(marked(marks) && seen===(nr===2 ? "zjeżdża" : "brak"),`${nr}. podpowiedź: cień zamykanej bramy ${seen}, `+JSON.stringify(marks));
      assert(await board()===before && await badge()==="💡"+(2-nr),`${nr}. podpowiedź zrobiła coś za dziecko albo nie została policzona`);
      if (nr===1) return;
      await page.click("#btnHint");
      assert(events.actions.filter(a => a.action==="hint").length===1 && await badge()==="💡0" && await shade(clean)==="zjeżdża",
        "Trzecia podpowiedź mimo limitu dwóch albo cień zniknął przed zamknięciem bramy");
      // Zamknięcie bramy kończy pomoc. Otwarta ponownie we właściwej chwili jest już czysta.
      await go("gate",1); await go("valve",0); await fill(1); await go("gate",1);
      await wait(500);
      assert(still(await gate(1)) && await shade(clean)==="brak","Po zamknięciu i ponownym otwarciu bramy zostały dawne wskazania");
      const save = kept(), extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
      assert(!extra.length && save.done.join()===old.done.join() && save.hints[5]===2 && save.hints[6]===2 && save.hintsAtWin[5]===1,
        "Zapis śluzy zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    });
  }

  // Stocznia, plansza 3. Niezależny rachunek: łódka z ciężarkiem pływa, gdy ścianka jest wyższa niż zanurzenie.
  const floats = ({w,h}) => h>(3800+1800)/w;
  const enough = [0,1,2,3,4,5].find(taps => floats({w:112,h:42+6*taps}));
  async function clay(viewport, scenario) {
    // Na trasie przed planszą 3 stoją 1, 18, 2 i 19.
    const old = {lang:"pl",missionIdx:2,hints:{"3":2},hintsAtWin:{"2":1},done:[1,18,2,19]};
    await play("stocznia-i-lodz",{state:old,viewport},async game => {
      const {look,drag,wait,events,page,kept} = game;
      assert(await look(() => level)===3 && /0$/.test((await page.textContent("#hintBtn")).trim()),"Stary zapis stoczni otworzył inną planszę albo oddał podpowiedzi");
      const at = (x,y) => look(([x,y]) => { const box = canvas.getBoundingClientRect(); return [box.x+x,box.y+y]; },[x,y]);
      const hull = () => look(() => ({w:state.width,h:state.height,cargo:state.cargo,wet:state.water>0,top:simEnv.yWater+state.bottom-state.height,middle:W/2}));
      const edge = async side => { const {w,top,middle} = await hull(); return at(middle+side*w/2,top); };
      const squeeze = async (times,way=[0,0]) => {
        for (let i=0; i<times; i++) { await drag(await edge(i%2 ? -1 : 1),way,2); await wait(120); }
      };
      const weight = () => look(() => { const t = targets.find(t => t.key==="weight"), box = canvas.getBoundingClientRect(); return [box.x+t.x,box.y+t.y]; });
      // Ciężarek puszczony `up` punktów nad ścianką i `aside` od środka łódki.
      const drop = async (up,aside=0) => {
        const from = await weight(), {top,middle} = await hull(), to = await at(middle+aside,top-up);
        await drag(from,[to[0]-from[0],Math.max(to[1],62)-from[1]]);
      };
      const wins = () => events.levels.filter(l => l.level===3 && l.success).length;
      await scenario({...game,hull,edge,squeeze,weight,drop,wins});
      const save = kept(), extra = Object.keys(save).filter(key => ![...Object.keys(old),"courseSig"].includes(key));
      assert(!extra.length && save.done.join()==="1,18,2,19,3" && save.hints[3]===2 && save.hintsAtWin[2]===1,"Zapis stoczni zmienił kształt albo zgubił dane: "+JSON.stringify(save));
    });
  }
  const twoTaps = () => clay(TALL,async ({look,wait,hull,squeeze,drop,wins}) => {
    const sounds = await look(() => window.tones);
    await squeeze(enough,[3,9]);
    const raised = await hull();
    assert(raised.h===42+6*enough && raised.w===112 && await look(() => window.tones)>=sounds+enough,
      `Dotknięcia uchwytu (${enough}, z drgnięciem palca) powinny podnieść ściankę i mlasnąć: `+JSON.stringify(raised));
    await drop(150,-20);
    await wait(2200);
    assert(wins()===1,"Ciężarek puszczony 150 px nad łódką nie dał wygranej: "+JSON.stringify(await hull()));
  });
  // Najpierw ciężarek. O jedno dotknięcie za mało i łódka leży na dnie, następne wypycha ją na powierzchnię.
  const rescue = () => clay(WIDE,async ({wait,hull,squeeze,drop,wins}) => {
    await drop(60,30);
    await wait(1000);
    await squeeze(enough-1);
    await wait(2000);
    const sunk = await hull();
    assert(sunk.cargo && sunk.wet && !wins(),"Za niska łódka z ciężarkiem powinna nabrać wody: "+JSON.stringify(sunk));
    await squeeze(1);
    await wait(2500);
    assert(wins()===1,"Kolejne dotknięcie nie uratowało zatopionej łódki: "+JSON.stringify(await hull()));
  });
  // Plasteliny nie da się rozerwać: ani dziesięcioma dotknięciami, ani ciągnięciem ile się da.
  const tough = (viewport,pull,taps) => clay(viewport,async ({wait,drag,hull,edge,squeeze,weight,drop,wins}) => {
    if (pull) for (const side of [1,-1]) await drag(await edge(side),[side*pull[0],pull[1]]);
    const pulled = await hull();
    // Odłożony nad pomostem zostaje na nim, choć szeroka burta sięga aż pod spód.
    await drag(await weight(),[6,-20]);
    await wait(1000);
    assert(!(await hull()).cargo,"Ciężarek puszczony nad pomostem spadł do łódki");
    await squeeze(taps);
    const shape = await hull();
    assert(floats(shape) && (pull ? pulled.w>=150 : shape.h>=100) && shape.h>=pulled.h,"Nie da się ulepić łódki: "+JSON.stringify({pulled,shape}));
    await drop(150,shape.w/2-10);
    await wait(2200);
    assert(wins()===1 && !(await hull()).wet,"Rozciągnięta łódka nie utrzymała ciężarka: "+JSON.stringify(shape));
  });
  const mould = () => clay(TALL,async ({wait,drag,hull,edge,drop,wins}) => {
    await drag(await edge(1),[60,-60]);
    const up = await hull();
    await drag(await edge(1),[-30,45]);
    const down = await hull();
    assert(up.w>150 && up.h>70 && down.w<up.w-30 && down.h<up.h-30,"Ciągnięcie za brzeg ma lepić w obie strony: "+JSON.stringify({up,down}));
    await drag(await edge(-1),[-40,-40]);
    await drop(20);
    await wait(2200);
    assert(wins()===1,"Łódka ulepiona ciągnięciem nie utrzymała ciężarka: "+JSON.stringify(await hull()));
  });

  // Nakładka opakowuje KB przy starcie. Gra, która zdefiniuje je później, nie dostanie konfetti.
  const wrapped = () => {
    const late = fs.readdirSync(GAMES).filter(id => {
      const file = new URL(id+"/index.html",GAMES);
      if (!fs.existsSync(file)) return false;
      const html = fs.readFileSync(file,"utf8"), kb = html.search(/\b(const|let|var)\s+KB\b/);
      return kb<0 || kb>html.indexOf("/_shared/kids-studio.js");
    });
    assert(!late.length,"KB zdefiniowane dopiero po nakładce: "+late);
  };

  const jobs = [
    wrapped, () => stone(TALL), nineBoards, () => everyLoad(NARROW), () => everyLoad(WIDE),
    () => upperGate(TALL,10000), () => upperGate(WIDE,3000), () => forgottenGate(5,WIDE), () => forgottenGate(7,WIDE),
    () => forgottenGate(8,NARROW), () => forgottenGate(14,TALL), () => forgottenGate(15,NARROW), secondGate, () => lockHint(1), () => lockHint(2),
    twoTaps, rescue, () => tough(TALL,null,10), () => tough(NARROW,[260,0],10), () => tough(NARROW,[260,0],0), mould,
  ];
  const total = jobs.length, problems = [];
  await Promise.all(Array.from({length:5}, async () => {
    for (let job; (job = jobs.shift());) {
      try { await job(); } catch (error) { problems.push(String(error.message).split("\nCall log")[0]); }
    }
  }));
  assert(!problems.length,"\n  "+problems.sort().join("\n  "));
  return `${total} prób: 9 plansz koparki, wyciek w śluzie na 5–8 i 14–15, obie podpowiedzi, plastelina i 3 stare zapisy`;
}
