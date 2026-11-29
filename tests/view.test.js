import test from 'node:test';
import assert from 'node:assert/strict';
import { isPast, inView, teamRows, knownTeams, findTeam, sanitizeSettings } from '../src/ui/filter.js';
import { resultHTML, calendarUrl, sectionBody, dayNumbers, errorSummary } from '../src/ui/views.js';
import { tablesHTML } from '../src/ui/tables.js';

const NOW = Date.parse('2026-11-29T12:00:00Z');
const match = (over = {}) => ({
    id: '1', comp: 'esp.1', start: '2026-11-28T20:00:00.000Z', tbd: false, state: 'post', status: 'STATUS_FULL_TIME',
    home: { id: '86', name: 'Real Madrid', score: 2 }, away: { id: '96', name: 'Alavés', score: 1 },
    venue: 'Bernabéu', city: 'Madrid', ...over,
});
const state = (over = {}) => ({
    year: 2026, month: 11, past: 'none', filterOn: false,
    clubs: new Set(), leagues: new Set(), from: '', to: '', custom: [], ...over,
});

test('rok i miesiąc liczone według Warszawy', () => {
    const midnight = match({ start: '2026-11-30T23:30:00.000Z', state: 'pre' });
    assert.equal(inView(midnight, state(), NOW), false);
    assert.equal(inView(midnight, state({ month: 12 }), NOW), true);
    assert.equal(inView(midnight, state({ month: 'all' }), NOW), true);
    assert.equal(inView(midnight, state({ month: 'all', year: 2027 }), NOW), false);
});

test('ukrywanie minionych', () => {
    assert.equal(isPast(match(), NOW), true);
    assert.equal(isPast(match({ state: 'pre', start: '2026-11-29T11:00:00.000Z' }), NOW), false);
    assert.equal(inView(match(), state({ past: 'hide' }), NOW), false);
});

test('filtr klubów, lig i dat działa tylko po włączeniu', () => {
    const picks = over => state({ filterOn: true, ...over });
    assert.equal(inView(match(), picks({ clubs: new Set(['86']) }), NOW), true);
    assert.equal(inView(match(), picks({ clubs: new Set(['96']) }), NOW), true);
    assert.equal(inView(match(), picks({ clubs: new Set(['83']) }), NOW), false);
    assert.equal(inView(match(), picks({ leagues: new Set(['eng.1']) }), NOW), false);
    assert.equal(inView(match(), picks({ from: '2026-11-29' }), NOW), false);
    assert.equal(inView(match(), picks({ to: '2026-11-27' }), NOW), false);
    assert.equal(inView(match(), state({ clubs: new Set(['83']), from: '2026-12-01' }), NOW), true);
});

test('F1 jako pozycja filtra klubów', () => {
    const race = { id: 'f1-1', comp: 'f1', name: 'X', start: '2026-11-22T04:00:00.000Z', state: 'post' };
    assert.equal(inView(race, state({ filterOn: true, clubs: new Set(['f1']) }), NOW), true);
    assert.equal(inView(race, state({ filterOn: true, clubs: new Set(['86']) }), NOW), false);
});

test('mecze drużyny i lista znanych drużyn', () => {
    const list = [match(), match({ id: '2', away: { id: '86', name: 'Real Madrid' }, home: { id: '96', name: 'Alavés' } }),
        match({ id: '3', home: { id: '', name: '?' }, away: { id: '5', name: 'Zeta' } })];
    assert.equal(teamRows(list, '86').length, 2);
    assert.deepEqual(knownTeams(list), [{ id: '96', name: 'Alavés' }, { id: '86', name: 'Real Madryt' }, { id: '5', name: 'Zeta' }]);
});

test('wyszukiwanie własnego klubu', () => {
    const teams = [{ id: '1', name: 'Liverpool' }, { id: '2', name: 'Leeds United' }, { id: '3', name: 'Łódź' }];
    assert.equal(findTeam(teams, ' liverpool ').id, '1');
    assert.equal(findTeam(teams, 'leeds').id, '2');
    assert.equal(findTeam(teams, 'l'), null);
    assert.equal(findTeam(teams, ''), null);
});

