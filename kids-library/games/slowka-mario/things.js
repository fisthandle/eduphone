// Dom misia, rzeczy do przeciągania i zdarzenia. Miejsca są w jednostkach kukiełki z bear.js, więc miś zawsze
// trafia głową w poduszkę, a siedzeniem w krzesło. Kontur i kolory jak w meblach z misji 7–12.
const {THINGS,PLACES,EVENTS} = (() => {
const line = (d,color,width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const box = (x,y,w,h,r,color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`;
const oval = (x,y,rx,ry,color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const plain = shapes => `<g stroke="none">${shapes}</g>`;

// Rysunki 100×100. Klasy to części, którymi rusza czynność misia.
const THINGS = {
  apple:line("M50 29Q52 17 45 8","#72452b",6)+'<path d="M52 24Q54 6 78 9Q74 25 52 24" fill="#5aaf42"/>'
    +'<g class="phase"><path d="M49 30C9 8 3 62 29 86Q36 93 50 88Q64 94 72 85C94 61 91 8 49 30Z" fill="#ec4243"/>'+line("M25 51Q25 40 34 39","#ffffffcc",6)+'</g>'
    +'<g class="phase" style="display:none"><path d="M49 30C9 8 3 62 29 86Q36 93 50 88Q62 93 70 87Q58 82 62 72Q52 66 60 56Q52 46 64 41Q62 33 70 25Q60 23 49 30Z" fill="#ec4243"/><path d="M70 25Q60 33 64 41Q52 46 60 56Q52 66 62 72Q58 82 70 87Q50 84 50 70Q42 60 49 50Q46 34 70 25Z" fill="#fff3cf" stroke-width="2"/>'+line("M25 51Q25 40 34 39","#ffffffcc",6)+'</g>'
    +'<g class="phase" style="display:none"><path d="M28 24Q50 34 70 24Q64 38 57 46Q54 57 60 70Q68 80 71 87Q50 94 30 87Q34 78 41 70Q46 57 42 46Q34 38 28 24Z" fill="#fff3cf"/><path d="M28 24Q50 34 70 24L66 32Q50 40 33 32ZM35 78Q50 84 65 78L71 87Q50 94 30 87Z" fill="#ec4243"/></g>'
    +'<g class="phase" style="display:none"><path d="M36 24Q50 32 63 24Q58 38 54 46V68Q58 78 64 87Q50 93 36 87Q42 78 46 68V46Q42 38 36 24Z" fill="#fff3cf"/>'+plain(oval(50,52,2.6,4.6,"#72452b")+oval(50,64,2.6,4.6,"#72452b"))+'</g>',
  milk:box(22,6,56,90,9,"#c9e8f5")+`<g class="level" stroke="none">${box(26,26,48,66,6,"#fffefa")}${oval(50,27,24,4,"#f1eee4")}</g>`+line("M34 16V82","#ffffffdd",5)+'<rect x="22" y="6" width="56" height="90" rx="9" fill="none"/>',
  hat:'<g transform="translate(.5 18) scale(.9)"><circle cx="55" cy="10" r="11" fill="#a2e3ff"/><path d="M7 51Q12 14 55 14T103 51Z" fill="#2f86e6"/>'+line("M29 43Q29 24 48 16M55 15V44M62 16Q81 22 82 44","#91dfff",4)+box(2,42,106,20,8,"#1f63c0")+line("M12 52H98","#93eaff",3)+'</g>',
  box:plain(box(14,30,72,20,2,"#8e572b"))+'<g class="butterfly"><g class="wings"><path d="M0 0Q-26 -26 -27 -6Q-26 6 0 2Q-24 8 -17 20Q-9 26 0 4ZM0 0Q26 -26 27 -6Q26 6 0 2Q24 8 17 20Q9 26 0 4Z" fill="#ff8fc0" stroke-width="2"/></g><path d="M0 -9V13" stroke-width="5"/></g>'
    +box(12,34,76,58,4,"#dca35a")+box(43,35,14,18,1,"#f6e3b4")+line("M22 80H36M22 86H31","#8e572b",3)
    +'<g class="left"><path d="M10 34V24H50V34Z" fill="#ffc676"/></g><g class="right"><path d="M90 34V24H50V34Z" fill="#ffc676"/></g>',
  bandage:'<g transform="rotate(-22 50 50)">'+box(3,33,94,34,17,"#ffc99c")+box(34,33,32,34,3,"#fff1de")+plain([[15,44],[25,44],[15,56],[25,56],[75,44],[85,44],[75,56],[85,56]].map(([x,y]) => oval(x,y,2.4,2.4,"#d98f5c")).join(""))+'</g>',
  shoe:'<path d="M9 34Q22 44 37 36L43 28Q54 36 60 50Q86 53 92 70V80H9Z" fill="#e8453c"/>'+line("M42 42L54 36M49 51L61 45","#fff",5)+'<path d="M68 53Q88 57 92 70H74Q66 62 68 53Z" fill="#ffcf5e"/>'+box(6,74,90,15,7,"#fff")+line("M14 82H88","#b9cde0",3),
  glove:'<path d="M25 78V27A6.5 6.5 0 0 1 38 27V43V15A6.5 6.5 0 0 1 51 15V43V13A6.5 6.5 0 0 1 64 13V43V22A6.5 6.5 0 0 1 77 22V52L82 45A6.5 6.5 0 0 1 93 52L77 73V78Z" fill="#35b36b"/>'+box(20,75,62,19,7,"#ffcf5e")+line("M30 80V89M42 80V89M54 80V89M66 80V89","#e09a2c",4)
    +line("M33 60H68","#8fe0b1",4),
  book:'<path d="M50 28Q28 15 3 23V77Q28 69 50 82Q72 69 97 77V23Q72 15 50 28Z" fill="#d2483f"/><path d="M50 30Q30 19 9 26V71Q30 64 50 76Q70 64 91 71V26Q70 19 50 30Z" fill="#fffaf0"/>'
    +line("M17 35Q30 32 43 38M17 45Q30 42 43 48M17 55Q30 52 43 58M57 38Q70 32 83 35M57 48Q70 42 83 45","#9fb4c4",3)+line("M50 30V76","#b89d80",2)
    +'<g transform="translate(50 0)"><path class="page" d="M0 30Q20 19 41 26V71Q20 64 0 76Z" fill="#fff"/></g>'
};

const PLACES = (() => {
  // Ściana i podłoga wychodzą daleko poza rysunek, żeby wypełnić pokój o dowolnych proporcjach.
  const room = (wall,floor,pattern = "") => plain(box(-700,-700,1400,850,0,wall)+pattern+box(-700,146,1400,8,0,"#0000001f")+box(-700,150,1400,300,0,floor));
  const stripes = color => plain(Array.from({length:23},(_,i) => box(-704+64*i,-700,26,846,0,color)).join(""));
  const dots = color => plain(Array.from({length:104},(_,i) => { const col = i%26, row = Math.floor(i/26); return oval(-630+50*col+(row%2)*25,-112+72*row,4,4,color); }).join(""));
  const tiles = color => plain(line(Array.from({length:44},(_,i) => `M${-704+32*i} -700V146`).join("")+Array.from({length:20},(_,i) => `M-700 ${-468+32*i}H700`).join(""),color,3));
  const at = (art,x,y,size) => `<g transform="translate(${x} ${y}) scale(${size}) translate(-50 -50)">${art}</g>`;
  const counter = (cloth,edge) => line("M-84 128V182M84 128V182","#a6643e",15)+box(-116,112,232,17,8,"#e49a50")+`<path d="M-98 112H98V140Q85 152 70 140Q56 152 42 140Q28 152 14 140Q0 152 -14 140Q-28 152 -42 140Q-56 152 -70 140Q-85 152 -98 140Z" fill="${cloth}"/>`+line("M-90 124H90",edge,5);
  // Chorągiewki wypełniają ścianę nad misiem, gdy telefon stoi pionowo.
  const flags = line("M-150 -200Q0 -138 150 -200","#574339",3)+[-112,-74,-37,0,37,74,112].map((x,i) => { const y = -171.5+(x/150)**2*-27; return `<path d="M${x-15} ${y}H${x+15}L${x} ${y+31}Z" fill="${["#e8685a","#ffcf5e","#5aa7c4","#7fbf6a","#b38ad0","#f0925b","#e8685a"][i]}"/>`; }).join("");
  const hall = wide => room("#ffeabb","#d9a066",stripes("#fff3d3"))
    +box(-250,-70,104,218,8,"#7bc4ba")+box(-238,-56,80,86,6,"#a5dcd2")+box(-238,44,80,90,6,"#a5dcd2")+oval(-160,44,6,6,"#ffcf5e")
    +windowPane(204,-20,"#bfe8f6")
    +oval(0,170,wide,17,"#e8685a")+plain(oval(0,169,wide*.84,12.5,"#ffd889")+oval(0,168.5,wide*.68,9,"#e8685a"));
  const spare = shapes => `<g class="spare">${shapes}</g>`;
  const shelf = (y,seed) => Array.from({length:11},(_,i) => {
    const h = 50+(i*seed)%4*5;
    return box(-114+i*21,y-h,18,h,3,["#e8685a","#ffcf5e","#5aa7c4","#7fbf6a","#b38ad0","#f0925b"][(i*seed+seed)%6]);
  }).join("");
  const windowPane = (x,y,view) => box(x-58,y-52,116,104,8,"#fff")+`<g>${box(x-50,y-44,100,88,4,view)}</g>`+line(`M${x} ${y-44}V${y+44}M${x-50} ${y}H${x+50}`,"#fff",7)+line(`M${x-3.5} ${y-44}V${y+44}`,"#57433966",1.5);

  return {
    // Dywanik, na którym miś czeka na polecenie, i większy dla misia z kotem.
    rug:{stance:"stand", back:hall(122)},
    rugs:{back:hall(230)},
    bed:{
      stance:"stand", act:"sleep",
      back:room("#7d9bd6","#d9a066",dots("#a9c0ec"))
        +windowPane(202,-24,"#33477d")+plain('<path d="M224 -52A20 20 0 1 0 236 -20A16 16 0 1 1 224 -52Z" fill="#ffe28a"/>')
        +box(-236,96,84,84,7,"#cc8845")+box(-228,106,68,26,4,"#ffc676")+oval(-194,119,4,4,"#8e572b")+line("M-194 96V62","#8e572b",7)+'<path d="M-222 66L-208 24H-180L-166 66Z" fill="#ffe28a"/>'
        +'<path d="M-112 180V-42Q-112 -99 0 -99Q112 -99 112 -42V180Z" fill="#e49a50"/><path d="M-96 100V-36Q-96 -84 0 -84Q96 -84 96 -36V100Z" fill="#f3bd7c" stroke-width="2"/>'
        +line("M-64 -66V20M-32 -76V20M0 -80V20M32 -76V20M64 -66V20","#d79149",3)
        +box(-91,-32,182,92,32,"#fff")+line("M-78 -8Q-86 14 -76 38M78 -8Q86 14 76 38","#b9cde0",3),
      front:'<g class="quilt"><path d="M-105 66Q-52 46 0 46Q52 46 105 66V152H-105Z" fill="#5aa7c4"/>'
        +plain('<path d="M-105 66Q-78 56 -52 52V92H-105ZM0 46Q26 46 52 52V92H0ZM-52 92H0V146H-52ZM52 92H105V146H52Z" fill="#ffcf5e"/>'+oval(-78,118,9,9,"#d9eef6")+oval(26,118,9,9,"#d9eef6")+oval(-26,74,8,8,"#d9eef6")+oval(80,80,8,8,"#d9eef6"))
        +line("M-52 52V146M0 46V146M52 52V146M-105 92H105","#ffffff99",2.5)
        +'<path d="M-107 62Q-52 41 0 41Q52 41 107 62L105 84Q52 63 0 63Q-52 63 -105 84Z" fill="#fff"/></g>'
        +plain(box(-104,160,208,22,0,"#7c4a26"))+box(-116,134,232,38,9,"#e49a50")+line("M-102 145H102","#ffd889",5)+line("M-104 172V180M104 172V180","#a6643e",12)
    },
    chair:{
      stance:"sit", act:"sit",
      back:room("#ffd9b0","#d9a066",stripes("#ffe5c6"))
        +box(150,-86,108,82,6,"#e49a50")+plain(box(160,-76,88,62,2,"#cdeaf4")+oval(204,-20,38,18,"#8ccf74")+oval(228,-56,10,10,"#ffcf5e"))
        +line("M-196 176V-10","#8e572b",7)+oval(-196,176,30,7,"#a6643e")+'<path d="M-238 -6L-218 -66H-174L-154 -6Z" fill="#ffcf5e"/>'
        +line("M-84 60V174M84 60V174","#574339",19)+line("M-84 60V174M84 60V174","#397f88",13)
        +box(-90,-14,180,100,24,"#64acae")+line("M-68 12H68M-68 34H68","#97d3c9",9)
        +box(-101,117,202,22,9,"#7bc4ba")+line("M-90 124H90","#c3ebe3",3)
        +line("M-76 142V176M76 142V176","#574339",19)+line("M-76 141V176M76 141V176","#397f88",13)
    },
    tree:{
      stance:"stand", act:"climb",
      back:plain(box(-700,-700,1400,900,0,"#bfe8f6")+oval(-196,-70,34,34,"#ffe28a")+'<path d="M150 -40Q150 -60 172 -60Q180 -80 204 -76Q222 -84 232 -64Q252 -62 250 -42Q248 -30 232 -30H166Q150 -30 150 -40Z" fill="#fff"/>'
          +oval(-240,170,150,60,"#9bd685")+oval(230,176,170,62,"#9bd685")+box(-700,146,1400,300,0,"#86cb70"))
        +'<path d="M-32 -200Q-28 40 -48 150Q-58 172 -80 180H80Q58 172 48 150Q28 40 32 -200Z" fill="#a6703f"/>'
        +line("M-14 -90Q-10 0 -20 60M12 -40Q14 40 8 92M-26 110Q-30 140 -40 160M28 100Q32 140 40 162","#7f4f2a",4)
        +[-66,-24,18,60,102,144].map((y,i) => `<g transform="rotate(${[-3,2,-2,3,-2,1][i]} 0 ${y})">${box(-60,y,120,15,5,"#f0bd78")}${plain(oval(-46,y+7.5,2.6,2.6,"#7f4f2a")+oval(46,y+7.5,2.6,2.6,"#7f4f2a"))}</g>`).join("")
        +[[-112,-116,46],[112,-114,48],[-62,-136,48],[64,-138,48],[0,-146,46]].map(([x,y,r]) => oval(x,y,r,r*.86,"#5fb457")).join("")
        +plain(oval(-116,-122,20,12,"#84d07a")+oval(-60,-126,20,11,"#84d07a")+oval(66,-126,22,11,"#84d07a")+oval(116,-122,20,12,"#84d07a"))
        +line("M-122 178Q-118 164 -124 156M-112 178Q-110 162 -102 154M100 178Q102 164 94 156M112 178Q112 162 122 154","#4f9d47",4)
    },
    sink:{
      stance:"stand", act:"wash",
      back:room("#d3f0ee","#a9d3da",tiles("#fff"))
        +windowPane(-198,-26,"#bfe8f6")+line("M150 -34H246","#8e572b",8)+'<path d="M162 -34H232V72H162Z" fill="#ff9f9a"/>'+line("M162 40H232M162 54H232","#fff",6)
        +oval(0,-14,88,88,"#fff")+oval(0,-14,77,77,"#c4e9f6")+plain('<path d="M-52 -50Q-30 -76 4 -78L-58 0Q-62 -28 -52 -50Z" fill="#e6f7fc"/>')
        +box(94,46,30,30,5,"#ffcf5e")+line("M102 46L98 14M114 46L120 18","#fff",6)+line("M102 40L99 18M114 40L119 22","#e8685a",4)+box(88,76,42,8,3,"#cc8845"),
      front:'<path class="water" d="M-39 66H-31V104H-39Z" fill="#8fd4f0" stroke="none"/>'
        +'<path d="M-24 150H24Q22 170 36 180H-36Q-22 170 -24 150Z" fill="#e9f1f6"/><path d="M-88 104H88Q84 148 40 152H-40Q-84 148 -88 104Z" fill="#fff"/>'+plain('<path d="M-76 116H76Q66 142 36 145H-36Q-66 142 -76 116Z" fill="#dfebf2"/>')
        +box(-96,92,192,17,8,"#fff")+line("M-64 92V64Q-64 48 -49 48Q-35 48 -35 62","#574339",16)+line("M-64 92V64Q-64 48 -49 48Q-35 48 -35 62","#c3d3dd",10)+line("M-76 74H-52","#574339",12)+line("M-75 74H-53","#8fb0c2",7)
        +box(40,82,34,13,6,"#ff9fc0")+plain(oval(50,86,6,2,"#ffd3e2"))
    },
    books:{
      stance:"read", act:"read", gives:THINGS.book,
      back:room("#e3d2f1","#d9a066",dots("#f1e6f9"))
        +windowPane(204,-30,"#bfe8f6")+box(-226,120,52,52,8,"#e8685a")+plain(oval(-218,86,16,30,"#5fb457")+oval(-182,84,16,32,"#5fb457")+oval(-200,70,15,40,"#7cc874"))
        +box(-128,-104,256,250,8,"#cc8845")+box(-118,-96,236,78,3,"#8e572b")+box(-118,-8,236,78,3,"#8e572b")+box(-118,80,236,60,3,"#8e572b")
        +`<g stroke-width="2">${shelf(-18,3)}${shelf(70,5)}</g>`
        +spare(at(THINGS.book,0,106,1.05))
        +oval(0,170,122,16,"#8d6bb8")+plain(oval(0,169,102,11,"#a98ad0"))
    },
    milk:{
      stance:"hold", act:"drink", gives:THINGS.milk,
      back:room("#cfe8b9","#d9a066",tiles("#e6f5d8"))
        +windowPane(-200,-26,"#bfe8f6")+box(146,-46,96,196,10,"#f5f1e6")+line("M146 22H242M160 -10V8M160 40V78","#8fa3b0",6)
        +box(-112,-92,224,15,4,"#cc8845")+box(-88,-128,34,36,6,"#fff")+line("M-80 -110H-62","#5aa7c4",6)+oval(-10,-104,22,12,"#5aa7c4")+box(42,-126,42,34,8,"#ffcf5e")+line("M52 -110H74","#e09a2c",4),
      front:counter("#5aa7c4","#7fc3da")+'<path d="M-62 112V72Q-62 62 -54 56V40H-36V56Q-28 62 -28 72V112Z" fill="#fffefa"/>'+box(-57,32,24,11,3,"#5aa7c4")+box(-62,78,34,18,0,"#5aa7c4")+spare(at(THINGS.milk,22,78,.7))
    },
    apple:{
      stance:"hold", act:"eat", gives:THINGS.apple,
      back:room("#ffd59e","#d9a066",stripes("#ffdfb4"))
        +windowPane(200,-26,"#bfe8f6")+plain(oval(-196,96,46,40,"#5fb457")+oval(-226,70,26,26,"#6fc065")+oval(-168,72,26,28,"#6fc065"))+box(-222,126,52,46,6,"#e8685a")
        +'<path d="M-84 -112H84L70 -72Q0 -58 -70 -72Z" fill="#fff"/>'+line("M-60 -112V-74M-24 -112V-68M24 -112V-68M60 -112V-74","#e8685a",12),
      front:counter("#e8685a","#fff")+'<path d="M-50 86H50Q46 116 0 116T-50 86Z" fill="#7bc4ba"/>'+at(THINGS.apple,-26,72,.4)+at(THINGS.apple,28,72,.4)+spare(at(THINGS.apple,0,60,.48))
    },
    /* Duże sceny: jeden miś na cały pokój. */
    play:{
      back:room("#cdeae6","#d9a066",stripes("#dcf2ef"))+flags
        +windowPane(206,-30,"#bfe8f6")+box(-272,36,112,112,8,"#cc8845")+line("M-272 92H-160","#8e572b",4)+'<circle cx="-240" cy="68" r="17" fill="#e8685a"/>'+box(-212,48,34,40,4,"#ffcf5e")+box(-256,106,78,34,4,"#5aa7c4")
        +oval(0,170,150,24,"#e8685a")+plain(oval(0,169,126,18,"#ffd889")+oval(0,168,102,13,"#e8685a"))
    },
    stool:{
      back:room("#d9ecc9","#c9a47a",dots("#eaf6df"))+flags
        +box(150,-88,92,128,6,"#fff")+line("M176 -62H216M170 -38H222M164 -14H228M160 10H232","#5aa7c4",7)
        +box(-246,60,96,88,8,"#fff")+line("M-198 82V122M-218 102H-178","#e5372a",13)
        +line("M-46 128L-60 178M46 128L60 178","#574339",17)+line("M-46 128L-60 178M46 128L60 178","#cc8845",11)+oval(0,122,66,17,"#e49a50")+plain(oval(0,117,56,10,"#ffc676"))
    },
    attic:{
      back:room("#f3d9e6","#d9a066",dots("#fae9f1"))+flags+windowPane(-232,-30,"#bfe8f6")
    },
    yard:{
      back:plain(box(-700,-700,1400,900,0,"#bfe8f6")+oval(-250,-62,36,36,"#ffe28a")
        +["#f28b82","#fbc26a","#fff09a","#a5dc9a","#8fcbea"].map((color,i) => `<circle cx="-20" cy="120" r="${236-13*i}" fill="none" stroke="${color}" stroke-width="13.5"/>`).join("")
        +[[118,-150,1],[-96,-196,.8],[250,-62,.9]].map(([x,y,z]) => `<path transform="translate(${x} ${y}) scale(${z})" d="M-52 0Q-52 -22 -28 -22Q-18 -44 8 -38Q28 -46 36 -24Q56 -22 54 0Q50 12 34 12H-36Q-52 12 -52 0Z" fill="#fff"/>`).join("")
        +oval(-220,170,240,74,"#9bd685")+oval(240,176,250,80,"#9bd685")+box(-700,130,1400,300,0,"#86cb70"))
        +[-300,-228,-156,-84,-12,60,132,204,276].map(x => `<path d="M${x} 134V74L${x+16} 58L${x+32} 74V134Z" fill="#fff"/>`).join("")+box(-320,88,660,11,3,"#fff")
        +plain(box(-700,130,1400,300,0,"#86cb70"))+line("M-150 176Q-146 164 -152 156M-142 176Q-140 162 -132 156M128 180Q130 166 122 158M138 180Q138 166 148 158","#4f9d47",4)
    }
  };
})();

/* Sześć uczuć: co się misiowi przydarzyło. Części ruszają się w czynnościach z bear.js. */
const EVENTS = (() => {
  const wall = (color,floor) => plain(box(-700,-700,1400,850,0,color)+box(-700,150,1400,300,0,floor));
  const spot = (art,x,y,size) => `<g transform="translate(${x} ${y}) scale(${size/100}) translate(-50 -100)">${art}</g>`;
  return {
    happy:{
      back:wall("#ffe9b0","#e8b878")+plain(Array.from({length:18},(_,i) => oval(-120+48*(i%6)+(i>5 && i<12 ? 24 : 0),-180+66*Math.floor(i/6),6,6,["#e8685a","#5aa7c4","#7fbf6a"][i%3])).join("")),
      front:box(-86,146,172,46,8,"#e49a50")+box(-50,112,100,38,7,"#ffb3cd")+'<path d="M-50 124Q-38 138 -25 124T0 124T25 124T50 124V116Q50 111 44 111H-44Q-50 111 -50 116Z" fill="#fff"/>'
        +box(-5,86,10,26,3,"#5aa7c4")+'<g transform="translate(0 -22)"><path class="flame" d="M0 104Q-10 94 0 78Q10 94 0 104Z" fill="#ffb52e" stroke="#e5731a"/></g>'
    },
    sad:{
      back:wall("#c4d5e4","#a9b8c4")+plain(oval(-92,-142,50,20,"#e4edf4")+oval(-52,-152,40,20,"#e4edf4")+oval(84,-172,46,18,"#e4edf4"))+line("M-700 150H700","#8fa1b0",4),
      hold:'<path d="M30 60H70L50 104Z" fill="#e6a95c"/>'+line("M40 62L56 90M60 62L44 90","#b87330",3)+'<path class="scoop" d="M27 60Q20 26 50 26Q80 26 73 60Q66 67 60 60Q54 67 47 60Q38 67 27 60Z" fill="#ff9fc0"/>'
    },
    angry:{
      back:wall("#ffd2c2","#d9a066")+plain(box(-700,96,1400,10,0,"#ffbfa9")),
      front:spot(box(20,66,60,34,4,"#5aa7c4")+line("M36 83H64","#d9eef6",6)+`<g class="middle">${box(26,34,48,32,4,"#7fbf6a")}<circle cx="50" cy="50" r="8" fill="#e6f5d8"/></g><g class="top"><path d="M28 34L50 2L72 34Z" fill="#ffcf5e"/></g>`,84,186,86)
    },
    scared:{
      back:wall("#4a5a94","#6b5a78")+box(-104,-214,208,146,8,"#e6e9f5")+box(-93,-203,186,124,4,"#22305e")+plain(line("M-70 -190L-78 -164M-34 -180L-42 -154M12 -196L4 -170M52 -186L44 -160M76 -150L68 -124M-56 -128L-64 -102M-8 -122L-16 -96","#7f93cc",4))
        +'<g class="bolt" stroke-width="2"><rect x="-93" y="-203" width="186" height="124" rx="4" fill="#8fa3e6"/><path d="M14 -201L-24 -138H-2L-18 -83L34 -152H8L28 -201Z" fill="#fff27a"/></g>'+line("M0 -203V-79","#e6e9f5",9)
    },
    tired:{
      back:wall("#8f86bd","#a5764c")+box(-108,-214,96,112,8,"#efe6f5")+box(-99,-205,78,94,4,"#33477d")+plain('<path d="M-50 -192A24 24 0 1 0 -34 -154A19 19 0 1 1 -50 -192Z" fill="#ffe28a"/>')+line("M-60 -205V-111","#efe6f5",6)
        +'<circle cx="62" cy="-160" r="37" fill="#fff"/>'+line("M62 -160V-184M62 -160L46 -174","#574339",5)
    },
    surprised:{
      back:wall("#c9ecd9","#d9a066")+plain(Array.from({length:9},(_,i) => box(-700+168*i,-700,70,850,0,"#d8f3e4")).join("")),
      front:spot(`<g class="jack"><path d="M50 62L32 54L68 46L32 38L68 30L50 20" fill="none" stroke="#8fa3b0" stroke-width="5"/><path d="M22 4L30 -34L50 -14L70 -34L78 4Z" fill="#7fbf6a"/><circle cx="50" cy="4" r="22" fill="#ffd9ab"/><path d="M40 10Q50 22 60 10" fill="none"/><circle cx="50" cy="5" r="5" fill="#e5372a"/><path d="M41 -4V-2M59 -4V-2" stroke-width="6"/></g>`
        +`<g class="lid">${box(12,52,76,11,3,"#8d6bbd")}</g>`+box(16,62,68,38,4,"#b38ad0")+line("M50 62V100","#ffcf5e",10),94,186,88)
    }
  };
})();

return {THINGS,PLACES,EVENTS};
})();
