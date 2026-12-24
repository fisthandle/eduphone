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
// „-” przed kartą: tego gatunku dziś brakuje.
const CHAPTERS = [
  {icon:"H", rows:[
    "1 H|1|f!g", "2 BC|2|flo!", "3 MW|1|fg!o", "4 F|3|f!lCM", "5 FSM|3|gB!SM",
    "6 FCM|3|f!loCMH", "7 FB|3|fgC!SW", "8 FM|4|loB!CSM", "9 FMH|4|lgo!SHW", "10 FHW|5|lgoB!CM"
  ]},
  {icon:"U", rows:[
    "11 UB|4|fl!gSMT", "12 FCW|3|lg!oBCWF", "13 NB|4|foSMHF!", "14 LB|4|fgo!BH", "15 TBS|5|flCS!T",
    "16 JHW|5|lgoCT!J", "17 FBH|3|flgBC!M", "18 NCS|4|lgoS!MFN", "19 LBS|5|flgoB!MH", "20 USH|4|fl!goMHU",
    "21 TSM|4|lgo!BCST", "22 JBH|5|fgC!SHJ", "23 NC|4|lgBCMF!J", "24 FWW|4|goBC!SF", "25 USW|4|l!goMHWU",
    "26 LBW|5|foBMH!W", "27 JMH|4|goC!SMHJ", "28 NSW|8|goC!SWF", "29 FBW|4|fgoC!SWF", "30 N|8|lgB!CSF"
  ]},
  {icon:"L", rows:[
    "31 TUM|5|f!lgCMTU", "32 FN|7|go!SFUN", "33 FLH|5|gC!SHWL", "34 JLS|5|lgoSMU!", "35 TL|6|lgoCMHL!",
    "36 TUB|7|flgoB!CM", "37 TNM|8|loCFT!N", "38 FFS|5|gC!SFT", "39 UUB|7|fgoB!MU", "40 FNW|5|lgoCMWF!",
    "41 JJB|7|flgB!CSW", "42 LLM|5|oMH!JL", "43 FFW|7|goC!SW", "44 TTS|7|lgCS!FTU", "45 NNM|5|fgSMF!UN",
    "46 ULW|7|foCMH!WU", "47 UNS|7|lgSMF!U", "48 JJM|7|gC!SMJN", "49 JN|6|fgoSMF!J", "50 LLB|7|foMH!JL",
    "51 FFB|5|fgoBC!SF", "52 NNS|7|gCSMF!J", "53 NNW|7|lgoCMF!N", "54 JUB|7|fgoC!SMU", "55 LLS|7|loBCSMH!"
  ]},
  {icon:"P", scene:"staw", rows:[
    "56 ES|4|lgaS!PEA", "57 EFS|5|gaC!SMPF", "58 FNM|4|gC!SMFEN", "59 AP|2|lgaCSPF!", "60 AFM|6|lgaCSM!P",
    "61 ENM|8|lgaCPFE!", "62 EF|6|gaC!SMPA", "63 EN|6|lgaMPF!", "64 FNP|8|lgaSP!FN", "65 AF|5|lgaCSPF!",
    "66 AEFP|7|laCSPF!", "67 EFM|7|gaC!SMPF", "68 AAP|5|lgaCPF!A", "69 ENP|5|lgaSMPF!", "70 AM|9|lgSP!FA",
    "71 AFP|4|gaC!SPFA", "72 AES|7|laCPF!EA", "73 AEF|8|gaC!SPFE", "74 AS|7|lgCMP!FE", "75 AAM|7|lgaPF!NA"
  ]},
  {icon:"j", scene:"zima", cue:"winter", rows:[
    "76 LHj|2|tzM!HWUL", "77 UHHj|4|tzMH!W-N", "78 LLMWj|6|tzHW!", "79 LUMM|4|tzHW!UL", "80 LLHHH|3|tzM!HUL",
    "81 LMWj|2|tzMH!WUL-N", "82 UUMHW|6|tzMH!UL", "83 LLH|5|tM!HUL", "84 LWWWW|4|tzMHW!U", "85 LUMW|5|zMH!WUL-N",
    "86 LLHHW|4|tzMH!WU", "87 LUWWH|5|tzMHU!L", "88 LLLHH|6|tzMH!WU", "89 LLHHj|4|tM!HUL-N", "90 LLUHj|7|tzMHW!L"
  ]},
  {icon:"g", scene:"susza", cue:"lack", rows:[
    "91 UUM|5|l!g-oBMU|MMM", "92 LB|4|fgo!B-MHUL|fo", "93 FTC|5|lg!C-SFTJ|lgC", "94 NNM|5|l!-goSMHLN|MMM", "95 NC|7|lo!S-MFJ|lo",
    "96 A|8|la!SM-PFA|a", "97 UUS|7|lg-oB!SMJU|lMMMM", "98 JW|4|-lgoC!SMWN|oCC", "99 LS|4|l-goSMH!TL|MH", "100 FNS|6|gC!S-MFNA|ggS",
    "101 AFS|4|-lgaC!SPFE|aCP", "102 FH|4|f-lgoBC!M|gCC", "103 AM|9|lg-CSMP!FE|llgFF", "104 NH|9|lgC-SH!FJN|lggCFF", "105 JU|6|-lgoC!SMFJ|oCCMM",
    "106 NNS|7|fl-goSMF!|MMMM", "107 FN|7|goC!S-MFJN|goSS", "108 AS|7|l-aCSMP!FA|lPP", "109 FJS|5|-lgoC!SFJ|CCC", "110 LUW|7|-goSMH!WUL|oMMHH"
  ]}
];
// Jak wysoko odrywają się od ziemi w drodze po jedzenie: ptaki i motyl lecą, żaba, zając i wiewiórka skaczą.
const HOP = {B:.5, T:.55, U:.45, N:.4, A:.4, F:.45, H:.35, W:.3, S:0, C:0, P:.04, E:.04};
const VOICES = {U:"puszczyk.m4a", F:"zaba.m4a", T:"sikorka.m4a", N:"bocian.m4a", L:"lis.m4a"};
