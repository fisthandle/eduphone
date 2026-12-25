/*
Źródła. Nazwy „File:” to strony plików w Wikimedia Commons.

Okazy (okazy.webp) wycięte z dawnych atlasów, domena publiczna:
  oset, liść leszczyny, gałązka wierzby: O. W. Thomé 1885, File:Illustration Carduus nutans0 white.jpg,
    File:Illustration Corylus avellana0 clean.jpg, File:Illustration Salix caprea0.jpg
  trawa: R. Siélain, File:Atlas de poche des plantes des champs, des prairies et des bois (PLATE 24) (6022550422).jpg
  żołądź: P. Bessa, File:NAS-002a Quercus robur acorn.png   glony: File:Conferva albida.jpg
  motyl: F. Nemos, File:Inachis io Nemos.jpg
  gąsienica: W. Buckler, File:The larvæ of the British butterflies and moths BHL41107777.jpg
  ślimak: H. Morin, File:Pulmonata.jpg   płoć: A. F. Lydon, File:Rutilus rutilus 1879.jpg
  mysz: J. Ch. D. Schreber, File:Die Säugthiere in Abbildungen nach der Natur, mit Beschreibungen (Plate CLXXX.A) (8608896615).jpg
  zając: B. Liljefors, File:Bruno Liljefors - Hare studies 1885 white background.jpg
  wiewiórka, jeż, śpiący jeż: Iconographia Zoologica UvA, File:Sciurus vulgaris … UBA01 IZ20400005 - white background.png,
    File:Erinaceus europaeus … (white background).jpg, File:Erinaceus europaeus … UBA01 IZ20900011.tif
  żaba: File:Our reptiles and batrachians; a plain and easy account of the lizards … (1893) (14598493867).jpg
  sikorka, puszczyk, bocian: L. d'Hamonville, File:Atlas de poche des oiseaux de France, Suisse, et Belgique …
    (Pl. 43) (6388890883).jpg, (Pl. 9) (10069185123).jpg, (Pl. 63) (6388899427).jpg
  lis: File:Animal-Illuminerade-Figurer-Dog-Fox-2.jpg   szczupak: S. F. Denton, File:Denton Pike 1896.png
  czapla: Rijksmuseum, CC0, File:Blauwe reiger, RP-T-1952-15.jpg
Tła: Józef Chełmoński (zm. 1914), Muzeum Narodowe w Warszawie, domena publiczna, przycięte i miejscami domalowane:
  laka „Krajobraz z Podola” (MP 2272), staw „Kurka wodna” (MP 2263), las „Krajobraz – las” 1900 i „Bociany” (MP 561),
  zima „Sójka” (MP 564), susza „Pejzaż jesienny” (MP 1891)
Głosy: skrócone i wyciszone z szumu, wycinki na licencji oryginału:
  puszczyk: Vianney Bajart, CC BY-SA 4.0, File:Strix aluco male.oga
  sikorka: Vladimir Yu. Arkhipov, CC BY-SA 3.0, File:Parus major song.ogg
  bocian: felix.blume, CC BY-SA 3.0, File:Ciconia ciconia bill-clattering.ogg
  lis: Jugrü, CC BY-SA 3.0, File:Bellender Fuchs.ogg
  żaba: WrS.tm.pl, domena publiczna, File:Edible frogs, sounds. May. The Village of Krzemienica, Łódź Voivodeship, Poland.ogg
*/
"use strict";

const $ = id => document.getElementById(id);
const MAX_HINTS = 2, WAKE_MS = 20000;
const COMMIT = .15; // tyle drogi słońca trzeba przejść, żeby dzień naprawdę się zaczął
const BOARDS = CHAPTERS.flatMap(({rows,scene,cue="goal"},chapter)=>rows.map(row=>{
  const [head,free,deck,start=""] = row.split("|"), [id,hosts] = head.split(" ");
  const cards = [...deck.matchAll(/(-?)(\w)(!?)/g)].map(([,gone,kind,spare])=>({kind,gone:!!gone,spare:!!spare}));
  return {
    id:parseInt(id), chapter, cue, hosts:[...hosts], size:hosts.length+ +free, cards, start:[...start],
    scene:scene ?? (/[TJULW]/.test(hosts) ? "las" : "laka"), practice:id.endsWith("*")
  };
}));
const IDS = BOARDS.map(board=>board.id);
const stepOf = id => IDS.indexOf(id)+1;

const state = KB.load();
state.done ??= [];
state.hintsUsedByLevel ??= {};
const course = KidsCourse.track(state,IDS,()=>state.done);
const named = new Set(), met = new Set();
let lang = state.lang==="en" ? "en" : "pl";
let board, round, started, page, spots, chosen, ready, drag, day, waker, awake, bubbleTimer, caller, won=false;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const spent = () => state.hintsUsedByLevel[board.id] || 0;
const log = (action,info={}) => KB.logAction(action,{level:board.id,...info});
const seconds = () => Math.max(1,(Date.now()-started)/1000);
const busy = () => drag || day;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const inWinter = () => board.scene==="zima";

