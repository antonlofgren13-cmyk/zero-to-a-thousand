# Zero to a Thousand

Webbapp där man fotar svenska registreringsskyltar och samlar nummer, bokstäver och ord i tio spel samtidigt. En sparad skylt räknas i alla spel där den passar, och skyltar som inte räknas sparas inte. Reglerna ligger i `games.js`.

- Avläsningen sker i telefonen med [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0, ligger i `vendor/`).
- Bilder och nummer sparas bara i telefonen (IndexedDB). Inget skickas någonstans.
- Fungerar utan internet efter första besöket. Höj `CACHE` i `sw.js` när en fil ändras.
- Inget byggsteg: öppna mappen via en webbserver, till exempel `python -m http.server`.

Vill du ha en egen version? Följ [KOM-IGANG.md](KOM-IGANG.md).
