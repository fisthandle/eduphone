"use strict";
// Dwie trasy „Pociągu”: „Odczep zbędny wagon” i „Nieme bilety”. Obrazki, głos i zapis są w index.html.

// Pismo biletów: duże I, małe l i J mają w nim inny kształt, tak samo a i o.
// Andika Bold, Copyright (c) 2004-2022 SIL International, licencja SIL Open Font License 1.1 (jej treść: web/druk/OFL.txt).
// Zostały same polskie litery, dlatego zgodnie z licencją pismo ma własną nazwę.
const TICKET_FONT="d09GMgABAAAAAA/0AAsAAAAAH1AAAA+lAAYZ2wAAAAAAAAAAAAAAAAAAAAAAAAAABmAAgUwRCAqzOKoEATYCJAOCUAuBLAAEIAWCDgcgGy8ZUZTr2SDBFwm2qfEdK1JbVDLStnRWWFGNcx/u33h4mkNfLv+SdiyR5FT1SE0CK0DJipjUOg0Ewkwj/EBz+3fb0dsAB9I1KgYio2M3ckRu0AMZO2MjIkTFClC/zmjMXhiNGegvw2JuxlEPRtawT/Y/QcHA/A8H8L/WSgvAjv2tcCFSLsJMvx76PTuHABMGdbUqQEISK0C0MSLCRthUyp/2QZttODtC5d9hLKVpCFKxvegViDiXjoICyHsV3AGKrm5Z+VSBf2dIjEVrZx0xNMYU1jItlqqc+fMEwPEqTdMVlBNEO4WrQHdKHoPojW0FNUu92zwU6tx+AiaWdFXq1BM44DZ8Q5QQPSQEyUCW/vkjlRcoiRybJleNe0NSFNFFApF0pOHr2UmzTjjuoAP220cgmz9jmQqvo5UFtOgzBIYIEipEuDCRIkSLEitGgjiJ4iGQ/wrAdZTzuWuYAeohAC37AXgLYANlpAXYmQCx4CGiMgkkKEI1EoAh22g1ouZJQQAslQmD+1Wtcs3/BhAGKq4ZMv2jrHxXd2bogiyZStMwUKAMQVAYN16t6UtrybkUksLGaxt/KTB5Z2wSYwC679B0Xv1mWFPRhKaK4LtDFqbVF7b3G+rXs+SEADC5Z34nSs7CyQ1SqSspnZLPzsQJal1yRCRT7ZTwFUQyc7lcrUsqBeHLFOml/qRHX5nMeoO8mLBJyuB1LZ52QyLxNzy7h4ju8/KZKbJAZRIQvqOKDLnMA/K2nfQuCN9KhukycEICcEU+tBWuDpRErnPDQYMikAD5mkDp3JPwlRmpEWhBPPHq56rhLCIJwUkKFHTgLZBRdQXyWgmgS6S4Oqg2qAGlUFNRxclCIxOEeRUuzriZk06spT7D+RhmxWogCRqCbZKvlt/RyThOTuWTBOlkEjnFzZ2S3zekEIxXipGl7yBVikvkpyB49JWUQ2XjonyNVwl3zRfemcFdnt4tna4pWjo5U2IvvLZFk6RLldaUZ+WLpEa5HQlPzYBVxdekTNmaZ1iGdA0EtimKXClOhXNPWaqKiUgpgBEyIRvCkuek7pcIkcgkOci5cAwn75ak8AUNKaoCjI8qTW+ZzK2+SCbDyDXrTJW8pBZVkQnSBTjwV1tfgOSrdkpmjK8Iz0PLM62pBabJGggXx1+Ip1ybDrrSWcwHlC9Xw5SFd5mklTJzr8t9EVt0VgNx+UVjc2C4BqIuCocy8o/iomuF9JTt/dOXQYzBTS0piDrglXAfZ2GsfbMSIoM6K5O41aj6lqIkUVOTSIQsnTbVjB4CIhEMUQWWPBM4HhlmJG/GvfRc0kGYAqlRBduzDqUiRNIqWL0yOdUJOOQqTJVVR8KVJVurNGE4SlJ4FNeWmyGgFm6TGp1X7qQAzaAWptY5Luj1zm7kCalUT/4EY5MM0ZpNl8nyhVvFBq1q1k/HXIyPmqqdCglSxq5kkkKKLCmc50oXPOXSBoiLx1aTM1lBxtm3JmxDeVMLkbxmqa+uepuyNRBN6q7I6iaOpwAjo+Wmy513mDBHy3G1rOwjWuaSSWKb2LflWZWpXDejOnO7pcp5W+/rctaUXG4ivw9sWAWuCbXHOEqjqCdtbJm9KkguZEcDtaqOzCQI73KRzTuEGY4F5ALV9+GpvKdO4n1ywvcc687+uLflpG83iw6LZZs57txaMp9TP9fFmcyjvnRWfgiXZ6POiqO6Wqz+bb6cw8fwlVpZsMY5FDWJlRyEj8W2n/Yec+rRsUwssH9OTl0+KyetKvJM78uuDlweAMPeT+ome0dK2WnLsG6PAgJ1yMBsiPhzRyT6HR1Y919w7+pWQftIrlUUtSchc6hhqei8Ok/Cu0DsQoU7iD8M2fuFhcRo1oAdVpRevL1kDUR/HHFVnr0YedQOu263dyry6ckK85Mn/8vp6rznXxob+okddZiR1zBbXfF0+5cHmqeqXxTAxtuJP0SklthJaAevEWeNz2Dr1+URj+/JgfXnz+XfsM9yHyeMEYsIsCP90Jzb/PUUW9Gv6npu6/1952tfXM5ptKsmgGGvUounFhsJfbPoxPeDO4jPdsQNP5adX/myos9xMh2eOsx1EaWn/BqnyA/m1fnpl0JI3q65ZH0pMbzjguf07phPn48zI/dfF75372QxPxRHygJKm0/j3Mfj83LdPViXMWav6vcUkq8CbX4cTttBfLgjdRhaztNS41LRE1DuI/519bP+56uPLxrMm8W08k+vTzcvuCz4/qBi2GOpDs+t3gUa9vrHpGKZRqOszYPob/DL4gSH2xqhDh1qGk9ynTb415idFYOChDadM8DJF3d676ET37d0fSQ0oA+jateuQ+rNtM4M2mg9H+SbofkqFr8RSTMlTe1cazWSraqB8qvoyAgVU5DhfbTfFHQ9uZRSSPGkPED+anxxxKvl4rgA+TJ1En22A/G1Sj4L9XWHXL+8IePtuuVczkY+++H4usx3G1aUFayvy3louFfMNThw5l2xcNpielfMJzFX/9DZ98WNO0ynd0bDSdXUYXRu37wLz02+cchJE8TdhIT13wrbrkys7Hz0d/0mTqZsfj4NdRoYa20rN0vX+IYTAiwpYvSnmpoGibsIqavesZuPDayZvPgfu29n78HJpomi5uqenBbfIEIgm+IOAWOL+pZsqp5kViP5ENzEoynX+e7y5mbxixY7PG7xb7Q973/r1Jq+Afk3/vBqcnSSr+sCLvNVXENgjVNYWoC9a/hAVL/jKtcN9b4DacH0IVw4m9AmPG8PhCbx2H+ZNYr+d127FeV3Qy8oyje4ShfxFDMhYJ6YNone3/973sBGz9DIZv73+hylucx1CmdVlvNZ7gMpg6zuQF264Kyb11LX1bYD1IJwo31i7RduVNF27RG9qJVaCuL7KO1QN1R6KtXTHxEPAeVRUrXCbXrd13NhcX/rf+h5VQeSK2P0hzTVamZr9IM1g3yTk0ShPCuGfrURmprP2/9JCPsq3uWImvgNzakc+i9mrWOz05sNVxUDSf+B0iqGTenXR2t1g5MOVAryR1cwnw7uqP0l6RoYgEUzDVW1VSNgV96k+e1E2srEhW7l3TM9ramTybHDtUA/ftHhy2LckVnVOjPYvHwLP11EZ7gbfQp2nHGpan1Y3/Ry4yrhP2/71+RP2kHoFYbTMXswGUHdYpx3Oih7prgEP1xfcm/wrybio01tfk3uCbp81X2PkOHdSSFmHIMwj5zIRR155sc9i+nJGRDQ4xSIC046O62sZHj31IqBpXlHHTO9tJ6Wel2g1TXP1XW+2r6Z/+1x68rl67HMASsxm6IAlCmDD28+P+TTZXvUZ+5XurlVRCBHsDlmywCZrB7nZRV5PuLC4wsQNOTsdHPyke4lO73TW26Fh9FTbjzrD0gKqHEML8YORWfuwRLSVrNyZ6d4DHnb9O2C4TyJ84mA9Fib2NTSLJf+uMEsTrh3MxvWDAnRbdDU+LrXYR1xfpdNzf9PRkiR7BvsUtcpx9E9e6J0g6dWN1oNRuUl0DmMuFxQHfHTJnr71BIdBrpfeYZJizh1MnwQVTY6EpuXGxObmxsbl5sTG5OXAyZDfs4drrtzIWNZWJ/P37T36mXO7tM/f3McqsRRy1oxlY3fF/EX4R5cT3733o54LCt6rBIMbzMKGeg+5RmMxrWi7gbGpOFhXd9srWxNmk8JZhgs1C0eMrv6DSUtTMzNyF/DYOUJCnUDswo2BcWP1506NKxrXUgtWejoXRQBOe0BWzPeZtcZxR3Xg6eG6ELapi1TvkOmV4lUHiWUHG7NLjuQzR2fvnHNbXJ6PAfSfk23f5gTtPXKBQ0fpjHn9049Jxe819nRx91QnFu1oa/f/QxA4fNP6iZtZnlI8kFOedVmUebc0I76/y514PFLXUJt5Xy1yeuu86/mj6gr2mQZxXjHWXlkdk11tReuzQhur4Bt7YuL+ceopUSSo20iimcqQtjVRe7bih6Zo8HeSQwzZmRUjRH4bJ+1frt0e2BJapCfse66FEOWZjF1OqKoITuHN3EmTdD6NITh6DUfuUgSmRqe6mVBywjqNe4xHmZ6lgZY2XBzSraGiQR73cB9kN6TMFqTpRd70i1TyFMiK+rKZuTVeuVVjhEcTOlCDe2Nj7sX8FhFx7nF9J1KWDmmlK3QSk6jObT7CmKcCoOxXH/9ICRXmd1N8x0wewB2239+Pvho1SPThdHmNUbFagfHzbftt3RzKNWOd57q0k37fJ9C6rMmC9O3+iFRW+m19Py8T+Ohs72XJiMzumtSQu/+W+ziavI0OMcqa86pzKX6vV1/rDbjtVYM3Z0XvBWUXvwJ7tccDvWsJHJfVk0ptcTTkoiH4fzZI/XDfKiFvEMFhW9Ft2Q2Te/icZbPPJLUhz4Z2PuUM1ku002h3jxmAYErg0LiKQxOPc/1UEkqo8zRPj2ZKQrts10KRtMY7L6+z/CFw+ovCJP9aLfgQ2yGfBpM8i3WuvdJy0/WjNjJkzkWK/QQjP/e7d49ry+/Tco6o67ty5x8wuvoYTmL4uLLQy1Dojp81q2Idm10WRi8IMgMLFa9m7WKDpk3jjtjbwGkX4dqaxe4un7oxS60Pblbx5Ocw959ybkYl9gkz0irahdyeYnlQKjAHaS+YAPUPCIHddOIzoBccg0sSKlsKHZv5Vt7uvrHJkUGIG4+GVmB70b3zVHmYobRrkxf5apnBlBcndz8fKPZneHqI6OhyYGZi5QxpgEAfZ9KB9DnPMJ/wCzAlP+vGkI1IN0NcVJklJ6j9NEf/S8C/aF7qHJFVEGsKjZXBdLpC815lOKgLhvEBH7cKMjjmQ6drRhONdBe5RPFFbrLlhYbtQz3dg4CVB3us0rvm2WrL/qurKQMgA+Jrze4bX6+/b1Q2ZTbjFBE+D9W/tc4tWEMyevPCdaMY5x7ROZDQbIGyI94ZA6M2pSO5Y3GUUW7cedZ53d9taExFME4j4LOVal1gE6rVGhOD9Lif5cK/HQfi/kCFvlWWgOLc/4U0ItnAuO1gjgB/PI3jYEtBumlKRjHuhPfxk9CGEhr/gRVgx17bfUELx7KjnZIh7zsck61VYOCsg6M/SdbVpmDRcT8+ZEltTx9dKEcpHME/ipPTaRPCSWjTJTFy7E/lIYU+LDBA4Vz7Ri/X5kJWrH8zxsNKWjIgQ8bslBIX/HL+ufbhW47Ch2KAeMsuz1t5yXEIUJCBcBwgCUiVCUlEijLTERpKXBWdOc/TgoP3YJVqtKgBkexErVM2cpnx5QbFy48ODbkZrU1lSxSjGsbqUKtQjWUC6EclXllgloqI1AtOFeuXOBZk2nr4YgiWFtXxZezlc+TXxzDY2vxOIEpuVTppWJav3hhYhAZy+X/YAkAAA==";
new FontFace("Bilet",Uint8Array.from(atob(TICKET_FONT),ch=>ch.charCodeAt(0)).buffer).load().then(face=>document.fonts.add(face));

