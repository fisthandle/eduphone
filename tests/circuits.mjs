// Niezależny elektryk dla testów „Warsztatu Elektryka”: prąd liczy z praw Ohma i Kirchhoffa, bez kodu gry, i znajduje wszystkie
// ułożenia planszy z dziurami. Czego plansza uczy, widać po tym, bez czego nie ma rozwiązania, więc lista numerów jest zbędna.
const SIDES = [[0,-1],[1,0],[0,1],[-1,0]];
const ENDS = {bend:[0,1], tee:[0,1,2], spdt:[3,0,2]}; // pozostałe części są proste
const OHMS = {wire:.02, bend:.02, tee:.02, copper:.04, foil:.12, switch:.03, spdt:.03, battery:.25,
  bulb:10, kitchen:10, bedroom:10, garden:10, pencil:10, fan:8, buzzer:15}; // drewno i guma nie przewodzą
const LAMPS = ["bulb","kitchen","bedroom","garden"], LEVERS = ["switch","spdt"], MATERIALS = ["copper","foil","pencil","wood","rubber"];
export const isLever = kind => LEVERS.includes(kind);
export const ends = p => (ENDS[p.kind] || [3,1]).map(d => (d+p.rot)%4);
export function beside({cols},i,d) {
  const [dx,dy] = SIDES[d], x = i%cols+dx;
  return x<0 || x>=cols ? -1 : i+dx+dy*cols;
}

// Prąd przez każdą część w amperach (od pierwszego końca do drugiego, w trójniku największy z ramion).
export function currents(parts,cols) {
  const nodes = new Map(), arms = [];
  const node = key => nodes.has(key) ? nodes.get(key) : nodes.set(key,nodes.size).size-1;
  parts.forEach((p,i) => {
    if (!p || !OHMS[p.kind]) return;
    const pins = ends(p).map(d => node([2*(i%cols)+SIDES[d][0],2*Math.floor(i/cols)+SIDES[d][1]].join())), ohms = OHMS[p.kind];
    if (p.kind==="tee") for (const pin of pins) arms.push({i,a:pin,b:node("środek "+i),ohms,volts:0});
    else if (p.kind==="spdt") arms.push({i,a:pins[0],b:pins[p.on ? 2 : 1],ohms,volts:0});
    else if (p.kind!=="switch" || p.on) arms.push({i,a:pins[0],b:pins[1],ohms,volts:p.kind==="battery" ? 3 : 0});
  });
  // W każdym węźle suma prądów wynosi zero. Znikomy upływ do ziemi ustala napięcie luźnych kawałków.
  const n = nodes.size, m = Array.from({length:n},(_,k) => Array.from({length:n+1},(_,j) => j===k ? 1e-7 : 0));
  for (const {a,b,ohms,volts} of arms) {
    m[a][a] += 1/ohms; m[b][b] += 1/ohms; m[a][b] -= 1/ohms; m[b][a] -= 1/ohms;
    m[a][n] -= volts/ohms; m[b][n] += volts/ohms;
  }
  for (let k=0; k<n; k++) {
    let best = k;
    for (let r=k+1; r<n; r++) if (Math.abs(m[r][k])>Math.abs(m[best][k])) best = r;
    [m[k],m[best]] = [m[best],m[k]];
    for (let r=0; r<n; r++) if (r!==k && m[r][k]) {
      const f = m[r][k]/m[k][k];
      for (let j=k; j<=n; j++) m[r][j] -= f*m[k][j];
    }
  }
  const volt = k => m[k][n]/m[k][k], amps = parts.map(() => 0);
  for (const {i,a,b,ohms,volts} of arms) {
    const now = (volt(a)-volt(b)+volts)/ohms;
    if (Math.abs(now)>Math.abs(amps[i])) amps[i] = now;
  }
  return amps;
}

