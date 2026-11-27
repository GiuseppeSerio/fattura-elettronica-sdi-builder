/**
 * Copertura del builder: ogni campo dichiarato nei tipi pubblici deve arrivare
 * nell'XML, nell'ordine imposto dall'XSD FatturaPA v1.2, con i decimali corretti.
 *
 * Regressione: prima della 1.1.0 DatiCassaPrevidenziale, DatiOrdineAcquisto
 * (CIG/CUP), ScontoMaggiorazione di documento, DatiTrasporto, RappresentanteFiscale
 * e altri blocchi venivano validati ma scartati silenziosamente dal builder.
 */
import { buildXml } from '../../src/builder/index';
import { dec2, decN } from '../../src/builder/format';
import type { FatturaElettronica } from '../../src/types/index';
import { headerIT } from '../helpers/builders';

function fatturaCompleta(): FatturaElettronica {
  const header = headerIT();
  header.CedentePrestatore.IscrizioneREA = {
    Ufficio: 'RM', NumeroREA: '123456', CapitaleSociale: 10000, SocioUnico: 'SM', StatoLiquidazione: 'LN',
  };
  header.RappresentanteFiscale = {
    DatiAnagrafici: { IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '11111111111' }, Anagrafica: { Denominazione: 'Rappresentante Srl' } },
  };
  header.CessionarioCommittente.DatiAnagrafici.Anagrafica = { Denominazione: 'Cliente Spa', Titolo: 'Dott', CodEORI: 'IT12345678901' };
  header.CessionarioCommittente.RappresentanteFiscale = {
    IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '22222222222' }, Nome: 'Mario', Cognome: 'Rossi',
  };
  header.TerzoIntermediarioOSoggettoEmittente = {
    DatiAnagrafici: { IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '33333333333' }, Anagrafica: { Denominazione: 'Intermediario Srl' } },
  };
  header.SoggettoEmittente = 'TZ';

  return {
    FatturaElettronicaHeader: header,
    FatturaElettronicaBody: {
      DatiGenerali: {
        DatiGeneraliDocumento: {
          TipoDocumento: 'TD01', Divisa: 'EUR', Data: '2026-05-18', Numero: 'FT-1',
          DatiRitenuta: { TipoRitenuta: 'RT01', ImportoRitenuta: 200, AliquotaRitenuta: 20, CausalePagamento: 'A' },
          DatiBollo: { BolloVirtuale: 'SI', ImportoBollo: 2 },
          DatiCassaPrevidenziale: { TipoCassa: 'TC04', AlCassa: 4, ImportoContributoCassa: 40, ImponibileCassa: 1000, AliquotaIVA: 22, Ritenuta: 'SI' },
          ScontoMaggiorazione: { Tipo: 'SC', Importo: 5 },
          ImportoTotaleDocumento: 1270.8,
          Arrotondamento: 0,
          Causale: ['Prima causale'],
          Art73: 'SI',
        },
        DatiOrdineAcquisto: [{ RiferimentoNumeroLinea: [1], IdDocumento: 'OA-1', Data: '2026-05-01', CodiceCUP: 'CUP123', CodiceCIG: 'Z123456789' }],
        DatiContratto: [{ IdDocumento: 'C-1' }],
        DatiConvenzione: [{ IdDocumento: 'CV-1' }],
        DatiRicezione: [{ IdDocumento: 'R-1' }],
        DatiFattureCollegate: [{ IdDocumento: 'FC-1' }],
        DatiSAL: [{ RiferimentoFase: 1 }],
        DatiDDT: [{ NumeroDDT: 'DDT1', DataDDT: '2026-05-10' }],
        DatiTrasporto: {
          DatiAnagraficiVettore: { IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '44444444444' }, Anagrafica: { Denominazione: 'Vettore Srl' } },
          NumeroColli: 3, PesoLordo: 12.5,
          IndirizzoResa: { Indirizzo: 'Via Resa 1', CAP: '00100', Comune: 'Roma', Provincia: 'RM', Nazione: 'IT' },
        },
        FatturaPrincipale: { NumeroFatturaPrincipale: 'FP-1', DataFatturaPrincipale: '2026-04-01' },
      },
      DatiBeniServizi: {
        DettaglioLinee: [{
          NumeroLinea: 1, Descrizione: 'Consulenza', Quantita: 1, PrezzoUnitario: 1000, PrezzoTotale: 1000,
          AliquotaIVA: 22, Ritenuta: 'SI',
          ScontoMaggiorazione: [{ Tipo: 'SC', Importo: 0.12345678 }],
          AltriDatiGestionali: [{ TipoDato: 'X', RiferimentoNumero: 5 }],
        }],
        DatiRiepilogo: [{ AliquotaIVA: 22, ImponibileImporto: 1040, Imposta: 228.8, EsigibilitaIVA: 'I' }],
      },
      DatiVeicoli: { Data: '2026-01-01', TotalePercorso: '1000' },
      DatiPagamento: [{
        CondizioniPagamento: 'TP02',
        DettaglioPagamento: [{
          ModalitaPagamento: 'MP05', ImportoPagamento: 1070.8,
          CognomeQuietanzante: 'Bianchi', NomeQuietanzante: 'Anna', CFQuietanzante: 'BNCNNA80A41H501U', TitoloQuietanzante: 'Sig',
          IBAN: 'IT60X0542811101000000123456',
        }],
      }],
    },
  };
}

