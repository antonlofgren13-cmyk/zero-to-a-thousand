# Gör din egen version av appen

Här får du en egen kopia av Zero to a Thousand som du kan ändra med hjälp av Claude. Din kopia får en egen länk. Det du ändrar påverkar inte originalet, och ingen annans ändringar hamnar hos dig om du inte själv hämtar dem.

Vill du bara spela behöver du inget av detta. Använd då länken du redan har.

## Det här behöver du

- En dator med Windows eller Mac.
- Ett konto på [GitHub](https://github.com/signup). Det är gratis.
- [GitHub Desktop](https://desktop.github.com). Programmet är gratis och hämtar och skickar filerna.
- [Claude för datorn](https://claude.com/download) och ett betalt Claude-abonnemang, till exempel Pro. Fliken **Code** ingår inte i gratisversionen.

## 1. Ta en egen kopia på GitHub

1. Logga in på GitHub och öppna <https://github.com/antonlofgren13-cmyk/zero-to-a-thousand>.
2. Klicka på **Fork** uppe till höger och sedan på **Create fork**.

Nu finns appen på ditt eget konto. Kopian är offentlig, så lägg aldrig in lösenord eller privata bilder i den.

## 2. Slå på din egen länk

1. Öppna din kopia på GitHub och klicka på **Settings** och sedan **Pages**.
2. Välj **Deploy from a branch** under **Source**.
3. Välj **main** och **/ (root)** under **Branch** och klicka på **Save**.

Efter någon minut finns appen på `https://DITT-NAMN.github.io/zero-to-a-thousand/`, där DITT-NAMN är ditt användarnamn på GitHub.

## 3. Hämta kopian till datorn

1. Öppna GitHub Desktop och logga in med ditt GitHub-konto.
2. Välj **File** och **Clone repository**.
3. Välj din `zero-to-a-thousand` i listan, välj var mappen ska ligga och klicka på **Clone**.
4. Om du får frågan hur du ska använda kopian, välj **For my own purposes**.

## 4. Ändra appen med Claude

1. Öppna Claude, logga in och klicka på fliken **Code**.
2. Välj att arbeta lokalt på datorn och öppna mappen `zero-to-a-thousand`.
3. Skriv vad du vill ändra, till exempel: "Gör knappen för att fota större."
4. Be Claude visa appen innan du lägger ut den.

Claude läser filen `CLAUDE.md` i mappen och vet därför hur appen är byggd. Om Claude säger att Git saknas på datorn, be om hjälp att installera det.

## 5. Lägg ut ändringen

1. Öppna GitHub Desktop. Där syns allt som har ändrats.
2. Skriv kort vad du har gjort i rutan **Summary** och klicka på **Commit to main**.
3. Klicka på **Push origin**.

Efter någon minut är din länk uppdaterad. Öppna appen i telefonen, stäng den helt och öppna den igen för att få den nya versionen.

## Flytta dina skyltar till den nya länken

Skyltarna sparas i telefonen och hör ihop med länken. Din egen länk börjar därför tom.

1. Öppna den gamla appen, gå till **Alla bilder** och tryck på **Spara kopia** längst ned.
2. Öppna din nya länk i Safari, tryck på **Dela** och **Lägg till på hemskärmen**.
3. Öppna den nya appen från hemskärmen, gå till **Alla bilder** och tryck på **Läs in kopia**. Välj filen du sparade.

Ta inte bort den gamla appen förrän du har sett att alla skyltar finns i den nya.

## Hämta nyheter från originalet

Öppna din kopia på GitHub och klicka på **Sync fork** och sedan **Update branch**. Klicka därefter på **Fetch origin** och **Pull origin** i GitHub Desktop. Om GitHub säger att ändringarna krockar, välj inte **Discard commits**, för då försvinner dina egna ändringar. Be Claude om hjälp i stället.