/* ---------- kto się naje: największe skojarzenie talerzy z porcjami ---------- */
// Każdy pusty talerz szuka najbliższej porcji. Gdy ktoś już ją ma, a może zjeść coś innego, ustępuje.
// Dzięki temu dobry układ wygrywa zawsze, a nie tylko wtedy, gdy zwierzęta same dobrze się podzielą.
function serve(at) {
  const food=at.flatMap((kind,from)=>kind && kind!=="j" ? Array.from({length:portions(kind)},(_,n)=>({from,n,kind})) : []);
  const meals=at.flatMap((kind,who)=>kind ? Array.from({length:plates(kind)},(_,n)=>({who,n})) : []);
  const far=(a,b)=>Math.hypot(spots[a].x-spots[b].x,spots[a].y-spots[b].y);
  const seek=(meal,asked)=>food.filter(portion=>EATS[at[meal.who]].includes(portion.kind))
    .sort((a,b)=>far(meal.who,a.from)-far(meal.who,b.from))
    .some(portion=>{
      if (asked.has(portion)) return false;
      asked.add(portion);
      if (portion.meal && !seek(portion.meal,asked)) return false;
      portion.meal=meal;
      meal.food=portion;
      return true;
    });
  for (const meal of meals) seek(meal,new Set());
  return meals;
}
const missing = meals => round.at.map((_,i)=>meals.filter(({who,food})=>who===i && !food).length);
const served = (meals,i) => meals.filter(({who})=>who===i).map(({food})=>food?.kind);

/* ---------- dźwięki: szelest, chrupanie, burczenie w brzuchu i prawdziwe głosy ---------- */
let audio, hiss;
function sound(play) {
  try {
    audio ??= new AudioContext();
    audio.resume();
    play(audio,audio.currentTime);
  } catch (_) {}
}
function noise(ms,pitch,volume,delay=0) {
  sound((ctx,now)=>{
    if (!hiss) {
      hiss=ctx.createBuffer(1,ctx.sampleRate/2,ctx.sampleRate);
      const wave=hiss.getChannelData(0);
      for (let i=0;i<wave.length;i++) wave[i]=Math.random()*2-1;
    }
    const from=now+delay/1000, to=from+ms/1000;
    const source=ctx.createBufferSource(), band=ctx.createBiquadFilter(), gain=ctx.createGain();
    source.buffer=hiss;
    band.type="bandpass";
    band.frequency.value=pitch;
    gain.gain.setValueAtTime(volume,from);
    gain.gain.exponentialRampToValueAtTime(.001,to);
    source.connect(band).connect(gain).connect(ctx.destination);
    source.start(from,Math.random()*.2);
    source.stop(to);
  });
}
function tone(from,to,ms,volume,delay=0) {
  sound((ctx,now)=>{
    const start=now+delay/1000, end=start+ms/1000, wave=ctx.createOscillator(), gain=ctx.createGain();
    wave.frequency.setValueAtTime(from,start);
    wave.frequency.exponentialRampToValueAtTime(to,end);
    gain.gain.setValueAtTime(.001,start);
    gain.gain.linearRampToValueAtTime(volume,start+.02);
    gain.gain.exponentialRampToValueAtTime(.001,end);
    wave.connect(gain).connect(ctx.destination);
    wave.start(start);
    wave.stop(end);
  });
}
const rustle = () => { noise(130,1700,.35); noise(90,2600,.2,60); };
const munch = () => { for (let i=0;i<3;i++) noise(45,1300+i*250,.4,i*70); };
const gulp = () => tone(330,120,130,.22);
const thud = () => noise(80,370,.4); // tak się nie da
const growl = () => { for (let i=0;i<4;i++) tone(95-i*6,58,170,.35,i*120); };

/* ---------- miejsca na łące ---------- */
// Rzędy od horyzontu do przodu. Wybieramy taki podział, w którym okazy są największe.
function layout() {
  const {width,height}=$("scene").getBoundingClientRect(), n=board.size;
  let best={s:0};
  for (let rows=1;rows<=Math.min(4,n);rows++) {
    const wide=Math.ceil(n/rows), s=Math.min(width/(wide+.12),height*.73/(.81+.97*(rows-1)),height*.34,190);
    if (s>best.s*1.04) best={s,rows,wide};
  }
  const {s,rows}=best, counts=Array(rows).fill(Math.floor(n/rows));
  // Nadwyżka trafia do środkowych i przednich rzędów, więc rzędy mijają się jak na prawdziwej łące.
  for (let left=n%rows, order=[...counts.keys()].sort((a,b)=>Math.abs(a-(rows-.6)/2)-Math.abs(b-(rows-.6)/2)); left; left--) counts[order.shift()]++;
  const front=height-s*.09, back=rows>1 ? Math.max(height*.27+s*.72,front-s*1.32*(rows-1)) : front-Math.max(0,height*.62-s)*.45;
  const slots=counts.flatMap((count,row)=>{
    const y=rows>1 ? back+(front-back)*row/(rows-1) : back, gap=width/count;
    // Równe rzędy lekko się mijają, o ile zostaje na to miejsce.
    const sway=rows>1 && counts.every(c=>c===count) ? Math.min(gap*.11,Math.max(0,gap-s*1.04)/2)*(row%2 ? 1 : -1) : 0;
    return Array.from({length:count},(_,k)=>({
      row, x:clamp(gap*(k+.5)+sway,s*.52,width-s*.52),
      y:y-(count>2 ? (k%2)*s*.06 : 0), s:s*(rows>1 ? .9+.1*row/(rows-1) : 1)
    }));
  });
  // Gospodarze siedzą pośrodku tylnego rzędu, a jedzenie rośnie przed nimi.
  const middle=[...slots].sort((a,b)=>a.row-b.row || Math.abs(a.x-width/2)-Math.abs(b.x-width/2)).slice(0,board.hosts.length);
  spots=[...middle.sort((a,b)=>a.row-b.row || a.x-b.x),...slots.filter(slot=>!middle.includes(slot))];
  // Słońce wschodzi i zachodzi nad tylnym rzędem, nigdy na nim.
  const head=Math.min(...slots.filter(({row,x,s})=>!row && (x-s/2<width*.11+34 || x+s/2>width*.89-34)).map(({y,s})=>y-s));
  Object.assign(sky,{x0:width*.11,x1:width*.89,low:clamp(height*.235,40,Math.max(40,head-26)),high:Math.max(34,height*.085)});
  const top=t=>{ const {x,y}=sunAt(t); return x.toFixed(1)+" "+y.toFixed(1); };
  const path="M"+Array.from({length:25},(_,i)=>top(i/24)).join("L");
  document.querySelector("#arc path").setAttribute("d",path);
  $("shadow").style.offsetPath='path("'+path+'")';
}
const sky = {};
const sunAt = t => ({x:sky.x0+(sky.x1-sky.x0)*t, y:sky.low-(sky.low-sky.high)*Math.sin(Math.PI*t)});

