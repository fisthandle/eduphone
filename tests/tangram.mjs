// Tangram policzony osobno od gry: wszystkie ułożenia klocków na cieniu i gracz, który kładzie je gdzie popadnie.
// Cień to lista wielokątów, których klocki nie muszą się trzymać. Obrót co 45° zgodnie z zegarem.
const q = Math.SQRT2, EPS = 1e-7;
const SHAPES = {L:[[0,0],[2*q,0],[0,2*q]], M:[[0,0],[2,0],[0,2]], S:[[0,0],[q,0],[0,q]], SQ:[[0,0],[q,0],[q,q],[0,q]], P:[[0,0],[2,0],[3,1],[1,1]]};
export const PERIOD = {L:8, M:8, S:8, SQ:2, P:4}; // po tylu krokach klocek wygląda tak samo

function lay(type,r,flip) {
  const c = Math.cos(r*Math.PI/4), s = Math.sin(r*Math.PI/4);
  return SHAPES[type].map(([a,b]) => [a*c-(flip ? -b : b)*s,a*s+(flip ? -b : b)*c]);
}
const cross = (a,b,p) => (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const signed = poly => poly.reduce((sum,p,i) => i && i+1<poly.length ? sum+cross(poly[0],p,poly[i+1])/2 : sum,0);
const has = (poly,point,slack = 0) => poly.every((a,i) => Math.sign(signed(poly))*cross(a,poly[(i+1)%poly.length],point)>=-slack);
// Pole części wspólnej: obcinamy wielokąt kolejnymi bokami drugiego.
function common(poly,clip) {
  const side = Math.sign(signed(clip));
  for (const [i,a] of clip.entries()) {
    const b = clip[(i+1)%clip.length], left = [];
    poly.forEach((p,k) => {
      const prev = poly.at(k-1), u = side*cross(a,b,prev), v = side*cross(a,b,p);
      if (u<0!==v<0) left.push([prev[0]+u/(u-v)*(p[0]-prev[0]),prev[1]+u/(u-v)*(p[1]-prev[1])]);
      if (v>=0) left.push(p);
    });
    if (left.length<3) return 0;
    poly = left;
  }
  return Math.abs(signed(poly));
}
const fits = (poly,shadow,laid) => Math.abs(shadow.reduce((sum,part) => sum+common(poly,part),0)-Math.abs(signed(poly)))<EPS
  && laid.every(other => common(poly,other)<EPS);

const AROUND = Array.from({length:16},(_,i) => [Math.cos((i+.5)*Math.PI/8)/1000,Math.sin((i+.5)*Math.PI/8)/1000]);
const near = ([x,y],[a,b]) => [x+a,y+b];
const free = (point,shadow,laid) => shadow.some(p => has(p,point)) && !laid.some(p => has(p,point));
// Skrajnie lewy punkt wolnego cienia i miejsce tuż obok niego. Kąt jest tam wypukły, więc wypełnia go róg klocka, a nie środek boku.
function corner(shadow,laid) {
  const polys = [...shadow,...laid], sides = polys.flatMap(p => p.map((a,i) => [a,p[(i+1)%p.length]])), points = polys.flat();
  sides.forEach(([a,b],i) => sides.slice(0,i).forEach(([c,d]) => {
    const u = cross(c,d,a), v = cross(c,d,b);
    if (u*v<-EPS && cross(a,b,c)*cross(a,b,d)<-EPS) points.push([a[0]+u/(u-v)*(b[0]-a[0]),a[1]+u/(u-v)*(b[1]-a[1])]);
  }));
  for (const p of points.sort((a,b) => Math.abs(a[0]-b[0])>EPS ? a[0]-b[0] : a[1]-b[1])) {
    const inner = AROUND.map(step => near(p,step)).find(at => free(at,shadow,laid));
    if (inner) return [p,inner];
  }
  return [];
}
// Wszystkie ułożenia: listy {type,r,flip}. Jednakowych klocków nie odróżnia.
export function layouts(shadow,types,flips = true) {
  const left = [...types], laid = [], found = [];
  (function next() {
    const polys = laid.map(p => p.poly), [at,inner] = corner(shadow,polys);
    if (!at) return void (left.every(type => !type) && found.push(laid.map(({type,r,flip}) => ({type,r,flip}))));
    for (const type of new Set(left.filter(Boolean))) {
      const k = left.indexOf(type);
      left[k] = "";
      for (const flip of type==="P" && flips ? [false,true] : [false]) for (let r=0; r<PERIOD[type]; r++) {
        const shape = lay(type,r,flip);
        for (const [x,y] of shape) {
          const poly = shape.map(p => near(p,[at[0]-x,at[1]-y]));
          if (!has(poly,inner) || !fits(poly,shadow,polys)) continue;
          laid.push({type,r,flip,poly});
          next();
          laid.pop();
        }
      }
      left[k] = type;
    }
  })();
  return found;
}
// Ile z `games` prób wygrywa ktoś, kto bierze losowy klocek, losowo go obraca i stuka w losowe wolne miejsce cienia.
// Klocek ląduje pod palcem, rogiem do jakiegoś rogu. Raz położonego nikt już nie rusza.
export function lucky(shadow,types,flips,games = 100) {
  let seed = 11, wins = 0;
  const random = () => { seed = Math.imul(seed^seed>>>15,seed|1)+0x6d2b79f5|0; return ((seed^seed>>>14)>>>0)/4294967296; };
  const [[x0,x1],[y0,y1]] = [0,1].map(k => shadow.flat().map(p => p[k])).map(v => [Math.min(...v),Math.max(...v)]);
  for (let game=0; game<games; game++) {
    const left = [...types], laid = [];
    for (let misses=0; left.length && misses<30;) {
      const i = Math.floor(random()*left.length), shape = lay(left[i],Math.floor(random()*8),left[i]==="P" && flips && random()<.5);
      let finger;
      do finger = [x0+random()*(x1-x0),y0+random()*(y1-y0)]; while (!free(finger,shadow,laid));
      const far = poly => Math.hypot(...[0,1].map(k => (Math.min(...poly.map(p => p[k]))+Math.max(...poly.map(p => p[k])))/2-finger[k]));
      const put = shape.flatMap(([a,b]) => [...shadow,...laid].flat().map(([x,y]) => shape.map(p => near(p,[x-a,y-b]))))
        .filter(poly => has(poly,finger)).sort((a,b) => far(a)-far(b)).find(poly => fits(poly,shadow,laid));
      if (put) laid.push(put), left.splice(i,1), misses = 0;
      else misses++;
    }
    if (!left.length) wins++;
  }
  return wins;
}
