// Alla spel räknas fram ur samma bok. En skylt behöver bara sparas en gång för att räknas överallt.
const pad3 = n => String(n).padStart(3, '0');
// Nummerspelen räknar bara vanliga skyltar med tre siffror sist. 000 finns inte på svenska skyltar.
const numberOf = plate => /^[A-Z]{3}\d{3}$/.test(plate) && !plate.endsWith('000') ? Number(plate.slice(3)) : null;
// Bokstäverna som kan vara ett ord: hela skylten, eller de tre första på ABC 123 och ABC 12A.
const lettersOf = plate => /^[A-ZÅÄÖ]{2,7}$/.test(plate) ? plate : /^[A-Z]{3}\d\d[A-Z\d]$/.test(plate) && !plate.endsWith('000') ? plate.slice(0, 3) : null;
// Ett ord räknas om det finns i listan, eller om spelaren själv har sagt att det är ett riktigt ord.
const wordOf = p => { const w = lettersOf(p.plate); return w && (WORDS.has(w) || p.word) ? w : null; };
const allowed = p => numberOf(p.plate) !== null || wordOf(p) !== null;

const GAMES = [
  { id: 'order', title: 'Play in Order', tone: '#ff9f1c', total: 999, how: 'Leta efter en skylt med' },
  { id: 'any', title: 'Collect Them All', tone: '#63dcb4', total: 999 },
  { id: 'down', title: 'Count Down', tone: '#7cc4ff', deep: '#0a84ff', total: 999, how: 'Leta efter en skylt med' },
  { id: 'ten', title: 'Ten in a Row', tone: '#ff9ec4', deep: '#ff2d78', total: 10, how: 'Hitta tio nummer i följd, var som helst mellan 001 och 999. Du kan ta dem i vilken ordning du vill.' },
  { id: 'hundred', title: 'Full Hundred', tone: '#ffd23f', deep: '#d99a00', total: 100, how: 'Fyll ett helt hundratal, från 100-serien till 900-serien. Det du har flest av visas här.' },
  { id: 'evens', title: 'Even Hundreds', tone: '#b9e04d', deep: '#5fa80d', total: 9, how: 'Hitta alla jämna hundratal, från 100 till 900.' },
  { id: 'straights', title: 'Straights', tone: '#ff9480', deep: '#f2542d', total: 8, how: 'Hitta alla nummer där siffrorna kommer i följd, från 012 till 789.' },
  { id: 'triples', title: 'Triples', tone: '#62d5e3', deep: '#0a9fb5', total: 9, how: 'Hitta alla nummer med tre likadana siffror.' },
  { id: 'letters', title: 'A to Z', tone: '#e6bd8c', deep: '#a9743b', total: 23, how: 'Hitta en skylt för varje första bokstav. I, Q och V används inte på vanliga svenska skyltar.' },
  { id: 'words', title: 'Real Words', tone: '#c5abff', deep: '#8a5cf0', total: null, how: 'Hitta skyltar där bokstäverna bildar ett riktigt ord. Här räknas alla sorters skyltar, även de med en bokstav sist och personliga skyltar.' },
];
const gameOf = id => GAMES.find(g => g.id === id);

