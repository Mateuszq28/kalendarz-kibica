import test from 'node:test';
import assert from 'node:assert/strict';
import { monthsToFetch } from '../src/core/windows.js';
import { emptyData, isValidData, mergeData, allMatches } from '../src/core/merge.js';
import { updateData } from '../src/core/update.js';
import { createStore } from '../src/core/storage.js';
import { createFetchJson } from '../src/core/http.js';

const NOW = new Date('2026-11-29T12:00:00Z');
const OLD = '2026-11-22T04:00:00.000Z';
const match = (id, start, over = {}) => ({ id, comp: 'esp.1', start, tbd: false, state: 'pre', status: 'STATUS_SCHEDULED', ...over });
const withBucket = (key, matches, updatedAt = OLD) => {
    const d = emptyData();
    d.buckets[key] = { updatedAt, matches };
    d.sources['esp.1'] = updatedAt;
    return d;
};
const event = (id, date) => ({ id, date, status: { type: { name: 'STATUS_SCHEDULED', state: 'pre' } }, competitions: [{ competitors: [] }] });

/* fetch: zapytania o La Liga z listopada obsługuje podana funkcja, reszta jest poprawnie pusta */
const fakeFetch = esp => async url => {
    if (url.includes('/esp.1/scoreboard?dates=202611')) return esp();
    if (url.includes('standings') && url.includes('jolpi')) throw new Error('brak');
    if (url.includes('standings')) return { children: [] };
    if (url.includes('jolpi')) return { MRData: { RaceTable: { Races: [] } } };
    return { events: [] };
};
const run = (data, esp, mode = 'weekly') => updateData(data, { mode, now: NOW, fetchJson: fakeFetch(esp) });

test('weekly: od ostatniej aktualizacji minus 14 dni do końca sezonu', () => {
    const months = monthsToFetch(withBucket('esp.1|202611', []), 'esp.1', 'weekly', NOW);
    assert.equal(months[0], '202611');
    assert.equal(months.at(-1), '202707');
    assert.ok(!months.includes('202610'));
});

test('zaległy mecz bez wyniku dokłada swój miesiąc, przełożony nie', () => {
    const stale = withBucket('esp.1|202609', [match('1', '2026-09-10T18:00:00.000Z')]);
    assert.ok(monthsToFetch(stale, 'esp.1', 'weekly', NOW).includes('202609'));
    assert.ok(monthsToFetch(stale, 'esp.1', 'browser', NOW).includes('202609'));
    const postponed = withBucket('esp.1|202609', [match('1', '2026-09-10T18:00:00.000Z', { state: 'post', status: 'STATUS_POSTPONED' })]);
    const alsoPre = withBucket('esp.1|202609', [match('1', '2026-09-10T18:00:00.000Z', { status: 'STATUS_POSTPONED' })]);
    assert.ok(!monthsToFetch(postponed, 'esp.1', 'weekly', NOW).includes('202609'));
    assert.ok(!monthsToFetch(alsoPre, 'esp.1', 'weekly', NOW).includes('202609'));
});

test('browser: 7 dni wstecz i 42 dni w przód', () => {
    assert.deepEqual(monthsToFetch(withBucket('esp.1|202611', []), 'esp.1', 'browser', NOW), ['202611', '202612', '202701']);
});

test('full oraz brak historii obejmują cały sezon', () => {
    for (const months of [monthsToFetch(withBucket('esp.1|202611', []), 'esp.1', 'full', NOW), monthsToFetch(emptyData(), 'esp.1', 'weekly', NOW)]) {
        assert.equal(months.length, 13);
        assert.equal(months[0], '202607');
    }
});

test('błąd i śmieciowa odpowiedź niczego nie kasują i nie przesuwają znacznika', async () => {
    for (const bad of [() => { throw new Error('HTTP 500'); }, () => '<html>']) {
        const input = withBucket('esp.1|202611', [match('1', '2026-11-30T20:00:00.000Z')]);
        const copy = structuredClone(input);
        const { data, errors } = await run(input, bad);
        assert.deepEqual(data.buckets['esp.1|202611'], copy.buckets['esp.1|202611']);
        assert.equal(data.sources['esp.1'], OLD);
        assert.ok(errors.some(e => e.includes('La Liga')));
        assert.deepEqual(input, copy, 'wejście nie jest zmieniane');
    }
});

test('pusta odpowiedź nie zastępuje niepustego miesiąca', async () => {
    const { data } = await run(withBucket('esp.1|202611', [match('1', '2026-11-30T20:00:00.000Z')]), () => ({ events: [] }));
    assert.equal(data.buckets['esp.1|202611'].matches.length, 1);
});

