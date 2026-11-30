/**
 * API semplice `creaFattura`: ogni scenario corrisponde a una ricetta di docs/ricette.md.
 */
import { creaFattura, generaXml } from '../../src/index';
import type { FatturaSemplice, Fornitore, Cliente, EsitoFattura } from '../../src/index';
import { progressivoDa, riferimentoForfetario } from '../../src/semplice/mappa';
import { campoSemplice } from '../../src/semplice/errori';
import { headerIT, bodyStd } from '../helpers/builders';

const fornitore: Fornitore = {
  piva: '01234567890',
  denominazione: 'Studio Rossi Srl',
  indirizzo: { via: 'Via Roma 1', cap: '00100', comune: 'Roma', provincia: 'RM' },
};

const cliente: Cliente = {
  piva: '09876543210',
  denominazione: 'Cliente Spa',
  codiceDestinatario: 'ABC1234',
  indirizzo: { via: 'Via Milano 10', cap: '20100', comune: 'Milano', provincia: 'MI' },
};

const base = (over: Partial<FatturaSemplice> = {}): FatturaSemplice => ({
  fornitore,
  cliente,
  numero: 'FT-2026-001',
  data: '2026-05-18',
  righe: [{ descrizione: 'Consulenza', quantita: 10, prezzo: 50, iva: 22 }],
  ...over,
});

function ok(e: EsitoFattura): Extract<EsitoFattura, { ok: true }> {
  if (!e.ok) throw new Error('Atteso ok, errori:\n' + e.errori.map(x => `${x.campo}: ${x.messaggio}`).join('\n'));
  return e;
}

function ko(e: EsitoFattura): Extract<EsitoFattura, { ok: false }> {
  if (e.ok) throw new Error('Atteso errore, ottenuto ok');
  return e;
}

const tag = (xml: string, t: string): string | undefined => new RegExp(`<${t}>([^<]*)</${t}>`).exec(xml)?.[1];

describe('creaFattura — esempio del README', () => {
  const e = ok(creaFattura({
    ...base(),
    righe: [
      { descrizione: 'Consulenza', quantita: 10, prezzo: 50, iva: 22 },
      { descrizione: 'Libro tecnico', prezzo: 30, iva: 4 },
    ],
    pagamento: { modalita: 'bonifico', iban: 'IT60 X054 2811 1010 0000 0123 456', scadenza: '2026-06-30' },
  }));

  it('calcola i totali', () => {
    expect(e.totali).toEqual({ imponibile: 530, iva: 111.2, totale: 641.2, ritenuta: 0, daPagare: 641.2 });
  });

  it('genera i riepiloghi IVA per aliquota', () => {
    expect(e.xml).toContain('<DatiRiepilogo><AliquotaIVA>22.00</AliquotaIVA><ImponibileImporto>500.00</ImponibileImporto><Imposta>110.00</Imposta></DatiRiepilogo>');
    expect(e.xml).toContain('<DatiRiepilogo><AliquotaIVA>4.00</AliquotaIVA><ImponibileImporto>30.00</ImponibileImporto><Imposta>1.20</Imposta></DatiRiepilogo>');
  });

  it('compila trasmissione, pagamento e nome file', () => {
    expect(tag(e.xml, 'FormatoTrasmissione')).toBe('FPR12');
    expect(tag(e.xml, 'ModalitaPagamento')).toBe('MP05');
    expect(tag(e.xml, 'IBAN')).toBe('IT60X0542811101000000123456');
    expect(tag(e.xml, 'ImportoPagamento')).toBe('641.20');
    expect(tag(e.xml, 'ImportoTotaleDocumento')).toBe('641.20');
    expect(e.nomeFile).toMatch(/^IT01234567890_[0-9A-Z]{5}\.xml$/);
    expect(e.avvisi).toEqual([]);
  });
});

