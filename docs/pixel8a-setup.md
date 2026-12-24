# Pixel 8a — centrum edukacyjne i launcher Device Owner

Telefon edukacyjny dla dziecka (5+ lat): Google Pixel 8a (`akita`), Android 17,
tylko Wi‑Fi (ADB USB / mDNS). Plan początkowy: `docs/plans/2026-10-28-pixel8-device-owner.md`.

## Jak działa

- Aplikacja `kids/` (`pl.devices.kids`) jest Device Ownerem i domyślnym launcherem.
  Działa w trybie lock task z dynamiczną białą listą: launcher oraz włączone i
  zainstalowane aplikacje z `externalApps` w `library.json` (np. YouTube Kids,
  Khan Academy Kids). Bez paska powiadomień, Home i Ostatnich.
- **Kafelki na ekranie głównym:**
  - **Filmy** — lokalny odtwarzacz offline (`VideoPlayerActivity`) z kolejkowaniem
    odcinków (`unlockMode: "sequential"`, domyślnie `unlockPerDay: 2` nowe odcinki
    dziennie na serię; obejrzane zostają do powtórek).
  - **Słuchanie** — spokojny odtwarzacz audiobooków i historii edukacyjnych
    (`AudioPlayerActivity` + usługa pierwszego planu `AudioService` typu
    `mediaPlayback`, działająca pewnie także po wygaszeniu ekranu w Doze; ciemny
    motyw, tryb przyciemnienia OLED, zapamiętywanie pozycji).
  - **Duży kafel i skrót ulubionej gry** — kafel pokazuje przygodę z pola `adventure`
    w `library.json`, dopóki dziecko do niej nie zajrzy. Potem sam podpowiada grę
    z dzisiejszej półki: nową albo najdawniej otwieraną. Skrót „⚡ Ulubiona” przez cały dzień
    prowadzi do wczorajszego przeboju, czyli gry, do której dziecko zaglądało najczęściej.
    Rodzic i gość mają tam ostatnio graną.
  - **Muzyka klasyczna w tle (`AmbientMusic`)** — ciągła pętla znormalizowanych
    utworów klasycznych z `kids-library/music/` (przycisk `🎵`/`🔇` na ekranie
    głównym), która gra płynnie między ekranami launchera i grami, łagodnie
    wycisza się (fade-out) i pauzuje podczas mówienia lektora TTS, po czym wraca
    (fade-in). Muzyka pauzuje w Filmach, Słuchaniu, grach oznaczonych
    `learning.listening` oraz po wyczerpaniu limitu.
  - **Gry** — lokalne gry i laboratoria HTML5 uruchamiane offline w izolowanym
    `WebView` (`https://kids.local/`, wspólne zasoby w `/_shared/`, brak
    uprawnienia `INTERNET`). Dzienna półka (`RotationRules`) mieści do `maxVisibleGames`
    (domyślnie 3) gier HTML5 i w ciągu dnia się nie zmienia:
    - pierwsza to nowość. Zostaje na dwa dni, więc kolejna wchodzi co drugi dzień, w kolejności
      `unlockDate`. Gdy kolejka się skończy, przychodzi dziedzina bez zabawy od dwóch tygodni
      albo gra mało znana;
    - środkowa to stary znajomy: gra, do której dziecko wracało, a której dawno nie było;
    - ostatnia jednego dnia uczy czytania, następnego liczb. W każdym rodzaju są naraz dwie bieżące
      gry, na zmianę. Tura gry kończy się po 24 samodzielnych planszach, po 6 jej dniach albo po 3,
      gdy dziecko utknęło. „Pociąg” z sylabami zostaje na stałe. Dopóki dziecko robi postępy, jest
      najpierw przez 12 dni czytania z rzędu: wcześniej nie dochodzi się do plansz, na których czyta samo.

    Dostęp otwiera termin `unlockDate` albo zaliczona połowa plansz
    w jednej z gier `learning.requiresAny`. Gra raz poznana już się nie zamyka. Gry do czytania
    i liczenia zawsze czekają na termin. W trybie rodzica i gościa widać
    cały katalog. Po wejściu do gry lektor czyta cel z karty. „▶ Graj” odsłania planszę.
    Pod „?” na karcie i na planszy można posłuchać instrukcji i sprawdzić przyciski.
    Lektor korzysta z lokalnej paczki PL/EN oraz z systemowej syntezy mowy.
  - **Zewnętrzne aplikacje** pojawiają się po włączeniu w katalogu i instalacji.
    Ustawienie `home: true` umieszcza skrót na ekranie głównym. YouTube Kids pozostaje wyłączony.
