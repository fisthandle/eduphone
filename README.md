# Misiofon

Misiofon to domowe centrum edukacyjne na **Google Pixel 8a**. Gry, nagrania i materiały z biblioteki działają na telefonie offline. Wersja WWW udostępnia te same gry oraz własny panel rodzica.

## Najważniejsze funkcje

- **Bezpieczny launcher Device Owner (`kids/`):** tryb *Lock Task*, zero uprawnienia `INTERNET`, izolowany WebView (fail-closed), dwa bloki ekranu po 40 minut z przerwą co najmniej 2,5 h, słuchanie audiobooków/historii poza limitem.
- **53 gry i realistyczne laboratoria STEM/logiczne/twórcze HTML5 (`kids-library/games/`):** fizyka i maszyny (**Port i Dźwig**, **Rzeka i Śluza**, **Koła Zębate**, **Stocznia i Łódź**, **Koparka Hydrauliczna**, **Mosty i Kratownice**, **Wahadło**, **Wynalazki Misia**), prąd i magnetyzm (**Warsztat Elektryka**, **Elektromagnes**, **Wiatrak i Prądnica**), biologia, optyka, kosmos i Ziemia (**Sekret Ciała i Rośliny**, **Teatr Cieni**, **Lustra i Peryskop**, **Kosmodrom**, **Fabryka Pogody**, **Piaskownica Materiałów**, **Wyspy i Góry**, **Podróże po Świecie**), twórczość, akustyka i ruch (**Wnętrze Pianina**, **Warsztat Twórczy**, **Misje Inżyniera LEGO**), czytanie i angielski (**Pociąg Głosek i Sylab**, **Czytam i Otwieram Świat**, **Słówka EN**), matematyka, czas i ekonomia (**Waga z Klockami**, **Sad i Skrzynki**, **Krojownia Ułamków**, **Zegar i Plan Dnia**, **Port Przedsiębiorcy**) oraz strategie, dedukcja i odwrócenie ról (**Szachy Odkrywcy**, **Warcaby z AI**, **Cztery w Rzędzie**, **Akademia Detektywa**, **Zmień Regułę i Rytm**, **Popraw Misia!**, **Wyjedź autkiem**, **Kolorowe szybki**, **Labirynt Palcem**, **Tangram**, **Przelewanie Butelek**, **Przeprawa przez Rzekę**, **Pomóż Robotowi**, **Woda do Kwiatka**, **Obrazkowe Sudoku**).
- **Półka na dziś** mieści domyślnie siedem gier. W miarę dostępności uwzględnia świat, matematykę, logikę, język i twórczość. Rozwiązanie powiązanych zadań pozwala wcześniej otworzyć kolejne gry. [Dziewięć wypraw](kids-library/curriculum/plan.md) podpowiada, co sprawdzić po grze, filmie lub słuchowisku.
- **Lektor PL/EN** czyta cel przy wejściu do gry. „▶ Graj” odsłania planszę. Pod „?” można posłuchać zasad, powtórzyć je przez 🔊 i dotknąć dowolnego obrazka, żeby poznać działanie przycisku. Nagrania lokalne uzupełnia systemowy syntezator mowy. Do nowych nagrań służy Google Chirp 3 HD Leda. Gry z ćwiczeniami słuchowymi pauzują muzykę w tle.
- **Karty rodzica** zawierają cel, doświadczenie z domowych przedmiotów, wskazówkę do obserwacji i trudniejszy wariant. Na telefonie przytrzymaj powitanie, wpisz PIN i wybierz „Zabawa poza ekranem”. Na WWW otwórz „Panel rodzica”. [Jak zacząć z dzieckiem 5–7 lat](docs/solutions/edukacja-5-7.md).
- **Wersja webowa** korzysta z tych samych plansz i nagrań. Zapis przeglądarki jest oddzielony od telefonu. Pełny katalog służy do przeglądania, a „Półka na dziś” do wyboru krótszej listy.
- **Profile i tryb gościa** rozdzielają postępy. Na telefonie pokaz gościnny ma własne 45 minut. Raporty pomagają dostrzec powroty w różne dni i zaplanować rozmowę.

## Szybki start

```bash
make check                 # testy w Chromium, JVM i Pythonie oraz weryfikacja obecnej paczki głosowej
make test-e2e              # E2E (start 53 gier × 3 rozdzielczości, wybrane rozwiązania, WWW)
make web-serve             # lokalny podgląd strony WWW pod http://127.0.0.1:8765/
make web-build-standalone  # pełna samodzielna paczka do publikacji w dist/web/ (z lektorem i muzyką)
make web-build-lite        # lekka paczka (~10 MB) do publikacji np. na GitHub Pages (fallback Web Speech TTS)
make voice-build           # uzupełnia nagrania PL/EN, może naliczyć opłatę u dostawcy
make build                 # budowa kids/build/kids.apk (klucz z ~/.config/misiofon/)
make install               # build + instalacja APK na Pixelu 8a (USB lub Wi-Fi mDNS)
make sync                  # pobranie telemetrii + detekcja anomalii + delta sync na telefon
make anomalies             # raport wykrytych anomalii z ostatnich 7 dni
make coach                 # doświadczenie do ostatniej gry i obserwacje z ostatnich dni
make insights              # sesje, powroty, wyniki, wyjścia i pomoc w poszczególnych grach
make status                # aktualny stan telefonu, puli czasu i aktywnego profilu
```

## Dokumentacja

- [docs/pixel8a-setup.md](docs/pixel8a-setup.md) — pełna konfiguracja telefonu, procedury odtworzeniowe i komendy `kidsctl.sh`.
- [docs/kids-quality-bar.md](docs/kids-quality-bar.md) — 12-punktowy standard jakości gier („zero slopu”) i mapa pokrycia STEM (53 gry).
- [tasks/TODO.md](tasks/TODO.md) — backlog kolejnych gier offline oraz odłożonych funkcji sprzętowych telefonu.
- [docs/plans/2026-10-28-pixel8-device-owner.md](docs/plans/2026-10-28-pixel8-device-owner.md) — pierwotny plan launchera.

## Licencja

Projekt udostępniony na licencji [MIT](LICENSE).
