// Model warsztatu z olejem w koparce, niezależny od gry: bierze z niej tylko dane misji, a drogi i szanse liczy sam.
// Tłok rusza się ćwiartkami skoku. Wysokość liczymy w ćwiartkach najcieńszego cylindra, więc 124 piksele to 16.
const UNIT = 124/16, SIZE = /^c\d/, SPRING = /^s\d/, key = st => Object.values(st).join();

export function workshop({lifts = [], shelf = [], arm, y, hand = 4, latch, glass, red, wall, platform, weight = 2, ...job}) {
  const loads = lifts.map(([,weight,goal,more]) => ({weight,goal,...more})), pairs = loads.length>1;
  const start = {oil:job.oil ?? true,air:job.bubble ?? false,hose:job.hose ?? true,flap:job.check ?? !job.simple,c:job.area ?? 1,s:job.spring ?? 8,
    ...arm ? {at:y<210 ? "góra" : "kopiec",full:false,done:false} : {side:0,stroke:0,burst:false,open:false,h:loads.map(l => (l.at ?? 0)/UNIT)}};
  const parts = [...shelf,...start.air ? ["bąbel"] : []];
  const aligned = (st, i) => { const {goal,level} = loads[i], h = st.h[i]*UNIT; return level ? Math.abs(h-goal)<=level : h>=goal-.01; };
  // Flaga (once) trzyma się dopiero na samej górze. Niżej spada razem z tłokiem, a także przy zmianie cylindra i po obróceniu kurka.
  const slips = st => loads[st.side]?.once && !aligned(st,st.side);
  const raise = (st, h) => ({...st,h:st.h.with(st.side,h)});
  const won = st => arm ? st.done : !st.burst && !st.open && loads.every((_,i) => aligned(st,i));

  function push(st, to) {
    if (to<=st.stroke || st.burst || !st.hose) return st;
    if (!st.oil || st.air) return raise({...st,stroke:to},st.air ? 2*to : 0);
    const {weight,goal,level} = loads[st.side], can = hand/st.c, stuck = latch && !st.side && !aligned(st,1), press = stuck ? can : Math.min(weight,can);
    if (press>st.s) return {...st,stroke:to};   // zawór puszcza olej do zbiornika
    if (glass && press>5) return {...st,burst:true};
    const go = Math.min(to-st.stroke,((level ? 124 : goal)/UNIT-st.h[st.side])/st.c);
    return stuck || weight>can || st.open || go<=0 ? st : raise({...st,stroke:st.stroke+go},st.h[st.side]+go*st.c);
  }
  function pull(st) {
    if (!st.stroke || st.burst) return st;
    const back = {...st,stroke:0};
    return !st.oil || st.air ? raise(back,0) : st.flap && !slips(st) ? back : raise(back,Math.max(0,st.h[st.side]-st.stroke*st.c));
  }
  function fit(st, id) {
    if (id==="hose") return {...st,hose:true};
    if (id==="check") return {...st,flap:true};
    if (SPRING.test(id)) return {...st,s:+id[1],...arm ? {} : {burst:false}};
    if (SIZE.test(id)) return {...st.flap && !slips(st) ? st : raise(st,0),stroke:0,c:+id[1]};
    if (id==="oil" ? st.oil || st.air || !st.hose : !st.air) return st;
    return {...st,...id==="oil" ? {oil:true} : {air:false},...arm ? {} : {stroke:0,h:loads.map(() => 0)}};
  }
  const turn = st => ({...slips(st) ? raise(st,0) : st,side:1-st.side,open:false});
  // Ramię wisi w jednym z czterech miejsc. Mur przepuszcza tylko górą, a z ładunkiem dopiero wtedy, gdy klapka trzyma olej.
  function lead(st, to) {
    const across = [st.at,to].filter(at => at==="kopiec" || at==="góra").length===1;
    const over = ["góra","nad celem"].includes(st.at) && (!st.full || st.flap);
    return !st.oil || st.air || st.s<(st.full ? weight : 1) || across && wall && !over ? st : {...st,at:to};
  }
  function bucket(st) {
    if (!st.hose || !st.oil || st.air || !st.full && st.at!=="kopiec") return st;
    return {...st,full:!st.full,done:st.full && (st.at==="nisko" || st.at==="nad celem" && !platform)};
  }
  // Wszystkie gesty z tego stanu, także te bez skutku. Tłok zatrzymuje się w pół drogi tylko przy moście, który ma stanąć na kresce.
  // Zielony kurek kieruje olej do drugiego ładunku, a czerwony go spuszcza, więc liczy się też wysokość, na której się go zakręci.
  // blind losuje za gracza na ślepo: tłok idzie zawsze do oporu, a czerwony kurek zakręca się byle gdzie.
  function gestures(st, blind) {
    const {level} = loads[st.side] ?? {}, high = st.open ? Math.ceil(st.h[st.side]) : 0;
    const moves = arm ? [["łyżka",bucket(st)],...["kopiec","góra","nad celem","nisko"].map(to => [to,lead(st,to)])]
      : [...(level && !blind ? [4,1,2,3] : [4]).map(q => ["tłok "+q,push(st,q)]),["tłok 0",pull(st)]];
    if (pairs) moves.push(["zielony",turn(st)]);
    if (st.open) for (const h of blind ? [blind(high+1)] : Array(high).keys()) moves.push(["czerwony "+h,raise({...st,open:false},Math.min(h,st.h[st.side]))]);
    else if (red) moves.push(["czerwony",{...st,open:true}]);
    return [...moves,...parts.map(id => [id,fit(st,id)])];
  }
  // Najkrótsza droga w gestach do stanu, o który chodzi. ban zabrania gestów, a bez drogi nie ma wyniku.
  function solve(ban = () => false, from = start, end = won) {
    const seen = new Set([key(from)]), fresh = st => { const k = key(st); return !seen.has(k) && seen.add(k); };
    for (let edge=[[from,[]]]; edge.length;) {
      const done = edge.find(([st]) => end(st));
      if (done) return {path:done[1],last:done[0]};
      edge = edge.flatMap(([st,path]) => gestures(st).filter(([id,next]) => !ban(id) && fresh(next)).map(([id,next]) => [next,[...path,id]]));
    }
  }
  // Udział wygrywających ustawień: każda część założona albo nie, jedna ze sprężyn, cylinder osobno dla każdego ciężaru i ciężar na początek.
  function settings() {
    const choice = (kind, now) => { const mine = shelf.filter(id => kind.test(id)); return mine.length ? [...new Set([now,...mine])] : [""]; };
    let ways = ["hose","bąbel","oil","check"].filter(id => parts.includes(id)).reduce((all,id) => all.flatMap(way => [way,[...way,id]]),[[]]);
    for (const list of [choice(SPRING,"s"+start.s),...lifts.map(() => choice(SIZE,"c"+start.c))]) ways = ways.flatMap(way => list.map(id => [...way,id]));
    const order = pairs ? [[0,1],[1,0]] : [[0]], fixed = id => id==="zielony" || parts.includes(id);
    const works = (way, sides) => {
      const sizes = way.splice(way.length-loads.length);
      let st = way.filter(Boolean).reduce(fit,start);
      if (arm) return !!solve(fixed,st);
      for (const side of sides) {
        if (st.side!==side) st = turn(st);
        if (sizes[side] && sizes[side]!=="c"+st.c) st = fit(st,sizes[side]);
        st = solve(fixed,st,at => !at.open && !at.burst && aligned(at,side))?.last;
        if (!st) return false;
      }
      return won(st);
    };
    return {good:ways.reduce((sum,way) => sum+order.filter(sides => works([...way],sides)).length,0),all:ways.length*order.length};
  }
  // Ile razy na sto wygrywa ten, kto dotyka wszystkiego po równo. Losy są za każdym razem te same.
  function luck(budget, games = 400) {
    let seed = 7, wins = 0;
    const random = n => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)%n; };
    for (let i=0; i<games; i++) {
      let st = start;
      for (let n=0; n<budget && !won(st); n++) { const all = gestures(st,random); st = all[random(all.length)][1]; }
      if (won(st)) wins++;
    }
    return 100*wins/games;
  }
  // Gracze na ślepo: w kółko od lewej do prawej albo najpierw wszystkie części (na końcu największe), a potem pełne skoki przy każdym ciężarze.
  function plays(list, budget) {
    let st = start;
    for (let i=0; i<budget && !won(st); i++) st = gestures(st,() => 0).find(([name]) => name.startsWith(list[i%list.length]))?.[1] ?? st;
    return won(st);
  }
  const strokes = Array(6).fill(["tłok 4","tłok 0"]).flat();
  const bots = {
    "po kolei":budget => !arm && plays([...parts,"tłok 4","tłok 0",...pairs ? ["zielony"] : [],...red ? ["czerwony"] : []],budget),
    "wszystko na maksa":() => plays([...parts,"bąbel","oil",...arm ? ["kopiec","łyżka","góra","nad celem","łyżka"] : [...strokes,"zielony",...strokes,"zielony",...strokes]],99)
  };
  // Czego trzeba, żeby w ogóle dało się wygrać: z zepsutą albo nieruszoną częścią nie ma już żadnej drogi.
  const fails = (change, ban) => !workshop({...job,lifts,shelf,arm,y,hand,latch,glass,red,wall,platform,weight,...change}).solve(ban);
  const broken = (id, change) => fails({shelf:shelf.filter(one => one!==id),...change});
  const uses = () => [
    broken("oil",{oil:false}) && "olej",
    (arm || job.hose===false) && broken("hose",{hose:false}) && "wąż",
    start.air && fails({},id => id==="bąbel") && "bąbel",
    (start.flap || shelf.includes("check")) && broken("check",{check:false}) && "klapka",
    fails({},id => SIZE.test(id)) && "cylinder",
    fails({},id => id==="zielony") && "kurek",
    fails({},id => SPRING.test(id)) && "sprężyna",
    latch && "rygiel",
    loads.some(l => l.level) && fails({red:false},id => /^tłok [123]/.test(id)) && "do kreski",
    platform && fails({},id => id==="nisko") && "delikatnie"
  ].filter(Boolean);
  return {solve,settings,luck,bots,uses};
}
