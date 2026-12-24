// Przebieg krótkiego kursu: dotknięta skrzynia wzywa hak, potem jedzie jak w misjach. Wózek zatrzymuje się nad polami.
const near = u => yard.at.findIndex(a => Math.abs(a-u)<=.55);
const stops = () => [MODEL.start,...yard.at];
const nearestStop = u => stops().reduce((a,b) => Math.abs(b-u)<Math.abs(a-u) ? b : a);
function glide(to, speed, dt) {
  x += clamp(to-x,-speed*dt,speed*dt);
  return x===to;
}
// Co poszło nie tak, lektor mówi najwyżej na dwóch planszach. Potem wystarczą obraz i podpis.
function tell(key) {
  if (KidsVoice.introduce(key,level)) say(key); else caption(key);
}
function fail(reason, key) {
  mistakes++;
  KB.logAction("mistake",{level,reason,failed:true});
  playSfx("blocked");
  tell(key);
}
// Dotknięcie, z którego nic nie wynika, pokazuje, co można wziąć albo postawić.
function nudge() {
  const first = stored(yard,yard.decks)[0] ?? yard.decks.find(stack => stack.length)?.at(-1);
  const iron = !yard.open && !yard.hung.length;
  highlight = held>=0 ? "load" : iron ? "iron0" : "crate"+first;
  highlightUntil = time+1.2;
  playSfx("blocked");
  caption(held>=0 ? "lower" : iron ? "iron" : "lift");
}
// Skrzynia z haka, wskazana drugi raz w magazynie, wraca na swoje miejsce. Każda inna najpierw na nią poczeka.
function order(i) {
  if (i===undefined) return nudge();
  if (i===yard.last && ["catching","lifting","lowering","releasing","returning"].includes(phase)) return;
  // Ze środka stosu nic się nie wyjmie, więc hak bierze wierzchnią.
  want = yard.decks.find(stack => stack.includes(i))?.at(-1) ?? i;
  aim = null;
  moves++;
  playSfx("hydraulic");
  KB.logAction("order",{level,crate:yard.set[want]});
}
function hangIron(k) {
  if (k===undefined) return nudge();
  if (yard.open) { playSfx("blocked"); caption("course"); return; }
  yard.hung = yard.hung.includes(k) ? yard.hung.filter(j => j!==k) : [...yard.hung,k];
  ballast = sum(yard.hung.map(j => yard.irons[j]));
  moves++;
  playSfx("iron");
  KB.logAction("counterweight",{level,ballast});
}
// Zielona strzałka i dotknięcie haka: pusty hak bierze skrzynię, a z ładunkiem stawia ją pod sobą.
function act() {
  const f = near(x);
  if (phase==="empty") return order(yard.decks[f]?.at(-1) ?? stored(yard,yard.decks)[0]);
  moves++;
  if (danger || Math.abs(angle)>.012) { playSfx("blocked"); caption(danger<0 ? "empty" : "front"); return; }
  aim = null;
  if (f<0 && x<=MODEL.start+.65) { x = MODEL.start; playSfx("lower"); enter("returning"); }
  else if (f<0 || !room(yard,yard.decks,f)) { playSfx("blocked"); caption("aim"); }
  else { x = yard.at[f]; playSfx("lower"); enter("lowering"); KB.logAction("winch",{level,phase,x,mass}); }
}
function hop(way) {
  const from = aim ?? x, all = way>0 ? stops() : stops().reverse();
  const next = all.find(u => (u-from)*way>.1);
  if (next===undefined) return playSfx("blocked");
  want = -1;
  aim = next;
  moves++;
  playSfx("trolley");
}
// Wózek, winda i pokład ruszają się same także wtedy, gdy dziecko tylko patrzy.
function steer(dt) {
  const y = yard, called = phase==="empty" ? want : phase==="catching" ? y.last : -1;
  const from = y.decks.findIndex(stack => stack.includes(called));
  y.hang = y.hang.map((t,k) => clamp(t+(y.hung.includes(k) ? dt : -dt)/.3,0,1));
  // Winda wozi jedną skrzynię naraz.
  const free = i => from<0 && y.rise.every((t,j) => j===i || !t);
  y.rise = y.rise.map((t,i) => clamp(t+(i===called && free(i) ? dt : -dt)/.55,0,1));
  if (phase==="empty" && want>=0) {
    if (!y.open) { y.open = true; playSfx("iron"); KB.logAction("course",{level,ballast}); }
    // Przechylony dźwig niczego nie podniesie.
    else if (!danger && glide(from<0 ? MODEL.start : y.at[from],8,dt) && (from>=0 || y.rise[want]===1)) {
      mass = y.set[y.last = want];
      want = -1;
      enter("catching");
    }
  } else if (phase==="empty" && y.irons.length && y.open && !danger && !y.decks.flat().length) {
    // Wszystko wróciło do magazynu, więc przeciwwagę wolno zmienić.
    y.open = false;
    playSfx("iron");
  } else if (["empty","carrying"].includes(phase) && (!drag || pull)) {
    // Dziecko wybrało inną skrzynię, więc ta z haka najpierw wraca.
    const to = want>=0 ? MODEL.start : aim;
    if (to!==null && glide(to,phase==="empty" ? 8 : 4.5,dt)) {
      if (want<0) { if (!pull) aim = null; }
      else if (!danger && Math.abs(angle)<=.012) { playSfx("lower"); enter("returning"); }
    }
  }
  // Skrzynia oddaje ciężar pokładowi stopniowo, gdy hak ją stawia, i tak samo go zabiera.
  const f = near(x), rests = phase==="lowering" || phase==="lifting" && y.off>=0 ? mass-tension() : 0;
  const pulls = lean(y,y.decks)+(y.mast && f>=0 ? rests*Math.round((y.at[f]-y.mast)/1.1) : 0);
  y.sink += (aboard(y,y.decks)+rests-y.sink)*Math.min(1,7*dt);
  y.sway += ((pulls-y.turn)*46-y.sway*8)*dt;
  y.turn += y.sway*dt;
  // Konstrukcja stęka, zanim stopa się uniesie, a woda bulgocze, zanim wejdzie na pokład.
  const wet = y.mast ? dip(y,y.turn)/.8 : 0, strain = Math.max(Math.abs(physics().cm)/span()/.88,wet);
  if (strain>1 && !groan && !danger) playSfx(wet>1 ? "gurgle" : "groan");
  groan = strain>(groan ? .94 : 1);
}
function advanceYard() {
  const y = yard, lifted = () => y.decks.map(stack => stack.filter(i => i!==y.last));
  switch (phase) {
    case "catching":
      y.off = y.decks.findIndex(stack => stack.includes(y.last));
      y.fresh = y.off<0;
      y.amiss = false;
      y.from = footing(y.last);
      y.decks = lifted();
      held = y.last;
      // Ta skrzynia trzymała barkę w równowadze. Bez niej woda wchodzi na pokład.
      if (sunk(y,y.decks)) soak(y.off); else enter("lifting");
      break;
    case "lifting":
      enter("carrying");
      caption(goalKey());
      break;
    case "returning":
      y.rise[held] = 1;
      if (want===held) want = -1;
      held = -1;
      enter("empty");
      break;
    case "lowering": {
      const f = near(x);
      y.from = landing();
      y.decks = y.decks.map((stack,g) => g===f ? [...stack,held] : stack);
      held = -1;
      playSfx("splash");
      if (sunk(y,y.decks)) soak(f); else enter("releasing");
      break;
    }
    case "rolling":
      // Hak cofa to, od czego woda weszła na pokład: podnosi skrzynię albo odstawia ją na jej miejsce.
      if (held<0) {
        y.off = near(x);
        y.decks = lifted();
        held = y.last;
        enter("lifting");
      } else {
        y.decks = y.decks.map((stack,g) => g===y.off ? [...stack,held] : stack);
        held = -1;
        enter("empty");
      }
      break;
    case "releasing":
      // Szczęśliwa chwila bez wiatru nie wystarczy: dźwig ma ustać z pustym hakiem.
      if (stands(x,0) && !danger && Math.abs(angle)<.005) settle();
      break;
  }
}
function soak(f) {
  yard.trace = {mass,f};
  want = -1;
  enter("rolling");
  playSfx("gurgle");
  fail("water","trim");
}
function settle() {
  const y = yard, over = y.line && aboard(y,y.decks)>y.line;
  if (shipped(y,y.decks)) { y.trace = null; return win(); }
  enter("empty");
  if (!over && stored(y,y.decks).length && !(y.line && y.decks.every(stack => stack.length))) return;
  // Komplet na pokładzie to próba. Późniejsze przestawianie skrzyń to już poprawki.
  y.amiss = true;
  const key = y.line ? "marks" : "crooked";
  if (y.fresh) fail(over ? "over" : y.line ? "short" : "crooked",key); else caption(key);
}
// Statek i barka: wózek sam wraca ze skrzynią do wieży, a w powietrzu zostaje jej ślad.
// Przeciwwaga: kurs zaczyna się od nowa, a plakietka pamięta, z jaką i w którą stronę dźwig poleciał.
function topple() {
  const here = x, way = danger;
  drag?.cancel();
  if (yard.irons.length) {
    const {hung,hang} = yard;
    yard.fell[+(way>0)] = ballast;
    yard = Object.assign(openYard(YARD[level],yard),{hung,hang});
    mission.loads = yard.set;
    resetRig();
  } else {
    x = here;
    yard.trace = {mass,x,f:-1};
    want = -1;
    aim = MODEL.start;
    unstableFor = -1.5;
  }
  tell("again");
}
// Podpowiedź wskazuje jedną rzecz: skrzynię, pole albo odważnik. Niczego nie rusza.
function yardCue(used) {
  if (danger) return [danger<0 ? "empty" : "front","load"];
  if (!yard.open) {
    const swap = ironPlan(yard,stands);
    if (swap.length) return used ? ["iron","iron"+swap[0]] : ["stance","legs"];
    return ["lift","crate0"];
  }
  const next = yardPlan(yard,stands,held)?.[0];
  // Z tą przeciwwagą kurs się nie uda. Trzeba odwieźć skrzynię i zmienić odważniki.
  if (!next) return ["course","crate"+(held<0 ? yard.decks.flat()[0] : held)];
  const [i,f] = next, all = held<0 && !stored(yard,yard.decks).length;
  return [yard.mast ? all ? "crooked" : "mast" : yard.line && used ? "marks" : "lever", held<0 || f<0 ? "crate"+i : "field"+f];
}

