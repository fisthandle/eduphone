// „Fabryka pogody”: palec prowadzi chmurę, po puszczeniu wiatr cichnie, a każda plansza trasy przechodzi prawdziwym dotykiem.
// Łagodną krzywą liczy solver na modelu wyjętym z gry: czego nie da się pominąć na planszy i czego chce jej cel.
import fs from "node:fs";
import {gentleCurve} from "./curve.mjs";

const GAME = new URL("../kids-library/games/fabryka-pogody/index.html",import.meta.url);
const GUST = .55;
const RING = [255,245,168];
// Rozwiązania policzone poza ekranem: [co, gdzie albo ile, ile sekund potem]. Chmurę i strzałkę palec przez ten czas trzyma.
const PLANS = {
  1:[["sun",.15,4]],
  2:[["temp",8,3]],
  3:[["cloud",.565,4]],
  4:[["cloud",.28,5]],
  5:[["cloud",.565,2.5],["temp",19,8]],
  6:[["temp",-3,6]],
  7:[["peak",1.8,.5],["temp",7,8]],
  8:[["peak",.1,.5],["cloud",.87,4.5],["temp",8,6]],
  9:[["peak",2.2,.5],["cloud",.92,7]],
  10:[["cloud",.645,3],["temp",2,3],["temp",26,12]],
  11:[["sun",.15,3.5],["cloud",.565,3.1],["temp",15,1.6],["temp",30,9]],
  12:[["temp",16,.5],["sun",.15,4],["cloud",.565,3],["temp",20,8]],
  13:[["sun",.5,3.5],["cloud",.92,3.6],["temp",14,1.1],["temp",22,.6],["cloud",.18,5.4],["temp",3,6]],
  14:[["sun",.15,3.5],["cloud",.645,3],["temp",4,3],["temp",28,12]],
  15:[["peak",2.2,.5],["sun",.13,3.5],["sun",.36,.3],["cloud",.55,2.5],["temp",10,2.6],["cloud",.89,7]],
  17:[["sun",.5,4]],
  18:[["sun",.565,6]],
  19:[["temp",8,3]],
  20:[["sun",.2,.5],["temp",5,3]],
  21:[["sun",.42,3.5],["cloud",.85,5]],
  22:[["temp",24,2]],
  23:[["cloud",.12,3]],
  24:[["temp",-6,4]],
  25:[["cloud",.645,3],["temp",-2,4]],
  26:[["peak",2,3]],
  27:[["sun",.645,4],["peak",2,4]],
  28:[["peak",2,5]],
  29:[["temp",8,5]],
  30:[["cloud",.16,3],["cloud",.645,5]],
  31:[["cloud",.93,6]],
  32:[["cloud",.87,4.5],["temp",5,3]],
  33:[["temp",20,6]],
  34:[["sun",.25,3],["sun",.645,5]],
  35:[["cloud",.565,10]],
  36:[["sun",.15,3.5],["cloud",.565,11]],
  37:[["temp",-2,2]],
  38:[["temp",16,.5],["cloud",.565,5]],
  39:[["cloud",.83,2.2],["cloud",.17,5]],
  40:[["sun",.5,3.5],["cloud",.17,2.2],["cloud",.83,5]],
  41:[["cloud",.72,4]],
  42:[["cloud",.83,4]],
};

// Sam model pogody z gry, bez ekranu. Wygrana przychodzi także wtedy, gdy palec jeszcze trzyma chmurę.
const source = fs.readFileSync(GAME,"utf8"), from = source.indexOf("const DT=1/60");
const {atmosphere,advance,toward,goal,works,BOARDS,CHAPTERS,PATH,PEAK} = new Function(source.slice(from,source.indexOf("</script>",from))
  +";return {"+["atmosphere","advance","toward","goal","works","BOARDS","CHAPTERS","PATH","PEAK"].map(name => name+":typeof "+name+"==='undefined' ? null : "+name)+"}")();
