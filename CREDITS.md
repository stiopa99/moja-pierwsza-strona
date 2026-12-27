# Źródła i licencje (CREDITS)

Projekt edukacyjny, niekomercyjny. Kod projektu: licencja MIT (plik `LICENSE`).
Poniżej zewnętrzne elementy użyte w projekcie.

## Grafiki w `icons/`

| Plik | Co to | Źródło | Licencja |
| --- | --- | --- | --- |
| `USD.svg`, `EUR.svg`, `PLN.svg`, `CHF.svg` | flagi USA, UE, Polski, Szwajcarii (wersja 4x3) | [lipis/flag-icons](https://github.com/lipis/flag-icons), pliki `flags/4x3/us.svg`, `eu.svg`, `pl.svg`, `ch.svg` (gałąź main, pakiet 7.x), bez zmian | MIT, Copyright (c) 2013 Panayiotis Lipiridis (pełny tekst poniżej) |
| `BTC.svg`, `ETH.svg` | ikony Bitcoin i Ethereum | [spothq/cryptocurrency-icons](https://github.com/spothq/cryptocurrency-icons), `svg/color/btc.svg`, `eth.svg`, bez zmian (pliki są identyczne bajt w bajt) | CC0 1.0 (domena publiczna), [tekst](https://creativecommons.org/publicdomain/zero/1.0/) |
| `SOL.png` | ikona Solany | Clearus, [Wikimedia Commons: Solana_cryptocurrency_two.jpg](https://commons.wikimedia.org/wiki/File:Solana_cryptocurrency_two.jpg), kadrowana i zmniejszona do 128x128 px | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Wymaga atrybucji, a ten plik po przeróbce musi pozostać na tej samej licencji (CC BY-SA 4.0). Nie obejmuje to kodu projektu. |

Uwaga: nazwy i logotypy Bitcoin, Ethereum i Solana oraz flagi użyto wyłącznie informacyjnie, do oznaczenia walut.
Projekt nie jest związany z żadnym z tych projektów ani nie jest przez nie wspierany.

Wcześniejsze wersje flag w tym repozytorium miały nieustalone pochodzenie, dlatego zastąpiono je plikami z flag-icons.

## Dane

| Dane | Źródło | Warunki |
| --- | --- | --- |
| Aktualne kursy walut i kryptowalut | [Coinbase, publiczny endpoint `GET /v2/exchange-rates`](https://docs.cdp.coinbase.com/coinbase-app/track-apis/exchange-rates), bez klucza | Dokumentacja mówi, że endpoint nie wymaga uwierzytelniania. Warunków użycia ani wymogu atrybucji nie ustalono. Dane są tylko orientacyjne. |
| Historia kursów walut (wykres) | [Frankfurter API v2](https://frankfurter.dev/), kursy referencyjne banków centralnych | Kod Frankfurter jest na MIT. Frankfurter nie jest właścicielem danych, obowiązują warunki ich dostawców, [opisane tu](https://frankfurter.dev/license/). Bez klucza. |
| Historia kursów kryptowalut (wykres) | [CoinGecko API](https://www.coingecko.com/en/api/), plan darmowy (Demo) | [Warunki API](https://www.coingecko.com/en/api_terms), pkt 4.3: wymagane widoczne "Powered by CoinGecko". [Poradnik atrybucji](https://brand.coingecko.com/resources/attribution-guide). Atrybucja jest w stopce strony. |

## Pełny tekst licencji MIT dla flag-icons

    The MIT License (MIT)
    
    Copyright (c) 2013 Panayiotis Lipiridis
    
    Permission is hereby granted, free of charge, to any person obtaining a copy of
    this software and associated documentation files (the "Software"), to deal in
    the Software without restriction, including without limitation the rights to
    use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
    of the Software, and to permit persons to whom the Software is furnished to do
    so, subject to the following conditions:
    
    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.
    
    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
