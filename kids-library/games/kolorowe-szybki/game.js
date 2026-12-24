"use strict";

const $ = id => document.getElementById(id);
const state = KB.load();
state.boards ??= {};
state.solved ??= [];
state.hintsUsedByLevel ??= {};
const course = KidsCourse.track(state,PICTURES.map((_,i)=>i),state.solved);
if (course.gap!==undefined) delete state.returnLevel;
const flow = KidsFlow.create({kind:"mission",max:PICTURES.length});
const confidence = KidsAdaptive.createConfidenceGuard();
const tray = $("tray"), board = $("board"), picture = $("picture");
const model = $("model"), ghost = $("ghost");
let lang = state.lang==="en" ? "en" : "pl";
let lvl, task, round, started, page, drag, won, easier;
const txt = (pl,en) => lang==="pl" ? pl : en;
const speak = key => KB.speak(LINES[lang][key],lang);
const hints = () => state.hintsUsedByLevel[lvl] || 0;
const log = (action,info={}) => KB.logAction(action,{level:lvl+1,...info});

function paint(canvas, layers, size=384) {
  if (canvas.width!==size || canvas.height!==size) canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.clearRect(0,0,size,size);
  for (const {name,turn=0} of layers) {
    ctx.save();
    ctx.scale(size/100,size/100);
    ctx.translate(50,50);
    ctx.rotate(turn*Math.PI/2);
    ctx.translate(-50,-50);
    paintGlass(ctx,name);
    ctx.restore();
  }
}
function drawModel(canvas,entry,size) {
  paint(canvas,entry.scene.map(name => ({name})),size);
}
function drawPicture(layers) {
  paint(picture,layers.map(({card,turn})=>({name:task.cards[card].name,turn})));
}

// Rysunki są w tej samej rozdzielczości niezależnie od ekranu. Nie wymagamy
// konkretnej kolejności tam, gdzie dwie szybki dają ten sam widok.
function differences() {
  const size=model.width;
  const pixels = c => new Uint32Array(c.getContext("2d").getImageData(0,0,size,size).data.buffer);
  const a=pixels(model), b=pixels(picture);
  const regions=new Uint32Array(25);
  for (let i=0;i<a.length;i++) {
    if (a[i]!==b[i]) regions[Math.floor(i/size/size*5)*5 + Math.floor(i%size/size*5)]++;
  }
  return regions;
}

function refresh() {
  const {layers,tried}=round;
  const filled=layers.length>0;
  board.classList.toggle("invite",lvl<2 && !filled);
  board.classList.toggle("complete",won);
  drawPicture(layers);
  for (const [card,button] of Array.from(tray.children).entries()) {
    const pos=layers.findIndex(layer=>layer.card===card);
    button.setAttribute("aria-pressed",String(pos!==-1));
    button.dataset.layer=pos+1;
    button.classList.toggle("top",filled && pos===layers.length-1);
    button.disabled=won;
    button.ariaLabel=txt("Szybka ","Tile ")+(card+1)+(pos===-1?"":txt(", warstwa ",", layer ")+(pos+1));
    paint(button.firstChild,[{name:task.cards[card].name,turn:layers[pos]?.turn ?? task.cards[card].turn}],256);
  }
  const returning=state.returnLevel!=null && state.returnLevel!==lvl;
  $("shortcut").hidden=!returning && !easier;
  $("shortcut").textContent=returning?"↩":"🐢";
  $("hintBtn").disabled=won;
  $("hintBtn").textContent="💡"+(2-hints());
  $("undoBtn").disabled=won || !filled;
  $("rotateBtn").hidden=!task.rotate;
  $("rotateBtn").disabled=won || !filled;
  const check=$("checkBtn");
  check.classList.toggle("retry",tried && !won);
  check.disabled=!won && (!filled || tried);
  check.textContent=won ? "▶ "+txt("Dalej","Next") : tried ? txt("Popraw","Try again") : "✓ "+txt("Sprawdź","Check");
  if (won && !state.curLevel && state.solved.includes(0)) check.dataset.kidsNoAuto="1";
  else delete check.dataset.kidsNoAuto;
}
function labels() {
  window.KIDS_STUDIO_CFG.lang=txt("pl-PL","en-US");
  document.documentElement.lang=lang;
  $("btnLang").textContent=lang.toUpperCase();
  $("lvlLabel").textContent=lvl+1;
  $("modelLabel").textContent=txt("Wzór","Model");
  $("yourLabel").textContent=txt("Twój obrazek","Your picture");
  $("intro").textContent=LINES[lang].intro;
  $("vPlayBtn").textContent=txt("▶ GRAJ!","▶ PLAY!");
  for (const [id,label] of Object.entries({
    lvlLabel:"level",btnLang:"lang",hintBtn:"hint",resetBtn:"reset",helpBtn:"help",undoBtn:"undo",
    rotateBtn:"rotate",prev:"level",more:"level",closeBtn:"level",easyBtn:"easy",
    returnBtn:"easy",shortcut:"easy",shuffleBtn:"similar",vSpeakBtn:"intro"
  })) $(id).ariaLabel=LINES[lang][label];
}
function start(index,{reset=false,announce=true}={}) {
  drag?.cancel();
  lvl=index;
  task=PICTURES[lvl];
  state.curLevel=lvl;
  if (lvl===state.returnLevel) delete state.returnLevel;
  if (reset) delete state.boards[lvl];
  round=state.boards[lvl] ??= {layers:[],moves:0,mistakes:0,tried:false};
  won=false;
  easier=round.mistakes>=3 && lvl>0;
  confidence.reset();
  $("picker").hidden=true;
  $("pair").classList.remove("focus");
  board.classList.remove("miss");
  drawModel(model,task);
  tray.replaceChildren();
  tray.classList.toggle("many",task.cards.length>4);
  task.cards.forEach((card,i)=>{
    const button=document.createElement("button");
    button.className="tile";
    button.append(document.createElement("canvas"));
    button.onpointerdown=e=>begin(e,i);
    button.onclick=e=>{ if (e.detail===0 && !drag && !won) toggle(i); };
    tray.append(button);
  });
  labels();
  refresh();
  started=Date.now();
  KB.save(state);
  // W pierwszym rozdziale dziecko poznaje nakładanie i zdejmowanie szybek.
  log("level_start",{lesson:task.chapter+1,scored:task.chapter>0,practice:!task.chapter});
  const goal=task.rotate?"turnGoal":"goal";
  if (announce && KidsVoice.introduce(goal,lvl)) speak(goal);
}

