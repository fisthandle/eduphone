"use strict";

// W każdym rozdziale pierwsza liczba opisuje obroty potrzebne poszczególnym warstwom.
// Przed listą szybek podajemy ich numery we wzorze, od spodu. Np. 31 to słońce, potem woda.
// Kolejność w pudełku nie zmienia się po powrocie. Rozwiązanie sprawdzamy na obrazie.
const ALBUM = [
  ["00", [
    "31 lake balloon sun", "31 sand rocket birds",
    "23 sun balloon meadow", "13 moon butterfly lake",
    "21 bubbles fish sail", "23 rain cloud rainbow",
    "13 kite sun cliff", "23 moon dawn hills"
  ]],
  ["00", [
    "21 peaks sun balloon", "23 rocket lake sail",
    "13 peaks hills cloud", "21 planet stars moon",
    "23 stars cliff moon", "21 weed fish kite",
    "13 trees cliff house", "23 planet rain balloon"
  ]],
  ["00", [
    "21 lake dawn sun sand", "14 rocket balloon stars planet",
    "24 sun moon trees cliff", "14 rainbow meadow kite hills",
    "21 flower butterfly stars trees", "34 birds sun stars rocket",
    "31 lake fish boat cloud", "23 rain city cloud peaks"
  ]],
  ["000", [
    "314 sail birds moon lake", "234 cloud sun peaks hills",
    "314 balloon cliff stars sand", "142 rainbow flower birds meadow",
    "231 lake dawn boat cloud", "213 trees moon meadow rocket",
    "341 cloud city stars rocket", "142 fish bubbles flower coral"
  ]],
  ["000", [
    "521 fence house puff balloon peaks", "413 rocket moon stars planet birds",
    "531 sail boat city cloud sun", "451 lake birds boat cliff lighthouse",
    "542 house trees sun cloud rainbow", "153 star kite city moon rocket",
    "342 cliff hills dawn city cloud", "513 butterfly trees meadow hills flower"
  ]],
  ["01", [
    "23 sun stars moon", "31 kite boat peaks",
    "23 balloon cloud birds", "32 fish lake puff",
    "12 cliff balloon sun", "31 weed trees sand",
    "13 birds boat sail", "32 rocket fish coral"
  ]],
  ["001", [
    "143 sun house lake cliff", "421 city cloud rainbow moon",
    "413 planet balloon rocket moon", "134 rainbow butterfly peaks flower",
    "214 lighthouse cloud trees boat", "241 hills cliff puff trees",
    "412 sand fish sun coral", "214 city rain cliff sail"
  ]],
  ["010", [
    "431 lake balloon peaks dawn", "231 cloud sun rainbow trees",
    "432 trees hills cliff stars", "243 house puff lake lighthouse",
    "423 flower meadow butterfly puff", "312 weed fish bubbles kite",
    "213 boat sun sail balloon", "432 lake meadow trees rain"
  ]],
  ["101", [
    "241 kite birds house cliff sun", "135 sun cloud balloon hills sand",
    "215 city dawn peaks planet rocket", "251 butterfly flower trees cloud hills",
    "354 trees puff moon boat cliff", "341 house balloon peaks meadow sun",
    "534 rocket stars sand weed fish", "514 hills cliff stars lighthouse rainbow"
  ]],
  ["0010", [
    "1523 sun peaks meadow puff cloud", "2314 boat dawn city lake cloud",
    "2514 house sun birds hills cliff", "4523 cloud flower fence rainbow hills",
    "5312 trees meadow peaks lighthouse rain", "3512 rocket city moon birds planet",
    "5341 lake balloon city sail puff", "4125 meadow flower rocket cloud fence"
  ]],
  ["0101", [
    "4231 lake cliff lighthouse rain city balloon", "6143 peaks sun fence house rain moon",
    "1324 stars trees balloon meadow cloud cliff", "3164 cloud trees rainbow butterfly flower hills",
    "3215 sail lighthouse dawn boat lake fish", "5132 city meadow rocket rain cloud puff",
    "5342 stars weed coral sand fish cloud", "3152 rain meadow cliff city house balloon"
  ]],
  ["1020", [
    "6235 cloud cliff kite balloon hills birds", "2643 stars moon cliff rocket planet star",
    "6421 fence meadow house trees puff dawn", "4561 lake sun trees moon cliff boat",
    "1625 puff flower balloon trees butterfly hills", "1562 rain sail house stars city lake",
    "2351 butterfly rainbow meadow birds flower sun", "5142 peaks fence star trees cloud balloon"
  ]]
];

const PICTURES = ALBUM.flatMap(([turns, scenes], chapter) => scenes.map(description => {
  const [order,...names] = description.split(" ");
  const scene = Array.from(order, n => names[Number(n)-1]);
  const cards = names.map(name => ({
    name, turn: (4-Number(turns[scene.indexOf(name)] || 0))%4
  }));
  return {scene, cards, chapter, rotate: /[12]/.test(turns)};
}));
