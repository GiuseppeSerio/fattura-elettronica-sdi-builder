/**
 * Generatori casuali (fast-check) di fatture realistiche e di input malformati.
 */
import fc from 'fast-check';
import type { FatturaSemplice, Riga, Cliente, Fornitore } from '../../src/index';
import { NATURA, NATURA_DEPRECATA, TIPO_CASSA } from '../../src/enums';

const NATURE_VALIDE = NATURA.filter(n => !NATURA_DEPRECATA.has(n));
const PROVINCE = ['MI', 'RM', 'TO', 'NA', 'BA', 'PA', 'FI', 'BO', 'VE', 'GE'];

/** Importi realistici: centesimi, a volte con più decimali sul prezzo unitario. */
const prezzo = fc.oneof(
  fc.integer({ min: 0, max: 5_000_000 }).map(c => c / 100),
  fc.integer({ min: 1, max: 10_000_000 }).map(c => c / 10_000),
  fc.integer({ min: -500_00, max: -1 }).map(c => c / 100),
);
const quantita = fc.oneof(fc.integer({ min: 1, max: 1000 }), fc.integer({ min: 1, max: 100_000 }).map(c => c / 1000));
const testoLatin = fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz ABCDEFGHIJ0123456789àèéìòù&<>"\'-/.,ÄÖÜß'.split('')), { minLength: 1, maxLength: 80 })
  .filter(s => s.trim().length > 0);

const riga = (forfettario: boolean): fc.Arbitrary<Riga> => fc.record({
  descrizione: testoLatin,
  prezzo,
  quantita: fc.option(quantita, { nil: undefined }),
  sconto: fc.option(fc.integer({ min: 1, max: 9999 }).map(x => x / 100), { nil: undefined, freq: 4 }),
  aliquota: forfettario
    ? fc.constant(undefined)
    : fc.oneof(fc.constantFrom(4, 5, 10, 22), fc.constant(0)),
  natura: fc.constantFrom(...NATURE_VALIDE),
  soggettaRitenuta: fc.option(fc.boolean(), { nil: undefined, freq: 5 }),
}).map(({ aliquota, natura, ...r }): Riga => {
  const out: Riga = { ...r };
  if (aliquota !== undefined) out.iva = aliquota;
  if (aliquota === 0) out.natura = natura;
  for (const k of Object.keys(out) as (keyof Riga)[]) if (out[k] === undefined) delete out[k];
  return out;
});

const indirizzoIT = fc.record({
  via: testoLatin, comune: testoLatin,
  cap: fc.integer({ min: 0, max: 99999 }).map(n => String(n).padStart(5, '0')),
  provincia: fc.constantFrom(...PROVINCE),
});

const piva = fc.integer({ min: 0, max: 99_999_999_999 }).map(n => String(n).padStart(11, '0'));

const fornitore: fc.Arbitrary<Fornitore> = fc.record({
  piva, indirizzo: indirizzoIT,
  personaFisica: fc.boolean(),
  regimeFiscale: fc.constantFrom('RF01', 'RF01', 'RF19', 'RF02'),
}).map(({ personaFisica, regimeFiscale, ...f }) => ({
  ...f,
  regimeFiscale: regimeFiscale as Fornitore['regimeFiscale'],
  ...(personaFisica ? { nome: 'Mario', cognome: 'Rossi' } : { denominazione: 'Fornitore Srl' }),
}));

const cliente: fc.Arbitrary<Cliente> = fc.oneof(
  // azienda italiana
  fc.record({ piva, indirizzo: indirizzoIT, codiceDestinatario: fc.constantFrom('M5UXCR1', 'ABC1234', 'KRRH6B9', undefined) })
    .map(c => ({ ...c, denominazione: 'Cliente Spa' })),
  // privato
  fc.constant<Cliente>({ nome: 'Anna', cognome: 'Bianchi', codiceFiscale: 'BNCNNA80A41H501U', indirizzo: { via: 'Via Po 2', cap: '10100', comune: 'Torino', provincia: 'TO' } }),
  // PA
  fc.constant<Cliente>({ codiceFiscale: '80012345678', denominazione: 'Comune', codiceDestinatario: 'UFABCD', indirizzo: { via: 'Piazza 1', cap: '00100', comune: 'Roma', provincia: 'RM' } }),
  // estero
  fc.constantFrom('DE', 'FR', 'US', 'CH', 'SM').map<Cliente>(p => ({ piva: `${p}123456789`, paese: p, denominazione: 'Foreign Ltd', indirizzo: { via: 'Street 1', comune: 'City', nazione: p } })),
);