const steps = (count, from, step) => Array.from({ length: count }, (_, i) => from + i * step);
const KEYS = { evens: steps(9, 100, 100), triples: steps(9, 111, 111), straights: steps(8, 12, 111), letters: [...'ABCDEFGHJKLMNOPRSTUWXYZ'] };
// Svenska ord på tre bokstäver, utan I, Q, V, Å, Ä och Ö som inte finns på vanliga skyltar.
const WORDS = new Set(`
AGA AGN AHA AKA AKT ALE ALF ALG ALL ALM ALN ALP ALT AMT ANA AND ANS APA APP APT ARA ARG ARK ARM ART ASA ASK ASP ATT
BAD BAG BAK BAL BAR BAS BED BEN BER BET BLY BOA BOB BOD BOG BOJ BOK BOM BOR BOS BOT BOX BRA BRO BRY BUA BUD BUH BUK BUR BUS BYK BYN BYT
CUP DAG DAL DAM DEG DEL DEM DEN DET DOG DOM DON DOP DOS DRA DUA DUK DUM DUN DUO DUR DUS DYK DYN DYR
EBB EGG EGO EKA EKO ELD EMO EMU ENA ENS EON EPA ERA ERG ERT ESS ETT
FAN FAR FAS FAT FAX FEG FEL FEM FES FET FEZ FLY FOG FOR FOS FOT FRU FUL FUX FYR
GAL GAM GAP GAS GAY GEL GEM GEN GER GES GET GLO GNO GNU GNY GOA GOD GOM GRO GRY GUD GUL GYM
HAJ HAK HAL HAN HAR HAS HAT HED HEJ HEL HEM HEN HES HET HOJ HON HOP HOS HOT HUD HUK HUR HUS HUT HYR HYS
JAG JAK JET JOD JON JOX JUL
KAJ KAL KAM KAN KAP KAR KAX KEL KEX KLO KOD KOJ KOK KOL KON KOR KOS KRO KRY KUB KUL KUR KUT KYL
LAD LAG LAM LAN LAT LAX LED LEK LEM LEN LER LOB LOD LOJ LOK LUR LUS LUT LUX LYA LYD LYS LYX
MAD MAJ MAK MAL MAN MAS MAT MAX MED MEJ MEK MEN MER MES MET MOD MOL MON MOR MOS MOT MUL MUN MUR MUS MYR MYS MYT
NED NEJ NER NOD NOG NOS NOT NYA NYE NYP NYS OBS OCH OCK ODE OHM OND ONT ORD ORK ORM ORO ORT OSA OSS OST OUT OXE
PAD PAJ PAR PAX PEK PER POD POL POP POR PUB PUH PYS
RAD RAK RAM RAN RAR RAS REA RED REM REN REP RES RET ROA ROM ROP ROR ROS ROT RUM RUS RYA RYK RYM RYS RYT
SAK SAL SAX SED SEG SEJ SEN SER SES SET SEX SKA SKO SKY SLY SNO SOL SOM SOP SOT SPA SPY STO SUG SUP SUR SUS SYD SYL SYN
TAG TAK TAL TAM TAR TAS TAX TEG TEN TES TJA TJO TOA TOK TOM TON TRE TRO TRY TUB TUM TUR TUT TYD TYG TYP TYR
UDD UFO UGN ULK ULL UNG UNS UPP UTE WOK WOW YEN YLA YRA YTA YXA ZEN ZON ZOO`.trim().split(/\s+/));

// Den serie som har flest nummer. Byter bara när en annan blir större, och ligger fast när den är full.
function grow(run, length, n, starts, any) {
  if (run.size === length) return;
  if (n >= run.from && n < run.from + length) starts = [run.from, ...starts];
  for (const from of starts) {
    const size = steps(length, from, 1).filter(k => any.has(k)).length;
    if (size > run.size) { run.from = from; run.size = size; }
  }
}

// Ger { spel: { found: Map(nummer, bokstav eller ord → skylt), keys, next } }
function progress(list) {
  const found = Object.fromEntries(GAMES.map(g => [g.id, new Map()]));
  const add = (id, key, p) => { if (!found[id].has(key)) found[id].set(key, p); };
  const ten = { from: 0, size: 0 }, hundred = { from: 0, size: 0 };
  for (const p of [...list].sort((a, b) => a.time - b.time)) {
    const n = numberOf(p.plate), word = wordOf(p);
    if (word) add('words', word, p);
    if (n === null) continue;
    if (KEYS.letters.includes(p.plate[0])) add('letters', p.plate[0], p);
    if (n === found.order.size + 1) add('order', n, p);
    if (n === 999 - found.down.size) add('down', n, p);
    for (const id of ['evens', 'triples', 'straights']) if (KEYS[id].includes(n)) add(id, n, p);
    if (found.any.has(n)) continue;
    add('any', n, p);
    const tens = n - n % 10;
    grow(ten, 10, n, [tens, ...steps(10, n - 9, 1).filter(k => k >= 1 && k <= 990)], found.any);
    if (n >= 100) grow(hundred, 100, n, [n - n % 100], found.any);
  }
  const keys = { ...KEYS, ten: ten.size ? steps(10, ten.from, 1) : [], hundred: hundred.size ? steps(100, hundred.from, 1) : [] };
  for (const id of ['ten', 'hundred']) for (const k of keys[id]) if (found.any.has(k)) found[id].set(k, found.any.get(k));
  const result = {};
  for (const g of GAMES) result[g.id] = { found: found[g.id], keys: keys[g.id] || [], done: found[g.id].size === g.total };
  result.order.next = found.order.size + 1; result.down.next = 999 - found.down.size;
  return result;
}
// Ordspelet har inget slut, så där siktar stapeln på nästa jämna mål.
const goalOf = (id, size) => gameOf(id).total || [5, 10, 25, 50, 100, 200, 300, 400].find(k => k > size) || Math.ceil((size + 1) / 100) * 100;
