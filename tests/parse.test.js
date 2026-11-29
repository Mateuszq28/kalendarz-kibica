import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseScoreboard, parseStandings } from '../src/core/espn.js';
import { parseF1, parseF1Standings } from '../src/core/f1.js';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
const event = (over = {}, compOver = {}) => ({
    id: '1', date: '2026-12-01T20:00Z',
    status: { type: { name: 'STATUS_SCHEDULED', state: 'pre', completed: false } },
    competitions: [{ timeValid: true, competitors: [
        { homeAway: 'home', score: '0', team: { id: '10', displayName: 'A' } },
        { homeAway: 'away', score: '0', team: { id: '11', displayName: 'B' } },
    ], ...compOver }],
    ...over,
});

test('zakończony i zaplanowany mecz z prawdziwej odpowiedzi', () => {
    const [done, next] = parseScoreboard(fixture('scoreboard'), 'esp.1');
    assert.equal(done.id, '401882821');
    assert.equal(done.comp, 'esp.1');
    assert.equal(done.start, '2026-11-01T13:00:00.000Z');
    assert.equal(done.state, 'post');
    assert.deepEqual(done.home, { id: '2922', name: 'Getafe', score: 3 });
    assert.equal(done.venue, 'Estadio Coliseum');
    assert.equal(done.city, 'Getafe');
    assert.equal(next.state, 'pre');
    assert.equal(next.home.score, null);
});

test('niepewna godzina, karne i grupa', () => {
    const [tbd] = parseScoreboard({ events: [event({}, { timeValid: false, altGameNote: 'UEFA Nations League, Group C2' })] }, 'uefa.nations');
    assert.equal(tbd.tbd, true);
    assert.equal(tbd.group, 'C2');
    const pens = event({ status: { type: { name: 'STATUS_FINAL_PEN', state: 'post', completed: true } } });
    pens.competitions[0].competitors.forEach((c, i) => { c.score = '1'; c.shootoutScore = i ? 3 : 4; });
    assert.deepEqual(parseScoreboard({ events: [pens] }, 'eng.fa')[0].pens, [4, 3]);
});

test('przełożony mecz nie dostaje wyniku', () => {
    const [m] = parseScoreboard({ events: [event({ status: { type: { name: 'STATUS_POSTPONED', state: 'post', completed: false } } })] }, 'esp.1');
    assert.equal(m.home.score, null);
});

test('braki w danych nie wywracają parsera', () => {
    const [m] = parseScoreboard({ events: [event({}, { competitors: [{ homeAway: 'home' }, { homeAway: 'away' }] })] }, 'eng.fa');
    assert.equal(m.venue, '');
    assert.equal(m.home.name, '?');
    assert.equal(m.home.score, null);
    assert.deepEqual(parseScoreboard({ events: [{ id: '2' }, event()] }, 'eng.fa').map(x => x.id), ['1']);
});

test('odpowiedź bez tablicy events to błąd', () => {
    assert.throws(() => parseScoreboard({ code: 400 }, 'esp.1'));
    assert.throws(() => parseScoreboard('<html>', 'esp.1'));
    assert.deepEqual(parseScoreboard({ events: [] }, 'esp.1'), []);
});

test('tabela ligowa', () => {
    const groups = parseStandings(fixture('standings'));
    assert.equal(groups.length, 2);
    assert.equal(groups[0].name, 'Group A1');
    assert.deepEqual(groups[0].cols, ['#', 'Drużyna', 'M', 'Z', 'R', 'P', 'Bramki', '+/-', 'Pkt']);
    assert.deepEqual(groups[0].rows.map(r => r.cells[0]), [1, 2, 3, 4]);
    const italy = groups[0].rows.find(r => r.teamId === '162');
    assert.deepEqual(italy.cells.slice(1), ['Italy', 6, 3, 1, 2, '12:10', '+2', 10]);
    assert.throws(() => parseStandings({ children: [] }));
});

test('terminarz F1 ze zwycięzcą', () => {
    const [first, last] = parseF1(fixture('f1-schedule'), fixture('f1-winners'));
    assert.equal(first.id, 'f1-2026-1');
    assert.equal(first.comp, 'f1');
    assert.equal(first.start, '2026-03-08T04:00:00.000Z');
    assert.equal(first.state, 'post');
    assert.ok(first.winner.length > 3);
    assert.equal(last.state, 'pre');
    assert.equal(last.winner, undefined);
    assert.ok(last.name.endsWith('Grand Prix'));
});

test('wyścig F1 bez godziny', () => {
    const schedule = { MRData: { RaceTable: { Races: [{ season: '2027', round: '1', raceName: 'X Grand Prix', date: '2027-03-07' }] } } };
    const [race] = parseF1(schedule, { MRData: { RaceTable: { Races: [] } } });
    assert.equal(race.tbd, true);
    assert.equal(race.venue, '');
    assert.throws(() => parseF1({}, {}));
});

test('klasyfikacje F1', () => {
    const [drivers] = parseF1Standings(fixture('f1-drivers'), 'drivers');
    assert.deepEqual(drivers.cols, ['#', 'Kierowca', 'Zespół', 'Wygrane', 'Pkt']);
    assert.equal(drivers.rows[0].cells[0], 1);
    const [teams] = parseF1Standings(fixture('f1-constructors'), 'constructors');
    assert.deepEqual(teams.cols, ['#', 'Zespół', 'Wygrane', 'Pkt']);
    assert.equal(teams.rows.length, 3);
});
