"use strict";
// Zasady bez rysowania. Budowla to wysokości wież w kolejności r*n+c: c liczy pola wzdłuż ekranu A, r wzdłuż ekranu B.
// Światło biegnie równolegle do stołu, więc cień kolumny to jej najwyższa wieża, a niższe chowają się w tym samym cieniu.
const RULES = (() => {
  const TOP = 3;
  // Pole budowli po q ćwierćobrotach stołu: gdzie w pokoju stoi pole (r,c).
  function spot(n,i,q) {
    let r = Math.floor(i/n), c = i%n;
    for (let k=0;k<(q&3);k++) [r,c] = [c,n-1-r];
    return r*n+c;
  }
  function turned(h,q) {
    const n = Math.sqrt(h.length), out = Array(h.length);
    h.forEach((v,i)=>{ out[spot(n,i,q)] = v; });
    return out;
  }
  function shadows(h) {
    const n = Math.sqrt(h.length), A = Array(n).fill(0), B = Array(n).fill(0);
    h.forEach((v,i)=>{
      const r = Math.floor(i/n), c = i%n;
      A[c] = Math.max(A[c],v);
      B[r] = Math.max(B[r],v);
    });
    return {A,B,T:h.map(v=>+(v>0))};
  }
  // Kratki, w których cień nie zgadza się z obrysem: brakuje go (gap) albo wystaje (extra).
  function wrong(board,h) {
    const cast = shadows(h), out = [];
    for (const side of ["A","B","T"]) board[side]?.forEach((want,i)=>{
      for (let w=Math.min(want,cast[side][i]);w<Math.max(want,cast[side][i]);w++) out.push({side,i,w,gap:want>cast[side][i]});
    });
    return out;
  }
  const sum = list => list.reduce((a,b)=>a+b,0);
  // Wszystkie budowle o dobrym cieniu z najwyżej `most` klocków.
  function solutions(board,most,visit) {
    const n = board.size, h = Array(n*n).fill(0), left = board.A.slice();
    const need = i => {
      // Ile co najmniej klocków dołoży reszta: kolumny jeszcze bez swojej wieży.
      return sum(left.filter(Boolean)) && i>=0 ? Math.max(...left) : 0;
    };
    const walk = (i,used,rowTop) => {
      const r = Math.floor(i/n), c = i%n;
      if (c===0 && i) {
        if (board.B && rowTop!==board.B[r-1]) return;
        rowTop = 0;
      }
      if (used+need(i)>most) return;
      if (i===n*n) {
        if (left.every(v=>!v)) visit(h,used);
        return;
      }
      const cap = Math.min(board.A[c],board.B ? board.B[r] : TOP,board.T ? board.T[i]*TOP : TOP);
      const from = board.T?.[i] ? 1 : 0;
      for (let v=from;v<=cap;v++) {
        const before = left[c];
        h[i] = v;
        if (v===board.A[c]) left[c] = 0;
        walk(i+1,used+v,Math.max(rowTop,v));
        left[c] = before;
      }
      h[i] = 0;
    };
    walk(0,0,0);
  }
  // Najbliższa dobra budowla: ile ruchów (dołożyć, zdjąć, przestawić, obrócić stół) dzieli od niej obecną.
  function nearest(board,h,box,q,turns=4) {
    const total = sum(h)+box;
    let best;
    for (let k=0;k<turns;k++) {
      const now = turned(h,q+k);
      solutions(board,board.take ? sum(h)-(board.take-box) : total,goal=>{
        let add = 0, off = 0;
        for (let i=0;i<goal.length;i++) goal[i]>now[i] ? add += goal[i]-now[i] : off += now[i]-goal[i];
        const moves = Math.max(add,off)+(k ? 1 : 0);
        if (!best || moves<best.moves) best = {moves,turn:k,now,goal:goal.slice()};
      });
    }
    return best;
  }
  // Wieża, na którą warto popatrzeć: najpierw taka, gdzie jeden klocek daje dwa cienie, potem zbędna.
  function advice(board,h,box,q) {
    const {now,goal} = nearest(board,h,box,q,1), n = board.size, more = i=>goal[i]-now[i];
    const both = i => more(i)>0 && board.B && goal[i]===board.A[i%n] && goal[i]===board.B[Math.floor(i/n)];
    const all = goal.map((_,i)=>i), room = all.find(both) ?? all.find(i=>more(i)<0) ?? all.find(i=>more(i)>0);
    return all.find(i=>spot(n,i,q)===room);
  }
  return {TOP,spot,turned,shadows,wrong,sum,solutions,nearest,advice};
})();
