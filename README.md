# Przelicznik walut

Prosta strona, która przelicza między dolarem (USD), złotym (PLN), frankiem szwajcarskim (CHF), euro (EUR) oraz kryptowalutami Bitcoin (BTC), Solana (SOL) i Ethereum (ETH). Kursy są pobierane na żywo z internetu.

> To projekt edukacyjny, wykonany na zaliczenie mentoringu. Jest niekomercyjny. Kursy są **tylko orientacyjne**, nie są poradą finansową i nie nadają się do prawdziwych transakcji.

## Jak uruchomić

1. Pobierz repozytorium jako ZIP albo sklonuj: `git clone https://github.com/stiopa99/moja-pierwsza-strona.git`
2. Otwórz plik `index.html` w przeglądarce.
3. Potrzebne jest połączenie z internetem (kursy i wykresy są pobierane z zewnętrznych serwisów).

Gdyby kursy się nie ładowały po otwarciu pliku, uruchom lokalny serwer w folderze projektu:

```
python -m http.server
```

i wejdź na `http://localhost:8000`.

## Co potrafi

- Przeliczanie w obie strony: wpisz kwotę w dowolnym polu, a pozostałe przeliczą się od razu.
- Liczby w polskim zapisie i nie tylko: `1234,56`, `1234.56`, `1 234,56`, `1.234,56`, `1,234.56`. Niepoprawne lub niejednoznaczne wpisy (np. `12abc`, `1e3`, `-5`, `1.234`) są odrzucane z komunikatem pod polem. Maksymalna kwota to 1 000 000 000 000.
- Małe kwoty nie zaokrąglają się do zera, a bardzo duże i bardzo małe wyniki są pokazywane w zapisie naukowym.
- Wykres kursu z ostatnich 30 dni dla wybranej waluty (USD pokazuje kurs w PLN, pozostałe w USD), z podpowiedzią po najechaniu myszą.
- Kursy odświeżają się co minutę, ale tylko gdy karta jest widoczna; jest też przycisk „Odśwież kursy”. Strona pokazuje godzinę pobrania kursów.
- Wykresy są trzymane w pamięci przez 5 minut, zapytania mają limit czasu, a przy błędzie sieci, braku internetu lub limicie zapytań (429) strona pokazuje komunikat i ostatnie pobrane dane, jeśli je ma.
- Podstawowa dostępność: etykiety pól, widoczny fokus, komunikaty czytane przez czytniki ekranu, opis wykresu, układ działa też na telefonie.

## Skąd są dane

- Kursy walut i kryptowalut: [Coinbase](https://www.coinbase.com/) (publiczny endpoint kursów)
- Wykresy walut: [Frankfurter](https://frankfurter.dev/) (kursy referencyjne banków centralnych)
- Wykresy kryptowalut: Powered by [CoinGecko](https://www.coingecko.com/en/api/)

Zapytania idą bezpośrednio z przeglądarki do tych serwisów (poznają więc adres IP użytkownika). Strona nie ma własnego serwera, cookies ani analityki.

## Struktura plików

```
index.html   strona
style.css    wygląd
app.js       logika: parsowanie kwot, przeliczanie, pobieranie kursów, wykres
icons/       flagi i ikony kryptowalut
LICENSE      licencja kodu (MIT)
CREDITS.md   źródła i licencje ikon oraz danych
```

## Licencje

- Kod: licencja MIT, patrz [LICENSE](LICENSE).
- Flagi (MIT) oraz ikony BTC, ETH i SOL (CC0) pochodzą z zewnętrznych projektów, szczegóły w [CREDITS.md](CREDITS.md).
