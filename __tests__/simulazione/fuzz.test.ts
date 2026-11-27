/**
 * Fuzzing con seed fisso (riproducibile): migliaia di fatture casuali e di input
 * rovinati. Per ognuno valgono le invarianti di ./invarianti.ts.
 * Per esplorare più a fondo: FUZZ_RUNS=20000 FUZZ_SEED=123 npx jest simulazione/fuzz
 */
import fc from 'fast-check';
import { creaFattura, validate, generaXml } from '../../src/index';
import type { FatturaElettronica } from '../../src/index';
import { fatturaCasuale, fatturaMutata } from './generatori';
import { violazioni } from './invarianti';

const RUNS = Number(process.env['FUZZ_RUNS'] ?? 1500);
const SEED = Number(process.env['FUZZ_SEED'] ?? 20261127);
const opzioni = { numRuns: RUNS, seed: SEED, endOnFailure: true };

describe('Fuzzing creaFattura', () => {
  it('fatture casuali realistiche: invarianti sempre rispettate', () => {
    fc.assert(fc.property(fatturaCasuale, f => {
      const v = violazioni(f);
      if (v.length) throw new Error(v.join('\n'));
    }), opzioni);
  });

  it('fatture casuali realistiche: vengono accettate (nessun falso errore)', () => {
    fc.assert(fc.property(fatturaCasuale, f => {
      // Un pagamento con importo dovuto ≤ 0 è un errore dell'utente, già coperto da errori-utente.test.ts
      if (f.pagamento) {
        const { pagamento: _, ...senza } = f;
        const prova = creaFattura(senza);
        fc.pre(!(prova.ok && prova.totali.daPagare <= 0));
      }
      const e = creaFattura(f);
      if (!e.ok) throw new Error(e.errori.map(x => `${x.campo}: ${x.messaggio}`).join('\n'));
    }), opzioni);
  });

  it('input rovinati: mai eccezioni, mai output incoerente', () => {
    fc.assert(fc.property(fatturaMutata, f => {
      const v = violazioni(f);
      if (v.length) throw new Error(v.join('\n'));
    }), opzioni);
  });

  it('qualunque valore come input: mai eccezioni', () => {
    fc.assert(fc.property(fc.anything({ withNullPrototype: true, withBigInt: true, withDate: true, withMap: true, withSet: true }), x => {
      const v = violazioni(x);
      if (v.length) throw new Error(v.join('\n'));
    }), opzioni);
  });

  it('API di basso livello: validate e generaXml non lanciano mai, anche su tracciati rovinati', () => {
    // Si parte dal tracciato completo prodotto da una fattura valida e lo si rovina
    const tracciatoRovinato = fc.tuple(fatturaCasuale, fc.array(fc.tuple(fc.nat(), fc.anything()), { minLength: 1, maxLength: 4 }))
      .map(([f, mutazioni]) => {
        const e = creaFattura(f);
        const t: unknown = e.ok ? JSON.parse(JSON.stringify(e.fattura)) : {};
        for (const [scelta, valore] of mutazioni) {
          const percorsi: (string | number)[][] = [];
          const visita = (o: unknown, p: (string | number)[]): void => {
            if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { percorsi.push([...p, k]); visita(v, [...p, k]); }
          };
          visita(t, []);
          if (!percorsi.length) continue;
          const percorso = percorsi[scelta % percorsi.length]!;
          let o = t as Record<string, unknown>;
          for (const k of percorso.slice(0, -1)) o = o[k as string] as Record<string, unknown>;
          o[percorso.at(-1) as string] = valore;
        }
        return t;
      });
    fc.assert(fc.property(fc.oneof(tracciatoRovinato, fc.anything()), t => {
      const v = validate(t as FatturaElettronica);
      if (typeof v.ok !== 'boolean') throw new Error('validate senza esito');
      const g = generaXml(t as never);
      if (typeof g.ok !== 'boolean') throw new Error('generaXml senza esito');
    }), opzioni);
  });
});
