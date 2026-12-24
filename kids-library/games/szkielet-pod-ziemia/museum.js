"use strict";
// Muzeum: szafa z dwunastoma okazami, a po dotknięciu jeden duży na cokole. Dotknięta kość mówi, jak się nazywa.
{
  const RES=48;
  let kind, gold, dimmer, look;

  const words = {tailfin:"tail",dorsal:"fin",anal:"fin",side:"fin"};
  const partName = part => LINES[lang]["p_"+(kind==="kon" && part==="arm" ? "leg" : words[part] ?? part)];

  function shelves() {
    const wide=innerWidth>innerHeight, across=wide ? (innerWidth-136)/4-14 : (innerWidth-16)/3-14, down=wide ? (innerHeight-14)/3-46 : (innerHeight-70)/4-50;
    $("shelves").replaceChildren(...KINDS.map(kind=>{
      const have=owned(kind), el=make(state.fresh?.includes(kind) ? "new" : "","button"), stand=make("stand","span");
      const shape=ART.exhibit(kind,RES*2,{have:new Set(have),ghost:[8,20,12,have.length ? .3 : .16]}), {w,h}=ART.frame(kind);
      shape.style.width=w*Math.min(across/w,down/h)+"px";
      stand.append(shape);
      el.append(stand);
      el.ariaLabel=LINES[lang][kind];
      el.onclick=()=>openExhibit(kind);
      return el;
    }));
  }
  function openMuseum() {
    if (!ready || drag) return;
    KB.stopSpeak();
    $("exhibit").hidden=true;
    shelves();
    $("museum").hidden=false;
    delete state.fresh;
    KB.save(state);
    labels();
    log("museum");
  }
  function openExhibit(next) {
    kind=next;
    gold="";
    clearTimeout(dimmer);
    $("exhibit").hidden=false;
    place();
    // Każda ciekawostka pada sama raz: stare ryciny ogonów, a potem czyj to cień na ścianie.
    const have=owned(kind), news=[ANIMALS[kind].dino && have.includes("tail") && "tails",look.shade.key].find(key=>key && !state[key]);
    if (news) {
      state[news]=true;
      KB.save(state);
    }
    news ? KB.speakSeq([kind,news].map(key=>({text:LINES[lang][key],lang:txt("pl-PL","en-US")}))) : speak(kind);
    log("exhibit",{kind,parts:have.length});
  }
  // Okaz stoi na cokole i zajmuje tyle ekranu, ile się da. Cień na ścianie ma tę samą skalę: to dziecko wzrostu 115 cm albo,
  // gdy nie zmieściłoby się przy małym zwierzęciu, jego dłoń.
  function place() {
    const {x:left,y:over,w,h}=ART.frame(kind), W=innerWidth, H=innerHeight, top=66, base=Math.min(96,H*.15), floor=Math.min(70,H*.07), room=H-top-base-floor;
    const {m}=ANIMALS[kind], fit=Math.min((W-28)/w,room/h,190), child=1.15/m*fit<room*1.4;
    const shade=child ? {key:"you",id:"#i-child",h:1.15/m,w:1.15/m*352/512} : {key:"palm",id:"#i-palm",h:.13/m,w:.13/m*480/512};
    const size=Math.min(fit,room/shade.h,(W-28)/shade.w), x=(W-w*size)/2, y=top+(room-Math.max(h,shade.h)*size)*.6+Math.max(0,shade.h-h)*size, ground=y+h*size;
    look={x:x-left*size,y:y-over*size,size,shade};
    $("you").firstChild.setAttribute("href",shade.id);
    box($("you"),{x:Math.max(14,Math.min(W-14,x+w*size)-shade.w*size),y:ground-shade.h*size,w:shade.w*size,h:shade.h*size});
    const show=$("show");
    show.width=w*size*dpr;
    show.height=h*size*dpr;
    box(show,{x,y,w:w*size,h:h*size});
    box($("base"),{x:Math.max(8,x-14),y:ground-3,w:Math.min(W-16,w*size+28),h:base});
    $("exhibit").style.setProperty("--floor",ground+base*.55+"px");
    $("exhibit").style.setProperty("--light",y+h*size/2+"px");
    paintShow();
  }
  function paintShow() {
    const c=$("show").getContext("2d"), have=new Set(owned(kind));
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    c.imageSmoothingQuality="high";
    c.drawImage(ART.exhibit(kind,Math.min(ART.RES,look.size*dpr),{have,gold,ghost:[40,30,14,.2]}),0,0,c.canvas.width,c.canvas.height);
  }
  // Najbliższa kość w promieniu palca: cienkie kości też mają się dać dotknąć.
  function boneAt(x,y) {
    const c=$("show").getContext("2d"), {x:left,y:over}=ART.frame(kind), px=(x-look.x-left*look.size)*dpr, py=(y-look.y-over*look.size)*dpr, reach=Math.round(24*dpr), n=2*reach+1;
    const data=c.getImageData(Math.round(px)-reach,Math.round(py)-reach,n,n).data;
    let best, near=reach*reach;
    for (let r=0,i=3;r<n;r++) for (let k=0;k<n;k++,i+=4) {
      const far=(r-reach)**2+(k-reach)**2;
      if (data[i]>24 && far<near) { near=far; best=[k,r]; }
    }
    return best && ART.partAt(kind,left+(px+best[0]-reach)/dpr/look.size,over+(py+best[1]-reach)/dpr/look.size);
  }
  $("exhibit").onpointerdown=ev=>{
    if (ev.target.closest("button")) return;
    KidsSafeDrag.begin(ev,{captureEl:$("exhibit"),onEnd(){
      const part=boneAt(ev.clientX,ev.clientY), r=$("you").getBoundingClientRect();
      if (!part && ev.clientX>r.left && ev.clientX<r.right && ev.clientY>r.top && ev.clientY<r.bottom) { log("scale",{kind}); speak(look.shade.key); return; }
      if (!part) { SOUND.empty(); return; }
      if (!owned(kind).includes(part)) { SOUND.empty(); log("part",{kind,part,missing:true}); return; }
      gold=part;
      paintShow();
      clearTimeout(dimmer);
      dimmer=setTimeout(()=>{ gold=""; paintShow(); },1600);
      SOUND.bone();
      KB.speak(partName(part),lang);
      log("part",{kind,part});
    }});
  };
  const step = by => openExhibit(KINDS[(KINDS.indexOf(kind)+by+KINDS.length)%KINDS.length]);
  $("showPrev").onclick=()=>step(-1);
  $("showNext").onclick=()=>step(1);
  $("showClose").onclick=()=>{ clearTimeout(dimmer); $("exhibit").hidden=true; shelves(); };
  $("museumBtn").onclick=openMuseum;
  $("museumClose").onclick=()=>{ KB.stopSpeak(); $("museum").hidden=true; };
  addEventListener("resize",()=>{ if (!$("museum").hidden) $("exhibit").hidden ? shelves() : place(); });
}