const inside = px => dir*(px-X(0))/U;
// Co jest pod palcem: rzecz w magazynie, wieszak, hak ze skrzynią albo pole na pokładzie.
function touched(px, py) {
  const r = rig(), close = (point,rx,ry=rx) => point && Math.abs(point.x-px)<=rx && Math.abs(point.y-py)<=ry;
  const {w,n} = bay(0), j = Math.floor((dir>0 ? px : W-px)/w), k = yard.irons.length;
  if (py>ground && j<n) return j<k ? {kind:"iron",index:j} : {kind:"crate",index:j-k};
  if (k && close({x:X(-MODEL.arm),y:boom+45},34,62)) return {kind:"rack"};
  if (close(r.trolley,28) || close(r.end,28) || close(r.crate,28,r.crate?.h/2+10)) return {kind:"hook"};
  // Skrajne pola mają wolne miejsce z boku, więc środkowe dostaje cały odstęp między nimi.
  const u = inside(px), from = yard.at[0], to = yard.at.at(-1), reach = Math.max(33/U,.75), last = yard.at.length-1;
  if (py<high || u<from-reach || u>to+reach) return {kind:"none"};
  return {kind:"field",index:u<=from+.55 ? 0 : u>=to-.55 ? last : last>1 ? 1 : +(u>(from+to)/2)};
}
function yardDown(ev, px, py) {
  if (["done","rolling"].includes(phase)) return;
  const {kind,index} = touched(px,py), was = {x,aim,want}, top = yard.decks[index]?.at(-1);
  // Gdy skrzynia wisi albo hak już po nią jedzie, pole z miejscem znaczy „tu ją zawieź”.
  const target = kind==="field" && room(yard,yard.decks,index) && (want>=0 || ["catching","lifting","carrying"].includes(phase));
  const crate = kind==="crate" ? index : kind==="field" && !target ? top : undefined;
  drag = window.KidsSafeDrag.begin(ev,{
    captureEl:canvas,
    onMove:(_,g) => {
      if (!g.moved || ["iron","rack"].includes(kind)) return;
      if (crate!==undefined) {
        // Skrzynia ciągnięta z magazynu albo z pokładu od razu jest zamówiona, a wózek jedzie za palcem.
        if (!pull && crate!==held) order(crate);
        pull = true;
        aim = clamp(inside(px+g.dx),MODEL.start,MODEL.end);
      } else if (["carrying","empty"].includes(phase)) {
        want = -1;
        aim = null;
        move(was.x+dir*g.dx/U);
      }
    },
    onEnd:(_,g) => {
      drag = null;
      pull = false;
      if (kind==="iron") hangIron(index);
      else if (kind==="rack") hangIron(yard.hung.at(-1));
      else if (g.moved) {
        if (crate===undefined && !["carrying","empty"].includes(phase)) return;
        aim = nearestStop(aim ?? x);
        moves++;
        playSfx("trolley");
        KB.logAction("trolley",{level,x:aim});
      } else if (kind==="hook") attempt();
      else if (!target) order(crate);
      else if (phase==="carrying" && x===yard.at[index]) attempt();
      else { aim = yard.at[index]; moves++; playSfx("trolley"); }
    },
    onCancel:() => {
      drag = null;
      pull = false;
      ({aim} = was);
      if (phase==="empty") want = was.want;
      if (crate===undefined && ["carrying","empty"].includes(phase)) lastX = x = was.x;
      sync();
    }
  });
}
