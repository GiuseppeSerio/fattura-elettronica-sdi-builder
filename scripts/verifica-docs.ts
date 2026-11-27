/**
 * Esegue ogni esempio di docs/ricette.md e README.md e verifica che funzioni davvero.
 * Uso: npm run docs:check
 */
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(__dirname, '..');
const blocchi = (file: string): string[] =>
  [...readFileSync(join(root, file), 'utf8').matchAll(/```ts\n([\s\S]*?)```/g)].map(m => m[1]!);

const dir = mkdtempSync(join(tmpdir(), 'docs-check-'));
const importLib = `'${join(root, 'src/index').replace(/\\/g, '/')}'`;
const fix = (code: string): string =>
  code.replace(/'fattura-elettronica-sdi-builder'/g, importLib).replace(/^import \{ writeFileSync \} from 'node:fs';$/m, '');

let falliti = 0;
function esegui(nome: string, codice: string, atteso: 'ok' | 'errore'): void {
  const file = join(dir, `${nome.replace(/\W+/g, '_')}.ts`);
  const verifica = atteso === 'ok'
    ? `if (!esito.ok) { console.error(JSON.stringify(esito.errori, null, 2)); process.exit(1); }`
    : `if (esito.ok) { console.error('atteso un errore'); process.exit(1); }`;
  // writeFileSync degli esempi non deve scrivere nel repo
  writeFileSync(file, `const writeFileSync = (..._a: unknown[]) => {};\n${fix(codice)}\n${verifica}\n`);
  try {
    execFileSync(process.execPath, [require.resolve('tsx/cli'), file], { stdio: 'pipe', cwd: root });
    console.log(`  ✓ ${nome}`);
  } catch (e) {
    falliti++;
    const err = e as { stderr?: Buffer; stdout?: Buffer };
    console.log(`  ✕ ${nome}\n${err.stderr?.toString() ?? ''}${err.stdout?.toString() ?? ''}`);
  }
}

// --- docs/ricette.md: il primo blocco definisce fornitore e cliente
const [preambolo, ...ricette] = blocchi('docs/ricette.md');
const titoli = [...readFileSync(join(root, 'docs/ricette.md'), 'utf8').matchAll(/^## (.+)$/gm)].map(m => m[1]!);
console.log('docs/ricette.md');
ricette.forEach((codice, i) => {
  const titolo = titoli[i] ?? `ricetta ${i + 1}`;
  esegui(titolo, `${preambolo}\n${codice}`, /errori/i.test(titolo) ? 'errore' : 'ok');
});

// --- README.md: il primo blocco ts è l'esempio principale
console.log('README.md');
esegui('esempio README', blocchi('README.md')[0]!, 'ok');

rmSync(dir, { recursive: true, force: true });
if (falliti) { console.error(`\n${falliti} esempi non funzionano`); process.exit(1); }
console.log('\nTutti gli esempi funzionano.');
