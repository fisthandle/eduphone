// Gatunki: litera, talerze (ile porcji potrzebuje) i dieta. Kolejność liter to kolejność rysunków w okazy.webp i kart na półce.
const SHEET = "flgoat.BCSMHWPFTJULENAj";
const EATS = {
  B:"f", C:"l", S:"lg", M:"goz", H:"gt", W:"oz", P:"a",
  F:"SCB", T:"C", J:"SC", U:"M", L:"MH", E:"P", N:"FM", A:"FP", j:""
};
const HUNTERS = "FTJULENA", BIG = "NA", WINTER = "zt";
const plates = kind => HUNTERS.includes(kind) ? 2 : EATS[kind] ? 1 : 0;
const portions = kind => kind==="z" ? 4 : kind in EATS ? 1 : 2;

// Plansza: „id gospodarze|wolne miejsca|półka|już stoi”. „!” przy karcie: nie ma jej w żadnym rozwiązaniu, pokazuje ją druga podpowiedź.
// „-” przed kartą: tego gatunku dziś brakuje. „*” przy id: rozgrzewka bez oceny, gospodarze sami pokazują, na co mają ochotę.
// Trasa idzie w kolejności wierszy, a zapis pamięta id. Rozdział zaczyna się od jednej nowości na małej planszy.
const CHAPTERS = [
  {icon:"H", rows:[
    "1* H|1|f!g", "3* MW|1|fg!o", "2* BC|2|flo!", "111* BHM|2|fgl!o"
  ]},
  {icon:"F", rows:[
    "112* F|3|lf!C|CC", "113* F|3|lCW!|Cl", "114* FC|2|lCg!", "115* F|3|gSo!", "4* F|3|f!lCM",
    "5 FSM|3|gB!SM", "7 FB|3|fgC!SW", "6 FCM|3|f!loCMH", "17 FBH|3|flgBC!M", "12 FCW|3|lg!oBCWF",
    "8 FM|4|loB!CSM", "9 FMH|4|lgo!SHW", "10 FHW|5|lgoB!CM"
  ]},
  {icon:"U", rows:[
    "14 LB|4|fgo!BH", "11 UB|4|fl!gSMT", "13 NB|4|foSMHF!", "16 JHW|5|lgoCT!J", "15 TBS|5|flCS!T",
    "19 LBS|5|flgoB!MH", "18 NCS|4|lgoS!MFN", "24 FWW|4|goBC!SF", "29 FBW|4|fgoC!SWF", "20 USH|4|fl!goMHU",
    "21 TSM|4|lgo!BCST", "23 NC|4|lgBCMF!J", "25 USW|4|l!goMHWU", "22 JBH|5|fgC!SHJ", "26 LBW|5|foBMH!W",
    "27 JMH|4|goC!SMHJ"
  ]},
  {icon:"N", rows:[
    "116* NFFCC|4|lCg!|Cl", "117 NFFB|6|lfo!CS|Cl", "40 FNW|5|lgoCMWF!", "30 N|8|lgB!CSF", "32 FN|7|go!SFUN",
    "28 NSW|8|goC!SWF"
  ]},
  {icon:"L", rows:[
    "31 TUM|5|f!lgCMTU", "33 FLH|5|gC!SHWL", "34 JLS|5|lgoSMU!", "35 TL|6|lgoCMHL!", "36 TUB|7|flgoB!CM",
    "37 TNM|8|loCFT!N", "38 FFS|5|gC!SFT", "39 UUB|7|fgoB!MU", "41 JJB|7|flgB!CSW", "42 LLM|5|oMH!JL",
    "43 FFW|7|goC!SW", "44 TTS|7|lgCS!FTU", "45 NNM|5|fgSMF!UN", "46 ULW|7|foCMH!WU", "47 UNS|7|lgSMF!U",
    "48 JJM|7|gC!SMJN", "49 JN|6|fgoSMF!J", "50 LLB|7|foMH!JL", "51 FFB|5|fgoBC!SF", "52 NNS|7|gCSMF!J",
    "53 NNW|7|lgoCMF!N", "54 JUB|7|fgoC!SMU", "55 LLS|7|loBCSMH!"
  ]},
  {icon:"P", scene:"staw", rows:[
    "118* PP|1|al!g", "119* E|3|aPS!|P", "59 AP|2|lgaCSPF!", "56 ES|4|lgaS!PEA", "57 EFS|5|gaC!SMPF",
    "58 FNM|4|gC!SMFEN", "60 AFM|6|lgaCSM!P", "61 ENM|8|lgaCPFE!", "62 EF|6|gaC!SMPA", "63 EN|6|lgaMPF!",
    "64 FNP|8|lgaSP!FN", "65 AF|5|lgaCSPF!", "66 AEFP|7|laCSPF!", "67 EFM|7|gaC!SMPF", "68 AAP|5|lgaCPF!A",
    "69 ENP|5|lgaSMPF!", "70 AM|9|lgSP!FA", "71 AFP|4|gaC!SPFA", "72 AES|7|laCPF!EA", "73 AEF|8|gaC!SPFE",
    "74 AS|7|lgCMP!FE", "75 AAM|7|lgaPF!NA"
  ]},
  {icon:"j", scene:"zima", cue:"winter", rows:[
    "120* HH|1|tz!M", "121* MMW|1|zt!H", "122* Hj|1|tz!W", "76 LHj|2|tzM!HWUL", "81 LMWj|2|tzMH!WUL-N",
    "80 LLHHH|3|tzM!HUL", "77 UHHj|4|tzMH!W-N", "79 LUMM|4|tzHW!UL", "84 LWWWW|4|tzMHW!U", "78 LLMWj|6|tzHW!",
    "82 UUMHW|6|tzMH!UL", "83 LLH|5|tM!HUL", "85 LUMW|5|zMH!WUL-N", "86 LLHHW|4|tzMH!WU", "87 LUWWH|5|tzMHU!L",
    "88 LLLHH|6|tzMH!WU", "89 LLHHj|4|tM!HUL-N", "90 LLUHj|7|tzMHW!L"
  ]},
  {icon:"g", scene:"susza", cue:"lack", rows:[
    "123* MM|1|-gof!", "91 UUM|5|l!g-oBMU|MMM", "94 NNM|5|l!-goSMHLN|MMM", "97 UUS|7|lg-oB!SMJU|lMMMM", "106 NNS|7|fl-goSMF!|MMMM",
    "100 FNS|6|gC!S-MFNA|ggS", "103 AM|9|lg-CSMP!FE|llgFF"
  ]},
  {icon:"f", scene:"susza", cue:"swap", rows:[
    "124* S|1|-lgf!|f", "125* HB|2|-lfgo!|fo", "126* F|3|lCg!|Cll", "101 AFS|4|-lgaC!SPFE|aCP", "99 LS|4|l-goSMH!TL|MH",
    "92 LB|4|fgo!B-MHUL|fo", "93 FTC|5|lg!C-SFTJ|lgC", "104 NH|9|lgC-SH!FJN|lggCFF", "107 FN|7|goC!S-MFJN|goSS", "98 JW|4|-lgoC!SMWN|oCC",
    "102 FH|4|f-lgoBC!M|gCC", "105 JU|6|-lgoC!SMFJ|oCCMM", "110 LUW|7|-goSMH!WUL|oMMHH", "95 NC|7|lo!S-MFJ|lo", "96 A|8|la!SM-PFA|a",
    "108 AS|7|l-aCSMP!FA|lPP", "109 FJS|5|-lgoC!SFJ|CCC"
  ]}
];
// Jak wysoko odrywają się od ziemi w drodze po jedzenie: ptaki i motyl lecą, żaba, zając i wiewiórka skaczą.
const HOP = {B:.5, T:.55, U:.45, N:.4, A:.4, F:.45, H:.35, W:.3, S:0, C:0, P:.04, E:.04};
const VOICES = {U:"puszczyk.m4a", F:"zaba.m4a", T:"sikorka.m4a", N:"bocian.m4a", L:"lis.m4a"};