describe('creaFattura — ricette', () => {
  it('professionista persona fisica con cassa e ritenuta', () => {
    const e = ok(creaFattura(base({
      tipo: 'parcella',
      fornitore: { ...fornitore, denominazione: undefined, nome: 'Mario', cognome: 'Rossi', codiceFiscale: 'rssmra80a01h501z' },
      righe: [{ descrizione: 'Progettazione', prezzo: 1000, iva: 22 }],
      cassa: { tipo: 'TC04', percentuale: 4 },
      ritenuta: { percentuale: 20 },
    })));
    expect(e.totali).toEqual({ imponibile: 1040, iva: 228.8, totale: 1268.8, ritenuta: 200, daPagare: 1068.8 });
    expect(tag(e.xml, 'TipoDocumento')).toBe('TD06');
    expect(tag(e.xml, 'TipoRitenuta')).toBe('RT01');
    expect(tag(e.xml, 'CodiceFiscale')).toBe('RSSMRA80A01H501Z');
    expect(tag(e.xml, 'ImportoContributoCassa')).toBe('40.00');
  });

  it('rivalsa INPS (TC22): il contributo entra nella base della ritenuta', () => {
    const e = ok(creaFattura(base({
      righe: [{ descrizione: 'Consulenza', prezzo: 1000, iva: 22 }],
      cassa: { tipo: 'TC22', percentuale: 4 },
      ritenuta: { percentuale: 20 },
    })));
    expect(e.totali.ritenuta).toBe(208);
    expect(tag(e.xml, 'TipoRitenuta')).toBe('RT02');
  });

  it('regime forfettario: natura N2.2, norma e avviso bollo', () => {
    const forf = base({
      fornitore: { ...fornitore, regimeFiscale: 'RF19' },
      righe: [{ descrizione: 'Sviluppo sito web', prezzo: 800 }],
    });
    const e = ok(creaFattura(forf));
    expect(tag(e.xml, 'Natura')).toBe('N2.2');
    expect(tag(e.xml, 'RiferimentoNormativo')).toMatch(/L\. 190\/2014/);
    expect(e.totali).toMatchObject({ iva: 0, totale: 800 });
    expect(e.avvisi.join()).toMatch(/bollo/);

    const conBollo = ok(creaFattura({ ...forf, bollo: true }));
    expect(conBollo.avvisi).toEqual([]);
    expect(conBollo.xml).toContain('<DatiBollo><BolloVirtuale>SI</BolloVirtuale><ImportoBollo>2.00</ImportoBollo></DatiBollo>');
  });

  it('pubblica amministrazione: FPA12, CIG/CUP, split payment', () => {
    const e = ok(creaFattura(base({
      cliente: { ...cliente, denominazione: 'Comune di Esempio', codiceDestinatario: 'UFabcd' },
      ordine: { numero: 'ORD-55', data: '2026-04-01', cig: 'Z1234567890', cup: 'B12C34000000001' },
      esigibilitaIva: 'split',
      pagamento: { iban: 'IT60X0542811101000000123456' },
    })));
    expect(tag(e.xml, 'FormatoTrasmissione')).toBe('FPA12');
    expect(tag(e.xml, 'CodiceDestinatario')).toBe('UFABCD');
    expect(tag(e.xml, 'CodiceCIG')).toBe('Z1234567890');
    expect(tag(e.xml, 'EsigibilitaIVA')).toBe('S');
    expect(e.totali).toMatchObject({ totale: 610, daPagare: 500 });
    expect(tag(e.xml, 'ImportoPagamento')).toBe('500.00');
  });

  it('cliente estero UE: XXXXXXX e CAP convenzionale', () => {
    const e = ok(creaFattura(base({
      cliente: { piva: 'DE123456789', paese: 'DE', denominazione: 'Kunde GmbH', indirizzo: { via: 'Hauptstr. 1', comune: 'Berlin', nazione: 'DE' } },
      righe: [{ descrizione: 'Consulenza', prezzo: 1000, iva: 0, natura: 'N2.1', riferimentoNormativo: 'Art. 7-ter DPR 633/72' }],
    })));
    expect(tag(e.xml, 'CodiceDestinatario')).toBe('XXXXXXX');
    expect(e.xml).toContain('<CAP>00000</CAP>');
    expect(e.xml).toContain('<IdPaese>DE</IdPaese><IdCodice>DE123456789</IdCodice>');
  });

  it('privato italiano senza partita IVA: 0000000', () => {
    const e = ok(creaFattura(base({
      cliente: { nome: 'Anna', cognome: 'Bianchi', codiceFiscale: 'BNCNNA80A41H501U', indirizzo: { via: 'Via Po 2', cap: '10100', comune: 'Torino', provincia: 'to' } },
    })));
    expect(tag(e.xml, 'CodiceDestinatario')).toBe('0000000');
    expect(e.xml).toContain('<Provincia>TO</Provincia>');
  });

  it('nota di credito collegata alla fattura', () => {
    const e = ok(creaFattura(base({
      tipo: 'nota di credito', numero: 'NC-2026-001',
      fatturaCollegata: { numero: 'FT-2026-001', data: '2026-05-18' },
    })));
    expect(tag(e.xml, 'TipoDocumento')).toBe('TD04');
    expect(e.xml).toContain('<DatiFattureCollegate><IdDocumento>FT-2026-001</IdDocumento>');
  });

  it('pagamento a rate e avviso se la somma non torna', () => {
    const giuste = ok(creaFattura(base({ pagamento: { rate: [{ scadenza: '2026-06-30', importo: 305 }, { scadenza: '2026-07-31', importo: 305 }] } })));
    expect(tag(giuste.xml, 'CondizioniPagamento')).toBe('TP01');
    expect(giuste.avvisi).toEqual([]);
    const sbagliate = ok(creaFattura(base({ pagamento: { rate: [{ scadenza: '2026-06-30', importo: 300 }] } })));
    expect(sbagliate.avvisi.join()).toMatch(/somma delle rate/);
  });

  it('sconto di riga in percentuale', () => {
    const e = ok(creaFattura(base({ righe: [{ descrizione: 'Licenza', quantita: 3, prezzo: 99.9, sconto: 10, iva: 22 }] })));
    expect(tag(e.xml, 'PrezzoTotale')).toBe('269.73');
    expect(e.totali.imponibile).toBe(269.73);
  });

  it('accetta P.IVA con prefisso IT e spazi', () => {
    const e = ok(creaFattura(base({ fornitore: { ...fornitore, piva: 'IT 012 345 678 90' } })));
    expect(e.nomeFile).toMatch(/^IT01234567890_/);
  });
});

