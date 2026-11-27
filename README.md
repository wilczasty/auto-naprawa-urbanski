# Strona – Auto-Naprawa Aleksander Urbański (Kolbudy)

Statyczna strona warsztatu samochodowego (HTML + CSS + JS), bez płatnych usług.
Nowa wersja starej strony autourbanski.pl: ten sam warsztatowy klimat (żółty + czerń z logo), nowoczesny wygląd.

| Co | Czym | Koszt |
|---|---|---|
| Hosting | GitHub Pages | 0 zł |
| Panel do edycji treści | Pages CMS (app.pagescms.org) – plik `.pages.yml` | 0 zł |
| Rezerwacje wizyt + formularz kontaktowy | własny skrypt Google Apps Script + Kalendarz Google (`rezerwacje/`) | 0 zł |
| Mapa dojazdu | Mapy Google, wczytywane dopiero po kliknięciu | 0 zł |

## Sekcje strony
Pasek „Pomoc drogowa 24/7” · baner (godziny: „otwarte teraz / zamknięte”) · O firmie · Usługi + FAQ ·
**Opinie z Google (slider, filtr gwiazdek)** · Galeria (ukryta, dopóki nie ma zdjęć) · Aktualności (znikają po dacie) ·
Umów wizytę (kalendarz) · Kontakt (telefony, godziny, mapa, formularz) · tryb świąteczny (śnieg).

## Struktura
```
index.html                 – SZABLON (pola {{…}} wypełnia build treściami z content/)
content/                   – ⭐ treści z panelu: strona.json (kontakt, godziny, pomoc drogowa), o-firmie.json,
                             oferta.json (usługi + usługi do rezerwacji + FAQ), opinie.json, galeria.json,
                             wydarzenia/*.json (aktualności), teksty.json, rezerwacje.json, firma.json, wyglad.json, swieta.json
media/galeria/<Kategoria>/ – ⭐ zdjęcia galerii (podfolder = przycisk kategorii)
media/strona/              – zdjęcia na stronę; stare-logo.jpg = podgląd linku, gdy brak zdjęć
build/build.mjs            – budowanie do _site/ (npm run build)
js/config.js               – adres skryptu rezerwacji (pusty = kalendarz wyłączony; podgląd: ?rezerwacje=demo)
rezerwacje/                – Kod.gs + INSTRUKCJA.md (wdrożenie na koncie Google warsztatu)
```

## Opinie z Google
Na razie ręcznie w panelu „Opinie z Google” (przepisane z profilu w Mapach Google). Na stronie pokazują się tylko opinie
z co najmniej „Pokazuj opinie od … gwiazdek” (domyślnie 4). Automatyczne pobieranie (Google Places API) wymaga klucza
API na koncie Google warsztatu i zwraca maks. 5 opinii – do decyzji później.

## Podgląd lokalnie
```bash
npm ci && npm run build && python3 -m http.server -d _site 8000
# http://localhost:8000/?rezerwacje=demo   (kalendarz z przykładowymi terminami)
# http://localhost:8000/?swieta=1          (tryb świąteczny)
```