/* ---------- rysowanie ---------- */
function make(tag,name,vars={}) {
  const el=document.createElement(tag);
  el.className=name;
  for (const [key,value] of Object.entries(vars)) el.style.setProperty("--"+key,value);
  return el;
}
function fig(kind) {
  const cell=SHEET.indexOf(kind==="z" ? "o" : kind);
  return make("i","fig",{u:cell%5,v:Math.floor(cell/5)});
}
// Roślina pokazuje tyle sztuk, ile porcji daje. Każdą zjada ktoś inny.
function body(kind) {
  const el=make("span","body"+(portions(kind)===4 ? " heap" : portions(kind)===2 ? " pair" : ""));
  el.append(make("i","shade"),...Array.from({length:portions(kind)},()=>fig(kind)));
  return el;
}
function dish(kind) {
  const el=make("i","dish");
  if (kind) el.append(fig(kind));
  return el;
}
function draw(fresh) {
  $("scene").className=board.scene+(round.moves && round.at.every(Boolean) && !won ? " ready" : "");
  $("meadow").replaceChildren(...spots.map(({x,y,s,row},i)=>{
    const kind=round.at[i], el=make("button","spot "+(kind ? "taken" : "free"),{s:s+"px"});
    el.style.translate=(x-s/2)+"px "+(y-s)+"px";
    el.style.zIndex=1+row;
    if (kind) {
      if ("aPE".includes(kind)) el.classList.add("wet",...(kind==="a" ? ["weed"] : []));
      if (i===fresh) el.classList.add("new");
      el.append(body(kind));
      const row=make("span","dishes");
      row.append(...Array.from({length:round.empty[i]},()=>{ const d=dish(); d.classList.add("miss"); return d; }));
      el.append(row);
    }
    el.ariaLabel=kind ? LINES[lang][kind] : txt("Wolne miejsce","Free spot");
    el.onpointerdown=e=>grab(e,kind,i);
    el.onclick=e=>{ if (e.detail===0 && !busy()) touch(kind,i); };
    return el;
  }));
  $("hintBtn").classList.toggle("asleep",!awake || spent()>=MAX_HINTS);
  $("hintBtn").textContent="💡"+(MAX_HINTS-spent());
  $("hintBtn").disabled=won;
}
function drawShelf() {
  const n=board.cards.length, tall=innerHeight<innerWidth;
  const cols=tall ? (n>4 ? 2 : 1) : (n>5 ? Math.ceil(n/2) : n);
  $("shelf").style.setProperty("--cols",cols);
  $("shelf").style.setProperty("--rows",Math.ceil(n/cols));
  $("shelf").replaceChildren(...board.cards.map(({kind,gone,spare})=>{
    const el=make("button","slab"+(gone ? " gone" : spare && spent()>=MAX_HINTS ? " spare" : ""));
    el.classList.toggle("chosen",kind===chosen);
    el.append(body(kind));
    el.ariaLabel=LINES[lang][kind];
    el.dataset.kind=kind;
    el.onpointerdown=e=>gone ? refuse(e,el) : grab(e,kind);
    el.onclick=e=>{ if (e.detail===0 && !busy() && !gone) touch(kind); };
    return el;
  }));
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=txt("pl-PL","en-US");
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=stepOf(board.id);
  $("intro").textContent=LINES[lang].intro;
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  for (const [id,key] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",sun:"sun",
    nextBtn:"next",prev:"level",more:"level",closeBtn:"level",vSpeakBtn:"intro"
  })) $(id).ariaLabel=LINES[lang][key];
}

