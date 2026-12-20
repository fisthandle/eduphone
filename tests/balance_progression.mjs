// Znajdź podzbiór dostępnych klocków. Każdy indeks wolno wykorzystać tylko raz.
function solve(left, base, tray) {
  const target = left.reduce((a,b)=>a+b,0)-base;
  for (let mask=1; mask<2**tray.length; mask++) {
    const indices = tray.map((_,i)=>i).filter(i=>mask & (1<<i));
    if (indices.reduce((total,i)=>total+tray[i],0)===target) return indices;
  }
}

export async function balanceProgression(browser, {attachKidsEnv,startGame,assert}) {
  const ctx=await browser.newContext({hasTouch:true,viewport:{width:360,height:740}});
  try {
    async function open(state={}) {
      const page=await ctx.newPage();
      page.setDefaultTimeout(4000);
      const {events,persistedState}=await attachKidsEnv(page,{stateBox:{raw:JSON.stringify(state)}});
      await page.clock.install();
      await page.goto("https://kids.local/waga-z-klockami/index.html");
      await startGame(page);
      return {page,events,persistedState};
    }
    const {page,events}=await open();
    const tasks=await page.evaluate(()=>levels);
    assert(tasks.length===20,"Brakuje poziomów wagi");
    for (const [i,variants] of tasks.entries()) {
      for (const t of variants) {
        const problem="L"+(i+1)+" "+JSON.stringify(t);
        if (t.boxes) {
          const answer=(t.total-t.extras.reduce((a,b)=>a+b,0))/t.boxes;
          assert(Number.isInteger(answer) && answer>=1 && answer<=14 && t.answer===answer,problem);
        } else {
          const solution=solve(t.left,t.base,t.tray);
          assert(solution?.length>=2 && solution.length<t.tray.length,problem);
          if (i<3) assert(Math.max(t.left.reduce((a,b)=>a+b,0),...t.tray)<=3+i,problem);
        }
      }
    }

    async function touchWeight(side,pos) {
      await page.waitForFunction(()=>hits.length>0);
      const p=await page.evaluate(([side,pos])=>{
        const hit=hits.find(h=>h.side===side && h.pos===pos);
        const box=board.getBoundingClientRect();
        return hit && {x:box.x+hit.x,y:box.y+hit.y};
      },[side,pos]);
      assert(p,"Brak klocka na szali lub otwartej skrzynki");
      await page.touchscreen.tap(p.x,p.y);
    }

    async function play(n) {
      const t=await page.evaluate(()=>task);
      const before=events.levels.length;
      const start=events.actions.findLast(e=>e.action==="level_start");
      assert(JSON.parse(start.detail).scored===(n>=4),"Ocena bez samodzielnego ważenia lub brak oceny L"+n);
      if (!t.boxes) {
        const tray=await page.locator("#tray canvas").evaluateAll(els=>els.map(e=>Number(e.dataset.value)));
        const tiles=page.locator("#tray .tile");
        if (n>=5) {
          for (let j=0;j<tray.length;j++) await tiles.nth(j).tap();
          assert(!await page.evaluate(()=>checked || targetAngle || mistakes || solved),"Ocena przed Sprawdź");
          await page.tap("#weighBtn");
          assert(await page.evaluate(()=>checked && targetAngle>0 && mistakes===1 && !solved),"Cała taca wygrała L"+n);
          await page.tap("#resetBtn");
        }
        for (const j of solve(t.left,t.base,tray)) await tiles.nth(j).tap();
        if (n>=4) assert(!await page.evaluate(()=>checked || targetAngle || solved),"Przedwczesne zaliczenie L"+n);
      } else {
        for (const count of t.extras) {
          await touchWeight(-1,0);
          for (let j=0;j<count;j++) await touchWeight(1,undefined);
        }
        const units=t.total-t.extras.reduce((a,b)=>a+b,0);
        if (t.boxes>1) {
          if (t.extras.length) await page.tap("#weighBtn");
          for (let j=0;j<units;j++) await touchWeight(undefined,j%t.boxes);
        }
        await page.getByLabel("Skrzynka waży "+units/t.boxes,{exact:true}).tap();
      }
      if (n>=4) await page.tap("#weighBtn");
      await page.waitForSelector("#status.ok");
      assert(events.levels.length===before+1 && events.levels.at(-1).level===n && events.levels.at(-1).success,
        "Nie zaliczono L"+n);
      await page.clock.fastForward(2300);
      if (await page.isVisible("#againBtn")) await page.tap("#againBtn");
    }

    // „Pierwszy, trzeci, cofnij, drugi” wystarcza do czterech wygranych bez liczenia.
    // Rozgrzewka ma pozwalać eksperymentować, ale nie wystawiać za to oceny.
    const blind=await open();
    for (let i=0;i<4;i++) {
      for (const selector of ["#tray .tile:nth-child(1)","#tray .tile:nth-child(3)","#undoBtn","#tray .tile:nth-child(2)"]) {
        await blind.page.tap(selector);
        if (await blind.page.isVisible("#status.ok")) break;
      }
      if (!await blind.page.isVisible("#status.ok")) break;
      await blind.page.clock.fastForward(2300);
    }
    const rounds=blind.events.actions.filter(e=>e.action==="level_start").map(e=>JSON.parse(e.detail));
    assert(blind.events.levels.filter((l,i)=>l.success && rounds[i].scored!==false).length===0,
      "Stały cykl klocków daje oceniane wygrane");
    await blind.page.close();
    for (const n of [1,1,1,2,2,2]) await play(n);
    for (let n=3;n<=20;n++) {
      if (n===4) await page.setViewportSize({width:411,height:840});
      if (n===8) await page.setViewportSize({width:840,height:385});
      if (n===11) await page.setViewportSize({width:360,height:740});
      await page.tap("#levelBtn");
      await page.locator("#levels button").nth(n-1).tap();
      await play(n);
    }
    const previous=await open({skill:5,curLevel:5,maxUnlocked:4,manualLevel:0});
    assert(await previous.page.evaluate(()=>level===1 && skill===5 && !auto && Math.max(...choices)<=3),
      "Stary zapis od razu wrócił do trudnych zadań");
    await previous.page.tap("#levelBtn");
    await previous.page.tap("#autoBtn");
    assert(await previous.page.evaluate(()=>level===5 && auto),"Rozgrzewka skasowała dotychczasowe Auto");
    const resumed=await open(JSON.parse(previous.persistedState.raw));
    assert(await resumed.page.evaluate(()=>level===4 && skill===5 && auto),"Powtórne cofnięcie po wybraniu Auto");
    const saved=await open({skill:8,maxUnlocked:7,hintsByLevel:{1:1,7:2}});
    await saved.page.tap("#easierBtn");
    await saved.page.tap("#hintBtn");
    await saved.page.tap("#resetBtn");
    await saved.page.tap("#easierBtn");
    const state=JSON.parse(saved.persistedState.raw);
    assert(state.skill===8 && state.manualLevel===1 && state.hintsByLevel[7]===2 &&
      await saved.page.textContent("#hints")==="0" && !saved.events.levels.length,
      "Rozgrzewka zmieniła Auto, odnowiła limit lub dopisała wynik");
    await saved.page.tap("#levelBtn");
    await saved.page.tap("#autoBtn");
    assert(await saved.page.evaluate(()=>auto && level===8),"Brak powrotu do zapisanego poziomu");
    assert(!events.pageErrors.length && !saved.events.pageErrors.length,"Błąd JS na wadze");
    return tasks.flat().length+" wariantów, L1–20 dotykiem, stopniowanie i powrót z rozgrzewki";
  } finally { await ctx.close(); }
}