// Stacje i bilety mają w zapisie numery po ostatniej cichej stacji. Nowe dopisuj na końcu, bo numer jest kluczem zaliczenia.
// Zbędne wagony są małymi literami. Po odczepieniu innych nie wychodzi nic, co pasuje do obrazka.
const DETACH_BOARDS=[
  "RY-ko-BA LA-MA-to pi-BU-DA SO-ze-WA","LO-gó-DY sy-KO-ZA RU-RA-pi fa-AU-TO",
  "ło-GÓ-RA BU-gó-TY MA-MA-gó KU-LA-ży","NU-TA-go TA-gó-TA KU-RA-ży hu-MA-PA",
  "rze-ZE-GAR CHMU-RA-cak RZE-ru-KA ŁÓD-ga-KA","KO-no-ŁO SZKO-ŁA-go LI-ri-SY nek-NA-MIOT",
  "LA-ża-LA KU-BEK-nu KSIĄŻ-KA-kro ba-LAM-PA","DRZE-WO-so PA-bek-JĄK ga-ŚWIN-KA KO-TY-wy",
  "pił-bał-MO-TYL SZA-ża-FA-hu WO-DA-te-au bus-WA-tyl-GON",
  "lo-ru-SO-WY BA-pił-au-LON PIŁ-me-KA-łód RO-WER-lu-ło",
  "CZAP-szko-KA-fer ła-SŁOŃ-ży-CE ŁÓŻ-ki-wo-KO RA-KI-ko-au",
  "au-ŻA-fo-BA PLE-ret-łód-CAK lot-nu-MO-TYL la-PO-CIĄG-ple",
  "za-ŁÓD-ło-KA ki-LI-SY-ri PA-ma-JĄK-bek gon-pe-ZE-GAR",
  "wa-SO-po-WY CHMU-RA-ża-ła SŁOŃ-szko-CE-sa DRZE-do-ło-WO",
  "PO-ko-CIĄG-sło MA-za-wa-PA KSIĄŻ-KA-ga-kro ro-KO-ŁO-wo",
  "ży-ŻA-ja-BA bał-rek-KU-BEK ŚWIN-sza-KA-ża PLE-rek-jąk-CAK",
  "KA-ry-RE-ru-TA ria-RA-KIE-TA-tel kro-KA-ki-NA-REK GI-te-TA-RA-ri",
  "MA-LI-lu-nu-NA KO-ka-RO-NY-nu MA-LI-lo-NY-nu bu-BA-NA-no-NY",
  "pe-PA-RA-ry-SOL ŻY-ża-RA-ry-FA SA-MO-mi-lon-LOT CE-BU-ba-LA-lu",
  "KA-ME-ri-RA-re TU-lon-LI-PAN-pi BA-bek-ty-TE-RIA ŁO-ła-PA-pe-TA",
  "HU-lot-LAJ-na-NO-GA PO-ma-MI-DO-re-RY KA-PE-lam-LU-SZE-sa CZE-KO-LA-lon-deł-DA",
  "TU-LI-lo-PA-no-NY BA-bu-lo-LE-RI-NA TE-la-LE-li-FO-NY po-PA-RA-sy-SO-LE",
  "go-GA-LA-RET-ry-KA KA-ro-RU-ZE-za-LA BU-ta-TE-lusz-LECZ-KA po-PI-RA-mo-MI-DA",
  "SA-MO-me-le-LO-TY pe-PO-MI-DO-dy-RY WA-LI-le-ZECZ-za-KA KA-ku-LO-lam-RY-FER"
].map(row=>row.split(" ").map(text=>{
  const cars=text.split("-"), parts=cars.filter(part=>part===part.toUpperCase());
  return {mode:"detach",word:parts.join(""),parts,cars:cars.map(part=>part.toUpperCase()),lang:"pl"};
}));
// Napisy na wagonach, a po kresce zbędny obrazek. Rozdziały: sylaby z kropką, ta sama pierwsza litera, małe litery,
// jedna litera różnicy, jeden i dużo, dwuznaki, długie słowa, dwa obrazki na bilecie.
// Pierwsza litera, długość ani ostatnia litera nie wystarczą: zgadywanie dwóch plansz z rzędu udaje się najwyżej raz na 12 prób.
const TICKET_BOARDS=[
  ["MAMA RYBA|SOWA","KURA LODY|LAMA","BUDA BUTY|MAPA","KOZA ŻABA KULA|KURA","LODY LAMA LALA|TATA",
   "MAMA RYBA MAPA|RURA","KOŁO KURA GÓRA|KOZA","SOWA BUTY WODA|BUDA","LODY LALA LAMPA|LAMA","ŁÓŻKO ŁÓDKA MAPA|MAMA",
   "KUBEK KURA KULA|KOZA","PAJĄK RYBA PIŁKA|RURA"],
  ["KARETA KANAPA KOZA|KURA","LAMA NUTA LALA|LODY","LAS DOM DŁOŃ|DYM","KURA KOŁO GITARA|KOZA","ŻYRAFA LODY LALA|LAMA",
   "JAGODA BANANY BUDA|BUTY","KAMERA KARETA KANAPA|KORONA","KOC KOZA KULA|KURA","SAŁATA SOWA SŁOŃCE|CEBULA",
   "ŚWINKA KANAPA KARETA|KAMERA","LAMA LAS LIS|LALA","KORONA KULA KANAPA|KOZA","KOŁO KAMERA KARETA|KOZA",
   "LODY LAMA ŁOPATA|LALA","KURA KORONA KOZA|KAMERA","PAJĄK PAPUGA PLECAK|PIŁKA","KAMERA KULA KANAPA|KURA",
   "KARETA KOŁO KORONA|KURA"],
  ["LALA LODY TATA|LAMA","KOC DŁOŃ DYM|DOM","KOZA ŻABA KULA|KURA","MAPA MAMA RURA|RYBA","DYM LIS DOM|LAS",
   "PAJĄK PIŁKA RYBA|RURA","KOŁO KOZA WODA|KURA","SŁOŃCE MAPA SAŁATA|MAMA","ŁÓŻKO ŁÓDKA RYBA|RURA",
   "LALA LAS LIS|LAMA","PIŁKA PLECAK PAPUGA|PAJĄK","RYBA RURA SAŁATA|SŁOŃCE","ŁÓŻKO MAPA ŁÓDKA|MAMA",
   "GÓRA KARETA KAMERA|KORONA","BUDA ŻABA BANANY|BUTY","KARETA JAGODA KORONA|KANAPA","NUTA PAPUGA ŻYRAFA|PLECAK",
   "KAMERA KARETA CEBULA|KANAPA","ŚWINKA ŁOPATA BUTY|BUDA","GITARA KORONA KANAPA|KAMERA"],
  ["RAK KOT SOK|KOC","MAK KURA KULA|KOZA","DYM DOM LIS|LAS","STOP SOWA LALA|LAMA","BUTY MAPA BUDA|MAMA",
   "KULA DOM DYM|KOZA","LAS RURA LIS|RYBA","LALA PAJĄK PIŁKA|LAMA","DYM MAPA DOM|MAMA","STOP SOWA KULA|KURA",
   "LAMA LALA LAMPA|LODY","RAK SER MAK|SOK","KOŁO RURA KOZA|KURA","MAPA STOP MAMA|SOWA","LALA BUDA BUTY|LAMA",
   "ŁÓDKA ŁÓŻKO KULA|KURA","PIŁKA MAMA PAJĄK|MAPA","DYM RURA DOM|RYBA","LIS LAMA LAS|LALA","ŁÓDKA MAMA ŁÓŻKO|MAPA"],
  ["MALINA MALINY SOWY|SOWA","LAS LISY LIS|LODY","SOWA SOWY BATERIA|BUTELKA","MALINY BUTY MALINA|BUDA",
   "LISY TULIPANY TELEFONY|LODY","POMIDORY PIRAMIDA SOWY|SOWA","MALINY BATERIA MALINA|BUTELKA",
   "PARASOLE POMIDORY TULIPANY|TELEFONY","KORONY KAMERA GWIAZDA|KORONA","PIRAMIDA POMIDORY MALINA|MALINY",
   "TULIPAN TELEFON TELEFONY|TULIPANY","KARUZELA KORONY KORONA|KARETA","SAMOLOTY SAMOLOT KOTY|KULA",
   "KSIĄŻKA KORONA KORONY|KANAPA","PUDEŁKO PARASOL GNIAZDO|PARASOLE"],
  ["SZKOŁA CZAPKA CHMURA|CEBULA","MAPA CZEKOLADA MYSZ|MAMA","CZAPKA CHMURA RZEKA|ROWER","CEBULA CZAPKA SZAL|SOWA",
   "KARUZELA KAPELUSZ MYSZ|MAMA","ROWER SZKOŁA RZEKA|SAŁATA","BALERINA CZAPKA CHMURA|BAŁWANEK",
   "KAPELUSZ CZEKOLADA KROKODYL|KARUZELA","SZAFA SŁOŃCE SZKOŁA|SAŁATA","KANAREK CHMURA CZAPKA|KSIĄŻKA"],
  ["KANAPA TULIPAN TELEFON|KAMERA","KARETA GNIAZDO GWIAZDA|KORONA","BUTELKA BATERIA MALINY|MALINA",
   "TELEFON KARETA TULIPAN|KORONA","GNIAZDO GWIAZDA KANAPA|KAMERA","BATERIA TULIPAN TELEFON|BUTELKA",
   "KSIĄŻKA KANAREK BALERINA|BAŁWANEK","PARASOLE PIRAMIDA KAMERA|KARETA","GNIAZDO BUTELKA GWIAZDA|BATERIA",
   "TULIPANY MALINY TELEFONY|MALINA","KORONY PIRAMIDA POMIDORY|KAMERA","BATERIA BUTELKA KANAREK|KSIĄŻKA",
   "BALERINA BAŁWANEK KARETA|KORONA","KARUZELA KROKODYL KAMERA|KANAPA","PIRAMIDA BUTELKA PARASOLE|BATERIA",
   "TULIPANY TELEFONY KORONY|KORONA","KARUZELA KAPELUSZ KARETA|KANAPA","POMIDORY PIRAMIDA MALINA|MALINY",
   "BAŁWANEK BALERINA BATERIA|BUTELKA","KARUZELA KROKODYL KORONA|KARETA","KSIĄŻKA KANAREK KANAPA|KAMERA",
   "POMIDORY TULIPANY PIRAMIDA|TELEFONY","KARUZELA KAPELUSZ BUTELKA|BATERIA","KORONA KSIĄŻKA KANAREK|KARETA",
   "TULIPAN TULIPANY TELEFONY|TELEFON"],
  ["DOM+ŁÓŻKO DYM+ŁÓDKA|DRZEWO","PIŁKA+SOK PAJĄK+SER|SAŁATA","MYSZ+WODA WAGON+MAPA|MAMA","LAS+DZWON LIS+DOM|DYM",
   "SER+CEBULA CZAPKA+SOK|SZAFA","ŻABA+SZAL ŻYRAFA+STOP|SOWA","MOTYL+PIES MAK+POCIĄG|PLECAK",
   "RAKI+GITARA RURA+GÓRA|RYBA","LODY+ŻABA LISY+ŻYRAFA|LALA","PIES+NAMIOT POCIĄG+NOS|PAPUGA",
   "KURA+BANANY BUTY+KOTY|KULA","CEBULA+KOT KOC+CHMURA|KORONA","LISY+RZEKA LALA+ROWER|LAMPA",
   "KOŁO+ŁÓDKA KOTY+ŁÓŻKO|ŁOPATA","BUTY+PAPUGA POCIĄG+BUDA|BANANY","SZKOŁA+LODY SZAL+LISY|SOWY",
   "CZAPKA+NOS CEBULA+NUTA|CHMURA","GÓRA+PAPUGA PIES+GITARA|PLECAK","SAŁATA+RYBA RURA+SŁOŃCE|SZKOŁA",
   "ROWER+WODA RZEKA+WAGON|RAKI"]
].flatMap((rows,chapter)=>rows.map(row=>{
  const [left,spare]=row.split("|"), tickets=left.split(" ").map(text=>text.split("+"));
  return [{mode:"tickets",chapter,tickets,spare,cards:[...tickets.flat(),spare],lang:"pl"}];
}));