/* ---------- dymek: co kto je ---------- */
function showBubble(anchor,kind,status) {
  const el=$("bubble"), rows=[], name=document.createElement("b");
  name.textContent=LINES[lang][kind==="j" ? "J" : kind]; // śpiący jeż ma w lektorze całe zdanie
  if (status) {
    // Podpowiedź: talerze z dzisiejszego układu, puste pulsują.
    const row=make("div","row need");
    row.append(...status.map(food=>{ const d=dish(food); if (!food) d.classList.add("miss"); return d; }));
    rows.push(row);
  }
  // Zimą na stole są tylko gałązki, zapasy, myszy i zające.
  const menu=[...EATS[kind] ?? ""].filter(food=>inWinter() ? (WINTER+"MH").includes(food) : !WINTER.includes(food));
  // Potrawa, której na tej planszy nie ma, jest przygaszona. Dostępne świecą na zmianę.
  const here=food=>round.at.includes(food) || board.cards.some(card=>card.kind===food && !card.gone);
  const choice=!status && menu.filter(here).length>1;
  for (const food of menu) {
    const row=make("div","row"+(!here(food) ? " gone" : choice ? " either" : ""));
    row.append(...Array.from({length:plates(kind)},()=>dish(food)));
    rows.push(row);
  }
  // Roślina nie je nikogo. Rośnie dzięki słońcu.
  if (!(kind in EATS)) { const sun=document.querySelector("#sun svg").cloneNode(true); sun.setAttribute("class","shine"); rows.push(sun); }
  el.replaceChildren(name,...rows);
  el.hidden=false;
  const frame=$("scene").getBoundingClientRect(), a=anchor.getBoundingClientRect(), {offsetWidth:w,offsetHeight:h}=el;
  const middle=a.x+a.width/2-frame.x, x=clamp(middle-w/2,6,frame.width-w-6);
  const above=a.y-frame.y-h-8, over=above>4 || a.y>=frame.bottom;
  el.className=over ? "above" : "below";
  el.style.setProperty("--tip",clamp(middle-x,20,w-20)+"px");
  el.style.translate=x+"px "+clamp(over ? above : a.bottom-frame.y+8,4,frame.height-h-6)+"px";
  clearTimeout(bubbleTimer);
  bubbleTimer=setTimeout(hideBubble,6000);
}
function hideBubble() {
  clearTimeout(bubbleTimer);
  $("bubble").hidden=true;
  if (round) bubbleTimer=setTimeout(wish,3500);
}
function call(kind) {
  if (!VOICES[kind]) return false;
  caller?.pause();
  caller=new Audio(VOICES[kind]);
  caller.play().catch(()=>{});
  return true;
}
function introduce(kind,anchor) {
  named.add(kind);
  speak(kind);
  showBubble(anchor,kind);
}

/* ---------- plansza ---------- */
function start(id,{reset=false}={}) {
  drag?.cancel();
  stopDay();
  hideBubble();
  const opening=!board;
  board=BOARDS.find(b=>b.id===id) ?? BOARDS[0];
  state.level=board.id;
  if (reset || state.round?.id!==board.id || state.round.at?.length!==board.size) {
    const at=Array.from({length:board.size},(_,i)=>board.hosts[i] ?? board.start[i-board.hosts.length] ?? "");
    state.round={id:board.id,at,empty:at.map(()=>0),moves:0,fails:reset && !won && state.round ? state.round.fails : 0};
  }
  round=state.round;
  won=false;
  chosen=ready=undefined;
  started=Date.now();
  if (!reset) {
    awake=round.fails>0;
    clearTimeout(waker);
    waker=setTimeout(()=>{ awake=true; if (!busy()) draw(); },WAKE_MS);
  }
  $("win").hidden=true;
  $("picker").hidden=true;
  drawShelf();
  layout();
  draw();
  labels();
  sunrise();
  document.body.classList.toggle("invite",stepOf(board.id)<3);
  KB.save(state);
  log("level_start",{step:stepOf(board.id),chapter:board.chapter+1,scored:!board.practice,practice:board.practice,reset});
  if (reset) return;
  if (!opening || !KidsStart.goal(LINES[lang][board.cue],lang,wish)) {
    clearTimeout(bubbleTimer);
    bubbleTimer=setTimeout(wish,500);
  }
  // Najpierw licznik, bo zmiana celu też jest jednym z dwóch odczytów.
  const early=KidsVoice.introduce(board.cue,board.id);
  if (KidsVoice.changedGoal(board.cue) || early) speak(board.cue);
}
// Na rozgrzewce gospodarze sami, po kolei, pokazują, na co mają ochotę. Kończy to pierwsza położona karta.
function wish(k=0) {
  if (!board.practice || busy() || won || round.moves || document.querySelector("dialog[open],.overlay:not([hidden])")) return;
  showBubble($("meadow").children[k],board.hosts[k]);
  clearTimeout(bubbleTimer);
  if (board.hosts.length>1) bubbleTimer=setTimeout(()=>wish((k+1)%board.hosts.length),3200);
}
function changed(fresh) {
  round.moves++;
  KB.save(state);
  draw(fresh);
}
function put(kind,to,from) {
  const was=round.at[to], trace=round.empty[to];
  if (to<board.hosts.length || to===from) return refuseSpot(to);
  if (from===undefined) {
    round.at[to]=kind;
    round.empty[to]=0;
  } else {
    // Przestawione zwierzę zabiera swój pusty talerz. Dwa okazy zamieniają się miejscami.
    [round.at[to],round.at[from]]=[kind,was];
    [round.empty[to],round.empty[from]]=[round.empty[from],trace];
  }
  ready=undefined;
  rustle();
  log("place",{kind,to,from});
  changed(to);
  // Dołożone zwierzę też chce jeść. Przy pierwszym spotkaniu mówi o tym od razu.
  if (kind in EATS && !met.has(kind)) {
    met.add(kind);
    showBubble($("meadow").children[to],kind);
  }
  if (stepOf(board.id)<3 && round.at.every(Boolean) && KidsVoice.introduce("sun",board.id)) speak("sun");
}
function remove(from) {
  const kind=round.at[from];
  round.at[from]="";
  round.empty[from]=0;
  noise(160,900,.25);
  log("remove",{kind,from});
  changed();
}
function jolt(el,name="shake") {
  if (!el) return;
  el.classList.remove(name);
  void el.offsetWidth;
  el.classList.add(name);
}
function refuse(event,el) {
  if (busy() || won) return;
  thud();
  jolt(el);
  hideBubble();
  if (KidsVoice.remind("gone")) speak("gone");
}
function refuseSpot(i) {
  thud();
  jolt($("meadow").children[i]);
}

