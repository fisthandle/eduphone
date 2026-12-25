// Łagodna krzywa: na planszy dochodzi najwyżej jedna nowa rzecz i zdąży się powtórzyć, zanim przyjdzie następna.
// chapters — rozdziały trasy z planszami w kolejności, w jakiej widzi je dziecko.
// uses(plansza) — co trzeba na niej umieć, policzone z jej danych albo z rozwiązania, a nie wpisane ręcznie.
// effort(plansza) — miara trudności, np. najkrótsze rozwiązanie: rozdział nie zaczyna się trudniej, niż skończył się poprzedni.
// fewer — rzeczy, którym świadomie wystarcza mniej niż trzy plansze, np. {dzwonek:2}. Dotyczy to także ostatniej nowości na trasie.
export function gentleCurve(assert, name, chapters, {uses, effort, fewer = {}}) {
  const met = {}, practised = thing => met[thing] >= (fewer[thing] ?? 3);
  let step = 0, latest, finish;
  for (const boards of chapters) {
    for (const [i,board] of boards.entries()) {
      const at = `${name}, krok ${++step}: `, needs = [...new Set(uses(board))].filter(Boolean), fresh = needs.filter(thing => !met[thing]);
      assert(fresh.length < 2, at+"naraz dochodzą "+fresh.join(" i "));
      if (fresh.length) {
        assert(!i, at+fresh[0]+" dochodzi w środku rozdziału");
        assert(!latest || practised(latest), `${at}dochodzi ${fresh[0]}, a ${latest} było dopiero na tylu planszach: ${met[latest]}`);
        latest = fresh[0];
      }
      for (const thing of needs) met[thing] = (met[thing] || 0)+1;
      if (!effort) continue;
      const now = effort(board);
      assert(!Number.isNaN(now), at+"trudność planszy nie jest liczbą");
      assert(i || !(now > finish), `${at}rozdział zaczyna się trudniej (${now}), niż skończył się poprzedni (${finish})`);
      finish = now;
    }
  }
  assert(!latest || practised(latest), `${name}: na końcu trasy ${latest} jest tylko na tylu planszach: ${met[latest]}`);
}
