// Piaskownica: każdą planszę da się przejść drogą z podpowiedzi, a na planszy z olejem wygrywa rozwaga, nie szczęście.
// Ruchy idą przez ten sam pędzel i te same kroki fizyki co palec dziecka, tylko szybciej niż na zegarze. Dotyk sprawdza Flow 42.
export async function sandboxFlow(browser, {attachKidsEnv, startGame, assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840}});
  try {
    const page = await ctx.newPage();
    const {events} = await attachKidsEnv(page);
    await page.goto("https://kids.local/piaskownica-materialow/index.html");
    await startGame(page);
    const {boards, oil} = await page.evaluate(() => {
      // [narzędzie, x, y, kroki] to przytrzymanie, [narzędzie, [od, do], kroki] pociągnięcie, a [kroki] czekanie. Sekunda ma 60 kroków.
      const plans = {
        1:[[SAND,40,17,150],[SAND,120,17,150]],
        2:[[STONE,[4,21,130,77],90]],
        3:[[OIL,80,33,70],[WATER,80,33,70],[SAND,80,33,70]],
        4:[[COOL,[46,63,110,63],180],[COOL,[110,63,46,63],180],[SAND,[50,22,110,22],40]],
        5:[[STONE,[5,38,130,79],90],[HEAT,21,29,120]],
        6:[[HEAT,80,49,150],[HEAT,[60,103,100,103],600]],
        7:[[HEAT,40,100,420],[COOL,130,8,60],[HEAT,40,100,420],[COOL,130,8,60]],
        8:[[180],[ERASE,80,105,10],[60],[COOL,80,105,90]],
        9:[[STONE,[80,21,27,76],60],[STONE,[80,21,132,76],60]],
        10:[[HEAT,89,77,12],[420],[HEAT,89,35,12]],
        11:[[COOL,26,100,240],[HEAT,132,100,480]],
        12:[[STONE,[145,25,90,54],60],[STONE,[90,54,50,80],40],[420],[COOL,[20,99,48,99],480]],
        13:[[HEAT,40,105,600],[COOL,130,8,60],[HEAT,40,105,600],[COOL,130,8,60],[HEAT,40,105,400],[COOL,[100,112,145,112],420]],
        14:[[STONE,[12,38,54,78],60],[STONE,[148,38,105,78],60],[HEAT,21,29,120],[HEAT,138,29,120]]
      };
      function play(n, plan, seed) {
        setup(n);
        assisted = false; prediction = SAND; randomState = seed;
        let stable = 0;
        const tickOver = () => { step(); stable = measure() ? stable+1 : 0; return failure || stable>20; };
        for (const [what, ...rest] of [...plan,[1800]]) {
          const steps = rest.at(-1) ?? what, [x,y,X=x,Y=y] = Array.isArray(rest[0]) ? rest[0] : rest.slice(0,2);
          if (rest.length) tool = what;
          for (let i = 1; i<=steps; i++) {
            if (rest.length) brush(Math.round(x+(X-x)*i/steps),Math.round(y+(Y-y)*i/steps),tool,radius());
            if (tickOver()) return failure || "won";
          }
        }
        return "stuck";
      }
      const boards = Object.entries(plans).map(([n,plan]) => [+n,play(+n,plan,7919)]).filter(([,end]) => end!=="won");
      const tally = (wait, y) => {
        const ends = {};
        for (let i = 0; i<24; i++) {
          // Lód może stać w otworze albo tuż obok, także wtedy, gdy woda ledwie płynie: szczelna zapora to szczelna zapora.
          const end = play(8,[[wait],[ERASE,80,y,1],[60+20*(i%4)],[COOL,[72,80,88][i%3],y,90]],7919+104729*i);
          ends[end] = (ends[end]||0)+1;
        }
        return JSON.stringify(ends);
      };
      return {boards, oil:{calm:tally(60,105), patient:tally(300,105), rushed:tally(1,105), top:tally(180,56)}};
    });
    assert(!boards.length,`Plansze nie do przejścia drogą z podpowiedzi: ${JSON.stringify(boards)}`);
    assert(oil.calm==='{"won":24}' && oil.patient==='{"won":24}',`Dobra droga na planszy z olejem przegrywa przypadkiem: ${JSON.stringify(oil)}`);
    assert(oil.rushed==='{"dirty":24}' && oil.top==='{"dirty":24}',`Pośpiech albo górny korek wygrywa planszę z olejem: ${JSON.stringify(oil)}`);
    assert(!events.pageErrors.length,`Błędy strony: ${events.pageErrors.join("; ")}`);
    return "14 plansz drogą z podpowiedzi i 96 prób na planszy z olejem";
  } finally {
    await ctx.close();
  }
}
