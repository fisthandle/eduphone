// Szybkie machnięcie po planszy nie może połknąć następnego dotknięcia, stuknięcie drżącym palcem ma działać jak zwykłe,
// a listy i suwaki mają się dalej przesuwać.
const SLIDING = [
  ["pomoz-robotowi", () => document.getElementById("lvlBadge").click(), () => document.getElementById("pickerGrid"), [0,-90]],
  ["wynalazki-misia", () => document.getElementById("help").click(), () => document.getElementById("legend"), [0,-90]],
  ["wyspy-i-gory", () => loadMission(13), () => document.getElementById("sea"), [90,0]],
];

export async function touchFlow(browser, {games, attachKidsEnv, startGame, assert}) {
  async function open(id, size) {
    const ctx = await browser.newContext({viewport:size,hasTouch:true,isMobile:true});
    const page = await ctx.newPage();
    await attachKidsEnv(page);
    await page.addInitScript(() => addEventListener("click",e => {
      window.clicks = (window.clicks || 0)+1;
      if (window.deaf) e.stopImmediatePropagation(); // liczymy kliknięcia, a gra ich nie widzi
    },true));
    await page.goto("https://kids.local/"+id+"/index.html",{waitUntil:"load"});
    const cdp = await ctx.newCDPSession(page);
    const finger = (type,...points) => cdp.send("Input.dispatchTouchEvent",{type,touchPoints:points.map(([x,y]) => ({x,y}))});
    const swipe = async ([x,y],[dx,dy],pause) => {
      await finger("touchStart",[x,y]);
      for (let i=1; i<=6; i++) {
        await new Promise(done => setTimeout(done,pause));
        await finger("touchMove",[x+dx*i/6,y+dy*i/6]);
      }
      await finger("touchEnd");
    };
    return {ctx, page, swipe};
  }

  const lost = [], queue = [...games];
  await Promise.all(Array.from({length:4}, async () => {
    for (let id; (id = queue.shift());) {
      const {ctx, page, swipe} = await open(id,{width:411,height:840});
      const middle = async selector => {
        const box = await page.locator(selector).boundingBox();
        return [box.x+box.width/2,box.y+box.height/2];
      };
      // Drżący palec przesuwa się o 18 px, czyli dalej, niż przeglądarka pozwala stuknięciu.
      const [x,y] = await middle("#kidsStart[open] #kidsStartPlay");
      await swipe([x-7,y-5],[14,11],12);
      await page.waitForSelector("#kidsStart[open]",{state:"hidden",timeout:1500}).catch(async () => {
        lost.push(id+": GRAJ drżącym palcem");
        await startGame(page);
      });
      const [hx,hy] = await middle("button:is(#helpBtn, #btnHelp, #help)");
      await page.evaluate(() => { window.deaf = true; });
      const count = async (name, expected, act) => {
        await page.evaluate(() => { window.clicks = 0; });
        await act();
        if (expected) await page.waitForFunction(() => window.clicks,null,{timeout:1500}).catch(() => {});
        await page.waitForTimeout(200);
        const clicks = await page.evaluate(() => window.clicks);
        if (clicks!==expected) lost.push(id+": "+name+" dało kliknięć "+clicks);
      };
      await count("zwykłe stuknięcie",1,() => swipe([hx,hy],[0,0],8));
      await count("stuknięcie drżącym palcem",1,() => swipe([hx-7,hy-5],[14,11],12));
      await count("zjechanie palcem z przycisku",0,() => swipe([hx,hy],[-20,70],12));
      await count("dotknięcie po szybkim machnięciu",1,async () => {
        await swipe([150,500],[84,0],6);
        await page.waitForTimeout(100);
        await page.evaluate(() => { window.clicks = 0; });
        await swipe([hx,hy],[0,0],8);
      });
      // Kilka stuknięć w to samo miejsce strzałki przewija listę plansz do końca, zamiast otworzyć przypadkową planszę.
      if (await page.locator("#picker #more").count()) {
        await page.evaluate(() => { window.deaf = false; });
        await page.locator("#lvlLabel").click();
        const spot = await middle("#picker #more"), more = page.locator("#picker #more:enabled");
        for (let i=0; i<20 && await more.isVisible(); i++) {
          await swipe(spot,[0,0],4);
          await page.waitForTimeout(60);
        }
        if (!await page.locator("#picker #more:disabled").isVisible()) lost.push(id+": strzałka na liście plansz ucieka spod palca");
      }
      await ctx.close();
    }
  }));
  assert(!lost.length,`Dotyk zawodzi w ${lost.length} miejscach: ${lost.join("; ")}`);

  for (const [id,prepare,find,way] of SLIDING) {
    const {ctx, page, swipe} = await open(id,{width:360,height:740});
    await startGame(page);
    await page.evaluate(`(${prepare})()`);
    await page.waitForTimeout(400);
    const where = () => page.evaluate(`(() => { const e=(${find})(), r=e.getBoundingClientRect();
      return {at:e.type==="range" ? +e.value : e.scrollTop, x:r.x+r.width/2, y:r.y+r.height/2}; })()`);
    const start = await where();
    await swipe([start.x,start.y],way,16);
    await page.waitForTimeout(300);
    assert((await where()).at > start.at,id+": lista albo suwak nie rusza się za palcem");
    await ctx.close();
  }
  return `${games.length} gier, drżący palec, listy i suwak`;
}
