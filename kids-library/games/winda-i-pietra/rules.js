"use strict";
// Zasady windy bez rysowania. Korzysta z nich gra i generator plansz.
// Pasażer: "7" jedzie na siódme, "3>7" czeka na trzecim, "^3" chce trzy wyżej, "v2" dwa niżej, "4~8" w połowie.
const LIFT = (() => {
  function guest(text,start) {
    const [head,tail]=text.split(">"), from=tail===undefined ? undefined : +head, card=tail ?? head, base=from ?? start;
    if (card[0]==="^" || card[0]==="v") {
      const by=+card.slice(1);
      return {from,card,by,kind:card[0],to:base+(card[0]==="^" ? by : -by)};
    }
    if (card.includes("~")) {
      const ends=card.split("~").map(Number);
      return {from,card,ends,kind:"~",to:(ends[0]+ends[1])/2};
    }
    return {from,card,kind:"n",to:+card};
  }
  function board([id,lo,hi,see,start,power,guests,extra={}],house) {
    return {id,lo,hi,start,power,cap:house.cap,pull:house.pull,
      see:see==="*" ? Array.from({length:hi-lo+1},(_,i)=>lo+i) : see,
      guests:guests.split(" ").map(text=>guest(text,start)),...extra};
  }
  function open({start,power,guests}) {
    const ids=guests.map((_,i)=>i);
    return {at:start,left:power,in:ids.filter(i=>guests[i].from===undefined),out:ids.filter(i=>guests[i].from!==undefined),home:[]};
  }
  // Postój: najpierw wysiadają, potem wsiadają czekający, póki jest miejsce. Przejazd kosztuje tyle ogniw,
  // ile pięter, a otwarcie drzwi na darmo jeszcze jedno. Przy dźwigniach każde pociągnięcie to jedna lampka.
  function stop({guests,cap,pull,power},s,to) {
    const off=s.in.filter(i=>guests[i].to===to), stay=s.in.filter(i=>guests[i].to!==to);
    const on=s.out.filter(i=>guests[i].from===to).slice(0,cap-stay.length);
    const wrong=!pull && !off.length && !on.length;
    const cost=pull ? 1 : Math.abs(to-s.at)+(wrong ? 1 : 0);
    return {off,on,wrong,cost,next:{at:to,left:power ? Math.max(0,s.left-cost) : 0,
      in:stay.concat(on),out:s.out.filter(i=>!on.includes(i)),home:s.home.concat(off)}};
  }
  const done = s => !s.in.length && !s.out.length;
  // Najtańsza droga do końca z dowolnego stanu: {cost, path} albo undefined, gdy prądu już nie wystarczy.
  // path to kolejne piętra, a przy dźwigniach kolejne pociągnięcia.
  function plan(board,from) {
    const limit=board.power ? from.left : 999, ranks=[[{s:from,path:[]}]], best=new Map();
    const key=s=>s.at+"|"+[...s.in].sort()+"|"+[...s.out].sort();
    for (let cost=0;cost<ranks.length && cost<=limit;cost++) for (const {s,path} of ranks[cost] ?? []) {
      if (done(s)) return {cost,path};
      if (best.get(key(s))<=cost) continue;
      best.set(key(s),cost);
      const moves=board.pull ? board.pull.flatMap(n=>[n,-n]) :
        [...new Set([...s.in.map(i=>board.guests[i].to),...(s.in.length<board.cap ? s.out.map(i=>board.guests[i].from) : [])])];
      for (const move of moves) {
        const to=board.pull ? s.at+move : move;
        if (to<board.lo || to>board.hi || to===s.at) continue;
        const trip=stop({...board,power:0},s,to), sum=cost+trip.cost;
        (ranks[sum]??=[]).push({s:trip.next,path:[...path,move]});
      }
    }
  }
  return {board,open,stop,done,plan};
})();
