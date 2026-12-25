// Krótkie kursy między misjami dźwigu. Skrzynia waży tyle, ile widać w niej klocków, a podpory stoją od początku na `legs`.
// at: pola na pokładzie, od wieży. crates: skrzynie w magazynie, aboard: te, które już stoją na kolejnych polach.
const SHIP = [3.4,4.9,6.4], RAFT = [3.1,5.3,6.4], TFAR = [3.1,4.2,6.4], EVEN = [3.65,5.85];
const YARD = {
  // Statek: każdy klocek zanurza go o jedną kreskę, a do czerwonej linii brakuje `line` klocków.
  // Od 22 skrzyń jest za dużo, więc trzeba dobrać takie, które dadzą równo linię i które dźwig doniesie.
  18:{line:9, legs:1.88,iron:1,at:[3.4,6.4],crates:[2,7],guide:true},
  19:{line:12,legs:1.88,iron:1,at:SHIP,crates:[4,2,6]},
  20:{line:9, legs:1.6, iron:1,at:SHIP,crates:[3,5],aboard:[[1]],guide:true},
  21:{line:12,legs:1.6, iron:2,at:SHIP,crates:[5,3,4],left:true},
  22:{line:8, legs:1.6, iron:1,at:[3.4,6.4],crates:[1,6,5,2]},
  23:{line:11,legs:1.88,iron:1,at:SHIP,crates:[1,5,8,4,6]},
  24:{line:12,legs:2.2, iron:1,at:SHIP,crates:[7,4,8],aboard:[[2]]},
  25:{line:8, legs:1.88,iron:1,at:SHIP,crates:[1,8],aboard:[[4],[1],[2]],left:true},
  26:{line:9, legs:1.6, iron:1,at:SHIP,crates:[9,4,2,5,3]},
  27:{line:11,legs:1.6, iron:1,at:SHIP,crates:[6,3],aboard:[[5],[2],[1]]},

  // Przeciwwaga: odważniki (irons) wiesza się przed kursem i zostają do końca. Pasuje jeden zestaw.
  28:{irons:[1,6,3,4],legs:1.96,at:[5.3],crates:[7],guide:true},
  29:{irons:[3,1,5,4],legs:1.15,at:[4.2],crates:[3]},
  30:{irons:[6,1,2,4],legs:2.43,at:[6.4],crates:[10]},
  31:{irons:[5,2,6,1],legs:1.96,at:[4.2],crates:[11],left:true},
  32:{irons:[7,3,4,3],legs:2.6, at:[6.4],crates:[11]},
  33:{irons:[1,4,2],legs:1.96,at:[4.2,6.4],crates:[5,10]},
  34:{irons:[3,1,2],legs:1.15,at:[3.65,6.4],crates:[3,1]},
  35:{irons:[3,4,2],legs:2.43,at:[4.2,6.4],crates:[10,12]},
  36:{irons:[2,4,1],legs:1.6, at:[4.2,6.4],crates:[4,7],wind:2},
  37:{irons:[4,1,3],legs:1.51,at:[3.65,6.4],crates:[5,2],wind:-2,left:true},

  // Barka kiwa się wokół masztu (mast), a jej dłuższy koniec sięga wody przy momencie `free`.
  38:{mast:4.2, free:5.5,legs:2.1,iron:3,at:RAFT,crates:[2,4,2]},
  39:{mast:4.2, free:4.5,legs:2.1,iron:3,at:RAFT,crates:[1,4,2]},
  40:{mast:4.75,free:3.5,legs:2.1,iron:3,at:EVEN,crates:[2,4,1,3]},
  41:{mast:5.3, free:4.5,legs:2.1,iron:3,at:TFAR,crates:[4,3,5],left:true},
  42:{mast:4.2, free:4.5,legs:2.1,iron:3,at:RAFT,crates:[3],aboard:[[2],[4]]},
  43:{mast:4.2, free:3.5,legs:2.1,iron:3,at:RAFT,crates:[4,1,5,3]},
  44:{mast:4.75,free:3.5,legs:2.1,iron:3,at:EVEN,crates:[1,6],aboard:[[3],[4]]},
  45:{mast:4.2, free:3.5,legs:1.5,iron:2,at:RAFT,crates:[7,2,1,4]},
  46:{mast:5.3, free:3.5,legs:2.1,iron:3,at:TFAR,crates:[5,3,2,1],left:true},
  47:{mast:4.2, free:3.5,legs:1.5,iron:2,at:RAFT,crates:[6,4],aboard:[[2],[3]]},
  56:{mast:4.2, free:5.5,legs:2.1,iron:3,at:RAFT,crates:[2,4],guide:true}
};
// Rozdział to jeden rodzaj zadania, a nowość otwiera rozdział. Numer na trasie jest pozycją, a w zapisie i dzienniku zostaje stałe id.
// Wolny port (17) stoi na końcu listy.
const CHAPTERS = [
  [1,2],              // podnieś, przewieź, postaw
  [18,21,19],         // statek po czerwoną linię
  [3,4,48],           // szerokie nogi
  [22,23,26],         // na statek pasują tylko niektóre skrzynie
  [49,7,9,8],         // przeciwwaga
  [28,29,30,31,32],   // odważniki wiesza się raz na cały kurs
  [5,6,10],           // przy murze i torach nogi się nie rozstawią
  [56,39,38,40],      // barka ma stać równo
  [20,24,25,27],      // część skrzyń już stoi na statku
  [50,11,12],         // wiatr
  [33,34,35],         // jeden zestaw odważników na dwie skrzynie
  [42,41,43,44],      // trudniejsze barki: więcej skrzyń albo coś już stoi
  [53,13,14],         // dwie skrzynie na barce
  [36,37],            // odważniki i wiatr
  [52,54,15],         // hak odczepia się osobno
  [51,55,16],         // przeciwwagę trzeba zmienić w drodze
  [46,45,47]          // finał: najtrudniejsze barki
];
const PATH = CHAPTERS.flat();
// Barka leży od 2.6 do 7. Bliższy koniec schodzi do wody wolniej, bo przy tym samym przechyle ma krótsze ramię.
const HULL = [2.6,7];