describe('creaFattura — errori con nomi semplici', () => {
  it.each<[string, Partial<FatturaSemplice>, string]>([
    ['iva mancante', { righe: [{ descrizione: 'X', prezzo: 10 }] }, 'righe[0].iva'],
    ['provincia non valida', { cliente: { ...cliente, indirizzo: { ...cliente.indirizzo, provincia: 'Milano' } } }, 'cliente.indirizzo.provincia'],
    ['numero senza cifre', { numero: 'ABC' }, 'numero'],
    ['carattere non Latin-1', { righe: [{ descrizione: 'Servizio €', prezzo: 10, iva: 22 }] }, 'righe[0].descrizione'],
    ['IBAN non valido', { pagamento: { iban: 'XX' } }, 'pagamento.iban'],
    ['iva 0 senza natura', { righe: [{ descrizione: 'X', prezzo: 10, iva: 0 }] }, 'righe[0].natura'],
    ['tipo sconosciuto', { tipo: 'scontrino' as never }, 'tipo'],
    ['P.IVA fornitore errata', { fornitore: { ...fornitore, piva: '123' } }, 'fornitore.piva'],
    ['cassa con aliquote diverse', { righe: [{ descrizione: 'A', prezzo: 10, iva: 22 }, { descrizione: 'B', prezzo: 10, iva: 10 }], cassa: { tipo: 'TC22', percentuale: 4 } }, 'cassa.iva'],
  ])('%s → %s', (_, over, campo) => {
    const e = ko(creaFattura(base(over)));
    expect(e.errori.map(x => x.campo)).toContain(campo);
  });

  it('non ripete sul riepilogo IVA l\'errore già segnalato sulla riga', () => {
    const e = ko(creaFattura(base({ righe: [{ descrizione: 'X', prezzo: 10, iva: 0 }] })));
    expect(e.errori.map(x => x.campo)).toEqual(['righe[0].natura']);
  });

  it('ogni errore riporta anche il percorso XML quando viene dal validatore', () => {
    const e = ko(creaFattura(base({ numero: 'ABC' })));
    expect(e.errori[0]).toMatchObject({ campo: 'numero', campoXml: 'FatturaElettronicaBody[0].DatiGenerali.DatiGeneraliDocumento.Numero' });
  });

  it('non lancia eccezioni con input mancante', () => {
    expect(ko(creaFattura(undefined as never)).errori.length).toBeGreaterThan(0);
    expect(ko(creaFattura({} as never)).errori.map(x => x.campo)).toEqual(expect.arrayContaining(['fornitore', 'cliente', 'numero', 'righe']));
  });

  it('non modifica l\'input', () => {
    const input = base();
    const snapshot = JSON.stringify(input);
    creaFattura(input);
    expect(JSON.stringify(input)).toBe(snapshot);
  });
});

