"use strict";
// Plansze z generatora: jednoznaczna kość na start, ślepe strategie przegrywają, trudność zmierzona solverem.
// Zapis: łopaty, f = folia do położenia na piasku albo w = karta wisi, potem szkielety i karty do wyboru.
// Szkielet: gatunek, odwrócony 0/1, ćwiartki obrotu w prawo, rząd i kolumna rogu na piasku : rząd i kolumna odsłoniętej kości na karcie.
const CHAPTERS = [
  // folia tylko do przesunięcia
  [
    "3f tri0012:01",
    "3f stego0001:11",
    "3f kon0030:11",
    "3f tri0011:02",
    "3f bronto0030:02",
    "2f zaba0013:20",
    "2f kon0021:12",
    "2f stego0010:23",
    "2f tri0022:12",
    "2f bronto0000:13"
  ],
  // folię trzeba odwrócić
  [
    "2f ryba0032:11",
    "2f stego1010:22",
    "2f ryba1001:11",
    "2f ptak1020:11",
    "2f bronto1030:11",
    "2f ryba1000:10",
    "2f ptak1002:21",
    "2f tri1041:12",
    "2f ptak0023:21",
    "2f tri0000:12",
    "2f bronto1021:12",
    "2f kon1011:21",
    "2f stego1031:13",
    "2f kon1021:13"
  ],
  // folię trzeba obrócić
  [
    "2f ryba0202:11",
    "2f cerato0300:11",
    "2f zaba0310:10",
    "2f cerato0320:21",
    "2f kon0100:23",
    "2f zaba0133:22",
    "2f stego0311:12",
    "2f bronto0210:12",
    "2f ptak1303:11",
    "2f tri1124:11",
    "2f ryba1320:10",
    "2f stego1112:24",
    "2f zaba1123:21",
    "2f cerato1123:12"
  ],
  // karta na sznurku: dopasowanie w głowie
  [
    "2w scelido0020:02",
    "2w compso0002:11",
    "2w cerato0012:21",
    "2w compso0001:21",
    "2w cerato0010:22",
    "2w scelido0031:11",
    "2w tri1011:02",
    "2w ryba1011:10",
    "2w tri1022:11",
    "2w kon1030:11",
    "2w stego1020:23",
    "2w kon1012:12",
    "2w ptak1021:11",
    "2w stego1001:24",
    "2w ptak1012:21",
    "2w bronto1011:13"
  ],
  // trzy folie: czyja to kość?
  [
    "2f tri0031:02 ptak,claos,tri",
    "2f scelido1011:12 scelido,zaba,compso",
    "2f iguan1010:11 iguan,stego,compso",
    "2f scelido1040:02 ptak,scelido,stego",
    "2f compso1021:11 tri,ryba,compso",
    "2f iguan1001:12 iguan,tri,zaba",
    "2f claos1032:22 ptak,zaba,claos",
    "2f bronto1000:12 zaba,iguan,bronto",
    "2f claos1022:11 stego,claos,zaba",
    "2f ptak1011:21 iguan,tri,ptak",
    "2f stego1030:12 zaba,stego,kon",
    "2f kon1032:23 tri,kon,ryba",
    "2f cerato1030:12 stego,scelido,cerato",
    "2f compso1020:22 compso,zaba,tri",
    "2f cerato1021:22 ptak,cerato,zaba",
    "2f ryba1030:10 ryba,iguan,claos"
  ],
  // karta na sznurku, szkielet odwrócony albo obrócony
  [
    "2w iguan1030:21",
    "2w ryba1112:11",
    "2w iguan0123:22",
    "2w claos0111:12",
    "2w scelido1100:11",
    "2w zaba1301:21",
    "2w compso1112:21",
    "2w cerato1102:21",
    "2w scelido1001:13",
    "2w compso0311:22",
    "2w bronto1240:13",
    "2w claos1010:21",
    "2w zaba0311:20",
    "2w kon1222:13"
  ],
  // dwa szkielety, trzy łopaty
  [
    "3f iguan0000:12+claos1030:21 iguan,claos",
    "3f zaba1002:12+iguan1032:22 zaba,iguan",
    "3f tri1010:02+scelido0030:13 scelido,tri",
    "3f claos0010:22+ptak1003:21 ptak,claos",
    "3f cerato0001:21+compso1030:21 cerato,compso",
    "3f scelido1040:11+claos0001:21 scelido,claos",
    "3f iguan1002:12+ryba0032:10 ryba,iguan",
    "3w cerato0011:11+scelido1041:12 cerato,scelido",
    "3w compso0032:22+kon1002:12 kon,compso",
    "3w bronto0010:13+tri1040:12 bronto,tri",
    "3w compso1001:21+stego0030:12 compso,stego",
    "3w kon1021:12+bronto0001:11 bronto,kon",
    "3w stego1001:24+ptak0032:21 ptak,stego",
    "3w zaba0031:21+cerato1001:21 zaba,cerato"
  ],
  // dwa szkielety, cztery karty, obroty
  [
    "3f claos1200:11+iguan0311:21 cerato,iguan,compso,claos",
    "3f scelido1310:13+tri1314:12 ptak,tri,scelido,cerato",
    "3f stego0300:13+claos1323:12 zaba,ryba,claos,stego",
    "3f compso1102:22+zaba1330:20 zaba,cerato,ryba,compso",
    "3w scelido0314:02+ptak0210:11 zaba,scelido,iguan,ptak",
    "3w bronto1241:11+kon0102:21 kon,bronto,compso,tri",
    "3w tri1212:02+iguan1121:21 iguan,zaba,claos,tri",
    "3w ryba1310:11+tri0104:12 ryba,stego,zaba,tri",
    "3w stego1103:01+iguan0310:12 compso,iguan,stego,scelido",
    "3w compso0310:21+scelido1304:12 compso,zaba,tri,scelido",
    "3w ryba0313:10+claos1300:21 ryba,zaba,cerato,claos",
    "3w zaba0310:22+cerato0202:22 zaba,cerato,tri,iguan"
  ]
];
// Droga przez plansze. Rozdział o odwracaniu zaczyna ta, która tego ruchu wymaga. Numery zostają, bo pod nimi są zapisane zaliczone plansze.
const PATH = CHAPTERS.flat().map((_,i) => i+1);
PATH.splice(10,2,12,11);