- **Dwa bloki ekranu i słuchanie poza limitem:**
  - Do czasu ekranowego liczą się razem `VideoPlayerActivity`, `GameActivity` i wszystkie
    zewnętrzne aplikacje z `library.json`. Po **40 minutach** ekran blokuje się na co najmniej
    **2,5 godziny**, a potem wraca na drugie 40 minut (`ScreenBlocks`). W przerwie zewnętrzne
    apki są zawieszone, wideo i gry zablokowane, a ekran główny pokazuje godzinę powrotu
    i pasek, który rośnie aż do powrotu gier.
  - Przez ostatnie 5 minut u góry gry kurczy się pomarańczowy pasek. Lektor mówi o pięciu
    minutach tylko wtedy, gdy naprawdę tyle zostało.
  - Każde 2,5 godziny bez ekranu otwiera nowy blok, także gdy dziecko samo skończy wcześniej.
    Niewykorzystane minuty zostają w puli dnia (2 × 40).
  - W oknie do `19:30` drugi blok jest pełny, gdy pierwszy skończy się najpóźniej o 16:20.
    Gdy skończy się o 17:00 lub później, drugiego tego dnia nie będzie.
  - **Słuchanie** jest **poza limitem ekranowym** — działa przez całe okno godzin
    (np. `07:00–19:30`), nawet gdy skończyły się minuty ekranowe; blokuje się dopiero
    poza oknem godzin (np. na noc).
  - Gdy rodzic przedłuży czas (`+15`/`+30` lub `kidsctl.sh bonus`), minuty dochodzą do bieżącego
    bloku, także w środku przerwy. Po ich wykorzystaniu 2,5 godziny liczy się od nowa.
    Okno godzin trwa tego dnia do `20:00`. Później działa tylko tryb rodzica.
  - Pokaz gościa i tryb rodzica nie zabierają dziecku minut i nie wydłużają przerwy.
  - W przerwie obok „Słuchania” stoi historia do gry, w którą dziecko dziś grało (`trackId` wyprawy
    w `library.json`). Znika po wysłuchaniu.
  - Po końcu nagrania odtwarzacz pokazuje okładki najwyżej dwóch niewysłuchanych bajek z półki.
- **Słaba bateria** — bez ładowarki przy `10%` pojawia się obrazek „Podłącz ładowarkę”
  (`BatteryActivity`), który można raz zamknąć. Od `3%` zostaje do podłączenia. Gra i film
  pauzują się pod spodem, a minuty nie lecą. W trybie rodzica obrazka nie ma.
- **Rodzic** — przytrzymaj powitanie i podaj PIN. „Co dziecko robiło” pokazuje czas ekranu
  i słuchania, gry z ukończonymi planszami i miejscem na całej trasie („razem 62 z 300”, a w „Pociągu” też „w tym przeczytane: 12”), miejsca,
  w których dziecko utknęło, oraz jedną zabawę do zrobienia razem. Rano, przed pierwszą grą, widać
  poprzedni dzień. Na dole są ostatnie 7 dni: ile dni było z czytaniem, a ile z liczbami. Pod czytaniem stoją sylaby, których dziecko nie przeczytało w „Pociągu” od razu: napisz je na kartce i poproś, żeby przeczytało. Pomyłkowe `+15` cofa „Cofnij dodane minuty”. Wybierz „Zabawa poza ekranem”, aby
  przeczytać kartę ostatniej gry lub wybrać inną. Karta pokazuje wyniki maksymalnie
  sześciu ostatnich ocenionych prób, jeśli są dostępne. Nie zmienia minut ani blokady.
  Oddzielne opcje to `+15`/`+30` min na dziś i tryb rodzica na 15 min
  (blokada zdjęta, przyciski Ustawienia, Sklep Play, Odśwież bibliotekę).
  Po 3 błędnych PIN-ach wejście jest zablokowane na 5 min (trwałe także po restarcie).
