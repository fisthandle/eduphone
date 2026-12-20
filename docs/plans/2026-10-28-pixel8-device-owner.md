# Pixel 8 dla dziecka — własny Device Owner

Status: active

Urządzenie okazało się Pixelem 8a (`akita`, Android 17). Stan i obsługa:
`docs/pixel8a-setup.md`.

## Cel

Pixel 8 dla 5-latka: bez zbędnych aplikacji, bez reklam, z kontrolą rodzica.
Dziecko widzi tylko nasz launcher i YouTube Kids z zatwierdzonymi filmami, ma dzienny limit
czasu, a rodzic zarządza wszystkim przez PIN na telefonie i z tego repo.

## Decyzje (2026-10-28)

- Stockowy Android i nasza aplikacja jako Device Owner (`dpm set-device-owner`).
  Bez Family Link, bez GrapheneOS, bez odblokowania bootloadera.
- Telefon jest świeży i bez konta Google (warunek ustawienia Device Ownera).
- Tylko Wi‑Fi.
- Zarządzanie: PIN rodzica na telefonie, a treści i konfiguracja z laptopa przez ADB.
- Filmy: YouTube Kids w trybie „Zatwierdzam treści samodzielnie” z kontem Google
  rodzica dodanym po ustawieniu Device Ownera; zastępuje filmy offline przez yt-dlp.
  Usługi Google Play i Sklep Play zostają. Bez Premium YouTube Kids pokazuje reklamy.
- Aplikacja w Javie, budowana samym SDK (`kids/build.sh`), bez Gradle i Kotlina.

## Architektura MVP (zrobione)

Aplikacja `kids/` (Java, czyste Android SDK, bez zewnętrznych bibliotek); szczegóły
obsługi w `docs/pixel8a-setup.md`:

1. Device Owner i domyślny launcher w trybie lock task z białą listą
   (launcher + YouTube Kids), bez Home, powiadomień i Ostatnich.
2. Limit dzienny i okno godzin liczone ze statystyk użycia YouTube Kids;
   po wyczerpaniu Device Owner zawiesza YouTube Kids.
3. PIN rodzica: bonus minut na dziś albo 15-minutowy tryb rodzica.
4. `kids/kidsctl.sh`: instalacja, konfiguracja, `harden`, debloat przez
   `setApplicationHidden` (Android 17 nie pozwala na `pm uninstall --user 0`).

## Kolejność

1. ~~Telefon, SDK, build, Device Owner, launcher, limity, PIN, debloat.~~
2. W trybie rodzica: Wi‑Fi, konto Google rodzica, YouTube Kids w trybie
   „Zatwierdzam treści samodzielnie”.
3. Z laptopa: własny PIN, `harden`.
4. Test w runtime: liczenie czasu i zawieszenie YouTube Kids, wygaśnięcie
   trybu rodzica, zachowanie po restarcie, próby wyjścia z YouTube Kids.
5. Później: własne gry bez reklam jako kolejne kafelki.

## Akceptacja

- Po restarcie startuje wyłącznie launcher; nie da się z niego wyjść bez PIN.
- Nie da się zainstalować aplikacji spoza Sklepu, dodać konta ani zresetować
  telefonu z ustawień.
- YouTube Kids pokazuje tylko zatwierdzone treści.
- Po przekroczeniu limitu pojawia się blokada; PIN ją zdejmuje.
- Debloat odwraca się poleceniem z dokumentacji.

## Ryzyka

- Błąd w polityce Device Owner może zablokować telefon. Wyjście awaryjne
  to `dpm remove-active-admin` przez ADB (aplikacja `testOnly`),
  a w ostateczności reset przez recovery.
- `make check` nie buduje aplikacji (wymaga Android SDK); build sprawdza `kids/build.sh`.
