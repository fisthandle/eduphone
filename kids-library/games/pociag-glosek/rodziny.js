"use strict";
// Rodziny sylab. Każdy wagon potrzebuje głosu i napisu: głosem jest ptak na dachu, a napis wisi na stacji.
// Raz ptak śpiewa i trzeba znaleźć jego napis, a raz napis milczy i trzeba znaleźć ptaka, który go zaśpiewa.
// Dźwięk, obrazki i zapis są w index.html, a tunel, tor i zbocze w bilety.js.

// `MA` poznaj, `MA/MO-LA` usłysz i znajdź napis, `MA?MO-LA` przeczytaj i znajdź głos. Małe litery stoją na tablicach jako małe.
// Nowe pytania dopisuj na końcu planszy, bo zaczęta plansza trzyma w zapisie ich numery. W każdej rodzinie coś trzeba przeczytać.
// Od pierwszej mieszanej planszy zmyłki mają tę samą pierwszą i tę samą ostatnią literę. Plansza wprowadza najwyżej trzy sylaby.
// Od T druga plansza rodziny kończy się czytaniem dawnej sylaby. Dwie czyste odkładają trzecią, więc bez tego
// dziecko, które się nie myli, dojechałoby do biletów bez ani jednego napisu do przeczytania.
// Numery zaczynają się po ostatnim bilecie. Nowe plansze dopisuj na końcu, bo numer jest kluczem zaliczenia.
const FAMILIES=[
  ["A O U O/A-U A/O-U U/A-O O/U-A U/O-A A/U-O",
   "E I Y I/Y-E E/I-O Y/A-U E/I-Y I/E-Y Y/U-E",
   "U/Y-E-O E/U-O-I Y/I-A-E E?U-Y-O U?E-I-A Y?O-E-I"],
  ["MA MO MU MO/Y-A MA/E-I MU/O-I MO/MU-MA MU/MO-MA MA/MO-MU",
   "ME MI MY MI/MY-ME ME/MI-MO MY/MU-MA ME/MI-MY MI/ME-MO MY/MU-MA",
   "MA/MU-MY-MI MI/MA-ME-MO MU/MY-MI-MO MO/MU-ME-MA MY/MU-MO-ME ME/MI-MY-MA",
   "MO?MU-MA-MI MA?MO-MY-ME MI?ME-MO-MY MU?MI-MA-MY ME?MU-MO-MI MY?ME-MU-MA"],
  ["LA LO LU LO/MY-ME LA/MI-MO LU/MA-ME LO/LU-LA LU/LO-LA LA/LO-LU",
   "LE LI LY LI/ME-MU LE/MO-MY LY/MA-MI LE/LI-LY LI/LE-LU LY/LA-LI",
   "LA/LI-MA-LO LO/LA-MO-LU LI/LY-MI-LE MA?MY-LA-ME LA?LO-MA-LI LO?LE-MO-LY"],
  ["TA TO TU TO/TU-LO TA/TO-LA TU/TA-LU TO/TU-MO TU/TO-MU TA/TO-MA",
   "TE TY TY/TE-LY-TO TE/TU-LE-TY TA/TY-LA-LO TE/TA-ME-LU TY/TA-MY-LI LA?LE-MA-LU",
   "TY/TE-LY-TA TE/TY-LE-TO TO/TU-LO-TA TA?TE-LA-TO TY?TO-MY-LU TE?TY-ME-LI"],
  ["PA PO PU PO/PA-LO PA/PO-TA PO/PU-TO PU/PA-TU PO/PU-MO PA/PO-LA",
   "PE PI PI/PE-MI-PO PU/PI-MU-PE PE/PU-TE-PI PI/PU-LI-PO PE/PA-ME-MO TA?TU-LA-PA",
   "PA/PI-LA-PE PE/PA-TE-PI PI/PU-LI-PE TY?TO-LY-MY PE?PI-TE-PO PA?PE-TA-MA"],
  ["KA KO KU KO/KU-PO KA/KO-PA KU/KA-TU KO/KA-TO KU/KO-PU KA/KU-TA",
   "SA SO SY SO/SA-KO-SY SY/SO-LY-KU SA/SO-KA-SY SO/SA-KO-KU SY/SA-TY-SO PO?PI-MO-PE",
   "KO/KA-SO-KU SO/SY-KO-SA KA/KO-PA-TA SO?SA-TO-PO KA?KU-LA-PI KO?KA-SO-LO"],
  ["WA WO WY WO/WY-KO WA/WO-SA WY/WA-SY WO/WY-SO WY/WO-TY WA/WY-KA",
   "RA RU RY RY/RA-WY-RU RA/RY-WA-RU RU/RY-KU-WO RY/RA-WY-RU RA/RY-KA-WA PA?PO-RA-WO",
   "WA/WY-RA-RY RY/RU-SY-RA RU/RA-PU-MU RY?RU-TY-WO WA?WO-SA-SO SO?SY-WO-LO"],
  ["BA BU BO BU/BO-RU BA/BU-RA BO/BA-SO BU/BO-PU BO/BA-KO BA/BU-KA",
   "DA DO DY DO/DY-BO-DA DY/DO-WY-BU DA/DY-BA-DO DO/DA-BO-BU DY/DO-RY-BA WA?WY-MA-BA",
   "BA/BU-DA-RA DA/DO-BA-DY BU/BO-RU-PU RY?RU-DY-BU BA?BU-DA-WA BU?BO-RU-KU"],
  ["NA NU NY NU/NA-BU NA/NU-WA NY/NU-WY NU/NY-RU NY/NA-DY NA/NY-MA",
   "RO RE RI RE/RI-LE-RO RO/RE-BO-RI RI/RE-MI-NA RE/RO-TE-NY RI/RE-LI-NU BU?BO-NU-NY",
   "NA/NU-WA-DA RO/RI-DO-BO NU/NA-MU-NY DA?DO-NA-PA NA?NU-BA-RO NU?NA-BU-NY"],
  ["ZA ZE ŻA ZE/ZA-RE ZA/ZE-ŻA ŻA/ZA-NA ZE/ZA-ME ŻA/SA-DA ZA/ZE-ŻA",
   "ŻY SZA SZE SZE/SZA-ZE-ŻA ŻY/ŻA-NY-ZA SZA/SZE-ZA-ŻY SZE/SZA-ZE-ŁO ŻY/ŻA-NY-ŁO ZA?ZE-NA-ŻY",
   "ZA/ZE-ŻA-NA ŻA/ŻY-ZA-DA SZA/SZE-ZA-SO ŻA?ŻY-BA-SA ZA?ZE-ŻA-LA NU?NA-MU-ŻY"],
  ["GA GO GI GO/GA-ŁO GA/GI-ŻA GI/GO-KI GO/GI-RO GI/GO-RI GA/GI-ZA",
   "ŁA ŁO GÓ ŁO/ŁA-GO-GA GÓ/GI-KI-GA ŁA/ŁO-GA-GÓ GÓ/GO-GI-ŁA ŁO/ŁA-GO-KI ŻA?ŻY-ZA-GÓ",
   "GA/GI-ŁA-GÓ ŁA/ŁO-GA-ZA ŁO/ŁA-GO-LO ŁO?ŁA-DO-TO GA?GI-ŻA-GO NA?NU-WA-DA"],
  ["ma la ta ma/mo-ta-la la/ma-ta-to ta/to-la-ma mo/ma-to-ta to/ta-mo-la la/ma-mo-ta",
   "ra ba da ra/la-ma-ta na/da-mo-la da/ba-to-ta ry/ra-to-mo ba?bu-fa-ła to?tu-ro-fa",
   "ba?bu-da-na na?nu-ma-ta da?do-ba-na ma?mo-la-da ry?ra-ty-to ta?to-ma-la"],
  ["FA FO JA FO/FA-GO FA/FO-JA JA/ŁA-FA FO/FA-TO JA/GA-ŻA FA/FO-JA",
   "HU CE NO NO/NU-FO-HU HU/LU-JA-NO CE/ME-NO-JA NO/NY-FO-CE HU/MU-CE-NO FA?FO-JA-HU",
   "fa/fo-ja-ła ja/fa-ce-ga ce/ze-gó-gi ja?jo-fa-ża fa?fo-ja-ta ga?gó-fa-gi"],
  ["KI KIE AU KIE/KI-SZE KI/KIE-RI AU/HU-ŁA KI/KU-GI AU/RU-LU KIE/KI-SZE",
   "CZE RZE RIA RZE/RIA-CZE CZE/CE-RZE RIA/RZE-SZA CZE/CE-SZE RZE/RIA-CZE RIA/RZE-SZA KI?GI-KIE"],
  ["AM AL AT AL/AT-LA AM/AL-MA AT/AM-TA MA/AM-LA LA/AL-TA TA/AT-MA",
   "AM/AT-MA-AL MA/MY-AM-ŁA LA/LO-AL-TA MA?MU-AM-JA LA?LU-AL-FA TA?TU-AT-LA"],
  ["MEK BEK REK BEK/BU-REK MEK/ME-BEK REK/RZE-MEK BEK/BA-REK REK/RIA-BEK MEK/ME-REK",
   "MAK RAK CAK RAK/REK-MAK MAK/MEK-RAK CAK/CZE-MAK RAK/REK-CAK CAK/CZE-RAK MAK/MEK-CAK",
   "mek/mak-bek-rek bek/ba-mek-rek mak/mek-rak-cak bek?bo-rek-mak mek?mak-bek-cak mak?mek-rak-cak"],
  ["LON GON FON GON/GO-LON LON/LO-FON FON/FO-GON GON/GÓ-FON FON/FO-LON LON/LA-GON",
   "KOT KOC LOT KOC/KOT-LOT KOT/KOC-LOT LOT/LON-KOT KOC/KOT-GON LOT/LON-KOT KOT/KOC-LOT",
   "kot/koc-lot-lon lon/lot-gon-fon gon/go-lon-kot lon?lot-gon-fon kot?koc-lot-kie gon?go-lon-kot"],
  ["WER SER FER SER/SZA-FER WER/WA-SER FER/FON-WER SER/SZE-WER FER/FON-SER WER/WY-FER",
   "TEL RET DEŁ RET/REK-KOT TEL/TYL-AL DEŁ/DO-RET TEL/TYL-AL DEŁ/DA-TEL RET/RZE-KOT RE?RET-TE"],
  ["LAS LIS LAM LIS/LAS-LAM LAS/LIS-LAM LAM/LAS-AM LIS/LOT-LAS LAM/LON-AM LAS/LIS-LAM",
   "PAN PIŁ BAŁ PIŁ/PAN-BAŁ PAN/PIŁ-GON BAŁ/BEK-PIŁ PIŁ/PAN-DEŁ BAŁ/BA-PIŁ PAN/PA-FON",
   "las/lam-lis-pan lis/las-pił-lam lam/las-am-bał lis?las-lot-lon lam?lis-am-gar las?lam-lis-tel"],
  ["DOM DYM NOS DYM/DOM-LAM DOM/DYM-LAM NOS/NO-LAS DYM/DOM-LAM NOS/NO-LIS DOM/DYM-LAM",
   "SOK SOL NEK SOL/SOK-TEL SOK/SOL-NEK NEK/NOS-BEK SOK/SOL-NEK NEK/NOS-MEK SOL/SOK-TYL",
   "dom/dym-lam-sok dym/dom-lam-deł sok/sol-nek-dom dym?dom-lam-pan sok?sol-jąk-ser dom?dym-lam-nos"],
  ["TYL DYL GAR DYL/DYM-TYL TYL/TEL-DYL GAR/GON-FER DYL/DYM-SOL GAR/GA-SER TYL/TEL-DYL",
   "ŁÓD ŁÓŻ JĄK ŁÓŻ/ŁÓD-NOS ŁÓD/ŁÓŻ-JĄK JĄK/NEK-RAK ŁÓD/ŁÓŻ-GAR JĄK/BEK-SOK ŁÓŻ/ŁÓD-LIS TYL?TEL-DYL"],
  ["CHMU DRZE CZAP DRZE/DYM-RZE CHMU/CZAP-PU CZAP/CHMU-DRZE CHMU/CZAP-TU CZAP/CHMU-DRZE DRZE/DYL-RE",
   "SZKO KRO PLE KRO/KOC-SZKO SZKO/SOK-KRO PLE/PIŁ-RZE SZKO/SZE-KRO PLE/PAN-KIE KRO/KOT-SZKO KO?KRO-SZKO"],
  ["SZAL MYSZ LUSZ MYSZ/MY-LUSZ SZAL/SZKO-SOL LUSZ/LAS-MYSZ MYSZ/MEK-LUSZ LUSZ/LIS-MYSZ SZAL/SZKO-DYL",
   "LECZ ZECZ LAJ ZECZ/ZE-LECZ LECZ/LUSZ-ZECZ LAJ/LAM-LAS ZECZ/ZE-LECZ LAJ/LON-RAK LECZ/LUSZ-ZECZ LUSZ?LECZ-MYSZ"],
  ["CIĄG KSIĄŻ ŚWIN KSIĄŻ/KRO-ŁÓŻ CIĄG/CZAP-ŚWIN ŚWIN/GON-CIĄG CIĄG/CHMU-PIES ŚWIN/FON-SZAL KSIĄŻ/KOT-ŁÓŻ",
   "SŁOŃ DŁOŃ DZWON DŁOŃ/DRZE-SŁOŃ SŁOŃ/SZAL-DŁOŃ DZWON/DŁOŃ-ŚWIN SŁOŃ/SZKO-DŁOŃ DZWON/DYM-PAN DŁOŃ/DRZE-SŁOŃ SŁOŃ?SZAL-DŁOŃ"],
  ["STOP PIES MIOT PIES/PLE-LIS STOP/SŁOŃ-CZAP MIOT/MYSZ-LOT PIES/PIŁ-LAS MIOT/MYSZ-AT STOP/SŁOŃ-CZAP",
   "GWIAZ GNIAZ GNIAZ/GWIAZ-ZECZ GWIAZ/GNIAZ-LUSZ STOP/SŁOŃ-CZAP GWIAZ/GNIAZ-LECZ GNIAZ/GWIAZ-MYSZ DŁOŃ/DRZE-SŁOŃ STOP?SŁOŃ-CZAP"]
];
const FAMILY_BOARDS=FAMILIES.flatMap((rows,family)=>rows.map(row=>[{mode:"family",family,lang:"pl",word:"",asks:row.split(" ").map(text=>{
  const [goal,others]=text.split(/[/?]/);
  return {goal,others:others?.split("-") || [],read:text.includes("?")};
})}]));

