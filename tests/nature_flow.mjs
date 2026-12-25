// Jedna próba bez deszczu i działające rozwiązanie z wysokim szczytem.
// Następnie tę samą roślinę obserwujemy w świetle i po zmroku.
export async function natureFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx=await browser.newContext({viewport:{width:411,height:840},hasTouch:true});
  try {
    const page=await ctx.newPage();
    // Stabilny czas symulacji przy dużym obciążeniu, bez modyfikowania stanu gry.
    const noon=new Date("2026-01-01T12:00:00Z");
    await page.clock.install({time:noon});
    await page.clock.pauseAt(new Date(noon.getTime()+1000));
    const advance=async (frames)=>{
      for(let i=0;i<frames;i++)await page.clock.fastForward(80);
    };
    // Brakuje tylko plansz 8 i 10, więc gra otwiera 8, gdziekolwiek stoi na trasie.
    const {events,persistedState}=await attachKidsEnv(page,{stateBox:{raw:JSON.stringify({level:8,done:[...Array(99).keys()].filter(id=>id!==8&&id!==10),seenHelp:true})}});
    await page.goto("https://kids.local/fabryka-pogody/index.html");
    await startGame(page);
    const cdp=await ctx.newCDPSession(page);
    const touch=(type,...touchPoints)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints});
    // Termometr reaguje od razu. Chmurę palec trzyma przez podaną liczbę klatek, bo po puszczeniu wiatr cichnie.
    const weather=async (control,value,frames=0)=>{
      const [from,to]=await page.evaluate(([key,v])=>{
        const r=canvas.getBoundingClientRect(),c=cloudSpot();
        const at=(x,y)=>({x:r.left+x,y:r.top+y}),heat=at(W+25,tempY(v));
        return key==="cloud"?[at(c.x,c.middle),at(v*W,c.middle)]:[heat,heat];
      },[control,value]);
      await touch("touchStart",from);
      await touch("touchMove",to);
      await advance(frames);
      await touch("touchEnd");
    };
    const waterValley=async ()=>{
      await weather("temp",30);
      await weather("cloud",.87,50);
      assert(await page.evaluate(()=>world.height===2.4&&world.soil===0&&!won),"Samo przeniesienie wilgoci to jeszcze nie podlewanie");
      await weather("temp",14);
      await advance(24);
    };
    await page.click("#btnHint");
    await page.click("#btnReset");
    await page.click("#btnHint");
    await waterValley();
    assert(events.levels.some(e=>e.level===8&&e.success&&e.hints===2),"Deszcz za górą po podpowiedziach, także sprzed resetu");
    const savedWin={raw:persistedState.raw};
    await page.click("#btnReset");
    await waterValley();
    assert(events.levels.at(-1)?.success&&events.levels.at(-1).hints===0,"Samodzielna powtórka nie dziedziczy pomocy");
    const replay=await ctx.newPage();
    await attachKidsEnv(replay,{stateBox:savedWin});
    await replay.goto(page.url());
    await startGame(replay);
    assert(await replay.textContent("#btnHint")==="💡0","Wygrana i ponowne otwarcie nie odnawiają limitu");
    await replay.close();

    await page.click("#btnLevels");
    await page.locator("#pickerGrid button").nth(await page.evaluate(()=>PATH.indexOf(10))).click();
    await weather("temp",2);
    await advance(25);
    await weather("temp",26);
    await advance(50);
    assert(await page.evaluate(()=>!won&&!world.packed&&world.pond===0),"Zimno i odwilż bez wilgoci nad górą nie mogą napełnić stawu");

    await page.click("#btnReset");
    await weather("cloud",.645,40);
    await weather("temp",2);
    await advance(25);
    await weather("temp",26);
    await advance(50);
    assert(await page.evaluate(()=>won&&world.pond>0),"Śnieg i odwilż powinny napełnić staw");

    await page.goto("https://kids.local/wyspy-i-gory/index.html");
    await startGame(page);
    await page.click("#btnLevels");
    await page.click('#choices [data-level="10"]');
    // Wykop dwa koryta, omijając dom. Model nie symuluje nanoszenia osadu.
    const box=await page.locator("#scene").boundingBox();
    const moveTo=(x,y)=>page.mouse.move(box.x+(x+.5)*box.width/25,box.y+(y+.1)*box.height/25);
    await moveTo(8,20);
    await page.mouse.down();
    await moveTo(8,7);
    await moveTo(16,7);
    await moveTo(16,20);
    await page.mouse.up();
    assert(await page.evaluate(()=>done&&$("name").textContent==="Dwie odnogi"&&$("say").textContent.includes("dwiema drogami")),
      "Zadanie o odnogach rzeki musi opisywać zaobserwowany efekt");
    await page.click("#btnLang");
    assert(await page.textContent("#name")==="Two branches"&&!(await page.textContent("#say")).includes("delta"),"Niepoprawne ujście rzeki w EN");

    await page.goto("https://kids.local/cialo-i-roslina/index.html");
    await startGame(page);
    await page.click("#btnLevels");
    await page.click('[data-level="16"]');
    const tap=async key=>{
      const [x,y]=await page.evaluate(key=>{
        const [,x,y]=targets().find(t=>t[0]===key);
        const r=canvas.getBoundingClientRect();
        return [r.left+ox+x*scale,r.top+oy+y*scale];
      },key);
      await page.touchscreen.tap(x,y);
    };
    const tryStage=async ()=>{
      await page.click("#nextBtn");
      await advance(52);
    };
    // W cieniu i w nocy oddychają oba organizmy. Porównujemy takie same
    // odcinki odpoczynku, z wyłączoną fotosyntezą w obu przypadkach.
    await page.click("#body");
    await tap("legs");
    const start=await page.evaluate(()=>s.gas);
    await tryStage();
    const shadeUse=start-await page.evaluate(()=>s.gas);
    await page.click("#btnReset");
    await tap("sun");
    await tap("leaf");
    await tryStage();
    assert(await page.evaluate(()=>s.round===1&&s.gas>.42&&s.sugar>.13),"Oświetlona roślina uzupełnia tlen i cukier");
    await tap("can");
    await page.click("#body");
    await tap("drink");
    await page.click("#plant");
    await tryStage();
    const dusk=await page.evaluate(()=>({stage:stage(),gas:s.gas,carbon:s.carbon,sugar:s.sugar}));
    assert(dusk.stage==="night","Brak przejścia do nocy");
    await page.click("#body");
    await tap("legs");
    await page.click("#plant");
    await tryStage();
    const dawn=await page.evaluate(()=>({gas:s.gas,carbon:s.carbon,sugar:s.sugar,won:s.phase==="won"}));
    assert(dawn.won&&dawn.gas<dusk.gas&&dawn.carbon>dusk.carbon&&dawn.sugar<dusk.sugar,"Nocą oba organizmy oddychają, a roślina korzysta z zapasów");
    assert(Math.abs(shadeUse-(dusk.gas-dawn.gas))<.001,"Roślina oddycha także za dnia w cieniu");
    assert(events.levels.some(e=>e.level===16&&e.success)&&!events.pageErrors.length,"Brak ukończenia doby lub błąd gry");
    // Szybkie pół obrotu małą cewką i wolny obrót dużą, aż zapalą się wszystkie okna.
    // Chromium dostaje czasy zdarzeń kursora niezależne od obciążenia maszyny testowej.
    await page.goto("https://kids.local/wiatrak-i-pradnica/index.html");
    await startGame(page);
    await page.click("#levels");
    await page.locator("#grid button").nth(1).click();
    const spin=async (stepMs,quarters)=>{
      const [x,y,r,a]=await page.evaluate(()=>{
        const rect=scene.getBoundingClientRect();
        return [rect.left+crank.x,rect.top+crank.y,crank.r*.77,s.rotor+Math.PI/2];
      });
      const move=angle=>page.mouse.move(x+r*Math.cos(angle),y+r*Math.sin(angle));
      await move(a);
      await page.mouse.down();
      for(let i=1;i<=quarters;i++) {
        await page.clock.fastForward(stepMs);
        await move(a+i*Math.PI/2);
      }
      await page.mouse.up();
    };
    await spin(15,2);
    const [cx,cy]=await page.evaluate(()=>{
      const rect=scene.getBoundingClientRect(),z=zones.find(z=>z.key==="coil");
      return [rect.left+z.x,rect.top+z.y];
    });
    await page.mouse.click(cx,cy);
    await spin(200,5);
    const samples=events.actions.filter(e=>e.action==="crank").map(e=>JSON.parse(e.detail));
    assert(samples.length===2&&samples[0].turns===20&&samples[1].turns===80&&samples[0].volts>samples[1].volts,
      "Wolniejszy ruch ma dać niższe napięcie mimo większej cewki");
    assert(events.levels.some(e=>e.level===2&&e.success)&&await page.textContent("#say")==="Domek świeci!",
      "Sukces nie oznacza, że napięcie wzrosło");
    await page.click("#lang");
    assert(await page.textContent("#say")==="The house is lit!"&&!events.pageErrors.length,"Błędny wniosek w EN lub wyjątek gry");
    return "deszcz za szczytem + odnogi rzeki + oddech roślin + napięcie prądnicy";
  } finally {await ctx.close()}
}
