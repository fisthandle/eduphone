"use strict";
// Krótkie książeczki: cztery strony historii i „Pamiętasz?”. Teksty (s61, s65a…) są w LINES w index.html, bo stamtąd bierze je lektor.
// Tu są rzeczy i ruchy każdej strony, kartka z tekstem i zakładki. Reszta gry jest wspólna ze zwojami.

// Pismo dla uczących się czytać: l, I oraz a, o wyraźnie się w nim różnią, a na telefonie tekst układa się tak samo jak w testach.
// Andika, Copyright (c) 2004-2022 SIL International, licencja SIL Open Font License 1.1 (jej treść: web/druk/OFL.txt).
// Zostały same potrzebne litery, dlatego zgodnie z licencją pismo ma własną nazwę.
const PAGE_FONT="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";
document.fonts.add(new FontFace("Stronica",Uint8Array.from(atob(PAGE_FONT),ch=>ch.charCodeAt(0)).buffer));

// Lampę zapala ogień: pochodnia albo smok.
const flame=p=>p.type==="torch" || p.type==="dragon";
// Na okładce (hero) nie ma rozwiązania żadnej strony. Strona ma rzeczy i kroki jak zwój, a do tego:
// key – zdanie, które rozstrzyga; inside – co widać w otwartej skrzyni albo w dzbanie; aside – ruchy rozsądne, ale jeszcze nie rozwiązanie;
// paper i verses – inny papier i liczba zdań w kolejnych akapitach; dusk – zmrok nad tłem, rzeczy zostają jasne.
// W „Pamiętasz?” quiz to strony, na których są odpowiedzi.
const books=[
  {pl:"Głodny smok",en:"The Hungry Dragon",where:"Polana",cover:"#2f8a4c",hero:"dragon basket",pages:[
    {items:"dragon fish apple cat mug book",steps:[["apple","dragon"]],key:2},
    {items:"fish-big fish-big fish-small cat owl dragon apple",steps:[["fish-small","cat"]],key:2},
    // Wodę można też najpierw przelać do kubka i podać smokowi kubek.
    {items:"jug mug mug-blue basket dragon cat owl",steps:[[p=>p.type==="jug" || p.full,"dragon"]],aside:[["jug",p=>p.type==="mug"]],key:2},
    {items:"owl book apple jug key cat",steps:[["book","owl"]],key:2},
    {items:"dragon cat owl book apple jug",steps:[["dragon"],["cat"],["book"]],quiz:[1,2,4]}
  ]},
  {pl:"Zgubiony klucz",en:"The Lost Key",where:"Chatka",cover:"#c2452f",hero:"cat key",pages:[
    {rows:["key lamp cat key","owl book key"],steps:[[p=>p.type==="key" && beside(p,"book"),"cat"]],key:2},
    {items:"key chest-red chest-red chest-blue cat hammer lamp",steps:[["key","chest-blue"]],inside:"gem",key:2},
    {items:"gem cat dragon owl key mug",steps:[["gem","dragon"]],key:3},
    {items:"torch lamp-green lamp-red lamp-blue dragon key",steps:[[flame,"lamp-green"]],key:2},
    {items:"book gem dragon cat lamp-green mug",steps:[["book"],["gem"],["dragon"]],quiz:[1,3,3]}
  ]},
  {pl:"Ciemna wieża",en:"The Dark Tower",where:"Wieża",cover:"#4a4a9c",hero:"owl torch",pages:[
    {items:"torch lamp-big lamp-small owl book key",steps:[["torch","lamp-big"]],aside:[["torch","owl"],["lamp-big","owl"]],key:2},
    {items:"key door-gold door-gold door-blue hammer torch owl",steps:[["key","door-blue"]],key:3},
    {items:"key chest-big chest-small door-blue owl lamp mug",steps:[["key","chest-small"]],inside:"hammer",key:2},
    {items:"hammer wheel-small wheel-big wheel-blue owl key chest-open",steps:[["hammer","wheel-small"]],key:3},
    {items:"lamp-small lamp-big hammer wheel key book",steps:[["lamp-small"],["hammer"],["wheel"]],quiz:[1,4,4]}
  ]},
  {pl:"Urodziny sowy",en:"The Owl's Birthday",where:"Zamek",cover:"#b8418a",hero:"owl mug",pages:[
    {items:"mug-red mug-red mug-blue cat owl dragon basket-red",steps:[["mug-blue","cat"]],key:3},
    {items:"book-blue lamp hammer dragon cat mug-red",steps:[["book-blue","dragon"]],key:3},
    // Smok nie może tu zapalić lampy: właśnie tego zabrania sowa.
    {items:"torch lamp dragon dragon-small owl cat book-blue",steps:[["torch","lamp"]],key:3,dusk:"#2a1a5a80"},
    {rows:["cat apple-gold dragon owl","apple-red mug apple-green"],table:1,steps:[["apple-red","dragon"]],key:2},
    {items:"dragon cat fish mug-red mug-blue mug-green apple-green",steps:[["dragon"],["mug-red"],["cat"]],quiz:[2,1,4]}
  ]},
  {pl:"Noc w porcie",en:"A Night in the Harbour",where:"Port",cover:"#1f6f95",hero:"cat lamp",pages:[
    {items:"hammer wheel-big wheel-small chest key basket cat",steps:[["hammer","wheel-big"]],key:3},
    {items:"cat dragon fish apple owl mug",steps:[["apple","dragon"],["fish","cat"]],key:3},
    {items:"torch lamp apple dragon key cat cat-small",steps:[[flame,"lamp"],["apple","dragon"]],key:3,dusk:"#050d38b8"},
    {items:"gem key basket jug mug cat",steps:[["gem","jug"],["key","basket"]],key:4},
    {items:"dragon cat basket jug mug owl",steps:[["dragon"],["basket"],["jug"]],quiz:[3,4,4]}
  ]},
  {pl:"Skarb na wyspie",en:"The Island Treasure",where:"Las Skarbów",cover:"#a8651c",hero:"chest key",pages:[
    {items:"key chest-red chest-blue cat owl torch",steps:[["key","chest-blue"]],key:3},
    {items:"key key-red key-blue chest-blue cat hammer",steps:[["key-blue","chest-blue"]],inside:"gem",key:4},
    {items:"gem dragon owl fish key-blue book",steps:[["gem","dragon"]],key:4},
    {items:"book apple owl dragon cat-asleep mug",steps:[["book","owl"],["apple","dragon"]],key:3},
    {items:"key key-red key-blue dragon owl cat",steps:[["key-blue"],["dragon"],["owl"]],quiz:[2,3,3]}
  ]},
  {pl:"Kot detektyw",en:"Detective Cat",where:"Jaskinia",cover:"#5d3f8f",hero:"cat torch",pages:[
    {items:"cat dragon owl mug basket book",steps:[["cat"]],key:4},
    {rows:["dragon owl cat","mug-red mug-white mug-blue"],table:1,steps:[["mug-blue","dragon"]],key:3},
    {items:"key key-red key-blue door chest-red cat",steps:[["key-blue","door"]],key:4},
    {items:"basket chest-open mug jug cat owl",steps:[["jug"]],inside:"gem",key:4},
    {items:"cat owl mug-blue mug-red mug-white jug basket",steps:[["cat"],["mug-blue"],["jug"]],quiz:[1,2,4]}
  ]},
  {pl:"Listy i znaki",en:"Letters and Signs",where:"Polana",cover:"#8c5a2b",hero:"door key",pages:[
    {items:"torch lamp-green lamp-red lamp-blue cat book key",steps:[["torch","lamp-green"]],key:3,paper:"letter",verses:[1,4,1]},
    {items:"key door-red owl cat hammer mug",steps:[["key","owl"]],key:4,paper:"note",verses:[1,1,1,1,1]},
    {items:"jug mug apple fish dragon basket",steps:[["apple","jug"]],key:2,paper:"recipe",verses:[1,1,1,1]},
    {items:"key door-green door-red door-blue cat torch",steps:[["key","door-red"]],key:2,paper:"sign",verses:[1,1,1,2]},
    {items:"owl dragon cat fish mug jug lamp-green",steps:[["owl"],["dragon"],["mug"]],quiz:[1,2,3]}
  ]}
];