function change(action) {
  round.moves++;
  round.tried=false;
  $("pair").classList.remove("focus");
  board.classList.remove("miss");
  log(action,{layers:round.layers.length});
  KidsLab.sfx("tap");
  refresh();
  KB.save(state);
}
function toggle(card) {
  const pos=round.layers.findIndex(layer=>layer.card===card);
  if (pos===-1) round.layers.push({card,turn:task.cards[card].turn});
  else round.layers.splice(pos,1);
  change(pos===-1?"place":"remove");
}
function begin(event,card) {
  if (drag || won || !event.isPrimary || event.button!==0) return;
  const rect=board.getBoundingClientRect();
  const used=round.layers.some(layer=>layer.card===card);
  const inside = e => e.clientX>=rect.left && e.clientX<=rect.right && e.clientY>=rect.top && e.clientY<=rect.bottom;
  const preview=used ? round.layers.filter(layer=>layer.card!==card)
    : round.layers.concat({card,turn:task.cards[card].turn});
  const tile=event.currentTarget;
  function clear() {
    ghost.hidden=true;
    board.classList.remove("preview");
    drawPicture(round.layers);
    drag=null;
  }
  drag=KidsSafeDrag.begin(event,{
    onMove(e,{moved}) {
      if (!moved) return;
      const over=inside(e);
      if (ghost.hidden) {
        const layer=round.layers.find(layer=>layer.card===card);
        paint(ghost,[{name:task.cards[card].name,turn:layer?.turn ?? task.cards[card].turn}],256);
        ghost.style.width=tile.offsetWidth+"px";
        ghost.hidden=false;
      }
      ghost.style.transform="translate3d("+e.clientX+"px,"+e.clientY+"px,0) translate(-50%,-55%)";
      ghost.style.opacity=over?".28":".9";
      if (over!==board.classList.contains("preview")) {
        board.classList.toggle("preview",over);
        drawPicture(over ? preview : round.layers);
      }
    },
    onCancel:clear,
    onEnd(e,{moved}) {
      clear();
      if (!moved || inside(e)) toggle(card);
    }
  });
}
window.addEventListener("resize",()=>drag?.cancel());
$("undoBtn").onclick=()=>{
  if (!drag && !won && round.layers.length) {
    round.layers.pop();
    change("undo");
  }
};
$("rotateBtn").onclick=()=>{
  if (drag || won || !task.rotate || !round.layers.length) return;
  const layer=round.layers.at(-1);
  layer.turn=(layer.turn+1)%4;
  change("rotate");
};
$("hintBtn").onclick=()=>{
  if (drag || won) return;
  if (hints()>=2) return log("hint_blocked",{hintsUsed:hints()});
  const regions=differences();
  const cells=Array.from(regions.keys()).filter(i=>regions[i]).sort((a,b)=>regions[b]-regions[a]);
  if (!cells.length) return speak("check");
  const area=cells[hints()%cells.length];
  const pair=$("pair");
  pair.style.setProperty("--x",(10+20*(area%5))+"%");
  pair.style.setProperty("--y",(10+20*Math.floor(area/5))+"%");
  pair.classList.add("focus");
  state.hintsUsedByLevel[lvl]=hints()+1;
  KB.save(state);
  log("hint",{hintsUsed:hints()});
  refresh();
  speak("look");
};
$("checkBtn").onclick=()=>{
  if (drag) return;
  if (won) return start(state.curLevel);
  if (!round.layers.length || round.tried) return;
  won=!differences().some(Boolean);
  if (!won) round.mistakes++;
  const {moves,mistakes}=round;
  const timeSec=Math.max(1,(Date.now()-started)/1000);
  const assistance=KidsHints.finish(state,lvl,hints(),won);
  const result=flow.record({level:lvl+1,success:won,hints:assistance,mistakes,timeSec});
  KB.logLevel(lvl+1,won,mistakes,assistance,moves,timeSec);
  if (won) {
    confidence.recordWin();
    $("pair").classList.remove("focus");
    if (!state.solved.includes(lvl)) state.solved.push(lvl);
    state.curLevel=course.next(lvl) ?? (lvl===PICTURES.length-1 ? 0 : result.level-1);
    delete state.boards[lvl];
    KB.report(state.solved.length,state.solved.length===PICTURES.length);
    KidsLab.sfx("win");
  } else {
    round.tried=true;
    log("mistake",{mistakes});
    board.classList.add("miss");
    if (confidence.recordMiss().bounceBack && lvl>0) easier=true;
    KidsLab.sfx("bad");
  }
  KB.save(state);
  refresh();
};
$("resetBtn").onclick=()=>{
  if (drag) return;
  log("reset");
  start(lvl,{reset:true,announce:false});
};
$("btnLang").onclick=()=>{
  if (drag) return;
  lang=state.lang=txt("en","pl");
  KB.save(state);
  labels();
  refresh();
  speak(task.rotate?"turnGoal":"goal");
};