/* ---------- palec: karty i okazy ---------- */
const placeAt = (x,y) => {
  const {left,top,right,bottom}=$("scene").getBoundingClientRect();
  if (x<left || x>right || y<top || y>bottom) return undefined;
  // Upuszczona gdziekolwiek na łące karta trafia na najbliższe wolne miejsce. Prosto na okaz zamienia go.
  const near=spots.map((spot,i)=>({i,far:Math.hypot(spot.x-(x-left),spot.y-spot.s*.45-(y-top))/spot.s})).sort((a,b)=>a.far-b.far);
  if (near[0].far<.45 && near[0].i>=board.hosts.length) return near[0].i;
  return near.find(({i})=>!round.at[i])?.i;
};
function touch(kind,i) {
  if (won) return;
  if (i===undefined) {
    chosen=ready=kind; // drugie dotknięcie karty nie odznacza: dziecko chce położyć jeszcze jedną
    drawShelf();
    noise(60,1500,.25);
    introduce(kind,[...$("shelf").children].find(el=>el.dataset.kind===kind));
    return log("choose",{kind});
  }
  const el=$("meadow").children[i];
  // Karta wybrana przed chwilą zamienia okaz, tak jak przeciągnięta. Położona już nie, więc okaz znowu się przedstawia.
  if (ready && ready!==kind && i>=board.hosts.length) return put(ready,i);
  if (kind) {
    log("who",{kind});
    KidsLab.sfx("tap");
    introduce(kind,el);
    if (VOICES[kind]) setTimeout(()=>{ if (!day && !won) call(kind); },900);
    return;
  }
  if (chosen) return put(chosen,i);
  noise(60,700,.3);
  jolt(el);
  for (const slab of $("shelf").children) jolt(slab);
}
function grab(event,kind,from) {
  if (busy() || won || !event.isPrimary || event.button!==0) return;
  hideBubble();
  const el=event.currentTarget, fixed=from<board.hosts.length || !kind;
  let ghost, target;
  const aim=e=>{
    ghost.style.translate=(e.clientX-ghost.size/2)+"px "+(e.clientY-ghost.size*.82)+"px";
    const now=placeAt(e.clientX,e.clientY-ghost.size*.3);
    if (now===target) return;
    $("meadow").children[target]?.classList.remove("near");
    $("meadow").children[target=now]?.classList.add("near");
  };
  const drop=()=>{
    ghost?.remove();
    el.classList.remove("held");
    $("meadow").children[target]?.classList.remove("near");
    drag=undefined;
  };
  drag=KidsSafeDrag.begin(event,{
    onMove(e,{moved}) {
      if (!drag || !moved) return;
      if (fixed) {
        // Gospodarz mieszka tu na stałe.
        if (kind && !el.classList.contains("shake")) { jolt(el); thud(); }
        return;
      }
      if (!ghost) {
        ghost=make("div","");
        ghost.id="flying";
        ghost.size=Math.max(74,spots[0].s);
        ghost.style.width=ghost.style.height=ghost.size+"px";
        ghost.append(body(kind));
        document.body.append(ghost);
        el.classList.add("held");
        noise(70,2000,.25);
        if (!named.has(kind)) { named.add(kind); speak(kind); }
      }
      aim(e);
    },
    onCancel:drop,
    onEnd(e,{moved}) {
      const to=target;
      drop();
      if (!moved) return touch(kind,from);
      if (fixed) return;
      if (to!==undefined) return put(kind,to,from);
      if (from!==undefined) {
        const {left,right,top,bottom}=$("scene").getBoundingClientRect();
        const inside=e.clientX>left && e.clientX<right && e.clientY>top && e.clientY<bottom;
        return inside ? refuseSpot(from) : remove(from);
      }
      thud();
      jolt(el);
    }
  });
}