const data = fc.date({ min: new Date('2019-01-01'), max: new Date('2035-12-31') }).map(d => d.toISOString().slice(0, 10));

export const fatturaCasuale: fc.Arbitrary<FatturaSemplice> = fornitore.chain(f => {
  const forf = f.regimeFiscale === 'RF19';
  return fc.record({
    fornitore: fc.constant(f),
    cliente,
    numero: fc.tuple(fc.constantFrom('FT', 'NC', 'PA', 'A', ''), fc.integer({ min: 1, max: 999_999 }))
      .map(([p, n]) => (p ? `${p}-${n}` : String(n))),
    data,
    tipo: fc.constantFrom('fattura', 'parcella', 'nota di credito', 'acconto', 'differita', 'TD01', undefined),
    righe: fc.array(riga(forf), { minLength: 1, maxLength: 25 }),
    ritenuta: fc.option(fc.record({ percentuale: fc.constantFrom(20, 23, 4, 11.5) }), { nil: undefined, freq: 3 }),
    cassa: fc.option(fc.record({ tipo: fc.constantFrom(...TIPO_CASSA), percentuale: fc.constantFrom(2, 4, 5) }), { nil: undefined, freq: 4 }),
    bollo: fc.option(fc.boolean(), { nil: undefined }),
    esigibilitaIva: fc.option(fc.constantFrom('immediata' as const, 'differita' as const, 'split' as const), { nil: undefined, freq: 4 }),
    pagamento: fc.option(fc.record({
      modalita: fc.constantFrom('bonifico', 'contanti', 'riba', 'MP08', 'sdd', undefined),
      iban: fc.constantFrom('IT60X0542811101000000123456', 'IT 60 X054 2811 1010 0000 0123 456', undefined),
      scadenza: fc.option(data, { nil: undefined }),
    }), { nil: undefined }),
  }).map(x => {
    const out = { ...x } as FatturaSemplice;
    for (const k of Object.keys(out) as (keyof FatturaSemplice)[]) if (out[k] === undefined) delete out[k];
    // un pagamento su un totale nullo o negativo è un errore dell'utente (coperto da errori-utente.test.ts)
    const lordo = out.righe.reduce((t, r) => t + r.prezzo * (r.quantita ?? 1) * (1 - (r.sconto ?? 0) / 100), 0);
    if (out.pagamento && lordo <= 1) delete out.pagamento;
    // la cassa con righe ad aliquote diverse richiede l'aliquota esplicita
    if (out.cassa && new Set(out.righe.map(r => r.iva)).size > 1) out.cassa = { ...out.cassa, iva: 22 };
    return out;
  });
});

/** Mutazioni distruttive di una fattura valida: rimpiazza un campo a caso con spazzatura. */
const spazzatura = fc.oneof(
  fc.constant(undefined), fc.constant(null), fc.constant(''), fc.constant(NaN), fc.constant(-Infinity),
  fc.integer(), fc.double(), fc.string(), fc.fullUnicodeString({ maxLength: 30 }), fc.boolean(),
  fc.array(fc.anything(), { maxLength: 3 }), fc.object({ maxDepth: 2 }), fc.date(),
);

export const fatturaMutata: fc.Arbitrary<unknown> = fc.tuple(fatturaCasuale, fc.array(fc.tuple(fc.nat(), spazzatura), { minLength: 1, maxLength: 4 }))
  .map(([f, mutazioni]) => {
    const copia: unknown = JSON.parse(JSON.stringify(f));
    for (const [scelta, valore] of mutazioni) {
      const percorsi: (string | number)[][] = [];
      const visita = (o: unknown, p: (string | number)[]): void => {
        if (o && typeof o === 'object') {
          for (const [k, v] of Object.entries(o)) {
            const kk = Array.isArray(o) ? Number(k) : k;
            percorsi.push([...p, kk]);
            visita(v, [...p, kk]);
          }
        }
      };
      visita(copia, []);
      if (!percorsi.length) continue;
      const percorso = percorsi[scelta % percorsi.length]!;
      let o = copia as Record<string | number, unknown>;
      for (const k of percorso.slice(0, -1)) o = o[k] as Record<string | number, unknown>;
      o[percorso.at(-1)!] = valore;
    }
    return copia;
  });
