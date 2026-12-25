// Zasady i plansze kalendarza, bez rysowania. Tych samych funkcji używa solver plansz.
const CalendarRules = (() => {
  const SIZE = {day:24,week:7,year:12};
  const turn = (x,n) => ((x%n)+n)%n;
  // Kiedy co robimy: godziny od–do (także przez północ) i miesiące liczone od zera. Przedziały są szerokie,
  // żeby przechodził każdy rozsądny dzień. Pora roku trwa trzy miesiące, tak jak mówi o niej okno.
  const HOURS = {
    rooster:[4,7],wake:[5,9],toast:[6,10],school:[7,13],soup:[12,16],swings:[8,18],kite:[8,18],
    bath:[18,22],sleep:[20,6],owl:[19,5]
  };
  const MONTHS = {
    snowman:[11,0,1],stork:[2,3,4,5,6,7],tulip:[3,4],egg:[2,3],strawberry:[4,5,6],balloons:[5],sailboat:[4,5,6,7,8],
    firstday:[8],apple:[7,8,9],mushroom:[5,6,7,8,9,10],leaf:[8,9,10],xmas:[11],birthday:[0,1,2,3,4,5,6,7,8,9,10,11],
    treeWinter:[11,0,1],treeSpring:[2,3,4],treeSummer:[5,6,7],treeAutumn:[8,9,10]
  };
  const slots = board => board.at || Array.from({length:SIZE[board.wheel]},(_,i) => i);
  const angle = (board,i) => slots(board)[i]*360/SIZE[board.wheel];
  // Czy obrazek pasuje do miejsca. Zdjęcie, karta z zegarem ("soup@13") i nazwa miesiąca mają jedno.
  function fits(board,card,slot) {
    const at = slots(board)[slot], [name,time] = card.split("@");
    if (time) return at===+time;
    if (board.wheel==="week") return true;
    if (board.wheel==="year") return MONTHS[name].includes(at);
    const [from,to] = HOURS[name];
    return from<to ? at>=from && at<=to : at>=from || at<=to;
  }
  // Wskazówka: "now" to miejsce pod wskaźnikiem, czyli dziś. Koło nie ma końca, więc po ostatnim jest pierwsze.
  function holds(board,[kind,a,b,k],place,now) {
    const n = slots(board).length, at = x => x==="now" ? now : place[x], apart = turn(at(b)-at(a),n);
    if (kind==="step") return apart===k;
    if (kind==="near") return apart===1 || apart===n-1;
    if (kind==="on") return at(a)===b;
    return (kind==="in")===b.includes(at(a));
  }
  const usesNow = board => (board.clues || []).some(clue => clue.includes("now"));
  const loose = board => board.cards.filter(card => !(card in (board.pin || {})));
  // Wynik próby: osobno dla każdej wskazówki i każdego obrazka.
  function judge(board,place,now) {
    const clues = (board.clues || []).map(clue => holds(board,clue,place,now));
    const cards = Object.fromEntries(loose(board).map(card => [card,fits(board,card,place[card])]));
    return {clues,cards,ok:clues.every(Boolean) && Object.values(cards).every(Boolean)};
  }
  // Wszystkie dobre ułożenia. Gdy żadna wskazówka nie mówi o dziś, obrót koła niczego nie zmienia.
  function solve(board,now) {
    const n = slots(board).length, cards = loose(board), found = [], place = {...board.pin};
    const days = usesNow(board) ? [...Array(n).keys()] : [now ?? board.now ?? 0];
    for (const day of days) (function put(i) {
      if (i===cards.length) {
        if (judge(board,place,day).ok) found.push({place:{...place},now:day});
        return;
      }
      for (let slot=0;slot<n;slot++) {
        if (Object.values(place).includes(slot) || !fits(board,cards[i],slot)) continue;
        place[cards[i]] = slot;
        put(i+1);
        delete place[cards[i]];
      }
    })(0);
    return found;
  }
  return {slots,angle,fits,holds,usesNow,loose,judge,solve};
})();
// Trasa: obrazek zakładki i rozdziały po kolei. Na pierwszej planszy rozdziału dochodzi najwyżej jedna nowa rzecz.
// Numer planszy to 30 + miejsce w CALENDAR_LEVELS, więc nową dopisz na końcu, a tu wstaw tam, gdzie jest potrzebna.
const span = (from,to) => Array.from({length:to-from+1},(_,i) => from+i);
const CALENDAR_CHAPTERS = [
  // koło dnia, pora z okna, zdjęcia, sam cień
  ["sun",span(30,33),span(34,37),span(38,41),span(42,45)],
  // dziś, jutro i wczoraj, przypięty obrazek i obrót koła, kolor dnia, pojutrze i przedwczoraj
  ["nowMark",[160],span(46,48),[161,...span(49,52)],[53,54],span(55,58)],
  // obrazek po obrazku (na końcu razem z „dziś”), trzy dni później, weekend, nie w weekend
  ["weekPlan",[...span(64,78),59,61,60,80,81,82,62],[83,84,85,87,63],[94,89,93,86],[88,90,91,92,95]],
  // pory roku, miesiące, karty na kole roku
  ["seasons",span(96,103),span(104,107),span(108,115)],
  // cztery obrazki, dzień obok dnia, pięć obrazków
  ["weekFull",span(116,120),[79,...span(121,131)],span(132,147)],
  // pełne godziny na tarczy, połówki
  ["dayClock",span(148,152),span(153,159)]
];
const CALENDAR_LEVELS = [
  {wheel:"day",at:[0,3,6,9,12,15,18,21],now:3,cards:["soup","sleep","wake"]},
  {wheel:"day",at:[0,3,6,9,12,15,18,21],now:4,cards:["owl","rooster","kite"]},
  {wheel:"day",at:[0,3,6,9,12,15,18,21],now:5,cards:["sleep","toast","bath","soup"]},
  {wheel:"day",at:[0,3,6,9,12,15,18,21],now:0,cards:["swings","wake","owl","school"]},
  {wheel:"day",look:"plain",at:[1,6,9,13,19,22],now:3,cards:["bath","rooster","soup","owl"]},
  {wheel:"day",look:"plain",at:[0,5,8,11,14,17,20,22],now:4,cards:["kite","sleep","wake","school"]},
  {wheel:"day",look:"plain",at:[0,3,6,9,12,15,18,21],now:1,cards:["soup","bath","rooster","swings"]},
  {wheel:"day",look:"plain",at:[2,5,8,10,13,16,19,23],now:6,cards:["toast","owl","soup","wake","bath"]},
  {wheel:"day",look:"photo",month:6,at:[5,7,9,12,15,17,19],now:2,cards:["photo@17","photo@12","photo@7"]},
  {wheel:"day",look:"photo",month:6,at:[5,7,9,11,13,15,17,19],now:0,cards:["photo@15","photo@11","photo@9"]},
  {wheel:"day",look:"photo",month:6,at:[5,7,9,11,13,15,17,19],now:4,cards:["photo@9","photo@17","photo@7","photo@15"]},
  {wheel:"day",look:"photo",month:6,at:[5,7,9,11,13,15,17,19],now:7,cards:["photo@13","photo@9","photo@17","photo@11"]},
  {wheel:"day",look:"shade",month:6,at:[5,7,9,12,15,17,19],now:5,cards:["photo@12","photo@17","photo@9"]},
  {wheel:"day",look:"shade",month:6,at:[5,7,9,11,13,15,17,19],now:7,cards:["photo@15","photo@9","photo@13"]},
  {wheel:"day",look:"shade",month:6,at:[5,7,9,11,13,15,17,19],now:0,cards:["photo@17","photo@11","photo@15","photo@7"]},
  {wheel:"day",look:"shade",month:6,at:[5,7,9,11,13,15,17,19],now:3,cards:["photo@11","photo@17","photo@7","photo@13","photo@9"]},
  {wheel:"week",month:5,now:2,cards:["cake","pool"],clues:[["step","now","pool",0],["step","now","cake",1]],show:[1,0]},
  {wheel:"week",month:5,now:4,cards:["bike","zoo"],clues:[["step","now","zoo",0],["step","bike","now",1]],show:[1,0]},
  {wheel:"week",month:6,now:1,cards:["ball","icecream","cinema"],clues:[["step","now","icecream",0],["step","now","ball",1],["step","cinema","now",1]],show:[1,0,2]},
  {wheel:"week",month:6,now:0,pin:{cake:4},cards:["train"],clues:[["step","now","cake",1],["step","now","train",0]],show:[0,1]},
  {wheel:"week",month:7,now:5,pin:{zoo:1},cards:["tent","scooter"],clues:[["step","zoo","now",1],["step","now","scooter",1],["step","now","tent",0]],show:[2,0,1]},
  {wheel:"week",month:7,now:3,pin:{sailboat:6},cards:["pizza","ball"],clues:[["step","now","sailboat",1],["step","now","ball",0],["step","pizza","now",1]],show:[2,1,0]},
  {wheel:"week",month:8,now:4,pin:{pool:6},cards:["bike","cinema"],clues:[["step","pool","now",1],["step","now","bike",1],["step","now","cinema",0]],show:[1,2,0]},
  {wheel:"week",month:8,now:6,cards:["icecream","book"],clues:[["on","now",2],["step","now","book",1],["step","icecream","now",1]],show:[1,2,0]},
  {wheel:"week",month:9,now:2,cards:["tent","cake","train"],clues:[["on","now",6],["step","now","tent",1],["step","now","train",0],["step","cake","now",1]],show:[3,0,2,1]},
  {wheel:"week",month:9,now:3,cards:["pool","zoo"],clues:[["step","now","pool",0],["step","now","zoo",2]],show:[1,0]},
  {wheel:"week",month:10,now:0,pin:{bike:3},cards:["scooter","ball"],clues:[["step","now","bike",2],["step","now","scooter",1],["step","now","ball",0]],show:[1,0,2]},
  {wheel:"week",month:10,now:1,pin:{book:5},cards:["cinema","pizza"],clues:[["step","book","now",2],["step","now","cinema",1],["step","pizza","now",1]],show:[2,1,0]},
  {wheel:"week",month:11,now:4,cards:["train","sailboat","zoo"],clues:[["on","now",0],["step","train","now",2],["step","now","zoo",1],["step","now","sailboat",2]],show:[3,0,1,2]},
  {wheel:"week",month:12,now:5,pin:{icecream:1},cards:["cake","ball","tent"],clues:[["step","icecream","now",1],["step","now","ball",2],["step","now","tent",0],["step","ball","cake",1]],show:[1,3,2,0]},
  {wheel:"week",month:1,now:3,cards:["bike","scooter","pool"],clues:[["on","now",5],["step","now","scooter",2],["step","bike","now",1],["step","scooter","pool",1]],show:[2,1,3,0]},
  {wheel:"week",month:2,now:6,pin:{train:0},cards:["book","cake","cinema"],clues:[["step","now","train",2],["step","cake","train",1],["step","cinema","now",1],["step","book","cinema",1]],show:[3,2,1,0]},
  {wheel:"week",month:3,now:2,cards:["ball","zoo","pizza","tent"],clues:[["on","now",4],["step","now","pizza",2],["step","tent","now",2],["step","now","zoo",1],["step","pizza","ball",1]],show:[3,1,2,4,0]},
  {wheel:"week",month:4,now:0,pin:{cinema:2},cards:["icecream","pool","sailboat","bike"],clues:[["step","cinema","now",2],["step","sailboat","now",1],["step","sailboat","pool",3],["step","now","bike",0],["step","icecream","cinema",1]],show:[2,1,0,4,3]},
  {wheel:"week",month:5,now:1,pin:{zoo:1},cards:["sailboat","scooter","cinema"],clues:[["step","sailboat","zoo",1],["on","cinema",5],["step","zoo","scooter",1]],show:[2,1,0]},
  {wheel:"week",month:10,now:6,pin:{bike:2},cards:["tent","cinema","pizza"],clues:[["on","tent",5],["step","bike","pizza",1],["step","cinema","bike",1]],show:[2,0,1]},
  {wheel:"week",month:3,now:3,pin:{bike:1},cards:["book","sailboat","pizza"],clues:[["on","sailboat",4],["step","sailboat","pizza",1],["step","book","bike",1]],show:[2,0,1]},
  {wheel:"week",month:8,now:0,cards:["cinema","tent","ball"],clues:[["on","ball",2],["step","cinema","ball",1],["step","tent","cinema",1]],show:[1,0,2]},
  {wheel:"week",month:1,now:2,pin:{train:2},cards:["icecream","scooter","tent"],clues:[["on","scooter",5],["step","icecream","scooter",1],["step","tent","train",1]],show:[1,0,2]},
  {wheel:"week",month:6,now:3,pin:{cake:0},cards:["cinema","icecream","bike"],clues:[["on","icecream",4],["step","cake","cinema",1],["step","cinema","bike",1]],show:[1,2,0]},
  {wheel:"week",month:11,now:6,pin:{cake:0},cards:["zoo","scooter","book"],clues:[["step","cake","zoo",1],["on","scooter",3],["step","book","scooter",1],["step","zoo","book",1]],show:[1,3,0,2]},
  {wheel:"week",month:4,now:6,cards:["cake","sailboat","icecream"],clues:[["on","cake",0],["step","cake","icecream",1],["step","sailboat","cake",1]],show:[1,2,0]},
  {wheel:"week",month:9,now:5,cards:["pool","cake","tent"],clues:[["on","pool",3],["step","pool","cake",1],["step","pool","tent",2],["step","cake","tent",1]],show:[1,0,2,3]},
  {wheel:"week",month:2,now:6,cards:["cake","ball","train"],clues:[["on","ball",5],["step","cake","ball",1],["step","train","cake",2]],show:[1,2,0]},
  {wheel:"week",month:7,now:3,pin:{cinema:3},cards:["zoo","icecream","bike"],clues:[["on","bike",0],["step","zoo","cinema",1],["step","cinema","icecream",2],["step","icecream","bike",2]],show:[1,2,3,0]},
  {wheel:"week",month:12,now:3,pin:{ball:5},cards:["tent","pool","zoo"],clues:[["step","pool","ball",1],["on","tent",6],["step","tent","zoo",2]],show:[2,1,0]},
  {wheel:"week",month:5,now:3,pin:{pool:4},cards:["book","pizza","scooter"],clues:[["on","scooter",6],["step","scooter","book",1],["step","book","pizza",2],["step","pizza","pool",2]],show:[3,2,1,0]},
  {wheel:"week",month:10,now:4,pin:{tent:0},cards:["cake","pool","cinema"],clues:[["on","pool",5],["step","cinema","pool",2],["step","cake","cinema",2]],show:[2,1,0]},
  {wheel:"week",month:3,now:3,cards:["tent","train","pool"],clues:[["on","train",0],["step","tent","train",2],["step","pool","tent",2]],show:[2,0,1]},
  {wheel:"week",month:8,now:6,pin:{ball:6},cards:["book","scooter","pizza"],clues:[["on","pizza",1],["step","ball","book",1],["near","scooter","pizza"]],show:[2,1,0]},
  {wheel:"week",month:1,now:0,cards:["sailboat","pool","pizza"],clues:[["on","now",4],["step","sailboat","now",1],["step","pizza","sailboat",2],["step","pizza","pool",1]],show:[2,3,0,1]},
  {wheel:"week",month:6,now:1,cards:["ball","pool","cinema"],clues:[["on","now",5],["step","ball","now",1],["step","cinema","now",2],["step","pool","cinema",1]],show:[2,3,1,0]},
  {wheel:"week",month:11,now:5,cards:["pizza","ball","pool"],clues:[["on","now",2],["step","ball","now",1],["step","ball","pizza",1],["step","pool","ball",2]],show:[1,2,3,0]},
  {wheel:"week",month:4,now:5,cards:["tent","train","sailboat"],clues:[["on","now",2],["step","now","tent",1],["step","sailboat","tent",2],["step","tent","train",3]],show:[2,0,1,3]},
  {wheel:"week",month:9,now:3,cards:["ball","train","tent"],clues:[["on","now",0],["step","now","tent",1],["step","tent","train",2],["step","ball","train",3]],show:[3,2,1,0]},
  {wheel:"week",month:2,now:5,cards:["tent","cake","book"],clues:[["on","now",1],["step","now","tent",2],["step","tent","book",2],["step","cake","tent",3]],show:[3,1,2,0]},
  {wheel:"week",month:7,now:3,cards:["train","cinema","tent"],clues:[["on","now",6],["step","now","cinema",0],["step","now","tent",2],["in","train",[5,6]]],show:[2,0,3,1]},
  {wheel:"week",month:12,now:1,cards:["book","sailboat","pool"],clues:[["on","now",3],["step","now","pool",2],["step","book","pool",3],["step","sailboat","book",3]],show:[3,2,0,1]},
  {wheel:"week",month:5,now:6,cards:["cinema","zoo","train"],clues:[["in","zoo",[5,6]],["step","cinema","zoo",1],["off","cinema",[5,6]],["step","train","cinema",1]],show:[1,2,0,3]},
  {wheel:"week",month:10,now:3,cards:["pool","sailboat","scooter"],clues:[["in","sailboat",[5,6]],["step","sailboat","pool",1],["in","pool",[5,6]],["step","scooter","sailboat",2]],show:[2,0,1,3]},
  {wheel:"week",month:3,now:3,cards:["cake","ball","cinema"],clues:[["in","cinema",[5,6]],["step","ball","cinema",1],["off","ball",[5,6]],["step","cake","ball",2]],show:[2,0,1,3]},
  {wheel:"week",month:8,now:2,cards:["pizza","sailboat","cake"],clues:[["in","cake",[5,6]],["step","pizza","cake",1],["off","pizza",[5,6]],["step","cake","sailboat",2]],show:[3,2,0,1]},
  {wheel:"week",month:1,now:1,cards:["bike","cinema","tent"],clues:[["in","tent",[5,6]],["step","tent","bike",1],["off","bike",[5,6]],["step","bike","cinema",2]],show:[1,0,3,2]},
  {wheel:"week",month:6,now:3,cards:["pizza","cinema","sailboat"],clues:[["in","pizza",[5,6]],["step","sailboat","pizza",2],["step","pizza","cinema",1],["in","cinema",[5,6]]],show:[3,0,2,1]},
  {wheel:"week",month:11,now:6,cards:["tent","pool","bike"],clues:[["in","tent",[5,6]],["step","tent","bike",1],["in","pool",[5,6]]],show:[2,1,0]},
  {wheel:"week",month:4,now:1,cards:["bike","train","tent"],clues:[["in","tent",[5,6]],["step","tent","bike",2],["step","train","tent",1],["off","train",[5,6]]],show:[3,2,0,1]},
  {wheel:"year",look:"plain",now:7,cards:["treeWinter","treeSummer","treeSpring"]},
  {wheel:"year",look:"plain",now:2,cards:["treeAutumn","treeSpring","treeWinter","treeSummer"]},
  {wheel:"year",look:"plain",now:6,cards:["snowman","apple","tulip"]},
  {wheel:"year",look:"plain",now:9,cards:["strawberry","snowman","leaf","tulip"]},
  {wheel:"year",now:1,cards:["stork","snowman","apple"]},
  {wheel:"year",now:8,cards:["leaf","egg","sailboat","snowman"]},
  {wheel:"year",now:3,cards:["mushroom","tulip","xmas","strawberry"]},
  {wheel:"year",now:0,cards:["firstday","stork","leaf","balloons","snowman"]},
  {wheel:"year",look:"months",now:5,cards:["month@1","month@3"]},
  {wheel:"year",look:"months",now:10,cards:["month@6","month@4","month@5"]},
  {wheel:"year",look:"months",now:3,cards:["month@0","month@10","month@11","month@9"]},
  {wheel:"year",look:"months",now:7,cards:["month@8","month@2","month@6","month@3","month@7"]},
  {wheel:"year",now:2,pin:{xmas:11},cards:["birthday","egg"],clues:[["step","xmas","birthday",2],["step","birthday","egg",1]],show:[0,1]},
  {wheel:"year",now:8,pin:{balloons:5},cards:["egg","birthday"],clues:[["step","egg","balloons",2],["step","birthday","egg",1]],show:[1,0]},
  {wheel:"year",now:4,cards:["birthday","sailboat","firstday"],clues:[["step","sailboat","firstday",1],["step","birthday","sailboat",3]],show:[1,0]},
  {wheel:"year",now:10,cards:["xmas","leaf","birthday"],clues:[["step","leaf","xmas",2],["step","xmas","birthday",3]],show:[1,0]},
  {wheel:"year",now:6,pin:{tulip:4},cards:["birthday","egg","strawberry"],clues:[["step","egg","tulip",1],["step","tulip","strawberry",1],["step","birthday","egg",3]],show:[2,1,0]},
  {wheel:"year",now:9,cards:["apple","birthday","firstday","sailboat"],clues:[["step","firstday","apple",1],["step","sailboat","firstday",2],["step","apple","birthday",3]],show:[1,0,2]},
  {wheel:"year",now:0,cards:["mushroom","xmas","snowman","birthday"],clues:[["step","xmas","snowman",2],["step","birthday","xmas",1],["step","mushroom","birthday",1]],show:[1,2,0]},
  {wheel:"year",now:5,cards:["stork","birthday","tulip","egg","balloons"],clues:[["step","tulip","balloons",1],["step","egg","tulip",2],["step","birthday","egg",1],["step","balloons","stork",2]],show:[2,1,0,3]},
  {wheel:"week",month:9,now:6,pin:{bike:5},cards:["tent","book","pizza","pool"],clues:[["step","book","bike",1],["step","pizza","book",1],["on","tent",1],["in","pool",[5,6]],["step","bike","pool",1]],show:[1,3,2,0,4]},
  {wheel:"week",month:2,now:5,pin:{zoo:5},cards:["train","ball","cake","sailboat"],clues:[["on","cake",3],["step","sailboat","zoo",1],["step","train","sailboat",2],["step","sailboat","ball",2]],show:[3,2,1,0]},
  {wheel:"week",month:7,now:0,cards:["bike","tent","pizza","sailboat"],clues:[["on","sailboat",5],["step","bike","sailboat",1],["step","pizza","bike",1],["step","sailboat","tent",2],["step","pizza","sailboat",2]],show:[4,3,0,1,2]},
  {wheel:"week",month:12,now:6,cards:["pool","cinema","tent","train"],clues:[["on","cinema",2],["step","tent","cinema",1],["step","train","tent",2],["step","pool","train",2]],show:[3,1,2,0]},
  {wheel:"week",month:5,now:1,pin:{pizza:3},cards:["ball","train","book","zoo"],clues:[["step","train","pizza",1],["on","ball",4],["near","train","book"],["off","zoo",[5,6]],["step","zoo","book",1]],show:[1,2,0,4,3]},
  {wheel:"week",month:10,now:0,cards:["scooter","icecream","train","cinema"],clues:[["on","train",4],["step","train","icecream",1],["near","scooter","icecream"],["step","scooter","cinema",2]],show:[3,1,0,2]},
  {wheel:"week",month:3,now:6,pin:{cinema:4},cards:["zoo","pizza","pool","cake"],clues:[["step","pizza","cinema",1],["step","zoo","pizza",1],["step","cake","zoo",2],["near","pool","cake"],["in","pool",[5,6]],["step","zoo","cinema",2]],show:[3,0,1,4,2,5]},
  {wheel:"week",month:8,now:6,pin:{book:1},cards:["pool","tent","sailboat","cake"],clues:[["on","sailboat",6],["near","sailboat","pool"],["off","pool",[5,6]],["near","book","tent"],["step","tent","cake",1]],show:[2,3,4,1,0]},
  {wheel:"week",month:1,now:0,cards:["pool","bike","book","pizza"],clues:[["on","now",2],["step","book","now",1],["step","pool","book",1],["step","pizza","pool",1],["step","bike","pizza",1]],show:[3,2,1,4,0]},
  {wheel:"week",month:6,now:5,cards:["zoo","ball","pizza","pool"],clues:[["on","now",0],["step","now","ball",0],["step","pizza","now",1],["step","pool","pizza",2],["step","pool","zoo",1]],show:[1,3,2,0,4]},
  {wheel:"week",month:11,now:3,cards:["book","pizza","zoo","bike"],clues:[["on","now",0],["step","now","bike",1],["step","bike","book",1],["near","book","zoo"],["step","zoo","pizza",2]],show:[1,3,2,4,0]},
  {wheel:"week",month:4,now:5,cards:["ball","cinema","pizza","zoo"],clues:[["on","now",0],["step","ball","now",2],["step","pizza","ball",1],["step","cinema","pizza",2],["step","zoo","cinema",2]],show:[3,0,1,4,2]},
  {wheel:"week",month:9,now:2,cards:["cinema","scooter","sailboat","pool"],clues:[["on","now",0],["step","now","sailboat",1],["step","now","cinema",0],["step","now","pool",2],["near","scooter","cinema"]],show:[4,2,3,0,1]},
  {wheel:"week",month:2,now:3,cards:["book","icecream","cake","bike"],clues:[["on","now",5],["step","now","bike",1],["in","cake",[5,6]],["near","cake","book"],["step","icecream","cake",3]],show:[3,2,0,4,1]},
  {wheel:"week",month:7,now:3,cards:["cake","tent","pizza","pool"],clues:[["on","now",5],["step","now","cake",0],["step","tent","cake",2],["step","cake","pizza",3],["step","pizza","pool",3]],show:[3,1,0,4,2]},
  {wheel:"week",month:12,now:5,cards:["tent","bike","pizza","icecream"],clues:[["on","now",0],["step","now","pizza",0],["step","pizza","icecream",3],["step","tent","now",2],["step","tent","bike",3]],show:[1,0,3,2,4]},
  {wheel:"week",month:5,now:6,pin:{icecream:1},cards:["cake","scooter","sailboat","bike","book"],clues:[["step","icecream","book",1],["on","cake",6],["step","scooter","cake",1],["step","book","sailboat",1],["step","cake","bike",1],["step","scooter","bike",2]],show:[4,1,5,0,3,2]},
  {wheel:"week",month:10,now:1,pin:{bike:1},cards:["book","scooter","zoo","icecream","cake"],clues:[["step","book","bike",1],["on","zoo",4],["step","cake","scooter",2],["step","scooter","icecream",1]],show:[3,2,1,0]},
  {wheel:"week",month:3,now:0,pin:{pizza:1},cards:["tent","ball","train","sailboat","book"],clues:[["step","pizza","train",1],["step","train","ball",1],["step","ball","book",1],["step","tent","sailboat",2],["step","pizza","ball",2]],show:[2,3,4,0,1]},
  {wheel:"week",month:8,now:4,pin:{zoo:5},cards:["tent","icecream","sailboat","cake","pizza"],clues:[["on","tent",0],["step","tent","pizza",1],["near","tent","cake"],["near","zoo","icecream"],["step","sailboat","icecream",1]],show:[3,0,4,2,1]},
  {wheel:"week",month:1,now:6,cards:["cake","book","train","cinema","icecream"],clues:[["on","cake",6],["step","cake","cinema",2],["step","icecream","cinema",1],["step","train","icecream",2],["near","book","cinema"],["step","cake","icecream",1]],show:[1,5,3,2,4,0]},
  {wheel:"week",month:6,now:6,cards:["cake","pool","icecream","pizza","scooter"],clues:[["on","cake",0],["step","cake","pizza",1],["step","pizza","pool",1],["in","icecream",[5,6]],["step","scooter","icecream",1],["off","scooter",[5,6]]],show:[2,4,3,0,1,5]},
  {wheel:"week",month:11,now:1,cards:["bike","pool","book","cinema","cake"],clues:[["on","cake",2],["in","pool",[5,6]],["step","pool","book",1],["in","book",[5,6]],["step","bike","cinema",2],["step","book","bike",2]],show:[3,2,5,4,0,1]},
  {wheel:"week",month:4,now:4,cards:["cake","bike","pool","book","scooter"],clues:[["on","bike",0],["near","pool","bike"],["step","pool","book",2],["near","cake","pool"],["step","cake","scooter",2]],show:[4,3,1,2,0]},
  {wheel:"week",month:9,now:2,cards:["ball","icecream","zoo","cake","book"],clues:[["on","now",0],["step","now","book",1],["step","book","zoo",1],["step","zoo","cake",1],["step","zoo","icecream",2],["step","icecream","ball",2]],show:[5,1,4,0,2,3]},
  {wheel:"week",month:2,now:0,cards:["pool","sailboat","train","scooter","zoo"],clues:[["on","now",5],["step","now","zoo",0],["step","zoo","sailboat",2],["step","sailboat","scooter",2],["step","pool","train",1]],show:[2,0,4,3,1]},
  {wheel:"week",month:7,now:3,cards:["scooter","sailboat","book","train","zoo"],clues:[["on","now",6],["step","now","sailboat",0],["step","sailboat","zoo",2],["step","zoo","train",3],["step","scooter","book",1]],show:[3,0,2,1,4]},
  {wheel:"week",month:12,now:5,cards:["sailboat","tent","pool","train","pizza"],clues:[["on","now",3],["step","tent","now",1],["step","train","tent",1],["step","now","sailboat",2],["step","train","pizza",3],["near","pool","train"]],show:[2,3,4,1,5,0]},
  {wheel:"week",month:5,now:5,cards:["book","sailboat","scooter","pizza","cake"],clues:[["on","now",2],["step","now","cake",1],["step","cake","scooter",2],["step","cake","pizza",3],["near","pizza","book"],["near","book","sailboat"]],show:[3,1,2,4,0,5]},
  {wheel:"week",month:10,now:4,cards:["ball","tent","train","zoo","cinema"],clues:[["on","now",1],["step","now","train",2],["step","train","zoo",2],["step","ball","zoo",1],["step","tent","cinema",3]],show:[4,3,2,1,0]},
  {wheel:"week",month:3,now:0,cards:["tent","book","ball","train","pizza"],clues:[["on","now",5],["step","now","pizza",0],["step","pizza","ball",2],["step","ball","train",2],["near","train","tent"],["step","tent","book",2]],show:[2,5,0,3,4,1]},
  {wheel:"week",month:8,now:2,cards:["icecream","bike","scooter","zoo","train"],clues:[["on","now",0],["step","now","scooter",1],["step","train","now",1],["step","train","bike",3],["step","zoo","icecream",1],["near","icecream","train"]],show:[5,1,3,4,2,0]},
  {wheel:"day",look:"clock",at:[1,4,7,10,13,16,19,22],now:3,cards:["soup@13","toast@7"]},
  {wheel:"day",look:"clock",at:[2,7,9,12,14,17,19,21],now:3,cards:["bath@19","school@9","toast@7"]},
  {wheel:"day",look:"clock",at:[0,3,6,8,12,15,18,20],now:4,cards:["sleep@20","kite@15","wake@6"]},
  {wheel:"day",look:"clock",at:[1,3,5,8,10,13,17,20,22],now:4,cards:["swings@17","owl@22","rooster@5","soup@13"]},
  {wheel:"day",look:"clock",at:[0,2,6,9,12,14,18,21],now:5,cards:["bath@18","sleep@21","soup@14","school@9"]},
  {wheel:"day",look:"clock",at:[1.5,4,7.5,10.5,13.5,16.5,19.5,22],now:3,cards:["soup@13.5","toast@7.5","bath@19.5"]},
  {wheel:"day",look:"clock",at:[0,3.5,6.5,8.5,11,15.5,18.5,20.5],now:6,cards:["kite@15.5","sleep@20.5","wake@6.5","school@8.5"]},
  {wheel:"day",look:"clock",at:[2.5,5,7,9.5,12,14.5,17,19,21.5],now:4,cards:["bath@19","school@9.5","owl@21.5","swings@14.5"]},
  {wheel:"day",look:"clock",at:[0.5,3,5.5,7.5,10,12.5,15,17.5,20,22],now:0,cards:["soup@12.5","rooster@5.5","owl@0.5","kite@17.5"]},
  {wheel:"day",look:"clock",at:[1.5,4.5,6.5,9,11.5,13.5,16.5,18.5,21],now:7,cards:["bath@18.5","wake@6.5","soup@13.5","sleep@1.5","swings@16.5"]},
  {wheel:"day",look:"clock",at:[1,3.5,5.5,7.5,9.5,13,15.5,17.5,19.5,21.5],now:3,cards:["bath@19.5","toast@7.5","owl@21.5","kite@15.5","school@9.5"]},
  {wheel:"day",look:"clock",at:[2.5,5.5,8,10.5,12.5,14.5,17.5,20,22.5],now:8,cards:["sleep@20","kite@14.5","owl@22.5","soup@12.5","rooster@5.5"]},
  {wheel:"week",month:5,now:3,practice:true,cards:["scooter"],clues:[["step","now","scooter",0]]},
  {wheel:"week",month:6,now:1,pin:{pizza:4},cards:["bike"],clues:[["step","now","pizza",0],["step","now","bike",1]]}
];
