// Waga: po „Sprawdź!” widać i słychać, o ile się nie zgadza, a wcześniej nic tego nie zdradza.
// Port: moneta puszczona gdziekolwiek poza szufladą ląduje na tacy.
const SCALE = "waga-z-klockami", PORT = "port-przedsiebiorcy";
const LIGHT = "Za lekko.", HEAVY = "Za ciężko.";

// Odczyt z obrazu, nie ze zmiennych gry: na której kresce stoi wskazówka i ile pustych kółek jest na szalach.
function see() {
  const {width:w, height:h} = board, k = w/board.clientWidth;
  const {data} = board.getContext("2d").getImageData(0,0,w,h);
  const at = (x,y) => 4*(Math.round(y)*w+Math.round(x)), dark = i => data[i]+data[i+1]+data[i+2]<420;
  const cx = w/2, cy = pivotY*k, r = Math.min(H*.20,W*.18)*k;
  // Kreski na obwodzie tarczy. Dalej w bok jest już belka. Czubek wskazówki bywa liczony jak kreska,
  // więc odstęp wynika ze skrajnych: od -9 do 9 jest osiemnaście odstępów.
  const marks = [];
  for (let a=-1.21, last=-9; a<1.21; a+=.004) {
    if (!dark(at(cx+Math.sin(a)*r*.85,cy-Math.cos(a)*r*.85))) continue;
    if (a-last<.02) marks.at(-1).push(a);
    else marks.push([a]);
    last = a;
  }
  const angles = marks.map(m => (m[0]+m.at(-1))/2), step = (angles.at(-1)-angles[0])/18;
  let dx = 0, dy = 0;
  for (let y=Math.ceil(cy-r*.84); y<cy; y++) for (let x=Math.ceil(cx-r*.84); x<cx+r*.84; x++) {
    const d = Math.hypot(x-cx,y-cy), i = 4*(y*w+x);
    if (data[i]>155 && data[i+1]<75 && d>r*.4 && d<r*.84) { dx += (x-cx)/d; dy += (cy-y)/d; }
  }
  // Puste kółko to osobny jasny pierścień z ciemnym środkiem.
  const cream = new Uint8Array(w*h), rings = [], stack = [];
  for (let y=1; y<h-1; y++) for (let x=1; x<w-1; x++) {
    const p = y*w+x, i = 4*p;
    cream[p] = data[i]>240 && data[i+1]>232 && data[i+2]>205 && Math.hypot(x-cx,y-cy)>r*1.2;
  }
  for (let start=0; start<cream.length; start++) {
    if (!cream[start]) continue;
    let left = w, right = 0, top = h, bottom = 0;
    cream[start] = 0;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop(), x = p%w, y = (p-x)/w;
      left = Math.min(left,x); right = Math.max(right,x); top = Math.min(top,y); bottom = Math.max(bottom,y);
      for (const q of [p-w-1,p-w,p-w+1,p-1,p+1,p+w-1,p+w,p+w+1]) if (cream[q]) { cream[q] = 0; stack.push(q); }
    }
    const size = (right-left+1)/k, x = (left+right)/2, y = (top+bottom)/2;
    if (size>=8 && size<40 && Math.abs(right-left-bottom+top)<=2*k && dark(at(x,y))) rings.push({x:x/k,y:y/k,size});
  }
  return {marks:marks.length, needle:+(Math.atan2(dx,dy)/step).toFixed(2), rings,
    left:rings.filter(o => o.x<W/2).length, right:rings.filter(o => o.x>W/2).length};
}

