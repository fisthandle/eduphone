// „Słówka”: misje ze słowami i zabawkami, od pierwszego psa do dwóch czerwonych jabłek na stole i zielonego pod krzesłem.
// Gra nie może zapytać o słowo ani pokazać obrazka, którego dziecko na trasie jeszcze nie obejrzało i nie usłyszało.
// Trasę test przechodzi palcem i tylko ze słuchu. Misje z misiem gra bear_flow.mjs.
import {gentleCurve} from "./curve.mjs";
import {player} from "./bear_flow.mjs";

const plain = text => text.toLowerCase().replace(/[!.,]/g,"");
const single = word => word.replace(/^(apple|ball)s$/,"$1");

// „Put two red apples on the table and the green apple under the chair!” → {"on table":["red apple","red apple"],"under chair":["green apple"]}
function understand(sentence) {
  return Object.fromEntries(plain(sentence).replace(/^put /,"").split(" and ").map(part => {
    const [,many,thing,where,place] = part.match(/^(one|two|the) (.+) (in|on|under) the (\w+)$/);
    return [where+" "+place,Array(many==="two" ? 2 : 1).fill(thing.split(" ").map(single).join(" "))];
  }));
}
// Obrazek do usłyszanego słowa albo do „Touch the red car!”.
const card = text => `#cards [data-word="${(text==="Earth" ? text : plain(text).replace(/^touch the /,"")).replaceAll(" ","_")}"]`;

// Czego trzeba, żeby odpowiedzieć, wyczytane ze zdań, które w misji padają.
const NEEDS = {
  "kolor i rzecz":/^touch the/, "zabawki":/^put/, "ile":/ two /, "na":/^put .* on the/, "pod":/ under /, "dwie rzeczy":/^put .* and /,
  "czynność":/^(go|sit|climb|wash|read|eat|drink|throw|open)/, "część ciała":/ on his /, "kolejność":/first/,
  "dwóch bohaterów":/^the (bear|cat) .* and the/, "uczucie":/^he is/, "oprócz":/\bnot?\b/, "komu":/^give/
};
const needs = ({asked}) => ["słowo",...Object.keys(NEEDS).filter(name => asked.some(text => NEEDS[name].test(plain(text))))];

