// Kalendarz: koło dnia, tygodnia i roku, a nad nim okno, za którym płynie czas.
// Zapis, trasa, wygrana, podpowiedzi i lektor są wspólne z zegarem i siedzą w index.html.
const Calendar = (() => {
  const FIRST = 30, ids = CALENDAR_LEVELS.map((_,i) => FIRST+i);
  const R = CalendarRules, el = id => document.getElementById(id);
  const picture = (name,label = "") => `<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#${name}"/></svg>${label}`;
  // Rozdziały na liście plansz: obrazek i zakres numerów.
  const chapters = [];
  CALENDAR_CHAPTERS.forEach(([art,count]) => {
    const from = chapters.flatMap(chapter => chapter.ids).length;
    chapters.push({art,ids:ids.slice(from,from+count)});
  });
  let level, board, place, marks, hold, motion, queued;
  let picked, shown;              // obrazek wybrany dotknięciem i ten powiększony na środku koła
  let spin = 0, aim = 0;          // kąt koła teraz i po zatrzymaniu
  let area, tokens = new Map();   // wymiary na ekranie i obrazki

  const slots = () => R.slots(board);
  // Obrazek to rysunek zajęcia albo widok z okna: zdjęcie o danej godzinie, drzewo w danej porze roku, miesiąc.
  const TREES = {treeWinter:0,treeSpring:4,treeSummer:6,treeAutumn:9};
  const SEASONS = {treeWinter:"season0",treeSpring:"season1",treeSummer:"season2",treeAutumn:"season3"};
  const [photo,month] = ["photo@","month@"].map(kind => card => card.startsWith(kind));
  const scenic = card => photo(card) || month(card) || card in TREES;
  const value = card => +card.split("@")[1];
  const name = card => photo(card) ? tr("photo") : month(card) ? tr("month"+value(card)) : tr(SEASONS[card] || "pic_"+card.split("@")[0]);
  // Miejsce najbliżej wskaźnika przy danym kącie koła. W tygodniu to dzisiejszy dzień.
  function top(turn) {
    const away = i => Math.abs(delta(-turn,R.angle(board,i)));
    return slots().map((_,i) => i).reduce((a,b) => away(b)<away(a) ? b : a);
  }
  const now = () => top(aim);
  const at = card => place[card];
  const waiting = () => board.cards.filter(card => at(card)===undefined);
  function slotName(i) {
    const t = slots()[i];
    return tr(board.wheel==="week" ? "day"+t : board.wheel==="year" ? "month"+t : period(t*60));
  }
  // Miesiąca, który trzeba dopiero położyć, koło nie podpisuje ani nie nazywa.
  const secret = i => board.cards.includes("month@"+i);

  // Która chwila jest za oknem, gdy koło stoi pod danym kątem.
  function moment(turn) {
    if (board.wheel==="day") return {month:board.month || 9,hour:mod(-turn/15,24)};
    if (board.wheel==="week") return {month:board.month,hour:mod(10-turn/360*7*24,24)};
    const t = mod(-turn/30,12);
    return {month:mod(Math.round(t),12)+1,date:mod(t*30.44+21,365.25),hour:12};
  }

  // Słowa wskazówki: nagrane osobno nazwy i łączniki.
  function words([kind,a,b,k]) {
    const both = [a,b].map(x => typeof x==="string" && x!=="now" ? name(x) : "");
    if (kind==="near") return [...both,tr("near")];
    if (kind==="in" || kind==="off") return [tr(kind==="in" ? "weekend" : "notWeekend"),both[0]];
    if (kind==="on") return a==="now" ? [tr("today"),slotName(b)] : [slotName(b),both[0]];
    if (a==="now") return [tr(["today","tomorrow","afterTomorrow"][k]),both[1]];
    if (b==="now") return [tr(["today","yesterday","beforeYesterday"][k]),both[0]];
    return [both[0],tr((board.wheel==="year" ? "months" : "days")+k),both[1]];
  }
  // Obrazek wskazówki: skąd, ile kroków, dokąd. Krok to jeden łuk, tak jak jedno miejsce na kole.
  // Wskazówka o dniu ma w tle kolory tych dni, w których zajęcie może stać.
  function clueArt([kind,a,b,k]) {
    const side = x => `<svg viewBox="0 0 100 100"><use href="#${x==="now" ? "nowMark" : x}"/></svg>`;
    if (kind==="on" || kind==="in" || kind==="off") return `<b>${side(a)}</b>`;
    const width = 88/(k || 1), hops = kind==="near" ? '<path d="M14 42Q50-2 86 42"/><path d="m7 25 7 18 17-5M93 25l-7 18-17-5"/>' :
      !k ? '<path d="M26 22h48M26 42h48"/>' :
      Array.from({length:k},(_,i) => `<path d="M${5+i*width} 42q${width/2} ${k>2 ? -46 : -60} ${width} 0"/>`).join("")+'<path d="m77 34 16 9 4-18"/>'+
      Array.from({length:k-1},(_,i) => `<circle cx="${5+(i+1)*width}" cy="44" r="9"/>`).join("");
    return `${side(a)}<svg viewBox="0 0 100 60" class="hops">${hops}</svg>${side(b)}`;
  }
  function clueTint([kind,a,b]) {
    const days = kind==="on" ? [b] : kind==="in" ? b : kind==="off" ? slots().filter(i => !b.includes(i)) : [];
    const share = 100/days.length;
    return days.length ? `linear-gradient(90deg,${days.map((d,i) => `${CalendarWheel.color(board,d)} ${i*share}% ${(i+1)*share}%`).join(",")})` : "";
  }

  function open(id) {
    hold?.cancel();
    level = id;
    board = CALENDAR_LEVELS[id-FIRST];
    place = {...board.pin};
    marks = {clues:[],cards:{}};
    picked = null;
    shown = board.cards.find(scenic);
    motion = null;
    spin = aim = -R.angle(board,board.now);
    main().classList.toggle("plan",!!board.clues);
    el("clues").replaceChildren(...clueOrder().map(i => {
      const b = document.createElement("button");
      b.className = "clue";
      b.dataset.clue = i;
      b.innerHTML = clueArt(board.clues[i]);
      b.style.background = clueTint(board.clues[i]);
      b.onclick = () => tellClue(i);
      return b;
    }));
    tokens = new Map([...board.cards,...Object.keys(board.pin || {})].map(card => [card,token(card)]));
    el("shelf").replaceChildren(...board.cards.map(() => document.createElement("i")));
    el("hub").innerHTML = scenic(board.cards[0]) || board.look==="clock" ? "<canvas></canvas>" : picture("hubTeddy");
    refresh();
    layout();
    // Dopiero teraz, już na swoich miejscach. Inaczej obrazki leciałyby na półkę z rogu ekranu.
    el("tokens").replaceChildren(...tokens.values());
    if ([0,1,4].includes(id-FIRST)) invite.arm();
    else invite.stop();
  }
  const main = () => document.querySelector("main");
  // Wskazówki leżą w innej kolejności niż ta, w której najłatwiej z nich korzystać.
  const clueOrder = () => board.show || (board.clues || []).map((_,i) => i);
  function token(card) {
    const b = document.createElement("button");
    b.className = "token";
    b.dataset.card = card;
    if (card in (board.pin || {})) b.classList.add("pinned");
    b.innerHTML = scenic(card) ? "<canvas></canvas>" : board.look==="clock" ? "<canvas></canvas>"+picture(card.split("@")[0]) : picture(card);
    b.onpointerdown = e => grab(e,card);
    return b;
  }
  // Nazwy, oznaczenia po próbie i przycisk: wszystko, co nie zależy od położenia.
  function refresh() {
    el("window").setAttribute("aria-label",tr("window"));
    for (const b of el("clues").children) {
      const i = +b.dataset.clue;
      b.setAttribute("aria-label",words(board.clues[i]).join(" "));
      b.classList.toggle("met",marks.clues[i]===true);
      b.classList.toggle("unmet",marks.clues[i]===false);
    }
    for (const [card,b] of tokens) {
      b.setAttribute("aria-label",name(card));
      b.setAttribute("aria-pressed",picked===card);
      b.classList.toggle("met",marks.cards[card]===true);
      b.classList.toggle("unmet",marks.cards[card]===false);
    }
    el("action").classList.toggle("ready",!won && !waiting().length);
  }

  // Wymiary po otwarciu planszy i po obrocie telefonu.
  function layout() {
    if (!board) return;
    const origin = main().getBoundingClientRect(), disc = el("turntable").getBoundingClientRect(), dpr = Math.min(2,window.devicePixelRatio || 1);
    const size = el("turntable").offsetWidth;
    if (!size) return;
    const wheel = el("wheel").getBoundingClientRect();
    area = {size,unit:size/600,x:wheel.left+wheel.width/2-origin.left,y:wheel.top+wheel.height/2-origin.top,left:origin.left,top:origin.top,...CalendarWheel.sizes(board)};
    const face = el("turntable").firstElementChild;
    face.width = face.height = Math.round(size*dpr);
    CalendarWheel.paint(face,board,board.wheel==="day" ? [] : slots().map((_,i) => secret(i) ? "" : slotName(i)),paintRim);
    const glass = el("window").firstElementChild, scale = Math.min(1.5,dpr);
    glass.width = Math.round(glass.clientWidth*scale); glass.height = Math.round(glass.clientHeight*scale);
    area.home = [...el("shelf").children].map(slot => {
      const r = slot.getBoundingClientRect();
      return [r.left+r.width/2-origin.left,r.top+r.height/2-origin.top,r.width];
    });
    for (const ring of el("pointer").querySelectorAll("circle")) { ring.setAttribute("cy",-area.ring); ring.setAttribute("r",area.pocket+9); }
    el("hub").style.width = el("hub").style.height = 2*area.hub*area.unit-6+"px";
    const lens = el("hub").querySelector("canvas");
    if (lens) lens.width = lens.height = Math.round(2*area.hub*area.unit*dpr);
    if (board.look==="clock") makeFace(lens.width);
    for (const [card,b] of tokens) {
      const canvas = b.querySelector("canvas");
      if (!canvas) continue;
      canvas.width = canvas.height = 150;
      if (photo(card)) snapshot(canvas,{month:board.month,hour:value(card)},210,140);
      else if (scenic(card)) {
        snapshot(canvas,{month:(TREES[card] ?? value(card))+1,hour:12},319,172);
        if (month(card)) sign(canvas,value(card));
      }
      else paintDial(canvas,value(card)*60);
    }
    area.view = "";
    arrange();
    wake();
  }
  // Zdjęcie ogrodu przycięte do karmnika i jego cienia albo do jabłoni.
  function snapshot(canvas,view,x,side) {
    const whole = document.createElement("canvas"), zoom = 2;
    whole.width = 420*zoom; whole.height = 200*zoom;
    CalendarWindow.draw(whole,view);
    canvas.getContext("2d").drawImage(whole,(x-side/2)*zoom,(200-side)*zoom,side*zoom,side*zoom,0,0,canvas.width,canvas.height);
  }
  // Miesiąc ma podpis dla tych, którzy już czytają. Dotknięty mówi swoją nazwę. Napis mieści się też w okrągłym środku koła.
  function sign(canvas,i) {
    const c = canvas.getContext("2d"), w = canvas.width;
    c.fillStyle = CalendarWheel.color(board,i); c.fillRect(0,w*.68,w,w*.32);
    c.fillStyle = "#3a2616"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = `800 ${w*.17}px "Trebuchet MS",system-ui,sans-serif`;
    c.fillText(tr("month"+i),w/2,w*.81,w*.7);
  }

  function wake() {
    if (!queued) queued = requestAnimationFrame(frame);
  }
  function animate(ms,step,done) {
    motion = {start:performance.now(),ms,step,done};
    wake();
  }
  function frame() {
    queued = 0;
    if (!area || !main().classList.contains("calendar")) return;
    if (motion) {
      const {start,ms,step,done} = motion, k = Math.min(1,(performance.now()-start)/ms);
      step(k);
      if (k===1) { motion = null; done?.(); }
    }
    arrange();
    look();
    if (motion) wake();
  }
  // Koło i obrazki tam, gdzie każe stan gry.
  function arrange() {
    el("turntable").style.transform = `rotate(${spin}deg)`;
    el("tokens").classList.toggle("live",!!motion || !!hold);
    const size = area.home[0]?.[2] || 64;
    for (const [card,b] of tokens) {
      if (hold?.card===card) continue;
      const slot = at(card), home = area.home[board.cards.indexOf(card)];
      const a = slot===undefined ? 0 : (R.angle(board,slot)+spin)*Math.PI/180, r = area.ring*area.unit;
      const [x,y] = slot===undefined ? home : [area.x+r*Math.sin(a),area.y-r*Math.cos(a)];
      put(b,x,y,slot===undefined ? 1 : 2*area.pocket*area.unit*.96/size,size);
      b.classList.toggle("placed",slot!==undefined);
    }
  }
  function put(b,x,y,scale,size = area.home[0]?.[2] || 64) {
    b.style.width = b.style.height = size+"px";
    b.style.transform = `translate(${x-size/2}px,${y-size/2}px) scale(${scale})`;
  }
  // Okno i środek koła odświeżają się tylko wtedy, gdy zmieniła się chwila.
  function look() {
    const view = moment(spin), key = JSON.stringify([view,shown,level]);
    if (key===area.view) return;
    area.view = key;
    CalendarWindow.draw(el("window").firstElementChild,{...view,curtain:board.look==="shade"});
    const lens = el("hub").querySelector("canvas");
    if (board.look==="clock") paintDial(lens,view.hour*60);
    else if (lens) {
      const c = lens.getContext("2d"), source = tokens.get(shown)?.querySelector("canvas");
      c.clearRect(0,0,lens.width,lens.height);
      if (source) c.drawImage(source,0,0,lens.width,lens.height);
    } else el("hub").classList.toggle("asleep",view.hour<6 || view.hour>20.5);
  }

  // Koło: palec obraca, dotknięcie nazywa miejsce albo kładzie na nim wybrany obrazek.
  function polar(e) {
    const x = e.clientX-area.left-area.x, y = e.clientY-area.top-area.y;
    return {angle:Math.atan2(x,-y)*180/Math.PI,radius:Math.hypot(x,y)/area.unit};
  }
  function turn(value) {
    if (top(value)!==top(spin)) tick(true);
    spin = value;
    wake();
  }
  function settle(slot) {
    const from = spin, way = delta(-spin,R.angle(board,slot));
    aim = spin-way;
    animate(60+Math.min(500,Math.abs(way)*4),k => { turn(from-way*(1-(1-k)**3)); });
  }
  function onWheel(e) {
    if (hold || !e.isPrimary || e.button>0) return;
    const start = polar(e), from = spin;
    if (start.radius>305) return;
    openAudio();
    motion = null;
    let last = start.angle, turned = 0;
    hold = KidsSafeDrag.begin(e,{
      onMove(ev,info) {
        if (!info.moved) return;
        const next = polar(ev);
        if (next.radius>30) turned += delta(last,next.angle);
        last = next.angle;
        turn(from+turned);
      },
      onEnd(ev,info) {
        hold = null;
        if (!info.moved) return tapWheel(start);
        const before = now();
        settle(top(spin));
        moves++;
        forget(clue => clue.includes("now"));
        log("turn",{from:before,now:now()});
      },
      onCancel() { hold = null; settle(top(spin)); }
    });
  }
  function near(e) {
    const x = (e.clientX-area.left-area.x)/area.unit, y = (e.clientY-area.top-area.y)/area.unit;
    const away = slots().map((_,i) => {
      const a = (R.angle(board,i)+spin)*Math.PI/180;
      return Math.hypot(x-area.ring*Math.sin(a),y+area.ring*Math.cos(a));
    });
    const slot = away.indexOf(Math.min(...away));
    return away[slot]<area.pocket*1.7 ? slot : undefined;
  }
  function tapWheel({angle,radius}) {
    const slot = slots().map((_,i) => i).reduce((a,b) =>
      Math.abs(delta(angle,R.angle(board,b)+spin))<Math.abs(delta(angle,R.angle(board,a)+spin)) ? b : a);
    if (radius<area.hub || radius>300) return wobble();
    if (picked && !won && !(slot in taken()) && at(picked)===undefined) return drop(picked,slot);
    KidsLab.sfx("tap");
    if (!secret(slot)) speak([slotName(slot)]);
    log("slot",{slot});
    // W tygodniu miejsce pod wskaźnikiem to dzisiejszy dzień, więc zmienia je tylko ruch palca.
    if (board.wheel!=="week") settle(slot);
  }
  // Dotknięty środek powtarza cel i pokazuje, że koło się kręci.
  function wobble() {
    KidsLab.sfx("tap");
    sway();
    repeat();
  }
  function sway() {
    const from = spin = aim;
    animate(900,k => { spin = from+14*Math.sin(k*Math.PI*2)*(1-k); });
  }
  // Zaproszenie na dwóch pierwszych planszach i na pierwszej, na której tylko okno mówi, jaka to pora:
  // do pierwszego ruchu koło samo się kołysze, a obrazek podskakuje.
  const invite = KidsAdaptive.createIdleNudger({firstMs:3000,repeatMs:4500,onNudge() {
    if (moves || hold || motion) return;
    sway();
    hop(tokens.get(board.cards[0]),700);
  }});

  const taken = () => Object.fromEntries(Object.entries(place).map(([card,slot]) => [slot,card]));
  function grab(e,card) {
    if (hold || !e.isPrimary || e.button>0) return;
    e.stopPropagation();
    openAudio();
    const b = tokens.get(card);
    const drag = KidsSafeDrag.begin(e,{
      onMove(ev,info) {
        if (!info.moved || won) return;
        if (!b.classList.contains("held")) { b.classList.add("held"); KidsLab.sfx("tap"); }
        put(b,ev.clientX-area.left,ev.clientY-area.top-12,1.12);
        aimAt(near(ev));
      },
      onEnd(ev,info) {
        end();
        if (info.moved && !won) drop(card,near(ev));
        else tapCard(card);
      },
      onCancel() { end(); wake(); }
    });
    function end() {
      hold = null;
      b.classList.remove("held");
      aimAt(undefined);
    }
    if (drag) hold = {card,cancel:drag.cancel};
    wake();
  }
  // Świecące miejsce, nad którym trzymamy obrazek.
  function aimAt(slot) {
    const spot = el("spot");
    spot.hidden = slot===undefined;
    if (spot.hidden) return;
    const a = (R.angle(board,slot)+spin)*Math.PI/180, r = area.ring*area.unit, size = 2*area.pocket*area.unit+12;
    spot.style.width = spot.style.height = size+"px";
    spot.style.transform = `translate(${area.x+r*Math.sin(a)-size/2}px,${area.y-r*Math.cos(a)-size/2}px)`;
  }
  function tapCard(card) {
    KidsLab.sfx("tap");
    speak([name(card)]);
    if (!won) picked = picked===card ? null : card;
    if (scenic(card)) shown = card;
    log("pick",{card});
    refresh();
    wake();
  }
  function drop(card,slot) {
    const from = at(card), other = slot===undefined ? undefined : taken()[slot];
    if (other!==undefined && other in (board.pin || {})) slot = from;
    else if (other!==undefined && other!==card) {
      if (from===undefined) delete place[other];
      else place[other] = from;
    }
    if (slot===undefined) delete place[card];
    else place[card] = slot;
    if (slot!==from) {
      moves++;
      forget(clue => clue.includes(card) || clue.includes(other),card,other);
      KidsLab.sfx("tap");
      if (slot!==undefined) speak([secret(slot) ? name(card) : slotName(slot)]);
      log("place",{card,slot:slot ?? -1});
    }
    picked = null;
    shown = waiting().find(scenic) ?? shown;
    refresh();
    wake();
  }
  // Po przestawieniu dawna ocena już nie obowiązuje: znika tylko tam, gdzie coś się zmieniło.
  function forget(touched,...cards) {
    (board.clues || []).forEach((clue,i) => { if (touched(clue)) delete marks.clues[i]; });
    for (const card of cards) delete marks.cards[card];
    refresh();
  }

  function tellClue(i) {
    KidsLab.sfx("tap");
    speak(words(board.clues[i]));
    for (const x of board.clues[i].slice(1,3)) if (tokens.has(x)) hop(tokens.get(x).firstElementChild);
    if (board.clues[i].includes("now")) hop(el("pointer"));
    log("clue",{clue:i});
  }
  const hop = (node,delay = 0) => node.animate({translate:["0 0","0 -9px","0 0"]},{duration:320,delay});
  const time = () => Math.max(1,Math.round((performance.now()-started)/1000));

  function check() {
    const left = waiting();
    if (left.length) {
      KidsLab.sfx("tap");
      left.forEach((card,i) => hop(tokens.get(card),i*90));
      return;
    }
    const result = R.judge(board,place,now());
    marks = {clues:result.clues,cards:board.clues ? {} : result.cards};
    picked = null;
    log("check",{place,now:now(),success:result.ok});
    if (result.ok) {
      win();
      refresh();
      return parade();
    }
    mistakes++;
    KidsLab.sfx("bad");
    KB.logLevel(level,false,mistakes,used(),moves,time());
    refresh();
    for (const node of document.querySelectorAll(".unmet")) node.firstElementChild.animate({rotate:["0deg","-8deg","8deg","0deg"]},{duration:380});
  }
  // Nagroda: cały dzień, tydzień albo rok przesuwa się pod wskaźnikiem i za oknem.
  function parade() {
    const from = spin;
    let last = now();
    animate(2600,k => {
      const eased = k<.5 ? 2*k*k : 1-2*(1-k)**2;
      spin = from-360*eased;
      if (top(spin)!==last) {
        last = top(spin);
        tick(true);
        const card = taken()[last];
        if (card) hop(tokens.get(card).firstElementChild);
      }
    },() => { spin = from; });
  }

  // Pierwsza podpowiedź: od czego zacząć. Druga: co stoi w złym miejscu. Żadna nie wykonuje ruchu.
  function hint(step) {
    const result = R.judge(board,place,now()), clue = result.clues.indexOf(false);
    const best = R.solve(board,now()).map(s => [s,board.cards.filter(card => at(card)===s.place[card]).length]).sort((a,b) => b[1]-a[1])[0][0];
    const stray = board.cards.find(card => at(card)!==undefined && at(card)!==best.place[card]);
    if (step===2 && stray) { shine(tokens.get(stray)); return speak([tr("hintStray")]); }
    if (clue>=0) { shine(el("clues").querySelector(`[data-clue="${clue}"]`)); return speak([tr("hintClue"),...words(board.clues[clue])]); }
    const next = stray ?? waiting()[0];
    if (!next) { shine(el("action")); return speak([tr("check")]); }
    shine(tokens.get(next));
    shine(el("window"));
    speak([tr("hintWindow")]);
  }
  const shine = node => node.animate({boxShadow:["0 0 0 0 #ffb01f00","0 0 0 7px #ffb01f","0 0 0 0 #ffb01f00"]},{duration:900,iterations:3});

  const goal = () => board.look==="photo" || board.look==="shade" ? "goalPhoto" : board.look==="clock" ? "goalClock" :
    board.wheel==="day" ? "goalDay" : board.wheel==="year" ? "goalYear" : chapters[1].ids.includes(level) ? "goalToday" : "goalWeek";
  function tellWindow() {
    const view = moment(aim);
    KidsLab.sfx("tap");
    speak([board.wheel==="year" ? tr("season"+Math.floor(mod(view.month,12)/3)) : tr(period(view.hour*60))]);
    log("window");
  }
  return {ids,chapters,open,layout,refresh,check,hint,goal,onWheel,tellWindow,
    has:id => ids.includes(id), state:() => ({level,board,place:{...place},now:now(),spin})};
})();