- **Raporty i pełna telemetria:** launcher zapisuje postęp (`progress.json`), stany
  poszczególnych gier (`state/games/<id>.json`) oraz pełny log zdarzeń (`events.jsonl`,
  z rotacją do `events.prev.jsonl` po 16 MB) w `/sdcard/Android/data/pl.devices.kids/files/state/`.
  Log obejmuje: otwarcia ekranów (`screen_view`), dotknięcia i kliknięcia UI (`ui_touch`,
  `ui_tap` — także próby wejścia w zablokowane elementy; wyłączone podczas wpisywania PIN
  i w trybie rodzica), wszystkie gesty w grach (`game_tap` z normalizowanymi współrzędnymi
  `x,y`, przeciągnięciem i celem), akcje semantyczne (`game_action`, `video_action`,
  `audio_action`), próby na poziomach (`game_level`: błędy, podpowiedzi, ruchy, czas) oraz
  podsumowania sesji (`video`, `audio`, `game`). Przy synchronizacji wszystko trafia do
  `kids-library/reports/`. Gdy telefon pamięta mniej gier niż laptop (np. po ponownej
  instalacji), dotychczasowy postęp zostaje w `kids-library/reports/postep-<data>/`,
  a `sync` wypisuje ostrzeżenie. Polecenia `report`, `insights`, `anomalies` i `coach`
  opisują główny profil. Oddzielają zakończone próby od wyjść i samooceny.
  `kidsctl.sh coach` pokazuje jedną wspólną zabawę (najpierw do gry, w której dziecko
  utknęło), utknięcia i gry, z którymi radzi sobie samo. Resztę zapisuje
  w `kids-library/reports/coach-brief.md`. [Przewodnik dla rodzica](solutions/edukacja-5-7.md)
  wyjaśnia, czego z tych danych nie da się ustalić.

## Biblioteka na dysku (`kids-library/`)

Katalog `kids-library/` w repozytorium ma wersjonowane w Gicie gry HTML5 (`games/`)
oraz manifest (`library.json`), natomiast duże media (`videos/`, `audio/`, `music/`, `inbox/`)
i raporty z telefonu (`reports/`) są poza Gitem (`.gitignore`).
Podkatalogi `videos/`, `inbox/` i `music/` zawierają `CACHEDIR.TAG`, więc lokalny
`restic --exclude-caches` automatycznie je pomija; lekkie pliki (`library.json`,
`curriculum/`, `games/`, `audio/`, `reports/`) pozostają w backupie.

Na telefonie pliki synchronizują się do `/sdcard/Android/data/pl.devices.kids/files/library/`
(z `.nomedia`, niewidoczne dla Galerii).

## Sterowanie z laptopa (Wi‑Fi ADB mDNS lub USB)

`kids/kidsctl.sh` automatycznie odnajduje podłączony telefon po USB lub
przez bezprzewodowe debugowanie mDNS (`_adb-tls-connect._tcp`) bez podpinania kabla
(gdy masz więcej niż jedno urządzenie, ustaw `KIDS_SERIAL` w środowisku albo w `~/.config/misiofon/env`).
Android SDK: `~/Android/Sdk` (`cmdline-tools`, `platforms;android-37.0`, `build-tools;37.0.0`,
z `CACHEDIR.TAG` poza backupem).