// ---------- wspólne dla obu tras ----------
// Rzecz stoi już na nowym miejscu, a rysuje się przesunięta o resztę drogi ze starego.
const slides=new Map();
function slide(key,from,to,ms=260,arc=0) {
  slides.set(key,{dx:from.x-to.x,dy:from.y-to.y,k:from.w/to.w,at:gameTime,ms,arc});
}
function slid(key,b) {
  const s=slides.get(key), f=s?Math.min(1,(gameTime-s.at)/s.ms):1;
  if(f===1) { slides.delete(key);return b; }
  const rest=(1-f)**2*(1+2*f), k=1+(s.k-1)*rest;
  return {...b,x:b.x+s.dx*rest,y:b.y+s.dy*rest-s.arc*Math.sin(Math.PI*f),w:b.w*k,h:b.h*k};
}
// Pociąg krąży: za prawą krawędzią wchodzi w tunel i wyjeżdża z lewej, na następnym torze.
const TUNNEL=80;
const loop=rails=>rails.length*(W+TUNNEL);
function along(row,x,w,rails,distance,put) {
  const span=W+TUNNEL, s=(row*span+x+TUNNEL/2+distance)%loop(rails);
  const floor=Math.floor(s/span), left=s-floor*span-TUNNEL/2;
  put(left,rails[floor]);
  if(left+w>W) put(left-span,rails[(floor+1)%rails.length]);
}
const eased=f=>f*f*(3-2*f);
const pulsing=()=>.5+.5*Math.sin(gameTime/200);

