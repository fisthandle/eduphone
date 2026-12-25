// Gra pod prawdziwym palcem: dotyk idzie przez CDP, a zegar strony stoi i rusza tylko na polecenie testu.
export const PHONE = [411,840], NARROW = [360,740], WIDE = [840,385], SCREENS = [PHONE,NARROW,WIDE];

export function playground(browser,{attachKidsEnv,startGame,assert}) {
  async function open(id,save,[width,height]) {
    const ctx = await browser.newContext({viewport:{width,height},hasTouch:true}), page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const stateBox = {raw:save ? JSON.stringify(save) : ""}, {events} = await attachKidsEnv(page,{stateBox});
    await page.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      window.noises = 0;
      AudioBufferSourceNode.prototype.start = function(...args) { window.noises++; return start.apply(this,args); };
      addEventListener("click",() => { window.clicked = true; },true);
    });
    await page.clock.install({time:0});
    await page.clock.pauseAt(600_000);
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    await startGame(page);
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,at) => {
      assert(!at || at.every(Number.isFinite),"nie ma czego dotknąć, "+type+" "+at);
      return cdp.send("Input.dispatchTouchEvent",{type,touchPoints:at ? [{x:at[0],y:at[1]}] : []});
    };
    const wait = ms => page.clock.runFor(Math.round(ms));
    async function touch(at) { await finger("touchStart",at); await finger("touchEnd"); }
    async function drag(from,...points) {
      await finger("touchStart",from);
      for (const at of points) await finger("touchMove",at);
      await finger("touchEnd");
    }
    // Palec trafia w środek tego, co widać na wierzchu, także w wyszarzoną żarówkę. Kliknięcie dochodzi chwilę po palcu.
    async function tap(selector) {
      const at = await page.evaluate(selector => {
        const el = document.querySelector(selector), r = el?.getBoundingClientRect(), x = r?.x+r?.width/2, y = r?.y+r?.height/2;
        window.clicked = false;
        return el?.contains(document.elementFromPoint(x,y)) && [x,y];
      },selector);
      assert(at,"nie da się dotknąć "+selector);
      await touch(at);
      const clicked = () => page.evaluate(() => window.clicked);
      for (let i=0;i<80 && !await clicked();i++) await new Promise(done => setTimeout(done,25));
      assert(await clicked(),"dotknięcie nie kliknęło "+selector);
    }
    const actions = name => events.actions.filter(a => a.action===name).map(a => JSON.parse(a.detail));
    return {page,events,stateBox,finger,wait,touch,drag,tap,actions,close:() => ctx.close()};
  }
  // Błąd mówi, w której grze, na jakim ekranie i na której planszy palec utknął.
  async function using(id,save,size,play) {
    const g = await open(id,save,size);
    try {
      const result = await play(g), errors = [...g.events.pageErrors,...g.events.consoleErrors,...g.events.missingAssets];
      assert(!errors.length,errors.join(", "));
      return result;
    }
    catch (e) { throw Error(id+" na "+size.join("×")+", plansza "+g.actions("level_start").at(-1)?.level+": "+e.message.split("\n")[0]); }
    finally { await g.close(); }
  }
  // Przyciski, które nie mieszczą się na ekranie, są za małe dla palca albo leżą pod strzałką launchera.
  const misfits = (page,selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].flatMap(el => {
    const r = el.getBoundingClientRect();
    if (!el.checkVisibility()) return [];
    return r.width<43.9 || r.height<43.9 || r.left<0 || r.top<0 || r.right>innerWidth+.1 || r.bottom>innerHeight+.1 || r.left<68 && r.top<56
      ? [(el.id || el.textContent)+" "+[r.x,r.y,r.width,r.height].map(Math.round)] : [];
  }).join("; "),selector);
  return {using,misfits};
}