```bash
kids/kidsctl.sh install            # build + instalacja + GET_USAGE_STATS + powrót do Home
kids/kidsctl.sh sync               # walidacja + pobranie raportów + delta push + reload
kids/kidsctl.sh validate           # sprawdzenie library.json, plików offline i pokrycia nagrań lektora
kids/kidsctl.sh voice-build        # wygenerowanie nagrań neuralnych PL/EN dla laboratoriów i pochwał
kids/kidsctl.sh voice-verify       # weryfikacja 100% pokrycia klipów głosowych (_shared/voice/)
kids/kidsctl.sh report             # podsumowanie aktywności (ostatnie 7 dni)
kids/kidsctl.sh coach              # zabawa w domu i obserwacje z zapisanych sesji (coach-brief.md)
kids/kidsctl.sh anomalies          # m.in. powtarzające się błędy i częste przerwy w odtwarzaniu
kids/kidsctl.sh timeline --detail  # pełny chronologiczny przebieg ruchów i kliknięć (replay)
kids/kidsctl.sh profile gosc|main   # przełącz profil dziecka / tryb pokazu Gościa (czysty start)
kids/kidsctl.sh guest-reset        # wyczyść dane profilu Gościa (nigdy nie rusza profilu głównego)
kids/kidsctl.sh import-video <seria> <url-lub-plik>   # pobierz/remuxuj 720p (opcje w kids/kids_lib.py)
kids/kidsctl.sh import-audio <historia> <url-lub-plik> # pobierz YouTube lub konwertuj do M4A
kids/kids_lib.py import-video <seria> <url> --series-title "..." --lang en --inbox
kids/kids_lib.py import-audio <historia> <plik> --story-title "..." --title "..." --lang pl
kids/kidsctl.sh status
kids/kidsctl.sh reload             # przeładowanie library.json i listy Lock Task
kids/kidsctl.sh pin                # ustawia PIN rodzica (pyta w terminalu)
kids/kidsctl.sh limits 40 07:00 19:30   # minuty jednego bloku (dziennie są dwa) i okno godzin
kids/kidsctl.sh bonus 15           # dodatkowe minuty tylko na dziś, najpóźniej do 20:00
kids/kidsctl.sh brightness auto|42 # jasność ekranu (auto albo 0..100%)
kids/kidsctl.sh harden | soften    # restrykcje użytkownika
kids/kidsctl.sh debloat | restore  # ukrycie aplikacji z kids/debloat.txt
```

Klucz podpisu APK: `~/.config/misiofon/kids.keystore` (hasło w `~/.config/misiofon/kids-keystore.pass`; trzymaj kopię zapasową poza repozytorium).
Aktualizacja Device Ownera wymaga tego samego klucza; jego utrata oznacza
`remove-owner` i ponowną instalację.

Klucz Google Cloud TTS do `voice-build` też leży poza Gitem: `~/.config/misiofon/gcp-tts.json`
albo ścieżka w `GOOGLE_TTS_CREDENTIALS`.

Tym samym kluczem powstaje seria słuchowisk „Miś i Ola sprawdzają” z tekstów w `kids-library/radio/`.
`python3 kids/radio_pack.py build` składa odcinki darmowym głosem zastępczym do `~/.cache/misiofon/radio/`,
a `check` podaje brakujące dźwięki. Płatne kroki uruchamiaj tylko na zlecenie: najpierw
`casting` (próbki głosów; wybrany wpisz jako pierwszy przy roli w `ROLES`), potem
`build --provider google`, które nagrywa komplet, składa go i wpisuje serię do `library.json`; koszt
obu pokaże `--dry-run`. Nagrania dźwięków leżą poza Gitem w `kids-library/audio/_dzwieki/`: źródła i
licencje są w `dzwieki.json`, a to, co trzeba nagrać w domu, ma tam pole `nagraj` (po nagraniu popraw
`od` i `do` wycinka).

`harden` blokuje reset fabryczny, dodawanie użytkowników i kont, safe boot,
instalację z nieznanych źródeł, odinstalowywanie aplikacji i zmianę daty.
Instalacja ze Sklepu Play (np. Khan Academy Kids) oraz ADB przez Wi‑Fi nadal działają.

## Stan konfiguracji (2026-12-20)

