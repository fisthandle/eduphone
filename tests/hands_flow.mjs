// Misje poza ekranem 25–40: „Ręka” (rysowanie, cięcie, lepienie, mierzenie) i „Razem” (zabawy we dwoje).
// Dziecko nie czyta: rysunek jest cały w kadrze, tekst cały na ekranie, a przy nożyczkach, ulicy i telefonie widać i słychać dorosłego.
// Zapis z czasów 24 misji otwiera się bez straty zaliczeń i zużytych pomysłów.
const SIZES = [[411,840],[360,740],[840,385]], PHONE = SIZES[0];
const ALL = Array.from({length:40},(_,i) => i+1), NEW = ALL.slice(24);
const save = (missionId,done,hints = {},lang = "pl") => ({raw:JSON.stringify({lang,missionId,courseSig:"24:qlv01f",
  done:Object.fromEntries(done.map(id => [id,{selfEval:"easy"}])),hints,started:1798051634269,timerStart:0,elapsed:0})});

export async function handsFlow(browser,{attachKidsEnv,startGame,assert}) {
  const bad = new Set();
  async function open([width,height],stateBox = {raw:""}) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true}), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const {events} = await attachKidsEnv(page,{stateBox});
    await page.goto("https://kids.local/misje-poza-ekranem/index.html",{waitUntil:"load"});
    await startGame(page);
    // Wypowiedzi idą po kolei tym samym mostem co dziennik, więc wystarczy czekać na oczekiwane zdarzenie.
    async function until(name,ready) {
      for (let i=0; i<160 && !ready(); i++) await page.waitForTimeout(50);
      if (!ready()) bad.add(name);
    }
    const lines = await page.evaluate(() => LINES), actions = name => events.actions.filter(a => a.action===name);
    // Każda oczekiwana kwestia pada dokładnie raz i w swojej kolejności. Wspólnego „podpowiedzi się skończyły” nie liczę.
    let heard = events.speaks.length;
    const fresh = () => events.speaks.slice(heard).filter(s => !/^(Podpowiedzi na ten poziom|No more hints)/.test(s.text));
    async function hears(name,...keys) {
      const lang = await page.evaluate(() => state.lang), texts = keys.map(key => lines[lang][key]);
      await until(name+": nie słychać „"+texts.at(-1)+"”",() => fresh().length>=texts.length);
      const said = fresh();
      if (said.map(s => s.text).join("|")!==texts.join("|") || said.some(s => !s.lang.startsWith(lang))) bad.add(name+": słychać "+JSON.stringify(said));
      heard = events.speaks.length;
    }
    async function close() {
      if (events.pageErrors.length) bad.add("błąd gry: "+events.pageErrors[0]);
      await ctx.close();
    }
    return {page, events, stateBox, until, hears, actions, close, now:() => page.evaluate(() => state.missionId)};
  }

  async function layout([width,height]) {
    const {page, hears, close} = await open([width,height]), size = width+"×"+height+": ";
    // Ramki w stronie: `on` = cały na ekranie, `big` = da się trafić palcem.
    await page.evaluate(() => {
      const frame = el => el.getBoundingClientRect();
      const inside = (a,b) => a.left>=b.left-1 && a.top>=b.top-1 && a.right<=b.right+1 && a.bottom<=b.bottom+1;
      const text = el => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect(); };
      const on = r => inside(r,{left:0,top:0,right:innerWidth,bottom:innerHeight});
      window.look = {frame, inside, text, on, big:r => on(r) && r.width>=43.9 && r.height>=43.9,
        apart:(a,b) => a.right<=b.left+1 || b.right<=a.left+1 || a.bottom<=b.top+1 || b.bottom<=a.top+1};
    });
    const groups = await page.$$eval("#paths button",list => list.map(b => {
      const r = look.frame(b);
      return {id:b.id,fits:look.big(r) && !(r.left<68 && r.top<56),words:b.textContent.trim(),label:b.getAttribute("aria-label")};
    }));
    await page.tap("#lvlLabel");
    const tiles = await page.$$eval("#panel button[data-id]",list => list.map(b => look.big(look.frame(b)) && b.getAttribute("aria-label")));
    assert(groups.length===6 && tiles.length===ALL.length,size+"w pasku jest "+groups.length+" przycisków zamiast 6, na tablicy "+tiles.length+" misji zamiast 40");
    for (const {id,fits,words,label} of groups) if (!fits || words || !label) bad.add(size+"przycisk „"+id+"” jest za mały, zasłonięty, podpisany albo bez nazwy dla czytnika");
    tiles.forEach((label,i) => { if (!label) bad.add(size+"misji "+(i+1)+" nie da się trafić palcem na tablicy"); });
    await page.tap('#panel button[data-id="40"]');
    await hears(size+"ostatni kafelek tablicy","goal40");
    await page.tap("#helpBtn");
    for (const key of ["hand","team"]) await page.tap(`#panel [data-key="${key}"]`);
    await hears(size+"pomoc","intro","handTip","teamTip");
    if (!await page.$eval("#play",b => look.big(look.frame(b)))) bad.add(size+"w pomocy nie widać GRAJ");
    await page.tap("#play");

    // Nazwa, polecenie i oba pomysły każdej nowej misji mieszczą się w całości.
    for (const text of await page.evaluate(NEW => ["pl","en"].flatMap(lang => NEW.flatMap(id => {
      const {frame,inside,text,on,apart} = look, out = [], name = $("name"), task = $("task");
      Object.assign(state,{lang,missionId:id});
      render();
      if (![name,task].every(el => on(text(el)) && ["#art","#paths","#hud","#tools","#done"].every(other => apart(text(el),frame(document.querySelector(other)))))
        || !apart(text(name),text(task))) out.push("nazwa albo polecenie misji "+id+" "+lang+" nie mieści się na ekranie");
      $("idea").hidden = false;
      for (const key of ["idea","tip"]) {
        $("hintText").textContent = t(key+id);
        if (!inside(frame($("idea")),frame($("art"))) || !inside(text($("hintText")),frame($("idea"))) || !apart(text($("hintText")),frame($("dismiss"))))
          out.push("pomysł "+key+id+" "+lang+" nie mieści się w dymku");
      }
      return out;
    })),NEW)) bad.add(size+text);
    await close();
  }

  // Tani przegląd wszystkich nowych misji: teksty, cele, bezpieczeństwo i rysunki.
  async function content() {
    const {page, events, until, close} = await open(PHONE);
    const {pictures, lines} = await page.evaluate(({ALL,NEW}) => {
      const pictures = [], scene = $("scene"), adult = art => ["mom","dad"].some(who => art.includes(face(who)));
      for (const lang of ["pl","en"]) {
        const seen = new Set();
        for (const id of ALL) {
          const art = picture(id,lang);
          scene.innerHTML = "<g>"+art+"</g>";
          const {x,y,width,height} = scene.firstChild.getBBox();
          if (/undefined|NaN/.test(art+scenery(id)) || seen.has(art)) pictures.push("rysunek misji "+id+" "+lang+" jest uszkodzony albo taki sam jak inny");
          if (NEW.includes(id) && (x<-1 || y<-1 || x+width>401 || y+height>261 || width<200 || height<120)) pictures.push("rysunek misji "+id+" "+lang+" nie wypełnia kadru: "+[x,y,width,height].map(Math.round));
          if ([26,36,37].includes(id) && !adult(art)) pictures.push("na rysunku misji "+id+" "+lang+" nie widać dorosłego");
          seen.add(art);
        }
        state.lang = lang;
        render();
        for (const id of NEW) { select(id); tellMission(); }
      }
      return {pictures,lines:LINES};
    },{ALL,NEW});
    pictures.forEach(text => bad.add(text));
    await until("nie każda nowa misja podaje cel i polecenie",() => events.speaks.length>=1+4*NEW.length);
    const said = events.speaks.slice(-4*NEW.length);
    ["pl","en"].forEach((lang,l) => NEW.forEach((id,i) => {
      const [goal,task] = said.slice(2*(l*NEW.length+i)), text = key => lines[lang][key+id] || "", all = ["name","goal","mission","idea","tip"].map(text);
      const words = goal.text.trim().split(/\s+/).length;
      if (new Set(all).size!==5 || all.includes("")) bad.add("misja "+id+" "+lang+" nie ma pięciu różnych tekstów");
      if (goal.text!==text("goal") || task.text!==text("mission") || !goal.lang.startsWith(lang) || !task.lang.startsWith(lang)) bad.add("misja "+id+" "+lang+" czyta co innego: "+goal.text+" / "+task.text);
      if (words<3 || words>7) bad.add("cel misji "+id+" "+lang+" ma "+words+" słów");
      if ([26,36].includes(id) && !/dorosł|grown-up/.test(goal.text)) bad.add("cel misji "+id+" "+lang+" nie mówi o dorosłym");
      if (id===37 && (!/na niby.*zabawkowym|toy phone/i.test(goal.text) || !/nie rozłączaj się|don't hang up/i.test(task.text))) bad.add("telefon na pomoc "+lang+" nie jest zabawkowy albo można się rozłączyć");
    }));

    // Kostka: w całym zakresie rzutów nigdy ta sama misja ani taka, do której trzeba drugiej osoby, więc cztery grupy
    // z pięciu. Niezaliczone mają pierwszeństwo.
    const TWO = [20,24,26,29,33,34,35,36,37,38,39,40];
    const roll = done => page.evaluate(done => {
      const random = Math.random, out = [];
      state.done = Object.fromEntries(done.map(id => [id,{selfEval:"easy"}]));
      for (let i=0; i<40; i++) {
        Math.random = () => (i*7%40+.5)/40;
        const from = state.missionId;
        $("roll").click();
        out.push([from,state.missionId]);
      }
      Math.random = random;
      return out;
    },done);
    const fresh = await roll([]), last = await roll(ALL.filter(id => id!==7 && id!==30)), again = await roll(ALL);
    if ([...fresh,...last,...again].some(([from,to]) => from===to)) bad.add("kostka losuje misję, która już jest otwarta");
    for (const [name,list] of [["",fresh],[" po zaliczeniu wszystkich",again]]) {
      const groups = new Set(list.map(([,to]) => Math.floor((to-1)/8)));
      if (groups.size!==4) bad.add("kostka"+name+" losuje z grup "+[...groups]);
      const paired = list.map(([,to]) => to).filter(to => TWO.includes(to));
      if (paired.length) bad.add("kostka"+name+" losuje misje dla dwojga: "+paired);
    }
    if (last.some(([,to]) => to!==7 && to!==30)) bad.add("kostka omija niezaliczone misje");
    await close();
  }

  // Cała droga jednej misji palcem: grupa, tablica, obrazek, dwa pomysły, ↺, ponowne otwarcie gry, gwiazdka i odznaka.
  async function play(id,group,stateBox) {
    const name = "misja "+id, first = await open(PHONE,stateBox), before = Object.keys(JSON.parse(stateBox.raw || "{}").done || {});
    // Przycisk innej grupy otwiera jej misję, a przycisk własnej grupy od razu tablicę.
    const at = await first.now(), group8 = n => Math.ceil(n/8);
    await first.page.tap("#"+group);
    const start = await first.now();
    if (group8(start)!==group8(id)) bad.add(name+": przycisk „"+group+"” otwiera misję "+start);
    if (group8(at)!==group8(id)) await first.page.tap("#lvlLabel");
    await first.page.tap(`#panel button[data-id="${id}"]`);
    await first.hears(name+" z tablicy",...[at,start,id].flatMap((n,i,way) => i && n!==way[i-1] ? ["goal"+n] : []));
    await first.page.tap("#art");
    await first.hears(name+", dotknięty obrazek","mission"+id);
    for (const key of ["idea","tip"]) {
      await first.page.tap("#hintBtn");
      await first.hears(name+", żarówka",key+id);
    }
    // Trzeci raz żarówka nie daje pomysłu. ↺ i ponowne otwarcie gry nie oddają zużytych.
    async function spent({page,until,hears,actions},when) {
      const old = actions("hint_blocked").length;
      await page.tap("#hintBtn",{force:true}); // zużyta żarówka ma aria-disabled, a dziecko i tak jej dotknie
      await until(name+when+": trzecia podpowiedź nie jest zablokowana",() => actions("hint_blocked").length>old);
      await hears(name+when);
      if (await page.textContent("#hintBtn")!=="0") bad.add(name+when+": żarówka pokazuje "+await page.textContent("#hintBtn"));
    }
    await spent(first," po dwóch pomysłach");
    await first.page.tap("#resetBtn");
    await spent(first," po ↺");
    await first.close();

    const {page, events, until, hears, actions, now, close} = await open(PHONE,stateBox);
    if (await now()!==id) bad.add(name+": po ponownym otwarciu jest misja "+await now());
    await spent({page,until,hears,actions}," po ponownym otwarciu");
    // Od razu nie ma odznaki, Miś powtarza zadanie. Potem dziecko robi misję przez minutę.
    await page.tap("#done");
    await hears(name+", gotowe za wcześnie","mission"+id);
    if (await page.locator("#sheet[open]").count()) bad.add(name+": odznaka bez zrobienia misji");
    await page.evaluate(() => { state.started -= 60000; });
    await page.tap("#done");
    await page.tap("#effort");
    await until(name+": brak wpisu w dzienniku",() => actions("offline_mission_done").length>0);
    await hears(name+", odznaka","ask","cheer");
    const total = before.length+1, [level] = events.levels, log = JSON.parse(actions("offline_mission_done")[0]?.detail || "{}"), progress = events.progress.at(-1);
    if (events.levels.length!==1 || level.level!==0 || !level.success || level.hints!==2) bad.add(name+": zły wynik "+JSON.stringify(events.levels));
    if (log.missionId!==id || log.category!==group || log.selfEval!=="effort") bad.add(name+": zły wpis "+JSON.stringify(log));
    if (progress?.score!==total || progress.done!==(total===40)) bad.add(name+": zły postęp "+JSON.stringify(progress));
    if (await page.textContent("#count")!==total+" / 40") bad.add(name+": licznik pokazuje "+await page.textContent("#count"));
    if (Object.keys(JSON.parse(stateBox.raw).done).length!==total) bad.add(name+": zapis zgubił zaliczenia");
    await page.tap("#next");
    await hears(name+", następna","goal"+(id+1));
    await close();
  }

  // Zapis z 24 misjami: najniższy brak, nietknięte zaliczenia i pomysły zużyte przed zmianą.
  async function oldSave(done,at,expected) {
    const hints = {2:2,24:1}, stateBox = save(at,done,hints), name = "zapis z "+done.length+" zaliczonymi", game = await open(PHONE,stateBox);
    if (await game.now()!==expected) bad.add(name+" otwiera misję "+await game.now()+" zamiast "+expected);
    if (await game.page.textContent("#count")!==done.length+" / 40") bad.add(name+": licznik pokazuje "+await game.page.textContent("#count"));
    await game.page.tap("#lvlLabel");
    const medals = await game.page.locator("#panel .medal").count();
    if (medals!==done.length) bad.add(name+": na tablicy "+medals+" odznak");
    for (const [id,left] of [[24,"1"],[2,"0"]]) {
      if (id!==24) await game.page.tap("#lvlLabel");
      await game.page.tap(`#panel button[data-id="${id}"]`);
      if (await game.page.textContent("#hintBtn")!==left) bad.add(name+": żarówka misji "+id+" pokazuje "+await game.page.textContent("#hintBtn")+" zamiast "+left);
    }
    await game.page.tap("#lvlLabel");
    await game.page.tap('#panel button[data-id="40"]');
    await game.until(name+": wybór misji nie zapisuje się",() => JSON.parse(stateBox.raw).missionId===40);
    const now = JSON.parse(stateBox.raw), old = JSON.parse(save(at,done,hints).raw);
    for (const key of ["done","hints"]) if (JSON.stringify(now[key])!==JSON.stringify(old[key])) bad.add(name+" traci "+key+": "+JSON.stringify(now[key]));
    await game.close();
    // Nowy zapis zna już całą trasę, więc wybrana misja zostaje otwarta.
    const again = await open(PHONE,stateBox);
    if (await again.now()!==40) bad.add(name+": po ponownym otwarciu jest misja "+await again.now());
    await again.close();
  }

  for (const size of SIZES) await layout(size);
  await content();
  await play(26,"hand",{raw:""});
  await play(36,"team",save(1,ALL.filter(id => id!==36),{},"en"));
  await oldSave([1,9],2,2);
  await oldSave(ALL.slice(0,24),24,25);
  assert(!bad.size,[...bad].slice(0,12).join("; "));
  return "16 nowych misji w dwóch językach i trzech rozmiarach, kostka z pięciu grup, dawne zapisy";
}
