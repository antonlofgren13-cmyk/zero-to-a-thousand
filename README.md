# Zero to a Thousand

Webbapp där man fotar svenska registreringsskyltar och samlar alla nummer från 000 till 999, i ordning (Play in Order) eller fritt (Collect Them All).

- Avläsningen sker i telefonen med [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0, ligger i `vendor/`).
- Bilder och nummer sparas bara i telefonen (IndexedDB). Inget skickas någonstans.
- Fungerar utan internet efter första besöket. Höj `CACHE` i `sw.js` när en fil ändras.
- Inget byggsteg: öppna mappen via en webbserver, till exempel `python -m http.server`.
