import { warsawKey } from '../core/time.js';
import { teamName } from '../core/config.js';

const MATCH_DURATION = 2 * 3_600_000;

export const matchEnd = m => new Date(Date.parse(m.start) + MATCH_DURATION);
// przełożony/odwołany ma w ESPN state 'post' jeszcze przed terminem, więc liczy się tylko data
const isFinished = m => m.state === 'post' && !/POSTPONED|CANCELED/.test(m.status ?? '');
export const isPast = (m, now) => isFinished(m) || matchEnd(m).getTime() < now;
export const involves = (m, ids) => ids.has(m.home?.id) || ids.has(m.away?.id);

export function inView(m, state, now) {
    const key = warsawKey(new Date(m.start));
    const [year, month] = key.split('-').map(Number);
    if (year !== state.year) return false;
    if (state.month !== 'all' && month !== state.month) return false;
    if (state.past === 'hide' && isPast(m, now)) return false;

    if (state.filterOn) {
        if (state.clubs.size && !(m.comp === 'f1' ? state.clubs.has('f1') : involves(m, state.clubs))) return false;
        if (state.leagues.size && !state.leagues.has(m.comp)) return false;
        if (state.from && key < state.from) return false;
        if (state.to && key > state.to) return false;
    }
    return true;
}

export const teamRows = (matches, teamId) => matches.filter(m => m.home?.id === teamId || m.away?.id === teamId);

export function knownTeams(matches) {
    const teams = new Map();
    for (const m of matches) {
        for (const t of [m.home, m.away]) if (t?.id && t.name !== '?') teams.set(t.id, teamName(t));
    }
    return [...teams].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

/** Dokładna nazwa albo jedyne częściowe trafienie. */
export function findTeam(teams, query) {
    const q = query.trim().toLocaleLowerCase('pl');
    if (!q) return null;
    const lower = t => t.name.toLocaleLowerCase('pl');
    const exact = teams.find(t => lower(t) === q);
    if (exact) return exact;
    const partial = teams.filter(t => lower(t).includes(q));
    return partial.length === 1 ? partial[0] : null;
}

export function sanitizeSettings(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const strings = x => (Array.isArray(x) ? x.filter(v => typeof v === 'string') : []);
    const date = x => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '');
    return {
        past: ['none', 'score', 'hide'].includes(s.past) ? s.past : 'none',
        filterOn: s.filterOn === true,
        clubs: strings(s.clubs),
        leagues: strings(s.leagues),
        from: date(s.from),
        to: date(s.to),
        custom: (Array.isArray(s.custom) ? s.custom : [])
            .filter(c => typeof c?.id === 'string' && typeof c.name === 'string')
            .map(c => ({ id: c.id, name: c.name })),
    };
}