const sum = list => list.reduce((a,b) => a+b,0);
const weigh = (y, stack) => sum(stack.map(i => y.set[i]));
const aboard = (y, decks) => sum(decks.map(stack => weigh(y,stack)));
const stored = (y, decks) => y.set.map((_,i) => i).filter(i => !decks.some(stack => stack.includes(i)));
// Moment względem masztu: skrzynia dwa pola od niego ciągnie dwa razy mocniej.
const lean = (y, decks) => y.mast ? sum(decks.map((stack,f) => weigh(y,stack)*Math.round((y.at[f]-y.mast)/1.1))) : 0;
// Jak głęboko schodzi burta: 0 to równo, 1 to pokład na poziomie wody.
function dip(y, turn) {
  const reach = HULL.map(end => Math.abs(end-y.mast));
  return Math.abs(turn)*reach[+(turn>0)]/(y.free*Math.max(...reach));
}
const sunk = (y, decks) => !!y.mast && dip(y,lean(y,decks))>1;
const room = (y, decks, f) => decks[f].length<(y.mast ? 2 : 1);
function shipped(y, decks) {
  return y.line ? aboard(y,decks)===y.line : !stored(y,decks).length && !lean(y,decks);
}

// Najkrótsza droga do wygranej z bieżącego stanu: ruchy [skrzynia, pole], gdzie -1 to magazyn. null, gdy jej nie ma.
// held: skrzynia na haku albo -1, stands(x,ciężar): czy dźwig ustoi.
function yardPlan(y, stands, held = -1) {
  const seen = new Set();
  let edge = [{decks:y.decks,path:[]}];
  while (edge.length) {
    const next = [];
    for (const {decks,path} of edge) {
      const hook = path.length ? -1 : held;
      for (const i of hook<0 ? y.set.keys() : [hook]) {
        const from = decks.findIndex(stack => stack.includes(i));
        const off = decks.map(stack => stack.filter(j => j!==i));
        if (from>=0 && (decks[from].at(-1)!==i || !stands(y.at[from],y.set[i]) || sunk(y,off))) continue;
        for (let f=-1; f<y.at.length; f++) {
          if (f===from && hook<0 || f>=0 && !(room(y,off,f) && stands(y.at[f],y.set[i]))) continue;
          const to = off.map((stack,g) => g===f ? [...stack,i] : stack), key = JSON.stringify(to);
          if (seen.has(key) || f>=0 && (sunk(y,to) || y.line && aboard(y,to)>y.line)) continue;
          if (shipped(y,to)) return [...path,[i,f]];
          seen.add(key);
          next.push({decks:to,path:[...path,[i,f]]});
        }
      }
    }
    edge = next;
  }
  return null;
}
// Które odważniki zawiesić albo zdjąć, żeby kurs się udał: najmniejsza zmiana tego, co już wisi.
function ironPlan(y, stands) {
  let best = null;
  for (let mask=0; mask<1<<y.irons.length; mask++) {
    const swap = y.irons.map((_,k) => k).filter(k => (mask>>k&1)!==+y.hung.includes(k));
    const total = sum(y.irons.filter((_,k) => mask>>k&1)), holds = (x,load) => stands(x,load,total);
    if ((!best || swap.length<best.length) && holds(0,0) && yardPlan(y,holds)) best = swap;
  }
  return best;
}
