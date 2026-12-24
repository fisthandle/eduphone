// Adjust the crane while it is tipping. Then limit the hydraulic pressure
// against the latch and move the same rock once the latch is open.
export async function mechanicsFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true});
  try {
    let page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    const {events, persistedState} = await attachKidsEnv(page);
    const pick = async n => {
      await page.click("#btnLevels");
      await page.locator(`#pickerGrid [data-level="${n}"]`).or(page.locator("#pickerGrid button:not([data-level])").nth(n-1)).click();
    };
    // W porcie między misjami są krótkie kursy, więc misję wskazuje jej numer, a nie miejsce na liście.
    const mission = async n => {
      await page.click("#btnLevels");
      await page.click(`#pickerGrid [data-level="${n}"]`);
    };
    const drag = async ([x,y],dx,dy) => {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx,y+dy,{steps:5});
      await page.mouse.up();
    };
    await page.goto("https://kids.local/port-i-dzwig/index.html");
    await startGame(page);
    await mission(5);
    await page.click("#btnLegs");
    const crane = id => page.evaluate(key => {
      const pt=rig()[key], rect=canvas.getBoundingClientRect();
      return [rect.left+pt.x,rect.top+pt.y];
    },id);
    await page.touchscreen.tap(...await crane("cwBtnPlus"));
    await page.touchscreen.tap(...await crane("cwBtnPlus"));
    await page.waitForFunction(()=>danger===-1 && angle<-.05);
    const minus=await crane("cwBtnMinus");
    assert(minus[0]>=26,"Przycisk zdejmowania przeciwwagi ucieka z ekranu podczas przechyłu");
    await page.touchscreen.tap(...minus);
    await page.waitForFunction(()=>!danger && Math.abs(angle)<.005);
    await page.click("#btnLift");
    await page.waitForFunction(()=>phase==="carrying");
    const near=await page.evaluate(()=>({pull:tension(),cm:physics().cm,unit:U}));
    await drag(await crane("trolley"),4*near.unit,0);
    const far=await page.evaluate(()=>({pull:tension(),cm:physics().cm}));
    assert(near.pull===3 && far.pull===near.pull && far.cm>near.cm,"Zmienia się zasięg dźwigu, nie ciężar skrzyni");
    await page.click("#btnLift");
    await page.waitForSelector("#btnNext.pulse");
    assert(events.levels.some(e=>e.level===5 && e.success),"Brak zaliczenia po zdjęciu zbędnej przeciwwagi");
    assert(events.speaks.length===2 && !events.speakSeqs.length,"Lektor powinien podać tylko cele poziomów 1 i 5");
    await mission(17);
    const starts=events.actions.filter(e=>e.action==="level_start").map(e=>JSON.parse(e.detail));
    assert(starts.some(a=>a.level===5 && a.scored) && starts.some(a=>a.level===17 && !a.scored),"Punktować należy misję, a nie wolny port");

    await page.goto("https://kids.local/koparka-hydrauliczna/index.html");
    await startGame(page);
    const part = id => page.evaluate(key => {
      const t=targets.find(p=>p.id===key), rect=canvas.getBoundingClientRect();
      return [rect.left+t.x,rect.top+t.y];
    },id);
    const tap = async id => page.touchscreen.tap(...await part(id));
    const pump = async direction => drag(await part("pump"),0,direction*135*await page.evaluate(()=>k));
    // A restart before the win keeps both clues spent. Reopening afterwards
    // must count a fresh independent solution without replenishing the clues.
    await pick(1);
    await page.click("#btnHint");
    await pick(2); await pick(1);
    await page.click("#btnHint"); await page.click("#btnReset");
    // Stuknięcie w pusty wlew wskazuje olejarkę na półce, zamiast zostać bez reakcji.
    await tap("inlet");
    assert(await page.evaluate(()=>now<s.cue && s.cueSlot==="inlet" && !s.oil && !s.selected),
      "Pusty wlew nie wskazał olejarki po stuknięciu");
    await pick(3); await tap("inlet");
    assert(await page.evaluate(()=>s.cueSlot==="coupler" && !s.hose),"Bez węża półka powinna wskazać wąż, nie olejarkę");
    await pick(1);
    const liftStone = async () => {
      assert(await page.textContent("#btnHint")==="💡0","Limit podpowiedzi odnowił się na S1");
      await tap("oil"); await tap("inlet"); await pump(1);
      await page.waitForSelector("#btnNext:visible");
    };
    await liftStone();
    await page.close();
    page=await ctx.newPage();
    page.setDefaultTimeout(5000);
    await attachKidsEnv(page, {stateBox:persistedState,events});
    await page.goto("https://kids.local/koparka-hydrauliczna/index.html");
    await startGame(page);
    await liftStone();
    const attempts=events.levels.filter(e=>e.level===1 && e.success);
    assert(attempts.length===2 && attempts[0].hints===2 && attempts[1].hints===0,"Ponowna samodzielna wygrana powinna być bez pomocy");
    await pick(6);
    await pump(1); await pump(-1);
    assert(await page.evaluate(()=>s.lifts[0].h===0),"Bez klapki olej powinien się cofnąć i opuścić auto");
    await tap("check"); await tap("valve"); await pump(1); await pump(-1);
    assert(await page.evaluate(()=>s.lifts[0].h===31 && outletFlow()===0),"Zamknięta klapka musi zatrzymać i auto, i powrót oleju");
    await pick(7);
    await pump(1);
    assert(await page.evaluate(()=>s.relief && !s.lifts[0].h),"Słaba sprężyna powinna przepuścić olej do zbiornika");
    await pump(-1);
    await tap("s4"); await tap("spring"); await pump(1);
    assert(await page.evaluate(()=>s.lifts[0].h===31 && s.pressure===s.lifts[0].weight),"Skok i siła muszą wynikać z powierzchni tłoków i ciężaru auta");
    await pick(8);
    await tap("s8"); await tap("spring"); await pump(1);
    assert(await page.evaluate(()=>s.broken && !s.won),"Zablokowany tłok i zbyt sztywna sprężyna powinny uszkodzić rurę");
    await page.click("#btnReset");
    await tap("s4"); await tap("spring"); await pump(1);
    assert(await page.evaluate(()=>locked() && s.relief && !s.broken && !s.lifts[0].h),"Zawór powinien ochronić rurę przy zamkniętym ryglu");
    const rock=await page.evaluate(()=>s.lifts[0].weight);
    for(const route of [1,0]) {
      await tap("route");
      for(let i=0;i<2;i++) { await pump(-1); await pump(1); }
      assert(await page.evaluate(i=>s.pressure===s.lifts[i].weight,route),"Ciśnienie przy podnoszeniu nie odpowiada ciężarowi");
    }
    assert(await page.evaluate(m=>s.won && !locked() && s.lifts[0].weight===m,rock),"Rygiel ma zwalniać głaz bez zmiany jego ciężaru");
    assert(events.levels.some(e=>e.level===8 && e.success) && !events.pageErrors.length,"Brak wygranej koparki lub błąd gry");

    // Both paths work with one mirror left in the tray. Repeating one is not enough.
    await page.goto("https://kids.local/lustra-i-peryskop/index.html");
    await startGame(page);
    assert(!await page.isVisible("#btnHelpPlay"),"Instrukcja nie powinna zasłaniać planszy luster");
    await page.click("#btnHelp");
    await page.click("#btnHelpPlay");
    await pick(5);
    const optic = async (index,x,y,turns) => {
      const [from,dx,dy]=await page.evaluate(([i,x,y])=>{
        const mirror=m.parts[i], b=canvas.getBoundingClientRect();
        return [[b.left+(mirror.x-viewX)*scale,b.top+(mirror.y-viewY)*scale],
          (x-mirror.x)*scale,(y-mirror.y)*scale];
      },[index,x,y]);
      if(dx || dy) await drag(from,dx,dy);
      else { await page.mouse.click(...from); turns--; } // samo dotknięcie wybiera lustro i obraca je o krok
      for(let i=0;i<Math.abs(turns);i++) await page.click(turns>0?"#plus":"#minus");
    };
    const flash = async () => {
      const button=await page.evaluate(()=>{
        const p=powerButton(), b=canvas.getBoundingClientRect();
        return [b.left+(p.x-viewX)*scale,b.top+(p.y-viewY)*scale];
      });
      await page.touchscreen.tap(...button);
      await page.waitForFunction(()=>!flight);
    };
    await optic(0,100,200,2); await optic(1,160,320,-5);
    await flash(); await flash();
    assert(await page.evaluate(()=>store.route===2 && !won),"Dwa dolne odbicia to wciąż jedna trasa");
    await optic(0,100,200,-4); await optic(1,160,80,-2);
    await flash();
    assert(await page.evaluate(()=>won && m.parts[2].y===TRAY),"Dwie różne drogi do skarbu powinny wystarczyć");
    assert(events.levels.filter(e=>e.level===5&&e.success).length===2 && !events.pageErrors.length,"Brak drugiej wygranej na L5 lub błąd gry");
    return "przechył dźwigu, zawory i rygiel, dwie trasy światła bez trzeciego lustra";
  } finally { await ctx.close(); }
}