test('niepusta odpowiedź zastępuje miesiąc i przesuwa znacznik', async () => {
    const { data, succeeded } = await run(withBucket('esp.1|202611', [match('1', '2026-11-30T20:00:00.000Z')]),
        () => ({ events: [event('2', '2026-11-30T20:00Z')] }));
    assert.deepEqual(data.buckets['esp.1|202611'].matches.map(m => m.id), ['2']);
    assert.equal(data.sources['esp.1'], NOW.toISOString());
    assert.equal(data.generatedAt, NOW.toISOString());
    assert.ok(succeeded > 0);
});

test('całkowita awaria: zero sukcesów i brak zmiany daty', async () => {
    const { succeeded, data } = await updateData(emptyData(), { mode: 'browser', now: NOW, fetchJson: async () => { throw new Error('offline'); } });
    assert.equal(succeeded, 0);
    assert.equal(data.generatedAt, null);
});

test('mergeData: nowszy kubełek wygrywa w obu kolejnościach', () => {
    const a = withBucket('esp.1|202611', [match('old', '2026-11-30T20:00:00.000Z')], OLD);
    const b = withBucket('esp.1|202611', [match('new', '2026-11-30T20:00:00.000Z')], NOW.toISOString());
    for (const merged of [mergeData(a, b), mergeData(b, a)]) {
        assert.equal(merged.buckets['esp.1|202611'].matches[0].id, 'new');
        assert.equal(merged.sources['esp.1'], NOW.toISOString());
    }
});

test('allMatches: przeniesiony mecz liczy się raz, z nowszego kubełka', () => {
    const d = withBucket('esp.1|202704', [match('1', '2027-04-01T18:00:00.000Z')], NOW.toISOString());
    d.buckets['esp.1|202611'] = { updatedAt: OLD, matches: [match('1', '2026-11-30T20:00:00.000Z'), match('2', '2026-11-01T20:00:00.000Z')] };
    assert.deepEqual(allMatches(d).map(m => [m.id, m.start.slice(0, 7)]), [['2', '2026-11'], ['1', '2027-04']]);
});

test('uszkodzone dane są odrzucane', () => {
    for (const bad of [null, 'x', { version: 0 }, { version: 1 }, { version: 1, buckets: { a: {} }, sources: {}, standings: {} },
        { version: 1, buckets: { a: { updatedAt: OLD, matches: [null] } }, sources: {}, standings: {} }]) {
        assert.equal(isValidData(bad), false);
    }
    assert.equal(isValidData(emptyData()), true);
});

test('zablokowany lub pełny localStorage nie wywraca strony', () => {
    const blocked = createStore(() => { throw new Error('SecurityError'); });
    assert.equal(blocked.load('k'), null);
    assert.equal(blocked.save('k', 1), false);
    const full = createStore(() => ({ getItem: () => '{uszkodzony', setItem: () => { throw new Error('Quota'); } }));
    assert.equal(full.load('k'), null);
    assert.equal(full.save('k', 1), false);
});

test('fetchJson ponawia po błędzie, a po wyczerpaniu prób rzuca', async () => {
    let calls = 0;
    const flaky = createFetchJson({ retryDelayMs: 0, fetchImpl: async () => (++calls < 2 ? { ok: false, status: 429 } : { ok: true, json: async () => 7 }) });
    assert.equal(await flaky('u'), 7);
    const dead = createFetchJson({ retryDelayMs: 0, retries: 1, fetchImpl: async () => ({ ok: false, status: 500 }) });
    await assert.rejects(dead('u'), /HTTP 500/);
});

test('gdy udaje się tylko mniejszość zapytań, data danych się nie przesuwa', async () => {
    const onlyF1 = async url => {
        if (url.includes('jolpi') && !url.includes('standings')) return { MRData: { RaceTable: { Races: [] } } };
        throw new Error('403');
    };
    const input = { ...emptyData(), generatedAt: OLD };
    const { data, succeeded } = await updateData(input, { mode: 'browser', now: NOW, fetchJson: onlyF1 });
    assert.ok(succeeded > 0);
    assert.equal(data.generatedAt, OLD);
});

test('pamięć ze złą datą lub zepsutą tabelą jest odrzucana', () => {
    const badDate = withBucket('esp.1|202611', [match('1', 'nie-data')]);
    assert.equal(isValidData(badDate), false);
    for (const groups of [[{}], [{ cols: [], rows: [null] }], [null]]) {
        assert.equal(isValidData({ ...emptyData(), standings: { 'esp.1': { updatedAt: OLD, groups } } }), false);
    }
});