export async function wordsFlow(browser,helpers) {
  const {assert,goNext} = helpers, {open,using} = player(browser,helpers);

  // Co gra pokazuje i o co pyta w każdej misji. Pytania losuje sama gra, kilkaset razy.
  const [chapters,survey,en,pl,topics] = await using(open([411,840],{}),({page}) => page.evaluate(() => [CHAPTERS.map(([,ids]) => ids),ROUTE.map(id => {
    state.missions = {}; level = id; start();
    const shown = meeting ? [...document.querySelectorAll("#cards .card")].map(card => LINES.en[card.dataset.word]) : [];
    if (meeting) $("nextPageBtn").click();
    const asked = new Set(), seen = new Set(), counts = [];
    for (let n=0;n<600;n++) {
      run = {due:{},recent:[]}; task = chooseTask();
      asked.add(LINES.en[task]);
      if (inScene()) continue;
      const cards = choices();
      counts.push(cards.length);
      for (const card of cards) seen.add(LINES.en[card]);
    }
    return {id,shown,asked:[...asked],seen:[...seen],fewest:Math.min(...counts)};
  }),LINES.en,LINES.pl,Object.values(TOPICS).flatMap(topic => topic.words)]));
  const route = chapters.flat(), byId = id => survey.find(mission => mission.id===id), stepOf = id => route.indexOf(id)+1;

  // Słowa na planszy: samo hasło („fire truck”) albo słowa zdania, które mają swój obrazek.
  const taught = new Set(), sentence = text => /^(touch|put|give)/.test(plain(text));
  const inside = text => sentence(text) ? plain(text).split(" ").map(single) : [plain(text)];
  const dictionary = new Set(topics.map(id => plain(en[id])));
  for (const {id,shown,asked,seen,fewest} of survey) {
    const name = "Misja "+id+": ", fresh = new Set(shown.flatMap(inside).filter(word => dictionary.has(word) && !taught.has(word)));
    assert(fresh.size<=8 && shown.length<=8,name+"naraz wchodzi "+fresh.size+" nowych słów");
    fresh.forEach(word => taught.add(word));
    const unknown = [...new Set([...asked,...seen].flatMap(inside))].filter(word => dictionary.has(word) && !taught.has(word));
    assert(!unknown.length,name+"pyta o słowa, których dziecko nie widziało: "+unknown.join(", "));
    assert(asked.length>=4,name+"ma za mało różnych pytań: "+asked.length);
    // Cztery dobre odpowiedzi z rzędu przy co najmniej pięciu obrazkach albo zabawkach i miejscach: zgadywanie nie wystarcza.
    assert(fewest>=5 || !seen.length || id===18,name+"daje do wyboru tylko "+fewest+" obrazków");
  }
  const missing = [...dictionary].filter(word => !taught.has(word));
  assert(!missing.length,"Tych słów żadna misja nie pokazuje: "+missing.join(", "));
  assert(route.length===43 && new Set(route).size===43 && Array.from({length:20},(_,i) => i+1).every(id => route.includes(id)),"Trasa zgubiła dawną misję: "+route);
  // Misja to cztery dobre odpowiedzi z rzędu, więc każda nowość ma co najmniej cztery próby.
  gentleCurve(assert,"Słówka",survey.map(mission => Array(4).fill(mission)),{uses:needs});

  // Trasa palcem: obejrzyj nowe słowa, posłuchaj, odpowiedz cztery razy, dalej.
  const walk = (size,save,ids) => using(open(size,save),async g => {
    const {page,said} = g, called = () => page.evaluate(() => document.querySelector("#nextPageBtn").matches(".call"));
    let answers = 0;
    // Zasadę z karty słychać raz. Nowe słowa czekają potem w ciszy, a ↺ niczego nie powtarza.
    if (byId(ids[0]).shown.length) await g.tap("#resetBtn");
    assert(said.filter(({text}) => text===pl.flash).length===+!!byId(ids[0]).shown.length,"Na wejściu słychać: "+JSON.stringify(said));
    for (const id of ids) {
      const {level,step,scored} = g.actions("level_start").at(-1), {shown} = byId(id);
      assert(level===id && step===stepOf(id) && scored,"Zamiast misji "+id+" jest "+JSON.stringify({level,step,scored}));
      if (shown.length) {
        assert(await page.isHidden("#checkBtn") && await page.isHidden("#hintBtn"),"Misja "+id+" pyta, zanim pokaże nowe słowa");
        for (const text of shown) {
          assert(!await called(),"Misja "+id+" zaprasza do pytań, zanim wszystko słychać");
          const from = said.length;
          await g.tap(card(text));
          const word = Object.keys(en).find(key => en[key]===text);
          assert(JSON.stringify(said.slice(from).map(({text,lang}) => [text,lang]))===JSON.stringify([[text,"en-US"],[pl[word],"pl-PL"]]),"Obrazek „"+text+"” mówi: "+JSON.stringify(said.slice(from)));
        }
        assert(await called(),"Misja "+id+" po obejrzeniu słów nie zaprasza do pytań");
        await g.tap("#nextPageBtn");
      }
      const heard = new Set();
      for (let n=1;n<=4;n++) {
        const order = g.english();
        assert(!heard.has(order),"Misja "+id+" dwa razy pyta o to samo: "+order);
        heard.add(order);
        assert(await page.isVisible("#checkBtn") && await page.isDisabled("#checkBtn"),"Misja "+id+": ✓ świeci, zanim coś wybrano");
        if (/^put/i.test(order)) {
          for (const [place,things] of Object.entries(understand(order))) for (const thing of things) await g.drag(`#tray .toy[data-name$="${thing}"]`,g.zone(place));
        } else await g.tap(card(order));
        await g.tap("#checkBtn");
        assert(g.actions("answer").length===++answers,"Misja "+id+" nie uznaje: "+order);
        if (n<4) { await page.clock.fastForward(500); await g.settle(); }
      }
      const result = g.events.levels.at(-1);
      assert(result.success && result.level===id && !result.mistakes && await page.textContent("#result")==="Misja "+stepOf(id)+" · 4/4","Zły wynik misji "+id+": "+JSON.stringify(result));
      if (id===ids.at(-1)) break;
      await goNext(page,"#againBtn");
      await g.settle();
    }
    return JSON.parse(g.stateBox.raw);
  });
  const known = route.slice(0,route.indexOf(13)), third = Math.ceil(known.length/3);
  const parts = [[411,840],[360,740],[840,385]].map((size,i) => {
    const from = i*third;
    return walk(size,i ? {mode:"quiz",completed:route.slice(0,from)} : {},known.slice(from,from+third));
  });

  // Dawny zapis z 20 misjami: zaliczenia zostają, a gra pokazuje po kolei to, co nowe.
  const old = async () => {
    const before = Array.from({length:20},(_,i) => i+1);
    const {completed,mission} = await walk([411,840],{mode:"quiz",deck:"food",mission:20,completed:before,courseSig:"20:1mnq6a4",hintsByLevel:{3:2}},[21,22,23]);
    assert(completed.join()===[...before,21,22,23].join() && mission===24,"Dawny zapis zgubił misje: "+completed+", dalej "+mission);
  };

  // Kto skończył przy fiszkach, wraca do fiszek, a do misji prowadzi gwiazdka.
  const flashcards = () => using(open([411,840],{mode:"learn",deck:"home"}),async g => {
    const star = '[data-mode="quiz"]', called = () => g.page.evaluate(sel => document.querySelector(sel).matches(".call:not(.active)"),star);
    for (const nr of [1,2]) await g.tap(`#cards .card:nth-child(${nr})`);
    assert(!await called(),"Gwiazdka woła za wcześnie");
    await g.tap("#cards .card:nth-child(3)");
    assert(await called(),"Po trzech fiszkach gwiazdka nie zaprasza do misji");
    await g.tap(star);
    assert(await g.mission()===21 && !await called() && await g.page.isVisible("#nextPageBtn"),"Gwiazdka nie otwiera pierwszej misji");
  });

  // Pudła, plansza ze znanymi słowami po trzecim i podpowiedź, która mówi po polsku.
  const mistakes = () => using(open([411,840],{mode:"quiz",completed:[21]}),async g => {
    const {page,said} = g, since = from => said.slice(from).map(part => part.text).join("|"), words = byId(22).shown;
    assert(await g.mission()===22,"Zapis z pierwszą misją nie otwiera drugiej");
    await g.tap("#nextPageBtn");
    const order = g.english(), key = text => Object.keys(en).find(key => en[key]===text), other = words.filter(word => word!==order);
    for (const [i,wrong] of other.slice(0,3).entries()) {
      const from = said.length;
      await g.tap(card(wrong));
      await g.tap("#checkBtn");
      if (i<2) assert(since(from)===pl.again+"|"+order,"Po pudle słychać: "+since(from));
    }
    assert(byId(21).shown.includes(g.english()) && (await page.textContent("#promptTxt")).startsWith("↻") && await page.isHidden("#hintBtn"),"Po trzech pudłach nie ma łatwiejszego słowa: "+g.english());
    await g.tap(card(g.english()));
    await g.tap("#checkBtn");
    await page.clock.fastForward(500);
    assert(g.english()===order && !g.events.levels.length,"Po łatwym słowie nie wraca pytanie");
    for (const left of [1,0]) {
      const from = said.length;
      await g.tap("#hintBtn");
      assert(since(from)===pl[key(order)]+"|"+order && await page.textContent("#hintBtn")==="💡"+left,"Podpowiedź: "+since(from));
    }
    await g.tap("#resetBtn");
    await g.tap("#hintBtn");
    assert(g.actions("hint_blocked").length===1 && await page.isVisible("#checkBtn"),"Reset odnowił podpowiedzi albo cofnął do oglądania słów");
    await using(open([411,840],g.stateBox),async again => {
      assert(await again.mission()===22 && await again.page.isVisible("#checkBtn") && await again.page.textContent("#hintBtn")==="💡0","Ponowne wejście zgubiło misję albo odnowiło podpowiedzi");
    });
  });

  // Trzy ekrany: nowe słowa, pytania, zabawki, lista misji i fiszki.
  const screens = () => using(open([411,840],{}),async g => {
    const {page} = g;
    for (const [width,height] of [[411,840],[360,740],[840,385]]) {
      await page.setViewportSize({width,height});
      for (const id of [21,37,27,4,3,43,12]) {
        await page.evaluate(id => { state.missions = {}; mode = "quiz"; level = id; start(); },id);
        for (const part of ["słowa","pytanie"]) {
          await g.settle();
          const bad = await g.misfits();
          assert(!bad,"Misja "+id+" ("+part+") na "+width+"×"+height+": "+bad);
          if (await page.isVisible("#nextPageBtn")) await g.tap("#nextPageBtn");
        }
      }
      await g.tap("#lvlLabel");
      const list = await g.misfits(true);
      assert(!list && await page.locator("#lvlPicker .p-btn").count()===43,"Lista misji na "+width+"×"+height+": "+list);
      await page.locator("#lvlPicker .p-btn").first().scrollIntoViewIfNeeded();
      await g.tap("#lvlPicker .p-btn");
      assert(await g.mission()===21,"Z listy nie da się wybrać pierwszej misji");
      await g.tap('[data-mode="learn"]');
      const bad = await g.misfits();
      assert(!bad,"Fiszki na "+width+"×"+height+": "+bad);
    }
  });

  const done = await Promise.allSettled([...parts,old(),flashcards(),mistakes(),screens()]), failed = done.filter(part => part.reason).map(part => part.reason.message);
  assert(!failed.length,failed.join("; "));
  return `${known.length} misji palcem ze słuchu, ${dictionary.size} słów najpierw obejrzanych, dawny zapis, fiszki, pudła, 3 ekrany`;
}
