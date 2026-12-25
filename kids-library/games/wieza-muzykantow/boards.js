"use strict";
// Plansze: numer, kto czeka na trawie (od lewej) i wskazówki w kolejności czytania.
// Numer jest w zapisie, więc nowa plansza dostaje następny wolny, a jej miejsce na trasie to miejsce na liście.
// Litery i wskazówki tłumaczy rules.js. Dobre ustawienie wynika ze wskazówek, więc nie jest tu zapisane.
const CHAPTERS = [
  // Droga do Bremy: dwa i trzy zwierzęta, „na samym dole”, „na samej górze”, „tuż nad”
  [
    "1 dc c_high",
    "2 dc d_high",
    "3 hc c_on_h",
    "4 dhc c_on_h",
    "5 dhc c_low d_on_h",
    "6 hcr h_high r_on_c",
    "7 dcr d_on_r c_on_d",
    "8 dhr r_on_h d_on_r"
  ],
  // Chata o zmierzchu: „tuż pod”, „między”
  [
    "9 drh d_low d_under_h",
    "10 hcr r_under_c c_high",
    "11 rcd c_on_r d_under_r",
    "12 dch d_high c_under_h",
    "13 hcr h_under_c r_low",
    "14 dhr d_mid_hr h_high",
    "15 rdc r_mid_dc c_low",
    "16 hdc c_mid_hd d_on_c",
    "17 hrc h_mid_rc r_on_h",
    "18 drh d_under_r d_mid_hr",
    "19 dhc c_on_d c_under_h",
    "20 hrd d_under_h d_on_r",
    "21 crh h_on_r h_under_c",
    "22 dcr r_mid_dc r_under_c"
  ],
  // Gwiaździsta noc: cztery zwierzęta, „gdzieś wyżej niż”, „gdzieś niżej niż”
  [
    "23 drhc h_low r_high d_on_h",
    "24 rhdc d_on_c c_low d_under_r",
    "25 hdrc c_on_h d_low h_mid_rc",
    "26 hcdr h_under_c r_low c_mid_hd",
    "27 grhd h_on_d g_high h_above_r",
    "28 rcdg g_on_d r_on_g d_below_c",
    "29 gchd g_under_c h_low d_above_g",
    "30 hgrc h_on_r g_low c_below_r",
    "31 dcgr c_above_g r_on_c c_on_d",
    "32 hrgc c_on_r g_under_r g_below_h",
    "33 hgrd h_under_g r_high h_below_d",
    "34 hgdc h_above_c g_under_d c_under_g",
    "35 dhgr d_above_r d_below_g h_on_r",
    "36 hdgc c_above_g g_under_h d_on_h",
    "37 drcg r_mid_dc g_on_d g_above_r",
    "38 gdrh h_on_d r_under_g h_below_g",
    "39 gcrd d_above_g c_above_r g_under_c",
    "40 cghr r_on_g g_below_h c_below_g",
    "41 hcrg h_above_c r_high g_low",
    "42 dgch c_above_g d_mid_gc h_under_g",
    "43 dcgh g_high c_mid_hd d_below_h",
    "44 hrdg d_under_h g_mid_dr d_above_r",
    "45 hdgc g_under_d c_below_g c_under_h",
    "46 hgrc h_above_c g_mid_ch r_above_h"
  ],
  // Mgła: „nie stoi”, „dziś śpi”
  [
    "47 drgh g_on_d g_under_h h_nothigh",
    "48 gchr r_under_c c_under_g r_notlow",
    "49 dcrg d_mid_gc r_under_g g_nothigh",
    "50 dchg h_notlow d_high g_under_c",
    "51 dcgh d_on_c h_high g_sleeps",
    "52 crgh h_sleeps c_on_r g_under_r",
    "53 cdrg g_under_d c_sleeps g_mid_dr",
    "54 chrd h_on_d r_on_h r_apart_c",
    "55 hrgd d_low h_under_g d_apart_h",
    "56 hrdc d_on_r h_above_r c_apart_h",
    "57 dhrg d_nothigh d_apart_g h_low",
    "58 dchg d_apart_c c_notlow g_under_h",
    "59 dgrch r_on_c g_low r_above_h d_sleeps",
    "60 cgdrh g_mid_ch d_on_h h_mid_gd r_sleeps",
    "61 dcrhg r_under_g h_below_g d_above_r c_sleeps",
    "62 chgdr d_nothigh g_sleeps r_low d_apart_h"
  ],
  // Orszak: „pierwszy”, „ostatni”, „tuż przed”, „tuż za”, każde słowo na osobnej planszy
  [
    "111 gh h_first",
    "112 gd d_last",
    "113 hrd d_ahead_h r_first",
    "63 dgh g_first g_ahead_d",
    "114 rdc c_first d_after_r",
    "64 rdh h_after_r d_last",
    "65 rgd r_after_d g_after_r",
    "66 ghdc h_first c_last g_ahead_c",
    "67 cdrg c_first r_last r_after_g",
    "68 grch r_first g_last h_ahead_g",
    "69 grhd d_ahead_h d_after_r h_last",
    "70 grdh g_first g_ahead_h d_last",
    "71 rdgc d_first g_after_r r_after_d",
    "72 hrdc d_after_h r_amid_dc h_first",
    "73 grch c_first r_after_g c_ahead_h",
    "74 dgcr c_amid_dg g_last d_after_r",
    "75 rdchg h_last r_first d_ahead_h c_after_r",
    "76 rgcdh g_after_r c_last g_ahead_h h_ahead_c",
    "77 cgdrh r_amid_dc g_ahead_c h_ahead_g h_first",
    "78 cgrhd g_ahead_d h_after_r h_amid_gr c_first"
  ],
  // Wielki księżyc: pięć zwierząt i zdania złożone
  [
    "79 dhgrc d_above_h_below_r c_high r_on_g",
    "80 gdhrc g_above_r_below_h d_low c_under_g",
    "81 gdhrc h_above_c_below_d g_high r_under_c",
    "82 hgcdr g_under_r c_above_h_below_d g_low",
    "83 cgrdh h_above_c_below_g r_high g_on_d",
    "84 drgch d_high c_above_h_below_r g_mid_dr",
    "85 cghdr c_low r_above_g_below_d d_mid_hr",
    "86 hgrdc d_above_h_below_r h_mid_gd c_on_d",
    "87 dgrch g_above_r_below_h d_below_c h_on_d",
    "88 hrdcg h_above_c_below_g d_on_c c_on_r",
    "89 chdgr g_on_d d_below_h c_above_h_below_r",
    "90 gchrd g_under_c c_above_r h_above_c_below_d",
    "91 crgdh r_on_h r_above_g_below_d c_above_h_below_d",
    "92 ghdrc c_under_g g_above_r d_above_h_below_r",
    "93 gdrch c_high g_above_r_below_h h_mid_gd",
    "94 gdchr h_above_c_below_g d_under_r r_mid_dc"
  ],
  // Uczta w chacie: ciche kartki
  [
    "95 ghd h_low g_high",
    "96 rdc d_low r_on_c",
    "97 hgc c_on_h g_under_h",
    "98 gcd g_under_d c_under_g",
    "99 ghdr r_on_g h_on_r d_sleeps",
    "100 drch c_high r_low h_sleeps",
    "101 hrcg c_under_h g_sleeps c_on_r",
    "102 cgrh r_sleeps h_under_c g_high",
    "103 crdh r_on_c h_high c_on_d",
    "104 dgcr d_on_r c_low r_on_g",
    "105 gdrh h_on_r d_on_h g_under_r",
    "106 cdgh d_under_h c_on_h g_low",
    "107 hdrc d_on_c r_high h_low",
    "108 ghcd h_under_c d_low g_high",
    "109 grdc c_low g_under_d r_under_g",
    "110 hgcr g_under_r r_under_c h_under_g"
  ]
];