const TOOLS = {sun:"słońce",temp:"termometr",wind:"wiatr",peak:"szczyt"};
const RANGE = {sun:[.09,.91,20],temp:[-10,32,42],wind:[.03,.97,20],peak:[.1,2.4,23]};
const set = (s,what,value) => {
  if (what==="temp") s.temp = value;
  if (what==="sun") s.sun = value;
  if (what==="peak" && s.height) s.height = value;
};
// Zwraca stan w chwili wygranej albo nic. Ten sam stan można potem zapytać, czego chciał cel.
function wins(level,plan,rest = 15,s = atmosphere(level)) {
  const run = (sec,wind) => {
    for (let i=0;i<sec*60;i++) {
      s.wind = wind ? wind() : 0;
      advance(s);
      if (s.settled>.4) return true;
    }
    s.wind = 0;
  };
  for (const [what,value,sec] of plan) {
    set(s,what,value);
    if (run(sec,what==="cloud" ? () => toward(s,value) : what==="arrow" ? () => value*GUST : null)) return s;
  }
  return run(rest) ? s : null;
}
// Pojedyncze gesty, które plansza przyjmuje: co któryś krok zakresu i dokładnie nad tym, co stoi na scenie.
function gestures(level,every,...secs) {
  const s = atmosphere(level), spots = [s.sea,s.garden,s.shelter,PEAK];
  return Object.entries(RANGE).filter(([tool]) => works(s,tool)).flatMap(([tool,[lo,hi,n]]) => {
    const values = Array.from({length:Math.floor(n/every)+1},(_,i) => lo+(hi-lo)*i*every/n);
    if (tool==="sun" || tool==="wind") values.push(...spots);
    return values.flatMap(value => secs.map(sec => [tool==="wind" ? "cloud" : tool,tool==="temp" ? Math.round(value) : value,sec]));
  });
}
// Czy da się wygrać tyloma gestami, nie ruszając jednego pokrętła?
function solvable(level,count,without,plan = []) {
  if (plan.length && wins(level,plan)) return true;
  return plan.length<count && gestures(level,3,1,4,9).some(step => step[0]!==(without==="wind" ? "cloud" : without) && solvable(level,count,without,[...plan,step]));
}

