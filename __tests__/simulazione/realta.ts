/**
 * Realtà simulate che usano creaFattura: chi emette, verso chi, con quali particolarità.
 * I totali attesi sono calcolati a mano, indipendentemente dalla libreria.
 */
import type { FatturaSemplice, Fornitore, Cliente, Totali } from '../../src/index';

export interface Realta {
  nome: string;
  input: FatturaSemplice;
  totali?: Partial<Totali>;
  /** Frammenti che devono comparire nell'XML. */
  xml?: string[];
  /** Avvisi attesi (regex sul testo). */
  avvisi?: RegExp[];
}

// ---- Soggetti ricorrenti ---------------------------------------------------

const srl: Fornitore = {
  piva: '01234567890', denominazione: 'Alfa Forniture Srl',
  indirizzo: { via: 'Via Roma', civico: '1', cap: '20121', comune: 'Milano', provincia: 'MI' },
  rea: { ufficio: 'MI', numero: '1234567', capitaleSociale: 10000, socioUnico: true },
  contatti: { email: 'amministrazione@alfa.it' },
};

const personaFisica = (nome: string, cognome: string, cf: string, extra: Partial<Fornitore> = {}): Fornitore => ({
  piva: '01234567890', nome, cognome, codiceFiscale: cf,
  indirizzo: { via: 'Corso Italia 5', cap: '70121', comune: 'Bari', provincia: 'BA' },
  ...extra,
});

const aziendaCliente: Cliente = {
  piva: '09876543210', denominazione: 'Beta Industrie Spa', codiceDestinatario: 'M5UXCR1',
  indirizzo: { via: 'Viale Europa 100', cap: '10121', comune: 'Torino', provincia: 'TO' },
};

const privato: Cliente = {
  nome: 'Lucia', cognome: 'Verdi', codiceFiscale: 'VRDLCU85M41F205X',
  indirizzo: { via: 'Via Garibaldi 7', cap: '00185', comune: 'Roma', provincia: 'RM' },
};

const pa: Cliente = {
  codiceFiscale: '80012345678', denominazione: 'Comune di Esempio', codiceDestinatario: 'UF7XYZ',
  indirizzo: { via: 'Piazza del Municipio 1', cap: '50122', comune: 'Firenze', provincia: 'FI' },
};

// ---- Realtà ----------------------------------------------------------------

