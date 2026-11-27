import type { FieldError } from '../errors/index.js';
import type { ErroreFattura } from './types.js';

/**
 * Traduce i percorsi del tracciato FatturaPA nei nomi dell'input semplice.
 * Le regole sono provate in ordine: vince la prima che corrisponde.
 */
const SOGGETTO: [string, string][] = [
  ['DatiAnagrafici.IdFiscaleIVA.IdCodice', 'piva'],
  ['DatiAnagrafici.IdFiscaleIVA.IdPaese', 'paese'],
  ['DatiAnagrafici.IdFiscaleIVA', 'piva'],
  ['DatiAnagrafici.CodiceFiscale', 'codiceFiscale'],
  ['DatiAnagrafici.Anagrafica.Denominazione', 'denominazione'],
  ['DatiAnagrafici.Anagrafica.Nome', 'nome'],
  ['DatiAnagrafici.Anagrafica.Cognome', 'cognome'],
  ['DatiAnagrafici.Anagrafica', 'denominazione'],
  ['DatiAnagrafici.RegimeFiscale', 'regimeFiscale'],
  ['DatiAnagrafici', 'piva'],
  ['Sede.Indirizzo', 'indirizzo.via'],
  ['Sede.NumeroCivico', 'indirizzo.civico'],
  ['Sede.CAP', 'indirizzo.cap'],
  ['Sede.Comune', 'indirizzo.comune'],
  ['Sede.Provincia', 'indirizzo.provincia'],
  ['Sede.Nazione', 'indirizzo.nazione'],
  ['IscrizioneREA', 'rea'],
  ['Contatti', 'contatti'],
];

const RIGA: Record<string, string> = {
  Descrizione: 'descrizione',
  Quantita: 'quantita',
  UnitaMisura: 'unitaMisura',
  PrezzoUnitario: 'prezzo',
  PrezzoTotale: 'prezzo',
  AliquotaIVA: 'iva',
  Natura: 'natura',
  ScontoMaggiorazione: 'sconto',
  CodiceArticolo: 'codice',
  DataInizioPeriodo: 'dataInizio',
  DataFinePeriodo: 'dataFine',
};

const DETTAGLIO_PAGAMENTO: Record<string, string> = {
  IBAN: 'iban',
  ModalitaPagamento: 'modalita',
  DataScadenzaPagamento: 'scadenza',
  IstitutoFinanziario: 'istituto',
  Beneficiario: 'beneficiario',
  ImportoPagamento: 'importo',
};

const DOCUMENTO: Record<string, string> = {
  Numero: 'numero',
  Data: 'data',
  TipoDocumento: 'tipo',
  Divisa: 'divisa',
  Causale: 'causale',
  DatiRitenuta: 'ritenuta',
  DatiCassaPrevidenziale: 'cassa',
  DatiBollo: 'bollo',
  ImportoTotaleDocumento: 'righe',
};

const CORRELATI: Record<string, string> = {
  DatiOrdineAcquisto: 'ordine',
  DatiContratto: 'contratto',
  DatiConvenzione: 'convenzione',
  DatiFattureCollegate: 'fatturaCollegata',
  DatiDDT: 'ddt',
};

const CAMPO_CORRELATO: Record<string, string> = {
  IdDocumento: 'numero', Data: 'data', CodiceCIG: 'cig', CodiceCUP: 'cup', NumeroDDT: 'numero', DataDDT: 'data',
};

export function campoSemplice(xml: string): string {
  // Header
  for (const [ruolo, nome] of [['CedentePrestatore', 'fornitore'], ['CessionarioCommittente', 'cliente']] as const) {
    const prefix = `FatturaElettronicaHeader.${ruolo}`;
    if (xml.startsWith(prefix)) {
      const resto = xml.slice(prefix.length + 1);
      const hit = SOGGETTO.find(([k]) => resto.startsWith(k));
      return hit ? `${nome}.${hit[1]}` : nome;
    }
  }
  if (xml.startsWith('FatturaElettronicaHeader.DatiTrasmissione')) {
    if (xml.includes('CodiceDestinatario')) return 'cliente.codiceDestinatario';
    if (xml.includes('PECDestinatario')) return 'cliente.pec';
    if (xml.includes('ProgressivoInvio')) return 'progressivoInvio';
    if (xml.includes('IdTrasmittente')) return 'trasmittente';
    return 'cliente.codiceDestinatario';
  }

  // Body
  const body = xml.replace(/^FatturaElettronicaBody\[\d+\]\.?/, '');
  if (body === xml) return xml;

  let m = /^DatiBeniServizi\.DettaglioLinee\[(\d+)\](?:\.(\w+))?/.exec(body);
  if (m) return m[2] && RIGA[m[2]] ? `righe[${m[1]}].${RIGA[m[2]]}` : `righe[${m[1]}]`;
  if (body.startsWith('DatiBeniServizi')) return 'righe';

  m = /^DatiGenerali\.DatiGeneraliDocumento\.(\w+)/.exec(body);
  if (m) return DOCUMENTO[m[1]!] ?? m[1]!;

  m = /^DatiGenerali\.(\w+)\[\d+\](?:\.(\w+))?/.exec(body);
  if (m && CORRELATI[m[1]!]) {
    const base = CORRELATI[m[1]!]!;
    return m[2] && CAMPO_CORRELATO[m[2]] ? `${base}.${CAMPO_CORRELATO[m[2]]}` : base;
  }

  m = /^DatiPagamento\[\d+\](?:\.DettaglioPagamento\[(\d+)\](?:\.(\w+))?)?/.exec(body);
  if (m) {
    const campo = m[2] ? DETTAGLIO_PAGAMENTO[m[2]] : undefined;
    return campo ? `pagamento.${campo}` : 'pagamento';
  }

  return xml;
}

/** Converte gli errori del validatore in errori sull'input semplice, senza duplicati. */
export function traduciErrori(fields: FieldError[]): ErroreFattura[] {
  const visti = new Set<string>();
  const out: ErroreFattura[] = [];
  for (const f of fields) {
    const campo = campoSemplice(f.field);
    const chiave = `${campo}|${f.code}|${f.message}`;
    if (visti.has(chiave)) continue;
    visti.add(chiave);
    out.push({ campo, messaggio: f.message, codice: f.code, campoXml: f.field });
  }
  // Il riepilogo IVA è calcolato dalle righe: se lo stesso errore è già segnalato
  // su una riga precisa, la copia sul riepilogo è solo rumore.
  const suRighe = new Set(out.filter(e => e.campo.startsWith('righe[')).map(e => e.messaggio));
  return out.filter(e => !(e.campo === 'righe' && e.campoXml?.includes('DatiRiepilogo') && suRighe.has(e.messaggio)));
}