// Jak łatwo pomylić dwie sylaby: ta sama pierwsza litera, ta sama ostatnia, ta sama długość.
const alike=(a,b)=>(a[0]===b[0])+(a.at(-1)===b.at(-1))+1.5*(a.length===b.length);
// Pytania ułożone z listy sylab, wstawiane przed zadania planszy: rozgrzewka i krótka wersja. `kinds` mówi, co po kolei z nimi zrobić:
// usłyszeć (false) czy przeczytać (true). Zmyłki to inne sylaby z listy, a gdy ich mało, znane i podobne do pytanej.
// Rozgrzewka pokazuje wielkie litery, bo małe dziecko dopiero poznaje, na planszach, które je mają.
function questions(parts,kinds) {
  const board=LEVELS[level], known=new Set([...board.flatMap(syllablesOf),...practised.keys()]);
  const small=!aside && board[0].asks?.every(a=>a.goal===a.goal.toLowerCase()), print=part=>small?part.toLowerCase():part;
  return kinds.flatMap(read=>shuffle(parts.slice()).map(goal=>{
    const near=list=>shuffle(list.filter(part=>part!==goal)).sort((a,b)=>alike(b,goal)-alike(a,goal));
    return {goal:print(goal),read,others:[...new Set([...near(parts),...near([...known])])].slice(0,2).map(print)};
  }));
}