export const REALTA: Realta[] = [
  {
    nome: 'Idraulico (ditta individuale) → privato, manutenzione IVA 10%',
    input: {
      fornitore: personaFisica('Giovanni', 'Esposito', 'SPSGNN70A01F839K'),
      cliente: privato, numero: '2026/45', data: '2026-03-10',
      righe: [
        { descrizione: 'Manodopera', quantita: 3, unitaMisura: 'ore', prezzo: 35, iva: 10 },
        { descrizione: 'Rubinetto miscelatore', prezzo: 47.5, iva: 10 },
      ],
      pagamento: { modalita: 'contanti' },
    },
    totali: { imponibile: 152.5, iva: 15.25, totale: 167.75, daPagare: 167.75 },
    xml: ['<CodiceDestinatario>0000000</CodiceDestinatario>', '<ModalitaPagamento>MP01</ModalitaPagamento>'],
  },
  {
    nome: 'Sviluppatore forfettario con rivalsa INPS e bollo → Srl',
    input: {
      fornitore: personaFisica('Sara', 'Neri', 'NRESRA90B41A662Y', { regimeFiscale: 'RF19' }),
      cliente: aziendaCliente, numero: 'FT 12/2026', data: '2026-04-30',
      righe: [{ descrizione: 'Sviluppo app mobile - sprint aprile', prezzo: 1500 }],
      cassa: { tipo: 'TC22', percentuale: 4 },
      bollo: true,
      pagamento: { iban: 'IT60X0542811101000000123456', scadenza: '2026-05-30' },
    },
    totali: { imponibile: 1560, iva: 0, totale: 1560, ritenuta: 0, daPagare: 1560 },
    xml: ['<Natura>N2.2</Natura>', '<ImportoContributoCassa>60.00</ImportoContributoCassa>', '<BolloVirtuale>SI</BolloVirtuale>'],
  },
  {
    nome: 'Avvocato: onorari, spese generali 15%, CPA 4%, spese esenti art. 15, ritenuta',
    input: {
      fornitore: personaFisica('Paolo', 'Bianchi', 'BNCPLA75C12H501W'),
      cliente: aziendaCliente, tipo: 'parcella', numero: '18/2026', data: '2026-06-15',
      righe: [
        { descrizione: 'Onorari causa n. 123/2025', prezzo: 2000, iva: 22 },
        { descrizione: 'Rimborso forfettario spese generali 15%', prezzo: 300, iva: 22 },
        { descrizione: 'Contributo unificato anticipato', prezzo: 98, iva: 0, natura: 'N1', riferimentoNormativo: 'Art. 15 DPR 633/72', soggettaRitenuta: false },
      ],
      cassa: { tipo: 'TC01', percentuale: 4 },
      ritenuta: { percentuale: 20 },
      pagamento: { iban: 'IT60X0542811101000000123456' },
    },
    // CPA sul 2300 (le spese art. 15 sono escluse), IVA 22% su 2392
    totali: { imponibile: 2490, iva: 526.24, totale: 3016.24, ritenuta: 460, daPagare: 2556.24 },
    xml: ['<ImportoContributoCassa>92.00</ImportoContributoCassa>', '<ImponibileCassa>2300.00</ImponibileCassa>', '<TipoRitenuta>RT02</TipoRitenuta>'],
  },
  {
    nome: 'Medico: prestazioni esenti N4 con ritenuta e bollo → azienda',
    input: {
      fornitore: personaFisica('Elena', 'Gallo', 'GLLLNE80D45L219P'),
      cliente: aziendaCliente, tipo: 'parcella', numero: 'M-2026-7', data: '2026-02-20',
      righe: [{ descrizione: 'Visita di medicina del lavoro', quantita: 3, prezzo: 120, iva: 0, natura: 'N4', riferimentoNormativo: 'Art. 10 n. 18 DPR 633/72' }],
      ritenuta: { percentuale: 20 },
      bollo: true,
    },
    totali: { imponibile: 360, iva: 0, totale: 360, ritenuta: 72, daPagare: 288 },
  },
  {
    nome: 'Ingegnere Inarcassa 4% + ritenuta',
    input: {
      fornitore: personaFisica('Marco', 'Ricci', 'RCCMRC82E10D612T'),
      cliente: aziendaCliente, tipo: 'parcella', numero: 'P-2026-3', data: '2026-07-01',
      righe: [{ descrizione: 'Direzione lavori', prezzo: 2500, iva: 22 }],
      cassa: { tipo: 'TC04', percentuale: 4 },
      ritenuta: { percentuale: 20 },
    },
    totali: { imponibile: 2600, iva: 572, totale: 3172, ritenuta: 500, daPagare: 2672 },
  },
  {
    nome: 'Software house → Comune: FPA12, CIG/CUP, split payment',
    input: {
      fornitore: srl, cliente: pa, numero: 'PA-2026-0001', data: '2026-09-01',
      righe: [
        { descrizione: 'Canone annuale piattaforma', prezzo: 12000, iva: 22 },
        { descrizione: 'Formazione personale', quantita: 2, unitaMisura: 'giorni', prezzo: 600, iva: 22 },
      ],
      ordine: { numero: 'DET-2026-88', data: '2026-07-15', cig: 'B123456789', cup: 'J11B22000330007' },
      esigibilitaIva: 'split',
      pagamento: { iban: 'IT60X0542811101000000123456', scadenza: '2026-10-01' },
    },
    totali: { imponibile: 13200, iva: 2904, totale: 16104, daPagare: 13200 },
    xml: ['<FormatoTrasmissione>FPA12</FormatoTrasmissione>', '<EsigibilitaIVA>S</EsigibilitaIVA>', '<CodiceCUP>J11B22000330007</CodiceCUP>'],
  },
  {
    nome: 'Grossista alimentare: fattura differita con DDT, aliquote 4/10/22, sconti, quantità decimali',
    input: {
      fornitore: srl, cliente: aziendaCliente, tipo: 'differita', numero: 'FD-2026-300', data: '2026-05-31',
      righe: [
        { descrizione: 'Pane fresco', quantita: 12.5, unitaMisura: 'kg', prezzo: 3.2, iva: 4 },
        { descrizione: 'Mozzarella', quantita: 8.345, unitaMisura: 'kg', prezzo: 9.99, iva: 4, sconto: 5 },
        { descrizione: 'Yogurt', quantita: 48, prezzo: 0.79, iva: 10 },
        { descrizione: 'Detersivo', quantita: 6, prezzo: 4.35, iva: 22, sconto: 12.5 },
        { descrizione: 'Omaggio campione', prezzo: 0, iva: 22 },
      ],
      ddt: [{ numero: 'DDT-881', data: '2026-05-12' }, { numero: 'DDT-902', data: '2026-05-26' }],
      pagamento: { modalita: 'riba', scadenza: '2026-07-31' },
    },
    // 40 + round(83.36655×0.95=79.198) 79.20 = 119.20 @4% → 4.77; 37.92 @10% → 3.79; 22.84 @22% → 5.02 (26.1×0.875=22.8375)
    totali: { imponibile: 179.96, iva: 13.58, totale: 193.54 },
    xml: ['<TipoDocumento>TD24</TipoDocumento>', '<NumeroDDT>DDT-881</NumeroDDT>', '<ModalitaPagamento>MP12</ModalitaPagamento>'],
  },
  {
    nome: 'Impresa edile: subappalto in reverse charge N6.3',
    input: {
      fornitore: srl, cliente: aziendaCliente, numero: 'E-2026-14', data: '2026-08-05',
      righe: [{ descrizione: 'Opere murarie SAL 2', prezzo: 18500, iva: 0, natura: 'N6.3', riferimentoNormativo: 'Art. 17 c. 6 lett. a DPR 633/72' }],
    },
    totali: { imponibile: 18500, iva: 0, totale: 18500 },
    avvisi: [],
  },
  {
    nome: 'Consulente → cliente UE (Francia) servizi N2.1',
    input: {
      fornitore: srl,
      cliente: { piva: 'FR12345678901', paese: 'FR', denominazione: 'Société Exemple SARL', indirizzo: { via: '10 Rue de Rivoli', cap: '75001', comune: 'Paris', nazione: 'FR' } },
      numero: 'FT-2026-0451', data: '2026-10-10',
      righe: [{ descrizione: 'Consulenza strategica', prezzo: 4000, iva: 0, natura: 'N2.1', riferimentoNormativo: 'Art. 7-ter DPR 633/72' }],
    },
    totali: { totale: 4000 },
    xml: ['<CodiceDestinatario>XXXXXXX</CodiceDestinatario>', '<CAP>75001</CAP>'],
  },
  {
    nome: 'E-commerce → privato USA, esportazione N3.1',
    input: {
      fornitore: srl,
      cliente: { nome: 'John', cognome: 'Smith', paese: 'US', indirizzo: { via: '5th Avenue 100', cap: '10001', comune: 'New York', nazione: 'US' } },
      numero: 'WEB-2026-9981', data: '2026-11-02',
      righe: [{ descrizione: 'Borsa in pelle', prezzo: 250, iva: 0, natura: 'N3.1', riferimentoNormativo: 'Art. 8 c. 1 lett. a DPR 633/72' }],
      pagamento: { modalita: 'carta' },
    },
    totali: { totale: 250 },
    xml: ['<IdCodice>OO99999999999</IdCodice>'],
  },
  {
    nome: 'Produttore → cliente Spagna, cessione intracomunitaria N3.2',
    input: {
      fornitore: srl,
      cliente: { piva: 'ESB12345678', paese: 'ES', denominazione: 'Distribuciones SL', indirizzo: { via: 'Calle Mayor 1', cap: '28013', comune: 'Madrid', nazione: 'ES' } },
      numero: 'FT-2026-0452', data: '2026-10-11',
      righe: [{ descrizione: 'Macchinario industriale', prezzo: 32000, iva: 0, natura: 'N3.2', riferimentoNormativo: 'Art. 41 DL 331/93' }],
    },
    totali: { totale: 32000 },
  },
  {
    nome: 'Azienda → cliente di San Marino',
    input: {
      fornitore: srl,
      cliente: { piva: 'SM12345', paese: 'SM', denominazione: 'Titano Srl', indirizzo: { via: 'Via Piana 1', cap: '47890', comune: 'San Marino', nazione: 'SM' } },
      numero: 'FT-2026-0460', data: '2026-10-20',
      righe: [{ descrizione: 'Arredi', prezzo: 3000, iva: 0, natura: 'N3.3', riferimentoNormativo: 'Art. 71 DPR 633/72' }],
    },
    totali: { totale: 3000 },
    xml: ['<CodiceDestinatario>2R4GTO8</CodiceDestinatario>'],
  },
  {
    nome: 'Nota di credito per reso merce',
    input: {
      fornitore: srl, cliente: aziendaCliente, tipo: 'nota di credito', numero: 'NC-2026-12', data: '2026-06-03',
      fatturaCollegata: { numero: 'FT-2026-0300', data: '2026-05-20' },
      righe: [{ descrizione: 'Reso 2 pz articolo X', quantita: 2, prezzo: 45, iva: 22 }],
    },
    totali: { imponibile: 90, iva: 19.8, totale: 109.8 },
    xml: ['<TipoDocumento>TD04</TipoDocumento>', '<DatiFattureCollegate><IdDocumento>FT-2026-0300</IdDocumento>'],
  },
  {
    nome: 'Abbuono come riga negativa',
    input: {
      fornitore: srl, cliente: aziendaCliente, numero: 'FT-2026-0310', data: '2026-06-10',
      righe: [
        { descrizione: 'Fornitura', prezzo: 500, iva: 22 },
        { descrizione: 'Abbuono commerciale', prezzo: -50, iva: 22 },
      ],
    },
    totali: { imponibile: 450, iva: 99, totale: 549 },
  },
  {
    nome: 'Fattura di acconto 30%',
    input: {
      fornitore: srl, cliente: aziendaCliente, tipo: 'acconto', numero: 'AC-2026-2', data: '2026-01-15',
      righe: [{ descrizione: 'Acconto 30% su ordine 55', prezzo: 3000, iva: 22 }],
      contratto: { numero: 'CTR-55', data: '2026-01-10' },
    },
    totali: { totale: 3660 },
    xml: ['<TipoDocumento>TD02</TipoDocumento>', '<DatiContratto>'],
  },
  {
    nome: 'Pagamento in 3 rate con centesimi',
    input: {
      fornitore: srl, cliente: aziendaCliente, numero: 'FT-2026-0500', data: '2026-03-01',
      righe: [{ descrizione: 'Impianto', prezzo: 1000, iva: 22 }],
      pagamento: { modalita: 'sdd', iban: 'IT60X0542811101000000123456', rate: [
        { scadenza: '2026-04-01', importo: 406.67 }, { scadenza: '2026-05-01', importo: 406.67 }, { scadenza: '2026-06-01', importo: 406.66 },
      ] },
    },
    totali: { totale: 1220 },
    xml: ['<CondizioniPagamento>TP01</CondizioniPagamento>', '<ModalitaPagamento>MP19</ModalitaPagamento>'],
    avvisi: [],
  },
  {
    nome: 'Commercialista trasmette per conto di un forfettario',
    input: {
      fornitore: personaFisica('Luca', 'Moretti', 'MRTLCU88H15F205E', { regimeFiscale: 'RF19' }),
      cliente: aziendaCliente, numero: '7', data: '2026-02-01',
      righe: [{ descrizione: 'Servizi fotografici', prezzo: 60 }],
      trasmittente: { codice: 'CMMSTD70A01F205Z' },
    },
    totali: { totale: 60 },
    xml: ['<IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>CMMSTD70A01F205Z</IdCodice></IdTrasmittente>'],
    avvisi: [],
  },
  {
    nome: 'Amministratore di condominio: cliente condominio con solo CF e PEC',
    input: {
      fornitore: srl,
      cliente: { codiceFiscale: '97123450151', denominazione: 'Condominio Via Verdi 3', pec: 'condominio.verdi3@pec.it', indirizzo: { via: 'Via Verdi 3', cap: '20122', comune: 'Milano', provincia: 'MI' } },
      numero: 'FT-2026-0601', data: '2026-04-04',
      righe: [{ descrizione: 'Pulizia scale - marzo', prezzo: 180, iva: 22 }],
    },
    totali: { totale: 219.6 },
    xml: ['<PECDestinatario>condominio.verdi3@pec.it</PECDestinatario>', '<CodiceDestinatario>0000000</CodiceDestinatario>'],
  },
  {
    nome: 'Consulente persona fisica in regime ordinario senza cassa → privato (niente ritenuta)',
    input: {
      fornitore: personaFisica('Chiara', 'Fontana', 'FNTCHR91L52L736N'),
      cliente: privato, numero: 'F-2026-31', data: '2026-09-09',
      righe: [{ descrizione: 'Lezioni private', quantita: 10, unitaMisura: 'ore', prezzo: 25, iva: 22, codice: 'LEZ-01' }],
    },
    totali: { imponibile: 250, iva: 55, totale: 305, ritenuta: 0 },
    xml: ['<CodiceTipo>INTERNO</CodiceTipo>'],
  },
  {
    nome: 'Fattura in dollari con causale lunga su più righe',
    input: {
      fornitore: srl, cliente: aziendaCliente, numero: 'USD-2026-1', data: '2026-07-07', divisa: 'usd',
      causale: ['Fornitura servizi cloud', 'Periodo: Q2 2026'],
      righe: [{ descrizione: 'Cloud hosting', prezzo: 1234.56, iva: 22 }],
    },
    totali: { iva: 271.6, totale: 1506.16 },
    xml: ['<Divisa>USD</Divisa>', '<Causale>Periodo: Q2 2026</Causale>'],
  },
  {
    nome: 'Molte righe (200) con prezzi a 4 decimali',
    input: {
      fornitore: srl, cliente: aziendaCliente, numero: 'FT-2026-9000', data: '2026-12-01',
      righe: Array.from({ length: 200 }, (_, i) => ({ descrizione: `Articolo ${i + 1}`, quantita: (i % 7) + 1, prezzo: 1.2345 + i / 1000, iva: [4, 10, 22][i % 3]! })),
    },
  },
];
