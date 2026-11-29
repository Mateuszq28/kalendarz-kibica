import { COMPETITIONS, FAVORITES } from '../core/config.js';
import { updateData } from '../core/update.js';
import { createFetchJson } from '../core/http.js';
import { createStore } from '../core/storage.js';
import { emptyData, isValidData, mergeData, allMatches } from '../core/merge.js';
import { warsawKey } from '../core/time.js';
import { inView, teamRows, knownTeams, findTeam, sanitizeSettings } from './filter.js';
import { esc, sectionBody, sectionShell, dayNumbers, formatStamp, errorSummary } from './views.js';
import { tablesHTML } from './tables.js';

const MONTHS = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];
const YEARS = [2026, 2027];
const KEYS = { data: 'kk.data.v1', settings: 'kk.settings.v1', lastTry: 'kk.lastTry' };
const AUTO_REFRESH_EVERY = 3_600_000;

const $ = id => document.getElementById(id);
const store = createStore(() => window.localStorage);
const capital = s => s[0].toUpperCase() + s.slice(1);

/* ---------- dane ---------- */
function embeddedData() {
    try {
        const parsed = JSON.parse($('kk-data').textContent);
        return isValidData(parsed) ? parsed : emptyData();
    } catch {
        return emptyData();
    }
}
const cached = store.load(KEYS.data);
let data = isValidData(cached) ? mergeData(embeddedData(), cached) : embeddedData();
let matches = [];
let teams = [];
let days = new Map();

function indexData() {
    matches = allMatches(data);
    teams = knownTeams(matches);
    days = dayNumbers(matches.filter(m => m.comp === 'uefa.champions'));
}

/* ---------- stan ---------- */
const saved = sanitizeSettings(store.load(KEYS.settings));
const [thisYear, thisMonth] = warsawKey(new Date()).split('-').map(Number);
const state = {
    ...saved,
    clubs: new Set(saved.clubs),
    leagues: new Set(saved.leagues),
    year: YEARS.includes(thisYear) ? thisYear : YEARS.at(-1),
    month: thisMonth,
    view: 'schedule',
};

const saveSettings = () => store.save(KEYS.settings, {
    past: state.past, filterOn: state.filterOn, clubs: [...state.clubs], leagues: [...state.leagues],
    from: state.from, to: state.to, custom: state.custom,
});

/* ---------- widok ---------- */
const openKeys = { schedule: new Set(), tables: new Set() };
let sectionRows = new Map(); // klucz sekcji -> {mode, rows}; treść powstaje po otwarciu
const context = () => ({ past: state.past, now: Date.now(), days, custom: new Set(state.custom.map(c => c.id)) });

function scheduleHTML() {
    const ctx = context();
    const visible = matches.filter(m => inView(m, state, ctx.now));
    sectionRows = new Map();

    const build = (key, title, dot, mode, rows) => {
        sectionRows.set(key, { mode, rows });
        const open = openKeys.schedule.has(key);
        return sectionShell(key, title, dot, open ? sectionBody(mode, rows, ctx) : '', open);
    };

    const teamSections = FAVORITES
        .filter(f => !(state.filterOn && state.clubs.size && !state.clubs.has(f.teamId)))
        .map(f => build(f.key, `${f.name} (wszystkie mecze)`, f.dot, 'team', teamRows(visible, f.teamId)));
    const compSections = Object.entries(COMPETITIONS)
        .filter(([, c]) => c.mode)
        .map(([slug, c]) => build(slug, c.listTitle, c.dot, c.mode, visible.filter(m => m.comp === slug)));
    return [...teamSections, ...compSections].join('');
}