MODES.family=(()=>{
  // Tyle powrotów mieści się na jednej planszy, a jedno pytanie wraca najwyżej dwa razy. Każdy napis, który dziecku przeczytał wagon,
  // może wrócić chociaż raz.
  const limit=()=>Math.max(4,task.asks.filter(a=>a.read).length);
  // Upierzenie nic nie znaczy: na każdej stacji losuje się od nowa. Tułów, brzuch, skrzydło.
  const FEATHERS=[["#63c3f2","#e9f8ff","#2f8fd0"],["#ffd24a","#fff7d6","#f0962a"],["#ff8d7a","#ffeae0","#d94a3d"],["#93d96c","#f1fcdc","#479a3e"],["#bb9df2","#f5efff","#7d57c9"]];
  let ask, places, looks, riders, car, moves, held, tried, open, stamp, bump, joined, singing, floor;
  // `met`: dziecko posłuchało już któregoś ptaka. `novice`: gest „ptak na wagon” trzeba jeszcze pokazać.
  let met, novice;
  const voice=text=>text.toUpperCase();
  const lasts=text=>Math.max(430,(SOUNDS["pl"+voice(text)]?.[1] || .5)*1000+70);
  const sing=text=>{ singAt=gameTime;soundPart(voice(text)); };
  let singAt=-1e4;
  const asked=()=>stats.queue[stats.at];
  const rides=i=>stats.queue.slice(0,stats.at+1).filter(k=>k===i).length;
  const waits=i=>stats.queue.indexOf(i,stats.at)>=0;
  // Skład na dole: po jednym wagonie z każdego pytania. Blady wróci jeszcze na tej planszy.
  const wagons=()=>task.asks.map((_,i)=>i).filter(i=>task.asks[i].others.length);
  const reading=()=>task.asks.some(a=>a.read);
  const count=()=>1+Math.max(...task.asks.map(a=>a.others.length));
  // W pionie stacje stoją jedna nad drugą na prawo od windy, a w poziomie po dwie z każdej strony.
  // Zmienia się to razem z układem, bo po obrocie telefonu ekran bywa już szeroki, a tory jeszcze stare.
  let flat=innerWidth>innerHeight;
  const wide=()=>flat;
  const spot=i=>wide()?{row:i>>1,side:i%2?1:-1}:{row:i,side:1};
  const home=()=>({row:wide()?1:count()>>1,side:1});
  // Następny wagon wjeżdża z lewej, a w poziomie winda przywozi go z dołu.
  const depth=()=>home().row+(wide()?1.7:0);

  function pose() {
    const i=asked(), n=count();
    ask=task.asks[i];
    let others=ask.others;
    if(rides(i)>1) {
      // Powrót: zmyłki z innych pytań tej planszy, najpierw te ze wspólną pierwszą albo ostatnią literą.
      others=shuffle([...new Set(task.asks.flatMap(a=>[a.goal,...a.others]))].filter(s=>s!==ask.goal))
        .sort((a,b)=>alike(b,ask.goal)-alike(a,ask.goal)).slice(0,others.length);
    }
    places=others.length ? shuffle([ask.goal,...others]) : Array.from({length:n},(_,k)=>k===i%n?ask.goal:"");
    looks=shuffle(FEATHERS.slice());
    if(ask.read) looks.fill(looks[0]);        // ptaki do wyboru różni tylko głos
    met=!ask.read;
    car={row:depth(),side:1,out:wide()?0:-1};moves=[];held=null;tried=new Set();open=-1;lit=-1;stamp=bump=-1e4;
  }
  // Wagon jedzie odcinkami [miejsce, droga, czas]. Droga: -1 za skrajem ekranu, 0 winda, 1 szlaban, 2 tablica, 3 tunel.
  function ride(...steps) {
    let at=gameTime;
    moves=steps.map(([{row,side},out,ms])=>({row,side,out,at,end:at+=ms}));
    return at-gameTime;
  }
  function roll() {
    while(moves.length) {
      const m=moves[0], f=m.end>m.at?Math.min(1,(gameTime-m.at)/(m.end-m.at)):1;
      m.from??={...car};
      car.side=m.side;car.row=m.from.row+(m.row-m.from.row)*eased(f);car.out=m.from.out+(m.out-m.from.out)*eased(f);
      if(f<1) return;
      moves.shift();
    }
  }
  // Wagon idzie za palcem, ale tylko tam, gdzie jest tor: najpierw winda, potem stacja. Pod szlabanem staje.
  function follow(ms) {
    const k=1-Math.exp(-ms/45), level=Math.abs(car.row-held.row)<.05 && car.side===held.side;
    if(car.out>.04 && !level) car.out-=car.out*k;
    else {
      car.side=held.side;car.row+=(held.row-car.row)*k;
      car.out+=((held.out && level?1:0)-car.out)*k;
    }
  }
  function enter(delay=0) {
    phase="listen";sync();
    later(delay,()=>{
      rumble(.4);
      later(ride([home(),0,480]),()=>{
        clack();
        const told=ask.read && KidsVoice.introduce("birds",level);
        if(told) say("birds");
        later(told?2200:0,()=>{
          phase="build";sync();
          if(!ask.read) sing(ask.goal);
          else if(told || routes.syllables.indexOf(level)<3) chorus();
        });
      });
    });
  }
  // Wszystkie głosy po kolei od góry: ptaki albo, po żarówce, tablice. Żaden nie jest pokazany jako właściwy.
  function chorus() {
    let time=250;
    phase="listen";sync();
    places.forEach((text,i)=>{
      if(text) { later(time,()=>{ lit=i;sing(text); });time+=lasts(text)+130; }
    });
    later(time,()=>{ lit=-1;phase="build";sync(); });
  }
  const crate=()=>{
    const {x,w,h}=layout.car, stops=[x-w-40,x,layout.gate-w,layout.stop,W+30], i=Math.min(3,Math.floor(car.out+1));
    const left=stops[i]+(stops[i+1]-stops[i])*(car.out+1-i), y=layout.rails[0]+car.row*layout.step;
    return {x:car.side<0?W-left-w:left,y:y-h,w,h};
  };
  const mirrored=(side,fn)=>{
    if(side>0) return fn();
    c.save();c.translate(W,0);c.scale(-1,1);fn();c.restore();
  };
  const perch=i=>{ const b=layout.faces[i], s=layout.bird; return {x:b.x+b.w/2,y:b.y+b.h,s}; };

  function judge(i) {
    const text=places[i], good=text===ask.goal, time=lasts(text), sign=voice(ask.goal);
    phase="listen";lit=i;sync();sing(text);
    // Wózek przyjechał, zanim dziecko posłuchało któregoś ptaka: ten tylko śpiewa, a wózek wraca. Następny przejazd już się liczy.
    if(!met) {
      met=true;
      return later(time,()=>{ lit=-1;rumble(.25);later(ride([car,0,240]),()=>{ phase="build";sync(); }); });
    }
    stats.moves++;
    // Rozgrzewka to nie próba: w dzienniku ma jeden własny wpis.
    if(!aside) KB.logAction(good?"blend":"mistake",{level:level+1,step:stats.at,word:voice(text)});
    if(ask.read) owe([sign],good?[]:[sign]);else hear(voice(text));
    if(!good) {
      stats.mistakes++;stats.voiced=true;tried.add(i);bump=gameTime;clack();persist();
      later(time,()=>{ lit=-1;held=null;rumble(.25);ride([car,0,240]); });
      // Teraz odzywa się wagon: śpiewa swoją sylabę jeszcze raz albo czyta napis, którego dziecko nie odczytało.
      later(time+330,()=>{ lit=-2;sing(ask.goal); });
      return later(time+330+lasts(ask.goal),()=>{ lit=-1;phase="build";sync(); });
    }
    open=i;stamp=gameTime;tone(1568,1568,.32,.05,.05);ratchet();
    later(Math.max(620,time),()=>{ lit=-1;held=null;rumble(.5);ride([spot(i),car.side===spot(i).side?car.out:0,130*Math.abs(car.row-spot(i).row)],[spot(i),3,560]); });
    later(Math.max(620,time)+430,couple);
  }
  function couple() {
    const i=asked();
    let failed=false;
    if(!stats.voiced) stats.proven.push(i);
    else if(!task.lead && rides(i)<3 && stats.returns<limit()) {
      stats.returns++;
      // Pytanie wraca po dwóch innych. Gdy innych już brak, dochodzą dwa z początku.
      const rest=wagons().filter(k=>task.asks[k].goal!==ask.goal && k!==stats.queue.at(-1));
      while(stats.queue.length<stats.at+3) stats.queue.push(rest.shift());
      stats.queue.splice(stats.at+3,0,i);
    } else failed=!task.lead && reading() && !stats.proven.includes(i);       // pytania wstawione padają raz, do końca
    // Zła tablica mówi tylko swoją sylabę. Napis czyta dziecku dopiero wagon.
    if(stats.voiced && ask.read) stats.aided=true;
    delete stats.voiced;
    stats.at++;
    if(ask.others.length) { joined={i,at:gameTime};riders[i]=looks[ask.read?open:0];later(480,clack); }
    if(failed || stats.at===stats.queue.length) return depart();
    persist();pose();enter();
  }
  // Czego brakuje do zaliczenia. Tam, gdzie są napisy do przeczytania, każde pytanie musi choć raz udać się za pierwszym dotknięciem:
  // samo próbowanie i powtarzanie nie wystarcza. Do nauki wracają też napisy z długu. W krótkiej wersji liczy się samo czytanie.
  function lost() {
    const failed=i=>!stats.proven.includes(i) && (!task.lead || task.asks[i].read), sign=i=>voice(task.asks[i].goal);
    return reading() && wagons().some(failed) ? wagons().filter(i=>failed(i) || task.asks[i].read && owes(sign(i))).map(sign) : [];
  }
  // Cały skład śpiewa po kolei swoje sylaby i odjeżdża.
  function depart() {
    let time=900;
    places=places.map(()=>"");car.out=3;moves=[];phase="listen";sync();
    for(const i of wagons()) {
      const text=task.asks[i].goal;
      later(time,()=>{ singing=i;sing(text); });time+=lasts(text);
    }
    later(time,()=>{ singing=-1;phase="ride";rideAt=gameTime;whistle();for(let i=0;i<8;i++) later(350+i*230,chuff); });
    later(time+2500,()=>{ bell();aside?warmed():arrive(lost()); });
  }

  const TAIL="M-26-44L-60-40L-52-51L-62-59L-28-62Z", CREST="M2-92Q-6-104 3-110Q7-102 11-97Q12-107 21-108Q18-98 18-91Z";
  const TRUNK="M-37-46C-38-80-14-97 9-96C32-95 43-76 41-54C39-27 23-10 0-10C-22-10-36-25-37-46Z", BEAK="M38-71Q54-72 65-62Q52-56 39-55Z";
  // Puste miejsce na dachu milczącego wagonu: tu brakuje ptaka.
  function gap(x,y,size) {
    const shape=TAIL+CREST+TRUNK+BEAK;
    at(x,y+size*.08,size/104,()=>{ c.setLineDash([9,7]);path(shape,null,"#35645c",7);c.setLineDash([]);path(shape,"#fffde4"); });
  }
  // Ptak stoi na łapkach w punkcie (x, y). `size` to jego wysokość.
  function singer(x,y,size,[body,belly,wing],beak,left) {
    at(x,y,size/104,()=>{
      if(left) c.scale(-1,1);
      const bob=beak?-2.5*Math.sin(gameTime/38):0;
      for(const dx of [-9,9]) path(`M${dx}-15V-3M${dx-6}-1H${dx+9}`,null,"#d9731f",4.5);
      c.translate(0,bob);
      path(TAIL,wing,ink,3);path(CREST,wing,ink,2.6);
      path(TRUNK,gradient(-96,86,body,body,wing),ink,3.2);
      path("M40-50C37-28 23-13 2-13C-7-13-13-16-18-20C-4-24 6-34 12-46C20-52 32-54 40-50Z",belly);
      path("M-29-57C-12-64 9-54 7-39C3-25-18-24-31-37C-35-43-34-52-29-57Z",wing,ink,2.8);
      path("M-24-44C-14-38-6-38 0-42M-18-52C-10-48-4-48 2-50",null,"#ffffff66",2.6);
      dot(21,-70,10,"white",ink,2.4);dot(24.5,-70,5,ink);dot(26,-72.2,1.8,"white");
      oval(17,-55,6,3.8,"#ff7f6d80");
      if(beak) {
        path("M39-66L50-52L40-51Z","#9c2f2b",ink,2);
        path("M37-73Q52-80 65-75L41-62Z","#ffb52e",ink,2.6);path("M38-55L56-44Q46-42 37-48Z","#f0912a",ink,2.6);
      } else path(BEAK,"#ffb52e",ink,2.8);
    });
    if(beak) for(let k=0;k<2;k++) {
      const f=((gameTime-singAt)/520+k*.5)%1, side=left?-1:1;
      c.globalAlpha=Math.sin(Math.PI*f);
      at(x+side*size*(.62+.34*f+k*.1),y-size*(.72+.5*f),size/92,()=>{
        oval(0,0,7,5.2,ink);path("M6-1V-25Q15-22 15-12",null,ink,3.4);
      });
      c.globalAlpha=1;
    }
  }
  // Tablica z nazwą stacji. Milczy, dopóki nie przyjedzie wagon.
  function board(b,text,bright,shake) {
    const x=b.x+shake, foot=b.y+b.h;
    for(const f of [.16,.84]) rect(x+b.w*f-4,b.y+10,8,b.h-8,2,gradient(b.y,b.h,"#7f9cae","#3f5d70"),ink,1.8);
    rect(x+3,b.y+4,b.w,b.plate,11,"#0000002b");
    rect(x,b.y,b.w,b.plate,11,gradient(b.y,b.plate,STEEL[0],STEEL[1],STEEL[2]),bright?"#ffac16":STEEL[3],bright?3.5:2.4);
    rect(x+6,b.y+6,b.w-12,b.plate-12,7,bright?"#fff4a8":"#fffbee",STEEL[5],1.5);
    letters(text,x+b.w/2,b.y+b.plate/2+1,Math.min(b.plate*.68,(b.w-26)*1.3/Math.max(2,text.length)),b.w-26);
    speaker(x+b.w-9,b.y+7,.55,bright);
    line(x+b.w*.1,foot+1,x+b.w*.9,foot+1,"#00000030",4);
  }
  function branch(b) {
    const y=b.y+b.h, x=b.x+b.w/2, w=Math.min(b.w*.8,layout.bird*1.5);
    path(`M${x-4} ${layout.wall(y)}L${x-3} ${y}H${x+4}L${x+5} ${layout.wall(y)}Z`,"#8a5a35",ink,1.8);
    path(`M${x-w/2} ${y+2}Q${x} ${y-3} ${x+w/2} ${y+1}Q${x+w/2+4} ${y+6} ${x+w/2-2} ${y+8}Q${x} ${y+5} ${x-w/2+2} ${y+9}Q${x-w/2-5} ${y+6} ${x-w/2} ${y+2}Z`,"#a8713f",ink,2);
    for(const [f,s] of [[-.5,1],[.5,-1],[.36,1]]) at(x+w*f,y+3,1,()=>path("M0 0Q4-13 15-11Q11 0 0 0Z","#5fae48","#2f6d33",1.4),s<0?-.3:-1.2);
  }
  function barrier(i) {
    const y=layout.rails[spot(i).row], x=layout.gate+layout.arm, up=i===open?eased(Math.min(1,(gameTime-stamp)/300)):0;
    const top=y-Math.min(layout.car.h*.5,34), red=tried.has(i), shake=red?4*Math.max(0,1-(gameTime-bump)/320)*Math.sin((gameTime-bump)/26):0;
    rect(x-4,top-16,9,y-top+16,2,gradient(top,y-top,"#f4f7f8","#9fb2bd"),ink,1.8);
    at(x,top,1,()=>{
      rect(-layout.arm,-4.5,layout.arm+13,9,4,"#fffdf6",ink,1.8);
      for(let k=0;k<3;k++) rect(-layout.arm+4+k*layout.arm/3,-3.6,layout.arm/6,7.2,0,"#e8412f");
      rect(6,-7,12,14,3,"#41596a",ink,1.6);
    },(80*up)*Math.PI/180+shake*.02);
    dot(x,top,3.6,gold,ink,1.4);
    dot(x,top-24,8.5,"#22333e",ink,1.6);
    dot(x,top-24,5.6,up>.5?"#76f08a":red?"#ff4a38":"#8d3b34");
    if(red || up>.5) dot(x,top-24,10,null,up>.5?"#76f08a70":"#ff4a3860",4);
  }
  function terrace(i,from) {
    const y=layout.rails[spot(i).row], h=layout.thick;
    c.beginPath();c.ellipse(W,y+6,22,layout.car.h+16,0,Math.PI,Math.PI*1.5);c.lineTo(W,y+6);c.closePath();paint("#8f7d69","#5f5145",2);
    c.beginPath();c.ellipse(W,y+6,14,layout.car.h+7,0,Math.PI,Math.PI*1.5);c.lineTo(W,y+6);c.closePath();paint("#26323b");
    rect(from,y+7,W-from+6,h,[5,0,0,5],gradient(y+7,h,"#dccaa8","#a48c6d"),"#6f5c48",1.6);
    for(let r=0;r<Math.round((h-4)/9);r++) for(let x=from+3+r%2*16;x<W;x+=32) rect(x,y+9+r*8.5,Math.min(31,W-x),8,2,null,"#8d775b80",1);
    c.save();c.beginPath();c.rect(from,y-4,W,20);c.clip();drawRail(y,W);c.restore();
  }
  function tower() {
    const {x,w}=layout.car, a=x-7, b=x+w+3, top=layout.rails[0]-layout.car.h-(ask.read?6:layout.bird)-14, foot=layout.foot, y=layout.rails[0]+floor*layout.step;
    rect(a-3,foot-4,b-a+12,8,3,"#6f5c48",ink,1.6);
    for(const p of [a,b]) {
      rect(p-3,top,7,foot-top,2,gradient(top,foot-top,"#f07a55","#b93d2a"),ink,1.8);
      for(let k=top+10;k<foot-6;k+=16) dot(p+.5,k,1.3,"#ffd9a8");
    }
    rect(a-7,top-7,b-a+15,10,4,"#c94a33",ink,1.8);
    dot((a+b)/2,top-6,9,"#d3dfe6",ink,2);at((a+b)/2,top-6,1,()=>{ line(-7,0,7,0,"#6d8798",2.4);line(0,-7,0,7,"#6d8798",2.4); },floor*2);
    line((a+b)/2,top+2,(a+b)/2,y+4,"#5a6f7c",2);
    rect(a,y+5,b-a+1,9,3,gradient(y+5,9,"#ffd77a","#d9962f"),ink,2);
    line(a+3,y+2,b-3,y+2,"#d1e4e6",3.4);
  }
  // Skład na dole: ramki pokazują, ile wagonów jeszcze dojedzie.
  function train() {
    const {rail,u,h,front}=layout.train, list=wagons();
    const span=[rail], distance=phase==="ride"?loop(span)*eased(Math.min(1,(gameTime-rideAt)/2400)):0;
    along(0,front.x,front.w,span,distance,(x,y)=>smoke(x,y,front.scale,distance));
    list.forEach((i,k)=>{
      const spot=front.x-u*(k+1), b={x:spot+1,y:rail-h,w:u-4,h}, back=waits(i) && !stats.proven.includes(i);
      const f=joined?.i===i?Math.min(1,(gameTime-joined.at)/560):1, came=stats.queue.slice(0,stats.at).filter(n=>n===i).length;
      const put=(rest,pale)=>along(0,b.x,b.w,span,distance,(x,y)=>{
        const box={...b,x:x-rest};
        singer(box.x+box.w*.5,y-h+3,h*.62,riders[i] || FEATHERS[i%5],singing===i);
        wagon(box,task.asks[i].goal,singing===i,distance-rest,pale);
      });
      if(came>(f<1)) put(0,back || f<1);
      else if(ask.others.length) { c.setLineDash([5,4]);rect(spot+2,rail-h,u-6,h-4,7,"#fffde466","#35645c",1.8);c.setLineDash([]); }
      if(f<1) put((1-eased(f))*(spot+u+20),back);
    });
    along(0,front.x,front.w,span,distance,(x,y)=>at(x,y,front.scale,()=>engine(distance/(13*front.scale))));
  }
  return {
    cue:()=>ask.read?"birds":"family",
    pictures:"🐦 🚃",
    legend:[["🐦","bird","Ptak","Bird"],["MA","board","Tablica","Sign"]],
    load() {
      // Pytanie dopisane do planszy, którą dziecko zaczęło wcześniej, dochodzi na końcu.
      stats.queue??=[];task.asks.forEach((_,i)=>{ if(!stats.queue.includes(i)) stats.queue.push(i); });
      stats.at??=0;stats.proven??=[];stats.returns??=0;
      novice=saved.completed.filter(i=>LEVELS[i]?.[0].asks?.some(a=>a.read)).length<2;
      joined=null;riders={};singing=-1;floor=depth();
      pose();
    },
    // Karta celu zatrzymuje zegar, a zapowiedź bez karty trwa niecałe trzy sekundy. Potem wjeżdża wagon.
    start(told) { enter(told?2600:200); },
    repeat() { if(phase==="build" && !ask.read) sing(ask.goal); },
    clue() {
      stats.voiced=true;
      if(!ask.read) { hear(...places.filter(Boolean).map(voice));return chorus(); }
      owe([voice(ask.goal)],[voice(ask.goal)]);
      phase="listen";lit=-2;sing(ask.goal);
      later(lasts(ask.goal),()=>{ lit=-1;phase="build";sync(); });
    },
    arrange(wide) {
      // Po obrocie telefonu stacje stoją inaczej: wagon od razu staje na środku windy.
      const turned=flat!==wide;
      flat=wide;
      if(turned && car.out<3) { car={row:home().row,side:1,out:0};moves=[]; }
      const n=flat?2:count(), foot=flat?8:58, thick=flat?13:20;
      const h0=flat?Math.min(42,H*.13):Math.min(46,H*.062), last=H-foot-h0*1.62-(flat?6:22), top=flat?4:H*.055;
      const step=(last-top)/n, room=step-thick-(flat?8:14);
      const w=Math.min(W*(flat?.13:.262),118), x=flat?(W-w)/2:10;
      const h=Math.min(w*.8,room*(ask.read?.86:.6)), bird=ask.read?Math.min(room*.86,w*.92):Math.min(room-h+4,h*.95);
      const rails=Array.from({length:n},(_,i)=>top+step*(i+1)-thick-4);
      const arm=Math.min(w*.5,58), gate=x+w+(flat?26:18), stop=gate+6, left=stop+w+(flat?26:14), right=W-(flat?30:9);
      const plate=Math.min(room*.72,88), size=ask.read?bird:room*.98;
      const sign=Math.min(70,rails[0]-Math.min(h*.5,34)-44);       // nad pierwszym semaforem
      const faces=places.map((text,i)=>{
        const {row,side}=spot(i);
        return {text,x:side<0?W-right:left,y:rails[row]-size-(ask.read?room*.13:0),w:right-left,h:size,plate};
      });
      const scale=flat?.56:.62, engineW=104*scale, trainRight=flat?W*.72:W-6, u=Math.min(flat?70:62,(trainRight-engineW-8)/Math.max(6,wagons().length));
      layout={rails,step,thick,car:{x,w,h},bird,gate,arm,stop,faces,top,foot:flat?H:rails[n-1]+thick+4,wall:y=>rails.find(r=>r>y) ?? H,
        train:{rail:H-foot-(flat?4:14),u,h:h0,front:{x:trainRight-engineW,w:engineW,scale}},
        turn:flat?{x:W-74,y:H-70,w:66,h:66}:{x:x+w+22,y:6,w:sign,h:sign}};
    },
    down(e,p) {
      const i=layout.faces.findIndex((b,k)=>places[k] && hit(b,p,4)), box=crate();
      if(phase==="done") {
        const {rail,u,h,front}=layout.train, k=wagons().find((_,n)=>hit({x:front.x-u*(n+1),y:rail-h*1.6,w:u,h:h*1.7},p));
        if(k!=null) { singing=k;sing(task.asks[k].goal);later(lasts(task.asks[k].goal),()=>{ singing=-1; }); }
        return;
      }
      const onCar=hit({...box,y:box.y-(ask.read?0:layout.bird),h:box.h+(ask.read?0:layout.bird)},p,10);
      if(!onCar && i<0) return;
      if(!onCar) {
        if(ask.read) { met=true;lit=i;sing(places[i]);later(lasts(places[i]),()=>{ if(lit===i) lit=-1; }); }
        else { clack();bump=gameTime;car.hop=gameTime; }
        if(!ask.read) return;
      } else if(!ask.read) { car.hop=gameTime;sing(ask.goal); }
      else { clack();car.hop=gameTime; }
      gesture=KidsSafeDrag.begin(e,{
        onMove(event,{moved}) {
          if(!moved) return;
          const q=point(event);
          if(!onCar) return held={bird:i,x:q.x,y:q.y};
          const {rails,step,gate,car:{x,w,h}}=layout, near=rails.map((y,k)=>[Math.abs(y-h*.5-q.y),k]).sort((a,b)=>a[0]-b[0])[0][1];
          const side=wide() && q.x<x+w/2?-1:1, to=places.findIndex((_,k)=>spot(k).row===near && spot(k).side===side);
          const out=to>=0 && (side*(q.x-p.x)>w*.42 || side*(q.x-x-w/2)>gate-6-x-w/2);
          held={out,to,side,row:out?near:Math.max(0,Math.min(rails.length-1,(q.y-p.y+box.y+box.h-rails[0])/step))};
        },
        onCancel() { const was=held;held=null;if(was && was.bird==null) ride([{row:Math.round(car.row),side:car.side},0,220]); },
        onEnd() {
          const was=held;
          held=null;
          if(!was) return;
          if(was.bird!=null) {
            const b=crate();
            if(!hit({...b,y:b.y-layout.bird,h:b.h+layout.bird},was,34)) return void (looks.back={i:was.bird,x:was.x,y:was.y,at:gameTime});
            held={...was,seat:true};
            return judge(was.bird);
          }
          const to={row:Math.round(was.row),side:was.side};
          if(!was.out || !places[was.to]) return void ride([{...car},0,120],[to,0,160]);
          phase="listen";
          const same=Math.abs(car.row-to.row)<.05 && car.side===to.side, out=same?car.out:0;
          later(ride([{...car},out,same?0:90],[to,out,150*Math.abs(car.row-to.row)],[to,1,130]),()=>judge(was.to));
        }
      });
    },
    draw() {
      const {rails,car:{x,w,h},faces,step,thick,bird}=layout, base=layout.train;
      const passed=Math.min(60,gameTime-(this.seen ?? gameTime));
      this.seen=gameTime;
      if(held && held.bird==null && phase==="build") follow(passed);else roll();
      // Winda czeka na poziomie wagonu, a gdy ten odjedzie, wraca po następny.
      const on=car.out<1.5 && car.out>-.6;
      floor+=((on?car.row:depth())-floor)*(on && car.out>-.05?1:1-Math.exp(-passed/90));
      hillside(rails[0]-step*.34);
      places.forEach((_,i)=>mirrored(spot(i).side,()=>terrace(i,x+w+9)));
      tower();
      places.forEach((text,i)=>{
        if(!text) return;
        const b=faces[i];
        if(!ask.read) return board(b,text,lit===i,phase==="build"?3*Math.max(0,1-(gameTime-bump)/300)*Math.sin((gameTime-bump)/24):0);
        branch(b);
        if(i===open || held?.bird===i) return;
        const at=perch(i), back=looks.back?.i===i?1-eased(Math.min(1,(gameTime-looks.back.at)/260)):0;
        singer(at.x+(back && (looks.back.x-at.x)*back),at.y+(back && (looks.back.y-at.y)*back),at.s,looks[i],lit===i,spot(i).side>0);
        if(lit!==i) speaker(b.x+b.w-15,b.y+b.h-14,.62,true);
      });
      places.forEach((text,i)=>{ if(text) mirrored(spot(i).side,()=>barrier(i)); });
      // Wagon: głos siedzi na dachu, napis jest na tablicy. Brakującą połowę dostaje na stacji.
      if(car.out<3) {
        const b=crate(), hop=7*Math.sin(Math.min(1,(gameTime-(car.hop ?? -1e4))/300)*Math.PI);
        const got=eased(Math.max(0,Math.min(1,(gameTime-stamp-120)/420))), whole=open>=0 && got===1;
        b.y-=hop;
        if(ask.read) {
          if(open<0 && !held?.seat) gap(b.x+w/2,b.y+3,Math.min(bird,h*.95));
          wagon(b,ask.goal,lit===-2,b.x,!whole);
          if(open>=0) { const p=perch(open), from=held?.seat?held:p;singer(from.x+(b.x+w/2-from.x)*got,from.y+(b.y+3-from.y)*got-30*Math.sin(Math.PI*got),Math.min(bird,h*.95),looks[open],lit===open); }
        } else {
          singer(b.x+w/2,b.y+3,bird,looks[0],lit===-2 || gameTime-singAt<lasts(ask.goal)-60 && lit===-1 || open>=0 && lit===open);
          wagon(b,whole?ask.goal:"",false,b.x,false);
          if(open>=0 && !whole) {
            const f=faces[open], size=f.plate*.68+(h*.49-f.plate*.68)*got;
            letters(ask.goal,f.x+f.w/2+(b.x+w/2-f.x-f.w/2)*got,f.y+f.plate/2+(b.y+h*.44-f.y-f.plate/2)*got,size,w);
          }
        }
      }
      if(held?.bird!=null && !held.seat) singer(held.x,held.y+bird*.45,bird*1.06,looks[held.bird],lit===held.bird,true);
      else if(held?.seat && open<0) { const b=crate();singer(b.x+w/2,b.y+3,Math.min(bird,h*.95),looks[held.bird],lit===held.bird); }
      // Na pierwszych planszach pusta ramka jedzie do jedynej stacji: pokazuje gest, nie odpowiedź.
      if(phase==="build" && !ask.others.length && !held && routes.syllables.indexOf(level)<2) {
        const f=(gameTime/2400)%1, i=places.findIndex(Boolean), {row,side}=spot(i), k=eased(Math.min(1,f*2.2)), out=eased(Math.max(0,Math.min(1,f*2-1)))*w*.9;
        c.globalAlpha=Math.sin(Math.PI*Math.min(1,f*1.15))*.9;
        rect(x+side*out,rails[0]+(home().row+(row-home().row)*k)*step-h,w,h,12,"#fff4b03a","#ffdf55",4);
        c.globalAlpha=1;
      }
      // Na dwóch pierwszych planszach z czytaniem najwyższy ptak pokazuje drogę do luki na dachu. To gest, nie odpowiedź.
      if(phase==="build" && ask.read && novice && !met && !held && !car.hop) {
        const f=(gameTime/2400)%1, k=eased(Math.min(1,f*1.7)), from=perch(0), b=crate();
        c.globalAlpha=Math.sin(Math.PI*Math.min(1,f*1.15))*.9;
        singer(from.x+(b.x+w/2-from.x)*k,from.y+(b.y+3-from.y)*k-30*Math.sin(Math.PI*k),bird+(Math.min(bird,h*.95)-bird)*k,looks[0],false,spot(0).side>0);
        c.globalAlpha=1;
      }
      const ground=base.rail+7;
      rect(-4,ground,W+8,thick,0,gradient(ground,thick,"#d8c4a2","#a48c6d"),"#6f5c48",1.6);
      drawRail(base.rail,W);
      if(!flat) dashboard(ground+thick-2);
      train();
    }
  };
})();
