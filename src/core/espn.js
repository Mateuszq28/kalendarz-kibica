const iso = value => new Date(value).toISOString();
const number = value => (value === undefined || value === null || value === '' || Number.isNaN(+value) ? null : +value);

function parseEvent(event, comp) {
    const game = event?.competitions?.[0];
    const status = event?.status?.type ?? game?.status?.type;
    if (!game || !status || Number.isNaN(Date.parse(event.date))) return null;

    const hasScore = status.state === 'in' || (status.state === 'post' && status.completed);
    const side = which => {
        const c = game.competitors?.find(x => x.homeAway === which) ?? {};
        return {
            id: String(c.team?.id ?? ''),
            name: c.team?.displayName ?? '?',
            score: hasScore ? number(c.score?.value ?? c.score) : null,
        };
    };
    const match = {
        id: String(event.id),
        comp,
        start: iso(event.date),
        tbd: game.timeValid === false,
        state: status.state,
        status: status.name,
        home: side('home'),
        away: side('away'),
        venue: game.venue?.fullName ?? '',
        city: game.venue?.address?.city ?? '',
    };
    const pens = ['home', 'away'].map(w => number(game.competitors?.find(x => x.homeAway === w)?.shootoutScore));
    if (hasScore && pens.every(p => p !== null)) match.pens = pens;
    const group = /Group ([A-Z]\d?)\b/.exec(game.altGameNote ?? '');
    if (group) match.group = group[1];
    return match;
}

/** Zwraca mecze; rzuca, gdy to nie jest poprawna odpowiedź scoreboard. */
export function parseScoreboard(json, comp) {
    if (!Array.isArray(json?.events)) throw new Error(`${comp}: nieoczekiwana odpowiedź`);
    return json.events.map(e => parseEvent(e, comp)).filter(Boolean);
}

const COLS = ['#', 'Drużyna', 'M', 'Z', 'R', 'P', 'Bramki', '+/-', 'Pkt'];

export function parseStandings(json) {
    const blocks = json?.children ?? (json?.standings ? [json] : []);
    const groups = blocks.map(block => {
        const rows = (block.standings?.entries ?? []).map(entry => {
            const stat = name => entry.stats?.find(s => s.name === name);
            const value = name => stat(name)?.value ?? 0;
            return {
                teamId: String(entry.team?.id ?? ''),
                cells: [
                    value('rank'), entry.team?.displayName ?? '?', value('gamesPlayed'), value('wins'), value('ties'), value('losses'),
                    `${value('pointsFor')}:${value('pointsAgainst')}`, stat('pointDifferential')?.displayValue ?? '0', value('points'),
                ],
            };
        }).sort((a, b) => a.cells[0] - b.cells[0]);
        return { name: block.name ?? '', cols: COLS, rows };
    }).filter(g => g.rows.length);
    if (!groups.length) throw new Error('pusta tabela');
    return groups;
}
