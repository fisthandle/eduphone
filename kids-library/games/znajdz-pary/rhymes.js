// Zabawy w słuchanie: zdjęcia leżą odkryte na stole, a dziecko wiesza na sznurku te, które się rymują
// albo zaczynają czy kończą tą samą głoską.
// Dwa dotknięte po kolei zdjęcia stają się parą bez żadnej oceny. Ocenia dopiero wiatrak, gdy wszystkie klipsy są zajęte.
const Rhymes = (() => {
  const $ = id => document.getElementById(id);
  const FIRST = 101, MAX_HINTS = 2, WAKE_MS = 20000, PER_LETTER = 75, PER_WORD = 820;
  const IDS = BOARDS.map((_,i) => FIRST+i), words = text => text ? text.split(" ") : [];
  // Co łączy zdjęcia w każdej zabawie: słowo → rodzina i napis przecięty przy czerwonym kawałku.
  const cuts = rows => new Map(Object.entries(rows).flatMap(([key,row]) => words(row).map(w => [w.replace("|",""),{key,cut:w.split("|")}])));
  const LINKS = {rhyme:cuts(RHYMES),start:cuts(STARTS),end:cuts(ENDS)};
  const link = w => LINKS[board.by].get(w);
  const matches = list => list.every(w => link(w) && link(w).key===link(list[0]).key);
  // Dwie listy plansz, każda z własnymi numerami od 1. Rozdział to liczba plansz i zdjęcia nad nimi.
  const LISTS = {
    rhyme:{track:"Rymy",ids:IDS.filter(n => !BOARDS[n-FIRST].by),chapters:[[15,"kura chmura"],[15,"kot płot młot"]]},
    sound:{track:"Głoski",ids:IDS.filter(n => BOARDS[n-FIRST].by),
      chapters:[[6,"auto arbuz"],[10,"mama motyl"],[8,"tata trąbka"],[6,"mapa motyl mama"],[6,"kot but"]]}
  };
  const kindOf = n => BOARDS[n-FIRST].by ? "sound" : "rhyme";
  // Rodzic widzi postęp całej gry: ukończone szczeble kart oraz zaliczone rymy i głoski.
  const rungs = [...LADDER.keys()];
  const count = () => KidsCourse.follow([...rungs,...IDS],() => [...rungs.slice(0,state.maxUnlocked || 0),...(state.rhymes?.solved || [])]);
  count();

  const room = $("rhymes"), fan = $("fan");
  let save;                         // zapis plansz, wspólny dla rymów i głosek
  let id, board, groups, photos;    // bieżąca plansza: grupy klipsów i zdjęcia według słowa
  let held, moves, mistakes, changed, startedAt, awake, waker, doneTimer;
  const met = new Set();            // zabawy, w których zdjęcia już się przedstawiły
  let turn = 0, busy = false, fast = false, since = 0, wake;

  /* ---------- głos i dźwięk ---------- */
  const spent = () => save.hints[id] | 0;
  const seconds = () => (Date.now()-startedAt)/1000;
  // Most nie mówi, kiedy lektor skończył, więc czas słowa jest szacowany z długości, a pokaz dodaje po czytaniu zapas.
  const lasts = w => PER_WORD+PER_LETTER*w.length;
  function speak(...keys) {
    voice?.stop();
    const lines = keys.map(k => LINES.pl[k]), bridge = window.KidsBridge;
    if (lines.length>1 && bridge?.speakSeq) return bridge.speakSeq(JSON.stringify(lines.map(text => ({text,lang:"pl-PL"}))));
    if (bridge?.speak) return bridge.speak(lines.join(" "));
    if (!window.speechSynthesis) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lines.join(", "));
    u.lang = "pl-PL"; u.rate = .9;
    speechSynthesis.speak(u);
  }
  function hush() {
    voice?.stop();
    window.KidsBridge?.stopSpeak?.();
    window.speechSynthesis?.cancel();
  }
  // Sama głoska. Wszystkie leżą w jednym nagraniu, więc wystarczy raz je rozkodować.
  let clips, voice;
  function tune() {
    beep([]); // tworzy wspólny audioCtx
    audioCtx?.decodeAudioData(Uint8Array.from(atob(SOUND_MP3),c => c.charCodeAt(0)).buffer)
      .then(data => { clips = data; },() => log("audio_fallback"));
  }
  function sing(key) {
    voice?.stop();
    if (!clips) return;
    audioCtx.resume();
    voice = audioCtx.createBufferSource();
    voice.buffer = clips;
    voice.connect(audioCtx.destination);
    voice.start(0,...SOUND_AT[key]);
  }
  function wind(sec,loud) {
    try {
      beep([]); // budzi wspólny audioCtx
      const n = audioCtx.sampleRate*sec, buffer = audioCtx.createBuffer(1,n,audioCtx.sampleRate), data = buffer.getChannelData(0);
      for (let i=0;i<n;i++) data[i] = Math.random()*2-1;
      const source = audioCtx.createBufferSource(), filter = audioCtx.createBiquadFilter(), gain = audioCtx.createGain(), t = audioCtx.currentTime;
      source.buffer = buffer;
      filter.type = "bandpass"; filter.Q.value = .8;
      filter.frequency.setValueAtTime(260,t);
      filter.frequency.linearRampToValueAtTime(760,t+sec*.4);
      filter.frequency.linearRampToValueAtTime(300,t+sec);
      gain.gain.setValueAtTime(.001,t);
      gain.gain.linearRampToValueAtTime(loud,t+sec*.3);
      gain.gain.linearRampToValueAtTime(.001,t+sec);
      source.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination);
      source.start();
    } catch (e) {}
  }
  const log = (action,detail = {}) => KB.logAction(action,{level:id,...detail});

  /* ---------- pokaz krok po kroku ---------- */
  // Dotknięcie w trakcie pokazu nie czeka na lektora: resztę widać od razu.
  function pause(ms) {
    if (fast) return Promise.resolve();
    return new Promise(done => {
      const end = () => { clearTimeout(timer); if (wake===end) wake = undefined; done(); }, timer = setTimeout(end,ms);
      wake = end;
    });
  }
  function hurry() {
    if (Date.now()-since<600) return; // drugie stuknięcie w wiatrak to jeszcze nie pośpiech
    finish();
  }
  function finish() {
    fast = true;
    hush();
    wake?.();
  }
  // Pomoc mówi sama: trwający pokaz kończy się bez słów, a dotknięte zdjęcie nie dopowie już swojej głoski.
  const rest = () => busy ? finish() : turn++;
  async function show(steps) {
    const mine = ++turn;
    busy = true; fast = false; since = Date.now();
    letGo();
    refresh();
    await steps(() => mine!==turn);
    if (mine!==turn) return;
    busy = fast = false;
    refresh();
  }
  function stopShow() {
    turn++;
    busy = fast = false;
    wake?.();
    clearTimeout(doneTimer);
    $("win").classList.remove("show");
  }
  function hop(word) {
    const {paper} = photos.get(word);
    paper.classList.remove("hop");
    void paper.offsetWidth;
    paper.classList.add("hop");
  }
  // Słowa jedno za drugim albo (aloud) po każdym słowie sama głoska. Nagranie słowa bywa dłuższe od szacunku, stąd zapas.
  async function read(list,stale,aloud) {
    if (fast) return;
    if (!aloud) speak(...list);
    for (const w of list) {
      if (aloud) speak(w);
      hop(w);
      await pause(lasts(w)+(aloud ? 350 : 0));
      if (stale() || fast) return;
      if (!aloud) continue;
      sing(link(w).key);
      await pause(700);
      if (stale() || fast) return;
    }
    await pause(350);
  }
  // Dotknięte zdjęcia mówią swoje słowa. Następne dotknięcie przerywa głoskę, która jeszcze nie padła.
  function tell(...list) {
    const mine = ++turn;
    if (board.aloud) read(list,() => mine!==turn,true); else speak(...list);
  }

  /* ---------- zdjęcia ---------- */
  function makePhoto(word,home) {
    const el = document.createElement("button"), paper = document.createElement("span");
    const name = document.createElement("b"), red = document.createElement("i");
    el.className = "photo";
    el.dataset.word = word;
    el.setAttribute("aria-label",word);
    paper.className = "paper";
    paper.style.setProperty("--tilt",[-3,2,-1.5,3,1,-2.5,2.5,-1][home%8]+"deg");
    const [head,tail] = link(word)?.cut || [word,""], first = board.by==="start";
    red.textContent = first ? head : tail;
    name.append(...(first ? [red,tail] : [head,red]));
    // Wielkie litery, bo od nich zaczyna się czytanie w „Pociągu Głosek”. Najdłuższe słowo też mieści się pod zdjęciem.
    name.style.fontSize = "calc(var(--p)*"+Math.min(.21,1.2/word.length).toFixed(3)+")";
    paper.append(PICTURES.draw(word,400),name);
    el.append(paper);
    const photo = {word,el,paper,home,group:null,fixed:false};
    el.onpointerdown = e => grab(e,aimed(e,photo));
    el.onclick = e => { if (e.detail===0) touch(photo); }; // klawiatura i czytnik; palec obsługuje grab()
    room.append(el);
    return photo;
  }
  const hung = () => groups.filter(g => g.on);
  const full = () => hung().every(g => !g.clips.includes(null));

  function put(photo,group,k) {
    const before = group.clips[k];
    if (before===photo.word) return;
    take(photo);
    if (before) take(photos.get(before));
    group.clips[k] = photo.word;
    photo.group = group;
  }
  function take(photo) {
    const {group} = photo;
    if (group) group.clips[group.clips.indexOf(photo.word)] = null;
    photo.group = null;
  }
  // Miejsca na stole, na których teraz nic nie leży.
  function vacant() {
    const taken = [...photos.values()].filter(p => !p.group).map(p => p.home);
    return Array.from({length:board.cells},(_,i) => i).filter(i => !taken.includes(i));
  }
  // Zdjęcie ze sznurka wraca na swoje miejsce na stole, a obcy, który od początku wisiał, na pierwsze wolne.
  function down(photo) {
    const free = vacant();
    if (!free.length) return refuse();
    if (!free.includes(photo.home)) photo.home = free[0];
    take(photo);
    placed("take",{word:photo.word});
  }
  // Na sznurku z obcym zdjęcie przechodzi na wolny klips, a gdy takiego nie ma, dwa zamieniają się miejscami.
  function swap(first,second) {
    const to = [second,first].find(p => p.group?.clips.includes(null));
    if (to) put(to===first ? second : first,to.group,to.group.clips.indexOf(null));
    else if (first.group || second.group) {
      const [a,b] = [first,second].map(({word,group,home}) => ({group,home,k:group?.clips.indexOf(word)}));
      for (const [p,{group,home,k}] of [[first,b],[second,a]]) {
        Object.assign(p,{group,home});
        if (group) group.clips[k] = p.word;
      }
    } else return false;
    return true;
  }
  // Miejsce dla pary: najpierw przy tym, kto już wisi, potem na wolnych klipsach.
  function join(first,second) {
    const both = [first,second], anchor = [second,first].find(p => p.group && !p.group.done && (p.fixed || !p.group.given));
    if (first.group && first.group===second.group) return tell(first.word,second.word);
    let place;
    if (board.loose) place = swap(first,second);
    else if (anchor) {
      const mover = both.find(p => p!==anchor), {group} = anchor;
      if (!mover.fixed) {
        const k = group.clips.findIndex(w => w!==anchor.word && !(w && photos.get(w).fixed));
        const left = mover.group && !mover.group.given ? mover.group.clips.filter(w => w && w!==mover.word) : [];
        put(mover,group,k);
        left.forEach(w => take(photos.get(w))); // porzucona połówka dawnej pary wraca na stół
        place = group;
      }
    } else {
      const free = hung().filter(g => !g.given && !g.done).sort((a,b) => a.clips.filter(Boolean).length-b.clips.filter(Boolean).length)[0];
      if (free && !both.some(p => p.fixed) && free.clips.includes(null)) {
        both.forEach(take);
        free.clips.filter(Boolean).forEach(w => take(photos.get(w)));
        both.forEach((p,k) => put(p,free,k));
        place = free;
      }
    }
    tell(first.word,second.word);
    if (!place) {
      both.forEach(p => shake(p.paper));
      return refuse();
    }
    placed(board.loose ? "swap" : "pair",{a:first.word,b:second.word});
  }
  function placed(action,detail) {
    moves++;
    awake = changed = true;
    beep([420,560],.05);
    log(action,detail);
    refresh();
  }
  function shake(el) {
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }
  function refuse() {
    beep([230,190],.07);
    hung().forEach(g => g.clips.forEach((w,k) => { if (!w || full()) shake(g.spots[k].pin); }));
  }

  /* ---------- dotyk ---------- */
  function letGo() {
    held?.el.classList.remove("held");
    held = undefined;
  }
  function touch(photo,said) {
    room.classList.remove("invite");
    if (photo.group?.done) return tell(...photo.group.clips);
    if (held && held!==photo) {
      const first = held;
      letGo();
      return join(first,photo);
    }
    held = photo;
    photo.el.classList.add("held");
    beep([520],.05);
    if (!said) tell(photo.word);
  }
  // Zdjęcie w locie nie przejmuje dotknięcia: palec celował w to, które leży pod nim.
  const flying = photo => photo.el.getAnimations().some(a => a.transitionProperty==="transform");
  function aimed(e,photo) {
    if (!flying(photo)) return photo;
    const under = document.elementsFromPoint(e.clientX,e.clientY).map(el => photos.get(el.closest(".photo")?.dataset.word));
    return under.find(p => p && !flying(p)) || photo;
  }
  function grab(e,photo) {
    if (busy) return;
    const box = room.getBoundingClientRect(), {x,y} = photo, w = photo.group ? size.m : size.p, locked = photo.fixed || photo.group?.done;
    let lifted = false;
    KidsSafeDrag.begin(e,{
      onMove(m,{dx,dy,moved}) {
        if (!moved || locked || busy) return;
        if (!lifted) {
          lifted = true;
          photo.el.classList.add("drag");
          tell(photo.word);
        }
        move(photo,m.clientX-box.left-size.p/2,m.clientY-box.top-size.p*.6,1);
      },
      onEnd(u) {
        photo.el.classList.remove("drag");
        if (busy || !photos.has(photo.word)) return;
        const px = u.clientX-box.left, py = u.clientY-box.top;
        if (lifted) drop(photo,px,py,Math.hypot(px-x-w/2,py-y-w*.6)<w*.6);
        else touch(photo);
      },
      onCancel() { photo.el.classList.remove("drag"); arrange(); }
    });
  }
  function drop(photo,px,py,near) {
    room.classList.remove("invite");
    const under = (x,y,w) => Math.abs(px-x-w/2)<w*.55 && Math.abs(py-y-w*.6)<w*.65;
    const other = [...photos.values()].find(p => p!==photo && !p.group?.done && under(p.x,p.y,p.group ? size.m : size.p));
    const spot = hung().filter(g => !g.done).flatMap(g => g.spots).find(s => under(s.x,s.y,size.m) && !s.group.clips[s.k]);
    if (other && !near) {
      letGo();
      join(photo,other);
    } else if (spot) {
      letGo();
      hang(photo,spot);
    } else if (photo.group && py>size.wall) {
      letGo();
      down(photo);
    } else if (near) touch(photo,true); // zsunięty palec to nadal dotknięcie
    arrange();
  }
  // Pojedyncze zdjęcie na wskazanym klipsie: czeka na drugie.
  function hang(photo,{group,k}) {
    if (photo.fixed) return;
    const mates = photo.group && photo.group!==group && !photo.group.given ? photo.group.clips.filter(w => w && w!==photo.word) : [];
    put(photo,group,k);
    mates.forEach(w => take(photos.get(w)));
    tell(...group.clips.filter(Boolean));
    placed("hang",{word:photo.word});
  }

  /* ---------- wiatrak ---------- */
  async function check() {
    if (!full() || !changed) { // sznurki z obcym są pełne od początku, ale sam wiatrak niczego nie załatwia
      wind(.35,.05);
      fan.classList.remove("puff");
      void fan.offsetWidth;
      fan.classList.add("puff");
      return refuse();
    }
    moves++;
    changed = false;
    const open = hung().filter(g => !g.done), good = [], bad = [];
    for (const p of photos.values()) p.el.querySelector(".trace")?.remove();
    await show(async stale => {
      room.classList.add("windy");
      wind(1.1,.09);
      await pause(900);
      for (const g of open) {
        if (stale()) return;
        await read(g.clips,stale);
        if (stale()) return;
        if (matches(g.clips)) {
          good.push(g.clips.join("+"));
          light(g);
          // Razem z czerwoną literą pada głoska, którą słychać w każdym z tych słów.
          if (board.by!=="rhyme") {
            await pause(300);
            if (stale()) return;
            if (!fast) sing(link(g.clips[0]).key);
          }
        } else {
          bad.push(g.clips.join("+"));
          fall(g);
        }
        await pause(600);
      }
      if (stale()) return;
      room.classList.remove("windy");
      log("check",{good,bad});
      if (bad.length) {
        KB.logLevel(id,false,mistakes,KidsHints.finish(save,id,spent(),false),moves,seconds());
      } else if (board.gust) await gust(stale);
      if (!stale() && !bad.length && hung().every(g => g.done)) win();
    });
  }
  function light(g) {
    g.done = true;
    beep([523,659,784],.09);
    arrange();
  }
  // Złe zdjęcia spadają i pamiętają, z czym wisiały: to ślad ostatniej próby.
  // Sznurek z obcym zostaje tak, jak ułożyło go dziecko, i tylko się trzęsie.
  function fall(g) {
    const list = g.clips.map(w => photos.get(w)), loose = list.filter(p => !p.fixed);
    beep([300,210],.09);
    if (board.loose) {
      mistakes++;
      return list.forEach(p => shake(p.paper));
    }
    mistakes += loose.length;
    for (const p of loose) {
      const mate = list.find(q => q!==p && (q.fixed || !g.given));
      const trace = document.createElement("span");
      trace.className = "trace";
      trace.append(PICTURES.draw(mate.word,150));
      take(p);
      p.paper.append(trace);
    }
    arrange();
  }

  /* ---------- sala ---------- */
  let size = {p:0,m:0,wall:0,cell:() => [0,0]}; // do pierwszego pomiaru: okno aplikacji dostaje rozmiar czasem dopiero po starcie strony
  function move(photo,x,y,scale) {
    photo.x = x; photo.y = y;
    photo.el.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  }
  // Szuka podziału na rzędy sznurka i kolumny stołu, przy którym zdjęcia są największe.
  function measure() {
    const W = room.clientWidth, H = room.clientHeight, HEAD = 30, GAP = 9, n = groups.length, cells = board.cells+1;
    if (!W || !H) return;
    let best = {score:0};
    for (let cut=0;cut<1<<(n-1);cut++) {
      const lines = [[groups[0]]];
      for (let i=1;i<n;i++) if (cut>>(i-1)&1) lines.push([groups[i]]); else lines.at(-1).push(groups[i]);
      const widest = Math.max(...lines.map(row => row.reduce((s,g) => s+g.clips.length*1.07,0)+(row.length-1)*.4));
      for (let cols=2;cols<=cells;cols++) {
        const deep = Math.ceil(cells/cols), free = (H-lines.length*HEAD-(deep+2)*GAP)/1.2;
        const wide = Math.min(170,(W-GAP*(cols+1))/cols);
        let p = Math.min(wide,free/(deep+lines.length/1.45));
        const m = Math.min((W-20)/widest,(free-deep*p)/lines.length,p);
        p = Math.min(wide,(free-lines.length*m)/deep);
        const score = Math.min(p,1.45*m)+(p+m)/50;
        if (score>best.score) best = {score,p,m,cols,deep,lines};
      }
    }
    const {p,m,cols,deep,lines} = best, spare = H-lines.length*(HEAD+1.2*m)-deep*1.2*p-(deep+2)*GAP;
    size = {p,m,cols,deep,W,wall:lines.length*(HEAD+1.2*m)+GAP+spare*.45};
    room.style.setProperty("--p",p+"px");
    room.style.setProperty("--m",m+"px");
    room.style.setProperty("--wall",size.wall+"px");
    const tall = size.wall/lines.length, sag = Math.min(12,W*.02);
    const dip = x => 4*sag*(x/W)*(1-x/W);
    $("string").setAttribute("viewBox",`0 0 ${W} ${size.wall}`);
    $("string").innerHTML = lines.map((_,r) => {
      const y = r*tall+8;
      return `<path d="M-4 ${y}Q${W/2} ${y+2*sag} ${W+4} ${y}"/>`;
    }).join("");
    lines.forEach((row,r) => {
      const width = row.reduce((s,g) => s+g.clips.length*1.07*m,0)+(row.length-1)*.4*m;
      let x = (W-width)/2;
      const top = r*tall+8+Math.max(0,(tall-HEAD-1.2*m)*.35);
      for (const g of row) {
        g.spots.forEach((s,k) => {
          s.x = x+k*1.07*m+.035*m;
          s.y = top+14+dip(s.x+m/2);
          s.pin.style.transform = s.frame.style.transform = `translate(${s.x}px,${s.y}px)`;
        });
        g.bulbs.forEach((b,k) => {
          const at = x+k*1.07*m;
          b.style.transform = `translate(${at}px,${r*tall+8+dip(at)}px)`;
        });
        x += (g.clips.length*1.07+.4)*m;
      }
    });
    const side = (W-cols*p)/(cols+1), gap = (H-size.wall-deep*1.2*p)/(deep+1);
    size.cell = i => [side+(i%cols)*(p+side),size.wall+gap+Math.floor(i/cols)*(1.2*p+gap)];
    const [fx,fy] = size.cell(cols*deep-1);
    fan.style.transform = `translate(${fx}px,${fy}px)`;
    arrange();
  }
  function arrange() {
    for (const p of photos.values()) {
      const spot = p.group?.spots[p.group.clips.indexOf(p.word)];
      if (spot) move(p,spot.x,spot.y,size.m/size.p);
      else move(p,...size.cell(p.home),1);
      p.el.classList.toggle("hung",!!spot);
      p.el.classList.toggle("told",p.fixed || !!p.group?.done); // napis dopiero po sprawdzeniu: rym ma usłyszeć ucho
    }
    for (const g of groups) {
      g.bulbs.forEach(b => { b.hidden = !g.on; b.classList.toggle("lit",g.done); });
      g.spots.forEach((s,k) => {
        s.pin.hidden = s.frame.hidden = !g.on;
        s.frame.classList.toggle("empty",!g.clips[k]);
      });
    }
  }
  function refresh() {
    arrange();
    fan.classList.toggle("ready",!busy && changed && full() && hung().some(g => !g.done));
    $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  }
  function makeGroup(given,k,on) {
    const group = {clips:board.loose ? [...given] : given.length ? [...given,null] : [null,null],given:given.length>0,done:false,on};
    const add = (tag,name) => {
      const el = document.createElement(tag);
      el.className = name;
      el.style.setProperty("--tint",["#e4573d","#2f8fd0","#3fa357","#e0a21b"][k%4]);
      room.append(el);
      return el;
    };
    group.spots = group.clips.map((_,at) => {
      const spot = {group,k:at,frame:add("button","clip"),pin:add("i","pin")};
      spot.frame.setAttribute("aria-label","Wolny klips");
      spot.frame.onclick = () => {
        if (busy) return;
        if (held && !held.fixed) {
          const photo = held;
          letGo();
          hang(photo,spot);
        } else refuse();
      };
      return spot;
    });
    group.bulbs = [...group.clips,0].map(() => add("i","bulb"));
    return group;
  }

  /* ---------- plansza ---------- */
  function start(to,{reset = false,quiet = false} = {}) {
    stopShow();
    id = to;
    const {by = "rhyme",aloud,loose,gust,...raw} = BOARDS[id-FIRST];
    const table = words(raw.photos), hungWords = (raw.hung || []).map(words);
    // Jedna para wśród trzech zdjęć to rozgrzewka: łatwo ją zgadnąć, więc nie ocenia.
    board = {by,aloud,loose,practice:raw.pairs===1 && !raw.hung,gust:gust && {gone:words(gust.gone),come:words(gust.come)}};
    // Po podmuchu na stole leżą obce słowa i nowe zdjęcia; miejsca liczymy od razu, żeby nic się potem nie przesuwało.
    // Przy obcych jest po jednym zapasowym miejscu na sznurek, żeby było gdzie odłożyć zdjęte zdjęcie.
    const alone = table.filter(w => [...table,...hungWords.flat()].filter(v => matches([w,v])).length<2);
    board.cells = Math.max(table.length+(loose ? hungWords.length : 0),gust ? alone.length+board.gust.come.length : 0);
    room.replaceChildren($("wall"),$("desk"),$("gale"),fan);
    photos = new Map();
    groups = [...hungWords,...Array(raw.pairs).fill([]),...Array(gust?.pairs || 0).fill([])]
      .map((given,k,all) => makeGroup(given,k,k<all.length-(gust?.pairs || 0)));
    measure(); // przed zdjęciami, żeby od razu pojawiły się na swoich miejscach, a nie leciały z rogu
    held = undefined;
    moves = 0;
    changed = false;
    if (!reset) {
      mistakes = 0;
      startedAt = Date.now();
      awake = false;
      clearTimeout(waker);
      waker = setTimeout(() => { awake = true; refresh(); },WAKE_MS);
    }
    for (const g of groups) for (const w of g.clips.filter(Boolean)) {
      const p = makePhoto(w,board.cells+photos.size);
      Object.assign(p,{group:g,fixed:!loose});
      photos.set(w,p);
    }
    table.forEach((w,i) => photos.set(w,makePhoto(w,i)));
    room.classList.remove("windy");
    room.classList.toggle("invite",board.practice);
    room.classList.toggle("loose",!!loose);
    document.body.dataset.by = by;
    save.curLevel = id;
    KB.save(state);
    const {track,ids} = LISTS[kindOf(id)], step = ids.indexOf(id)+1;
    log("level_start",{step,track,mode:by,scored:!board.practice,practice:board.practice,reset});
    $("lvlLabel").textContent = "👂 "+step;
    refresh();
    if (reset || quiet) return;
    const cue = goal();
    if (cue) speak(cue);
    rollCall(cue ? lasts(LINES.pl[cue]) : 0);
  }
  // Zasada pada na dwóch pierwszych planszach, a przy każdej zmianie zabawy od nowa, bo rymy i głoski idą na zmianę.
  function goal() {
    const {by,loose} = board, rhymes = by==="rhyme";
    const cue = rhymes ? (groups.some(g => g.given) ? "third" : "goal") : loose ? "odd" : by;
    const other = KidsVoice.changedGoal(rhymes ? by : cue);
    return (KidsVoice.introduce(cue,id) || other) && cue;
  }
  // Wiatr porywa zdjęcie: jego towarzysz zostaje na sznurku i szuka nowego rymu.
  async function gust(stale) {
    await pause(500);
    if (stale()) return;
    const {gone,come} = board.gust;
    board.gust = undefined;
    room.classList.add("windy");
    wind(1.5,.14);
    await pause(700);
    if (stale()) return;
    for (const g of hung()) {
      const lost = g.clips.filter(w => gone.includes(w));
      if (!lost.length) continue;
      g.clips = g.clips.map(w => gone.includes(w) ? null : w);
      g.done = false;
      g.given = true;
      g.clips.filter(Boolean).forEach(w => { photos.get(w).fixed = true; });
    }
    for (const w of gone) {
      const p = photos.get(w);
      photos.delete(w);
      p.el.classList.add("gone");
      p.el.style.transform = `translate(${size.W+40}px,${-size.p*1.6}px) rotate(50deg)`;
      setTimeout(() => p.el.remove(),1200);
    }
    log("gust",{gone,come});
    arrange();
    await pause(1000);
    if (stale()) return;
    room.classList.remove("windy");
    groups.forEach(g => { g.on = true; });
    const homes = vacant();
    if (KidsVoice.introduce("gust",id) && !fast) {
      speak("gust");
      arrange();
      await pause(lasts(LINES.pl.gust));
      if (stale()) return;
    }
    // Nowe zdjęcia przylatują po kolei i mówią, co na nich jest.
    if (!fast) speak(...come);
    for (const [i,w] of come.entries()) {
      const p = makePhoto(w,homes[i]);
      photos.set(w,p);
      move(p,size.W/2,-size.p*1.5,1);
      void p.el.offsetWidth;
      arrange();
      await pause(lasts(w));
      if (stale()) return;
    }
  }
  function win() {
    const hints = KidsHints.finish(save,id,spent(),true);
    if (!save.solved.includes(id)) save.solved.push(id);
    KB.save(state);
    // Pierwsza dobra para to najlepsza chwila, żeby powiedzieć, co ją łączy. Zastępuje to zwykłą pochwałę.
    const lesson = board.practice && {rhyme:"rhymes",start:"starts"}[board.by];
    const teach = !!lesson && KidsVoice.introduce(lesson,id);
    KIDS_STUDIO_CFG.quietWinCheer = teach;
    KB.logLevel(id,true,mistakes,hints,moves,seconds());
    KIDS_STUDIO_CFG.quietWinCheer = false;
    KB.report(hung().length,true);
    if (teach) speak(lesson);
    clearTimeout(waker);
    doneTimer = setTimeout(() => {
      beep([523,659,784,1046],.13);
      $("win").classList.add("show");
    },teach ? lasts(LINES.pl[lesson]) : 220);
  }

  /* ---------- podpowiedź ---------- */
  // Nie pokazuje pary. Czyta słowa do porównania, a dziecko samo słyszy, które pasuje.
  $("hintBtn").onclick = () => {
    if (busy || won()) return;
    if (!awake || spent()>=MAX_HINTS) {
      log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
      beep([260],.06);
      return shake($("hintBtn"));
    }
    const list = compare();
    if (!list) return shake(fan); // wszystko już wisi dobrze: zostaje wiatrak
    save.hints[id] = spent()+1;
    KB.save(state);
    log("hint",{hintsUsed:spent(),word:list[0]});
    show(stale => read(list,stale,board.by!=="rhyme"));
  };
  // Jedno słowo z trzema innymi. Rym słychać dopiero w parze, a głoska pada po każdym słowie.
  function compare() {
    const odd = board.loose && hung().find(g => !g.done && !matches(g.clips.filter(Boolean)));
    if (odd) return odd.clips.filter(Boolean); // dopóki wisi obcy, trzeba usłyszeć jego sznurek
    const loose = [...photos.values()].filter(p => !p.fixed && !p.group?.done && !(board.loose && p.group)).map(p => p.word);
    const right = w => { const g = photos.get(w).group; return g && full() && matches(g.clips); };
    const asks = [...hung().filter(g => g.given && !g.done).map(g => g.clips.find(w => w && (board.loose || photos.get(w).fixed))),...loose];
    const pairs = asks.map(a => [a,loose.find(b => b!==a && matches([a,b]))]).filter(([a,b]) => b && !right(b));
    if (!pairs.length) return;
    const [word,mate] = pairs[0];
    const others = loose.filter(w => w!==word && w!==mate && !matches([word,w]));
    const mixed = photos.get(word).group?.clips.filter(w => others.includes(w)) || [];
    const three = [...new Set([...mixed,...others])].slice(0,2);
    three.splice((id+spent())%(three.length+1),0,mate);
    return board.by==="rhyme" ? three.flatMap(w => [word,w]) : [word,...three];
  }
  const won = () => hung().every(g => g.done) && !board.gust;

  /* ---------- pasek i lista plansz ---------- */
  fan.onclick = () => { if (!busy && !won()) check(); };
  // Najpierw kończy się pokaz, a zaraz potem to samo dotknięcie działa na zdjęciu.
  room.addEventListener("pointerdown",e => {
    if (busy) hurry();
    if (e.target.closest("button")) return;
    if (board.loose && held?.group && e.target===$("desk")) down(held); // dotknięte zdjęcie, potem stół: schodzi ze sznurka
    letGo(); // dotknięcie obok odkłada zdjęcie
  },true);
  $("resetBtn").onclick = () => {
    if (won()) return;
    log("reset");
    start(id,{reset:true});
  };
  const pictures = text => words(text).map(w => PICTURES.draw(w,130));
  const tabs = [...$("tabs").children];
  function list(kind) {
    const {ids,chapters} = LISTS[kind];
    let from = 0;
    for (const tab of tabs) {
      tab.replaceChildren(...pictures(LISTS[tab.dataset.list].chapters[0][1]));
      tab.classList.toggle("now",tab.dataset.list===kind);
    }
    $("levels").className = kind;
    $("levels").replaceChildren(...chapters.map(([count,icons]) => {
      const part = document.createElement("section"), head = document.createElement("div");
      part.dataset.by = BOARDS[ids[from]-FIRST].by || "rhyme";
      head.className = "chapter";
      head.append(...pictures(icons));
      const list = document.createElement("div");
      list.className = "numbers";
      ids.slice(from,from += count).forEach(n => {
        const b = document.createElement("button");
        b.textContent = ids.indexOf(n)+1;
        b.dataset.level = n;
        b.className = (save.solved.includes(n) ? "solved" : "")+(n===id ? " now" : "");
        b.onclick = () => {
          $("picker").hidden = true;
          log("level_pick",{to:n});
          start(n);
        };
        list.append(b);
      });
      part.append(head,list);
      return part;
    }));
  }
  for (const tab of tabs) tab.onclick = () => list(tab.dataset.list);
  $("lvlLabel").onclick = () => {
    list(kindOf(id));
    log("picker_open");
    $("picker").hidden = false;
  };
  $("closePicker").onclick = () => { $("picker").hidden = true; };
  new ResizeObserver(() => { if (active() && photos) measure(); }).observe(room);

  /* ---------- przełącznik zabaw ---------- */
  const active = () => document.body.classList.contains("rhyming");
  function open({card = false} = {}) {
    // Zapis pamięciówki zostaje bez zmian, dopóki dziecko nie wejdzie do rymów albo głosek.
    save = state.rhymes ||= {};
    save.solved ||= [];
    save.hints ||= {};
    clearTimeout(mismatchTimer);
    clearTimeout(winTimer);
    document.body.classList.add("rhyming");
    if (!clips) tune();
    const {gap} = KidsCourse.track(save,IDS,() => save.solved);
    count();
    if (!card) KB.logAction("mode",{mode:"rhyme"});
    start(gap ?? (IDS.includes(save.curLevel) ? save.curLevel : FIRST),{quiet:card});
    if (card) {
      const cue = goal();
      if (KidsStart.goal(LINES.pl[cue],"pl",() => rollCall(0))) $("kidsStartPictures").textContent = "👂 🖼️ 🖼️";
      speak(cue);
    }
  }
  // Na rozgrzewce zdjęcia same się przedstawiają, więc wiadomo, że mówią.
  function rollCall(wait) {
    if (!board.practice || met.has(board.by)) return;
    met.add(board.by);
    show(async stale => {
      await pause(wait);
      if (!stale()) await read([...photos.keys()],stale,board.aloud);
    });
  }
  function close() {
    stopShow();
    clearTimeout(waker);
    hush();
    document.body.classList.remove("rhyming");
    KB.logAction("mode",{mode:"cards"});
  }
  // Kto zna już dziesięć rymów, dostaje rymy i głoski na zmianę, zawsze od najniższego braku.
  function next() {
    const left = kind => LISTS[kind].ids.filter(n => !save.solved.includes(n));
    const mine = kindOf(id), other = mine==="rhyme" ? "sound" : "rhyme", known = LISTS.rhyme.ids.length-left("rhyme").length;
    const [ahead] = left(mine).filter(n => n>id), [lowest] = left(mine), [turned] = left(other);
    start((known>=10 ? turned : undefined) ?? ahead ?? lowest ?? turned ?? IDS[(id-FIRST+1)%IDS.length]);
  }
  return {open,close,next,rest,active,by:() => active() && board.by};
})();
