import { readFileSync, writeFileSync } from 'node:fs';
import { updateData } from '../src/core/update.js';
import { createFetchJson } from '../src/core/http.js';
import { emptyData, isValidData, allMatches } from '../src/core/merge.js';

const FILE = new URL('../data/data.json', import.meta.url);

function readPrevious() {
    let text;
    try {
        text = readFileSync(FILE, 'utf8');
    } catch (error) {
        if (error.code === 'ENOENT') return emptyData();
        throw error;
    }
    const data = JSON.parse(text);
    // uszkodzonego pliku z historią nie nadpisujemy po cichu
    if (!isValidData(data)) throw new Error('data/data.json ma nieoczekiwany format');
    return data;
}

const full = process.argv.includes('--full');
let requests = 0;
const fetchJson = createFetchJson();
const { data, errors, succeeded } = await updateData(readPrevious(), {
    mode: full ? 'full' : 'weekly',
    now: new Date(),
    fetchJson: url => fetchJson(url).catch(error => {
        console.warn(`Błąd: ${url} – ${error.message}`); // przyczyna widoczna w logach Actions
        throw error;
    }),
    onProgress: (_, total) => { requests = total; },
});

if (errors.length) console.warn(`Nie udało się pobrać: ${errors.join(', ')}`);
if (!succeeded) {
    console.error('Żadne zapytanie się nie udało. Dane bez zmian.');
    process.exit(1);
}

// jeden mecz w linii: czytelne diffy w Gicie
const json = JSON.stringify(data).replace(/\{"id":/g, '\n{"id":');
writeFileSync(FILE, json + '\n');

const counts = {};
for (const m of allMatches(data)) counts[m.comp] = (counts[m.comp] ?? 0) + 1;
console.log(`Tryb: ${full ? 'pełny' : 'przyrostowy'}, zapytania: ${succeeded}/${requests}`);
console.log(counts, `tabele: ${Object.keys(data.standings).join(', ')}`);
