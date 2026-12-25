// Najoszczędniejsza droga przez kolejkę przy śluzie. Podpowiedź wskazuje jej pierwszy ruch.
// Z bieżącego stanu wychodzi lista ruchów [rodzaj, numer, kierunek] albo null, gdy nie starczy wody.
// boats: {size, dir, zone}, h: poziomy komór, gate: otwarta brama lub -1, anyone: wystarczy, że dopłynie ktokolwiek jeszcze.
function queuePlan({boats, h, gate}, tank, anyone = false) {
  const n = h.length, step = x => Math.round(x*20)/20;
  const home = boats.map(b => b.dir>0 ? n+1 : 0);
  const best = new Map();
  // Kubełki po koszcie: najpierw woda (co 1/20 komory), potem liczba dotknięć.
  const buckets = [];
  function visit(cost, h, gate, z, from, move) {
    const key = z.join("")+gate+h.join();
    if (best.get(key)<=cost || Math.floor(cost/256)/20>tank+.001) return;
    best.set(key,cost);
    (buckets[cost] ||= []).push({key,h,gate,z,from,move});
  }
  visit(0,h.map(step),gate,boats.map(b => b.zone));
  for (let cost=0; cost<buckets.length; cost++) for (const s of buckets[cost] || []) {
    if (best.get(s.key)!==cost) continue;
    const {h,gate,z} = s, level = i => i ? i>n ? 1 : h[i-1] : 0;
    if (z.every((at,j) => at===home[j]) || anyone && z.some((at,j) => at===home[j] && boats[j].zone!==at)) {
      const path = [];
      for (let p=s; p.from; p=p.from) path.unshift(p.move);
      return path;
    }
    if (gate<0) for (let i=0; i<=n; i++) {
      if (Math.abs(level(i)-level(i+1))<.012) { visit(cost+1,h,i,z,s,["gate",i]); continue; }
      const next = h.slice();
      let water = 0;
      if (i===n) { water = 1-h[n-1]; next[n-1] = 1; }
      else if (i===0) next[0] = 0;
      else {
        // Ta sama porcja schodzi z górnej komory do dolnej. Próg zostawia w górnej .45, a dolna przelewa się ponad .55.
        const sum = h[0]+h[1], even = Math.min(.55,sum/2);
        next[1] = Math.max(.45,even); next[0] = Math.min(even,sum-next[1]);
        if (h[1]<=h[0]) continue;
      }
      visit(cost+2+Math.round(water*20)*256,next.map(step),-1,z,s,["valve",i]);
    } else {
      visit(cost+1,h,-1,z,s,["gate",gate]);
      boats.forEach((b,j) => {
        for (const way of [1,-1]) {
          const to = z[j]+way;
          if (z[j]===home[j] || gate!==(way>0 ? z[j] : to) || to<0 || to>n+1) continue;
          const taken = to>0 && to<=n ? boats.reduce((sum,o,q) => sum+(q!==j && z[q]===to ? o.size : 0),b.size) : 0;
          if (taken<=2) visit(cost+1,h,gate,z.map((at,q) => q===j ? to : at),s,["boat",j,way]);
        }
      });
    }
  }
  return null;
}
