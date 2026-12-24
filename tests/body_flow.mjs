// Nieudana próba w grze „Ciało i roślina”: widać, czego zabrakło, a następna zaczyna się od dotkniętego narzędzia.
export async function bodyFlow(browser, {attachKidsEnv, startGame, assert}) {
  for (const viewport of [{width:360,height:740},{width:840,height:385}]) {
    const name = viewport.width+"×"+viewport.height+": ";
    const ctx = await browser.newContext({viewport,hasTouch:true});
    try {
      const page = await ctx.newPage();
      await page.clock.install({time:0});
      await page.clock.pauseAt(600_000);
      const {events} = await attachKidsEnv(page,{stateBox:{raw:JSON.stringify({level:1})}});
      await page.goto("https://kids.local/cialo-i-roslina/index.html");
      await startGame(page);
      const cdp = await ctx.newCDPSession(page);
      const run = async ms => { for (let t=0;t<ms;t+=60) await page.clock.runFor(60); };
      const tap = async key => {
        const [x,y] = await page.evaluate(key => {
          const [,x,y] = targets().find(t => t[0]===key), r = canvas.getBoundingClientRect();
          return [r.left+ox+x*scale,r.top+oy+y*scale];
        },key);
        // Palec leży na ekranie dłużej niż klatkę, więc zmiana wysokości planszy zdążyłaby przerwać gest.
        await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
        await run(120);
        await page.waitForTimeout(60);
        await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
        await run(120);
      };
      const look = () => page.evaluate(() => ({phase:s.phase,actions:s.actions.join(),
        bad:[...document.querySelectorAll("#vitals .bad")].map(el => el.textContent).join()}));
      // Usta: ile ciemnych pikseli jest tam, gdzie zdrowe dziecko ma tylko kreskę uśmiechu.
      const mouth = () => page.evaluate(() => {
        const k = canvas.width/canvas.clientWidth, w = 20*scale*k, h = 14*scale*k;
        const {data} = canvas.getContext("2d").getImageData((ox-10*scale)*k,(oy-132*scale)*k,w,h);
        let dark = 0;
        for (let i=0;i<data.length;i+=4) if (data[i]<175 && data[i+1]<110) dark++;
        return dark/(data.length/4);
      });

      await run(300);
      const smile = await mouth();
      assert((await look()).bad==="",name+"wskaźnik alarmuje przed próbą");
      await tap("drink");
      await tap("drink");
      await run(2100);
      const lost = await look();
      assert(lost.phase==="lost" && lost.bad==="Tlen",name+"po dwóch łykach ma alarmować sam tlen, a jest: "+JSON.stringify(lost));
      assert(await mouth()>smile+.1,name+"po nieudanej próbie dziecko na planszy dalej się uśmiecha");

      // Płuca zaczynają nową próbę i od razu się liczą. Puste tło tylko wskazuje „Powtórz”.
      await run(1100);
      await page.touchscreen.tap(...await page.evaluate(() => { const r = canvas.getBoundingClientRect(); return [r.left+8,r.bottom-8]; }));
      await run(120);
      assert((await look()).phase==="lost",name+"dotknięcie tła skasowało wynik próby");
      await tap("breath");
      const again = await look();
      assert(again.phase==="edit" && again.actions==="breath" && !again.bad,name+"dotknięte płuca nie zaczęły nowej próby: "+JSON.stringify(again));
      await tap("drink");
      await run(2100);
      assert((await look()).phase==="won" && events.levels.map(e => e.success).join()==="false,true",name+"oddech i woda nie wygrywają");
    } finally { await ctx.close(); }
  }
  return "dwa łyki, oddech i woda w pionie i poziomie";
}
