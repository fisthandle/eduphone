// „Stocznia i Łódź”: basen, barka i okręt podwodny. Każda rzecz przychodzi najpierw sama, a dopiero potem razem z innymi.
// Ustawienia barek liczy tu fizyka samej gry, wszystkie co do jednego. Okręt prowadzi sternik, a obok niego ktoś, kto naciska byle co.
// Wszystkie wyprawy przechodzi prawdziwy palec, a zegar stoi i rusza tylko na polecenie testu.
import {gentleCurve} from "./curve.mjs";
import {NARROW,PHONE,SCREENS,playground} from "./finger.mjs";

// Działa w stronie. Co sternik naciska teraz: ["valve",±1], ["drive",±1] albo nic. Najpierw głębokość, potem śruba.
function helmsman() {
  const s = state, next = s.gates.find(g => !g.got), passing = s.gates.some(g => g.got && Math.abs(s.x-g.x)<(SUB_W+GATE_W)/2);
  if (done || Math.abs(s.impulse)>1) return;
  if (next && !(passing && s.end)) {
    const off = (next.chest ? 1.1 : next.depth)-s.depth, speed = clamp(2*off,-.48,.48)-current(s.x);
    const fill = clamp(5+Math.round(speed/.16)-(s.treasure ? 2 : 0),0,10);
    if (fill!==s.ballast) return ["valve",Math.sign(fill-s.ballast)];
    if (Math.abs(off)>(next.chest ? .13 : .05)) return;
  }
  const way = (next ? next.x : s.end)-s.x;
  if (Math.abs(way)>5) return ["drive",Math.sign(way)];
}

// Działa w stronie. Zna każdą wyprawę: ile ustawień wygrywa, co psuje pozostałe i jak radzi sobie ktoś, kto nie patrzy.
function survey(helmsman) {
  let seed = 7;
  const random = () => (seed = seed*48271%2147483647)/2147483647, wins = (n,play) => { let won = 0; for (let i=0;i<n;i++) won += !!play(); return won/n; };
  // W basenie na ślepo: każda rzecz do wody albo nie. Dobry układ jest jeden, a gdy nic nie przeszkadza, wystarczy wrzucić wszystko.
  const pool = () => ({blind:mission.all ? 1 : .5**mission.things.length,pick:!mission.all});
  // Plastelina na ślepo: do pięciu dotknięć albo szarpnięć w dowolną stronę.
  const clay = () => ({load:mission.load,blind:wins(400,() => {
    state = newClay();
    for (let pulls=Math.floor(6*random());pulls;pulls--) {
      if (random()<.5) mould(state.width,state.height+6);
      else mould(state.width+280*(random()-.5),state.height+140*(random()-.5));
    }
    state.cargo = mission.load>0;
    return clayDraft()<state.height;
  })});
  function barge() {
    const {cargo} = mission, {width,depth,rows} = state.route, ships = mission.alone ? [state.hull] : [...fleet()], setups = [];
    const end = () => {
      const {deepest,hull} = trim();
      return state.crates.some(c => c.slot===null) ? "missing" : deepest>=deckHeight ? "wet" : hull.beam>width ? "wide" : deepest>depth ? "shallow" : "win";
    };
    // Skrzynie przeniesione prosto w dół, tak jak stoją na pomoście.
    const straight = hull => {
      state = newShip();
      state.hull = hull ?? state.hull;
      const {cx} = shipLayout();
      state.crates.forEach((_,i) => previewCrate(i,cx+clamp(cargoHome(i).x-cx,-105,105),onShip(0,0).y));
      return {end:end(),slots:state.crates.map(c => c.slot)};
    };
    const first = straight(), largest = straight(ships.at(-1)).end;
    for (const hull of ships) for (let code=0;code<3**cargo.length;code++) {
      const slots = cargo.map((_,i) => Math.floor(code/3**i)%3-1);
      if ([-1,0,1].some(slot => slots.filter(s => s===slot).length>rows)) continue;
      state.hull = hull;
      state.crates.forEach((c,i) => { c.slot = slots[i]; });
      setups.push({hull,slots,end:end(),spare:Math.min(deckHeight,depth)-trim().deepest});
    }
    const good = setups.filter(s => s.end==="win");
    return {first,largest,blind:good.length/setups.length,best:good.reduce((a,b) => b.spare>a.spare ? b : a,good[0]),
      choice:ships.length>1,balance:setups.some(s => s.end!=="win" && good.some(g => g.hull===s.hull)),
      narrow:ships.some(i => hulls[i].beam>width),shallow:setups.some(s => s.end==="shallow"),floors:cargo.length>3};
  }
  function dive() {
    const sail = (steer,seconds) => {
      load(level);
      let decisions = 0, last;
      for (let i=0;i<120*seconds && !done;i++) {
        const press = i%12===0 && steer(i/12);
        if (press) {
          if (press[0]==="valve") valve(press[1]); else state.impulse = press[1]*STEP;
          decisions += press[0]==="valve" || press.join()!==last;   // kilka stuknięć śruby pod rząd to jeden rejs
          last = press.join();
        }
        stepSub(1/120);
      }
      return done && {decisions,mistakes};
    };
    const keys = [["valve",-1],["valve",1],...(state.end ? [["drive",-1],["drive",1],["drive",1]] : [])];
    return {pilot:sail(helmsman,120),blind:wins(30,() => sail(tick => tick%6===0 && keys[Math.floor(keys.length*random())],60)),
      hover:mission.rings.some(d => d<1),drive:!mission.dive,rocks:!mission.dive && !mission.open,current:!!mission.current,loot:!mission.dive && mission.rings.includes(1)};
  }
  return Object.fromEntries(PATH.map(id => {
    load(id);
    return [id,{id,mode,practice:!!mission.practice,...{tank:pool,clay,ship:barge,sub:dive}[mode]()}];
  }));
}

