import { SEASON_MONTHS } from './config.js';

const DAY = 86_400_000;
const monthOf = ms => new Date(ms).toISOString().slice(0, 7).replace('-', '');
const WINDOWS = { weekly: { back: 14 }, browser: { back: 7, ahead: 42 } };

const isAwaitingResult = (m, now) =>
    m.state !== 'post' && Date.parse(m.start) < now - 3 * 3_600_000 && !/POSTPONED|CANCELED|ABANDONED/.test(m.status);

/** Miesiące (RRRRMM) do pobrania dla rozgrywek. mode: 'weekly' | 'browser' | 'full' */
export function monthsToFetch(data, comp, mode, now) {
    if (mode === 'full') return [...SEASON_MONTHS];
    const since = data.sources[comp];
    if (!since && mode === 'weekly') return [...SEASON_MONTHS];

    const { back, ahead } = WINDOWS[mode];
    const from = monthOf((since ? Date.parse(since) : now.getTime()) - back * DAY);
    const to = ahead ? monthOf(now.getTime() + ahead * DAY) : SEASON_MONTHS.at(-1);

    const stale = new Set(Object.entries(data.buckets)
        .filter(([key, bucket]) => key.startsWith(comp + '|') && bucket.matches.some(m => isAwaitingResult(m, now.getTime())))
        .map(([key]) => key.split('|')[1]));

    return SEASON_MONTHS.filter(m => (m >= from && m <= to) || stale.has(m));
}
