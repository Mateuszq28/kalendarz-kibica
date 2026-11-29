/* Klasy Tailwind wpisane wprost, żeby kompilator je znalazł. */
const STYLE = {
    amber:   { badge: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',       text: 'text-amber-400',   dot: 'bg-amber-500' },
    indigo:  { badge: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',    text: 'text-indigo-300',  dot: 'bg-indigo-500' },
    cyan:    { badge: 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20',          text: 'text-cyan-400',    dot: 'bg-cyan-400' },
    emerald: { badge: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20', text: 'text-emerald-400', dot: 'bg-emerald-500' },
    rose:    { badge: 'bg-rose-500/10 text-rose-400 border border-rose-500/20',          text: 'text-rose-400',    dot: 'bg-rose-500' },
    teal:    { badge: 'bg-teal-500/10 text-teal-400 border border-teal-500/20',          text: 'text-teal-400',    dot: 'bg-teal-500' },
    orange:  { badge: 'bg-orange-500/10 text-orange-400 border border-orange-500/20',    text: 'text-orange-400',  dot: 'bg-orange-500' },
    red:     { badge: 'bg-red-500/10 text-red-400 border border-red-500/20',             text: 'text-red-400',     dot: 'bg-red-600' },
};

const comp = (label, color, extra = {}) => ({ label, ...STYLE[color], ...extra });

/* Klucz = slug ESPN (oprócz f1). mode => rozgrywki mają własną rozwijaną listę.
   Kolejność kluczy = kolejność list na stronie. */
export const COMPETITIONS = {
    'uefa.champions':    comp('Champions League', 'indigo', { mode: 'day', listTitle: 'Champions League (podział na dni)', table: true }),
    'esp.1':             comp('La Liga', 'amber', { mode: 'series', listTitle: 'La Liga (podział na dni)', table: true }),
    'eng.1':             comp('Premier League', 'cyan', { mode: 'series', listTitle: 'Premier League (podział na dni)', table: true }),
    'por.1':             comp('Liga Portugal', 'emerald', { mode: 'series', listTitle: 'Liga Portugalska (podział na dni)', table: true }),
    'uefa.nations':      comp('Liga Narodów', 'rose', { mode: 'series', listTitle: 'Liga Narodów (podział na dni)', table: true }),
    'f1':                comp('Formuła 1', 'red', { mode: 'f1', listTitle: 'Formuła 1 (wszystkie wyścigi)' }),
    'uefa.europa':       comp('Liga Europy', 'orange'),
    'uefa.super_cup':    comp('Superpuchar Europy', 'indigo'),
    'esp.copa_del_rey':  comp('Puchar Króla', 'amber'),
    'esp.super_cup':     comp('Superpuchar Hiszpanii', 'amber'),
    'eng.fa':            comp('Puchar Anglii', 'cyan'),
    'eng.league_cup':    comp('Puchar Ligi Angielskiej', 'cyan'),
    'eng.charity':       comp('Tarcza Wspólnoty', 'cyan'),
    'por.taca.portugal': comp('Puchar Portugalii', 'emerald'),
    'fifa.friendly':     comp('Mecz Towarzyski', 'teal'),
    'caf.nations_qual':  comp('El. Pucharu Narodów Afryki', 'teal'),
    'uefa.euroq':        comp('El. Mistrzostw Europy', 'rose'),
    'fifa.worldq.uefa':  comp('El. MŚ (Europa)', 'rose'),
    'fifa.worldq.caf':   comp('El. MŚ (Afryka)', 'teal'),
};

export const SOCCER_SLUGS = Object.keys(COMPETITIONS).filter(s => s !== 'f1');

export const FAVORITES = [
    { key: 'fcb', teamId: '83',   name: 'FC Barcelona',             dot: 'bg-blue-500' },
    { key: 'rma', teamId: '86',   name: 'Real Madryt',              dot: 'bg-purple-500' },
    { key: 'ars', teamId: '359',  name: 'Arsenal F.C.',             dot: 'bg-red-500' },
    { key: 'por', teamId: '437',  name: 'FC Porto',                 dot: 'bg-blue-700' },
    { key: 'pol', teamId: '471',  name: 'Reprezentacja Polski',     dot: 'bg-red-600' },
    { key: 'esp', teamId: '164',  name: 'Reprezentacja Hiszpanii',  dot: 'bg-yellow-500' },
    { key: 'cpv', teamId: '2597', name: 'Reprezentacja Cabo Verde', dot: 'bg-blue-400' },
];

/* Polskie nazwy po nazwie ze źródła; pozostałe drużyny zostają bez zmian. */
export const TEAM_NAMES_PL = Object.fromEntries(`
Barcelona=FC Barcelona;Real Madrid=Real Madryt;Poland=Polska;Spain=Hiszpania;Cape Verde=Cabo Verde;
England=Anglia;Sweden=Szwecja;Romania=Rumunia;Bosnia-Herzegovina=Bośnia i Hercegowina;Czechia=Czechy;
Croatia=Chorwacja;Italy=Włochy;France=Francja;Germany=Niemcy;Netherlands=Holandia;Belgium=Belgia;
Portugal=Portugalia;Denmark=Dania;Norway=Norwegia;Switzerland=Szwajcaria;Scotland=Szkocja;Wales=Walia;
Republic of Ireland=Irlandia;Northern Ireland=Irlandia Północna;Türkiye=Turcja;Greece=Grecja;
Slovenia=Słowenia;Slovakia=Słowacja;Hungary=Węgry;Ukraine=Ukraina;Israel=Izrael;Iceland=Islandia;
Finland=Finlandia;Latvia=Łotwa;Lithuania=Litwa;Belarus=Białoruś;Georgia=Gruzja;Azerbaijan=Azerbejdżan;
Kazakhstan=Kazachstan;Kosovo=Kosowo;North Macedonia=Macedonia Północna;Montenegro=Czarnogóra;
Bulgaria=Bułgaria;Moldova=Mołdawia;Cyprus=Cypr;Luxembourg=Luksemburg;Faroe Islands=Wyspy Owcze;Andorra=Andora
`.split(';').map(pair => pair.trim().split('=')));

export const teamName = team => TEAM_NAMES_PL[team?.name] ?? team?.name ?? '?';

/* Sezon 2026/27: lipiec 2026 – lipiec 2027. */
export const SEASON_MONTHS = Array.from({ length: 13 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 6 + i, 1));
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
});
