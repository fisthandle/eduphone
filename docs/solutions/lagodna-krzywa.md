# Łagodna krzywa trudności

Gra uczy, gdy na raz zmienia się jedna rzecz. Trasa dzieli się na rozdziały, a rozdział prowadzi przez trzy kroki: **zobacz** (działa tylko nowość i od razu widać skutek), **zrób sam** (jest z czego wybierać), **zaskoczenie** (to samo w nowej sytuacji).

## Skąd to wiadomo

- **Ta sama gra, inna kolejność zadań.** W badaniu 240 dzieci w wieku 4–5 lat grupa, która dostawała zadania od łatwych do trudnych, robiła średnio 2,5 błędu i odpowiadała po 17 sekundach. Przy przypadkowej kolejności było to 3,3 błędu i 21,5 sekundy ([M. Callaghan, University of California, Irvine](https://escholarship.org/content/qt4rd5s8r1/qt4rd5s8r1.pdf), rozdz. 3). Badanie mierzyło błędy i czas podczas gry, a nie to, co dziecko pamięta po tygodniu.
- **Jeden pomysł na poziom.** Tak budował poziomy reżyser „Super Mario 3D Land”: bezpieczne poznanie, trochę trudniej, zaskoczenie, popis ([wywiad z Koichim Hayashidą](https://www.gamedeveloper.com/design/the-structure-of-fun-learning-from-i-super-mario-3d-land-i-s-director)).
- **Zrobić zamiast przeczytać.** Autor „Plants vs. Zombies” wtapia naukę w grę, rozkłada nowości w czasie i podpowiada tylko temu, komu nie idzie ([10 wskazówek George’a Fana](https://www.gamedeveloper.com/design/gdc-2012-10-tutorial-tips-from-i-plants-vs-zombies-i-creator-george-fan)).
- **Fala zamiast prostej w górę.** Po trudnej planszy albo nowej umiejętności pomaga jedna lub dwie łatwiejsze ([twórca „PuzzleDorf”](https://www.gamedeveloper.com/game-platforms/reflections-on-difficulty-pacing-in-i-puzzledorf-i-); obserwacja z testów, bez liczb).
- **Plan musi pilnować komputer.** Zespół gry o ułamkach „Refraction” zapisuje trasę jako tabelę „pojęcie × plansza”. Plan prowadzony osobno rozjeżdża się z grą po każdej poprawce ([Butler i in., 2013](https://grail.cs.washington.edu/wp-content/uploads/2015/08/butler2013amt.pdf)).

Żadne z tych źródeł nie mówi, ile plansz potrzeba na jeden pomysł. Trzy to nasz wybór: poznaj, przećwicz, użyj inaczej. Gdy zasada jest trudniejsza, daj więcej.

## Jak sprawdzić trasę

Zrób tabelę wszystkich plansz w kolejności, w jakiej widzi je dziecko:

| Kolumna | Czego szukać |
|---|---|
| Co nowego | Dwóch nowości na jednej planszy. Nowości, która pojawia się raz i znika. |
| Najkrótsze rozwiązanie | Skoku długości na początku rozdziału. |
| Udział wygrywających ustawień albo wygrane losowego gracza | Planszy kilka razy trudniejszej od sąsiednich. |
| Zapas (czas, paliwo, liczba części) | Pierwszej planszy z nową rzeczą, na której nie wolno się pomylić ani razu. |

Kolejności pilnuje test. `gentleCurve` z `tests/curve.mjs` dostaje rozdziały i funkcję `uses(plansza)`, która mówi, co trzeba na planszy umieć. Test pada, gdy na jednej planszy dochodzą dwie rzeczy, gdy nowość pojawia się w środku rozdziału albo gdy poprzednia była dopiero na jednej lub dwóch planszach. Ostatnia nowość na trasie też ma mieć trzy plansze. Świadome wyjątki, na przykład jeden popisowy finał, wpisuje się w `fewer`.

`uses` licz z danych planszy albo z rozwiązania, nigdy z ręcznej listy. Lista numerów powtarzałaby błąd autora. W „Przeprawie” solver szuka drogi z zakazem jednej sztuczki, na przykład bez przewożenia kogokolwiek z powrotem. Gdy drogi nie ma, plansza tej sztuczki wymaga. Tak wyszło na jaw, że trzy plansze z początku trasy wymagały dwóch nowych rzeczy naraz, choć na liście wyglądały niewinnie.
