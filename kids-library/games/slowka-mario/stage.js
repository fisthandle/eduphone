// Scena misji z misiem: miejsca, rzeczy, przeciąganie i występ kukiełek.
// Zna tylko układ. Co jest poprawne i co mówi lektor, rozstrzyga index.html (stąd bierze `shuffle` i rysunki zabawek).
const Stage = (() => {
  const $ = id => document.getElementById(id);
  const INK = 'stroke="#574339" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
  const layer = (name,art = "",wide = 260) => `<svg class="${name}" viewBox="${-wide/2} -120 ${wide} 310" preserveAspectRatio="xMidYMax meet" ${INK}>${art}</svg>`;

  // Kto stoi na dużej scenie i dostaje rzeczy: środek i wielkość misia.
  const HOSTS = {
    play:{bear:[0,1]}, stool:{bear:[0,1]}, attic:{bear:[0,1]},
    yard:{"small bear":[-88,.56], "big bear":[48,1]}
  };
  const WIDE = {yard:300};
  // Części ciała po prawej stronie; ucho, ręka, kolano i stopa mają też odbicie po lewej.
  const BODY = {ear:[52,-37], nose:[0,12], hand:[82,68], knee:[47,113], foot:[41,168]};
  const DEEDS = {apple:"eat", milk:"drink", ball:"throw", hat:"hat", box:"open"};
  const SIZES = {"big ball":84, "small ball":40, "big hat":118, "small hat":52};
  // Co ustępuje nowej rzeczy, żeby ślad poprzedniej próby nie psuł dobrej odpowiedzi: w pokoju mieści się jeden
  // zwierzak, miś ma naraz jedną rzecz, a na podwórku jedną piłkę i jedną czapkę. Pudło mieści wszystko.
  const GIVES_WAY = {
    home:(old,toy,dest) => zoneOf(old)===dest,
    play:() => true,
    stool:() => true,
    attic:() => false,
    yard:(old,toy,dest) => zoneOf(old)===dest && kindOf(old.dataset.name)===kindOf(toy.dataset.name)
  };

  let room = null, listeners, actors, hosts, route, picked, timers = [];
  let drag = null, frozen = false;

  const toys = () => [...$("scene").querySelectorAll(".toy")];
  const zones = () => [...$("room").querySelectorAll(".zone")];
  const zoneOf = toy => toy.closest(".zone");
  const slotOf = toy => $(toy.dataset.slot);
  const kindOf = name => name.split(" ").pop();
  const zoneNamed = name => zones().find(zone => zone.dataset.zone===name);
  const puppets = () => [...actors.values(),...hosts.values()];
  const spot = (x,y,size) => `--x:${x};--y:${y};--s:${size}`;

  // „red ball” i „ball” to zabawki z misji 7–12, reszta rzeczy jest w things.js.
  function art(name) {
    const kind = kindOf(name), paint = COLORS[name.split(" ")[0]] || COLORS.blue;
    return THINGS[kind] || `<g color="${paint}" fill="${paint}">${DRAWINGS[kind]}</g>`;
  }

  /* ---------- budowa ---------- */
  // Na nowe polecenie wszystko wraca na start, a pokoje zostają na swoich miejscach.
  function show(next,handlers) {
    calm();
    if (next!==room) build(next,handlers);
    route = [];
    pick(null);
    for (const toy of toys()) if (toy.parentElement!==slotOf(toy)) put(toy,slotOf(toy));
    for (const toy of toys()) toy.classList.remove("prize");
    frozen = false;
    refresh();
    for (const puppet of puppets()) puppet.play("listen");
  }

  function build(next,handlers) {
    [room,listeners,actors,hosts,route] = [next,handlers,new Map(),new Map(),[]];
    const home = room.scene==="home", wide = WIDE[room.scene];
    $("scene").style.setProperty("--wide",wide || 260);
    $("room").innerHTML = home
      ? shuffle([...room.props]).map(id => `<div class="prop">${layer("rear",PLACES[id].back)}<div class="zone" data-zone="${id}"></div>${layer("fore",PLACES[id].front)}</div>`).join("")
      : `<div class="prop">${layer("rear",PLACES[room.scene].back,wide)}</div>`;
    for (const [name,[x,z]] of Object.entries(home ? {} : HOSTS[room.scene])) {
      const host = document.createElement("div"), puppet = Bear.create("bear");
      host.className = "host";
      host.style = `--x:${x};--z:${z}`;
      if (room.scene==="stool") host.innerHTML = Object.entries(BODY).flatMap(([part,[x,y]]) =>
        (x ? [0,1] : [1]).map(side => `<div class="zone" data-zone="${part}" data-side="${side}" style="${spot(side ? x : -x,y,50)}"></div>`)).join("");
      else if (room.scene!=="attic") host.innerHTML = `<div class="zone" data-zone="${name}"></div>`;
      host.prepend(puppet.svg);
      $("room").firstChild.append(host);
      hosts.set(name,puppet);
    }
    if (room.scene==="attic") $("room").firstChild.insertAdjacentHTML("beforeend",
      `<div class="crate"><svg viewBox="0 0 200 200" preserveAspectRatio="none" ${INK}>${FURNITURE.bin}</svg><div class="zone" data-zone="box"></div></div>`);
    $("tray").innerHTML = (home ? layer("rear",PLACES[room.toys.length>1 ? "rugs" : "rug"].back) : "")+room.toys.map((_,i) => `<div class="slot" id="slot${i}"></div>`).join("");
    (home ? room.toys : shuffle([...room.toys])).forEach((name,i) => {
      const toy = document.createElement("button");
      toy.className = "toy";
      toy.dataset.name = name;
      toy.dataset.slot = "slot"+i;
      toy.ariaLabel = name;
      if (home) {
        actors.set(toy,Bear.create(name));
        toy.append(actors.get(toy).svg);
      } else toy.innerHTML = `<svg viewBox="0 0 100 100" ${INK}${name.startsWith("small") ? ' style="scale:.48"' : ""}>${art(name)}</svg>`;
      toy.onpointerdown = grab;
      $("slot"+i).append(toy);
    });
    $("scene").onpointerdown = touch;
    $("scene").onclick = tapPlace;
  }

  function leave() {
    if (!room) return;
    drag?.cancel();
    calm();
    room = null;
    $("scene").onpointerdown = $("scene").onclick = null;
    for (const id of ["room","tray"]) $(id).replaceChildren();
  }

  /* ---------- układ ---------- */
  // Rzecz dolatuje na miejsce stamtąd, gdzie ją puszczono albo gdzie leżała.
  function put(toy,dest,from = toy.getBoundingClientRect()) {
    dest.append(toy);
    if (room.scene==="yard" && zoneOf(toy)) {
      const {y,size} = gift(toy);
      toy.style = spot(0,y,Math.max(size,50));
    }
    const actor = actors.get(toy), place = PLACES[dest.dataset.zone] || PLACES.rug;
    actor?.rest(place.stance);
    actor?.hold(place.gives);
    const to = toy.getBoundingClientRect(), dx = from.x+from.width/2-to.x-to.width/2, dy = from.y+from.height/2-to.y-to.height/2;
    toy.classList.add("flying");
    toy.animate([{transform:`translate(${dx}px,${dy}px) scale(${from.width/to.width})`},{transform:"none"}],{duration:Math.min(420,120+Math.hypot(dx,dy)),easing:"cubic-bezier(.3,.9,.4,1)"})
      .finished.then(() => toy.matches(".flying") && land(toy));
    refresh();
  }

  function land(toy) {
    toy.classList.remove("flying");
    refresh();
  }

  // Na podwórku piłka idzie w łapy, a czapka na głowę. Wszystko w jednostkach misia, który ją dostał.
  function gift(toy) {
    const name = toy.dataset.name, size = SIZES[name]/HOSTS.yard[zoneOf(toy).dataset.zone][1];
    return {y:name.endsWith("hat") ? -64+.07*size : name==="big ball" ? 100 : 94, size};
  }

  // Pokoje chowają rzecz, którą miś już wziął, a misie pokazują to, co dostały.
  function refresh() {
    for (const cell of $("room").children) {
      cell.classList.toggle("taken",!!cell.querySelector(".toy"));
      cell.dataset.step = route.indexOf(cell.querySelector(".zone").dataset.zone)+1 || "";
    }
    for (const [name,puppet] of hosts) {
      const given = toys().filter(toy => zoneOf(toy) && !toy.matches(".dragging, .flying") && (room.scene==="stool" || zoneOf(toy).dataset.zone===name));
      const held = given.find(toy => room.scene==="play" || room.scene==="yard" && toy.dataset.name.endsWith("ball"));
      const stance = held ? "hold" : room.scene==="stool" ? "stool" : "stand";
      if (puppet.stance!==stance) puppet.rest(stance);
      puppet.undress();
      if (held && room.scene==="yard") {
        const {y,size} = gift(held);
        puppet.hold(`<g transform="translate(50 50) scale(${1/.62}) translate(0 ${y-92}) scale(${size/100}) translate(-50 -50)">${art(held.dataset.name)}</g>`);
      } else puppet.hold(held && art(held.dataset.name));
      for (const toy of given) {
        const {zone,side} = zoneOf(toy).dataset;
        if (room.scene==="stool") puppet.wear(art(toy.dataset.name),{part:zone,side:+side,x:zone==="ear" ? (+side ? 52 : -52) : 0,y:zone==="ear" ? -37 : zone==="nose" ? 12 : 0,size:zone==="ear" ? 52 : 62,flip:!+side});
        else if (toy!==held) puppet.wear(art(toy.dataset.name),{part:"hat",...gift(toy)});
      }
    }
  }

  function pick(toy) {
    picked?.classList.remove("picked");
    picked = toy;
    toy?.classList.add("picked");
  }

  function move(toy,dest,from) {
    pick(null);
    if (dest===toy.parentElement) return put(toy,dest,from);
    const zone = dest.dataset.zone;
    if (zone) for (const old of toys()) if (old!==toy && zoneOf(old) && GIVES_WAY[room.scene](old,toy,dest)) put(old,slotOf(old));
    if (room.steps) route = zone ? [...route.filter(place => place!==zone),zone].slice(-2) : [];
    put(toy,dest,from);
    Bear.sound("pop");
    listeners.moved(toy.dataset.name,zone || "tray");
  }

  /* ---------- dotyk ---------- */
  // Scena odpowiada już na przyłożenie palca: dziecko może też ciągnąć misia do mleka albo łóżko do misia.
  function touch(ev) {
    Bear.sound("pop");
    if (drag || frozen || ev.target.closest(".toy")) return;
    const {zone,side} = target(ev.clientX,ev.clientY)?.dataset || {};
    for (const puppet of puppets()) puppet.play(side ? zone : "hop",{side:+side});
    listeners.touched();
  }

  // Miejsce pod palcem, a na misiu najbliższa część ciała.
  function target(x,y,toy) {
    const cell = document.elementFromPoint(x,y)?.closest("#scene .prop, #tray");
    if (cell?.id==="tray") return toy && slotOf(toy);
    const [near] = zones().filter(zone => cell?.contains(zone)).map(zone => {
      const r = zone.getBoundingClientRect();
      return {zone,far:Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom))};
    }).sort((a,b) => a.far-b.far);
    return near && (room.scene!=="stool" || near.far<60) ? near.zone : null;
  }

  function grab(ev) {
    if (drag || frozen || !ev.isPrimary) return;
    listeners.touched();
    // Ukryty przycisk poprzedniego widoku może wysłać opóźnione blur.
    document.activeElement?.blur();
    const toy = ev.currentTarget, before = toy.parentElement, actor = actors.get(toy);
    let over = null;
    const light = dest => { over?.classList.remove("over"); over = dest; over?.classList.add("over"); };
    const drop = dest => {
      const from = toy.getBoundingClientRect();
      light(null);
      toy.classList.remove("dragging");
      toy.style.transform = "";
      drag = null;
      move(toy,dest || before,from);
    };
    drag = KidsSafeDrag.begin(ev,{
      onMove(e,{dx,dy,moved}) {
        if (!moved) return;
        if (!toy.classList.contains("dragging")) {
          toy.classList.add("dragging");
          actor?.hold();
          actor?.rest("hang");
          refresh();
        }
        toy.style.transform = `translate3d(${dx}px,${dy}px,0)`;
        light(target(e.clientX,e.clientY,toy));
      },
      onCancel() { drop(before); },
      onEnd(e,{moved}) {
        if (moved) return drop(target(e.clientX,e.clientY,toy));
        drag = null;
        tapToy(toy);
      }
    });
  }

  // Bez przeciągania też się da: stuknięta rzecz sama idzie do jedynego celu, a gdy celów jest kilka, czeka na wskazanie miejsca.
  function tapToy(toy) {
    if (zones().length===1) return move(toy,zoneOf(toy) ? slotOf(toy) : zones()[0]);
    // Zajęte miejsce też jest miejscem: „miś”, a potem łóżko z kotem, znaczy „miś do łóżka”.
    if (picked && picked!==toy && zoneOf(toy)) return move(picked,zoneOf(toy));
    if (toys().length>1) pick(toy);
    actors.get(toy)?.play("hop");
  }
  function tapPlace(ev) {
    if (drag || frozen || ev.target.closest(".toy")) return;
    const toy = toys().length===1 ? toys()[0] : picked, dest = target(ev.clientX,ev.clientY,toy);
    if (toy && dest) move(toy,dest);
  }

  /* ---------- występ ---------- */
  const dim = () => $("scene").querySelectorAll(".acting").forEach(cell => cell.classList.remove("acting"));
  function calm() {
    timers.forEach(clearTimeout);
    timers = [];
    dim();
  }

  // Miś robi to, co ustawiło dziecko. Zwraca czas występu w milisekundach.
  const SHOWS = {
    home() {
      const act = (toy,rate) => {
        toy.closest(".prop").classList.add("acting");
        return actors.get(toy).play(PLACES[zoneOf(toy).dataset.zone].act,{rate});
      };
      if (!room.steps) return Math.max(...toys().filter(zoneOf).map(toy => act(toy)));
      // Dwa miejsca po kolei: miś idzie, robi swoje i idzie dalej.
      const [bear] = toys(), rate = 1.35, walk = 380;
      let at = 0;
      for (const place of route) {
        timers.push(setTimeout(() => { dim(); put(bear,zoneNamed(place)); },at),setTimeout(() => act(bear,rate),at+walk));
        at += walk+Bear.ACTS[PLACES[place].act].s*1000/rate;
      }
      return at;
    },
    play:() => hosts.get("bear").play(DEEDS[zones()[0].firstChild.dataset.name]),
    stool() {
      const {zone,side} = zoneOf(toys().find(zoneOf)).dataset;
      return hosts.get("bear").play(zone,{side:+side});
    },
    attic(ok,prize) {
      const bear = hosts.get("bear"), toy = ok && toys().find(toy => toy.dataset.name===prize);
      if (!toy) return bear.play("peek");
      toy.classList.add("prize");
      bear.hold(art(prize));
      return bear.play("prize");
    },
    yard:ok => Math.max(...[...hosts].filter(([name]) => zoneNamed(name).firstChild).map(([,puppet]) => puppet.play(ok ? "cheer" : "peek")))
  };
  function perform(ok,prize) {
    frozen = ok;
    toys().forEach(land);
    return SHOWS[room.scene](ok,prize);
  }
  function refuse() {
    calm();
    // Kto przerwał występ w połowie trasy, gra dalej stamtąd, gdzie miś właśnie stoi.
    if (room.steps) {
      route = route.slice(0,route.indexOf(zoneOf(toys()[0]).dataset.zone)+1);
      refresh();
    }
    Bear.sound("no");
    for (const puppet of puppets()) puppet.play("shake");
  }

  // Karta z uczuciem: miś w krótkim zdarzeniu, które powtarza się w pętli.
  function event(card,name) {
    const {back,front,hold} = EVENTS[name], puppet = Bear.create("bear");
    card.classList.add("event");
    card.innerHTML = layer("rear",back)+'<div class="host"></div>'+layer("fore",front);
    card.querySelector(".host").append(puppet.svg);
    puppet.hold(hold);
    puppet.play(name,{looped:true});
  }

  return {
    show, leave, perform, refuse, event,
    get dragging() { return !!drag; },
    get route() { return route; },
    cancel() { drag?.cancel(); }
  };
})();
