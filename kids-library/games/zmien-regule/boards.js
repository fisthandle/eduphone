// Plansze rozdziału „Tabelka”, numery 17–48. Zapis: wiersze | kolumny | leżące karty | karty na taśmie | + kosz.
// Kolor: R czerwony, B niebieski, Y żółty, G zielony. Figura: s gwiazda, c koło, t trójkąt, q kwadrat. Cyfra to liczba figur.
// „?” zakrywa tabliczkę, a „/” oddziela wiersze regału albo karty, które przyjadą dopiero po dzwonku.
const LESSONS = {
  table:[
    "s c | R B | . . / . . | Rs Bc Bs Rc",
    "Y B | q s | . . / . . | Bs Yq Ys Bq",
    "t c | B R Y | Bt . . / . . . | Rt Yt Rc Yc",
    "B G Y | q c t | Bq Bc . / . . . / . Yc . | Bt Gq Yq Gt",
    "q t c | Y R G | . Rq . / . . . / . . . | Gc Gt Yc Rt Yq",
    "G B R | t s c | . Gs . / . . . / . . . | Gt Rt Rs Rc Bc Bt"
  ],
  blank:[
    "c q t | R G ?B | . . . / . Gq Bq / . . . | Rc Rt Gc Bt Gt",
    "R ?G Y | c q t | . . . / . . Gt / Yc . . | Rq Rc Yq Gq Rt",
    "t c ?q | ?G B Y | . . . / . . . / Gq . . | Gt Bt Yc Bq Yq Gc",
    "?s ?t ?c | Y G R B | . . Rs . / Yt Gt . . / . Gc . . | Bt Bs Yc Rt Bc",
    "?G ?Y ?R ?B | ?t ?q ?s ?c | . . Gs Gc / . . Ys . / . Rq Rs . / Bt . Bs . | Yq Bc Rt Yc Gt Yt"
  ],
  odd:[
    "R B Y | t s c | . . . / . Bs . / . . . | Rs Bc Yt Rq Rt Rc | +",
    "c ?q t | R B G | . . . / . . Gq / . . Gt | Bq Bc Rc Bt Yc Rt | +",
    "?Y G B | c q ?s | . . Ys / . . . / Bc . . | Yq Bs Gc Bt Gs Bq | +",
    "?t ?c ?s ?q | ?G Y B | Gt . . / . . Bc / . . Bs / . . Bq | Yt Rq Gs Gq Bt Yq | +"
  ],
  gap:[
    "?R ?Y ?G | s t q | Rs . . / Ys . . / Gs Gt Gq | Bt Rc Rq Bq Yq Rt Yc Yt",
    "?q ?t ?c | ?G ?R ?B | Gq . . / Gt Rt Bt / Gc . . | Yc Yq Rq Bc Bs Bq Rc Rs",
    "?G ?R ?B | ?t ?c ?s | . Gc Gs / Rt . Rs / . . Bs | Bc Gq Yt Gt Yc Rc Bq Bt Rq",
    "?B ?G ?Y ?R | ?q ?t ?s | Bq . . / Gq . . / Yq . . / Rq Rt Rs | Yc Rc Ys Gt Bc Bt Yt Gs Bs",
    "?t ?c ?s | ?B ?G ?Y | . Gt . / Bc . Yc / . . Ys | Gc Bq Rt Bt Bs Yq Yt Gq Gs Rs",
    "?s ?t ?q ?c | ?Y ?B ?R | . . Rs / . . Rt / Yq . Rq / . Bc Rc | Ys Bq Gc Bs Yc Gs Gt Gq Bt Yt"
  ],
  count:[
    "3 2 1 | G B R | . . . / Gc2 . . / . . . | Gt Rs3 Rt2 Bq Bs3",
    "c q t | 2 ?3 1 | . Rc3 . / . Gq3 . / . . . | Rc2 Gt3 Bq Bt2 Bc",
    "Y1 B2 B1 | t q c | . . . / . . . / . Bq . | Yq Yt Yc Bq2 Bt2 Bc",
    "B G Y | q2 q3 c3 | Bq2 . . / . Gq3 . / . . . | Bc3 Gc2 Yq3 Bq3 Gq2 Gc3 | +",
    "?3 ?1 ?2 | ?s ?t ?q | . Bt3 Gq3 / Bs . Gq / Ys2 . . | Rs2 Gt Gq2 Gt2 Bq3 Ys3 Gs2 Yt3"
  ],
  flip:[
    "t c q | Y B G | . . . / . . . / . . . | Gt Yc Bq / Yq Bt",
    "G R B | c q s | . . . / Rc . . / . Bq . | Gs Bc / Gq Rq",
    "2 3 1 | q s c | Bq2 . . / . . . / . . . | Bc3 Bq3 Ys2 / Yc Gs",
    "R G ?Y | s ?c q | . . . / . . Gq / . Yc . | Gc Ys Rq / Rc Rs",
    "s ?q t | Y ?B G | . . . / . . Gq / . Bt . | Yq Gs Bs Bc / Ys Gt | +",
    "B3 ?B1 Y1 | c q ?t | . . Bt3 / . . Bt / Yc . . | Yq Bq3 Bc Yt3 / Bq Bc3 | +"
  ]
};
