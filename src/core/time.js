export const TZ = 'Europe/Warsaw';

const keyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** Data (RRRR-MM-DD) w strefie warszawskiej. */
export function warsawKey(date) {
    const o = Object.fromEntries(keyFormat.formatToParts(date).map(p => [p.type, p.value]));
    return `${o.year}-${o.month}-${o.day}`;
}

/** Klucz serii spotkań: piątek (dla pt–pn) albo wtorek (dla wt–czw). */
export function seriesKey(iso) {
    const day = new Date(warsawKey(new Date(iso)) + 'T00:00:00Z');
    const weekday = day.getUTCDay(); // 0 = niedziela
    const anchor = weekday >= 2 && weekday <= 4 ? 2 : 5;
    day.setUTCDate(day.getUTCDate() - ((weekday - anchor + 7) % 7));
    return day.toISOString().slice(0, 10);
}

export function seriesGroups(matches) {
    const groups = new Map();
    for (const m of [...matches].sort((a, b) => Date.parse(a.start) - Date.parse(b.start))) {
        const key = seriesKey(m.start);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(m);
    }
    return [...groups].map(([key, list]) => ({ key, matches: list }));
}
