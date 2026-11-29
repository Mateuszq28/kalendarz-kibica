import { COMPETITIONS, teamName } from '../core/config.js';
import { esc, sectionShell, formatStamp } from './views.js';

const TABLES = [
    ...['uefa.champions', 'esp.1', 'eng.1', 'por.1', 'uefa.nations'].map(key => ({ key, title: COMPETITIONS[key].label, dot: COMPETITIONS[key].dot })),
    { key: 'f1.drivers', title: 'Formuła 1 – kierowcy', dot: 'bg-red-600' },
    { key: 'f1.constructors', title: 'Formuła 1 – konstruktorzy', dot: 'bg-red-600' },
];

const groupName = name => name.replace(/^Group /, 'Grupa ').replace(/^League Phase$/, 'Faza ligowa');

function groupTable(group, highlight) {
    const teamColumn = group.cols.indexOf('Drużyna');
    const rows = group.rows.map(row => {
        const mine = highlight.has(row.teamId);
        const cells = row.cells.map((cell, i) =>
            `<td class="px-2 py-2 whitespace-nowrap${i === 1 ? ' font-semibold text-white' : ''}">${esc(i === teamColumn ? teamName({ name: cell }) : cell)}</td>`);
        return `<tr class="${mine ? 'bg-blue-500/20' : 'hover:bg-slate-700/30'}"${mine ? ' data-highlight' : ''}>${cells.join('')}</tr>`;
    });
    return `
    <div>
        <h3 class="text-md font-semibold text-slate-200 mb-2 border-b border-slate-700 pb-1">${esc(groupName(group.name))}</h3>
        <div class="overflow-x-auto">
            <table class="w-full text-left text-sm text-slate-300">
                <thead class="text-xs uppercase bg-slate-900/50 text-slate-400"><tr>${group.cols.map(c => `<th class="px-2 py-2">${esc(c)}</th>`).join('')}</tr></thead>
                <tbody class="divide-y divide-slate-700/50">${rows.join('')}</tbody>
            </table>
        </div>
    </div>`;
}

export function tablesHTML(standings, highlight, openKeys) {
    const parts = TABLES.filter(t => standings[t.key]).map(t => {
        const { groups, updatedAt } = standings[t.key];
        // grupy z Twoimi drużynami na górze
        const mineFirst = [...groups].sort((a, b) =>
            b.rows.some(r => highlight.has(r.teamId)) - a.rows.some(r => highlight.has(r.teamId)));
        const body = `<div class="space-y-6">${mineFirst.map(g => groupTable(g, highlight)).join('')}</div>`
            + `<p class="mt-3 text-xs text-slate-500">Stan na ${esc(Number.isNaN(Date.parse(updatedAt)) ? '?' : formatStamp(updatedAt))}</p>`;
        return sectionShell(t.key, t.title, t.dot, body, openKeys.has(t.key));
    });
    return parts.join('') || '<p class="p-3 text-sm text-slate-500">Brak tabel. Użyj przycisku „Odśwież”.</p>';
}
