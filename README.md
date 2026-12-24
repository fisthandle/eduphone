# Misiofon

Misiofon to domowe centrum edukacyjne na **Google Pixel 8a**. Gry, nagrania i materiały z biblioteki działają na telefonie offline. Wersja WWW udostępnia te same gry oraz własny panel rodzica.

## Najważniejsze funkcje

- **Bezpieczny launcher Device Owner (`kids/`):** tryb *Lock Task*, zero uprawnienia `INTERNET`, izolowany WebView (fail-closed), dwa bloki ekranu po 40 minut z przerwą co najmniej 2,5 h, słuchanie audiobooków/historii poza limitem.
- **61 gier i realistycznych laboratoriów STEM/logiczne/twórcze HTML5 (`kids-library/games/`):** fizyka i maszyny (**Port i Dźwig**, **Rzeka i Śluza**, **Koła Zębate**, **Stocznia i Łódź**, **Koparka Hydrauliczna**, **Mosty i Kratownice**, **Wahadło**, **Wynalazki Misia**), prąd i magnetyzm (**Warsztat Elektryka**, **Elektromagnes**, **Wiatrak i Prądnica**), chemia (**Atomy na lodzie**), biologia, optyka, kosmos i Ziemia (**Sekret Ciała i Rośliny**, **Kto kogo karmi**, **Szkielet pod Ziemią**, **Teatr Cieni**, **Lustra i Peryskop**, **Kosmodrom**, **Fabryka Pogody**, **Piaskownica Materiałów**, **Wyspy i Góry**, **Podróże po Świecie**), twórczość, akustyka i ruch (**Wnętrze Pianina**, **Warsztat Twórczy**, **Misje poza ekranem**), czytanie, opowiadanie i angielski (**Pociąg Głosek i Sylab**, **Czytam i Otwieram Świat**, **Film Misia**, **Wieża Muzykantów**, **Słówka EN**), matematyka, czas i ekonomia (**Waga z Klockami**, **Sad i Skrzynki**, **Winda**, **Krojownia Ułamków**, **Zegar i Plan Dnia**, **Port Przedsiębiorcy**) oraz strategie, dedukcja i odwrócenie ról (**Szachy Odkrywcy**, **Warcaby z AI**, **Cztery w Rzędzie**, **Akademia Detektywa**, **Zmień Regułę i Rytm**, **Niespodzianka**, **Popraw Misia!**, **Budowle i Cienie**, **Wyjedź autkiem**, **Kolorowe szybki**, **Labirynt Palcem**, **Tangram**, **Przelewanie Butelek**, **Przeprawa przez Rzekę**, **Pomóż Robotowi**, **Woda do Kwiatka**, **Obrazkowe Sudoku**).
- **Półka na dziś** mieści trzy gry: nową (co drugi dzień wchodzi kolejna), starego znajomego i jedną do czytania lub liczenia. Wczorajsza ulubiona ma skrót na ekranie głównym. Rozwiązanie powiązanych zadań pozwala wcześniej otworzyć kolejne gry. [Dziewięć wypraw](kids-library/curriculum/plan.md) podpowiada, co sprawdzić po grze, filmie lub słuchowisku.
- **Lektor PL/EN** czyta cel przy wejściu do gry. „▶ Graj” odsłania planszę. Pod „?” można posłuchać zasad, powtórzyć je przez 🔊 i dotknąć dowolnego obrazka, żeby poznać działanie przycisku. Nagrania lokalne uzupełnia systemowy syntezator mowy. Do nowych nagrań służy Google Chirp 3 HD Leda. Gry z ćwiczeniami słuchowymi pauzują muzykę w tle.
- **[Zeszyt przy stole](web/druk/index.html)**: 16 stron A4 do wydruku (słowa do czytania, karty ze wszystkich stacji „Pociągu”, gra planszowa 1–10, setka, szlaczki, zegary, ulica i 112, plan miesiąca na lodówkę) i [osiem książeczek](web/druk/ksiazeczki.html) do złożenia, z historiami z gry „Czytam i Otwieram Świat”. Na stronie WWW jest pod `druk/`
- **Karty rodzica** zawierają cel, doświadczenie z domowych przedmiotów, wskazówkę do obserwacji i trudniejszy wariant. Na telefonie przytrzymaj powitanie, wpisz PIN i wybierz „Zabawa poza ekranem”. Na WWW otwórz „Panel rodzica”. [Jak zacząć z dzieckiem 5–7 lat](docs/solutions/edukacja-5-7.md).
- **Wersja webowa** korzysta z tych samych plansz i nagrań. Zapis przeglądarki jest oddzielony od telefonu. Pełny katalog służy do przeglądania, a „Półka na dziś” do wyboru krótszej listy.
- **Profile i tryb gościa** rozdzielają postępy. Na telefonie pokaz gościnny ma własne 45 minut. Raporty pomagają dostrzec powroty w różne dni i zaplanować rozmowę.

