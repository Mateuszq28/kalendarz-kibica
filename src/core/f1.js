const races = json => {
    const list = json?.MRData?.RaceTable?.Races;
    if (!Array.isArray(list)) throw new Error('f1: nieoczekiwana odpowiedź');
    return list;
};
const fullName = driver => `${driver?.givenName ?? ''} ${driver?.familyName ?? ''}`.trim();

export function parseF1(scheduleJson, winnersJson) {
    const winners = new Map(races(winnersJson).map(r => [`${r.season}-${r.round}`, fullName(r.Results?.[0]?.Driver)]));
    return races(scheduleJson).map(race => {
        const winner = winners.get(`${race.season}-${race.round}`);
        const location = race.Circuit?.Location;
        return {
            id: `f1-${race.season}-${race.round}`,
            comp: 'f1',
            name: race.raceName,
            start: new Date(`${race.date}T${race.time ?? '12:00:00Z'}`).toISOString(),
            tbd: !race.time,
            state: winner ? 'post' : 'pre',
            status: winner ? 'STATUS_FINAL' : 'STATUS_SCHEDULED',
            venue: [race.Circuit?.circuitName, location?.locality, location?.country].filter(Boolean).join(', '),
            city: location?.locality ?? '',
            ...(winner ? { winner } : {}),
        };
    });
}

export function parseF1Standings(json, kind) {
    const list = json?.MRData?.StandingsTable?.StandingsLists?.[0];
    const drivers = kind === 'drivers';
    const entries = list?.[drivers ? 'DriverStandings' : 'ConstructorStandings'];
    if (!entries?.length) throw new Error('f1: pusta klasyfikacja');
    const rows = entries.map(e => ({
        cells: [
            +(e.position ?? e.positionText),
            ...(drivers ? [fullName(e.Driver), e.Constructors?.at(-1)?.name ?? ''] : [e.Constructor?.name ?? '?']),
            +e.wins,
            +e.points,
        ],
    }));
    return [{
        name: drivers ? 'Kierowcy' : 'Konstruktorzy',
        cols: ['#', ...(drivers ? ['Kierowca', 'Zespół'] : ['Zespół']), 'Wygrane', 'Pkt'],
        rows,
    }];
}
