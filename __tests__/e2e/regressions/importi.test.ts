/**
 * Regressioni sui controlli degli importi (code review 2026-11).
 */
import { validate } from '../../../src/validator/index';
import { applyDefaults } from '../../../src/defaults/index';
import { roundHalfUp, calcolaImposta } from '../../../src/utils/round';
import { fattura as fatturaDa, bodyStd, linea, riep, expectOk } from '../../helpers/builders';
import type { FatturaElettronicaBody } from '../../../src/types/index';

const fattura = (over: Partial<FatturaElettronicaBody>) => fatturaDa(bodyStd(over));

function errori(f: Parameters<typeof validate>[0]): string[] {
  const r = validate(f);
  return r.ok ? [] : r.error.fields.map(e => e.message);
}

describe('ImportoTotaleDocumento — al lordo della ritenuta', () => {
  const professionista = (totale: number) => fattura({
    DatiGenerali: { DatiGeneraliDocumento: {
      TipoDocumento: 'TD06', Divisa: 'EUR', Data: '2026-05-18', Numero: 'P-1',
      DatiRitenuta: { TipoRitenuta: 'RT01', ImportoRitenuta: 200, AliquotaRitenuta: 20, CausalePagamento: 'A' },
      DatiCassaPrevidenziale: { TipoCassa: 'TC04', AlCassa: 4, ImportoContributoCassa: 40, ImponibileCassa: 1000, AliquotaIVA: 22 },
      ImportoTotaleDocumento: totale,
    } },
    DatiBeniServizi: {
      DettaglioLinee: [linea({ PrezzoUnitario: 1000, PrezzoTotale: 1000, Ritenuta: 'SI' })],
      DatiRiepilogo: [riep({ ImponibileImporto: 1040, Imposta: 228.8 })],
    },
  });

  it('accetta il totale lordo (1040 + 228.80)', () => {
    expectOk(validate(professionista(1268.8)), 'professionista');
  });

  it('rifiuta il totale netto di ritenuta con messaggio esplicativo', () => {
    const msg = errori(professionista(1068.8)).join('\n');
    expect(msg).toMatch(/al lordo della ritenuta/);
  });

  it('accetta il bollo sia incluso sia escluso', () => {
    const conBollo = (totale: number) => fattura({
      DatiGenerali: { DatiGeneraliDocumento: {
        TipoDocumento: 'TD01', Divisa: 'EUR', Data: '2026-05-18', Numero: 'B-1',
        DatiBollo: { BolloVirtuale: 'SI', ImportoBollo: 2 },
        ImportoTotaleDocumento: totale,
      } },
      DatiBeniServizi: {
        DettaglioLinee: [linea({ PrezzoUnitario: 150, PrezzoTotale: 150, AliquotaIVA: 0, Natura: 'N2.2' })],
        DatiRiepilogo: [riep({ AliquotaIVA: 0, Natura: 'N2.2', ImponibileImporto: 150, Imposta: 0 })],
      },
    });
    expectOk(validate(conBollo(150)), 'senza bollo');
    expectOk(validate(conBollo(152)), 'con bollo');
  });
});

describe('Imponibile per aliquota (SDI 00419 / 00422)', () => {
  it('rileva imponibile attribuito all\'aliquota sbagliata', () => {
    const f = fattura({
      DatiBeniServizi: {
        DettaglioLinee: [linea(), linea({ NumeroLinea: 2, AliquotaIVA: 10 })],
        DatiRiepilogo: [riep({ ImponibileImporto: 150, Imposta: 33 }), riep({ AliquotaIVA: 10, ImponibileImporto: 50, Imposta: 5 })],
      },
    });
    const msg = errori(f).join('\n');
    expect(msg).toMatch(/AliquotaIVA 22\.00.*SDI 00422/);
    expect(msg).toMatch(/AliquotaIVA 10\.00.*SDI 00422/);
  });

  it('rileva un\'aliquota delle linee senza riepilogo (00419)', () => {
    const f = fattura({
      DatiBeniServizi: { DettaglioLinee: [linea({ AliquotaIVA: 10 })], DatiRiepilogo: [riep()] },
    });
    expect(errori(f).join('\n')).toMatch(/Manca il DatiRiepilogo per AliquotaIVA 10\.00.*00419/);
  });

  it('distingue le nature a parità di aliquota 0', () => {
    const f = fattura({
      DatiGenerali: { DatiGeneraliDocumento: { TipoDocumento: 'TD01', Divisa: 'EUR', Data: '2026-05-18', Numero: 'N-1' } },
      DatiBeniServizi: {
        DettaglioLinee: [linea({ AliquotaIVA: 0, Natura: 'N2.2' }), linea({ NumeroLinea: 2, AliquotaIVA: 0, Natura: 'N4' })],
        DatiRiepilogo: [riep({ AliquotaIVA: 0, Natura: 'N2.2', ImponibileImporto: 200, Imposta: 0 })],
      },
    });
    expect(errori(f).join('\n')).toMatch(/Natura N4.*00419/);
  });

  it('conta la cassa previdenziale anche se soggetta a ritenuta', () => {
    const f = fattura({
      DatiGenerali: { DatiGeneraliDocumento: {
        TipoDocumento: 'TD06', Divisa: 'EUR', Data: '2026-05-18', Numero: 'C-1',
        DatiCassaPrevidenziale: { TipoCassa: 'TC22', AlCassa: 4, ImportoContributoCassa: 40, AliquotaIVA: 22, Ritenuta: 'SI' },
      } },
      DatiBeniServizi: {
        DettaglioLinee: [linea({ PrezzoUnitario: 1000, PrezzoTotale: 1000 })],
        DatiRiepilogo: [riep({ ImponibileImporto: 1040, Imposta: 228.8 })],
      },
    });
    expectOk(validate(f), 'cassa con ritenuta');
  });
});

describe('Arrotondamento half-up', () => {
  it('1.45 × 10% = 0.15 (Math.round darebbe 0.14)', () => {
    expect(calcolaImposta(1.45, 10)).toBe(0.15);
  });

  it('negativi arrotondati lontano dallo zero', () => {
    expect(roundHalfUp(-0.145)).toBe(-0.15);
    expect(roundHalfUp(-0.001)).toBe(0);
  });

  it('applyDefaults calcola Imposta con half-up', () => {
    const f = applyDefaults(fattura({
      DatiBeniServizi: {
        DettaglioLinee: [linea({ PrezzoUnitario: 1.45, PrezzoTotale: 1.45, AliquotaIVA: 10 })],
        DatiRiepilogo: [{ AliquotaIVA: 10, ImponibileImporto: 1.45 } as never],
      },
    }) as never);
    const body = Array.isArray(f.FatturaElettronicaBody) ? f.FatturaElettronicaBody[0]! : f.FatturaElettronicaBody;
    expect(body.DatiBeniServizi.DatiRiepilogo[0]!.Imposta).toBe(0.15);
  });
});
