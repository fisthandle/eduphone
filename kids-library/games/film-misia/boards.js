"use strict";
// Plansza: numer | historia | co już się stało | kadry w jednej z dobrych kolejności | kadr z innego filmu | ułożenie na półce.
// Średnik rozdziela dwa filmy. Kropka oznacza kadr przyklejony do taśmy. Numer planszy nigdy się nie zmienia,
// a kolejność trasy podają rozdziały, więc nowa plansza dostaje numer większy od wszystkich użytych.
const CHAPTERS = [[
  "1|snowman||roll mid head||1 2 0",
  "2|cake|flour eggs|mix tin bake||0 2 1",
  "3|night|paste pyjamas|brush rinse bed||1 0 2",
  "4|snowman|roll mid head face|hat sun hare||1 2 0",
  "5|seed|pot soil seed|water sprout bloom||0 2 1",
  "6|kite|sticks paper tail string|fly tree rescue||2 0 1",
  "7|butterfly|egg hatch eat pupa|emerge dry fly||1 2 0",
  "8|seed||pot soil seed||1 0 2",
  "9|cake|flour eggs mix tin|bake cream share||0 2 1",
  "10|butterfly|egg|hatch eat pupa||1 2 0",
  "11|band||donkey dog cat||2 0 1",
  "12|snow|trousers socks boots|sweater jacket mittens||0 2 1"
],[
  "77|seed||pot soil seed|snowman:hat|1 3 0 2",
  "78|butterfly|egg hatch|eat pupa emerge|snow:hat|2 0 1 3",
  "79|cake|flour eggs mix|tin bake cream|band:rooster|3 1 2 0",
  "13|snowman|roll mid head|face hat sun hare|kite:tree|2 1 3 4 0",
  "14|night|paste brush|rinse pyjamas bed book|snow:sweater|2 0 4 1 3",
  "15|snow|trousers socks sweater boots|jacket hat mittens out|night:pyjamas|4 2 0 3 1",
  "16|seed||pot soil seed water|snowman:face|0 2 1 3 4",
  "17|cake||flour eggs mix tin|snow:socks|2 0 1 4 3",
  "18|snow|trousers socks|sweater boots jacket mittens|seed:water|1 4 3 2 0",
  "19|seed|pot soil|seed water sprout bloom|butterfly:hatch|3 1 4 2 0",
  "20|kite|sticks paper|tail string fly tree|snowman:hare|0 3 2 1 4",
  "21|snow|sweater jacket hat mittens|trousers socks boots out|cake:mix|0 3 4 2 1",
  "22|night|pyjamas|paste brush rinse bed|kite:fly|1 4 2 0 3",
  "23|butterfly||egg hatch eat pupa|night:brush|4 2 1 0 3",
  "24|snowman||roll mid head hat|band:feast|3 1 0 2 4",
  "25|cake|flour|eggs mix tin bake|butterfly:fly|4 1 3 2 0",
  "26|night|paste brush rinse|pyjamas bed book lamp|band:sing|0 2 1 4 3",
  "27|snowman|roll|mid head face sun|cake:bake|2 0 4 3 1",
  "28|kite|sticks paper tail|string fly tree rescue|butterfly:egg|1 4 0 3 2",
  "29|butterfly|egg hatch eat|pupa emerge dry fly|seed:bee|4 3 1 0 2",
  "30|seed|pot soil seed water|sprout bloom bee harvest|cake:cream|0 4 1 3 2",
  "31|band||donkey dog cat rooster|snowman:sun|2 0 3 1 4",
  "32|butterfly|egg hatch|eat pupa emerge dry|kite:paper|3 2 1 4 0",
  "33|cake|flour eggs mix|tin bake cream share|seed:soil|2 1 0 3 4",
  "34|band|donkey dog cat|rooster sing run feast|night:book|4 1 3 0 2"
],[
  "35|snow|trousers socks|sweater boots jacket hat mittens||1 4 2 0 3",
  "36|kite||sticks paper tail string fly||3 4 0 2 1",
  "37|night||paste brush rinse pyjamas bed||3 1 4 0 2",
  "38|snow|sweater jacket hat|trousers socks boots mittens out||4 1 3 2 0",
  "39|cake||flour eggs mix tin bake||3 0 4 2 1",
  "40|snowman|roll mid|head face hat sun hare||2 3 0 4 1",
  "41|snow|trousers socks|sweater boots jacket hat mittens out||1 3 2 0 5 4",
  "42|seed|pot|soil seed water sprout bloom||1 0 3 2 4",
  "43|snowman|roll|mid head face hat sun||0 2 1 4 3",
  "44|butterfly||egg hatch eat pupa emerge||2 1 0 4 3",
  "45|band||donkey dog cat rooster sing||1 4 3 2 0",
  "46|seed|pot soil seed|water sprout bloom bee harvest||0 3 2 4 1",
  "47|kite|sticks|paper tail string fly tree rescue||3 1 2 5 0 4",
  "48|snowman||roll mid head face sun hare||0 4 2 5 1 3",
  "49|night|pyjamas|paste brush rinse bed book lamp||5 1 3 2 4 0",
  "50|cake|eggs|flour mix tin bake cream share||0 4 2 1 3 5",
  "51|band|donkey|dog cat rooster sing run feast||4 0 2 5 3 1",
  "52|butterfly|egg|hatch eat pupa emerge dry fly||5 1 0 4 3 2"
],[
  "53|snowman;cake|roll;flour|mid head face;eggs mix tin||2 1 3 5 0 4",
  "54|kite;night||sticks paper tail;paste brush rinse||3 2 4 0 5 1",
  "55|snow;snowman|trousers sweater jacket hat mittens;roll mid|socks boots out;head hat sun||1 4 0 3 2 5",
  "56|cake;butterfly|flour eggs mix;|tin bake cream;egg hatch eat||2 0 4 3 1 5",
  "57|night;band|paste brush rinse pyjamas;donkey dog cat|bed book lamp;rooster sing run||3 0 4 2 1 5",
  "58|snowman;kite|roll mid head;sticks string|face sun hare;paper tail fly||5 3 1 4 0 2",
  "59|seed;cake|pot soil seed water;eggs|sprout bloom bee;flour mix tin||0 4 1 5 3 2",
  "60|night;snow|paste brush rinse;trousers socks sweater boots hat|pyjamas bed book;jacket mittens out||1 4 0 2 5 3",
  "61|butterfly;seed|egg hatch;pot soil seed water sprout|eat pupa emerge;bloom bee harvest||5 1 4 3 2 0",
  "62|band;snow|donkey dog cat rooster;trousers socks|sing run feast;sweater jacket mittens||1 4 2 0 3 5",
  "63|kite;butterfly|sticks paper tail;egg hatch eat|string fly tree;pupa emerge dry||4 2 1 5 3 0",
  "64|band;seed|donkey;|dog cat rooster;pot soil water||0 5 4 1 3 2"
],[
  "65|night||.paste brush rinse pyjamas .bed .book|night:lamp|2 3 1 0",
  "66|snowman||.roll mid head .face .sun|snowman:hare|2 0 1",
  "67|kite|sticks|.paper tail string .fly .tree|kite:rescue snowman:hare|2 1 0 3",
  "68|cake||.flour eggs mix .tin .bake|cake:cream|1 2 0",
  "69|seed|pot soil seed water|.sprout bloom bee .harvest|seed:water|2 0 1",
  "70|night||.paste brush rinse .pyjamas .bed|night:book night:lamp|2 0 3 1",
  "71|butterfly|egg hatch|.eat pupa emerge .dry .fly|butterfly:hatch|0 2 1",
  "72|band||.donkey dog .cat rooster .sing|band:run band:feast|1 3 0 2",
  "73|seed||.pot soil seed water .sprout .bloom|seed:bee|0 2 3 1",
  "74|cake|flour|.eggs mix .tin bake .cream|cake:share cake:flour|0 3 1 2",
  "75|band||.donkey dog cat rooster .sing .run|band:feast|2 0 3 1",
  "76|butterfly||.egg hatch eat pupa .emerge .dry|butterfly:fly|3 1 2 0"
]];

const words = text => text ? text.split(" ") : [];
const BOARDS = CHAPTERS.flatMap((rows,chapter) => rows.map(row => {
  const [id,stories,before,frames,extra,shelf] = row.split("|");
  const films = stories.split(";").map((story,i) => ({
    story, before:words(before.split(";")[i]),
    frames:words(frames.split(";")[i]).map(name => ({story,id:name.replace(".",""),fixed:name[0]==="."}))
  }));
  const loose = films.flatMap(film => film.frames.filter(f => !f.fixed));
  for (const name of words(extra)) { const [story,act] = name.split(":"); loose.push({story,id:act}); }
  return {id:+id,chapter,films,cards:words(shelf).map(i => loose[i]),slots:loose.length-words(extra).length};
}));
