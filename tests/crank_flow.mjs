// „Wiatrak i Prądnica” 1–2: liczy się całe kręcenie korbą, a nie chwila puszczenia palca.
// „Wynalazki Misia” 2: jedna deska do położenia, a ustawienie na oko zwykle wystarcza.
const TAU = 2*Math.PI;
const PANE = [255,236,136], CELL = [105,219,121], RING = [255,246,164]; // szyba zapalonego okna, pełne ogniwo i obwódka rączki
const PHONE = {width:411,height:840}, NARROW = {width:360,height:740}, LYING = {width:840,height:385};

export async function crankFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry stoi i rusza tylko na polecenie, a palec, trafianie i rysowanie są prawdziwe.
  async function open(id,state,size = PHONE) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(20000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      const start = OscillatorNode.prototype.start;
      window.beeps = 0;
      OscillatorNode.prototype.start = function() { window.beeps++; return start.apply(this,arguments); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(1000);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const wait = ms => page.clock.fastForward(ms);
    async function press(point) {
      await finger("touchStart",point);
      await finger("touchEnd");
      await wait(150);
    }
    async function tap(selector) {
      const r = await page.locator(selector).boundingBox();
      await press([r.x+r.width/2,r.y+r.height/2]);
    }
    async function close() {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
      await ctx.close();
    }
    return {page,events,stateBox,finger,wait,press,tap,close,
      beeps:() => page.evaluate(() => beeps),
      wins:() => events.levels.filter(l => l.success).length,
      said:() => events.speaks.map(s => s.text)};
  }

  async function mill(state,size) {
    const g = await open("wiatrak-i-pradnica",state,size), {page,finger,wait,wins} = g;
    const wheel = () => page.evaluate(() => {
      const box = scene.getBoundingClientRect();
      return {x:box.left+crank.x, y:box.top+crank.y, r:crank.r, hand:s.rotor+Math.PI/2};
    });
    // Koła palcem na korbie, `pace` ms na obrót. Kończy, gdy akumulator jest pełny.
    async function spin(turns,pace,{from,lift = true,each} = {}) {
      const {x,y,r,hand} = await wheel(), step = pace>1000 ? 40 : 20, before = wins();
      const [far,start] = from || [.78,hand];
      const at = ms => [x+far*r*Math.cos(start+TAU*ms/pace), y+far*r*Math.sin(start+TAU*ms/pace)];
      await finger("touchStart",at(0));
      for (let ms=step; ms<=turns*pace && wins()===before; ms+=step) {
        await wait(step);
        await finger("touchMove",at(ms));
        await each?.();
      }
      if (lift) await finger("touchEnd");
    }
    // Miejsce na kole prądnicy: ułamek promienia i kąt.
    const spot = async (far,angle) => {
      const {x,y,r} = await wheel();
      return [x+far*r*Math.cos(angle),y+far*r*Math.sin(angle)];
    };
    const cells = async () => parseInt(await page.textContent("#clock"),10);
    // Ile punktów obrazka ma dokładnie ten kolor.
    const ink = colour => page.evaluate(([r,g,b]) => {
      const {data} = ctx.getImageData(0,0,scene.width,scene.height);
      let n = 0;
      for (let i=0; i<data.length; i+=4) n += data[i]===r && data[i+1]===g && data[i+2]===b;
      return n;
    },colour);
    return {...g,wheel,spin,spot,cells,ink,coilTurns:() => page.evaluate(() => String(s.coil))};
  }

  // Trzy obroty w każdym tempie i z puszczeniem w każdym miejscu ładują akumulator do pełna.
  async function paces(list) {
    const g = await mill({}), lost = [];
    for (const pace of list) for (const quarter of [0,1,2,3]) {
      const before = g.wins();
      await g.spin(3+quarter/4,pace);
      await g.wait(150);
      if (g.wins()===before) lost.push(pace/1000+" s i "+90*quarter+"°");
      await g.tap("#reset");
    }
    assert(!lost.length,"Plansza 1: po trzech obrotach nie ma wygranej w "+lost.length+" z "+4*list.length+" prób (obrót i miejsce puszczenia: "+lost.join(", ")+")");
    await g.close();
  }

  // Ogniwa ładują się po kolei, każde z dźwiękiem. Czwarte wygrywa, choć palec nadal jest na korbie.
  async function stairs() {
    const g = await mill({}), seen = [0], lines = await g.page.evaluate(() => LINES.pl);
    for (const [name,far,angle] of [["domek",1.6,-Math.PI/2],["rączka",.78,Math.PI/2],["środek magnesu",0,0]]) {
      const quiet = await g.beeps(), ring = await g.ink(RING);
      await g.press(await g.spot(far,angle));
      for (let i=0; i<2; i++) await g.wait(100);
      assert(await g.beeps()>quiet && await g.ink(RING)>1.3*ring,"Dotknięcie bez reakcji: "+name);
      for (let i=0; i<4; i++) await g.wait(100);
    }
    const sounds = [];
    await g.spin(3,2200,{lift:false,each:async () => {
      const now = await g.cells();
      if (now===seen.at(-1)) return;
      seen.push(now);
      sounds.push(await g.beeps());
    }});
    assert(seen.join()==="0,1,2,3,4","Ogniwa nie ładują się po kolei: "+seen);
    assert(sounds.every((n,i) => !i || n>sounds[i-1]),"Pełne ogniwo nie brzmi");
    assert(g.wins()===1,"Czwarte ogniwo nie wygrywa, dopóki palec jest na korbie");
    // Dalsze kręcenie i puszczenie po wygranej niczego nie zmieniają.
    const end = await g.wheel();
    await g.finger("touchMove",await g.spot(.78,end.hand+1));
    await g.finger("touchEnd");
    await g.wait(500);
    const [result] = g.events.levels;
    assert(g.events.levels.length===1 && result.moves===1 && !result.mistakes && await g.cells()===4,
      "Puszczenie korby po wygranej coś zmieniło: "+JSON.stringify(g.events.levels));
    assert(g.said().join()===[lines.m1,lines.lit].join(),"Lektor powiedział: "+g.said());

    // Krótkie pociągnięcia z przerwami też się sumują. Gdy korba stoi, okna gasną, a akumulator trzyma prąd.
    await g.tap("#reset");
    const heard = g.said().length;
    let full = 0, unit = 0, strokes = 0, glow = 0;
    for (; g.wins()===1 && strokes<20; strokes++) {
      const broken = strokes===2;
      await g.spin(.4,1400,{lift:!broken,each:async () => { glow = Math.max(glow,await g.page.evaluate(() => power.light)); }});
      if (broken) {
        await g.page.evaluate(() => window.dispatchEvent(new Event("blur")));
        await g.finger("touchEnd");
      }
      await g.wait(1500);
      const now = await g.cells(), green = await g.ink(CELL), panes = await g.ink(PANE);
      assert(now>=full,"Po puszczeniu korby ubyło w akumulatorze: było "+full+", jest "+now);
      full = now;
      if (full) unit ||= green/full;
      assert(Math.abs(green-full*unit)<=unit/4,"Na obrazku nie widać "+full+" pełnych ogniw: zieleń "+green+" przy "+unit+" na ogniwo");
      assert(glow>.5 && !panes===(g.wins()===1),"Okna przy stojącej korbie: "+panes+" punktów, wygrane "+g.wins()+", najjaśniej "+glow);
      if (g.wins()===1) assert(g.said().length===heard && await g.page.textContent("#say")===lines.m1,"Lektor komentuje puszczenie korby: "+g.said().slice(heard));
    }
    const again = g.events.levels.at(-1);
    assert(g.wins()===2 && strokes>=4 && !again.mistakes && g.events.levels.length===2,"Krótkie pociągnięcia nie sumują się do wygranej: "+JSON.stringify(again));
    await g.close();
  }

  // Mała cewka ładuje najwyżej połowę akumulatora, choćby kręcić bez końca. Duża ładuje resztę.
  async function coils(name,place,pace,size) {
    const g = await mill({level:2,done:[1]},size), lines = await g.page.evaluate(() => LINES.pl);
    const coil = async () => place ? g.spot(...place) : g.page.evaluate(() => {
      const box = scene.getBoundingClientRect(), {x,y} = zones.find(z => z.key==="coil");
      return [box.left+x,box.top+y];
    });
    // Najpierw próba małą cewką. Trzy szybkie stuknięcia przypominają o tym raz, ale żadne nie milczy.
    const quiet = await g.beeps();
    for (let i=0; i<3; i++) await g.press(await coil());
    assert(g.said().join()===[lines.m2,lines.m2].join() && await g.beeps()>=quiet+3 && await g.coilTurns()==="20",
      name+": stuknięta przed próbą małej cewki powinna raz przypomnieć zadanie, a słychać: "+g.said());
    await g.spin(12.25,500);
    await g.wait(150);
    assert(await g.cells()===2 && !g.events.levels.length,name+": dwanaście obrotów małą cewką ładuje "+await g.cells()+" ogniwa, wyniki: "+JSON.stringify(g.events.levels));
    assert(g.said().slice(2).join()===lines.small,name+": po małej cewce słychać: "+g.said().slice(2));
    // Rączka stoi teraz na lewej cewce. Dotknięta nie zmienia zwojów, a pociągnięcie za cewkę kręci korbą.
    const {hand} = await g.wheel();
    await g.press(await g.spot(.78,hand));
    assert(await g.coilTurns()==="20",name+": dotknięta rączka zmienia cewkę");
    await g.spin(.25,1000,{from:[.58,0]});
    assert(await g.coilTurns()==="20" && Math.abs((await g.wheel()).hand-hand-TAU/4)<.1,name+": pociągnięcie za cewkę nie kręci korbą");
    assert(g.said().length===3,name+": lektor powtarza to samo po każdym puszczeniu");
    await g.press(await coil());
    assert(await g.coilTurns()==="80",name+": dotknięcie nie zmienia cewki");
    assert(await g.cells()===2,name+": zmiana cewki rozładowuje akumulator");
    await g.spin(3,pace,{lift:false});
    assert(g.wins()===1,name+": trzy obroty dużą cewką po "+pace+" ms nie ładują drugiej połowy");
    await g.finger("touchEnd");
    await g.close();
  }

  // Deska pociągnięta palcem i obrócona strzałką. Rozwiązania podaje niezależne przeszukanie ustawień.
  async function bear() {
    const g = await workshop({level:2,done:[18,19,1]});
    assert(!await g.play(),"Sam START wygrywa planszę 2");
    await g.tap("#reset");
    const {rate,good} = await g.page.evaluate(() => {
      let seed = 2;
      const random = () => { // mulberry32
        let t = seed += 0x6d2b79f5;
        t = Math.imul(t^t>>>15,t|1);
        t ^= t+Math.imul(t^t>>>7,t|61);
        return ((t^t>>>14)>>>0)/2**32;
      };
      const near = spread => spread*Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random());
      const rings = put => {
        const m = createMachine(layout(2).map(p => p.free ? {...p,...put(p.target)} : p));
        while (!m.won && m.ticks<1200 && !m.balls.every(b => b.lost)) step(m);
        return m.won;
      };
      let wins = 0;
      for (let i=0; i<300; i++) wins += rings(({x,y,a}) => ({x:x+near(45),y:y+near(45),a:a+near(20)}));
      const good = [];
      for (let a=10; a<=50; a+=10) for (let x=120; x<=260; x+=35) for (let y=90; y<=180; y+=30) if (rings(() => ({x,y,a}))) good.push([x,y,a]);
      return {rate:Math.round(wins/3), good};
    });
    assert(rate>=50,"Plansza 2 Wynalazków: części ustawione mniej więcej dobrze dzwonią tylko w "+rate+"% prób");
    for (const [x,y,a] of [good[0],good[good.length>>1],good.at(-1)]) {
      await g.place(x,y,a);
      assert(await g.play(),"Plansza 2 Wynalazków: deska w "+[x,y]+" pod kątem "+a+"° powinna zadzwonić");
      await g.tap("#reset");
    }
    await g.close();
    return [rate,good.length];
  }
  async function workshop(state) {
    const g = await open("wynalazki-misia",state), {page,finger,wait} = g;
    const phase = () => page.evaluate(() => state);
    async function play() {
      await g.tap("#run");
      for (let i=0; i<110 && await phase()==="run"; i++) await wait(100);
      return await phase()==="won";
    }
    async function place(x,y,a) {
      for (let turned=0; turned<a; turned+=5) await g.tap("#rotate");
      const [from,to] = await page.evaluate(([x,y]) => {
        const box = canvas.getBoundingClientRect(), {x:X,y:Y} = design.find(p => p.free);
        return [[X,Y],[x,y]].map(([x,y]) => [box.left+ox+x*scale,box.top+oy+y*scale]);
      },[x,y]);
      await finger("touchStart",from);
      for (const k of [.3,.7,1]) await finger("touchMove",from.map((v,i) => v+(to[i]-v)*k));
      await finger("touchEnd");
      await wait(50);
      const board = await page.evaluate(() => design.find(p => p.free));
      assert(Math.hypot(board.x-x,board.y-y)<3 && board.a===a,"Deska stoi w "+[board.x,board.y]+" pod kątem "+board.a+"° zamiast "+[x,y]+", "+a+"°");
    }
    return {...g,play,place};
  }

  // Zapisy sprzed zmiany: zaliczenia i zużyte podpowiedzi zostają, a plansza 2 daje się dokończyć.
  async function saves() {
    const sig = "16:lq4y9c";
    const old = {lang:"pl",level:2,done:[1,4],hints:{1:1,2:2},hintsAtWin:{1:1},courseSig:sig};
    const a = await mill(old), all = "/"+await a.page.evaluate(() => PATH.length);
    assert(await a.page.textContent("#levels")==="2"+all && await a.page.textContent("#hint")==="💡0","Stary zapis wiatraka otwiera inną planszę albo odnawia podpowiedzi");
    await a.spin(.5,1000);
    await a.press(await a.spot(.58,0));
    await a.spin(3,1000);
    assert(a.wins()===1 && a.events.levels[0].hints===2,"Stary zapis wiatraka: plansza 2 nie daje się dokończyć");
    const now = JSON.parse(a.stateBox.raw);
    assert(now.done.join()==="1,4,2" && JSON.stringify(now.hints)===JSON.stringify(old.hints),"Zapis wiatraka zgubił zaliczenia albo podpowiedzi: "+a.stateBox.raw);
    await goNext(a.page,"#next");
    assert(await a.page.textContent("#levels")==="3"+all,"Po planszy 2 nie otwiera się następna niezaliczona");
    await a.close();

    const bearOld = {lang:"pl",done:[18,19,1,3],stars:[2,3],used:{1:1,2:2,3:0},hintsAtWin:{1:1},level:2};
    const b = await workshop(bearOld);
    assert(await b.page.textContent("#levels")==="4/31" && await b.page.textContent("#hint")==="💡0","Stary zapis Wynalazków otwiera inną planszę albo odnawia podpowiedzi");
    await b.place(155,134,25);
    assert(await b.play() && b.events.levels.at(-1).hints===2,"Stary zapis Wynalazków: plansza 2 nie daje się dokończyć");
    const after = JSON.parse(b.stateBox.raw);
    assert(after.done.join()==="18,19,1,3,2" && after.stars.join()==="2,3" && after.used[2]===2,"Zapis Wynalazków zgubił zaliczenia albo podpowiedzi: "+b.stateBox.raw);
    await goNext(b.page,"#next");
    assert(await b.page.textContent("#levels")==="5/31","Po planszy 2 Wynalazków nie otwiera się następna niezaliczona");
    await b.close();
  }

  const parts = {"tempo 0,7 i 2 s":() => paces([700,2000]),"tempo 1 i 1,4 s":() => paces([1000,1400]),"okna po kolei":stairs,
    "lewa cewka":() => coils("Lewa cewka",[.58,Math.PI],700,PHONE),"prawa cewka":() => coils("Prawa cewka",[.58,0],1400,NARROW),
    "ikona cewki":() => coils("Ikona cewki",null,2000,LYING),"Wynalazki 2":bear,"stare zapisy":saves};
  const results = await Promise.allSettled(Object.values(parts).map(part => part()));
  const wrong = results.flatMap((r,i) => r.status==="rejected" ? [Object.keys(parts)[i]+": "+String(r.reason?.message || r.reason).split("\n")[0]] : []);
  assert(!wrong.length,wrong.join("\n  "));
  const [rate,good] = results[6].value;
  return "16 z 16 wygranych w czterech tempach, cewki w trzech układach, Wynalazki 2: na oko "+rate+"%, "+good+" ustawień z siatki";
}
