"use strict";
/* Domy: pokoje od góry i od lewej z meblami, potem przejścia: "0-1" drzwi albo drabina, "0x1" drzwi na klucz, "0~1" okno. */
const HOUSES = {
  a:"kitchen:stove,fridge salon:clock,drawers 0-1",
  b:"bedroom:bed,wardrobe kitchen:fridge,stove 0-1",
  c:"salon:drawers,clock bedroom:wardrobe,bed 0-1",
  d:"attic:chest,basket kitchen:stove salon:clock,drawers 0-1 1-2",
  e:"attic:basket,chest bedroom:bed,wardrobe kitchen:fridge 0-2 1-2",
  f:"attic:chest,basket kitchen:fridge bedroom:wardrobe 0-1 0-2",
  g:"bedroom:wardrobe,bed kitchen:stove salon:clock 0-1 0-2 1-2",
  h:"bedroom:wardrobe attic:chest kitchen:fridge salon:clock 0-1 0-2 1-3 2-3",
  i:"bedroom:bed attic:basket kitchen:stove salon:drawers 0-1 1-3 2-3",
  j:"attic:chest bedroom:wardrobe salon:drawers kitchen:stove 0-2 1-3 2-3",
  k:"attic:chest,basket kitchen:fridge salon:clock 0-1 0-2 1~2",
  l:"attic:basket,chest bedroom:bed kitchen:stove 0-1 0-2 1x2",
  m:"bedroom:wardrobe attic:chest kitchen:fridge salon:drawers 0-2 1-3 2-3 0~1",
  n:"bedroom:bed attic:basket kitchen:stove salon:clock 0-1 0-2 1-3 2x3",
  o:"bedroom:wardrobe attic:chest salon:clock kitchen:fridge 0-2 1-3 0~1 2x3",
  p:"attic:basket bedroom:bed kitchen:stove salon:drawers 0-1 0-2 1-3 2~3"
};
/* Rozdziały po kolei, opis wiersza jest przy setUp. Numer planszy jest stały: nowe dopisuj z nowym numerem. */
const CHAPTERS = [
  // Ma nie widzieć
  ["1 a o 00 . -? 3", "2 b t 01 . 11 3", "3 c z 00 . 2? 3",
   "4 a o 01 . 2? 4", "5 b o 00 h0 1? 4", "6 c t 00 h1 22 5",
   "7 a z 01 h0 33 4", "8 b o 00 h0,k01 3? 5", "9 c t 00 h1,b1 0? 5",
   "10 a o 00 h1,k01 1? 5"],
  // Szuka w starym miejscu
  ["11 d o 11 h2 12 5", "12 c t 11 . 23 5", "13 e z 02 h0,b2 44 5",
   "14 b t 01 . 10 6", "15 g t 11 h2,k02 0? 5", "16 f t 00 h0,k02 30 6",
   "17 c o 01 . 23 6", "18 d t 20 h4,b1 11 6", "19 e o 11 h2 42 6",
   "20 c o 00 h1,k01 0? 5", "21 a o 11 h3 32 6", "22 e t 01 . 01 7",
   "23 f o 01 h1,b1 2? 6", "24 g t 11 h2,b2 12 6", "25 d o 22 h4,k01 43 7",
   "26 b o 11 h2,b0 00 6", "27 f o 02 . 30 7", "28 g t 00 h1,b1 21 6",
   "29 e o 10 h2,b2 0? 7", "30 d t 21 h3 43 7"],
  // Dwoje: każde ma myśleć co innego
  ["31 a oz 000 . 00? 3", "32 f tz 111 h2 2?2 4", "33 b zo 101 h3 33? 5",
   "34 h zt 221 h2,k03 1?1 5", "35 d ot 222 h3,k01 43? 4", "36 c to 000 . 010 5",
   "37 i oz 221 h2 2?2 6", "38 e zt 111 h2 3?2 5", "39 j zo 221 h2,k00 222 4",
   "40 g to 222 h3,k01 113 6", "41 h ot 010 h0,k12 3?? 5", "42 d tz 000 h1,k11 01? 6",
   "43 b oz 101 h2,k10 22? 6", "44 h to 003 h0,k01 303 5", "45 e zo 020 . 001 6",
   "46 j zt 101 h1 11? 6", "47 g ot 000 h1 2?1 5", "48 i to 020 h0,k11 000 5",
   "49 c zo 100 . 223 7", "50 h zt 303 h3,k11 0?3 5", "51 d ot 221 . 433 7",
   "52 g to 001 h0 303 5", "53 a zo 000 h1 1?0 7", "54 f to 222 h3,b0 3?? 5",
   "55 i ot 313 h3 003 7"],
  // Okno, klucz i liścik
  ["56 k o 01 . 3? 4", "57 m t 01 h0 0? 4", "58 p t 32 h3 13 5",
   "59 k ot 102 h2 22? 5", "60 m to 012 . 0?0 4", "61 p zo 322 h3 1?3 5",
   "62 k tz 210 h3,b0 3?3 6", "63 l t 02 . 22 4n", "64 n zt 322 . 33? 4n",
   "65 l ot 012 . 2?2 4n", "66 l tz 022 h0 101 5n", "67 n oz 030 h0,b2 00? 6n",
   "68 l to 011 h1 01? 5n", "69 o zo 303 . 33? 5n", "70 p zt 332 h3 113 6",
   "71 n ot 033 h0 2?2 5n", "72 m to 231 h2 020 5n", "73 o oz 100 . 333 6n",
   "74 k tz 002 h0,k01 20? 7n", "75 o zo 123 h1 33? 6n"],
  // Troje
  ["76 h zto 1110 . 3?3? 4", "77 j otz 3213 h3,k21 1?11 4", "78 i toz 0031 h0 0??0 5",
   "79 d otz 2222 h4 3?43 5", "80 e zot 0000 h1,k02 00?0 5", "81 h tzo 2112 h2,k20 1112 5",
   "82 f zto 1001 h2 222? 6", "83 g ozt 0200 h1 33?1 5", "84 e zot 1121 . 2223 6",
   "85 f zot 0000 h1,k21 0?10 6", "86 h zot 2322 h2,k23 1??? 4", "87 d otz 0000 h1 01?? 5",
   "88 i zto 0110 h0,b1 000? 6", "89 g tzo 0220 h0 2?20 5", "90 d tzo 2222 h4,k21 34?4 4",
   "91 f ozt 0111 . 1?10 6", "92 h zot 1321 h1,k20 2221 5", "93 j tzo 0030 h0 0?0? 6",
   "94 e zto 2222 h4 2?44 5", "95 g otz 2212 h3 1311 6", "96 i toz 0020 h0,k21 0??? 5",
   "97 d tzo 0020 h0 1?10 6", "98 j toz 3330 . 233? 6", "99 e otz 0000 h1,b2 010? 5",
   "100 f zot 0220 h1,k22 33?1 6"],
  // Co Tomek myśli o Oli
  ["101 f to 222 h3,k00 3-?3 4", "102 e to 211 . 2-2? 4", "103 d to 222 h4 4-?4 5",
   "104 a to 000 h0,k01 1-?0 4", "105 i to 000 h0,k01 0-0? 5", "106 h to 020 h0,k11 3-0? 5",
   "107 e to 111 . 2-?2 6", "108 d to 000 . 0-01 5", "109 g to 222 h3,k11 1-?3 5",
   "110 a to 000 h0,k01 3-3? 6", "111 h to 303 h3,k11 0-3? 5", "112 e to 121 . 2-23 6",
   "113 d to 222 . 4-?3 6", "114 f to 222 h3,k10 3-?3 5", "115 a to 111 . 2-3? 6",
   "116 i to 333 h3 0-0? 6", "117 g to 000 h1,k01 1-01 5", "118 e to 112 . 3-32 5",
   "119 h to 222 h2,b0 1-?2 6", "120 f to 012 . 0-01 6"]
];