- Zrobione: Wi‑Fi, konto Google rodzica, YouTube Kids wyłączony w `library.json`
  (`enabled: false`, zawieszony przez Device Ownera), `debloat` (22 pakiety ukryte),
  własny PIN, `harden`, zaktualizowany launcher v0.14.0 z własną biblioteką, `AudioService`
  (`mediaPlayback`), `AmbientMusic` (ciągłe tło muzyki klasycznej z płynnym fade-out
  na TTS, przełącznikiem `🎵` i dyskretnym „Teraz gra” na ekranie głównym),
  ciepłym lektorem launchera (`LauncherVoice`: reakcja na dotknięcie uśpionego kafelka
  z impulsem kafelka `Słuchanie` oraz delikatne 5-minutowe ostrzeżenie pod koniec czasu
  w `GameActivity`), profilami dzieci i trybem **👤 Gość (pokaz od zera 45 min)**
  z pełną twardą izolacją sesji/zapisu/telemetrii (`ProfileRules`, przypięty `sessionProfileId`,
  atomowe zakończenie, czas pokazu poza limitem dziecka), ekranem głównym
  z dużym kaflem na dziś i skrótem ulubionej gry, rotacją półki gier
  Montessori (`RotationRules`, 3 gry naraz), ochroną przed przypadkowym gestem `Back` w grach
  (`OnBackInvokedCallback`), hybrydowym lektorem offline (`SpeechText` + nagrania neuralne PL/EN
  z `kids/voice_pack.py` + fallback Android TTS bez czytania emoji), wspólną warstwą `/_shared/`
  (`KidsSafeDrag`, `KidsAdaptive.spreadNumberChoices`, 3-miss bounce-back, `quietWinCheer`),
  limitem podpowiedzi `💡` (maks. 2/poziom bez samoczynnego kończenia gry), automatyczną detekcją
  anomalii telemetrii (`kidsctl.sh anomalies`, także po `sync` i w `coach`) z tagowaniem wersji
  `appVer`, pełną telemetrią dotknięć/sesji/poziomów,
  trwałym zapisem postępu, synchronizacją bezprzewodową mDNS (`adb_allowed_connection_time=0`),
  grami i laboratoriami HTML5 (61 w katalogu `library.json`), filmami edukacyjnymi
  (4 serie, kolejkowanie 2/dzień), słuchowiskami PL/EN
  (3 półki poza limitem) oraz paczką 39 znormalizowanych utworów muzyki klasycznej (`music/`).
  Standard jakości i mapa pokrycia STEM: [docs/kids-quality-bar.md](kids-quality-bar.md).
- Od wersji 0.13.1 (2026-12-22): dwa bloki ekranu (`ScreenBlocks`, `limits 40 07:00 19:30`),
  kartę celu przy wejściu do gry (`games/_shared/kids-start.js`), odrzucanie błędnych godzin w `limits`
  i PIN przechowywany jako solony PBKDF2 (`PolicyRules`).
- Od 2026-12-24 telefon ma wersję 0.14.0:
  półka trzech gier i skrót do wczorajszego przeboju, karta „Co dziecko robiło”, paski ostatnich minut i przerwy,
  historia do dzisiejszej gry, ekran słabej baterii oraz nowe gry i plansze.
- Opcjonalnie w trybie rodzica: zainstalować ze Sklepu Play **Khan Academy Kids**
  (`org.khankids.android`), **GCompris** (`net.gcompris.full`) lub **ScratchJr**
  (`org.scratchjr.android`) — są już wpisane w `library.json`, więc po instalacji
  automatycznie pojawią się w kafelku `Gry` i wejdą do wspólnego czasu ekranowego.
- Testy logiki Java (`SessionMeter`, `UnlockRules`, `RotationRules`, `SpeechText`, `ProfileRules`,
  `PolicyRules`, `ScreenBlocks`) uruchamia
  automatycznie `kids/build.sh` (`tests/KidsLogicTest.java`), a testy warstwy HTML5/JS
  sprawdza `node tests/test_kids_games_soak.mjs`.

## Gotchas

- Android 17 (FUSE) ustawia katalogom tworzonym przez `adb shell` w
  `/sdcard/Android/data/<pkg>/files/` właściciela `shell:ext_data_rw` (`2770`),
  przez co UID aplikacji nie może ich czytać bez `chmod -R a+rX`. `kids_lib.py sync`
  robi to automatycznie dla `library/`, a katalog `state/` tworzy wyłącznie sama aplikacja.
- Android 17 nie pozwala powłoce ADB na `pm uninstall --user 0` aplikacji
  systemowych — debloat robi Device Owner przez `setApplicationHidden`.
- Licznik zamyka otwartą sesję na zdarzeniu `DEVICE_SHUTDOWN`; po rozładowaniu
  baterii bez czystego wyłączenia może doliczyć czas postoju (wtedy `bonus`).
- Ustawienia rodzica YouTube Kids i logowanie Google otwierają aktywności spoza
  białej listy; konfiguruj je w trybie rodzica.

## Odzyskiwanie

- Zdjęcie całości: najpierw `kids/kidsctl.sh restore` i `soften` (wymagają
  Device Ownera), potem `kids/kidsctl.sh remove-owner` (aplikacja jest
  `testOnly`) i `adb uninstall pl.devices.kids`.
- `harden` blokuje reset z ustawień; najpierw `soften`, ewentualnie reset z recovery.