/* ---------- dzień: czysta funkcja czasu od 0 (świt) do 1 (noc) ---------- */
const MEAL = 640;
// Najpierw jedzą roślinożercy, potem łowcy, a na końcu bocian i czapla, bo im smakują też łowcy.
function plan() {
  const meals=serve(round.at), waves=[[],[],[]], bites=[];
  round.at.forEach((kind,who)=>{
    const mine=meals.filter(meal=>meal.who===who && meal.food);
    if (mine.length) waves[BIG.includes(kind) ? 2 : HUNTERS.includes(kind) ? 1 : 0].push(mine);
  });
  let now=0;
  for (const wave of waves) {
    const step=wave.length>1 ? Math.min(210,760/(wave.length-1)) : 0;
    wave.forEach((mine,k)=>mine.forEach((meal,n)=>bites.push({...meal,from:meal.food.from,part:meal.food.n,kind:meal.food.kind,t0:now+k*step+n*MEAL})));
    if (wave.length) now+=(wave.length-1)*step+Math.max(...wave.map(mine=>mine.length))*MEAL;
  }
  // Świt i wieczór mają stały udział, więc nawet pusta łąka przeżywa cały dzień.
  const total=Math.min(5000,Math.max(1700,now/.74)), span=now || 1, at=ms=>COMMIT+(ms/span)*.74;
  for (const bite of bites) Object.assign(bite,{t1:at(bite.t0+MEAL),t0:at(bite.t0)});
  return {bites,total,empty:missing(meals)};
}
const ease = u => u*u*(3-2*u);
// Barwa nieba i barwa łąki. Nocą niebo ciemnieje mocniej, żeby okazy zostały widoczne.
const DAWN=[[255,222,204],[255,232,214]], NOON=[[255,255,255],[255,255,255]], DUSK=[[255,172,122],[255,206,158]], NIGHT=[[74,90,160],[170,178,222]];
const mix = (from,to,u) => from.map((rgb,k)=>rgb.map((v,i)=>Math.round(v+(to[k][i]-v)*clamp(u,0,1))));
const shine = ([sky,ground]) => { $("light").style.background="linear-gradient(rgb("+sky+") 20%,rgb("+ground+") 38%)"; };
function render(t) {
  const {x,y}=sunAt(t), night=clamp((t-.88)/.12,0,1);
  $("sun").style.translate=x+"px "+(y+night*night*46)+"px";
  $("sun").style.opacity=1-night;
  $("moon").style.opacity=night;
  shine(t<.2 ? mix(DAWN,NOON,t/.2) : t<.6 ? NOON : t<.86 ? mix(NOON,DUSK,(t-.6)/.26) : mix(DUSK,NIGHT,(t-.86)/.14));
  if (!day?.plan) return;
  const {bites,empty}=day.plan, nodes=[...$("meadow").children], width=$("scene").clientWidth;
  nodes.forEach((node,i)=>{
    const kind=round.at[i], el=node.querySelector(".body");
    if (!kind) return;
    // Talerze pojawiają się o świcie. Pełny pokazuje, co się na nim znalazło.
    const row=node.querySelector(".dishes"), mine=bites.filter(bite=>bite.who===i);
    if (row.children.length!==plates(kind) || day.fresh) row.replaceChildren(...Array.from({length:plates(kind)},()=>dish()));
    mine.forEach((bite,n)=>{
      const full=t>=(bite.t0+bite.t1)/2;
      if (full && !row.children[n].firstChild) { row.children[n].append(fig(bite.kind)); HUNTERS.includes(kind) ? gulp() : munch(); }
    });
    row.style.opacity=clamp((t-.04)/.08,0,1);
    // Droga do jedzenia i z powrotem.
    const now=mine.find(bite=>t>=bite.t0 && t<bite.t1);
    let dx=0, dy=0, hop=0, turn=1;
    if (now) {
      const u=(t-now.t0)/(now.t1-now.t0), home=spots[i], goal=spots[now.from], plant=!(now.kind in EATS);
      let side=Math.sign(home.x-goal.x) || 1;
      if (Math.abs(goal.x+side*home.s*.36-width/2)>width/2-home.s*.45) side=-side;
      const out=u<.42 ? ease(u/.42) : u<.58 ? 1 : ease((1-u)/.42);
      dx=(goal.x-home.x+(plant ? side*home.s*.36 : 0))*out;
      dy=(goal.y-home.y+(plant ? 0 : 1))*out;
      turn=(u<.58 ? -side : side)<0 ? -1 : 1;
      hop=Math.sin(Math.PI*(u<.42 ? u/.42 : u<.58 ? 0 : (1-u)/.42))*home.s*(HOP[kind] ?? .1);
      if (u>=.42 && u<.58) hop=Math.abs(Math.sin((u-.42)/.16*Math.PI*2))*home.s*-.04;
    }
    node.style.zIndex=now ? 40 : 1+spots[i].row;
    el.style.transform=now ? "translate("+dx+"px,"+dy+"px)" : "";
    const figs=el.querySelectorAll(".fig");
    if (kind in EATS) figs[0].style.transform=now ? "translateY("+-hop+"px) scaleX("+turn+")" : "";
    // Zjedzone znika dokładnie wtedy, gdy ktoś przy nim stoi.
    const left=bites.filter(bite=>bite.from===i).map(bite=>{
      const gone=clamp((t-bite.t0)/(bite.t1-bite.t0)-.4,0,.18)/.18;
      figs[bite.part].style.scale=1-gone;
      return 1-gone;
    });
    if (left.length===figs.length) {
      el.querySelector(".shade").style.opacity=Math.max(...left);
      if (kind in EATS && !left[0] && !empty[i]) row.style.opacity=0;
    }
  });
  day.fresh=false;
}
function sunrise() {
  day=undefined;
  render(0);
}
function stopDay() {
  if (!day) return;
  cancelAnimationFrame(day.frame);
  day=undefined;
}
function begin() {
  hideBubble();
  chosen=ready=undefined;
  drawShelf();
  $("scene").classList.remove("ready");
  day={t:COMMIT,plan:plan(),speed:1,fresh:true,last:performance.now(),goal:COMMIT};
  log("day",{at:round.at.join(".")});
  day.frame=requestAnimationFrame(tick);
}
function tick(now) {
  if (!day) return;
  const step=(now-day.last)/day.plan.total*day.speed;
  day.last=now;
  // Słońce idzie za palcem, ale nie szybciej, niż da się obejrzeć. Puszczone wędruje dalej samo.
  day.t=Math.min(1,day.goal===undefined ? day.t+step : Math.max(day.t,Math.min(day.goal,day.t+step*1.25)));
  render(day.t);
  if (day.t<1) day.frame=requestAnimationFrame(tick);
  else evening();
}
function evening() {
  const {empty}=day.plan;
  round.empty=empty;
  if (empty.every(n=>!n)) return finish();
  round.fails++;
  awake=true;
  KB.save(state);
  KB.logLevel(board.id,false,round.fails,KidsHints.finish(state,board.id,spent(),false),round.moves,seconds());
  log("hungry",{who:round.at.filter((_,i)=>empty[i]).join("")});
  growl();
  if (KidsVoice.remind(LINES[lang].hungry)) speak("hungry");
  const eaten=new Set(day.plan.bites.filter(({kind})=>kind in EATS).map(({from})=>from)), from=performance.now();
  const {width}=$("scene").getBoundingClientRect();
  // Głodni odchodzą w noc, a o świcie wszyscy wracają. Puste talerze zostają.
  const walk=now=>{
    const u=clamp((now-from)/2100*(day.speed>1 ? 2.2 : 1),0,1), out=ease(clamp(u/.42,0,1));
    [...$("meadow").children].forEach((node,i)=>{
      const el=node.querySelector(".body");
      if (!el || !(round.at[i] in EATS)) return;
      if (u>=.6) {
        el.style.transform="";
        el.querySelector(".fig").style.transform=el.querySelector(".fig").style.scale="";
        el.style.opacity=clamp((u-.62)/.3,0,1);
      } else if (empty[i] && !eaten.has(i)) {
        const way=spots[i].x<width/2 ? -1 : 1;
        el.style.transform="translate("+way*out*spots[i].s*.55+"px,0)";
        el.querySelector(".fig").style.transform="scaleX("+way+") rotate("+out*9+"deg)";
        el.style.opacity=1-out;
      }
    });
    if (u>=.6) for (const el of $("meadow").querySelectorAll(".pair .fig,.heap .fig")) el.style.scale=clamp((u-.62)/.3,0,1);
    const dawn=ease(clamp((u-.55)/.45,0,1)), back=sunAt(0);
    shine(mix(NIGHT,DAWN,dawn));
    $("moon").style.opacity=1-dawn;
    $("sun").style.translate=back.x+"px "+(back.y+(1-dawn)*40)+"px";
    $("sun").style.opacity=dawn;
    if (u<1) return day.frame=requestAnimationFrame(walk);
    sunrise();
    draw();
    const hungry=empty.findIndex(Boolean);
    if (board.practice) showBubble($("meadow").children[hungry],round.at[hungry]);
  };
  day.frame=requestAnimationFrame(walk);
}
function finish() {
  won=true;
  const hints=KidsHints.finish(state,board.id,spent(),true), last=!state.done.includes(board.id) && state.done.length===BOARDS.length-1;
  if (!state.done.includes(board.id)) state.done.push(board.id);
  // Ostatnia brakująca plansza kończy trasę. Późniejsze powtórki idą po kolei.
  state.level=last ? IDS[0] : course.next(board.id) ?? IDS[(IDS.indexOf(board.id)+1)%IDS.length];
  const {moves,fails}=round, meals=serve(round.at);
  delete state.round;
  KB.save(state);
  // Głos nakarmionego gospodarza zastępuje ogólną pochwałę.
  window.KIDS_STUDIO_CFG.quietWinCheer=board.hosts.some(kind=>call(kind));
  KB.logLevel(board.id,true,fails,hints,moves,seconds());
  KB.report(state.done.length,state.done.length===BOARDS.length);
  stopDay();
  // Najedzeni gospodarze z tym, co dziś dostali.
  $("prize").replaceChildren(...board.hosts.slice(0,4).map((kind,i)=>{
    const el=make("span",""), row=make("span","dishes");
    row.append(...served(meals,i).map(kind=>dish(kind)));
    el.append(body(kind),row);
    return el;
  }));
  $("nextBtn").textContent=last ? "↺" : "▶";
  $("win").hidden=false;
  $("hintBtn").disabled=true;
  KidsLab.sfx("win");
}

