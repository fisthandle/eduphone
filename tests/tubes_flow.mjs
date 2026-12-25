// „Wieża rur”: trasa rozdziałami, po jednej nowej rzeczy. Rozwiązania liczy osobny model reguł, a nowe plansze przechodzi palec.
import {gentleCurve} from "./curve.mjs";
// Najkrótsze rozwiązania po numerach plansz: numer ze starego zapisu ma nadal znaczyć tę samą planszę.
const MOVES = [3,4,5,5,8,9,11,10,13,15,13,12,15,18,18,14,19,22,22,20,15,17,17,17,18,19,20,20,22,22,22,23,24,24,24,25, 4,4,7,8];

// Górną postać wolno przełożyć do pustej rury albo na taką samą. Gotowa jest rura pełna jednakowych postaci.
function shortest({cap,tubes}) {
  const same = tube => tube.every(who => who===tube[0]), key = all => all.map(String).sort().join("|"), seen = new Set([key(tubes)]);
  for (let edge=[{all:tubes,path:[]}]; edge.length;) {
    const next = [];
    for (const {all,path} of edge) {
      if (all.every(tube => !tube.length || tube.length===cap && same(tube))) return path;
      all.forEach((from,i) => all.forEach((to,j) => {
        if (i===j || !from.length || to.length===cap || to.length && to.at(-1)!==from.at(-1) || !to.length && same(from)) return;
        const after = all.map((tube,k) => k===i ? tube.slice(0,-1) : k===j ? [...tube,from.at(-1)] : tube), name = key(after);
        if (!seen.has(name)) { seen.add(name); next.push({all:after,path:[...path,[i,j]]}); }
      }));
    }
    edge = next;
  }
}

export async function tubesFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const ctx = await browser.newContext({viewport:{width:411,height:840},hasTouch:true,isMobile:true}), page = await ctx.newPage();
  // Zapis sprzed rozdziałów: siedem plansz za nami, na dziewiątej zużyte obie podpowiedzi, dalej otwarte do dziesiątej.
  const stateBox = {raw:'{"mode":"sort","solved":[0,1,2,3,4,5,6],"maxUnlocked":7,"curLevel":7,"hintsUsedByLevel":{"8":2},"courseSig":"36:1m8ek9f"}'};
  const {events} = await attachKidsEnv(page,{stateBox});
  await page.goto("https://kids.local/wieza-rur/index.html",{waitUntil:"load"});
  await startGame(page);
  const {levels,chapters} = await page.evaluate(() => ({levels:LEVELS,chapters:CHAPTERS})), path = chapters.flat(), ways = levels.map(shortest);
  assert(new Set(path).size===MOVES.length && path.length===MOVES.length,"trasa zgubiła albo powtarza planszę: "+path);
  ways.forEach((way,id) => assert(way?.length===MOVES[id] && levels[id].opt===MOVES[id],"plansza "+(id+1)+" to już inna plansza albo ma złą liczbę ruchów: "+way?.length));
  gentleCurve(assert,"rury",chapters,{effort:id => MOVES[id], uses:id => {
    const {cap,tubes} = levels[id], teams = new Set(tubes.flat()).size, spare = tubes.filter(tube => !tube.length).length;
    return [teams>2 && "trzecia postać", cap>3 && "wyższa rura", teams>3 && "czwarta postać", teams>4 && "piąta postać", teams>5 && "szósta postać",
      teams>3 && spare<2 && "tylko jedna pusta rura"];
  }});

  const label = () => page.textContent("#lvlLabel"), place = id => page.locator("#lvlPickerGrid button").nth(path.indexOf(id));
  const begun = () => JSON.parse(events.actions.filter(a => a.action==="level_start").at(-1).detail);
  // Nowe plansze czekają na początku swoich rozdziałów. „Dalej” prowadzi od jednej do drugiej, z pominięciem zaliczonych.
  const missing = path.filter(id => id>6).slice(0,6), turn = missing.at(-1);
  assert([36,37,38,39].every(id => missing.includes(id)) && turn<36,"po starym zapisie najpierw idą nowe plansze, potem reszta: "+missing);
  for (const id of missing) {
    const step = path.indexOf(id)+1, start = begun();
    assert(await label()===step+"/"+path.length && start.level===id+1 && start.step===step,"po zaliczonych planszach gra otwiera "+await label()+" "+JSON.stringify(start));
    assert(start.practice===MOVES[id]<5 && start.scored===!start.practice,"zła ocena planszy "+step+": "+JSON.stringify(start));
    if (id===turn) break;
    for (const tube of ways[id].flat()) await page.tap(`.pipe-col[data-idx="${tube}"]`);
    const result = events.levels.at(-1);
    assert(result?.success && result.level===id+1 && result.moves===MOVES[id] && !result.mistakes,"zły wynik planszy "+step+": "+JSON.stringify(result));
    await goNext(page,"#nextBtn");
  }
  assert(events.levels.length===5,"„Dalej” nie prowadzi przez kolejne braki: "+events.levels.length);
  // Na liście zostało otwarte wszystko, do czego dziecko doszło, zaliczenia i zużyte podpowiedzi. Koniec trasy jest zamknięty.
  await page.tap("#lvlLabel");
  const looks = id => place(id).evaluate(b => b.className);
  for (const id of [...Array(10).keys(),36,37,38,39]) assert(!(await looks(id)).includes("locked") && (await looks(id)).includes("done")===(id<8 || id>35),"plansza "+(id+1)+" ma na liście stan: "+await looks(id));
  assert((await looks(path.at(-1))).includes("locked"),"stary zapis otwiera całą trasę");
  await place(8).tap();
  assert(await label()===(path.indexOf(8)+1)+"/"+path.length && !/\d/.test(await page.textContent("#hintBtn")),"plansza 9 odzyskała podpowiedzi: "+await page.textContent("#hintBtn"));
  assert(!events.pageErrors.length,events.pageErrors.join("; "));
  await ctx.close();
  return path.length+" plansz w "+chapters.length+" rozdziałach";
}
