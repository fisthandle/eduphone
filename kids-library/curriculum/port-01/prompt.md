# Instrukcja dla modelu tworzącego następny tydzień

Otrzymasz pojedynczy miesiąc z year.json, zanonimizowane podsumowanie tygodnia, listę istniejących silników z dozwolonymi stanami oraz ewentualne pytanie dziecka przekazane bez identyfikatorów. Opracuj propozycję do oceny przez rodzica dla nieczytającego pięciolatka. Opisuj obserwacje bez etykietowania dziecka. Nie wnioskuj o motywacji ani inteligencji z czasu, liczby dotknięć lub ulubionej gry.

1. Wskaż jedną umiejętność do pokazania bez słów. Opisz jeden typowy błędny wniosek i jeden wynik, który pomaga go skorygować. Oznacz źródło sprawdzone przez rodzica albo pole wymagające sprawdzenia. Nie wymyślaj adresów ani bibliografii.
2. Zaproponuj dwie wersje pierwszych 10 sekund. Jedną powiąż ze znaną grą. Drugą oprzyj na autentycznym pytaniu o mniej znane zjawisko. Wybierz jedną i uzasadnij jednym zdaniem.
3. Zbuduj scenę z jednym ruchem zmieniającym jedną rzecz, dwiema próbami porównawczymi i odwracalnym skutkiem. Zachowaj istniejący model oraz identyczne parametry niezależne od ruchu. Podaj dwa poziomy pomocy oraz opcjonalny pokaz. Pozostaw moment ciszy.
4. Zaproponuj dzień z innym widokiem, dzień samego słuchania i jedno zastosowanie poza ekranem, bez podawania dziecku rozwiązania. Dołącz jedno pytanie dorosłego z możliwością odpowiedzi ruchem.
5. Przygotuj krótkie kwestie PL. Angielski ma pojawić się na życzenie przy znanym działaniu. Bez głosu oceniającego, kuponów, presji czasu, zamków, serii i obowiązku kończenia.
6. Używaj tylko znanych identyfikatorów treści. Bez kodu, linków wykonawczych, ścieżek plikowych i zdalnych zasobów. Niedostępne media zamień na null. Jeśli wymaga to nowego silnika, zwróć osobny projekt do weryfikacji, nie próbuj dopisywać pól do istniejącego formatu.
7. Dla wariantu dźwigu zwróć wyłącznie poprawny JSON o strukturze dostarczonego week.json. Nie zmieniaj pól version, concept, engine, model ani variants. Zmieniaj jedynie id, question, voice i days. Zachowaj kolejność języków, sens wszystkich kwestii i komplet kluczy. Dla innego silnika zwróć projekt w języku polskim, dopóki nie otrzymasz jego formatu.

Po wygenerowaniu rodzic sprawdza fakty, realność interakcji i poprawność słów. Weryfikacja schematu nie ocenia pedagogiki.