/* ---------- słońce pod palcem ---------- */
$("sun").onpointerdown=event=>{
  if (day) return;
  if (drag || won || !event.isPrimary || event.button!==0) return;
  hideBubble();
  const {left}=$("scene").getBoundingClientRect(), grip=event.clientX-left-sky.x0;
  const reach=e=>clamp((e.clientX-left-grip-sky.x0)/(sky.x1-sky.x0),0,1);
  drag=KidsSafeDrag.begin(event,{
    onMove(e) {
      if (day) day.goal=Math.max(day.goal,reach(e));
      else if (reach(e)<COMMIT) render(reach(e));
      else begin();
    },
    onCancel:release,
    onEnd(e,{moved}) {
      release();
      if (day) return;
      // Samo dotknięcie pokazuje, w którą stronę wędruje słońce.
      log("sun_tap");
      noise(120,1200,.2);
      const from=performance.now(), sway=now=>{
        const u=(now-from)/700;
        if (day || drag || u>=1) return !day && !drag && render(0);
        render(Math.sin(Math.PI*u)*.13);
        requestAnimationFrame(sway);
      };
      requestAnimationFrame(sway);
    }
  });
};
function release() {
  drag=undefined;
  if (day) day.goal=undefined;
}
$("scene").addEventListener("pointerdown",({target})=>{
  // Dotknięcie w trakcie dnia przyspiesza go.
  if (day) { if (day.goal===undefined) day.speed=3; }
  // Dotknięta trawa szeleści i pokazuje, gdzie jest miejsce, a na pełnej łące budzi słońce.
  else if (target===$("scene") && !won) {
    rustle();
    const free=[...$("meadow").children].filter((_,i)=>!round.at[i]);
    for (const el of free.length ? free : [$("sun")]) jolt(el);
  }
},true);
addEventListener("resize",()=>{
  drag?.cancel();
  hideBubble();
  drawShelf();
  layout();
  if (day) return render(day.t);
  draw();
  render(won ? 1 : 0);
});