export async function shipyardFlow(browser,{attachKidsEnv,startGame,goNext,assert}) {
  const GAME = "stocznia-i-lodz", {using} = playground(browser,{attachKidsEnv,startGame,assert});
  const {trips,path,chapters} = await using(GAME,null,PHONE,async ({page}) => {
    assert(await page.evaluate(() => level)===1,"Pierwsza wyprawa dziecka to "+await page.evaluate(() => level));
    return page.evaluate(`({path:PATH,chapters:CHAPTERS,trips:(${survey})(${helmsman})})`);
  });
  const stepOf = id => path.indexOf(id)+1, percent = x => Math.round(100*x)+"%";
  assert(path.length===36 && new Set(path).size===36 && !path.includes(17) && Array.from({length:16},(_,i) => i+1).every(id => path.includes(id)),"Trasa zgubiła dawną wyprawę: "+path);

  // Trzy miejsca, każde ze swoją miarą trudności: basen z plasteliną, barka i okręt.
  function curve() {
    const place = ids => ({tank:"basen",clay:"basen",ship:"barka",sub:"okręt"})[trips[ids[0]].mode], places = chapters.map(place);
    assert(places.join().match(/^(basen,)+(barka,)+(okręt,?)+$/),"Miejsca stoczni są pomieszane: "+places);
    const route = name => chapters.filter(ids => place(ids)===name).map(ids => ids.map(id => trips[id]));
    gentleCurve(assert,"Basen",route("basen"),{
      fewer:{basen:1,"tylko pływające":2,plastelina:1,"ciężarek":2},
      uses:t => t.mode==="tank" ? ["basen",t.pick && "tylko pływające"] : ["plastelina",t.load && "ciężarek"]
    });
    // Barka: trudność to odwrotność udziału dobrych ustawień, a powyżej 30% każda jest tak samo łatwa.
    gentleCurve(assert,"Barka",route("barka"),{
      fewer:{barka:1,"wybór barki":2},
      uses:t => ["barka",t.balance && "równowaga",t.choice && "wybór barki",t.narrow && "wąska brama",t.shallow && "mielizna",t.floors && "piętra"],
      effort:t => t.blind>.3 ? 0 : +(1/t.blind).toFixed(1)
    });
    gentleCurve(assert,"Okręt",route("okręt"),{
      fewer:{zanurzanie:1,zawis:2,śruba:2},
      uses:t => ["zanurzanie",t.hover && "zawis",t.drive && "śruba",t.rocks && "skały",t.current && "prąd",t.loot && "skarb"],
      effort:t => t.blind>.3 ? 0 : t.pilot.decisions
    });
    for (const id of path) {
      const t = trips[id], at = "Krok "+stepOf(id)+" (wyprawa "+id+"): ";
      assert(t.practice===t.blind>.3,at+"na ślepo udaje się w "+percent(t.blind)+" prób, a wyprawa "+(t.practice ? "nie jest" : "jest")+" oceniana");
      if (t.mode==="ship") assert(t.best && (t.practice || t.largest!=="win"),at+(t.best ? "wygrywa największa barka i skrzynie prosto w dół" : "nie ma dobrego ustawienia"));
      if (t.mode==="sub") assert(t.pilot && !t.pilot.mistakes,at+"sternik "+(t.pilot ? "zahacza o skały" : "nie dopływa do końca"));
    }
    // Pierwsza naturalna próba pokazuje nową rzecz: przechył, za małą barkę, wąską bramę i mieliznę.
    const shown = chapters.filter(ids => place(ids)==="barka").map(([id]) => trips[id].first.end);
    assert(shown.join()==="win,wet,wet,wide,shallow,win","Pierwsza próba na początku rozdziałów barki kończy się tak: "+shown);
  }

  const look = (page,fn,arg) => page.evaluate(fn,arg), over = page => look(page,() => done);
  const onScreen = (page,at) => look(page,([x,y]) => { const box = canvas.getBoundingClientRect(); return [box.x+x,box.y+y]; },at);
  async function spot(page,key,i = 0) {
    const at = await look(page,([key,i]) => { const t = targets.find(t => t.key===key && t.i===i); return t && [t.x,t.y]; },[key,i]);
    assert(at,"na ekranie nie ma: "+key+" "+i);
    return onScreen(page,at);
  }
  const carry = (g,from,to) => g.drag(from,[(from[0]+to[0])/2,(from[1]+to[1])/2],to);

  const play = {
    async tank(g) {
      const {page,wait} = g, floating = await look(page,() => state.items.map(b => MATERIALS[b.id].rho<1));
      for (const i of floating.keys()) await carry(g,await spot(page,"item",i),await onScreen(page,await look(page,([i,n]) => [W*(i+.5)/n,simEnv.yWater],[i,floating.length])));
      await wait(6000);   // ciężkie rzeczy opadają na dno kilka sekund
      if (await look(page,() => mission.all)) return 0;
      assert(!await over(page),"Wygrana, choć na dnie leży coś ciężkiego");
      for (const i of floating.keys()) if (!floating[i]) await carry(g,await spot(page,"item",i),await onScreen(page,await look(page,i => { const {x,y} = rack(i); return [x,y]; },i)));
      await wait(2000);
      return 0;
    },
    // Najpierw tak, jak jest: kulka tonie, a niska łódka z ciężarkiem nabiera wody. Dopiero potem lepienie.
    async clay(g) {
      const {page,wait,touch} = g, dry = () => look(page,() => clayDraft()<state.height-1);
      if (await look(page,() => mission.load)) await carry(g,await spot(page,"weight"),await onScreen(page,await look(page,() => [W/2,simEnv.yWater-90])));
      await wait(2500);
      assert(await look(page,() => state.water>0 && !done && state.cargo===mission.load>0),"Bez lepienia plastelina nie nabiera wody");
      for (let i=0;i<24 && !await dry();i++) {
        const side = i%2 ? -1 : 1, edge = await spot(page,"edge",side);
        if (i%3) await touch(edge); else await carry(g,edge,[edge[0]+30*side,edge[1]-20]);
        await wait(150);
      }
      await wait(2500);
      return 0;
    },
    async ship(g,id) {
      const {page,wait,touch} = g, {first,best} = trips[id];
      const stow = async slots => {
        const now = await look(page,() => state.crates.map(c => c.slot));
        for (const [i,slot] of slots.entries()) if (now[i]!==null && now[i]!==slot) await carry(g,await spot(page,"crate",i),await onScreen(page,await look(page,i => { const {x,y} = cargoHome(i); return [x,y]; },i)));
        for (const [i,slot] of slots.entries()) if (now[i]!==slot) {
          await carry(g,await spot(page,"crate",i),await onScreen(page,await look(page,slot => { const {x,y} = onShip(slot*60,-28-56*state.crates.filter(c => c.slot===slot).length); return [x,y]; },slot)));
          await wait(50);
        }
      };
      const sail = async () => { await touch(await spot(page,"sail")); await wait(1700); };
      let mistakes = 0;
      if (first.end!=="win" && chapters.some(ids => ids[0]===id)) {
        await stow(first.slots);
        await wait(1600);
        await sail();
        const reason = g.actions("retry").at(-1)?.reason;
        assert(!await over(page) && reason===first.end,"Pierwsza próba prosto w dół miała się skończyć na „"+first.end+"”, a jest „"+reason+"”");
        mistakes++;
      }
      if (await look(page,() => state.hull)!==best.hull) await touch(await spot(page,"hull",best.hull));
      await stow(best.slots);
      if (await look(page,() => state.water)) await touch(await spot(page,"pump"));
      await wait(200);
      await sail();
      return mistakes;
    },
    async sub(g) {
      const {page,wait,touch} = g;
      for (let i=0;i<900 && !await over(page);i++) {
        const press = await page.evaluate(`(${helmsman})()`);
        if (press) await touch(await spot(page,...press));
        await wait(100);
      }
      return 0;
    }
  };
  async function trip(g,id) {
    const start = g.actions("level_start").at(-1), t = trips[id];
    assert(start.level===id && start.step===stepOf(id) && !!start.practice===t.practice && start.scored===!t.practice,"zamiast wyprawy "+id+" jest "+JSON.stringify(start));
    assert(await g.page.textContent("#lvlLabel")==="⚓ "+stepOf(id),"Licznik wyprawy "+id+": "+await g.page.textContent("#lvlLabel"));
    await g.wait(50);
    const mistakes = await play[t.mode](g,id), result = g.events.levels.at(-1);
    assert(await over(g.page) && result?.level===id && result.success && result.mistakes===mistakes,"Wyprawa "+id+" po dobrej próbie: "+JSON.stringify(result)+" "+JSON.stringify(await look(g.page,() => state)).slice(0,300));
  }

  // Na każdym ekranie co trzecia wyprawa. Resztę zapis ma już za sobą, więc gra prowadzi po brakach.
  const route = (size,third) => {
    const mine = path.filter((_,i) => i%3===third), rest = path.filter(id => !mine.includes(id));
    return using(GAME,{lang:"pl",missionIdx:rest[0]-1,hints:{},done:rest},size,async g => {
      for (const id of mine) {
        await trip(g,id);
        if (id!==mine.at(-1)) await goNext(g.page,"#next");
      }
      assert(JSON.parse(g.stateBox.raw).done.join()===[...rest,...mine].join() && g.events.course.join()==="36,36","Zapis po trasie: "+g.stateBox.raw+" "+g.events.course);
    });
  };

  // Dawny zapis z 16 wyprawami: nic nie ginie, gra prowadzi po nowych, a ten sam cel nie brzmi dwa razy.
  const oldSave = () => using(GAME,{courseSig:"16:lq4y9c",lang:"pl",missionIdx:15,hints:{4:2,18:1},hintsAtWin:{4:1},done:Array.from({length:16},(_,i) => i+1)},NARROW,async g => {
    assert(g.events.course.join()==="16,36","Rodzic widzi "+g.events.course);
    for (const id of [18,19,20,21,22]) { await trip(g,id); await goNext(g.page,"#next"); }
    const {done,hints,hintsAtWin} = JSON.parse(g.stateBox.raw), goal = await look(g.page,() => LINES.pl.m21), spoken = g.events.speaks.filter(s => s.text===goal).length;
    assert(done.length===21 && hints[4]===2 && hints[18]===1 && hintsAtWin[4]===1 && await look(g.page,() => level)===23,"Dawny zapis po pięciu nowych: "+g.stateBox.raw);
    assert(spoken===1,"„"+goal+"” na wyprawach 21, 22 i 23 brzmi "+spoken+" razy");
  });

  // Uchwyty każdej wyprawy mieszczą się w kadrze. Lista prowadzi trasą, w trzech miejscach, a na końcu jest wolna stocznia.
  const list = size => using(GAME,{lang:"pl",missionIdx:6,hints:{},done:path.filter(id => id!==30)},size,async g => {
    const {page,tap} = g, lost = [];
    for (const id of path) {
      const out = await look(page,id => { load(id); return targets.filter(t => t.x<22 || t.x>W-22 || t.y<22 || t.y>H-22).map(t => t.key+" "+[t.x,t.y].map(Math.round)); },id);
      if (out.length) lost.push(id+": "+out);
    }
    assert(!lost.length,"poza kadrem: "+lost.join("; "));
    await tap("#lvlLabel");
    const {rows,small} = await look(page,() => {
      const buttons = [...document.querySelectorAll("#picker button")], bad = b => {
        b.scrollIntoView({block:"nearest"});
        const r = b.getBoundingClientRect();
        return r.width<44 || r.height<44 || r.left<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight || r.left<68 && r.top<56;
      };
      return {rows:[...document.querySelectorAll("#pickerGrid div")].map(row => [...row.children].map(b => b.textContent).join()),small:buttons.filter(bad).map(b => b.textContent)};
    });
    const expected = ["tank clay","ship","sub"].map(modes => path.filter(id => modes.includes(trips[id].mode)).map(id => (id===30 ? "" : "★")+stepOf(id)).join());
    assert(rows.join("|")===[...expected,"➜"].join("|") && !small.length,"Lista wypraw: "+rows.join("|")+", nie do trafienia: "+small);
    await look(page,() => document.querySelector("#pickerGrid div:last-child button").scrollIntoView({block:"nearest"}));
    await tap("#pickerGrid div:last-child button");
    const yard = g.actions("level_start").at(-1);
    assert(yard.level===17 && yard.scored===false && !("step" in yard) && await page.isVisible("#tabs"),"Wolna stocznia: "+JSON.stringify(yard));
  });

  curve();
  await Promise.all(SCREENS.map(route));
  await Promise.all([oldSave(),...SCREENS.map(list)]);
  const hardest = Math.min(...path.filter(id => trips[id].mode==="ship").map(id => trips[id].blind));
  return path.length+" wypraw palcem, na najtrudniejszej barce wygrywa "+(100*hardest).toFixed(1)+"% ustawień, okręt najwyżej "+Math.max(...path.map(id => trips[id].pilot?.decisions || 0))+" decyzji sternika";
}