// Co się dzieje w obwodzie: "ok" (cel spełniony), "zwarcie", "spalona" albo "nic".
function verdict({goal,cols},parts) {
  const at = (...kinds) => parts.flatMap((p,i) => kinds.includes(p?.kind) ? [i] : []);
  const lamps = at(...LAMPS), levers = at(...LEVERS), cells = at("battery"), fans = at("fan"), bells = at("buzzer");
  const runs = Array.from({length:2**levers.length},(_,mask) => {
    const amps = currents(parts.map((p,i) => levers.includes(i) ? {...p,on:!!(mask>>levers.indexOf(i)&1)} : p),cols).map(Math.abs);
    const watts = i => 10*amps[i]**2, bright = i => watts(i)>=.65, spins = i => amps[i]>.28, rings = i => amps[i]>.12;
    return {mask,amps,watts,bright,rings,dark:i => watts(i)<.001,short:cells.some(i => amps[i]>3.2),burnt:lamps.some(i => watts(i)>1.089),
      works:lamps.every(bright) && fans.every(spins) && bells.every(rings)};
  });
  const wrong = runs.find(r => r.short) ? "zwarcie" : runs.find(r => r.burnt) ? "spalona" : "nic", all = test => runs.every(test);
  if (goal==="fix") return runs.some(r => r.works && !r.short && !r.burnt) ? "ok" : wrong;
  if (wrong!=="nic") return wrong;
  const [one] = runs, count = {light:1,repair:1,parallel:2,house:3}[goal], sixVolts = r => cells.length===2 && cells.every(i => r.amps[i]>.2);
  const [kitchen] = at("kitchen"), [bedroom] = at("bedroom"), garden = at("garden"), [graphite] = at("pencil");
  const rooms = r => r.bright(kitchen) && (r.mask ? r.bright(bedroom) : r.dark(bedroom));
  const ok = count ? lamps.length===count && one.works :
    goal==="series" ? lamps.length===2 && lamps.every(i => one.watts(i)>.15) :
    goal==="budget" ? lamps.length===2 && fans.length===1 && one.works :
    goal==="protect" ? sixVolts(one) && one.works && (lamps.length===2 || lamps.length===1 && one.amps[graphite]>.2) :
    goal==="wind" ? fans.length===1 && one.works :
    goal==="torch" ? levers.length===1 && lamps.length===1 && all(r => r.mask ? r.works : r.dark(lamps[0])) :
    goal==="or" ? levers.length===2 && bells.length===1 && all(r => r.rings(bells[0])===r.mask>0) :
    goal==="and" || goal==="xor" ? levers.length===2 && lamps.length===1 &&
      all(r => (goal==="and" ? r.mask===3 : r.mask%3>0) ? r.works : r.dark(lamps[0])) :
    goal==="rooms" ? levers.length===1 && kitchen>=0 && bedroom>=0 && all(rooms) :
    goal==="final" ? levers.length===1 && kitchen>=0 && bedroom>=0 && garden.length===2 && all(r => rooms(r) && sixVolts(r) && garden.every(r.bright)) : false;
  return ok ? "ok" : "nic";
}

const same = p => p.kind+":"+(p.kind==="battery" ? ends(p) : ends(p).sort()).join("");
const TURNS = Object.fromEntries([...Object.keys(OHMS),"wood","rubber"].map(kind =>
  [kind,[0,1,2,3].filter((rot,_,all) => all.findIndex(r => same({kind,rot:r})===same({kind,rot}))===rot)]));

// Wszystkie ułożenia tacy w dziurach, w których końce części się schodzą (trójnik może mieć jeden luźny).
function arrangements(board) {
  const {holes} = board, parts = [...board.parts], left = {...board.stock}, found = [];
  const loose = (i,k) => ends(parts[i]).filter(d => {
    const j = beside(board,i,d);
    return parts[j] ? !ends(parts[j]).includes((d+2)%4) : !(holes.indexOf(j)>k);
  }).length;
  (function put(k) {
    if (k===holes.length) {
      if (holes.every(i => !parts[i] || loose(i,k)<=(parts[i].kind==="tee" ? 1 : 0))) found.push({parts:[...parts],verdict:verdict(board,parts)});
      return;
    }
    const i = holes[k];
    put(k+1);
    for (const kind in left) if (left[kind]) for (const rot of TURNS[kind]) {
      parts[i] = {kind,rot,on:false};
      left[kind]--;
      if (loose(i,k)<=(kind==="tee" ? 1 : 0)) put(k+1);
      left[kind]++;
      parts[i] = null;
    }
  })(0);
  return found;
}

// Plansza z danych gry: znaki obwodu czyta `preset` z gry, więc test nie ma własnej kopii plansz.
export const readBoards = page => page.evaluate(() => ({
  boards:LEVELS.map(({id,goal,place,layout,missing,free,cols,rows,stock}) => {
    const signs = Array.from({length:cols*rows},(_,i) => layout ? layout[Math.floor(i/cols)]?.[i%cols] ?? " " : ".");
    return {id,goal,place,missing,free,cols,rows,signs,
      stock:Object.fromEntries(Object.entries(stock).map(([kind,n]) => [kind,Math.min(n,99)])),
      parts:signs.map(ch => preset[ch] ? {kind:preset[ch][0],rot:preset[ch][1],on:"Oo".includes(ch)} : null),
      holes:signs.flatMap((ch,i) => ch==="." ? [i] : [])};
  }),
  route:ROUTE.map(lv => lv.id),
  chapters:CHAPTERS.map(([,ids]) => ids),
}));

