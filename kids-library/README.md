# Biblioteka edukacyjna na Pixela 8a (`kids-library`)

Git przechowuje katalog zajęć, plan i kod gier. Lokalne filmy, słuchowiska, muzyka, paczka lektora i raporty są wyłączone w [`.gitignore`](../.gitignore). Pliki `CACHEDIR.TAG` w `videos/` i `inbox/` powodują pominięcie tych katalogów przy wykonywaniu kopii przez `restic --exclude-caches`.

## Układ katalogów

- [`library.json`](library.json) — kolejność filmów, słuchowiska, gry, karty rodzica w `learning`, powiązania w `expeditions` i lista aplikacji zewnętrznych.
- [`curriculum/plan.md`](curriculum/plan.md) — dziewięć przykładów zabaw łączących gry z domowymi materiałami. [Przewodnik dla rodzica](../docs/solutions/edukacja-5-7.md) podpowiada, co obserwować, gdy dziecko rozwiązuje zadanie.
- `inbox/` — poczekalnia na pobrane/wygenerowane materiały do przejrzenia przed publikacją (bez backupu).
- `videos/` — zatwierdzone odcinki znormalizowane do 720p H.264/AAC `.mp4` + miniatury `.jpg` (bez backupu).
- `audio/` — audiobooki i historie edukacyjne PL/EN (`.m4a`/`.mp3`) + opcjonalne okładki.
- `games/` — lokalne gry HTML5 uruchamiane offline w sandboxowanym WebView (`<id>/index.html`).
- `games/_shared/voice/` — nagrania lektora PL/EN i indeks `manifest.json`. Katalog `music/` zawiera muzykę w tle.
- `reports/` — logi aktywności (`events.jsonl`, `progress.json`) ściągane z telefonu przy synchronizacji.

## Podstawowe polecenia z katalogu repozytorium `misiofon`

```bash
# Synchronizacja biblioteki na Pixela (Wi-Fi mDNS lub USB) + pobranie raportów
kids/kidsctl.sh sync

# Pobranie i konwersja filmu z YouTube do serii (dodaje na koniec kolejki)
kids/kidsctl.sh import-video numberblocks "https://..." --series-title "Numberblocks" --lang en

# Pobranie tylko do poczekalni inbox/ (do przejrzenia przez tatę)
kids/kidsctl.sh import-video numberblocks "https://..." --inbox

# Dodanie nagrania audio do historii
kids/kidsctl.sh import-audio kropla-wody plik.mp3 --story-title "Podróż kropli wody" --title "Część 1" --lang pl \
  --group swiat --unlock-date 2027-01-10
# Półka „Słuchanie” rotuje historie jak gry: 6 dziennie, po jednej z każdego rodzaju
# (bajki/powiesci/wiersze/swiat/english) gdy któraś nie odpoczywa, premiery z unlockDate jako 🆕,
# do 3 ostatnio słuchanych zostaje (najpierw niedokończone), nieruszane odpoczywają.

# Sprawdzenie manifestu i plików bez łączenia z telefonem
kids/kidsctl.sh validate

# Podsumowanie aktywności głównego profilu z ostatnich 7 dni
kids/kidsctl.sh report

# Propozycja wspólnej zabawy na podstawie pobranych wcześniej danych
make coach
```