describe('regressioni simulazione 2026-11', () => {
  it('TD07–TD11 rifiutati con spiegazione', () => {
    const e = ko(creaFattura(base({ tipo: 'TD07' as never })));
    expect(e.errori[0]).toMatchObject({ campo: 'tipo' });
    expect(e.errori[0]!.messaggio).toMatch(/semplificata/);
  });

  it('cassa: le spese anticipate N1 non entrano nella base', () => {
    const e = ok(creaFattura(base({
      righe: [{ descrizione: 'Onorario', prezzo: 1000, iva: 22 }, { descrizione: 'Spese art. 15', prezzo: 100, iva: 0, natura: 'N1', soggettaRitenuta: false }],
      cassa: { tipo: 'TC01', percentuale: 4 },
    })));
    expect(tag(e.xml, 'ImponibileCassa')).toBe('1000.00');
    expect(tag(e.xml, 'ImportoContributoCassa')).toBe('40.00');
  });

  it('San Marino: codice destinatario 2R4GTO8 di default', () => {
    const e = ok(creaFattura(base({
      cliente: { piva: 'SM12345', paese: 'SM', denominazione: 'Titano Srl', indirizzo: { via: 'Via 1', comune: 'San Marino', nazione: 'SM' } },
      righe: [{ descrizione: 'Arredi', prezzo: 100, iva: 0, natura: 'N3.3' }],
    })));
    expect(tag(e.xml, 'CodiceDestinatario')).toBe('2R4GTO8');
  });

  it('tipi sbagliati: messaggio con suggerimento', () => {
    const e = ko(creaFattura(base({ righe: [{ descrizione: 'X', prezzo: '100,50' as never, iva: 22 }] })));
    expect(e.errori[0]).toMatchObject({ campo: 'righe[0].prezzo' });
    expect(e.errori[0]!.messaggio).toMatch(/100\.50/);
  });
});

