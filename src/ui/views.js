import { COMPETITIONS, teamName } from '../core/config.js';
import { TZ, warsawKey, seriesGroups } from '../core/time.js';
import { isPast, matchEnd, involves } from './filter.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const formatter = options => {
    const f = new Intl.DateTimeFormat('pl-PL', { timeZone: TZ, ...options });
    return date => f.format(date);
};
const fmtDateTime = formatter({ day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtDateOnly = formatter({ day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtTime = formatter({ hour: '2-digit', minute: '2-digit' });
const fmtShort = formatter({ day: '2-digit', month: '2-digit' });

export function errorSummary(errors) {
    if (errors.length <= 4) return errors.join(', ');
    const rest = errors.length - 3;
    const few = rest % 10 >= 2 && rest % 10 <= 4 && (rest % 100 < 12 || rest % 100 > 14);
    return `${errors.slice(0, 3).join(', ')} i ${rest} ${few ? 'inne pozycje' : 'innych pozycji'}`;
}

export const formatStamp = iso => fmtDateTime(new Date(iso));

const matchTitle = m => m.name ?? `${teamName(m.home)} vs ${teamName(m.away)}`;
const compOf = slug => COMPETITIONS[slug] ?? { label: slug, badge: 'bg-slate-700 text-slate-300 border border-slate-600', text: 'text-slate-300' };

const ymd = key => key.replaceAll('-', '');

export function calendarUrl(m) {
    let dates;
    if (m.tbd) { // nieznana godzina => wydarzenie całodniowe
        const day = warsawKey(new Date(m.start));
        const next = new Date(day + 'T00:00:00Z');
        next.setUTCDate(next.getUTCDate() + 1);
        dates = `${ymd(day)}/${ymd(next.toISOString().slice(0, 10))}`;
    } else {
        const stamp = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
        dates = `${stamp(new Date(m.start))}/${stamp(matchEnd(m))}`;
    }
    const title = m.comp === 'f1' ? `F1: ${matchTitle(m)}` : `Mecz: ${matchTitle(m)}`;
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE'
        + '&text=' + encodeURIComponent(title)
        + '&dates=' + dates
        + '&details=' + encodeURIComponent(compOf(m.comp).label)
        + '&location=' + encodeURIComponent([m.venue, m.comp === 'f1' ? '' : m.city].filter(Boolean).join(', '));
}

const actionLink = m => `<a target="_blank" rel="noopener" href="${esc(calendarUrl(m))}" aria-label="Dodaj do Kalendarza Google" class="bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg text-xs transition inline-flex items-center gap-1.5 whitespace-nowrap"><i class="fa-regular fa-calendar-plus"></i><span class="hidden sm:inline">Dodaj</span></a>`;

const UNPLAYED = [[/POSTPONED/, 'przełożony'], [/CANCELED/, 'odwołany'], [/ABANDONED|SUSPENDED/, 'przerwany']];
const unplayedLabel = m => UNPLAYED.find(([pattern]) => pattern.test(m.status ?? ''))?.[1];

export function resultHTML(m, past, now) {
    const unplayed = unplayedLabel(m);
    if (unplayed) return ` <span class="ml-2 text-xs font-semibold text-amber-300">${unplayed}</span>`;
    if (past !== 'score') return '';

    const muted = text => ` <span class="ml-2 text-xs text-slate-500">${text}</span>`;
    const strong = text => ` <span class="ml-2 font-bold text-white whitespace-nowrap">${text}</span>`;
    if (m.winner) return strong(`Zwycięzca: ${esc(m.winner)}`);

    const hasScore = m.home?.score != null && m.away?.score != null;
    const score = hasScore ? `${+m.home.score} : ${+m.away.score}` : '';
    if (m.state === 'in' && hasScore) return muted(`w trakcie przy ostatniej aktualizacji: ${score}`);
    if (!isPast(m, now)) return '';
    if (m.state !== 'post' || !hasScore) return muted('brak wyniku');
    return strong(score + (m.pens ? ` <span class="text-xs text-slate-400">(k. ${+m.pens[0]}:${+m.pens[1]})</span>` : ''));
}

const unknownTime = '(godz. do ustalenia)';
const whenHTML = m => (m.tbd
    ? `${fmtDateOnly(new Date(m.start))} <span class="text-slate-500">${unknownTime}</span>`
    : fmtDateTime(new Date(m.start)));
const timeHTML = m => (m.tbd ? '<span class="text-slate-500">do ustalenia</span>' : fmtTime(new Date(m.start)));

const isCustom = (m, ctx) => m.comp !== 'f1' && involves(m, ctx.custom);
const nameCell = (m, ctx) => {
    const mine = isCustom(m, ctx);
    const star = mine ? '<i class="fa-solid fa-star text-yellow-400 text-xs mr-1.5" title="Twój klub"></i>' : '';
    return `<td class="p-1.5 sm:p-3 font-semibold text-white"${mine ? ' data-highlight' : ''}>${star}${esc(matchTitle(m))}</td>`;
};
const rowClass = (m, ctx) => `hover:bg-slate-700/30${isCustom(m, ctx) ? ' bg-yellow-500/10' : ''}`;

const table = (head, body, extra = '') => `
    <table class="w-full text-left text-sm text-slate-300 ${extra}">
        ${head.length ? `<thead class="text-xs uppercase bg-slate-900/50 text-slate-400"><tr>${head.map(h => `<th class="p-1.5 sm:p-3">${h}</th>`).join('')}</tr></thead>` : ''}
        <tbody class="divide-y divide-slate-700/50">${body}</tbody>
    </table>`;

function teamTable(rows, ctx) {
    return table(['Rozgrywki', 'Mecz', 'Data i godzina', 'Akcja'], rows.map(m => `
        <tr class="${rowClass(m, ctx)}">
            <td class="p-1.5 sm:p-3"><span class="${compOf(m.comp).badge} px-2 py-1 rounded text-xs inline-block">${esc(compOf(m.comp).label)}</span></td>
            ${nameCell(m, ctx)}
            <td class="p-1.5 sm:p-3">${whenHTML(m)}${resultHTML(m, ctx.past, ctx.now)}</td>
            <td class="p-1.5 sm:p-3">${actionLink(m)}</td>
        </tr>`).join(''));
}

/** Numery dni meczowych liczone z całego zbioru, niezależnie od filtra. */
export function dayNumbers(matches) {
    const keys = [...new Set(matches.map(m => warsawKey(new Date(m.start))))].sort();
    return new Map(keys.map((key, i) => [key, i + 1]));
}

const shortKey = key => key.split('-').reverse().join('.');
function rangeLabel(rows) {
    const first = new Date(rows[0].start), last = new Date(rows.at(-1).start);
    if (warsawKey(first) === warsawKey(last)) return shortKey(warsawKey(first));
    return `${fmtShort(first)}–${shortKey(warsawKey(last))}`;
}

function groupedTables(groups, ctx, mode) {
    return '<div class="space-y-6">' + groups.map(({ label, matches }) => `
        <div>
            <h3 class="text-md font-semibold ${compOf(matches[0].comp).text} mb-3 border-b border-slate-700 pb-1">${label}</h3>
            <div class="overflow-x-auto">${table(mode === 'day' ? ['Mecz', 'Godzina', 'Akcja'] : [], matches.map(m => `
                <tr class="${rowClass(m, ctx)}">
                    ${nameCell(m, ctx)}
                    <td class="p-1.5 sm:p-3 sm:w-48">${mode === 'day' ? timeHTML(m) : whenHTML(m)}${resultHTML(m, ctx.past, ctx.now)}</td>
                    <td class="p-1.5 sm:p-3 sm:w-24">${actionLink(m)}</td>
                </tr>`).join(''))}</div>
        </div>`).join('') + '</div>';
}

function dayGroups(rows, ctx) {
    const byDay = new Map(); // bez Map.groupBy: starsze telefony go nie mają
    for (const m of rows) {
        const key = warsawKey(new Date(m.start));
        byDay.set(key, [...(byDay.get(key) ?? []), m]);
    }
    return [...byDay].map(([key, matches]) => ({ label: `Dzień Meczowy ${ctx.days.get(key)} (${shortKey(key)})`, matches }));
}

const f1Table = (rows, ctx) => table(['Wydarzenie', 'Data i godzina', 'Lokalizacja', 'Akcja'], rows.map(m => `
    <tr class="hover:bg-slate-700/30">
        <td class="p-1.5 sm:p-3 font-semibold text-white">${esc(matchTitle(m))}</td>
        <td class="p-1.5 sm:p-3">${whenHTML(m)}${resultHTML(m, ctx.past, ctx.now)}</td>
        <td class="p-1.5 sm:p-3">${esc(m.venue)}</td>
        <td class="p-1.5 sm:p-3">${actionLink(m)}</td>
    </tr>`).join(''));

export const EMPTY = '<p class="p-1.5 sm:p-3 text-sm text-slate-500">Brak wydarzeń w tym widoku.</p>';

/** mode: 'team' | 'series' | 'day' | 'f1'; rows posortowane chronologicznie. */
export function sectionBody(mode, rows, ctx) {
    if (!rows.length) return EMPTY;
    if (mode === 'team') return teamTable(rows, ctx);
    if (mode === 'f1') return f1Table(rows, ctx);
    if (mode === 'day') return groupedTables(dayGroups(rows, ctx), ctx, mode);
    const groups = seriesGroups(rows).map(g => ({ label: `Seria spotkań (${rangeLabel(g.matches)})`, matches: g.matches }));
    return groupedTables(groups, ctx, mode);
}

export function sectionShell(key, title, dot, body, open) {
    return `
    <details data-key="${esc(key)}"${open ? ' open' : ''} class="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden shadow-lg group">
        <summary class="flex justify-between items-center gap-3 p-4 cursor-pointer bg-slate-800 hover:bg-slate-700/50 select-none transition">
            <div class="flex items-center space-x-3">
                <span class="w-3 h-3 shrink-0 rounded-full ${dot}"></span>
                <h2 class="text-lg md:text-xl font-bold text-slate-100">${esc(title)}</h2>
            </div>
            <i class="fa-solid fa-chevron-down transition-transform group-open:rotate-180 text-slate-400"></i>
        </summary>
        <div data-body class="p-4 border-t border-slate-700 overflow-x-auto">${body}</div>
    </details>`;
}