function showPage(n) {
  page=n;
  const first=n*8;
  $("range").textContent=(first+1)+" – "+(first+8);
  $("prev").disabled=n===0;
  $("more").disabled=n===ALBUM.length-1;
  $("easyBtn").disabled=lvl===0;
  $("returnBtn").hidden=state.returnLevel==null;
  $("levels").replaceChildren();
  for (let i=first;i<first+8;i++) {
    const button=document.createElement("button");
    const canvas=document.createElement("canvas");
    drawModel(canvas,PICTURES[i],144);
    const number=document.createElement("span");
    number.textContent=(state.solved.includes(i)?"★ ":"")+(i+1);
    button.append(canvas,number);
    button.classList.toggle("here",i===lvl);
    button.onclick=()=>start(i);
    $("levels").append(button);
  }
  $("picker").hidden=false;
}
function detour(index) {
  if (!won) state.returnLevel ??= lvl;
  start(index);
}
function warmup() {
  // Przy pierwszym obrocie wróć do dwóch warstw bez obracania.
  const chapter=task.chapter===5 ? 1 : task.chapter-1;
  const index=chapter<0 ? 0 : chapter*8+lvl%8;
  detour(index);
}
$("lvlLabel").onclick=()=>{ if (!drag) showPage(task.chapter); };
$("prev").onclick=()=>showPage(page-1);
$("more").onclick=()=>showPage(page+1);
$("closeBtn").onclick=()=>{ $("picker").hidden=true; };
$("easyBtn").onclick=warmup;
$("returnBtn").onclick=()=>start(state.returnLevel);
$("shortcut").onclick=()=>{ if (!drag) state.returnLevel!=null ? start(state.returnLevel) : warmup(); };
$("shuffleBtn").onclick=()=>detour(task.chapter*8+(lvl+1)%8);

$("helpBtn").onclick=()=>{
  if (drag) return;
  log("help_open");
  const legend=$("legend");
  legend.replaceChildren();
  const items=[
    ["▧","plate"],["1 ◀ ▶","level"],[lang.toUpperCase(),"lang"],["💡","hint"],["↺","reset"],
    ["?","help"],["↶","undo"],["↻","rotate"],["✓","check"],["▶","next"],["🐢 ↩","easy"],["🔀","similar"]
  ];
  if (round.tried) items.push([txt("Popraw","Try again"),"miss"]);
  for (const [icon,key] of items) {
    const button=document.createElement("button");
    button.textContent=icon;
    button.ariaLabel=LINES[lang][key];
    button.onclick=()=>speak(key);
    legend.append(button);
  }
  $("helpOverlay").hidden=false;
  speak("intro");
};
$("vSpeakBtn").onclick=()=>speak("intro");
$("vPlayBtn").onclick=()=>{
  KB.stopSpeak();
  $("helpOverlay").hidden=true;
  log("intro_close");
};
start(course.gap ?? state.curLevel ?? 0);