function build(): string {
  const r = buildXml(fatturaCompleta());
  if (!r.ok) throw r.error;
  return r.value;
}

/** Verifica che i tag compaiano nell'ordine dato. */
function expectOrder(xml: string, tags: string[]): void {
  const positions = tags.map(t => {
    const i = xml.indexOf(`<${t}>`);
    if (i === -1) throw new Error(`Tag <${t}> assente nell'XML`);
    return i;
  });
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
}

describe('buildXml — copertura di tutti i campi', () => {
  const xml = build();

  it.each([
    'RappresentanteFiscale', 'TerzoIntermediarioOSoggettoEmittente', 'Titolo', 'CodEORI',
    'DatiCassaPrevidenziale', 'DatiOrdineAcquisto', 'CodiceCIG', 'CodiceCUP', 'DatiContratto', 'DatiConvenzione',
    'DatiRicezione', 'DatiFattureCollegate', 'DatiSAL', 'DatiTrasporto', 'DatiAnagraficiVettore', 'IndirizzoResa',
    'FatturaPrincipale', 'DatiVeicoli', 'CognomeQuietanzante', 'NomeQuietanzante', 'CFQuietanzante', 'TitoloQuietanzante',
  ])('emette <%s>', tag => {
    expect(xml).toContain(`<${tag}>`);
  });

  it('rispetta l\'ordine XSD nell\'header', () => {
    expectOrder(xml, ['DatiTrasmissione', 'CedentePrestatore', 'RappresentanteFiscale', 'CessionarioCommittente', 'TerzoIntermediarioOSoggettoEmittente', 'SoggettoEmittente']);
  });

  it('rispetta l\'ordine XSD in DatiGeneraliDocumento', () => {
    expectOrder(xml, ['TipoDocumento', 'Divisa', 'Data', 'Numero', 'DatiRitenuta', 'DatiBollo', 'DatiCassaPrevidenziale', 'ScontoMaggiorazione', 'ImportoTotaleDocumento', 'Arrotondamento', 'Causale', 'Art73']);
  });

  it('rispetta l\'ordine XSD in DatiGenerali', () => {
    expectOrder(xml, ['DatiGeneraliDocumento', 'DatiOrdineAcquisto', 'DatiContratto', 'DatiConvenzione', 'DatiRicezione', 'DatiFattureCollegate', 'DatiSAL', 'DatiDDT', 'DatiTrasporto', 'FatturaPrincipale']);
  });

  it('rispetta l\'ordine XSD nel body', () => {
    expectOrder(xml, ['DatiGenerali', 'DatiBeniServizi', 'DatiVeicoli', 'DatiPagamento']);
  });

  it('non emette Denominazione e Nome/Cognome insieme (choice XSD)', () => {
    const r = buildXml({
      ...fatturaCompleta(),
      FatturaElettronicaHeader: {
        ...fatturaCompleta().FatturaElettronicaHeader,
        CessionarioCommittente: {
          ...headerIT().CessionarioCommittente,
          DatiAnagrafici: { ...headerIT().CessionarioCommittente.DatiAnagrafici, Anagrafica: { Denominazione: 'X Srl', Nome: 'Mario', Cognome: 'Rossi' } },
        },
      },
    });
    expect(r.ok && r.value).not.toContain('<Nome>Mario</Nome>');
  });

  it('serializza CapitaleSociale e RiferimentoNumero con i decimali richiesti dall\'XSD', () => {
    expect(xml).toContain('<CapitaleSociale>10000.00</CapitaleSociale>');
    expect(xml).toContain('<RiferimentoNumero>5.00</RiferimentoNumero>');
  });

  it('non tronca a 2 decimali l\'Importo di ScontoMaggiorazione (Amount8DecimalType)', () => {
    expect(xml).toContain('<Importo>0.12345678</Importo>');
  });

  it('ogni valore decimale ha da 2 a 8 cifre decimali', () => {
    const decimalTags = ['ImportoRitenuta', 'AliquotaRitenuta', 'ImportoBollo', 'AlCassa', 'ImportoContributoCassa', 'ImponibileCassa',
      'AliquotaIVA', 'ImportoTotaleDocumento', 'Arrotondamento', 'Quantita', 'PrezzoUnitario', 'PrezzoTotale', 'Importo',
      'ImponibileImporto', 'Imposta', 'ImportoPagamento', 'CapitaleSociale', 'RiferimentoNumero', 'PesoLordo'];
    for (const tag of decimalTags) {
      for (const m of xml.matchAll(new RegExp(`<${tag}>([^<]*)</${tag}>`, 'g'))) {
        expect(`${tag}=${m[1]}`).toMatch(new RegExp(`^${tag}=-?\\d+\\.\\d{2,8}$`));
      }
    }
  });
});

describe('format helpers', () => {
  it('dec2', () => {
    expect(dec2(10)).toBe('10.00');
    expect(dec2(-0)).toBe('0.00');
    expect(dec2(1.5)).toBe('1.50');
  });

  it('decN', () => {
    expect(decN(1)).toBe('1.00');
    expect(decN(1.5)).toBe('1.50');
    expect(decN(0.123456789)).toBe('0.12345679');
    expect(decN(-0.000000001)).toBe('0.00');
    expect(decN(100.1)).toBe('100.10');
  });
});
