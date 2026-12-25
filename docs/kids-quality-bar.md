# Standard jakości gier edukacyjnych (Pixel 8a) i mapa pokrycia STEM

Dokument do projektowania i odbioru gier w `kids-library/games/`. Progi rubryki to decyzje projektowe. Ich osiągnięcie nie dowodzi skuteczności dydaktycznej gry. [Próby poza ekranem, granice modeli i źródła](solutions/edukacja-5-7.md).

## 1. Bramka „zero slopu” — wymagania obowiązkowe (Core Bar)

Każda gra musi spełnić **wszystkie** punkty przed wgraniem na telefon:

1. **Najpierw cel.** Raz przy wejściu do gry pokaż kartę z obrazkami i jednym krótkim celem czytanym przez lektora (3–7 słów na pierwszej planszy). „▶ Graj” ucisza lektora i odsłania planszę. Na karcie i podczas gry „?” otwiera pełną instrukcję. W niej 🔊 powtarza zasady, a dotknięcie obrazka objaśnia działanie przycisku bez wykonywania ruchu. Kolejne poziomy zaczynają się bez karty.
2. **Brak kar i „Game Over”, ale prawdziwe konsekwencje fizyczne:** błąd to zrozumiały skutek w świecie (dźwig przechyla się na żywo, woda napiera na bramę, przelewa się na łąkę, bezpiecznik rozłącza obwód, paczka rozbija się na murze) z możliwością wycofania i poprawy — nigdy kara czasowa ani zablokowanie rundy, ale też **nigdy puchar za ślepe klikanie**.
3. **Stabilny start, łagodna krzywa i brak klonów:** obiekt startuje w punkcie wyjścia (nie gotowy nad celem!). Jedna nowa rzecz naraz, każda w swoim rozdziale: najpierw plansza, na której od razu widać, jak działa, potem ta sama rzecz z wyborem i w nowej sytuacji. Łączenie dopiero po osobnym ćwiczeniu, najtrudniejsze plansze na finał ([łagodna krzywa](solutions/lagodna-krzywa.md)). Zero lustrzanych wypełniaczy.
4. **Nieoczywistość, brak ściąg i zakaz „wszystko na maksa”:** gdy dziecko zna już sterowanie (zwykle od 5. kroku), „więcej” ma realny koszt lub limit (budżet, przechył w tył, waga własna, grzanie, mielizna, selektywne pole). Żadnych ściąg przed próbą (kropki z magnesem, cyfrowy czas pod tarczą, ↑/↓ i Hz przed szarpnięciem, pasek liczący monety, identyczna ikona w pytaniu i odpowiedzi, auto-kursor, lektor-spoiler).
5. **100% gwarancji przechodności + test anty-banału:** każdy poziom L1..N musi zostać potwierdzony automatycznym przejściem (zero fizycznie niemożliwych plansz!), a boty („wszystko na maksa”, „klikaj po kolei”, „1 stały cykl”, „bez dźwięku”) muszą przegrywać na ocenianych planszach od 5. kroku. Plansza „zobacz”, której nie da się naprawdę przegrać, ma `practice:true`.
6. **Maksymalna plansza i spójne UI:** `align-items: stretch` + `ResizeObserver`, klikalna legenda każdego przycisku pod niebieskim `?` (zawsze na końcu paska), dotykowe cele ≥ 44–64 px.
7. **Bezpieczny dotyk i gesty:** przeciąganie przez `window.KidsSafeDrag` (`pointercancel`/`blur` zawsze cofa element, nigdy go nie upuszcza w przypadkowym miejscu); `GameActivity` blokuje pojedynczy przypadkowy gest `Back` z krawędzi ekranu.
8. **100% offline i zero sieci:** ścisłe CSP (`default-src 'none'`, brak zewnętrznych URL-i), przechodzi `make check` (`tests/test_kids_e2e_flow.mjs`, `tests/test_kids_games_soak.mjs`, `./kids/kidsctl.sh validate`).

### Lista czerwonych flag — błędy ZAKAZANE (każdy = natychmiastowe odrzucenie gry!)