/* ---------- przyciski ---------- */
$("resetBtn").onclick=()=>{
  if (busy()) return;
  log("reset");
  start(board.id,{reset:true});
};
$("hintBtn").onclick=()=>{
  if (busy() || won) return;
  if (spent()>=MAX_HINTS || !awake) {
    log(spent()<MAX_HINTS ? "hint_early" : "hint_blocked",{hintsUsed:spent()});
    thud();
    return jolt($("hintBtn"));
  }
  const meals=serve(round.at), empty=missing(meals), hungry=empty.findIndex(Boolean);
  if (hungry<0) {
    // Wszyscy mają co jeść, więc szkoda podpowiedzi. Brakuje tylko dnia.
    jolt($("sun"));
    return speak("sun");
  }
  const first=!spent();
  state.hintsUsedByLevel[board.id]=spent()+1;
  KB.save(state);
  log("hint",{hintsUsed:spent()});
  draw();
  drawShelf();
  speak(first ? "tip" : "spare");
  if (first) {
    growl();
    showBubble($("meadow").children[hungry],round.at[hungry],served(meals,hungry));
  } else {
    // Drży karta na półce i wszystko, co z niej już stoi na łące.
    const {kind}=board.cards.find(card=>card.spare);
    jolt(document.querySelector(".slab.spare"));
    round.at.forEach((put,i)=>{ if (put===kind && i>=board.hosts.length) jolt($("meadow").children[i]); });
  }
};
$("nextBtn").onclick=()=>start(state.level);
$("btnLang").onclick=()=>{
  if (busy()) return;
  lang=state.lang=txt("en","pl");
  KB.save(state);
  hideBubble();
  labels();
  drawShelf();
  if (!won) draw();
  speak(board.cue);
};

/* ---------- wybór planszy ---------- */
function showPage(n) {
  page=n;
  $("lesson").replaceChildren(body(CHAPTERS[page].icon));
  $("prev").disabled=page===0;
  $("more").disabled=page===CHAPTERS.length-1;
  $("levels").replaceChildren(...BOARDS.filter(b=>b.chapter===page).map(({id})=>{
    const button=document.createElement("button"), done=state.done.includes(id);
    button.textContent=(done ? "★ " : "")+stepOf(id);
    button.classList.toggle("won",done);
    button.classList.toggle("here",id===board.id);
    button.onclick=()=>{
      // Ta sama plansza gra dalej. Nowy start wyglądałby w raporcie na porzucenie.
      if (id===board.id && !won) return $("closeBtn").click();
      log("level_pick",{to:id});
      start(id);
    };
    return button;
  }));
  $("picker").hidden=false;
}
$("lvlLabel").onclick=()=>{ if (!busy()) showPage(board.chapter); };
$("prev").onclick=()=>showPage(page-1);
$("more").onclick=()=>showPage(page+1);
$("closeBtn").onclick=()=>{ $("picker").hidden=true; };

/* ---------- pomoc ---------- */
$("helpBtn").onclick=()=>{
  if (busy()) return;
  log("help_open");
  const empty=dish(), sun=()=>document.querySelector("#sun svg").cloneNode(true);
  empty.classList.add("miss");
  $("legend").replaceChildren(...[
    [body("M"),"card"],[dish("M"),"who"],[body("g"),"share"],[sun(),"sun"],[empty,"dish"],
    ["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],["?","help"],["▶","next"],["🔬","truth"]
  ].map(([icon,key])=>{
    const button=document.createElement("button");
    button.append(icon);
    button.ariaLabel=LINES[lang][key];
    button.onclick=()=>speak(key);
    return button;
  }));
  $("helpOverlay").hidden=false;
  speak("intro");
};
$("vSpeakBtn").onclick=()=>speak("intro");
$("vPlayBtn").onclick=()=>{
  KB.stopSpeak();
  $("helpOverlay").hidden=true;
  KidsStart.resume();
  log("intro_close");
};

$("rays").innerHTML=Array.from({length:16},(_,i)=>'<path transform="rotate('+i*22.5+')" d="'+(i%2 ? "M-4 -27Q-6 -35 0 -40Q6 -35 4 -27Z" : "M-5 -26L0 -48L5 -26Z")+'"/>').join("");
start(course.gap ?? state.level ?? IDS[0]);