// „Pamiętasz?”: numery pytań z dobrą odpowiedzią i strona odsłonięta zakładką (0 to zamknięta książka).
let good,opened;
function element(tag,name="",...content) {
  const el=document.createElement(tag);
  el.className=name;
  el.append(...content);
  return el;
}
// Słowa ze spacjami między nimi, całe albo podzielone na sylaby.
function phrase(box,text,cut) {
  text.split(" ").forEach((word,i)=>box.append(i?" ":"",spell(word,cut)));
  return box;
}
// Kartka jednej strony. Lektor dostaje cały tekst naraz, więc zdania dzielimy tutaj.
function leaf(id,cut) {
  const {paper="",verses,key}=levels[id-1], box=element("div","leaf "+paper);
  const sentences=line("s"+id).match(/[^.!?]+[.!?]*/g).map(s=>s.trim());
  let n=0;
  lit=0;
  for(const count of verses||[sentences.length]) {
    const row=element("p");
    for(let i=0;i<count;i++) {
      if(i) row.append(" ");
      const text=sentences[n++], marked=id===level && aided() && n===key;
      if(marked) row.append(phrase(element("mark"),text,true));
      else phrase(row,text,cut);
    }
    box.append(row);
  }
  return box;
}
function writePage() {
  const {quiz}=mission(), cut=mistakes>=3 || split===question();
  $("scroll").style.setProperty("--cover",place.cover);
  $("chapter").replaceChildren(element("span","",tr(place.pl,place.en)),element("span","",place.ids.indexOf(level)+1+" / "+place.ids.length));
  $("tabs").hidden=!quiz;
  if(!quiz) {
    $("words").replaceChildren(leaf(level,cut));
    $("words").firstChild.classList.add("open");
    return;
  }
  // Trzy pytania i cztery kartki leżą na sobie, a widać po jednej. Książka ma więc stały rozmiar i rzeczy na scenie nie skaczą.
  const ask=element("div","ask",...[0,1,2].map(i=>{
    lit=0;
    return phrase(element("p",i===step?"open":""),line("s"+level+"abc"[i]),cut && !opened && i===step);
  }));
  const picture=place.picture ??= miniature(place,600,300);
  $("words").replaceChildren(ask,element("div","leaves",picture,...place.ids.slice(0,4).map((id,i)=>leaf(id,cut && opened===i+1))));
  $("tabs").replaceChildren(...[1,2,3,4].map(nr=>{
    const tab=element("button","",nr);
    tab.setAttribute("aria-label",tr("Strona ","Page ")+nr);
    tab.onclick=()=>lookUp(nr);
    return tab;
  }));
  showLeaf();
}
function showLeaf() {
  [...$("words").lastChild.children].forEach((el,i)=>el.classList.toggle("open",i===opened));
  [...$("tabs").children].forEach((tab,i)=>tab.classList.toggle("open",i+1===opened));
}
// Zajrzeć do książki wolno zawsze: to nie jest pomyłka ani podpowiedź, tylko umiejętność, którą warto widzieć w dzienniku.
function lookUp(nr) {
  opened=opened===nr?0:nr;
  if(opened) KB.logAction("lookup",{level,step:step+1,asked:question(),page:opened,lang:state.lang});
  unlock();
  sound("scroll");
  showLeaf();
}
// Pierwsza żarówka pokazuje, które zdanie albo którą stronę przeczytać jeszcze raz. Druga czyta ją na głos.
function pageHint() {
  const {quiz}=mission();
  if(quiz) opened=quiz[step];
  if(used()===1) {
    say(quiz?"easier":"again");
    sync();
  } else {
    say(quiz?"s"+place.ids[opened-1]:question(),true);
    sweep();
  }
}