| Zakazany wzorzec (realnie wykryty w audycie 52 gier; dziś katalog ma 61) | Jak robić dobrze |
|---|---|
| **Start w celu / cutscenka** (skrzynia już wisi nad barką, przycisk „Podnieś” odpala animację) | Start przy wieży → dziecko podnosi, przesuwa na żywo (widzi narastający przechył), stawia i odczepia hak |
| **Strategia „wszystko na maksa”** (szerokie nogi + maks przeciwwaga, wszystko ON, maks zwojów, stal wszędzie) | Każde „za dużo” ma fizyczną cenę: przechył w tył przy pustym haku, zalana łąka, grzanie cewki, przepalenie 6V, ciężar własny stali, budżet |
| **Ściąga na ekranie** (kropki z magnesem, cyfry pod zegarem, ↑/↓ i Hz przed szarpnięciem, pasek monet, ikona = odpowiedź) | Ukryj podpowiedzi przed próbą; pokazuj wynik lub **ślad poprzedniej próby** dopiero PO działaniu dziecka |
| **Natychmiastowa ocena każdego kliku + blokada trafień** (klikanie po kolei wygrywa 100% bez myślenia) | Pozwól ułożyć pełną odpowiedź/konstrukcję/skreślenia, oceniaj dopiero po „Sprawdź” / wykonaniu testu |
| **Lektor zdradza ruch, powtarza instrukcję na każdej planszy lub podwójnie chwali** | Pokaż zjawisko obrazem i dźwiękiem. Stałą instrukcję czytaj najwyżej na dwóch różnych planszach podczas jednej wizyty. Po resecie pomiń znaną instrukcję. Zachowaj odczyt nowego celu i powtórki na żądanie. Stosuj [zasady lektora z pkt 6](../AGENTS.md#zasady-projektowania-gier-html5-obowiązkowe). |
| **Jednoczynnościowa układanka zamiast odkrywania** („pchnij raz tłok → konfetti!”) | **Wieloetapowe konstruowanie i naprawa:** dziecko samo wymienia części w przekroju (powietrze vs olej, cylindry, zawór zwrotny, sprężyna bezpieczeństwa) |
| **Karanie poprawnej fizyki** (pływająca miska odrzucona, sprytna trasa do dzwonka zignorowana, zestaw bez wiatraka odrzucony) | Warunek wygranej ZAWSZE wynika z modelu fizycznego/logicznego, nigdy ze sztywnego ID rozwiązania autora |
| **Rząd podpisanych przycisków dla 5-latka** (`Zawór L`, `Brama P`, `Tłok A`) | Dotykaj i przeciągaj bezpośrednio bramę, koło zaworu, statek, wózek, nogi, strzykawkę na scenie. Przycisk, który zostaje, mówi rysunkiem malowanym tym samym kodem co plansza. Samo słowo na przycisku albo wolty, waty i stopnie na pierwszej planszy zatrzymuje Flow 1 |
| **Niesprawdzona geometria poziomów** (statek za szeroki na metę, łódź szersza niż szczelina) | Każdy poziom L1..N przechodzi automatyczny solver/test E2E w Chromium zanim kod trafi do repo |
| **Zatruwanie `MasteryRules`** (4× L1 albo 24× klik „Zrobione!” nabija „Opanowane”) | Liczy się połowa różnych plansz całej trasy (`KidsCourse`), a zgadywanie nie zalicza plansz; aktywności bez weryfikacji logują `level=0` |

## 2. 12-punktowa rubryka oceny (0 / 1 / 2 na oś, max 24, próg ≥ 18)

Oznaczone ⚠️ są kryteriami **auto-fail** (wynik `0` blokuje wydanie niezależnie od sumy):

1. **Sens edukacyjny ⚠️** — nazwij jedną zasadę. W karcie `learning` zapisz cel, próbę w domu, widoczne zachowanie i wariant ze zmianą warunku.
2. **Słownictwo w kontekście** — wprowadza konkretne słowa (np. *podpory*, *śluza*, *zawór*, *nurt*, *kontynent*) i łączy je z działaniem dziecka.
3. **Aktywne konstruowanie** — dziecko samo manipuluje światem (przestawia, buduje, układa kamienie, równoważy), zamiast biernie wybierać 1 z 4.
4. **Luka STEM (Coverage value)** — wnosi nowy obszar z poniższej tabeli zamiast dublować to, co już jest dobrze pokryte.
5. **Jasność celu** — sprawdź podczas zabawy, czy dziecko wie, co można zrobić po usłyszeniu pierwszego zdania. Sam limit słów nie rozstrzyga tej kwestii.
6. **Dopasowanie trudności** — sprawdź możliwość poprawienia próby, powrotu do łatwiejszego zadania oraz wykonania podobnego zadania po zmianie warunku.
7. **Uczciwe wybory** — przy zadaniach z liczbami ranga poprawnej odpowiedzi jest losowana równomiernie (`KidsAdaptive.spreadNumberChoices`), bez schematu „kliknij drugą od końca”.
8. **Bezpieczeństwo emocjonalne ⚠️** — brak presji zegara, pochwały nastawione na strategię i wysiłek (*growth mindset*).
9. **Ergonomia motoryczna** — duże przyciski, wybaczające strefy upuszczenia, natychmiastowa reakcja (< 100 ms).
10. **Spokój sensoryczny** — unikaj migotania i zbędnych wypowiedzi. Gry, w których dziecko rozróżnia słowa, tony lub rytm, oznacz `learning.listening: true`, aby wstrzymać muzykę w tle.
11. **Spójność wizualna i głosowa** — wyraźna grafika Canvas/SVG bez „surowego emoji-slopu”, spójny pasek narzędzi i ciepła narracja.
12. **Niezawodność techniczna ⚠️** — brak błędów konsoli, odporność na wieloklik i obrót ekranu, pełna telemetria (`KB.logAction` / `KB.logLevel`).

## 3. Mapa tematów i pytania do obserwacji

| Obszar | Gry | Liczba | Co można sprawdzić w kolejnej zabawie |
|---|---|---|---|
| **Fizyka, mechanika i inżynieria** | `port-i-dzwig`, `kola-zebate`, `rzeka-i-sluza`, `stocznia-i-lodz`, `koparka-hydrauliczna`, `mosty-i-kratownice`, `wahadlo-przesylka`, `wynalazki-misia` | 8 | Czy dziecko zmienia tylko jeden warunek, przewiduje skutek i koryguje konstrukcję? |
| **Elektryczność, magnetyzm i energia** | `warsztat-elektryka`, `elektromagnes-zlomowisko`, `wiatrak-i-pradnica` | 3 | Czy potrafi wskazać całą drogę prądu na papierowym modelu? |
| **Chemia** | `atomy-na-lodzie` | 1 | Czy z plasteliny i patyczków ułoży cząsteczkę bez wolnych wiązań i powie, dlaczego jest gotowa? |
| **Optyka, kosmos, Ziemia i biologia** | `teatr-cieni`, `lustra-i-peryskop`, `kosmodrom-orbity`, `fabryka-pogody`, `piaskownica-materialow`, `cialo-i-roslina`, `kto-kogo-karmi`, `szkielet-pod-ziemia` | 8 | Czy potrafi odwrócić zmianę położenia cienia i opisać, co zmieniło? |
| **Akustyka, twórczość i misje poza ekranem** | `wnetrze-pianina`, `warsztat-tworczy`, `misje-poza-ekranem` | 3 | Czy odtwarza kierunek dźwięków albo sprawdza własny wariant? Misje poza ekranem mają wyłącznie samoocenę. |
| **Geografia i świat** | `geografia-mario`, `wyspy-i-gory` | 2 | Czy rozpoznaje ten sam teren na mapie o innej skali? |
| **Logika, dedukcja, uwaga i odwrócenie ról** | `wyjedz-autkiem`, `szachy-mario`, `warcaby-trener`, `cztery-w-rzedzie`, `przeprawa-rzeka`, `przelewanie-butelek`, `pomoz-robotowi`, `kolorowe-szybki`, `doprowadz-wode`, `labirynt-palcem`, `tangram-ksztalty`, `sudoku-mario`, `klocki-mario`, `wieza-rur`, `skarb-mario`, `akademia-detektywa`, `zmien-regule`, `popraw-misia`, `niespodzianka`, `budowle-i-cienie` | 20 | Czy odnajduje pierwszy błędny krok lub poprawne rozwiązanie inne niż podane w przykładzie? |
| **Matematyka konkretna, algebra, czas i ekonomia** | `waga-z-klockami`, `sad-i-skrzynki`, `krojownia-ulamki`, `wzory-i-rytmy`, `policz-zwierzatka`, `zegar-i-dzien`, `port-przedsiebiorcy`, `winda-i-pietra` | 8 | Czy zachowuje liczbę po zmianie układu przedmiotów albo sposobu zapłaty? |
| **Czytanie i język angielski (PL/EN)** | `pociag-glosek`, `czytanie-przygoda`, `slowka-mario`, `film-misia`, `wieza-muzykantow`, `znajdz-pary` | 6 | Czy rozumie znane słowo po zamianie obrazków miejscami i dobiera do usłyszanego słowa inne na tę samą głoskę? |
| **Pamięć, symetria, rozgrzewka (*starter*)** | `lustro-kolorow`, `uloz-obrazek` | 2 | Czy rozpoznaje odbicie po zmianie odległości od osi? |

## 4. Kolejne kierunki rozwoju (po obserwacji telemetrii)

1. **Obserwacja gry i zabawy poza ekranem** — sprawdź, czy dziecko rozumie nową sytuację i czy obsługa nie przesłania zadania. Porównuj odrębne dni i korzystaj z `make coach` jako podpowiedzi do rozmowy.
2. **Funkcje sprzętowe telefonu (z `tasks/TODO.md` sekcja B)** — aparat/dokumentacja LEGO, stop-motion z dubbingiem, mikrofon, fizyczne czujniki i kody QR/NFC (na kolejny etap).

## 5. Czego świadomie NIE budujemy

- Kolejnych gier w liczenie 1–5 ani klikania w kolory/kształty dla 2–3-latków.
- Quizów A/B/C/D oderwanych od manipulacji (zamiast pytać „co się stanie?”, pozwalamy dziecku to **sprawdzić** w symulacji).
- Zegarów odliczających czas do przegranej, żyć/serc ani wyskakujących reklamowych nagród.
