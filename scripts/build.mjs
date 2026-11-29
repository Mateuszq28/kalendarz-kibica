import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

/** JSON bezpieczny wewnątrz <script>. */
export const embedJson = value => JSON.stringify(value).replaceAll('<', '\\u003c');

export function fillTemplate(template, parts) {
    return template.replace(/<!--([A-Z]+)-->/g, (_, name) => {
        if (!(name in parts)) throw new Error(`Brak treści dla znacznika ${name}`);
        return parts[name]; // funkcja zastępująca => znaki $ są dosłowne
    });
}

export async function build() {
    const { build: bundle } = await import('esbuild');
    const js = await bundle({
        absWorkingDir: root, entryPoints: ['src/ui/main.js'], bundle: true, format: 'iife',
        target: 'es2020', charset: 'utf8', write: false,
    });
    const tailwind = createRequire(import.meta.url).resolve('tailwindcss/lib/cli.js');
    const css = execFileSync(process.execPath, [tailwind, '-c', 'tailwind.config.js', '-i', 'src/styles.css', '--minify'],
        { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

    const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    const html = fillTemplate(read('src/index.html'), {
        STYLES: css,
        DATA: embedJson(JSON.parse(read('data/data.json'))),
        SCRIPT: js.outputFiles[0].text,
    });

    mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
    // index.html dla GitHub Pages, druga kopia do wysyłania znajomym
    for (const name of ['index.html', 'Kalendarz_Kibica.html']) writeFileSync(new URL(`../dist/${name}`, import.meta.url), html);
    return html.length;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    console.log(`Zbudowano dist/index.html (${Math.round(await build() / 1024)} kB)`);
}