test('zepsute ustawienia z pamięci są odrzucane polami', () => {
    assert.deepEqual(sanitizeSettings('śmieć'), { past: 'none', filterOn: false, clubs: [], leagues: [], from: '', to: '', custom: [] });
    const s = sanitizeSettings({ past: 'zle', clubs: 'x', custom: [null, { id: '5', name: 'Zeta' }, { id: 5 }], from: 3, filterOn: true });
    assert.deepEqual(s.custom, [{ id: '5', name: 'Zeta' }]);
    assert.equal(s.past, 'none');
    assert.equal(s.from, '');
    assert.equal(s.filterOn, true);
});

test('wynik: tylko w trybie pokazywania, nigdy nie udaje końcowego', () => {
    assert.equal(resultHTML(match(), 'none', NOW), '');
    assert.match(resultHTML(match(), 'score', NOW), /2 : 1/);
    assert.match(resultHTML(match({ pens: [4, 3] }), 'score', NOW), /k\. 4:3/);
    assert.match(resultHTML(match({ state: 'in', status: 'STATUS_SECOND_HALF' }), 'score', NOW), /w trakcie przy ostatniej aktualizacji/);
    assert.match(resultHTML(match({ state: 'pre', status: 'STATUS_SCHEDULED', home: { name: 'a', score: null }, start: '2026-11-01T20:00:00.000Z' }), 'score', NOW), /brak wyniku/);
    assert.match(resultHTML(match({ comp: 'f1', winner: 'Max Verstappen', home: undefined, away: undefined }), 'score', NOW), /Zwycięzca: Max Verstappen/);
});

test('przełożony mecz ma etykietę w każdym trybie', () => {
    for (const past of ['none', 'score']) assert.match(resultHTML(match({ status: 'STATUS_POSTPONED' }), past, NOW), /przełożony/);
    assert.match(resultHTML(match({ status: 'STATUS_CANCELED' }), 'none', NOW), /odwołany/);
});

test('Kalendarz Google: dwie godziny albo cały dzień przy nieznanej godzinie', () => {
    assert.match(calendarUrl(match()), /dates=20261128T200000Z\/20261128T220000Z/);
    assert.match(calendarUrl(match({ tbd: true, start: '2026-12-31T23:30:00.000Z' })), /dates=20270101\/20270102/);
});

test('nazwy ze źródła są escapowane', () => {
    const evil = match({ home: { id: '1', name: '<img src=x onerror=alert(1)>', score: 1 }, venue: '"><script>' });
    for (const mode of ['team', 'series', 'day', 'f1']) {
        const html = sectionBody(mode, [evil], { past: 'score', now: NOW, days: dayNumbers([evil]), custom: new Set() });
        assert.ok(!html.includes('<img') && !html.includes('<script'), mode);
    }
});

test('numer dnia meczowego pochodzi z całego sezonu', () => {
    const sept = match({ comp: 'uefa.champions', start: '2026-09-08T19:00:00.000Z' });
    const nov = match({ id: '2', comp: 'uefa.champions' });
    const html = sectionBody('day', [nov], { past: 'none', now: NOW, days: dayNumbers([sept, nov]), custom: new Set() });
    assert.match(html, /Dzień Meczowy 2 \(28\.11\.2026\)/);
});

test('tabele: polskie nazwy grup, wyróżnienie i brak danych', () => {
    const standings = { 'uefa.nations': { updatedAt: 'x', groups: [{ name: 'Group B4', cols: ['#', 'Drużyna'], rows: [{ teamId: '471', cells: [1, 'Poland'] }] }] } };
    const html = tablesHTML(standings, new Set(['471']), new Set(['uefa.nations']));
    assert.match(html, /Grupa B4/);
    assert.match(html, /Polska/);
    assert.match(html, /data-highlight/);
    assert.match(tablesHTML({}, new Set(), new Set()), /Brak tabel/);
});

test('komunikat o błędach jest krótki', () => {
    assert.equal(errorSummary(['La Liga', 'Formuła 1']), 'La Liga, Formuła 1');
    assert.equal(errorSummary(['a', 'b', 'c', 'd', 'e', 'f']), 'a, b, c i 3 inne pozycje');
    assert.equal(errorSummary(Array.from({ length: 23 }, (_, i) => `${i}`)), '0, 1, 2 i 20 innych pozycji');
});

test('przyszły mecz przełożony lub odwołany nie jest minionym', () => {
    for (const status of ['STATUS_POSTPONED', 'STATUS_CANCELED']) {
        const future = match({ start: '2026-12-05T20:00:00.000Z', state: 'post', status });
        assert.equal(isPast(future, NOW), false, status);
        assert.equal(inView(future, state({ month: 12, past: 'hide' }), NOW), true, status);
    }
});
