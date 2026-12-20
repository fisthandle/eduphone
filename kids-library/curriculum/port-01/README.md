# Port i dźwig — zestaw dla programisty

Pierwszy eksperyment dla dziecka przed płynnym czytaniem. To przykład osadzenia w istniejącym launcherze. Paczka nie instaluje aplikacji, nie zmienia Device Owner, nie zawiera nagrań, filmów ani danych dziecka. Przewidziano cztery warianty jednego modelu. Poza sceną są plan tygodnia, mapa roku i lokalny raport.

## Obejrzenie

Po rozpakowaniu otwórz lokalnie `demo.html`. Plik zawiera model, rysunek wektorowy, style, skrypt oraz dane. W tym wydaniu opiekun czyta tekst z ekranu. Po podłączeniu głosu dziecko może używać ikon i odsłuchu. W trzech pierwszych wariantach wybiera parę podpór lub zasięg. Ostatni daje oba sterowania. Każde dotknięcie sprawdza aktualny układ, również ponowne dotknięcie wybranego rysunku. Kliknięcie aktualnego ustawienia nie musi oznaczać błędu.

- Głośnik powtarza ostatnią kwestię. PL/EN zmienia język. Na wejściu głos czeka na naciśnięcie głośnika lub ruch w scenie.
- Strzałka kołowa cofa układ. Żarówka daje podpowiedź. Strzałka w prawo przechodzi dalej bez warunku wyniku. Flaga kończy pokaz.
- Fragmenty `#legs`, `#arm`, `#mirror`, `#free` wybierają wariant podczas wczytywania dokumentu. Przeładuj dokument po zmianie fragmentu. W produkcji możesz ukryć przechodzenie między wariantami i zwrócić sterowanie launcherowi.
- Rysunek jest schematem. Masa skupiona, podłoże sztywne, podpory punktowe, ruch zatrzymany przy przechyle. Rysunki kół, kabiny i ramienia nie reprezentują osobnych mas. Proporcje w osi poziomej wynikają z modelu. W ujęciu lustrzanym współrzędne stanu pozostają dodatnie, odwraca się wyłącznie widok. Ten model nie służy do planowania pracy prawdziwego żurawia.

## Przygotowanie na laptopie

W katalogu paczki wystarczy Python od wersji 3.10, bez instalowania zależności.

```bash
python3 test_pack.py
python3 build.py
python3 summary.py sample.jsonl
```

- `week.json` zawiera ustawienia, kolejność propozycji na 7 dni oraz teksty. Pole variant z wartością null oznacza brak nowego eksperymentu tego dnia. Klucze game i media są umowne. Zmapuj je w hoście na lokalne identyfikatory. Brak odpowiedniego filmu oznacza pominięcie kroku.
- `crane.tpl` to stały szablon wymagający przeglądu przy zmianie logiki. `build.py` sprawdza dozwolone wartości i tworzy `demo.html`. Dla nowego zjawiska dodaj osobny silnik oraz testy. Wersja 1 świadomie odrzuca modyfikację geometrii bez zmiany kodu.
- W `voice/lines.csv` jest 11 krótkich kwestii w dwóch językach. Po zmianie tekstów w JSON wygeneruj nagrania z aktualnego pola voice. CSV to lista początkowa. Pliki MP3 umieść w katalogu voice, np. `legs.pl.mp3` i `legs.en.mp3`. Alternatywnie podepnij istniejący lektor przez zdarzenie edu:voice.
- Dla kompletu plików MP3 uruchom `python3 build.py --require-audio`. Powstanie `crane-audio.html` z dźwiękiem osadzonym w treści. Brak pliku zatrzymuje tę kompilację. Przy zmianie treści usuń z procesu wydawania poprzednią kompilację. Kontrola rozmiaru i nagłówka nie potwierdza dekodowania, jakości ani zgodności języka. Odsłuchaj przed wdrożeniem.
- `year.json` zawiera 12 miesięcy i 36 pytań, po 3 na miesiąc. Oznaczenia w nawiasach kwadratowych odsyłają do PDF. `prompt.md` jest przykładową instrukcją dla modelu na laptopie.

## Zdarzenia integracyjne

Podepnij słuchaczy po stronie zaufanego szablonu przed wywołaniem init, aby przejąć również pierwsze open. Przykład adaptacji do własnego kodu po stronie JavaScript wymaga dostarczenia obu funkcji hosta.

```js
document.addEventListener("edu:voice", event => {
  const {key, lang} = event.detail;
  if (playKnownLocalLine(key, lang)) event.preventDefault();
});
document.addEventListener("edu:event", event => {
  appendValidatedLocalEvent(event.detail);
});
```

Host przerywa poprzednią wypowiedź po nowej akcji lub ukryciu ekranu. Gdy przejmuje głos bez MP3, ukryj oznaczenie podglądu po potwierdzonym uruchomieniu lektora. Na wejściu możesz uruchomić pierwszą kwestię po dotknięciu kafelka. Host zapewnia wyjście do domu, wspólny limit, rozliczanie filmu i dźwięk przy wygaszonym ekranie. Do pokazu nie dodano trwałego zapisu, karty Atlasu, pełnego planisty ani natywnego mostu. Kod HTML niczego nie wysyła. Nie przyznawaj pakietowi możliwości ładowania zewnętrznych skryptów.

Dostępne zdarzenia to open, try, hint, reset, leave i finish. Dane obejmują week, concept, variant, lang, x, s, trial oraz hinted. Przy try dochodzą before, changed i outcome. Reset nie zeruje historii pomocy. Opuszczenie przez Androida rejestruje host. Przy eksporcie do raportu host dodaje numer dnia day od 1 do 7, źródło source (today, library, atlas lub inne) i prompted. Wartość false oznacza potwierdzony brak zachęty dorosłego. Nieznaną wartość pomiń. Dodaj osobno offer z eligible, gdy zaproszenie było widoczne i był czas na próbę. Wspólną aktywność można zapisać jako offline z value równym alone, supported, different lub no_opportunity.

## Interpretacja

`sample.jsonl` zawiera wyłącznie fikcyjne zdarzenia, chronologicznie dla jednego tygodnia. `summary.py` zlicza osobne dni i pierwsze dotknięcie danego wariantu danego dnia. To opis wyborów i osiągniętej pozycji. Sam stan steady może być wynikiem przypadku. Skrypt nie interpretuje intencji dziecka. W przykładzie widać 2 dni samodzielnego startu z 3 dostępnych, 1 dzień powrotu z Atlasu i 1 stabilne ustawienie w 2 pierwszych samodzielnych próbach. Brak okazji poza ekranem pozostaje oddzielną kategorią. Dla tygodnia bez okazji pomiń wnioskowanie.

## Stan weryfikacji

Sprawdzono składnię JavaScript, strukturę dokumentu i dziewięć testów w Pythonie, w tym model w obu kierunkach, walidację, dołączanie przykładowych bajtów oraz raport. Nie sprawdzono renderowania w przeglądarce ani na Pixelu, rzeczywistych nagrań, integracji z launcherem i zachowania dziecka. Przed przekazaniem telefonu sprawdź oba kierunki, ikonę domu, podpowiedź, wielokrotne dotknięcia, przerwanie dźwięku, powrót z tła i wyczerpanie limitu w trybie samolotowym.