export async function scalesFlow(browser, {attachKidsEnv, startGame, assert}) {
  async function open(id, state, size = {width:411,height:840}) {
    const ctx = await browser.newContext({viewport:size,deviceScaleFactor:id===SCALE ? 2 : 1,hasTouch:true,isMobile:true});
    const page = await ctx.newPage(), stateBox = {raw:JSON.stringify(state)};
    if (id===SCALE) await page.addInitScript(() => {
      // Płótno wagi w pamięci zamiast na karcie graficznej: ten sam rysunek, a tysiąc odczytów trwa sekundy, nie minutę.
      const {getContext} = HTMLCanvasElement.prototype, {start} = OscillatorNode.prototype;
      HTMLCanvasElement.prototype.getContext = function(kind) { return getContext.call(this,kind,{willReadFrequently:true}); };
      window.tones = 0;
      OscillatorNode.prototype.start = function(when) { tones++; return start.call(this,when); };
    });
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    async function carry(from, to, end = "touchEnd") {
      await finger("touchStart",from);
      for (let i=1; i<=5; i++) await finger("touchMove",[from[0]+(to[0]-from[0])*i/5,from[1]+(to[1]-from[1])*i/5]);
      await finger(end);
    }
    const said = text => events.speaks.concat(events.speakSeqs.flat()).filter(s => s.text===text).length;
    const saved = () => JSON.parse(stateBox.raw);
    return {page, events, carry, said, saved, close:() => ctx.close()};
  }
  const upright = {width:360,height:740}, lying = {width:840,height:385}, problems = [];
  const expect = (ok, text) => { if (!ok) problems.push(text); };

  // Tylko waga: kafelki leżą pod wartościami, bo taca jest potasowana.
  const settled = page => page.waitForFunction(() => angle===visualGoal && !velocity && swing.every(p => Math.abs(p.a)+Math.abs(p.v)<.0005));
  const tile = (page,n) => page.locator("#tray .tile:not(.used)",{has:page.locator(`canvas[data-value="${n}"]`)}).first();
  async function weigh(page) {
    await page.tap("#weighBtn");
    await settled(page);
    return page.evaluate(see);
  }
  const placed = page => page.evaluate(() => added());
  const opacity = page => page.evaluate(() => +getComputedStyle(document.querySelector("#tray .tile:not(.used)")).opacity);
  // Gdzie na ekranie leży klocek o wartości n (bez n: cokolwiek na tej szali). Po zmianie trzeba poczekać na narysowanie.
  const block = async (page, side, n) => (await page.waitForFunction(([side,n]) => {
    const hit = hits.find(h => h.side===side && (!n || added()[h.pos]===n)), b = board.getBoundingClientRect();
    return hit && [b.x+hit.x,b.y+hit.y];
  },[side,n])).jsonValue();
  const onBoard = async (page, {x,y}) => { const b = await page.locator("#board").boundingBox(); return [b.x+x,b.y+y]; };
  // Czy środek pustego kółka zapali się w ciągu kilku sekund.
  const lights = (page, {x,y}) => page.evaluate(([x,y]) => new Promise(done => {
    const k = board.width/W, end = performance.now()+4000;
    (function look() {
      if (board.getContext("2d").getImageData(Math.round(x*k),Math.round(y*k),1,1).data[2]>200) done(true);
      else if (performance.now()>end) done(false);
      else requestAnimationFrame(look);
    })();
  }),[x,y]);
  // Czy obraz szali zmienia się sam, bez dotykania. Belka stoi, resztkę kołysania szal gasimy, więc ruszać się mogą tylko klocki.
  // Robią to z przerwami po półtorej sekundy, więc patrzymy, aż się ruszą.
  const rocking = page => page.evaluate(async () => {
    const k = board.width/W, half = Math.floor(board.width/2);
    const shot = side => board.getContext("2d").getImageData(side<0 ? 0 : half,Math.round(pivotY*k*1.9),half,board.height-Math.round(pivotY*k*1.9)).data;
    for (const p of swing) p.a = p.v = 0;
    for (let i=0; i<2; i++) await new Promise(requestAnimationFrame);
    const moved = [0,0], first = [shot(-1),shot(1)];
    for (const end=performance.now()+2500; moved[1]<1000 && performance.now()<end;) {
      await new Promise(requestAnimationFrame);
      for (const [j,side] of [-1,1].entries()) {
        const now = shot(side);
        let n = 0;
        for (let p=0; p<now.length; p+=4) n += Math.abs(now[p]-first[j][p])>40;
        moved[j] = Math.max(moved[j],n);
      }
    }
    return moved;
  });

  // Plansza 5: 5 + 3, a na tacy 1, 4, 4, 6. Cała droga dotykiem.
  async function story() {
    const g = await open(SCALE,{manualLevel:5,variants:{5:1}}), {page} = g;
    const start = await page.evaluate(see);
    expect(start.marks===19 && start.needle<0 && !start.rings.length,"Przed próbą waga ma pokazywać tylko lżejszą stronę: "+JSON.stringify(start));
    for (const n of [4,1]) await tile(page,n).tap();
    expect(""+await placed(page)==="4,1","Dotknięte klocki powinny leżeć na szali, leżą: "+await placed(page));
    let now = await page.evaluate(see);
    expect(now.needle===start.needle && !now.rings.length && !g.said(LIGHT),"Przed „Sprawdź!” waga zdradza różnicę: "+JSON.stringify(now));

    now = await weigh(page);
    expect(Math.abs(now.needle+3)<.2,"5 + 3 i 4 + 1: wskazówka powinna stać na trzeciej kresce z lewej, stoi na "+now.needle);
    expect(now.right===3 && !now.left,"5 + 3 i 4 + 1: brakuje trzech, a pustych kółek jest "+now.right+" (na lewej szali "+now.left+")");
    expect(g.said(LIGHT)===1 && !g.said(HEAVY),"Po za lekkiej próbie lektor powinien raz powiedzieć „"+LIGHT+"”");
    const bright = await opacity(page), ring = now.rings[0] || {x:10,y:10};
    let tones = await page.evaluate(() => window.tones);
    const lit = lights(page,ring);
    await page.touchscreen.tap(...await onBoard(page,ring));
    expect(await lit && await page.evaluate(() => window.tones)>tones && ""+await placed(page)==="4,1","Dotknięte puste kółko powinno się zapalić i zabrzmieć, a klocki zostają");

    await tile(page,6).tap();
    await settled(page);
    now = await page.evaluate(see);
    expect(now.needle===start.needle && !now.rings.length,"Po dołożeniu klocka stara odpowiedź ma zniknąć: "+JSON.stringify(now));
    now = await weigh(page);
    expect(Math.abs(now.needle-3)<.2,"5 + 3 i 4 + 1 + 6: wskazówka powinna stać na trzeciej kresce z prawej, stoi na "+now.needle);
    expect(now.left===3 && !now.right,"5 + 3 i 4 + 1 + 6: na lżejszej, lewej szali powinny być trzy kółka, jest "+now.left+" (na prawej "+now.right+")");
    expect(g.said(HEAVY)===1 && g.said(LIGHT)===1,"Po za ciężkiej próbie lektor powinien raz powiedzieć „"+HEAVY+"”");
    const four = await tile(page,4).boundingBox();
    tones = await page.evaluate(() => window.tones);
    await g.carry([four.x+four.width/2,four.y+four.height/2],await onBoard(page,now.rings[0] || {x:90,y:300}));
    expect(await page.evaluate(() => window.tones)>tones && ""+await placed(page)==="4,1,6","Klocek upuszczony na kółkach z lewej powinien wrócić na tacę, ale nie w ciszy");
    const [left,right] = await rocking(page);
    expect(right>=1000 && !left,"Za ciężko: mają się kołysać klocki po prawej i tylko one, ruszyło się "+left+" i "+right+" punktów");
    await page.waitForTimeout(300);
    const pale = await opacity(page);
    expect(pale<bright-.2 && pale>.3,"Za ciężko: taca powinna przyblednąć, krycie "+pale+" zamiast "+bright);

    // Zdjęcie klocka dotknięciem, potem przeciągnięciem poza szalę.
    await page.touchscreen.tap(...await block(page,1,6));
    expect(""+await placed(page)==="4,1","Dotknięcie kołyszącego się klocka powinno go zdjąć");
    const [x,y] = await block(page,1,1);
    await g.carry([x,y],[x-60,y+230]);
    expect(""+await placed(page)==="4","Klocek ściągnięty palcem z szali powinien wrócić na tacę");
    await tile(page,4).tap();
    await page.tap("#weighBtn");
    await page.waitForSelector("#status.ok");
    await settled(page);
    now = await page.evaluate(see);
    expect(!now.rings.length && g.events.levels.length===1 && g.events.levels[0].success,"4 + 4 to 8: "+JSON.stringify([now,g.events.levels]));
    expect(!g.events.pageErrors.length,"Waga: "+g.events.pageErrors);
    await g.close();
  }

  // Ciasno: małe klocki stoją tuż obok jedenastu kółek. Policzenie wszystkich palcem niczego nie zdejmuje.
  async function crowded() {
    const g = await open(SCALE,{manualLevel:9,variants:{9:4}}), {page} = g; // 9 + 9 i 5, na tacy 1, 1, 2, 4, 8
    for (const n of [1,1]) await tile(page,n).tap();
    const {rings} = await weigh(page), tones = await page.evaluate(() => window.tones);
    for (const ring of rings) await page.touchscreen.tap(...await onBoard(page,ring));
    const heard = await page.evaluate(() => window.tones)-tones;
    expect(rings.length===11 && heard===11 && ""+await placed(page)==="1,1","Liczenie palcem "+rings.length+" kółek: dźwięków "+heard+", na szali zostało "+await placed(page));
    await page.touchscreen.tap(...await page.evaluate(() => {
      const h = hits.findLast(h => h.pos>=0), b = board.getBoundingClientRect();
      return [b.x+h.x+h.w/2-4,b.y+h.y-h.h/2+6];
    }));
    expect(""+await placed(page)==="1","Palec na rogu klocka obok kółek to nadal klocek, na szali zostało "+await placed(page));
    await g.close();
  }

  // Każdy zestaw klocków z plansz 4–10: tyle kółek i kresek, ile wynosi różnica. Każdy układ ekranu dostaje dwa z sześciu przykładów planszy.
  async function everySet() {
    const wrong = [];
    let sets = 0, smallest = 99;
    await Promise.all([undefined,upright,lying].map(async (size,first) => {
      const g = await open(SCALE,{manualLevel:4,variants:{}},size);
      const list = await g.page.evaluate(`(() => {
        const see = ${see}, list = [], still = () => { angle = visualGoal; velocity = 0; for (const p of swing) p.a = p.v = 0; draw(performance.now()); return see(); };
        for (let n=4; n<=10; n++) for (const k of [${first},${first+3}]) {
          state.variants[n] = k;
          start(n);
          const tiles = [...document.querySelectorAll("#tray .tile")], target = sum(task.left)-task.base, parked = still().needle;
          for (let mask=(1<<tiles.length)-1; mask; mask--) {
            const picked = tiles.filter((_,i) => mask>>i&1), values = picked.map(el => +el.firstChild.dataset.value), diff = sum(values)-target;
            if (!diff) continue;
            picked.forEach(el => el.click());
            const before = picked.length<tiles.length ? null : still();
            $("weighBtn").click();
            const {needle,left,right,rings} = still();
            list.push({name:"plansza "+n+": "+task.left.join(" + ")+" i "+[task.base || 0,...values].join(" + "), diff, needle, left, right,
              leak:before && (before.needle!==parked || before.rings.length>0), ring:Math.min(...rings.map(o => o.size))});
            $("resetBtn").click();
          }
        }
        return list;
      })()`);
      for (const {name,diff,needle,left,right,leak,ring} of list) {
        smallest = Math.min(smallest,ring);
        if (leak || Math.abs(needle-Math.max(-9,Math.min(9,diff)))>.2 || left!==Math.max(0,diff) || right!==Math.max(0,-diff)) {
          wrong.push(name+", różnica "+diff+": wskazówka "+needle+", kółka "+left+" i "+right+(leak ? ", widać przed sprawdzeniem" : ""));
        }
      }
      sets += list.length;
      expect(!g.events.pageErrors.length,"Waga: "+g.events.pageErrors);
      await g.close();
    }));
    expect(sets>1000 && !wrong.length,wrong.length+" z "+sets+" zestawów pokazuje złą różnicę, np. "+wrong[0]);
    expect(wrong.length || smallest>=10,"Najmniejsze kółko ma "+smallest+" px, za mało do policzenia");
    return sets;
  }

  // Plansze, na których waga rusza się sama: różnica od razu na tarczy, bez kółek.
  async function live() {
    let g = await open(SCALE,{manualLevel:1,variants:{1:3}}), {page} = g; // 3, a na tacy 1, 2, 1, 1
    await settled(page);
    let now = await page.evaluate(see);
    expect(Math.abs(now.needle+3)<.2 && !now.rings.length,"Plansza 1: 3 i pusta szala, wskazówka na "+now.needle+", kółek "+now.rings.length);
    await tile(page,1).tap();
    await settled(page);
    now = await page.evaluate(see);
    expect(Math.abs(now.needle+2)<.2 && !now.rings.length && !g.said(LIGHT),"Plansza 1: do trzech brakuje dwóch, wskazówka na "+now.needle);
    await tile(page,1).tap();
    await tile(page,2).tap();
    await settled(page);
    now = await page.evaluate(see);
    expect(Math.abs(now.needle-1)<.2 && !now.rings.length,"Plansza 1: o jeden za dużo, wskazówka na "+now.needle);
    expect(g.said(HEAVY)===1 && (await rocking(page))[1]>=1000,"Plansza 1: za ciężką szalę ma być słychać i widać");
    await g.close();

    g = await open(SCALE,{manualLevel:12,variants:{12:0}}); // skrzynka + 3 i 7
    page = g.page;
    for (const [side,mark] of [[-1,3],[1,2],[1,1]]) {
      await page.touchscreen.tap(...await block(page,side));
      await settled(page);
      now = await page.evaluate(see);
      expect(Math.abs(now.needle-mark)<.2 && !now.rings.length,"Skrzynka: różnica "+mark+", wskazówka na "+now.needle);
    }
    await g.close();
  }

  // Zapisy sprzed zmiany: plansza, zaliczenia, trzy przykłady i zużyte podpowiedzi zostają.
  async function oldSaves() {
    const old = {skill:6,curLevel:6,maxUnlocked:5,manualLevel:5,variants:{4:2,5:4},practiceWins:{4:0,5:2},hintsByLevel:{4:1,5:2},hintsAtWin:{4:1}};
    let g = await open(SCALE,old);
    let now = g.saved();
    expect(await g.page.textContent("#hints")==="0" && await g.page.evaluate(() => level)===5,"Stary zapis wagi zgubił planszę albo zużyte podpowiedzi");
    for (const key of ["skill","curLevel","maxUnlocked","manualLevel","practiceWins","hintsByLevel","hintsAtWin"]) {
      expect(JSON.stringify(now[key])===JSON.stringify(old[key]),"Stary zapis wagi zmienił "+key+": "+JSON.stringify(now[key]));
    }
    await g.close();
    const trade = {level:3,lang:"pl",done:[1,2],hints:{2:1,3:2},bank:2,port:[0,1,0]};
    g = await open(PORT,trade);
    now = g.saved();
    expect(await g.page.textContent("#btnHint")==="💡0" && /^3\//.test(await g.page.textContent("#btnLevels")),"Stary zapis portu zgubił planszę albo zużyte podpowiedzi");
    for (const key of Object.keys(trade)) expect(JSON.stringify(now[key])===JSON.stringify(trade[key]),"Stary zapis portu zmienił "+key+": "+JSON.stringify(now[key]));
    await g.close();
  }

  // Port: każda moneta puszczona na misiu, dymku, statku, tacy, przycisku i pasku ląduje na tacy.
  async function coins(level, size) {
    const g = await open(PORT,{hints:{}},size), {page} = g;
    await page.evaluate(n => begin(n),level);
    const [from,to] = await page.evaluate(() => {
      const {x,y} = canvas.getBoundingClientRect(), {w,h} = port;
      const middle = el => { const r = el.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]; };
      return [[...slots].map(middle),{
        miś:[x+w*.165,y+h-65*Math.min(w/365,h/350)],
        dymek:[x+w*.65,y+h*.8],
        statek:[x+boatBox.x+boatBox.w/2,y+boatBox.y+boatBox.h/2],
        taca:[x+desk.x+desk.w/2,y+(desk.y+drawer.y)/2],
        zapłać:middle($("confirm")),
        pasek:middle($("btnLevels")),
      }];
    });
    const lost = [];
    for (const [target,spot] of Object.entries(to)) for (const [i,value] of [1,2,5,10].entries()) {
      await g.carry(from[i],spot);
      const got = await page.evaluate(() => { const got = basket.map(i => VALUES[i]); if (got.length) $("undo").click(); return ""+got; });
      if (got!==""+value) lost.push(value+" zł → "+target);
    }
    expect(!lost.length,"Port, plansza "+level+": "+lost.length+" z 24 monet nie trafiło na tacę: "+lost.join(", "));
    for (const i of [0,1,2,3]) {
      await g.carry(from[i],to.miś,"touchCancel");
      await g.carry(from[i],from[(i+1)%4]);
    }
    expect(!await page.evaluate(() => basket.length),"Port: przerwany gest albo odłożenie do szuflady położyło monetę na tacy");
    expect(!g.events.levels.length && !g.events.pageErrors.length,"Port: samo przenoszenie monet nie jest zapłatą "+g.events.pageErrors);
    await g.close();
  }

  // Skrzynki na targu nadal wkłada się na barkę albo na planszę towarów, nie na misia.
  async function crates() {
    const g = await open(PORT,{hints:{}}), {page} = g;
    await page.evaluate(() => begin(9));
    const load = async spot => {
      const b = await page.locator("#slots button").first().boundingBox();
      await g.carry([b.x+b.width/2,b.y+b.height*.4],await page.evaluate(spot));
      return page.evaluate(() => cargo.length);
    };
    expect(await load(() => { const r = canvas.getBoundingClientRect(); return [r.x+port.w*.165,r.y+port.h-60]; })===0,"Skrzynka puszczona na misiu nie jest ładunkiem");
    expect(await load(() => { const r = canvas.getBoundingClientRect(); return [r.x+boatBox.x+boatBox.w/2,r.y+boatBox.y+boatBox.h/2]; })===1,"Skrzynka puszczona na barce powinna na niej zostać");
    await g.close();
  }

  // Najwyżej pięć stron naraz. Przerwana część nie zasłania tego, co znalazły pozostałe.
  const inTurn = async (...parts) => { for (const part of parts) await part().catch(error => problems.push(error.message.replace(/\s+/g," ").slice(0,700))); };
  let sets;
  await Promise.all([
    inTurn(async () => { sets = await everySet(); }),
    inTurn(story,crowded,live,oldSaves),
    inTurn(() => coins(1,upright),() => coins(8,lying),crates),
  ]);
  assert(!problems.length,"\n    "+problems.join("\n    "));
  return sets+" zestawów na wadze i 48 monet w porcie";
}