describe('specifiche tecniche 1.10 (schema 1.2.4)', () => {
  it('RF21 (ODV/APS, art. 86 CTS): righe senza iva → N2.2 con riferimento normativo', () => {
    const e = ok(creaFattura(base({
      fornitore: { ...fornitore, denominazione: 'APS Esempio', regimeFiscale: 'RF21' },
      righe: [{ descrizione: 'Quota corso', prezzo: 50 }],
    })));
    expect(tag(e.xml, 'RegimeFiscale')).toBe('RF21');
    expect(tag(e.xml, 'Natura')).toBe('N2.2');
    expect(tag(e.xml, 'RiferimentoNormativo')).toBe('Art. 86 D.Lgs. 117/2017 - Regime forfetario enti del Terzo settore');
  });

  it('RF19: riferimento normativo secondo la data (nuovo TUIR dal 2027)', () => {
    const forf = (data: string) => ok(creaFattura(base({ data, fornitore: { ...fornitore, regimeFiscale: 'RF19' }, righe: [{ descrizione: 'X', prezzo: 50 }] })));
    expect(tag(forf('2026-12-31').xml, 'RiferimentoNormativo')).toMatch(/L\. 190\/2014/);
    expect(tag(forf('2027-01-01').xml, 'RiferimentoNormativo')).toMatch(/artt\. 232-243 del D\.Lgs\. 117\/2026/);
  });

  it('i riferimenti forfetari stanno nei 100 caratteri ammessi', () => {
    for (const [r, d] of [['RF19', '2026-01-01'], ['RF19', '2027-01-01'], ['RF21', '2027-01-01']] as const) {
      expect(riferimentoForfetario(r, d)!.length).toBeLessThanOrEqual(100);
    }
  });

  it('ritenuta: RT01 per persone fisiche, RT02 per persone giuridiche (come da XSD)', () => {
    const pf = ok(creaFattura(base({ fornitore: { ...fornitore, denominazione: undefined, nome: 'Mario', cognome: 'Rossi' }, ritenuta: { percentuale: 20 } })));
    const pg = ok(creaFattura(base({ ritenuta: { percentuale: 20 } })));
    expect(tag(pf.xml, 'TipoRitenuta')).toBe('RT01');
    expect(tag(pg.xml, 'TipoRitenuta')).toBe('RT02');
  });
});

describe('progressivo e nome file', () => {
  it('è deterministico, di 5 caratteri e cambia con l\'anno', () => {
    expect(progressivoDa('FT-2026-001', '2026-05-18')).toBe(progressivoDa('FT-2026-001', '2026-05-18'));
    expect(progressivoDa('FT-1', '2026-01-01')).toMatch(/^[0-9A-Z]{5}$/);
    expect(progressivoDa('FT-1', '2026-01-01')).not.toBe(progressivoDa('FT-1', '2027-01-01'));
    expect(progressivoDa('FT-1', '2026-01-01')).not.toBe(progressivoDa('FT-2', '2026-01-01'));
  });

  it('distingue i sezionali più comuni a parità di numero', () => {
    const sezionali = ['', 'FT', 'NC', 'ND', 'PA', 'P', 'A', 'B', 'C', 'FE', 'FPA', 'FV', 'F', 'NCA', 'AF', 'ACC'];
    const codici = new Set(sezionali.map(p => progressivoDa(`${p}-1`, '2026-01-01')));
    expect(codici.size).toBe(sezionali.length);
  });

  it('rispetta un progressivoInvio esplicito', () => {
    const e = ok(creaFattura(base({ progressivoInvio: 'A0001' })));
    expect(tag(e.xml, 'ProgressivoInvio')).toBe('A0001');
    expect(e.nomeFile).toBe('IT01234567890_A0001.xml');
  });
});

describe('campoSemplice', () => {
  it('lascia invariati i percorsi senza corrispondenza', () => {
    expect(campoSemplice('FatturaElettronicaBody[0].DatiVeicoli.Data')).toBe('FatturaElettronicaBody[0].DatiVeicoli.Data');
  });
});

describe('generaXml', () => {
  it('genera l\'XML in una chiamata', () => {
    const r = generaXml({ FatturaElettronicaHeader: headerIT(), FatturaElettronicaBody: bodyStd() });
    expect(r.ok && r.value).toContain('<FatturaElettronicaBody>');
  });

  it('restituisce gli errori di validazione', () => {
    const h = headerIT();
    h.DatiTrasmissione.CodiceDestinatario = 'X';
    const r = generaXml({ FatturaElettronicaHeader: h, FatturaElettronicaBody: bodyStd() });
    expect(r.ok).toBe(false);
  });
});
