import { COMPETITIONS, SOCCER_SLUGS } from './config.js';
import { parseScoreboard, parseStandings } from './espn.js';
import { parseF1, parseF1Standings } from './f1.js';
import { monthsToFetch } from './windows.js';

const ESPN = 'https://site.api.espn.com/apis';
const F1 = 'https://api.jolpi.ca/ergast/f1';
const F1_YEARS = ['2026', '2027'];

async function pool(tasks, size, onDone) {
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(size, tasks.length) }, async () => {
        while (next < tasks.length) {
            await tasks[next++]();
            onDone();
        }
    }));
}

/** Pobiera dane i zwraca ich nową kopię. Nieudane zapytania zostawiają stare dane. */
export async function updateData(input, { mode, now, fetchJson, concurrency = 6, onProgress }) {
    const data = structuredClone(input);
    const stamp = now.toISOString();
    const failed = new Set();   // etykiety do komunikatu
    const broken = new Set();   // rozgrywki, którym nie przesuwamy znacznika
    let succeeded = 0;

    const attempt = (comp, label, work) => async () => {
        try {
            await work();
            succeeded++;
        } catch {
            failed.add(label);
            if (comp) broken.add(comp);
        }
    };
    // pusta odpowiedź nigdy nie zastępuje danych
    const putBucket = (key, matches) => {
        if (matches.length) data.buckets[key] = { updatedAt: stamp, matches };
    };
    const putTable = (key, groups) => { data.standings[key] = { updatedAt: stamp, groups }; };

    const soccer = [];
    for (const comp of SOCCER_SLUGS) {
        const { label, table } = COMPETITIONS[comp];
        for (const month of monthsToFetch(input, comp, mode, now)) {
            soccer.push(attempt(comp, label, async () => {
                const json = await fetchJson(`${ESPN}/site/v2/sports/soccer/${comp}/scoreboard?dates=${month}&limit=500`);
                putBucket(`${comp}|${month}`, parseScoreboard(json, comp));
            }));
        }
        if (table) {
            soccer.push(attempt(null, `${label} (tabela)`, async () => {
                putTable(comp, parseStandings(await fetchJson(`${ESPN}/v2/sports/soccer/${comp}/standings`)));
            }));
        }
    }

    // Jolpica ma ostry limit zapytań, więc idzie osobno i po kolei
    const f1 = F1_YEARS.map(year => attempt('f1', 'Formuła 1', async () => {
        const schedule = await fetchJson(`${F1}/${year}.json?limit=40`);
        const winners = await fetchJson(`${F1}/${year}/results/1.json?limit=40`);
        putBucket(`f1|${year}`, parseF1(schedule, winners));
    }));
    const f1Tables = [['drivers', 'driverstandings'], ['constructors', 'constructorstandings']].map(([kind, path]) =>
        attempt(null, 'Formuła 1 (klasyfikacje)', async () => {
            putTable(`f1.${kind}`, parseF1Standings(await fetchJson(`${F1}/current/${path}.json?limit=40`), kind));
        }));

    const total = soccer.length + f1.length + f1Tables.length;
    let done = 0;
    const tick = () => onProgress?.(++done, total);
    await Promise.all([pool(soccer, concurrency, tick), pool([...f1, ...f1Tables], 1, tick)]);

    for (const comp of [...SOCCER_SLUGS, 'f1']) {
        if (!broken.has(comp)) data.sources[comp] = stamp;
    }
    // datę "Dane z" przesuwamy tylko, gdy udała się większość zapytań
    if (succeeded > total / 2) data.generatedAt = stamp;
    return { data, errors: [...failed], succeeded };
}