function clack() { noise(.05,.5,1900,"bandpass");tone(190,92,.1,.13,0,"triangle"); }
function rustle() { noise(.07,.26,3400,"highpass");noise(.1,.2,2500,"highpass",.06); }
function ratchet() {
  for(let i=0;i<4;i++) noise(.03,.5,2600+i*200,"bandpass",i*.05);
  tone(120,58,.2,.2,.2,"triangle");
}
function rumble(length) { noise(length,.2,260); }

// Dźwignia: pociągnięta albo dotknięta rusza pociąg. Gdy pociąg nie może ruszyć, odskakuje w połowie drogi.
let grip=0, pullAt=-Infinity, pullStuck=false;
function grabLever(e,go) {
  const start=point(e);
  gesture=KidsSafeDrag.begin(e,{
    onMove(event,{moved}) {
      const p=point(event);
      if(moved) grip=Math.min(1,Math.hypot(p.x-start.x,p.y-start.y)/70);
    },
    onCancel() { grip=0; },
    onEnd(event,{moved}) {
      const far=grip;
      grip=0;
      if(!moved || far>.4) { pullAt=gameTime;pullStuck=!go(); }
    }
  });
}
function lever(b,ready) {
  const t=(gameTime-pullAt)/(pullStuck?420:900);
  const pulled=t<0 || t>1?grip:pullStuck?.45*Math.sin(Math.PI*t):t<.2?eased(t*5):t>.75?1-eased((t-.75)*4):1;
  const x=b.x+b.w/2, y=b.y+b.h-16, a=-.6+1.2*pulled, length=b.h-44;
  const hx=x+Math.sin(a)*length, hy=y-Math.cos(a)*length;
  oval(x,y+15,b.w*.5,5,"#00000038");
  c.beginPath();c.arc(x,y,length*.5,Math.PI*1.19,Math.PI*1.81);paint(null,"#5d4517",11);paint(null,"#d9b04f",7);
  for(let i=0;i<7;i++) {
    const sin=Math.sin(-.92+i*.307)*length, cos=Math.cos(-.92+i*.307)*length;
    line(x+sin*.44,y-cos*.44,x+sin*.56,y-cos*.56,"#7c5c1e",1.6);
  }
  line(x,y,hx,hy,ink,14);line(x,y,hx,hy,"#9fb6c2",9);line(x-2,y-6,hx-2,hy,"#e8f2f6",2.2);
  rect(x-b.w*.42,y-3,b.w*.84,18,7,gradient(y-3,18,"#8099a6","#35505f"),ink,2.4);
  for(const side of [-1,1]) dot(x+side*b.w*.33,y+6,3.4,"#d3e0e6",ink,1.2);
  dot(x,y+1,9,gradient(y-8,18,"#dfeaef","#7e97a4"),ink,2.2);
  if(ready) dot(hx,hy,21+4*pulsing(),null,"rgba(255,223,85,"+(.45+.5*pulsing())+")",5);
  dot(hx,hy,17,gradient(hy-17,34,"#ff7a5e","#d92a1c","#9c1a12"),ink,2.6);
  oval(hx-5,hy-7,5.5,3.6,"#ffffffb0");
}

// Nieudany odjazd. Po trzecim na tej samej planszy wspólna nakładka pokazuje wyjście.
function missed(count) {
  stats.mistakes+=count;
  KB.logLevel(level+1,false,stats.mistakes,KidsHints.finish(saved,level,stats.hints,false),stats.moves,stats.seconds+(gameTime-started)/1000);
  persist();
}

// Duży znak na planszy przełącza trasy. Pociąg z dymkiem mówi, ten z zamkniętymi ustami wozi nieme bilety.
function turnSign(b,talks) {
  at(b.x,b.y,b.w/100,()=>{
    rect(3,5,94,94,21,"#0000002e");
    rect(1,1,96,96,21,gradient(0,96,"#fffef2","#f1dcaa"),"#a9783c",4);
    const x=talks?40:49;
    path(`M${x-9} 34L${x-7} 17H${x+7}L${x+9} 34Z`,"#3a5364",ink,2.4);
    rect(x-13,10,26,9,3,gradient(10,9,"#fff097","#e5961a"),ink,2.2);
    rect(x-27,78,54,9,3,gradient(78,9,"#ff6251","#b52122"),ink,2.2);
    for(const side of [-1,1]) dot(x+side*19,83,6,"#dbe6ea",ink,2.2);
    dot(x,53,27,gradient(26,54,"#577387","#2b4252"),ink,2.6);
    dot(x,53,21.5,gradient(32,43,"#fff1cf","#ffd291"),"#c08a43",1.6);
    for(const side of [-1,1]) { oval(x+side*8,49,3.7,5,ink);dot(x+side*8+1.2,47,1.4,"white");oval(x+side*13.5,57,3.4,2.2,"#f9a07f"); }
    if(!talks) return line(x-6.5,62,x+6.5,62,ink,3);
    path(`M${x-8} 58Q${x} 61 ${x+8} 58Q${x+7} 70 ${x} 70Q${x-7} 70 ${x-8} 58Z`,"#8c2f2b",ink,1.8);
    path("M66 14H84Q93 14 93 23V33Q93 42 84 42H78L67 51L70 42H66Q58 42 58 33V23Q58 14 66 14Z","white",ink,2.4);
    for(const r of [5,10.5,16]) { c.beginPath();c.arc(66,28,r,-.75,.75);paint(null,"#1a7fb4",3); }
  });
}