// Obwody na dużej pustej siatce. Wielka litera leży poziomo, mała pionowo: bateria, lampka, klucz (s), dzwonek (z),
// kuchnia, sypialnia (m), ogród i wiatrak (f). „<” i „>” to przełączniki schodowe.
const CIRCUITS = {
  6: ["┌B┐","l.l","└─┘"], 7: ["┌B┐","├L┤","└L┘"], 8: ["┌B┐","├K┤","s.│","└M┘"], 9: ["┌B┐","s.s","└L┘"],
  10: ["┌B┐","z.│","├S┤","└S┘"], 11: ["┌BB┐","└LL┘"], 12: ["┌B┐","└F┘"],
  14: [".┌┐.","┌<>┐","│└┘│","└BL┘"], 15: ["┌B┐","├L┤","├L┤","└F┘"], 16: ["┌┬┐","gbk","│├┤","gbm","││s","└┴┘"],
};
export const SHORTS = {53:4, 5:7, 13:11}; // przewód, który robi zwarcie w popsutych instalacjach
const DRAWN = {"└":["bend",0],"┌":["bend",1],"┐":["bend",2],"┘":["bend",3],"├":["tee",0],"┬":["tee",1],"┤":["tee",2],"┴":["tee",3],
  "─":["wire",0],"│":["wire",1],"<":["spdt",0],">":["spdt",2]};
const LETTERS = {b:"battery",l:"bulb",s:"switch",z:"buzzer",k:"kitchen",m:"bedroom",g:"garden",f:"fan"};
const drawn = ch => ch==="." ? [] : DRAWN[ch] || [LETTERS[ch.toLowerCase()],Number(ch===ch.toLowerCase())];

// Do każdej planszy: jej rozwiązania i wszystko, co da się na niej ułożyć (na dużej siatce sam rysunek).
export function study(board) {
  const {id,cols,holes,parts} = board, judge = parts => ({parts,verdict:verdict(board,parts)});
  if (SHORTS[id]) return {...board,all:[judge(parts)],good:[judge(parts.with(SHORTS[id],null))]};
  if (!CIRCUITS[id]) { const all = arrangements(board); return {...board,all,good:all.filter(a => a.verdict==="ok")}; }
  const drawing = parts.map((_,i) => { const [kind,rot] = drawn(CIRCUITS[id][Math.floor(i/cols)]?.[i%cols] ?? "."); return kind ? {kind,rot} : null; });
  return {...board,all:[judge(drawing)],good:[judge(drawing)]};
}
// Czego plansza uczy: rzeczy, które ma każde jej rozwiązanie, i kłopoty, w które da się na niej wpaść.
const TASKS = {wind:"wiatr w obie strony", and:"oba klucze", or:"jeden z dwóch kluczy", rooms:"klucz jednej lampki", xor:"schody", final:"dwa obwody naraz"};
export function uses({goal,cols,holes,parts,stock,all,good}) {
  const needs = (...kinds) => good.length && good.every(a => holes.some(i => kinds.includes(a.parts[i]?.kind)));
  const risks = verdict => all.some(a => a.verdict===verdict);
  const inLine = ({parts}) => {
    const amps = currents(parts.map(p => p && {...p,on:true}),cols).map(Math.abs), at = (...kinds) => parts.flatMap((p,i) => kinds.includes(p?.kind) ? [amps[i]] : []);
    const things = at(...LAMPS,"fan","buzzer");
    return things.length>1 && things.every(now => Math.abs(now-at("battery")[0])<.01);
  };
  return [holes.length && (parts.some(Boolean) ? "dziura" : "pusta siatka"), needs("bend") && "kolanko",
    (needs("switch") || parts.some(p => isLever(p?.kind) && !p.on)) && "wyłącznik", MATERIALS.some(kind => stock[kind]) && "z czego to jest",
    needs("battery") && "bateria", risks("spalona") && "za mocna bateria",
    good.length && good.every(a => a.parts.filter(p => p?.kind==="battery").length===2) && "dwie baterie",
    needs("pencil") && "ołówek chroni", risks("zwarcie") && "zwarcie", good.length && good.every(inLine) && "jedna za drugą",
    needs("tee") && "trójnik", needs(...LAMPS) && "żarówka", TASKS[goal]].filter(Boolean);
}
// Najmniej części, które trzeba położyć. Próbki i zwarcie to jedno miejsce.
export const effort = ({holes,good}) => good.length ? Math.min(...good.map(a => holes.filter(i => a.parts[i]).length)) || 1 : 1;
