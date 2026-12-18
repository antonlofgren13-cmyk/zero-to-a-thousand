# Zero to a Thousand

Webbapp för telefonen där man fotar svenska registreringsskyltar och samlar dem i tio spel. Ren HTML, CSS och JavaScript utan byggsteg. Publiceras med GitHub Pages från `main`, så en push till `main` uppdaterar sidan.

Svara på svenska och förklara utan facktermer. Den som använder repot är kanske inte programmerare. Visa ändringen innan den läggs ut, och pusha bara när användaren har sagt ja. Saknas Git i terminalen kan användaren committa och pusha med GitHub Desktop.

## Filer

- `games.js`: spelens regler, ordlistan och uträkningen av hur långt man har kommit.
- `app.js`: skärmar, kamera, granskning, lagring och säkerhetskopia.
- `ocr.js`: hittar skylten i bilden och läser den med Tesseract.
- `index.html`, `style.css`: innehåll och utseende.
- `sw.js`: gör att appen fungerar utan internet.
- `vendor/`: Tesseract. Ändra inte.

## Regler

- Höj numret i `CACHE` i `sw.js` varje gång någon av appens filer ändras. Annars får telefonerna inte den nya versionen. Lägg nya filer i `FILES`.
- Använd relativa sökvägar, eftersom sidan ligger i en undermapp.
- Skyltarna finns bara i telefonen, i IndexedDB `zero-to-a-thousand`. Byt inte namn på databasen och ändra inte formatet så att sparade skyltar eller gamla säkerhetskopior slutar fungera.
- Bilder och nummer får aldrig skickas från telefonen.
- Bara skyltar med tre siffror sist räknas, och 000 finns inte. Undantaget är ordspelet, som godkänner alla format.
- Utseendet följer iOS: ljust och mörkt läge, stor text och knappar på minst 44 punkter.
- Repot är offentligt. Lägg aldrig in lösenord, privata bilder eller personuppgifter.

## Prova

Starta en webbserver i mappen, till exempel `python -m http.server 8790`, och öppna `http://localhost:8790`. Prova i mobilstorlek, i ljust och mörkt läge. Kameran i telefonen kräver https och provas på den publicerade sidan.

Ser du en gammal version är det service workern: avregistrera den och töm cachen.