// Mur pod torem i skraje tuneli, w których znikają wagony.
function ledge(y,height) {
  for(const x of [0,W]) {
    c.beginPath();c.ellipse(x,y+9,26,height+6,0,Math.PI,Math.PI*2);paint("#8f7d69","#5f5145",2);
    c.beginPath();c.ellipse(x,y+9,17,height-4,0,Math.PI,Math.PI*2);paint("#26323b");
  }
  rect(-4,y+8,W+8,23,0,gradient(y+8,23,"#d8c4a2","#a48c6d"),"#6f5c48",1.5);
  for(let i=0;i<2;i++) for(let x=-20+i*17;x<W;x+=34) rect(x,y+13+i*9,33,8.6,2.5,null,"#8d775b80",1);
  oval(W/2,y+35,W*.56,5,"#1f4b2f30");
  drawRail(y,W);
}
// Zbocze, na którym leżą tory. `top` to wysokość, na której kończy się niebo.
function hillside(top) {
  rect(0,0,W,H,0,gradient(0,top+60,"#68ccef","#dcf8ef","#fff3cf"));
  dot(W*.87,top*.5,36,"#fffaaf66");dot(W*.87,top*.5,26,"#ffdf55");
  for(let i=0;i<4;i++) cloud(((i*.29+gameTime*6e-6)%1.25-.12)*W,top*(.22+i%2*.34),.7+i*.14,"#ffffffbc");
  oval(W*.18,top+44,W*.46,top*.44+40,"#7dc1b0");oval(W*.86,top+44,W*.42,top*.36+40,"#62ae9d");
  c.beginPath();c.moveTo(0,top+10);c.bezierCurveTo(W*.3,top-24,W*.66,top+30,W,top-6);
  c.lineTo(W,H);c.lineTo(0,H);c.closePath();paint(gradient(top-24,H-top,"#aed769","#74bb58","#4d9653"));
  for(const [x,y,s] of [[.03,20,.8],[.12,12,.55],[.9,14,.62],[.98,24,.86]]) tree(W*x,top+y,s);
}
function dashboard(y) {
  rect(0,y,W,H-y,0,gradient(y,H-y,"#22646a","#103944"));
  line(0,y+2,W,y+2,"#f7ca71",4);
}

const LEVER=["🕹️","lever","Dźwignia","Lever"];
const detach=(()=>{
  let off, kept, dragged, tried;
  const word=()=>task.cars.filter((_,i)=>!off.has(i)).join("");
  const spot=i=>off.has(i)?layout.side[i]:layout.cars[kept?kept.places[i]:i];
  function toggle(i,from) {
    if(!off.delete(i)) off.add(i);
    stats.moves++;
    KB.logAction("car",{level:level+1,step,text:task.cars[i],off:off.has(i)});
    clack();
    const before=task.cars.map((_,k)=>k===i?from:spot(k));
    sync();
    before.forEach((b,k)=>slide(k,b,spot(k)));
  }
  // Wagony zjeżdżają się do lokomotywy i dopiero wtedy mówią, co zostało, także gdy zostało źle.
  function depart() {
    const cars=task.cars.map((_,i)=>i).filter(i=>!off.has(i));
    if(!cars.length) { clack();return false; }
    const wrong=word()!==task.word, before=cars.map(spot);
    phase="listen";tried=word();
    // W każdym rzędzie wagony dosuwają się w prawo.
    kept={cars,places:{}};
    for(const row of new Set(layout.cars.map(b=>b.row))) {
      const places=layout.cars.map((_,k)=>k).filter(k=>layout.cars[k].row===row), here=cars.filter(i=>places.includes(i));
      here.forEach((i,k)=>kept.places[i]=places[places.length-here.length+k]);
    }
    cars.forEach((i,k)=>slide(i,before[k],spot(i),420));
    sync();
    ratchet();rumble(.5);later(430,clack);
    KB.logAction("blend",{level:level+1,step,word:tried});
    owe(task.parts,wrong?task.parts:[]);
    if(wrong) {
      KB.logAction("mistake",{level:level+1,step,word:tried});
      stats.voiced=true;
      missed(1);
    }
    const time=readCars(cars.map(i=>task.cars[i]),900);
    later(time,()=>{
      speakWord(task.word);
      if(wrong) bumpAt=gameTime;
      else { showWord=task.word;popAt=gameTime; }
    });
    if(wrong) later(time+750,()=>{
      const from=cars.map(spot);
      kept=null;phase="build";
      cars.forEach((i,k)=>slide(i,from[k],spot(i),420));
      rumble(.4);sync();
    });
    else {
      later(time+1200,()=>{ phase="ride";rideAt=gameTime;whistle();for(let i=0;i<8;i++) later(350+i*230,chuff); });
      later(time+3600,()=>{ bell();arrive(); });
    }
    return true;
  }
  // Bocznica: tor na tłuczniu, z kozłem oporowym na każdym końcu.
  function yard(y) {
    path(`M-9 ${y+22}L4 ${y+3}H${W-4}L${W+9} ${y+22}Z`,gradient(y,24,"#cbbd9f","#9f8c6b"),"#7d6b4e",1.5);
    for(let i=0;i<W/9;i++) dot(i*9+i%3*2,y+12+i*7%8,1.6+i%3*.5,i%2?"#e4d9c0":"#857353");
    drawRail(y,W);
    for(const x of [9,W-9]) {
      line(x,y,x,y-23,"#39505e",6);
      rect(x-9,y-27,18,11,3,"#e8503a",ink,2);line(x-5,y-18,x+4,y-26,cream,3);
    }
  }
  return {
    cue:()=>["detach","detach2"][task.cars.length-task.parts.length-1] || "keep",
    pictures:"🚂 🚃",
    legend:[["RY","uncouple","Wagon","Car"],["☀️","picture","Obrazek","Picture"],LEVER],
    load() { off=new Set();kept=dragged=tried=null;slides.clear(); },
    // Tak jak na cichych stacjach: wagony mówią po kolei, żaden nie jest pokazany jako zbędny.
    clue() {
      phase="listen";stats.voiced=true;stopVoice();
      owe(task.parts,task.parts);
      later(readCars(task.cars,250),()=>{ phase="build";sync(); });
    },
    arrange(wide) {
      const n=task.cars.length, rows=!wide && n>3?2:1, top=Math.ceil(n/rows);
      const unit=Math.min(wide?118:126,(W-10)/((rows>1?n-top:n)+1.26),(W-10)/top);
      const h=wide?Math.min(unit*.8,H*.235):Math.min(unit*.98,H*.135), foot=wide?0:Math.min(150,H*.19);
      const first=wide?H*.655:rows>1?H*.44:H*.53, step=h+Math.max(24,H*.034);
      const rails=Array.from({length:rows},(_,r)=>first+r*step);
      const cars=task.cars.map((_,i)=>{
        const row=rows>1 && i>=top?1:0, k=i-row*top, last=row===rows-1;
        const left=last?(W-unit*((rows>1?n-top:n)+1.24))/2:(W-unit*top)/2;
        return {row,x:left+unit*k+4,y:rails[row]-h,w:unit-8,h};
      });
      // Odczepiony wagon stoi prosto pod swoim miejscem. Z dwóch rzędów wagony zjeżdżają na bocznicę obok siebie.
      const siding=wide?H-10:H-foot-36, out=[...off].sort((a,b)=>a-b), small=Math.min(unit,(W-20)/out.length);
      const side=cars.map((b,i)=>({...b,y:siding-h,...(rows>1?{x:(W-small*out.length)/2+small*out.indexOf(i)+4,w:small-8}:{})}));
      const last=cars[n-1], size=wide?Math.min(140,first-h-16):Math.min(W*.48,first-h-30);
      const sign={x:wide?W*.4-size/2:(W-size)/2,y:wide?6:Math.max(10,(first-h-size)*.4),w:size,h:size};
      const pull=wide?{x:W*.82-56,y:2,w:112,h:first-unit*.92-10}:{x:W/2-56,y:H-foot+8,w:112,h:foot-14};
      layout={cars,side,rails,siding,unit,engine:{x:last.x+unit-2,w:unit*1.2},sign,lever:pull,foot,turn:turnBox(wide)};
    },
    down(e,p) {
      if(hit(layout.sign,p,10)) { stopVoice();return speakWord(task.word); }
      if(phase!=="build") return;
      if(hit(layout.lever,p,4)) return grabLever(e,depart);
      const i=task.cars.findIndex((_,k)=>hit(spot(k),p,3));
      if(i<0) return;
      const from=spot(i), out=off.has(i);
      stopVoice();tone(560,230,.12,.09,0,"triangle");
      gesture=KidsSafeDrag.begin(e,{
        onMove(event,{moved}) {
          const q=point(event);
          if(moved) dragged={i,x:from.x+q.x-p.x,y:from.y+q.y-p.y};
        },
        onCancel() { dragged=null; },
        onEnd(event,{moved}) {
          const held={...from,...dragged}, dy=point(event).y-p.y;
          dragged=null;
          if(!moved || (out?dy<-20:dy>20)) toggle(i,held);
          else slide(i,held,spot(i));
        }
      });
    },
    draw() {
      const {cars,rails,siding,unit,engine:front,sign,foot}=layout, wide=!foot;
      const ride=phase==="ride"?eased(Math.min(1,(gameTime-rideAt)/2400)):0, distance=loop(rails)*ride;
      hillside(rails[0]-cars[0].h*1.1);
      station(sign,wordKey(task.word),1+.13*Math.sin(Math.min(1,(gameTime-popAt)/460)*Math.PI),showWord);
      lamps(W-7,26);
      for(const y of rails) ledge(y,cars[0].h+12);
      yard(siding);
      const scale=unit*.0118, bump=10*Math.sin(Math.min(1,(gameTime-bumpAt)/430)*Math.PI);
      along(rails.length-1,front.x,front.w,rails,distance,(x,y)=>smoke(x,y,scale,ride));
      const glow=lit>=0?(kept?kept.cars[lit]:lit):-1;
      if(!kept) cars.forEach((b,i)=>{
        if(!off.has(i) && dragged?.i!==i) return;
        c.setLineDash([7,5]);
        rect(b.x,b.y,b.w,b.h-3,12,"#fffde499","#35645c",2.5);
        c.setLineDash([]);
      });
      task.cars.forEach((text,i)=>{
        if(off.has(i) || dragged?.i===i) return;
        const to=spot(i), b=slid(i,to);
        along(to.row,b.x,b.w,rails,distance,(x,y)=>wagon({...b,x,y:y-b.h+b.y-to.y},text,glow===i,distance+b.x-to.x,true));
      });
      along(rails.length-1,front.x,front.w,rails,distance,(x,y)=>at(x,y-bump,scale,()=>engine(distance/(13*scale))));
      for(const i of off) if(dragged?.i!==i) wagon(slid(i,spot(i)),task.cars[i],glow===i,0,true);
      // Na pierwszych planszach strzałki pokazują kierunek ruchu, pod każdym wagonem tak samo.
      if(phase==="build" && routes.detach.indexOf(level)<2 && !step && !stats.moves) for(const b of cars)
        path(`M${b.x+b.w/2-12} ${b.y+b.h+46+8*pulsing()}l12 12l12-12`,null,"rgba(255,250,220,"+(.55+.45*pulsing())+")",7);
      const {x,y,w,h}=layout.lever;
      if(wide) rect(x-9,y-14,w+18,h+15,16,gradient(y,h,"#22646a","#103944"),"#f7ca71",3);
      else dashboard(H-foot);
      // Dźwignia zaprasza, gdy jest co sprawdzić: ten sam pociąg drugi raz też nie pojedzie.
      if(phase!=="done" || wide) lever(layout.lever,phase==="build" && off.size>0 && word()!==tried);
      if(dragged) wagon({...spot(dragged.i),...dragged},task.cars[dragged.i],true,0,true);
    }
  };
})();