function render() {
    const tables = state.view === 'tables';
    const highlight = new Set([...FAVORITES.map(f => f.teamId), ...state.custom.map(c => c.id)]);
    $('sections').innerHTML = tables ? tablesHTML(data.standings, highlight, openKeys.tables) : scheduleHTML();
    $('controls').classList.toggle('hidden', tables);

    for (const button of document.querySelectorAll('[data-view]')) {
        const active = button.dataset.view === state.view;
        button.classList.toggle('bg-blue-600', active);
        button.classList.toggle('text-white', active);
        button.classList.toggle('text-slate-300', !active);
        button.setAttribute('aria-pressed', active);
    }
    $('filterPanel').classList.toggle('opacity-40', !state.filterOn);
    $('filterPanel').classList.toggle('pointer-events-none', !state.filterOn);
    $('filterPanel').inert = !state.filterOn;

    const period = state.month === 'all' ? 'Cały rok' : capital(MONTHS[state.month - 1]);
    const title = tables ? 'Kalendarz Kibica – Tabele' : `Kalendarz Kibica – ${period} ${state.year}`;
    document.title = title;
    $('titleText').textContent = title;
    renderUpdatedAt();
}

function renderUpdatedAt() {
    $('updatedAt').textContent = data.generatedAt ? `Dane z: ${formatStamp(data.generatedAt)}` : 'Brak zapisanych danych';
}

/* ---------- kontrolki ---------- */
const checkbox = (attribute, value, checked, label) => `
    <label class="flex items-center gap-2 text-sm cursor-pointer">
        <input type="checkbox" data-${attribute}="${esc(value)}" class="accent-blue-500 w-4 h-4" ${checked ? 'checked' : ''}>${label}
    </label>`;
const dotted = (dot, name) => `<span class="w-2.5 h-2.5 rounded-full ${dot}"></span>${esc(name)}`;

function renderClubChecks() {
    const options = [
        ...FAVORITES.map(f => ({ id: f.teamId, label: dotted(f.dot, f.name) })),
        ...state.custom.map(c => ({ id: c.id, label: dotted('bg-yellow-400', c.name) })),
        { id: 'f1', label: dotted('bg-red-600', 'Formuła 1') },
    ];
    $('clubChecks').innerHTML = options.map(o => checkbox('club', o.id, state.clubs.has(o.id), o.label)).join('');
}

function renderLeagueChecks() {
    const present = new Set(matches.map(m => m.comp));
    $('leagueChecks').innerHTML = Object.entries(COMPETITIONS)
        .filter(([slug]) => present.has(slug) || state.leagues.has(slug))
        .map(([slug, c]) => checkbox('league', slug, state.leagues.has(slug), esc(c.label))).join('');
}

function renderCustom() {
    $('teamOptions').innerHTML = teams.map(t => `<option value="${esc(t.name)}"></option>`).join('');
    $('customList').innerHTML = state.custom.map(c => `
        <span class="inline-flex items-center gap-2 bg-slate-900 border border-slate-600 rounded-full pl-3 pr-1 py-1 text-xs">
            <i class="fa-solid fa-star text-yellow-400"></i>${esc(c.name)}
            <button type="button" data-remove="${esc(c.id)}" class="w-5 h-5 rounded-full hover:bg-slate-700" aria-label="Usuń ${esc(c.name)}">×</button>
        </span>`).join('');
}

function changed() {
    saveSettings();
    render();
}