export async function windFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  // Czas gry prowadzi zatrzymany zegar, a palec, trafianie i rysowanie są prawdziwe.
  async function open(size,state) {
    const ctx = await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    page.setDefaultTimeout(6000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      window.sounds = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) { window.sounds++; return start.apply(this,args); };
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/fabryka-pogody/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const run = async sec => { for (let i=0;i<Math.round(sec*10);i++) await page.clock.fastForward(100); };
    const look = () => page.evaluate(() => {
      const r = canvas.getBoundingClientRect(), base = windY+Math.max(51,H*.205);
      const high = base-Math.max(0,base-windY-44)*relief(world,world.x)/2.4;
      return {left:r.left, top:r.top, W, H, sunY, windY, level:world.level, x:world.x, sun:world.sun, wind:world.wind, height:world.height,
        soil:world.soil, water:world.water, moves, mistakes, sounds, cloud:[r.left+world.x*W,r.top+high], peak:[r.left+PEAK*W,r.top+peakY(world.height)]};
    });
    async function tap(point) {
      await finger("touchStart",point);
      await finger("touchEnd");
    }
    async function move(from,to) {
      await finger("touchStart",from);
      for (let i=1;i<=6;i++) await finger("touchMove",[from[0]+(to[0]-from[0])*i/6,from[1]+(to[1]-from[1])*i/6]);
    }
    const done = () => events.levels.filter(l => l.success).length;
    // Jedna czynność dziecka. Chmurę i strzałkę trzyma przez podany czas albo do wygranej.
    async function act([what,value,sec]) {
      const s = await look(), before = done();
      if (what==="temp") await tap([s.left+s.W+28,s.top+await page.evaluate(t => tempY(t),value)]);
      if (what==="sun") await tap([s.left+value*s.W,s.top+s.sunY]);
      if (what==="peak") {
        await move(s.peak,[s.peak[0],s.top+await page.evaluate(h => peakY(h),value)]);
        await finger("touchEnd");
      }
      if (what==="cloud") await move(s.cloud,[s.left+value*s.W,s.cloud[1]]);
      if (what==="arrow") await move([s.left+s.W/2,s.top+s.windY],[s.left+s.W/2+value*(s.W/2-30),s.top+s.windY]);
      for (let t=0; t<sec && done()===before; t+=.1) await run(.1);
      if (what==="cloud" || what==="arrow") await finger("touchEnd");
    }
    const pixels = (x,y,w,h) => page.evaluate(([x,y,w,h]) => {
      const r = canvas.getBoundingClientRect();
      return Array.from(ctx.getImageData(x-r.left,y-r.top,w,h).data);
    },[x,y,w,h].map(Math.round));
    // Ile punktów ma barwę obręczy, w kwadracie wokół podanego miejsca.
    async function ring([x,y],reach) {
      const data = await pixels(x-reach,y-reach,2*reach,2*reach);
      let n = 0;
      for (let i=0;i<data.length;i+=4) n += RING.every((v,k) => Math.abs(data[i+k]-v)<=2);
      return n;
    }
    const clean = () => {
      const errors = [...events.pageErrors,...events.consoleErrors,...events.missingAssets];
      assert(!errors.length,errors.join(", "));
    };
    // Kolejne czynności, dopóki plansza nie jest wygrana. Potem jeszcze chwila na skutek ostatniej.
    async function play(plan) {
      const before = done();
      for (const step of plan) if (done()===before) await act(step);
      for (let t=0; t<4 && done()===before; t+=.5) await run(.5);
      return done()>before;
    }
    const says = key => page.evaluate(key => LINES[lang][key],key);
    return {page,events,stateBox,finger,run,look,tap,move,act,play,says,pixels,ring,clean,close:() => ctx.close()};
  }
  assert(CHAPTERS && PATH,"Plansze nie są podzielone na rozdziały, więc na każdej uczy się czego innego");
  const others = list => PATH.filter(id => !list.includes(id));
  const place = id => PATH.indexOf(id)+1+"/"+PATH.length;

  // Pierwszy odruch na planszy 3: chwycić chmurę i pociągnąć ją nad kwiaty.
  async function firstGrab() {
    const g = await open([411,840],{level:3,done:others([3,4])});
    try {
      await g.run(.3);
      const s = await g.look(), heard = g.events.speaks.length;
      assert(await g.ring(s.cloud,90)>100,"Wokół chmury, której dziecko jeszcze nie złapało, nie ma obręczy");
      await g.move(s.cloud,[s.left+.565*s.W,s.cloud[1]]);
      await g.run(.5);
      const led = await g.look();
      assert(led.x>s.x+.05,"Chmura nie idzie za palcem");
      assert(led.wind>0 && led.wind<=GUST,"Wiatr spod palca ma siłę "+led.wind);
      assert(await g.ring(led.cloud,90)<10,"Złapana chmura nadal ma obręcz");
      for (let t=0; t<8 && !g.events.levels.length; t+=.1) await g.run(.1);
      const result = g.events.levels[0];
      assert(result?.success,"Kwiaty są podlane, a wygranej nie ma, dopóki palec trzyma chmurę");
      assert(result.moves===1 && !result.mistakes && g.events.speaks.length===heard+1,"Jedno pociągnięcie to jeden ruch i jedno zdanie: "+JSON.stringify(result));
      await g.finger("touchEnd");
      const after = await g.look();
      assert(after.wind===0 && after.moves===1,"Po puszczeniu chmury wiatr wieje dalej albo ruch liczy się dwa razy");
      await goNext(g.page,"#btnNext");
      await g.run(.3);
      const next = await g.look();
      assert(next.level===4 && await g.ring(next.cloud,90)<10,"Obręcz wróciła, choć dziecko umie już złapać chmurę");
      g.clean();
    } finally { await g.close(); }
  }

  // Wieje, dopóki palec trzyma strzałkę albo chmurę. Smugi suną po niebie, a po puszczeniu chmura stoi.
  async function letGo() {
    const g = await open([411,840],{level:4,done:others([4])});
    try {
      await g.run(.3);
      const s = await g.look(), sky = [s.left+20,s.cloud[1]-40,90,80];
      const calm = await g.pixels(...sky);
      await g.move([s.left+s.W/2,s.top+s.windY],[s.left+30,s.top+s.windY]);
      await g.run(1);
      const blown = await g.look();
      assert(Math.abs(blown.wind+GUST)<.02 && blown.x<s.x-.15,"Strzałka na końcu toru ma dawać wiatr "+GUST+", jest "+blown.wind);
      const windy = await g.pixels(...sky);
      assert(windy.filter((v,i) => Math.abs(v-calm[i])>24).length>60,"Wiatr nie zostawia na niebie smug");
      await g.finger("touchEnd");
      const left = await g.look();
      assert(left.wind===0,"Po puszczeniu strzałki wiatr wieje dalej: "+left.wind);
      await g.run(1);
      const rest = await g.look();
      assert(rest.x===left.x && !rest.mistakes && rest.moves===1,"Chmura po puszczeniu strzałki nie stoi");
      await g.move(rest.cloud,[s.left+.28*s.W,rest.cloud[1]]);
      await g.run(.4);
      await g.finger("touchEnd");
      const halfway = await g.look();
      assert(halfway.x<rest.x-.05 && halfway.x>.4 && halfway.wind===0,"Chmura puszczona w pół drogi nadal ma wiatr "+halfway.wind);
      await g.run(1);
      assert((await g.look()).x===halfway.x,"Chmura puszczona w pół drogi płynie dalej");
      g.clean();
    } finally { await g.close(); }
  }

  // Zapas na puszczenie palca: ta sama plansza wygrywa po krótkim trzymaniu i po co najmniej 2 s dłuższym.
  async function margin(level,short) {
    const g = await open([360,740],{level,done:others([level])});
    try {
      const flowers = level===3 ? .565 : .28, side = Math.sign(flowers-(level===3 ? .15 : .85));
      for (const plan of [["cloud",flowers],["arrow",side]]) for (const sec of [short,short+2.2]) {
        const before = g.events.levels.filter(l => l.success).length;
        await g.act([...plan,sec]);
        for (let t=0; t<6 && g.events.levels.filter(l => l.success).length===before; t+=.5) await g.run(.5);
        assert(g.events.levels.filter(l => l.success).length>before,"Plansza "+level+", "+plan[0]+" trzymana "+sec+" s nie wygrywa");
        await g.page.tap("#btnReset");
      }
      assert(!g.events.levels.some(l => l.mistakes),"Zbyt długie trzymanie to na planszy "+level+" błąd");
      g.clean();
    } finally { await g.close(); }
  }

  // Na 6 i 7 chmura stoi już, gdzie trzeba, więc obręcz do niej nie zaprasza. Ciepłą widać blado, ale widać.
  // Sam chłód z planszy 2 to za mało na śnieg. Dopiero wyższy szczyt daje mróz na górze.
  async function snow(level) {
    const g = await open([411,840],{level,done:others([level])});
    try {
      await g.run(.3);
      const s = await g.look(), [x,y] = s.cloud;
      const [cloud,sky] = [await g.pixels(x,y-22,1,24),await g.pixels(x+(level===6 ? 90 : -90),y-22,1,24)];
      assert(cloud.every((v,i) => i%4 || Math.abs(v-sky[i])>8),"Plansza "+level+": na starcie nie widać chmury");
      assert(await g.ring(s.cloud,90)<10,"Plansza "+level+": obręcz zaprasza do ruszenia chmury, która stoi dobrze");
      if (level===7) {
        assert(await g.ring(s.peak,32)>40,"Na 7 góra rusza się pierwszy raz, a nic do niej nie zaprasza");
        await g.page.tap("#btnHint");
        await g.run(.2);
        assert(await g.ring(s.peak,32)>40 && await g.ring(s.cloud,90)<10,"Pierwsza podpowiedź na 7 nie wskazuje samego szczytu");
      }
      await g.act(["temp",7,12]);
      assert(!g.events.levels.length,"Plansza "+level+": sam chłód 7 °C wygrywa bez ruszania szczytu");
      if (level===7) {
        // Chmura zdążyła się wypadać. Wyższy szczyt już nie pomoże, więc żarówka odsyła do nowej.
        await g.page.tap("#btnHint");
        assert(g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.pl.reset),"Podpowiedź na 7 nie widzi, że chmura jest już za mała");
        await g.page.tap("#btnReset");
      }
      await g.act(["peak",2,.5]);
      if (level===7) assert(await g.ring((await g.look()).peak,32)<10,"Obręcz nadal zaprasza do wysokiego szczytu");
      await g.act(["temp",7,10]);
      assert(g.events.levels.at(-1)?.success,"Plansza "+level+": wyższy szczyt nie daje śniegu");
      g.clean();
    } finally { await g.close(); }
  }

  // Dotknięcie czegoś, czego nie da się chwycić: obraz inny niż w bliźniaczej, nietkniętej grze, dźwięk i żadnego błędu.
  async function answers(level,places) {
    const state = {level,done:others([level])}, [g,twin] = await Promise.all([open([411,840],state),open([411,840],state)]);
    try {
      const both = step => Promise.all([step(g),step(twin)]);
      await both(x => x.run(2.5));
      for (const [name,place] of places) {
        const s = await g.look(), at = place(s), area = [at[0]-30,at[1]-30,60,60];
        const [a,b] = await both(x => x.pixels(...area));
        assert(a.every((v,i) => v===b[i]),"Bliźniacze gry pokazują co innego jeszcze przed dotknięciem");
        await g.tap(at);
        await both(x => x.run(.2));
        const [touched,quiet] = await both(x => x.pixels(...area));
        const changed = touched.filter((v,i) => Math.abs(v-quiet[i])>16).length;
        assert(changed>80,"Plansza "+level+", "+name+": dotknięcie niczego nie zmienia ("+changed+")");
        const now = await g.look();
        assert(now.sounds>s.sounds,"Plansza "+level+", "+name+": dotknięcie milczy");
        assert(!now.moves && !now.mistakes && !g.events.levels.length,"Plansza "+level+", "+name+": samo dotknięcie liczy się jako ruch albo błąd");
        await both(x => x.run(1));
      }
      g.clean();
    } finally { await Promise.all([g.close(),twin.close()]); }
  }
  const lake = s => [s.left+s.W*.17,s.top+s.H*.88], meadow = s => [s.left+s.W*.8,s.top+s.H*.9];

  // Przerwany gest cofa chmurę i ucisza wiatr. Obrót ekranu też.
  async function interrupted() {
    const g = await open([411,840],{level:3,done:others([3])});
    try {
      const s = await g.look();
      for (const stop of [() => g.finger("touchCancel"),() => g.page.evaluate(() => window.dispatchEvent(new Event("blur"))),
        () => g.page.setViewportSize({width:840,height:385})]) {
        const {cloud,left,W} = await g.look();
        await g.move(cloud,[left+.8*W,cloud[1]]);
        await g.run(.8);
        assert((await g.look()).x>s.x+.1,"Chmura nie ruszyła przed przerwaniem gestu");
        await stop();
        await g.run(.3);
        const now = await g.look();
        assert(now.x===s.x && now.wind===0 && !now.moves,"Przerwany gest zostawił chmurę albo wiatr: "+JSON.stringify([now.x,now.wind,now.moves]));
        await g.finger("touchEnd").catch(() => {});
      }
      g.clean();
    } finally { await g.close(); }
  }

  // Chmura nad najwyższym szczytem: w pionie jej czubek wchodzi na tor strzałki, w poziomie prawie zasłania uchwyt szczytu.
  async function crowded() {
    for (const [size,dx,dy] of [[[411,840],60,-30],[[840,385],0,-14]]) {
      const g = await open(size,{level:8,done:others([8])});
      try {
        await g.act(["temp",30,0]);
        await g.act(["cloud",.645,5]);
        let s = await g.look();
        assert(Math.abs(s.x-.645)<.02 && s.height===2.4,"Chmura nie stanęła nad szczytem");
        const y = s.cloud[1]+dy;
        await g.move([s.cloud[0]+dx,y],[s.left+.8*s.W,y]);
        await g.run(1);
        await g.finger("touchEnd");
        const led = await g.look();
        assert(led.x>.75 && led.x<.82 && led.height===2.4,size.join("×")+": dotknięcie brzegu chmury nad szczytem nie złapało chmury");
        await g.act(["cloud",.645,2]);
        s = await g.look();
        await g.act(["peak",1,.3]);
        const low = await g.look();
        assert(low.height===1 && Math.abs(low.x-s.x)<.01,size.join("×")+": uchwyt szczytu pod chmurą nie działa");
        g.clean();
      } finally { await g.close(); }
    }
  }

  // Zapis sprzed rozdziałów otwiera pierwszą brakującą planszę. Zaliczenia i zużyte żarówki zostają, a wybrać można każdą.
  async function oldSave() {
    const old = {courseSig:"15:b3p4g0",hints:{3:2,4:2},hintsAtWin:{3:2,4:2},level:5,lang:"pl",done:[1,2,3,4]};
    const g = await open([411,840],old);
    try {
      assert((await g.look()).level===PATH[0] && await g.page.textContent("#btnLevels")===place(PATH[0]),"Stary zapis otworzył planszę "+(await g.look()).level);
      await g.page.tap("#btnLevels");
      const tiles = await g.page.locator("#pickerGrid .chapter button").evaluateAll(list => list.map(b => ({done:b.classList.contains("done"),open:!b.disabled})));
      assert(PATH.filter((id,i) => tiles[i].done).sort((a,b) => a-b).join()===old.done.join(),"Stary zapis zgubił zaliczone plansze albo pokazuje je przy złych numerach");
      assert(tiles.length===PATH.length && tiles.every(tile => tile.open),"Stary zapis zamknął plansze, na których dziecko już było");
      await g.page.locator("#pickerGrid button").nth(PATH.indexOf(3)).tap();
      assert((await g.look()).level===3 && await g.page.textContent("#btnHint")==="💡0","Zużyte podpowiedzi wróciły");
      assert(await g.play(PLANS[3]) && !g.events.levels.at(-1).hints,"Powtórka planszy 3 nie wygrała samodzielnie");
      const now = JSON.parse(g.stateBox.raw);
      assert(JSON.stringify({...now,courseSig:old.courseSig,level:old.level})===JSON.stringify(old),"Zapis zmienił kształt: "+g.stateBox.raw);
      await goNext(g.page,"#btnNext");
      assert((await g.look()).level===21,"Dalej po planszy 3 omija zaliczoną 4 i prowadzi do brakującej, a jest "+(await g.look()).level);
      g.clean();
    } finally { await g.close(); }
  }

  // Żarówka na planszy 3 pokazuje chmurę temu, kto już umie ją złapać, ale jej nie rusza.
  async function bulb() {
    const g = await open([411,840],{level:3,done:others([3])});
    try {
      await g.act(["cloud",.25,1]);
      const s = await g.look();
      assert(await g.ring(s.cloud,90)<10,"Obręcz została po złapaniu chmury");
      await g.page.tap("#btnHint");
      await g.run(.2);
      assert(await g.ring(s.cloud,90)>100 && g.events.speaks.at(-1).text===await g.page.evaluate(() => LINES.pl.hWind),"Podpowiedź na planszy 3 nie wskazuje chmury");
      assert((await g.look()).x===s.x,"Podpowiedź sama ruszyła chmurę");
      g.clean();
    } finally { await g.close(); }
  }

  // Zanim dziecko czegoś dotknie, pogoda trwa, ale niczego nie ubywa: przy padającym deszczu można się namyślać.
  async function patience() {
    const g = await open([411,840],{level:22,done:others([22])});
    try {
      const before = await g.look(), heard = g.events.speaks.length;
      await g.run(30);
      const after = await g.look();
      assert(after.soil===before.soil && after.water===before.water && !after.mistakes && !g.events.levels.length && g.events.speaks.length===heard,
        "Plansza 22 zmienia się, choć nikt jej nie dotknął: "+JSON.stringify(after));
      assert(await g.play(PLANS[22]),"Plansza 22 nie wygrywa po namyśle");
      g.clean();
    } finally { await g.close(); }
  }

  // Tu pomoże już tylko nowa próba: lektor o niej mówi, a ↺ mruga, dopóki dziecko go nie dotknie.
  async function deadEnd(level,plan,line) {
    const g = await open([411,840],{level,done:others([level])}), calls = () => g.page.locator("#btnReset.call").count();
    try {
      for (const step of plan) await g.act(step);
      await g.run(.3);
      assert(!g.events.levels.length && (await g.look()).mistakes===1 && await calls()===1,"Plansza "+level+": ↺ nie mruga, choć tej próby nie da się wygrać");
      assert(g.events.speaks.at(-1).text===await g.says(line),"Plansza "+level+": lektor mówi "+g.events.speaks.at(-1).text);
      await g.page.tap("#btnReset");
      assert(!await calls() && await g.play(PLANS[level]),"Plansza "+level+" nie wygrywa po ↺");
      g.clean();
    } finally { await g.close(); }
  }

  // Każda plansza ma zdanie celu i pochwały w obu językach. Żarówka odsyła tylko do tego, czym na planszy da się ruszać,
  // i nie dolewa wody do kałuży, a „teraz łąka po lewej” pada tylko tam, gdzie łąka jest po lewej.
  async function sentences() {
    const g = await open([411,840],{});
    try {
      const wrong = await g.page.evaluate(({RANGE,path,asks}) => {
        const wrong = new Set(), rnd = i => { const v = Math.sin(i*12.9898+4.1)*43758.5453; return v-Math.floor(v); };
        const missing = key => ["pl","en"].some(l => !LINES[l][key]);
        for (const id of path) {
          const {task,cheer} = BOARDS[id];
          if (missing(task || "m"+id+"_intro") || missing(cheer || "win"+id)) wrong.add(id+": brak zdania");
          for (let game=0;game<12;game++) {
            world = atmosphere(id);
            const tools = Object.keys(RANGE).filter(tool => works(world,tool));
            for (let n=0;n<4;n++) {
              const i = id*100+game*10+n, tool = tools[Math.floor(rnd(i)*tools.length)], [lo,hi] = RANGE[tool], value = lo+(hi-lo)*rnd(i+.5);
              if (tool!=="wind") world[{sun:"sun",temp:"temp",peak:"height"}[tool]] = value;
              for (let t=0;t<240 && world.settled<=.4;t++) {
                world.wind = tool==="wind" ? toward(world,value) : 0;
                advance(world);
                if (world.settled) continue; // cel już spełniony, za chwilę wygrana
                const key = advice(), about = asks[key], told = news();
                if (missing(key) || about && !works(world,about)) wrong.add(id+": "+key);
                if (key==="hCool" && world.soil>=3.6) wrong.add(id+": przy kałuży "+key);
                if (told && missing(told) || told==="west" && world.shelter>world.garden) wrong.add(id+": "+told);
              }
            }
          }
        }
        return [...wrong];
      },{RANGE,path:PATH,asks:{hSea:"sun",hGentle:"sun",hDry:"sun",hMelt:"sun",hShade:"sun",hWind:"wind",hLeft:"wind",hCross:"wind",relief:"peak",hHigh:"peak",hLow:"peak",
        temp:"temp",hCool:"temp",hBit:"temp",hStop:"temp",hSnow:"temp",hBoth:"temp",hFreeze:"temp"}});
      assert(!wrong.length,"Zdania na planszach: "+wrong.join(", "));
    } finally { await g.close(); }
  }

  // Lista plansz: rozdział w wierszu, każdy kafelek pod palcem i na wierzchu, nic pod ⬅.
  async function list(size) {
    const g = await open(size,{done:others([PATH.at(-1)])}), where = size.join("×");
    try {
      await g.page.tap("#btnLevels");
      const {rows,tiles,below} = await g.page.evaluate(() => {
        const box = b => {
          b.scrollIntoView({block:"nearest"});
          const r = b.getBoundingClientRect();
          return {text:b.textContent, fits:r.width>=44 && r.height>=44 && r.right<=innerWidth && r.bottom<=innerHeight && (r.x>=68 || r.y>=56),
            top:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b};
        };
        return {rows:[...document.querySelectorAll(".chapter")].map(row => row.childElementCount), tiles:[...document.querySelectorAll("#pickerGrid button")].map(box), below:[$("btnFree"),$("btnClose")].map(box)};
      });
      assert(rows.join()===CHAPTERS.map(([,boards]) => boards.length).join() && tiles.length===PATH.length,where+": lista ma wiersze "+rows);
      const bad = [...tiles,...below].filter(tile => !tile.fits || !tile.top);
      assert(!bad.length,where+": nie da się trafić w "+bad.map(tile => tile.text));
      await g.page.locator("#pickerGrid button").nth(11).tap();
      assert((await g.look()).level===PATH[11] && await g.page.textContent("#btnLevels")===place(PATH[11]),where+": dwunasty kafelek otwiera planszę "+(await g.look()).level);
      await g.page.tap("#btnLevels");
      await g.page.tap("#btnFree");
      assert((await g.look()).level===16 && await g.page.textContent("#btnLevels")==="🛠️",where+": z listy nie da się wejść do swobodnej zabawy");
      g.clean();
    } finally { await g.close(); }
  }

  // Odcinek trasy prawdziwym dotykiem. Reszta jest zaliczona, więc ostatnia wygrana kończy całą trasę.
  async function route(size,lang,from,to) {
    const boards = PATH.slice(from-1,to), g = await open(size,{level:boards[0],lang,done:others(boards)});
    try {
      for (const id of boards) {
        const {level,step,scored,practice} = JSON.parse(g.events.actions.findLast(a => a.action==="level_start").detail);
        assert(level===id && step===PATH.indexOf(id)+1 && scored!==practice && await g.page.textContent("#btnLevels")===place(id),
          "Na miejscu "+place(id)+" stoi plansza "+level+" z krokiem "+step);
        const before = g.events.levels.length, won = await g.play(PLANS[id]), result = g.events.levels.at(-1);
        assert(won && g.events.levels.length===before+1 && result.level===id && !result.mistakes,
          "Plansza "+id+" nie wygrywa znanym rozwiązaniem: "+JSON.stringify([result,await g.look()]));
        if (id!==boards.at(-1)) await goNext(g.page,"#btnNext");
      }
      assert(g.events.progress.at(-1).done && g.events.progress.at(-1).score===PATH.length,"Ostatnia brakująca plansza nie kończy trasy");
      g.clean();
    } finally { await g.close(); }
  }

  // Trasa: stare numery zostają, w rozdziale dochodzi jedna rzecz, a pokrętło nie pojawia się, zanim dziecko je pozna.
  async function curve() {
    assert(new Set(PATH).size===PATH.length && [...PATH].sort((a,b) => a-b).join()===Object.keys(BOARDS).filter(id => id!=="16").join(),
      "Na trasie brakuje planszy, jakaś jest dwa razy albo swobodna zabawa (16) trafiła na trasę: "+PATH);
    // Nowość najpierw działa sama. Finał nie uczy niczego nowego.
    const busy = CHAPTERS.slice(0,-1).map(([,boards]) => boards[0]).filter(id => !BOARDS[id].practice || Object.keys(TOOLS).filter(tool => works(atmosphere(id),tool)).length>1);
    assert(!busy.length,"Rozdział zaczyna się od planszy, która jest oceniana albo ma kilka pokręteł naraz: "+busy);
    const known = {};
    // Czego trzeba: pokrętła, bez którego nie ma tak krótkiego rozwiązania, i tego, o co w chwili wygranej pyta sam cel gry.
    // Pokrętła sprawdzamy do trzeciej planszy, dalej dziecko już je zna.
    const uses = id => {
      const won = wins(id,PLANS[id]), spoils = change => !goal({...won,...change});
      assert(won,"Znane rozwiązanie planszy "+id+" już nie działa");
      const tools = Object.keys(TOOLS).filter(tool => works(won,tool)), vital = tools.filter(tool => !(known[tool]>2) && !solvable(id,PLANS[id].length,tool));
      for (const tool of vital) known[tool] = (known[tool] || 0)+1;
      const early = tools.filter(tool => !known[tool]);
      assert(!early.length,"Na planszy "+id+" można ruszać tym, czego dziecko jeszcze nie zna: "+early.map(tool => TOOLS[tool]));
      return [...vital.map(tool => TOOLS[tool]), spoils({drift:1}) && "zatrzymany deszcz", spoils({snow:0,packed:false}) && "śnieg",
        spoils({snow:0}) && spoils({soil:0}) && "deszcz i śnieg", spoils({pond:0,returned:0}) && "odwilż", spoils({fire:1}) && "pożar",
        (won.plants==="greenhouse" || spoils({hail:false})) && "grad", spoils({other:0}) && "dwa brzegi", won.height>0 && won.x>PEAK+.1 && "za górę"];
    };
    // Śnieg wraca na każdej planszy ze szczytem, a szczyt na 28 i 7. Na 6 dziecko samo wybiera, czy podnosi górę.
    gentleCurve(assert,"fabryka",CHAPTERS.map(([,boards]) => boards),{uses,effort:id => PLANS[id].length,fewer:{"śnieg":2,"szczyt":2}});
  }

  // Zgadywanie. Plansza, na której wystarczy jeden gest, to ćwiczenie. Na ocenianych przegrywa też gracz, który daje wszystko na maksa albo losuje.
  async function guessing() {
    let practice = 0;
    for (const id of PATH) {
      const s = atmosphere(id), single = [...gestures(id,1,9),...works(s,"wind") ? [["arrow",1,6],["arrow",-1,6]] : []], lazy = single.filter(step => wins(id,[step]));
      assert(!lazy.length===!s.practice,"Plansza "+id+(s.practice ? " jest ćwiczeniem, a nie wygrywa jej żaden pojedynczy gest" : " ulega jednemu gestowi: "+JSON.stringify(lazy)));
      if (s.practice) { practice++; continue; }
      for (const temp of [32,-10]) for (const sun of [.09,.91]) for (const way of [["cloud",.98,6],["cloud",.02,6],["arrow",1,6]]) for (const peak of [.1,2.4]) {
        const all = [["sun",sun,1],["peak",peak,.5],["temp",temp,2],way].filter(([what]) => works(s,what==="cloud" || what==="arrow" ? "wind" : what));
        for (const plan of [all,all.toReversed()]) assert(!wins(id,plan),"Plansza "+id+" ulega skrajnym ustawieniom: "+JSON.stringify(plan));
      }
      let seed = id*7919, lucky = 0;
      const random = () => (seed = seed*48271%2147483647)/2147483647;
      const tools = Object.keys(RANGE).filter(tool => works(s,tool));
      const gesture = () => {
        const tool = tools[Math.floor(random()*tools.length)], [lo,hi] = RANGE[tool], value = lo+(hi-lo)*random();
        return [tool==="wind" ? "cloud" : tool,tool==="temp" ? Math.round(value) : value,.5+4*random()];
      };
      for (let i=0;i<200;i++) lucky += !!wins(id,[gesture(),gesture(),gesture()]);
      assert(lucky<(id>15 ? 35 : 15),"Losowe gesty wygrywają planszę "+id+" "+lucky+" razy na 200");
    }
    assert(practice<PATH.length/2,"Ślepy gracz przechodzi "+practice+" z "+PATH.length+" plansz, czyli połowę trasy");
    // Na 6 sam mróz jest poprawną odpowiedzią, ale nic innego pojedynczo nie wystarcza.
    assert(!gestures(6,1,9).some(([what,value,sec]) => (what!=="temp" || value>1) && wins(6,[[what,value,sec]])),"Plansza 6 ulega czemuś innemu niż mróz");
    for (const id of [6,7]) for (const sun of [atmosphere(id).sun,.15]) for (let temp=4;temp<=10;temp++) {
      assert(!wins(id,[["sun",sun,0],["temp",temp,30]]),"Plansza "+id+": sam chłód "+temp+" °C wygrywa");
    }
  }

  const portrait = [411,840], narrow = [360,740], landscape = [840,385];
  const parts = [
    ["krzywa",curve], ["zgadywanie",guessing], // liczą bez przeglądarki, więc idą przed nią
    ["pierwsze złapanie",firstGrab], ["puszczenie",letGo], ["zapas na 3",() => margin(3,1.8)], ["zapas na 4",() => margin(4,2.4)],
    ["śnieg na 6",() => snow(6)], ["śnieg na 7",() => snow(7)],
    ["dotknięcia na 1",() => answers(1,[["jezioro",lake],["łąka",meadow]])],
    ["dotknięcia na 2",() => answers(2,[["chmura",s => s.cloud],["jezioro",lake],["wzgórze",s => [s.left+s.W*.4,s.top+s.H*.68]]])],
    ["dotknięcia na 8",() => answers(8,[["góra",s => [s.left+s.W*.65,s.top+s.H*.68]],["jezioro",lake]])],
    ["dotknięcia na 22",() => answers(22,[["nieruchome słońce",s => [s.left+s.W*s.sun,s.top+s.sunY]],["nieruchoma chmura",s => s.cloud]])],
    ["przerwany gest",interrupted], ["chmura nad szczytem",crowded], ["stary zapis",oldSave], ["żarówka",bulb], ["namysł",patience], ["zdania",sentences],
    ["wyczerpana chmura",() => deadEnd(19,[["temp",-8,14],["temp",8,1]],"reset")], ["pęknięte szkło",() => deadEnd(38,[["temp",0,.5],["cloud",.565,4]],"storm")],
    ...[portrait,narrow,landscape].map(size => ["lista "+size.join("×"),() => list(size)]),
    ...[[1,10,portrait,"pl"],[11,18,landscape,"en"],[19,26,narrow,"pl"],[27,32,portrait,"en"],[33,36,narrow,"pl"],[37,41,landscape,"pl"]]
      .map(([from,to,size,lang]) => ["plansze "+from+"–"+to,() => route(size,lang,from,to)])
  ];
  assert(parts.at(-1)[0].endsWith("–"+PATH.length),"Dopisz nowe plansze do przejścia dotykiem: trasa ma ich "+PATH.length);
  const wrong = [], queue = [...parts];
  await Promise.all(Array.from({length:4}, async () => {
    for (let part; (part = queue.shift());) {
      await part[1]().catch(error => wrong.push(part[0]+": "+String(error.message).split("\n")[0]));
    }
  }));
  assert(!wrong.length,"\n    "+wrong.join("\n    "));
  return parts.length+" części: "+PATH.length+" plansz dotykiem, łagodna krzywa, wiatr tylko spod palca";
}
