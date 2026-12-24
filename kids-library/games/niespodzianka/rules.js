"use strict";
/* Kto co wie. Ten sam plik czyta gra i generator plansz.
   Stan: bear = pokój Misia, gift = mebel z prezentem albo -1 (w łapach), at[k] = pokój dziecka,
   mind[k] = mebel, w którym dziecko ostatnio widziało prezent, albo -1, gdy nie wie, gdzie jest,
   idea = co pierwsze dziecko myśli o pamięci drugiego, note = [pokój, mebel] z liściku.
   Ruch: "b2" Miś idzie do pokoju 2, "h3" chowa do mebla 3, "t" wyjmuje, "k02" dziecko 0 idzie do pokoju 2,
   "n1" liścik trafia do pokoju 1. */

/* Wiersz planszy: numer, dom, dzieci, pokoje Misia i dzieci, co było przedtem, cel, limit ruchów.
   Cel: gdzie ma być prezent, potem co ma myśleć każde dziecko i na końcu co pierwsze sądzi o drugim.
   Mebel to jego numer, "?" to „nie wie”, "-" nie ma znaczenia. Limit z literą n daje jeden liścik. */
function setUp(row) {
  const [id,plan,kids,start,before,goal,limit]=row.split(" ");
  const board={id:+id,row,rooms:[],furniture:[],near:[],glass:[],post:[],limit:parseInt(limit),letter:limit.endsWith("n")};
  for (const part of HOUSES[plan].split(" ")) {
    const [theme,things]=part.split(":");
    if (things) {
      board.furniture.push(...things.split(",").map(kind => ({kind,room:board.rooms.length})));
      board.rooms.push(theme);
      for (const list of [board.near,board.glass,board.post]) list.push([]);
    } else {
      const list={"-":board.near,"~":board.glass,"x":board.post}[part[1]], a=+part[0], b=+part[2];
      list[a].push(b);
      list[b].push(a);
    }
  }
  const place=sign => sign==="?" ? -1 : sign>="0" ? +sign : undefined;
  board.kids=[...kids].map(sign => "otz".indexOf(sign));
  board.before=before==="." ? [] : before.split(",");
  board.goal={gift:place(goal[0]),mind:board.kids.map((_,k) => place(goal[k+1])),idea:place(goal[board.kids.length+1])};
  board.open={bear:+start[0],gift:-1,at:board.kids.map((_,k) => +start[k+1]),mind:board.kids.map(() => -1),idea:-1};
  board.start=board.before.reduce((s,move) => play(board,s,move),board.open);
  return board;
}

const sees = (board,from,room) => from===room || board.glass[from].includes(room);

function play(board,s,move) {
  const kind=move[0], n=+move[1], to=+move[2];
  const next={...s,at:[...s.at],mind:[...s.mind]};
  // Prezent widać w tych pokojach. Kto tam patrzy, zapamiętuje to miejsce.
  const show=(rooms,place) => {
    const looks=next.at.map(room => rooms.some(r => sees(board,room,r)));
    looks.forEach((yes,k) => { if (yes) next.mind[k]=place; });
    if (board.goal.idea!==undefined && looks[0] && looks[1] && sees(board,next.at[0],next.at[1])) next.idea=place;
  };
  if (kind==="b") {
    if (!board.near[s.bear].includes(n)) return null;
    next.bear=n;
    if (s.gift<0) show([s.bear,n],-1);
  } else if (kind==="h") {
    if (s.gift>=0 || board.furniture[n]?.room!==s.bear) return null;
    next.gift=n;
    show([s.bear],n);
  } else if (kind==="t") {
    if (s.gift<0 || board.furniture[s.gift].room!==s.bear) return null;
    next.gift=-1;
    show([s.bear],-1);
  } else if (kind==="k") {
    if (!board.near[s.at[n]]?.includes(to)) return null;
    next.at[n]=to;
    if (s.note?.[0]===to) next.mind[n]=s.note[1];
    if (s.gift<0 && sees(board,to,s.bear)) show([s.bear],-1);
  } else {
    // Liścik pisze Miś, gdy ma wolne łapy. Wsunie go też pod zamknięte drzwi.
    const reach=n===s.bear || board.near[s.bear].includes(n) || board.post[s.bear].includes(n);
    if (!board.letter || s.note || s.gift<0 || !reach) return null;
    next.note=[n,s.gift];
    next.at.forEach((room,k) => { if (room===n) next.mind[k]=s.gift; });
  }
  return next;
}
function moves(board,s) {
  const list=board.near[s.bear].map(r => "b"+r);
  if (s.gift>=0) list.push("t");
  else board.furniture.forEach((_,i) => list.push("h"+i));
  s.at.forEach((room,k) => board.near[room].forEach(r => list.push("k"+k+r)));
  if (board.letter) board.rooms.forEach((_,r) => list.push("n"+r));
  return list.map(move => [move,play(board,s,move)]).filter(([,next]) => next);
}

// Prezent jest schowany (jeśli karta mówi gdzie, to tam), a każdy myśli to, co na karcie.
const met = (wanted,is) => wanted===undefined || wanted===is;
const fits = ({goal},s) => s.gift>=0 && met(goal.gift,s.gift) && goal.mind.every((place,k) => met(place,s.mind[k])) && met(goal.idea,s.idea);
const code = s => [s.bear,s.gift,s.at,s.mind,s.idea,s.note].join();

// Najkrótsza droga do celu w najwyżej `left` ruchach albo undefined.
function solve(board,from,left) {
  if (fits(board,from)) return [];
  const known=new Set([code(from)]);
  let edge=[[from,[]]];
  for (let n=1; n<=left && edge.length; n++) {
    const further=[];
    for (const [s,path] of edge) for (const [move,next] of moves(board,s)) {
      const id=code(next);
      if (known.has(id)) continue;
      known.add(id);
      if (fits(board,next)) return [...path,move];
      further.push([next,[...path,move]]);
    }
    edge=further;
  }
}
