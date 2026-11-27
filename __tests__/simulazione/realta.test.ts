import { creaFattura } from '../../src/index';
import { REALTA } from './realta';
import { violazioni } from './invarianti';

describe('Simulazione — realtà che usano la libreria', () => {
  describe.each(REALTA)('$nome', ({ input, totali, xml, avvisi }) => {
    const esito = creaFattura(input);

    it('crea la fattura', () => {
      if (!esito.ok) throw new Error(esito.errori.map(e => `${e.campo}: ${e.messaggio}`).join('\n'));
      expect(esito.ok).toBe(true);
    });

    it('rispetta tutte le invarianti', () => {
      expect(violazioni(input)).toEqual([]);
    });

    if (totali) {
      it('ha i totali calcolati a mano', () => {
        expect(esito.ok && esito.totali).toMatchObject(totali);
      });
    }

    if (xml) {
      it.each(xml)('XML contiene %s', frammento => {
        expect(esito.ok && esito.xml).toContain(frammento);
      });
    }

    if (avvisi) {
      it('ha gli avvisi attesi', () => {
        const testo = esito.avvisi;
        expect(testo).toHaveLength(avvisi.length);
        avvisi.forEach((re, i) => expect(testo[i]).toMatch(re));
      });
    }
  });
});