const tickets=(()=>{
  const LETTERS=/SZ|CZ|RZ|CH|DZ|./giu;       // dwuznak to jedna głoska, więc jego litery trzymają się razem
  // Słowa, które mają obrazek, a nie mają stacji.
  const EXTRA={GWIAZDA:"GWIAZ-DA",GNIAZDO:"GNIAZ-DO",PIES:"P-IE-S",STOP:"S-T-O-P",DŁOŃ:"D-Ł-O-Ń"};
  let seats, ghosts, queue, right, capitals, zoom, held, spent, loose;
  const all=()=>task.tickets.flatMap((words,i)=>words.map((_,j)=>[i,j]));
  const seatOf=word=>all().find(([i,j])=>seats[i][j]===word);
  // Żarówki z tego podejścia: pierwsza dzieli bilet, druga zabiera zbędny obrazek. Zostają po „od nowa” i po powrocie.
  const helped=()=>stats.hints-spent;
  const gone=word=>helped()>1 && word===task.spare;
  const away=()=>({...layout.bench[0],x:-layout.bench[0].w-20});
  const place=word=>{
    const at=seatOf(word);
    return gone(word)?away():at?layout.cars[at[0]].seats[at[1]]:layout.bench[queue.indexOf(word)];
  };
  const small=i=>task.chapter>1 && !capitals.has(i);

  // Stacje sylab dzielą słowo na sylaby, stacje głosek na głoski: tak samo dzielimy krótkie słowa.
  function parts(word) {
    return EXTRA[word]?.split("-") || LEVELS.flat().filter(t=>t?.word===word && t.lang==="pl" && t.parts.length>1)
      .map(t=>t.parts).sort((a,b)=>a.length-b.length)[0];
  }
  function text(i,upper=!small(i)) {
    const cut=stats.split===i && helped()>0;
    const words=task.tickets[i].map(word=>{
      if(task.chapter) return cut?parts(word).join("·"):word;
      return parts(word).map(part=>cut?part.match(LETTERS).join("·"):part).join(cut?" ":"·");
    });
    return upper?words.join(" I "):words.join(" i ").toLowerCase();
  }
  // Napis ma stałą wysokość, najwyżej się ścieśnia. Kolory głosek zostają na wielkich literach.
  function print(string,x,y,size,limit,plain) {
    c.font="700 "+size+"px Bilet, sans-serif";
    const bits=string.match(LETTERS), wide=bits.map(bit=>c.measureText(bit).width), gap=size*.05;
    const total=wide.reduce((a,b)=>a+b,gap*(bits.length-1)), s=Math.min(1,limit/total);
    c.font="700 "+size*s+"px Bilet, sans-serif";
    c.textBaseline="alphabetic";c.textAlign="left";
    let left=x-total*s/2;
    bits.forEach((bit,k)=>{
      const soft=/i/i.test(bit) && k>0 && /[aąeęoóuy]/i.test(bits[k+1] || "");
      c.fillStyle=bit==="·"?"#c98b1f":plain?ink:!soft && /[aąeęioóuy]/i.test(bit)?"#1166bf":"#cc372e";
      c.fillText(bit,left,y+size*s*.36);
      left+=(wide[k]+gap)*s;
    });
  }
  function paper(b,i,upper,bright) {
    // Na odwrocie małego biletu są wielkie litery. Zapowiada je zagięty róg.
    const fold=task.chapter>1?Math.min(b.h*.36,52):0, x=b.x+b.w-fold, y=b.y+b.h-fold;
    const n=Math.round(b.h/15), d=b.h/n, r=d*.27;
    c.beginPath();c.moveTo(b.x,b.y);c.lineTo(b.x+b.w,b.y);
    for(let k=0;d*(k+1)<=b.h-fold+1;k++) c.arc(b.x+b.w,b.y+d*(k+.5),r,-Math.PI/2,Math.PI/2,true);
    c.lineTo(b.x+b.w,y);c.lineTo(x,b.y+b.h);c.lineTo(b.x,b.y+b.h);
    for(let k=n-1;k>=0;k--) c.arc(b.x,b.y+d*(k+.5),r,Math.PI/2,-Math.PI/2,true);
    c.closePath();
    c.save();c.shadowColor="#0b2a3a66";c.shadowBlur=7;c.shadowOffsetY=3;
    paint(bright?gradient(b.y,b.h,"#fffbd0","#ffe58a"):upper===task.chapter<2?gradient(b.y,b.h,"#fffef4","#f8ebc8"):gradient(b.y,b.h,"#f4fbff","#d5e9f3"));
    c.restore();paint(null,"#a98343",1.4);
    path(`M${b.x+r+5} ${b.y+5}H${b.x+b.w-r-5}${fold?`V${y-3}M${x-3} ${b.y+b.h-5}`:`V${b.y+b.h-5}`}H${b.x+r+5}Z`,null,"#c9a45c90",1.2);
    if(fold) {
      path(`M${x} ${b.y+b.h}L${b.x+b.w} ${y}L${x+3} ${y-1}Q${x-1} ${y-1} ${x-1} ${y+3}Z`,upper?gradient(y,fold,"#fffef4","#efdcae"):gradient(y,fold,"#e9f6fd","#a9cde0"),"#8a7a58",1.4);
      if(fold>40) print(upper?"a":"A",x+fold*.3,y+fold*.33,fold*.46,99,true);
    }
    print(text(i,upper),b.x+b.w/2-fold*.3,b.y+b.h/2,Math.min(b.h*.71,layout.size*(b.h>100?2:1)),b.w-2*r-12-fold*.6,task.chapter>1 && !upper);
  }

  function seatAt(p,word) {
    const i=layout.cars.findIndex((b,k)=>!right.has(k) && hit(b,p,6));
    if(i<0) return null;
    const near=layout.cars[i].seats.map((s,j)=>({j,far:Math.abs(p.x-s.x-s.w/2)+(seats[i][j] && seats[i][j]!==word?1e3:0)}));
    return [i,near.sort((a,b)=>a.far-b.far)[0].j];
  }
  // Zajęte miejsce się zamienia: obrazek stamtąd idzie tam, skąd przyszedł nowy.
  function sit(word,to,from) {
    const old=seatOf(word), other=to && seats[to[0]][to[1]];
    const was=other && other!==word?place(other):null;
    if(old) seats[old[0]][old[1]]="";
    if(to) {
      seats[to[0]][to[1]]=word;ghosts[to[0]][to[1]]="";
      if(was && old) seats[old[0]][old[1]]=other;
    }
    if(was) slide(other,was,place(other));
    slide(word,from,place(word),200);
    if(String(old)!==String(to || undefined)) {
      stats.moves++;
      KB.logAction("seat",{level:level+1,step,card:word,ticket:to?to[0]:-1});
    }
    tone(330,170,.1,.11,0,"triangle");
  }
  // Obrazek zeskakuje na peron, a w wagonie zostaje po nim blady ślad.
  function hop(i,j) {
    const word=seats[i][j], from=place(word);
    seats[i][j]="";ghosts[i][j]=word;
    slide(word,from,place(word),620,60);
  }
  function thud() { tone(230,520,.22,.1,0,"triangle");later(560,()=>tone(150,90,.1,.12,0,"triangle")); }
  // Po pierwszej złej próbie zeskakują wszystkie obrazki, w ciszy: te, które by zostały, zdradzałyby resztę.
  // Dopiero od drugiej pociąg czyta bilety na głos, a zeskakuje tylko to, co siedzi źle.
  function depart() {
    if(all().some(([i,j])=>!seats[i][j])) {
      loose=gameTime;clack();
      return false;
    }
    phase="listen";zoom=null;sync();
    ratchet();rumble(.6);later(260,chuff);later(620,chuff);
    KB.logAction("ride",{level:level+1,step,seats:seats.map(row=>row.join("+"))});
    const wrong=all().filter(([i,j])=>!task.tickets[i].includes(seats[i][j])), quiet=wrong.length && !stats.tries;
    let time=950;
    if(wrong.length) {
      for(const [i,j] of wrong) KB.logAction("mistake",{level:level+1,step,card:seats[i][j],ticket:i});
      if(quiet) stats.tries=1;
      else stats.voiced=true;
      persist();
    }
    // Bilet czytany na głos: nieprzeczytane sylaby idą w dług. Po cichej próbie dziecko czyta jeszcze raz samo.
    if(!quiet) owe(syllablesOf(task),task.tickets.flatMap((words,i)=>words.filter(word=>!seats[i].includes(word))).flatMap(split));
    if(quiet) later(time,()=>{ for(const [i,j] of all()) hop(i,j);thud(); });
    else task.tickets.forEach((words,i)=>{
      if(right.has(i)) return;
      later(time,()=>{ lit=i;stopVoice();words.forEach((word,k)=>speakWord(word,k>0)); });
      time+=1500*words.length;       // najdłuższe nagranie słowa kończy się po 1,4 s
      later(time,()=>{
        const off=wrong.filter(([k])=>k===i);
        if(!off.length) { right.add(i);tone(1568,1568,.32,.05,.03);noise(.04,.5,2700,"bandpass");return; }
        for(const [,j] of off) hop(i,j);
        thud();
      });
    });
    later(time+680,()=>{
      lit=-1;
      if(wrong.length) {
        phase="build";bumpAt=gameTime;clack();sync();
        // Zbędny obrazek w wagonie to dwie pomyłki: przez niego właściwy został na peronie.
        return missed(Math.max(2,wrong.length));
      }
      phase="ride";rideAt=gameTime;whistle();
      for(let i=0;i<9;i++) later(350+i*250,chuff);
      later(2800,()=>{ bell();arrive(); });
    });
    return true;
  }
  function wagonOf(i,x,y,turn) {
    const b=layout.cars[i], foot=b.y+b.h-15;
    c.save();c.translate(x-b.x,y-b.rail);
    oval(b.x+b.w/2,b.rail+1,b.w*.5,4,"#00000040");
    line(b.x-9,foot+2,b.x+b.w+9,foot+2,ink,5);
    for(const f of [.08,.19,.81,.92]) wheel(b.x+b.w*f,b.rail-10,10,turn/10);
    rect(b.x+2,foot-6,b.w-4,10,4,ink);
    rect(b.x,b.y+5,b.w,foot-b.y-8,12,gradient(b.y,b.h,"#b9d6e8","#6fa1c2","#3f7093"),"#294a63",2.5);
    rect(b.x+4,b.y+13,b.w-8,3,1.5,"#ffffff66");
    for(let k=b.x+16;k<b.x+b.w-8;k+=24) dot(k,foot-10,1.7,"#d3e5f0","#2b4d66",.8);
    rect(b.x-2,b.y,b.w+4,9,4,gradient(b.y,9,"#e4f1f8","#8fb4ca"),"#33596f",1.6);
    b.seats.forEach((s,j)=>{
      const word=seats[i][j], over=held?.to && held.to[0]===i && held.to[1]===j;
      rect(s.x,s.y,s.w,s.h,12,gradient(s.y,s.h,"#16384a","#34667f"),over?gold:"#20465a",over?4:2);
      rect(s.x+3,s.y+s.h-9,s.w-6,6,3,"#a9743c");
      if(ghosts[i][j] && !word) {
        c.globalAlpha=.36;at(s.x+s.w/2,s.y+s.h/2,s.w*.8/100,()=>at(-50,-50,1,ART[wordKey(ghosts[i][j])]));c.globalAlpha=1;
      }
      if(!word || held?.word===word) {
        const shake=Math.max(0,1-(gameTime-loose)/420)*7*Math.sin((gameTime-loose)/32);
        c.setLineDash([6,5]);
        rect(s.x+6+shake,s.y+6,s.w-12,s.h-12,9,null,"rgba(255,244,200,"+(phase==="build" && routes.tickets.indexOf(level)<2 && !stats.moves?.4+.6*pulsing():.6)+")",2.4);
        c.setLineDash([]);
      } else card(slid(word,place(word)),word);
    });
    const t=b.ticket;
    at(t.x+t.w/2,t.y+t.h/2,lit===i?1.05:1,()=>at(-t.x-t.w/2,-t.y-t.h/2,1,()=>paper(t,i,!small(i),lit===i)));
    if(right.has(i)) star(t.x+t.w-3,t.y+3,13,gold);
    c.restore();
  }
  return {
    cue:()=>"tickets",
    pictures:"🚂 🎫",
    legend:[["LAS","ticket","Bilet","Ticket"],["las","flip","Odwrót","Back"],["☀️","picture","Obrazek","Picture"],LEVER],
    load() {
      spent=saved.hintsAtWin?.[level] | 0;
      seats=task.tickets.map(words=>words.map(()=>""));
      ghosts=task.tickets.map(words=>words.map(()=>""));
      queue=shuffle(task.cards.slice());
      right=new Set();capitals=new Set();
      if(step) delete stats.split;       // bilety, które wracają, stoją w innej kolejności
      zoom=held=null;loose=-1e4;slides.clear();
    },
    clue() {
      if(helped()) {
        const from=place(task.spare), at=seatOf(task.spare);
        if(at) seats[at[0]][at[1]]="";
        slide(task.spare,from,away(),700,30);
        tone(420,260,.3,.09,0,"triangle");
        return;
      }
      const free=task.tickets.map((_,i)=>i).filter(i=>!right.has(i)).sort((a,b)=>text(b).length-text(a).length);
      lit=stats.split=free.find(i=>seats[i].includes("")) ?? free[0];
      later(900,()=>{ lit=-1; });
      rustle();
    },
    arrange(wide) {
      const n=task.tickets.length, pair=task.tickets[0].length>1, count=task.cards.length;
      const benchW=wide?W*.82-62:W-10, size=Math.min(benchW/count-7,wide?H*.27:94), foot=wide?0:Math.min(134,H*.17);
      const deck=wide?H-size-26:H-foot-size-32;
      const cars=[], rails=[];
      if(wide) {
        rails.push(deck-22);
        const w=Math.min((W-118)/n-9,pair?330:250), left=W-112-(w+9)*n;
        const seat=Math.min(76,rails[0]-108);
        task.tickets.forEach((words,i)=>{
          const x=left+(w+9)*i, h=seat+101, y=rails[0]-h, gap=8, row=words.length*(seat+gap)-gap;
          cars.push({row:0,x,y,w,h,rail:rails[0],ticket:{x:x+5,y:y+11,w:w-10,h:64},
            seats:words.map((_,j)=>({x:x+(w-row)/2+j*(seat+gap),y:y+81,w:seat,h:seat}))});
        });
      } else {
        // Lokomotywa jedzie najwyżej, a wagony wspinają się za nią: pierwszy bilet jest tuż pod nią.
        const top=Math.min(102,H*.135), step=Math.min(pair?205:172,(deck-8-top)/n);
        for(let r=n;r>=0;r--) rails.push(top+step*r);
        task.tickets.forEach((words,i)=>{
          const rail=top+step*(i+1), h=step-17, x=8, w=W-16, y=rail-h;
          const seat=pair?h-96:h-42, gap=12, row=words.length*(seat+gap)-gap;
          cars.push({row:n-1-i,x,y,w,h,rail,
            ticket:pair?{x:x+5,y:y+13,w:w-10,h:64}:{x:x+seat+18,y:y+(h-80)/2+6,w:w-seat-27,h:64},
            seats:words.map((_,j)=>pair?{x:x+(w-row)/2+j*(seat+gap),y:y+82,w:seat,h:seat}:{x:x+9,y:y+15,w:seat,h:seat})});
        });
      }
      const step=benchW/count, middle=(cars[0].y+cars[n-1].rail)/2;
      const bench=task.cards.map((_,k)=>({x:5+step*(k+.5)-size/2,y:deck+15,w:size,h:size}));
      const scale=wide?.92:.95;
      layout={cars,rails,bench,deck,foot,size:45,
        engine:{row:rails.length-1,x:W-106*scale-2,w:106*scale,scale},
        zoom:wide?{x:W/2-250,y:14,w:500,h:150}:{x:10,y:middle-88,w:W-20,h:176},
        lever:wide?{x:W*.82-52,y:deck+2,w:104,h:H-deck-4}:{x:W/2-56,y:H-foot+7,w:112,h:foot-13},
        turn:wide?{x:W-74,y:deck+18,w:66,h:66}:turnBox()};
    },
    down(e,p) {
      if(zoom && phase==="build") {
        rustle();
        if(hit(layout.zoom,p)) {
          if(task.chapter<2) zoom=null;
          else { capitals.delete(zoom.i) || capitals.add(zoom.i);zoom.turned=gameTime; }
          return;
        }
        zoom=null;
      }
      const word=queue.find(w=>!gone(w) && hit(place(w),p,3)), i=layout.cars.findIndex(b=>hit(b.ticket,p,2));
      if(!word && i>=0) {
        // Po przyjeździe bilety są już przeczytane, więc można ich posłuchać jeszcze raz.
        if(phase!=="build") {
          stopVoice();lit=i;later(900,()=>{ lit=-1; });
          return task.tickets[i].forEach((w,k)=>speakWord(w,k>0));
        }
        zoom={i,at:gameTime,turned:-Infinity};rustle();
        KB.logAction("ticket",{level:level+1,step,ticket:i});
        return;
      }
      if(!word) {
        if(phase==="build" && hit(layout.lever,p,4)) grabLever(e,depart);
        return;
      }
      speakWord(word);tone(560,230,.12,.06,0,"triangle");
      const seat=seatOf(word), from=place(word);
      if(phase!=="build" || seat && right.has(seat[0])) return;
      gesture=KidsSafeDrag.begin(e,{
        onMove(event,{moved}) {
          const q=point(event), size=layout.bench[0].w;
          if(moved) held={word,x:q.x-size/2,y:q.y-size*.7,w:size,h:size,to:seatAt(q,word)};
        },
        onCancel() { if(held) slide(word,held,from,200);held=null; },
        onEnd(event) {
          const box=held;
          held=null;
          if(box) sit(word,seatAt(point(event),word),box);
        }
      });
    },
    draw() {
      const {cars,rails,bench,deck,foot,engine:front}=layout, wide=!foot;
      const ride=phase==="ride"?eased(Math.min(1,(gameTime-rideAt)/2800)):0;
      const nudge=phase==="listen"?9*eased(Math.min(1,(gameTime-pullAt)/700)):9*Math.max(0,1-(gameTime-bumpAt)/300);
      const distance=loop(rails)*ride+(ride?0:nudge);
      hillside(wide?rails[0]-62:rails[rails.length-1]-34);
      const height=wide?104:cars[0].h+8;
      for(const y of rails.slice().reverse()) ledge(y,y===rails[rails.length-1] && !wide?92:height);
      along(front.row,front.x,front.w,rails,distance,(x,y)=>smoke(x,y,front.scale,ride));
      cars.forEach((b,i)=>along(b.row,b.x,b.w,rails,distance,(x,y)=>wagonOf(i,x,y,distance)));
      along(front.row,front.x,front.w,rails,distance,(x,y)=>at(x,y,front.scale,()=>engine(distance/(13*front.scale))));
      // peron
      rect(0,deck,W,H-deck,0,gradient(deck,bench[0].h+30,"#f3e9d4","#d9c6a2"));
      for(let x=W/12;x<W;x+=W/6) line(x,deck+13,x,deck+bench[0].h+30,"#b79f7840",1.5);
      rect(0,deck,W,4,0,"#fffaf0");rect(0,deck+6,W,5,0,"#f2bd3a");
      if(!wide) { rect(0,H-foot-8,W,8,0,"#a88e68");dashboard(H-foot); }
      queue.forEach((word,k)=>{
        const b=bench[k];
        oval(b.x+b.w/2,b.y+b.h+1,b.w*.4,4,"#5b482b30");
        if(gone(word) && !slides.has(word)) return;
        if(!seatOf(word) && held?.word!==word) card(slid(word,place(word)),word);
      });
      if(phase!=="done") lever(layout.lever,phase==="build" && all().every(([i,j])=>seats[i][j]));
      // Na pierwszych planszach pusta ramka jedzie z peronu do wagonu: pokazuje gest, nie odpowiedź.
      if(phase==="build" && routes.tickets.indexOf(level)<2 && !stats.moves && !held) {
        const f=(gameTime/2600)%1, a=bench[1], b=cars[0].seats[0], k=eased(Math.min(1,f*1.6));
        c.globalAlpha=Math.sin(Math.PI*Math.min(1,f*1.15))*.9;
        rect(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.w+(b.w-a.w)*k,a.h+(b.h-a.h)*k,14,"#fff4b03a","#ffdf55",4);
        c.globalAlpha=1;
      }
      if(held) card(held,held.word,true);
      if(zoom) {
        const b=layout.zoom, f=Math.min(1,(gameTime-zoom.at)/200), t=Math.min(1,(gameTime-zoom.turned)/260);
        const upper=t<.5?small(zoom.i):!small(zoom.i), k=.7+.3*eased(f);
        c.save();c.translate(b.x+b.w/2,b.y+b.h/2);
        c.scale(k*Math.max(.04,Math.abs(Math.cos(Math.PI*t))),k);c.translate(-b.x-b.w/2,-b.y-b.h/2);
        paper(b,zoom.i,upper,false);
        c.restore();
      }
    }
  };
})();
const MODES={detach,tickets};
