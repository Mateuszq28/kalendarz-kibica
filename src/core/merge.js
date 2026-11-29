export const emptyData = () => ({ version: 1, generatedAt: null, buckets: {}, sources: {}, standings: {} });

const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export function isValidData(x) {
    return isObject(x) && x.version === 1 && isObject(x.buckets) && isObject(x.sources) && isObject(x.standings)
        && Object.values(x.buckets).every(b => typeof b?.updatedAt === 'string' && Array.isArray(b.matches)
            && b.matches.every(m => typeof m?.id === 'string' && !Number.isNaN(Date.parse(m.start))))
        && Object.values(x.standings).every(t => typeof t?.updatedAt === 'string' && Array.isArray(t.groups)
            && t.groups.every(g => Array.isArray(g?.cols) && Array.isArray(g.rows) && g.rows.every(r => Array.isArray(r?.cells))));
}

const later = (a, b) => ((a ?? '') >= (b ?? '') ? a : b);
const newer = (a, b) => (b.updatedAt > a.updatedAt ? b : a);

function mergeMaps(a, b, pick) {
    const out = { ...a };
    for (const [key, value] of Object.entries(b)) out[key] = key in out ? pick(out[key], value) : value;
    return out;
}

export function mergeData(a, b) {
    return {
        version: 1,
        generatedAt: later(a.generatedAt, b.generatedAt) ?? null,
        buckets: mergeMaps(a.buckets, b.buckets, newer),
        sources: mergeMaps(a.sources, b.sources, later),
        standings: mergeMaps(a.standings, b.standings, newer),
    };
}

export function allMatches(data) {
    const byId = new Map();
    const buckets = Object.values(data.buckets).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    for (const bucket of buckets) for (const m of bucket.matches) byId.set(m.id, m);
    return [...byId.values()].sort((a, b) => a.start.localeCompare(b.start));
}