## Szybki start

```bash
make check                 # testy w Chromium, JVM i Pythonie oraz weryfikacja obecnej paczki głosowej
make test-e2e              # E2E (start 61 gier × 3 rozdzielczości, wybrane rozwiązania, WWW)
make web-serve             # lokalny podgląd strony WWW pod http://127.0.0.1:8765/
make web-build-standalone  # pełna samodzielna paczka do publikacji w dist/web/ (z lektorem i muzyką)
make web-build-lite        # lekka paczka (~17 MB) do publikacji np. na GitHub Pages (fallback Web Speech TTS)
make voice-build           # uzupełnia nagrania PL/EN, może naliczyć opłatę u dostawcy
make build                 # budowa kids/build/kids.apk (klucz z ~/.config/misiofon/)
make install               # build + instalacja APK na Pixelu 8a (USB lub Wi-Fi mDNS)
make sync                  # pobranie telemetrii + detekcja anomalii + delta sync na telefon
make anomalies             # raport wykrytych anomalii z ostatnich 7 dni
make coach                 # jedna wspólna zabawa, najpierw do gry, w której dziecko utknęło
make insights              # sesje, powroty, wyniki, wyjścia i pomoc w poszczególnych grach
make status                # aktualny stan telefonu, puli czasu i aktywnego profilu
```

## Dokumentacja

- [docs/pixel8a-setup.md](docs/pixel8a-setup.md) — pełna konfiguracja telefonu, procedury odtworzeniowe i komendy `kidsctl.sh`.
- [docs/kids-quality-bar.md](docs/kids-quality-bar.md) — 12-punktowy standard jakości gier („zero slopu”) i mapa pokrycia STEM (61 gier).
- [tasks/TODO.md](tasks/TODO.md) — backlog kolejnych gier offline oraz odłożonych funkcji sprzętowych telefonu.
- [docs/plans/2026-10-28-pixel8-device-owner.md](docs/plans/2026-10-28-pixel8-device-owner.md) — pierwotny plan launchera.

## Licencja

Projekt udostępniony na licencji [MIT](LICENSE). Nie obejmuje ona materiałów innych autorów:
- głosy zwierząt w `kto-kogo-karmi` i `wieza-muzykantow`: część na CC BY-SA, autorzy i licencje na początku `game.js` i `voices.js`,
- pismo Andika w `pociag-glosek`, `czytanie-przygoda` i `web/druk/`: [SIL OFL 1.1](web/druk/OFL.txt),
- obrazki w zeszycie `web/druk/index.html`: OpenMoji, CC BY-SA 4.0,
- dwa piktogramy (dziecko i dłoń) w `szkielet-pod-ziemia`: Font Awesome Free, CC BY 4.0,
- `tests/launcher/org/json/`: niezmieniony kod Androida (AOSP) na licencji [Apache 2.0](tests/launcher/org/json/LICENSE), używany tylko w testach.

Mapy, ryciny i zdjęcia drewna pochodzą z domeny publicznej lub są na CC0; źródła są wpisane w plikach gier.