function bindControls() {
    $('selYear').innerHTML = YEARS.map(y => `<option value="${y}">${y}</option>`).join('');
    $('selYear').value = state.year;
    $('selMonth').innerHTML = '<option value="all">Cały rok</option>'
        + MONTHS.map((m, i) => `<option value="${i + 1}">${capital(m)}</option>`).join('');
    $('selMonth').value = String(state.month);
    $('selPast').value = state.past;
    $('filterOn').checked = state.filterOn;
    $('dateFrom').value = state.from;
    $('dateTo').value = state.to;

    $('selYear').onchange = e => { state.year = +e.target.value; render(); };
    $('selMonth').onchange = e => { state.month = e.target.value === 'all' ? 'all' : +e.target.value; render(); };
    $('selPast').onchange = e => { state.past = e.target.value; changed(); };
    $('filterOn').onchange = e => { state.filterOn = e.target.checked; changed(); };
    $('dateFrom').onchange = e => { state.from = e.target.value; changed(); };
    $('dateTo').onchange = e => { state.to = e.target.value; changed(); };

    const bindChecks = (id, attribute, set) => {
        $(id).onchange = e => {
            const value = e.target.dataset[attribute];
            if (!value) return;
            e.target.checked ? set.add(value) : set.delete(value);
            changed();
        };
    };
    bindChecks('clubChecks', 'club', state.clubs);
    bindChecks('leagueChecks', 'league', state.leagues);

    $('customForm').onsubmit = e => {
        e.preventDefault();
        const team = findTeam(teams, $('customInput').value);
        const taken = team && (FAVORITES.some(f => f.teamId === team.id) || state.custom.some(c => c.id === team.id));
        $('customMsg').textContent = !team ? 'Nie znalazłem jednej pasującej drużyny. Wybierz nazwę z podpowiedzi.'
            : taken ? `${team.name} jest już na liście.` : `Dodano: ${team.name}.`;
        if (!team || taken) return;
        state.custom.push(team);
        $('customInput').value = '';
        renderCustom();
        renderClubChecks();
        changed();
    };
    $('customList').onclick = e => {
        const id = e.target.dataset.remove;
        if (!id) return;
        state.custom = state.custom.filter(c => c.id !== id);
        state.clubs.delete(id);
        $('customMsg').textContent = '';
        renderCustom();
        renderClubChecks();
        changed();
    };

    for (const button of document.querySelectorAll('[data-view]')) {
        button.onclick = () => { state.view = button.dataset.view; render(); };
    }

    // "toggle" nie bąbelkuje, więc nasłuch w fazie przechwytywania
    $('sections').addEventListener('toggle', e => {
        const details = e.target;
        const keys = openKeys[state.view];
        if (!details.open) { keys.delete(details.dataset.key); return; }
        keys.add(details.dataset.key);
        const body = details.querySelector('[data-body]');
        const section = sectionRows.get(details.dataset.key);
        if (state.view === 'schedule' && section && !body.innerHTML) body.innerHTML = sectionBody(section.mode, section.rows, context());
    }, true);

    $('refresh').onclick = () => refresh('browser');
    $('refreshAll').onclick = () => refresh('full');
}

/* ---------- odświeżanie ---------- */
let refreshing = false;

async function refresh(mode) {
    if (refreshing) return;
    refreshing = true;
    $('refresh').disabled = $('refreshAll').disabled = true;
    const status = $('refreshStatus');
    status.textContent = 'Pobieram dane…';
    store.save(KEYS.lastTry, Date.now());
    try {
        const result = await updateData(data, {
            mode,
            now: new Date(),
            fetchJson: createFetchJson({ retries: 2, timeoutMs: 20_000 }),
            onProgress: (done, total) => { status.textContent = `Pobieram dane… ${done}/${total}`; },
        });
        if (!result.succeeded) {
            status.textContent = 'Nie udało się pobrać danych (brak internetu?). Pokazuję zapisane.';
            return;
        }
        data = result.data;
        const stored = store.save(KEYS.data, data);
        indexData();
        renderLeagueChecks();
        renderCustom();
        render();
        status.textContent = [
            result.errors.length ? `Nie udało się pobrać: ${errorSummary(result.errors)}. Dla nich pokazuję starsze dane.` : 'Zaktualizowano.',
            stored ? '' : 'Przeglądarka nie pozwala zapisać danych na później.',
        ].filter(Boolean).join(' ');
    } catch (error) {
        console.warn(error);
        status.textContent = 'Aktualizacja się nie powiodła. Pokazuję zapisane dane.';
    } finally {
        refreshing = false;
        $('refresh').disabled = $('refreshAll').disabled = false;
    }
}

/* ---------- start ---------- */
indexData();
bindControls();
renderClubChecks();
renderLeagueChecks();
renderCustom();
render();

const lastTry = Number(store.load(KEYS.lastTry)) || 0;
if (Date.now() - lastTry > AUTO_REFRESH_EVERY) refresh('browser');
