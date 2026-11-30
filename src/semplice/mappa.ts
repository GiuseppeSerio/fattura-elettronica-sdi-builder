import type {
  FatturaElettronica,
  CedentePrestatore,
  CessionarioCommittente,
  DettaglioLinee,
  DatiRiepilogo,
  DatiCassaPrevidenziale,
  DatiRitenuta,
  DatiPagamento,
  DatiDocumentoCorrelato,
  Indirizzo,
} from '../types/index.js';
import type { TipoDocumento, ModalitaPagamento, EsigibilitaIVA, NaturaIVA } from '../enums.js';
import { TIPO_DOCUMENTO, TIPO_DOCUMENTO_NON_ORDINARIO, MODALITA_PAGAMENTO } from '../enums.js';
import { roundHalfUp, calcolaImposta } from '../utils/round.js';
import { today } from '../defaults/documento.defaults.js';
import type {
  FatturaSemplice, IndirizzoSemplice, ModalitaSemplice, TipoSemplice, Riferimento, Totali, ErroreFattura,
} from './types.js';

const TIPI: Record<string, TipoDocumento> = {
  'fattura': 'TD01',
  'acconto': 'TD02',
  'nota di credito': 'TD04',
  'nota di debito': 'TD05',
  'parcella': 'TD06',
  'differita': 'TD24',
};

const MODALITA: Record<string, ModalitaPagamento> = {
  'contanti': 'MP01',
  'assegno': 'MP02',
  'assegno circolare': 'MP03',
  'bonifico': 'MP05',
  'carta': 'MP08',
  'rid': 'MP09',
  'riba': 'MP12',
  'mav': 'MP13',
  'bollettino postale': 'MP18',
  'sdd': 'MP19',
  'pagopa': 'MP23',
};

const ESIGIBILITA: Record<string, EsigibilitaIVA> = { immediata: 'I', differita: 'D', split: 'S' };

/**
 * Regimi forfetari: le righe senza aliquota diventano N2.2 con il riferimento normativo.
 * - RF19: persone fisiche. Dal 1° gennaio 2027 la disciplina passa dall'art. 1, commi
 *   54-89, L. 190/2014 agli artt. 232-243 del nuovo TUIR (D.Lgs. 117/2026): il riferimento
 *   dipende quindi dalla data della fattura.
 * - RF21: ODV e APS (art. 86 D.Lgs. 117/2017, Codice del Terzo settore). Sono esonerate
 *   dall'emissione, ma se emettono fattura indicano N2.2 (circolare AdE 1/E/2026).
 * I testi stanno nei 100 caratteri di RiferimentoNormativo (String100LatinType).
 */
const FORFETARI = new Set(['RF19', 'RF21']);

/** Data da cui si applica il nuovo testo unico delle imposte sui redditi (D.Lgs. 117/2026). */
export const DATA_NUOVO_TUIR = '2027-01-01';

export function riferimentoForfetario(regime: string | undefined, data: string): string | undefined {
  if (regime === 'RF21') return 'Art. 86 D.Lgs. 117/2017 - Regime forfetario enti del Terzo settore';
  if (regime !== 'RF19') return undefined;
  return data >= DATA_NUOVO_TUIR
    ? 'Operazione effettuata ai sensi degli artt. 232-243 del D.Lgs. 117/2026 - Regime forfetario'
    : 'Operazione effettuata ai sensi dell\'art. 1, commi 54-89, L. 190/2014 - Regime forfettario';
}

/** Codice destinatario dell'Ufficio Tributario di San Marino per le fatture verso operatori sammarinesi. */
export const CODICE_SAN_MARINO = '2R4GTO8';

/**
 * Una riga concorre alla base della cassa previdenziale salvo indicazione contraria.
 * Le spese anticipate escluse dalla base IVA (natura N1, art. 15) non ne fanno parte.
 */
function soggettaCassa(r: { soggettaCassa?: boolean; natura?: string }): boolean {
  return r.soggettaCassa ?? r.natura !== 'N1';
}

/** Soglia oltre la quale, su importi senza IVA, è di norma dovuto il bollo. */
const SOGLIA_BOLLO = 77.47;

export interface Mappatura {
  fattura: FatturaElettronica;
  totali: Totali;
  avvisi: string[];
  progressivo: string;
}

// ---- Normalizzazioni (solo forma, mai il contenuto) -------------------------

const compatta = (s: string): string => s.replace(/\s+/g, '').toUpperCase();

function normalizzaPiva(piva: string, paese: string): string {
  const p = compatta(piva);
  // "IT01234567890" con paese IT → "01234567890"
  return paese === 'IT' && /^IT\d{11}$/.test(p) ? p.slice(2) : p;
}

function indirizzo(i: IndirizzoSemplice, nazioneDefault: string): Indirizzo {
  const nazione = (i.nazione ?? nazioneDefault).toUpperCase();
  return {
    Indirizzo: i.via,
    ...(i.civico ? { NumeroCivico: i.civico } : {}),
    CAP: i.cap?.trim() || (nazione !== 'IT' ? '00000' : ''),
    Comune: i.comune,
    ...(i.provincia ? { Provincia: i.provincia.toUpperCase() } : {}),
    Nazione: nazione,
  };
}

function anagrafica(a: { denominazione?: string; nome?: string; cognome?: string }): { Denominazione?: string; Nome?: string; Cognome?: string } {
  if (a.denominazione) return { Denominazione: a.denominazione };
  return { ...(a.nome ? { Nome: a.nome } : {}), ...(a.cognome ? { Cognome: a.cognome } : {}) };
}

function riferimento(r: Riferimento): DatiDocumentoCorrelato {
  return {
    IdDocumento: r.numero,
    ...(r.data ? { Data: r.data } : {}),
    ...(r.cup ? { CodiceCUP: r.cup } : {}),
    ...(r.cig ? { CodiceCIG: r.cig } : {}),
  };
}

function tipoDocumento(t: TipoSemplice | undefined): TipoDocumento | undefined {
  if (t === undefined) return 'TD01';
  if ((TIPO_DOCUMENTO as readonly string[]).includes(t)) return t as TipoDocumento;
  return TIPI[t.toLowerCase()];
}

function modalita(m: ModalitaSemplice | undefined): ModalitaPagamento | undefined {
  if (m === undefined) return 'MP05';
  if ((MODALITA_PAGAMENTO as readonly string[]).includes(m)) return m as ModalitaPagamento;
  return MODALITA[m.toLowerCase()];
}

/** FNV-1a a 32 bit: hash stabile e veloce per distinguere i sezionali. */
function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Codice progressivo di 5 caratteri [0-9A-Z] per nome file e ProgressivoInvio,
 * derivato in modo deterministico (stessa fattura → stesso nome file) da:
 * - anno della fattura (ciclo di 10 anni)
 * - sezionale: le lettere del numero ("FT-2026-001" → "FT"), in 60 gruppi
 * - ultimo gruppo di cifre del numero (fino a 99.999 per anno e sezionale)
 *
 * valore = ((anno mod 10) × 60 + sezionale) × 100.000 + n  →  max 59.999.999 < 36^5
 *
 * Due fatture dello stesso anno e numero ma di sezionali diversi collidono solo se
 * i sezionali cadono nello stesso gruppo (1 su 60): per una garanzia assoluta
 * passare `progressivoInvio` da un proprio contatore.
 */
export function progressivoDa(numero: string, data: string): string {
  const gruppi = numero.match(/\d+/g);
  const n = gruppi ? Number(gruppi[gruppi.length - 1]) % 100_000 : 0;
  const anno = Number(data.slice(0, 4)) || 0;
  const sezionale = fnv1a(numero.replace(/[^A-Za-z]/g, '').toUpperCase()) % 60;
  const valore = ((anno % 10) * 60 + sezionale) * 100_000 + n;
  return valore.toString(36).toUpperCase().padStart(5, '0');
}

// ---- Controllo dei tipi ----------------------------------------------------

type Tipo = 'testo' | 'numero' | 'booleano' | 'oggetto' | 'lista';

const NOMI_TIPO: Record<Tipo, string> = {
  testo: 'un testo', numero: 'un numero', booleano: 'true o false', oggetto: 'un oggetto', lista: 'una lista',
};

function tipoRicevuto(v: unknown): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'una lista';
  if (v instanceof Date) return 'un oggetto Date';
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
  return { string: 'un testo', number: 'un numero', boolean: 'un booleano', object: 'un oggetto' }[typeof v as string] ?? typeof v;
}

function conforme(v: unknown, t: Tipo): boolean {
  switch (t) {
    case 'testo': return typeof v === 'string';
    case 'numero': return typeof v === 'number' && Number.isFinite(v);
    case 'booleano': return typeof v === 'boolean';
    case 'oggetto': return v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date);
    case 'lista': return Array.isArray(v);
  }
}

/** Schema dei campi facoltativi di ogni sezione: nome → tipo atteso. */
const SCHEMA_INDIRIZZO: Record<string, Tipo> = { via: 'testo', civico: 'testo', cap: 'testo', comune: 'testo', provincia: 'testo', nazione: 'testo' };
const SCHEMA_SOGGETTO: Record<string, Tipo> = {
  piva: 'testo', paese: 'testo', denominazione: 'testo', nome: 'testo', cognome: 'testo', codiceFiscale: 'testo',
  regimeFiscale: 'testo', codiceDestinatario: 'testo', pec: 'testo', indirizzo: 'oggetto', rea: 'oggetto', contatti: 'oggetto',
};
const SCHEMA_RIGA: Record<string, Tipo> = {
  descrizione: 'testo', quantita: 'numero', unitaMisura: 'testo', prezzo: 'numero', iva: 'numero', natura: 'testo',
  riferimentoNormativo: 'testo', sconto: 'numero', codice: 'testo', soggettaRitenuta: 'booleano', soggettaCassa: 'booleano',
  dataInizio: 'testo', dataFine: 'testo',
};
const SCHEMA_FATTURA: Record<string, Tipo> = {
  fornitore: 'oggetto', cliente: 'oggetto', numero: 'testo', data: 'testo', tipo: 'testo', righe: 'lista',
  ritenuta: 'oggetto', cassa: 'oggetto', bollo: 'booleano', pagamento: 'oggetto', esigibilitaIva: 'testo',
  ordine: 'oggetto', contratto: 'oggetto', convenzione: 'oggetto', fatturaCollegata: 'oggetto', ddt: 'lista',
  divisa: 'testo', progressivoInvio: 'testo', trasmittente: 'oggetto',
};
const SCHEMA_RIFERIMENTO: Record<string, Tipo> = { numero: 'testo', data: 'testo', cig: 'testo', cup: 'testo' };
const SOTTO: Record<string, Record<string, Tipo>> = {
  ritenuta: { percentuale: 'numero', tipo: 'testo', causale: 'testo' },
  cassa: { tipo: 'testo', percentuale: 'numero', iva: 'numero', natura: 'testo', soggettaRitenuta: 'booleano' },
  pagamento: { modalita: 'testo', iban: 'testo', scadenza: 'testo', rate: 'lista', istituto: 'testo', beneficiario: 'testo' },
  ordine: SCHEMA_RIFERIMENTO, contratto: SCHEMA_RIFERIMENTO, convenzione: SCHEMA_RIFERIMENTO,
  fatturaCollegata: { numero: 'testo', data: 'testo' },
  trasmittente: { paese: 'testo', codice: 'testo' },
};

function controllaTipi(oggetto: Record<string, unknown>, schema: Record<string, Tipo>, prefisso: string, errori: ErroreFattura[]): void {
  for (const [campo, tipo] of Object.entries(schema)) {
    const v = oggetto[campo];
    if (v === undefined) continue;
    if (!conforme(v, tipo)) {
      const percorso = prefisso ? `${prefisso}.${campo}` : campo;
      let suggerimento = '';
      if (tipo === 'numero' && typeof v === 'string') {
        suggerimento = /^-?\d+,\d+$/.test(v.trim())
          ? ` — scrivi ${v.trim().replace(',', '.')} (numero, con il punto)`
          : /^-?\d+(\.\d+)?$/.test(v.trim()) ? ` — scrivi ${v.trim()} senza virgolette` : '';
      }
      if (tipo === 'testo' && typeof v === 'number') suggerimento = ` — scrivi '${v}' tra virgolette`;
      if (tipo === 'testo' && v instanceof Date) suggerimento = ' — usa una stringa YYYY-MM-DD';
      errori.push({ campo: percorso, messaggio: `Deve essere ${NOMI_TIPO[tipo]}, ricevuto ${tipoRicevuto(v)}${suggerimento}`, codice: 'INVALID_FORMAT' });
    }
  }
}

// ---- Controlli preliminari: ciò che impedisce di calcolare la fattura ------

export function controlliPreliminari(input: FatturaSemplice): ErroreFattura[] {
  const errori: ErroreFattura[] = [];
  const e = (campo: string, messaggio: string, codice = 'MISSING_REQUIRED_FIELD'): void => {
    errori.push({ campo, messaggio, codice });
  };

  if (!conforme(input, 'oggetto')) {
    e('', 'I dati della fattura sono obbligatori e devono essere un oggetto');
    return errori;
  }

  // Tipi di ogni campo: un tipo sbagliato impedisce i calcoli, quindi ci fermiamo qui
  const rec = input as unknown as Record<string, unknown>;
  controllaTipi(rec, SCHEMA_FATTURA, '', errori);
  for (const soggetto of ['fornitore', 'cliente']) {
    const sog = rec[soggetto];
    if (!conforme(sog, 'oggetto')) continue;
    controllaTipi(sog as Record<string, unknown>, SCHEMA_SOGGETTO, soggetto, errori);
    const ind = (sog as Record<string, unknown>)['indirizzo'];
    if (conforme(ind, 'oggetto')) controllaTipi(ind as Record<string, unknown>, SCHEMA_INDIRIZZO, `${soggetto}.indirizzo`, errori);
  }
  for (const [sezione, schema] of Object.entries(SOTTO)) {
    const v = rec[sezione];
    if (conforme(v, 'oggetto')) controllaTipi(v as Record<string, unknown>, schema, sezione, errori);
  }
  if (Array.isArray(rec['righe'])) {
    (rec['righe'] as unknown[]).forEach((r, i) => {
      if (conforme(r, 'oggetto')) controllaTipi(r as Record<string, unknown>, SCHEMA_RIGA, `righe[${i}]`, errori);
    });
  }
  const rate = conforme(rec['pagamento'], 'oggetto') ? (rec['pagamento'] as Record<string, unknown>)['rate'] : undefined;
  if (Array.isArray(rate)) {
    rate.forEach((r, i) => {
      if (!conforme(r, 'oggetto')) errori.push({ campo: `pagamento.rate[${i}]`, messaggio: 'Ogni rata deve essere un oggetto { scadenza, importo }', codice: 'INVALID_VALUE' });
      else controllaTipi(r as Record<string, unknown>, { scadenza: 'testo', importo: 'numero' }, `pagamento.rate[${i}]`, errori);
    });
  }
  if (Array.isArray(rec['ddt'])) {
    (rec['ddt'] as unknown[]).forEach((d, i) => {
      if (!conforme(d, 'oggetto')) errori.push({ campo: `ddt[${i}]`, messaggio: 'Ogni DDT deve essere un oggetto { numero, data }', codice: 'INVALID_VALUE' });
      else controllaTipi(d as Record<string, unknown>, { numero: 'testo', data: 'testo' }, `ddt[${i}]`, errori);
    });
  }
  const causale = rec['causale'];
  if (causale !== undefined && !(typeof causale === 'string' || (Array.isArray(causale) && causale.every(c => typeof c === 'string')))) {
    e('causale', 'Deve essere un testo o una lista di testi', 'INVALID_FORMAT');
  }
  if (errori.length) return errori;
  if (!input.fornitore) e('fornitore', 'Campo obbligatorio');
  else {
    if (!input.fornitore.piva) e('fornitore.piva', 'Campo obbligatorio');
    if (!input.fornitore.indirizzo) e('fornitore.indirizzo', 'Campo obbligatorio');
  }
  if (!input.cliente) e('cliente', 'Campo obbligatorio');
  else if (!input.cliente.indirizzo) e('cliente.indirizzo', 'Campo obbligatorio');
  if (!input.numero) e('numero', 'Campo obbligatorio');
  if (input.ritenuta && input.ritenuta.percentuale === undefined) e('ritenuta.percentuale', 'Campo obbligatorio (es. 20)');
  if (input.cassa) {
    if (input.cassa.tipo === undefined) e('cassa.tipo', 'Campo obbligatorio (es. "TC22")');
    if (input.cassa.percentuale === undefined) e('cassa.percentuale', 'Campo obbligatorio (es. 4)');
  }
  input.pagamento?.rate?.forEach((r, i) => {
    if (r.importo === undefined) e(`pagamento.rate[${i}].importo`, 'Campo obbligatorio');
    if (r.scadenza === undefined) e(`pagamento.rate[${i}].scadenza`, 'Campo obbligatorio');
  });

  if (input.tipo !== undefined && !tipoDocumento(input.tipo)) {
    const motivo = TIPO_DOCUMENTO_NON_ORDINARIO[input.tipo];
    e('tipo', motivo
      ? `${input.tipo} è il codice della ${motivo}: non è ammesso nella fattura ordinaria`
      : `Tipo documento non riconosciuto: "${input.tipo}". Usa ${Object.keys(TIPI).map(k => `"${k}"`).join(', ')} oppure un codice TD01–TD06 / TD16–TD29`, 'INVALID_VALUE');
  }
  if (input.pagamento && !modalita(input.pagamento.modalita)) {
    e('pagamento.modalita', `Modalità non riconosciuta: "${input.pagamento.modalita}". Usa ${Object.keys(MODALITA).map(k => `"${k}"`).join(', ')} oppure un codice MP01–MP23`, 'INVALID_VALUE');
  }
  if (input.esigibilitaIva !== undefined && !ESIGIBILITA[input.esigibilitaIva]) {
    e('esigibilitaIva', 'Valori ammessi: "immediata", "differita", "split"', 'INVALID_VALUE');
  }

  if (!Array.isArray(input.righe) || input.righe.length === 0) {
    e('righe', 'Serve almeno una riga', 'EMPTY_COLLECTION');
    return errori;
  }

  const forfettario = FORFETARI.has(input.fornitore?.regimeFiscale ?? '');
  input.righe.forEach((r, i) => {
    if (!r || typeof r !== 'object') { e(`righe[${i}]`, 'Riga non valida', 'INVALID_VALUE'); return; }
    if (typeof r.prezzo !== 'number' || !Number.isFinite(r.prezzo)) e(`righe[${i}].prezzo`, 'Deve essere un numero');
    if (r.quantita !== undefined && (typeof r.quantita !== 'number' || !Number.isFinite(r.quantita))) e(`righe[${i}].quantita`, 'Deve essere un numero', 'INVALID_VALUE');
    if (r.iva === undefined && !forfettario) e(`righe[${i}].iva`, 'Indica l\'aliquota IVA (es. 22); per operazioni senza IVA usa 0 con la natura');
    else if (r.iva !== undefined && (typeof r.iva !== 'number' || !Number.isFinite(r.iva))) e(`righe[${i}].iva`, 'Deve essere un numero', 'INVALID_VALUE');
  });

  if (input.cassa && input.cassa.iva === undefined) {
    const aliquote = new Set(input.righe.filter(r => r && soggettaCassa(r)).map(r => r.iva ?? (forfettario ? 0 : undefined)));
    if (aliquote.size > 1) {
      e('cassa.iva', 'Le righe hanno aliquote diverse: indica l\'aliquota IVA del contributo cassa');
    }
  }
  if (input.pagamento?.rate && input.pagamento.scadenza) {
    e('pagamento', 'Indica la scadenza oppure le rate, non entrambe', 'INVALID_VALUE');
  }

  return errori;
}

// ---- Mappatura -------------------------------------------------------------

export function mappa(input: FatturaSemplice): Mappatura {
  const avvisi: string[] = [];
  const f = input.fornitore;
  const c = input.cliente;
  const forfettario = FORFETARI.has(f.regimeFiscale ?? '');

  const paeseFornitore = (f.paese ?? 'IT').toUpperCase();
  const paeseCliente = (c.paese ?? c.indirizzo.nazione ?? 'IT').toUpperCase();
  const data = input.data ?? today();
  const tipo = tipoDocumento(input.tipo)!;
  const esigibilita = input.esigibilitaIva ? ESIGIBILITA[input.esigibilitaIva] : undefined;

  // --- Soggetti
  const pivaFornitore = normalizzaPiva(f.piva, paeseFornitore);
  const cedente: CedentePrestatore = {
    DatiAnagrafici: {
      IdFiscaleIVA: { IdPaese: paeseFornitore, IdCodice: pivaFornitore },
      ...(f.codiceFiscale ? { CodiceFiscale: compatta(f.codiceFiscale) } : {}),
      Anagrafica: anagrafica(f),
      RegimeFiscale: f.regimeFiscale ?? 'RF01',
    },
    Sede: indirizzo(f.indirizzo, paeseFornitore),
    ...(f.rea ? {
      IscrizioneREA: {
        Ufficio: f.rea.ufficio.toUpperCase(),
        NumeroREA: f.rea.numero,
        ...(f.rea.capitaleSociale !== undefined ? { CapitaleSociale: f.rea.capitaleSociale } : {}),
        ...(f.rea.socioUnico !== undefined ? { SocioUnico: f.rea.socioUnico ? 'SU' as const : 'SM' as const } : {}),
        StatoLiquidazione: f.rea.inLiquidazione ? 'LS' as const : 'LN' as const,
      },
    } : {}),
    ...(f.contatti ? { Contatti: { ...(f.contatti.telefono ? { Telefono: f.contatti.telefono } : {}), ...(f.contatti.email ? { Email: f.contatti.email } : {}) } } : {}),
  };

  const estero = paeseCliente !== 'IT';
  const cessionario: CessionarioCommittente = {
    DatiAnagrafici: {
      ...(c.piva
        ? { IdFiscaleIVA: { IdPaese: paeseCliente, IdCodice: normalizzaPiva(c.piva, paeseCliente) } }
        : estero && !c.codiceFiscale
          // Privato estero senza identificativo: placeholder SDI
          ? { IdFiscaleIVA: { IdPaese: paeseCliente, IdCodice: 'OO99999999999' } }
          : {}),
      ...(c.codiceFiscale ? { CodiceFiscale: compatta(c.codiceFiscale) } : {}),
      Anagrafica: anagrafica(c),
    },
    Sede: indirizzo(c.indirizzo, paeseCliente),
  };

  const codiceDestinatario = c.codiceDestinatario
    ? compatta(c.codiceDestinatario)
    : paeseCliente === 'SM' ? CODICE_SAN_MARINO : estero ? 'XXXXXXX' : '0000000';
  const formato = codiceDestinatario.length === 6 ? 'FPA12' as const : 'FPR12' as const;

  // --- Righe
  const conRitenuta = !!input.ritenuta;
  const linee: DettaglioLinee[] = input.righe.map((r, i) => {
    const aliquota = r.iva ?? 0;
    const natura: NaturaIVA | undefined = r.natura ?? (forfettario && r.iva === undefined ? 'N2.2' : undefined);
    let base = r.prezzo * (r.quantita ?? 1);
    if (r.sconto) base = base - base * r.sconto / 100;
    return {
      NumeroLinea: i + 1,
      ...(r.codice ? { CodiceArticolo: [{ CodiceTipo: 'INTERNO', CodiceValore: r.codice }] } : {}),
      Descrizione: r.descrizione,
      ...(r.quantita !== undefined ? { Quantita: r.quantita } : {}),
      ...(r.unitaMisura ? { UnitaMisura: r.unitaMisura } : {}),
      ...(r.dataInizio ? { DataInizioPeriodo: r.dataInizio } : {}),
      ...(r.dataFine ? { DataFinePeriodo: r.dataFine } : {}),
      PrezzoUnitario: r.prezzo,
      ...(r.sconto ? { ScontoMaggiorazione: [{ Tipo: 'SC' as const, Percentuale: r.sconto }] } : {}),
      PrezzoTotale: roundHalfUp(base),
      AliquotaIVA: aliquota,
      ...(conRitenuta && r.soggettaRitenuta !== false ? { Ritenuta: 'SI' as const } : {}),
      ...(natura ? { Natura: natura } : {}),
    };
  });

  // --- Cassa previdenziale
  let cassa: DatiCassaPrevidenziale | undefined;
  if (input.cassa) {
    const soggette = linee.filter((_, i) => soggettaCassa({ ...input.righe[i]!, natura: linee[i]!.Natura }));
    const imponibileCassa = roundHalfUp(soggette.reduce((s, l) => s + l.PrezzoTotale, 0));
    const aliquota = input.cassa.iva ?? soggette[0]?.AliquotaIVA ?? linee[0]!.AliquotaIVA;
    const natura = input.cassa.natura ?? (aliquota === 0 ? (soggette.find(l => l.AliquotaIVA === 0) ?? linee.find(l => l.AliquotaIVA === 0))?.Natura : undefined);
    const soggetta = input.cassa.soggettaRitenuta ?? input.cassa.tipo === 'TC22';
    cassa = {
      TipoCassa: input.cassa.tipo,
      AlCassa: input.cassa.percentuale,
      ImportoContributoCassa: roundHalfUp(imponibileCassa * input.cassa.percentuale / 100),
      ImponibileCassa: imponibileCassa,
      AliquotaIVA: aliquota,
      ...(conRitenuta && soggetta ? { Ritenuta: 'SI' as const } : {}),
      ...(natura ? { Natura: natura } : {}),
    };
  }

  // --- Riepilogo IVA per aliquota/natura
  const gruppi = new Map<string, { aliquota: number; natura?: NaturaIVA; imponibile: number; rif?: string }>();
  const aggiungi = (aliquota: number, natura: NaturaIVA | undefined, importo: number, rif?: string): void => {
    const k = `${aliquota.toFixed(2)}|${natura ?? ''}`;
    const g = gruppi.get(k) ?? { aliquota, ...(natura ? { natura } : {}), imponibile: 0 };
    g.imponibile += importo;
    if (!g.rif && rif) g.rif = rif;
    gruppi.set(k, g);
  };
  linee.forEach((l, i) => {
    const r = input.righe[i]!;
    const rif = r.riferimentoNormativo ?? (l.Natura === 'N2.2' && forfettario ? riferimentoForfetario(f.regimeFiscale, data) : undefined);
    aggiungi(l.AliquotaIVA, l.Natura, l.PrezzoTotale, rif);
  });
  if (cassa) aggiungi(cassa.AliquotaIVA, cassa.Natura, cassa.ImportoContributoCassa);

  const riepilogo: DatiRiepilogo[] = [...gruppi.values()].map(g => {
    const imponibile = roundHalfUp(g.imponibile);
    return {
      AliquotaIVA: g.aliquota,
      ...(g.natura ? { Natura: g.natura } : {}),
      ImponibileImporto: imponibile,
      Imposta: g.natura ? 0 : calcolaImposta(imponibile, g.aliquota),
      ...(esigibilita && !g.natura ? { EsigibilitaIVA: esigibilita } : {}),
      ...(g.rif ? { RiferimentoNormativo: g.rif } : {}),
    };
  });

  // --- Ritenuta
  let ritenuta: DatiRitenuta | undefined;
  if (input.ritenuta) {
    const baseRitenuta = linee.filter(l => l.Ritenuta === 'SI').reduce((s, l) => s + l.PrezzoTotale, 0)
      + (cassa?.Ritenuta === 'SI' ? cassa.ImportoContributoCassa : 0);
    const personaFisica = !f.denominazione && !!f.nome && !!f.cognome;
    ritenuta = {
      TipoRitenuta: input.ritenuta.tipo ?? (personaFisica ? 'RT01' : 'RT02'),
      ImportoRitenuta: roundHalfUp(baseRitenuta * input.ritenuta.percentuale / 100),
      AliquotaRitenuta: input.ritenuta.percentuale,
      CausalePagamento: input.ritenuta.causale ?? 'A',
    };
  }

  // --- Totali
  const imponibile = roundHalfUp(riepilogo.reduce((s, r) => s + r.ImponibileImporto, 0));
  const iva = roundHalfUp(riepilogo.reduce((s, r) => s + r.Imposta, 0));
  const totale = roundHalfUp(imponibile + iva);
  const importoRitenuta = ritenuta?.ImportoRitenuta ?? 0;
  const ivaSplit = esigibilita === 'S' ? iva : 0;
  const daPagare = roundHalfUp(totale - importoRitenuta - ivaSplit);
  const totali: Totali = { imponibile, iva, totale, ritenuta: importoRitenuta, daPagare };

  // --- Bollo
  if (!input.bollo) {
    const senzaIva = riepilogo
      .filter(r => r.Natura && !r.Natura.startsWith('N6') && r.Natura !== 'N7')
      .reduce((s, r) => s + r.ImponibileImporto, 0);
    if (senzaIva > SOGLIA_BOLLO) {
      avvisi.push(`Ci sono importi senza IVA per ${roundHalfUp(senzaIva)} € (oltre ${SOGLIA_BOLLO} €): verifica se è dovuta l'imposta di bollo da 2 €. Se sì, aggiungi bollo: true.`);
    }
  }

  // --- Pagamento
  let pagamento: DatiPagamento | undefined;
  if (input.pagamento) {
    const p = input.pagamento;
    const comune = {
      ModalitaPagamento: modalita(p.modalita)!,
      ...(p.beneficiario ? { Beneficiario: p.beneficiario } : {}),
      ...(p.istituto ? { IstitutoFinanziario: p.istituto } : {}),
      ...(p.iban ? { IBAN: compatta(p.iban) } : {}),
    };
    if (p.rate?.length) {
      pagamento = {
        CondizioniPagamento: 'TP01',
        DettaglioPagamento: p.rate.map(r => ({ ...comune, DataScadenzaPagamento: r.scadenza, ImportoPagamento: r.importo })),
      };
      const sommaRate = roundHalfUp(p.rate.reduce((s, r) => s + r.importo, 0));
      if (Math.abs(sommaRate - daPagare) > 0.01) {
        avvisi.push(`La somma delle rate (${sommaRate} €) è diversa dall'importo da pagare (${daPagare} €).`);
      }
    } else {
      pagamento = {
        CondizioniPagamento: 'TP02',
        DettaglioPagamento: [{ ...comune, ...(p.scadenza ? { DataScadenzaPagamento: p.scadenza } : {}), ImportoPagamento: daPagare }],
      };
    }
  }

  // --- Trasmissione
  const progressivo = input.progressivoInvio ?? progressivoDa(input.numero, data);
  const trasmittente = input.trasmittente
    ? { IdPaese: (input.trasmittente.paese ?? 'IT').toUpperCase(), IdCodice: compatta(input.trasmittente.codice) }
    : { IdPaese: paeseFornitore, IdCodice: pivaFornitore };

  const causali = input.causale === undefined ? undefined : Array.isArray(input.causale) ? input.causale : [input.causale];

  const fattura: FatturaElettronica = {
    FatturaElettronicaHeader: {
      DatiTrasmissione: {
        IdTrasmittente: trasmittente,
        ProgressivoInvio: progressivo,
        FormatoTrasmissione: formato,
        CodiceDestinatario: codiceDestinatario,
        ...(c.pec ? { PECDestinatario: c.pec } : {}),
      },
      CedentePrestatore: cedente,
      CessionarioCommittente: cessionario,
    },
    FatturaElettronicaBody: {
      DatiGenerali: {
        DatiGeneraliDocumento: {
          TipoDocumento: tipo,
          Divisa: (input.divisa ?? 'EUR').toUpperCase(),
          Data: data,
          Numero: input.numero,
          ...(ritenuta ? { DatiRitenuta: ritenuta } : {}),
          ...(input.bollo ? { DatiBollo: { BolloVirtuale: 'SI' as const, ImportoBollo: 2 } } : {}),
          ...(cassa ? { DatiCassaPrevidenziale: cassa } : {}),
          ImportoTotaleDocumento: totale,
          ...(causali ? { Causale: causali } : {}),
        },
        ...(input.ordine ? { DatiOrdineAcquisto: [riferimento(input.ordine)] } : {}),
        ...(input.contratto ? { DatiContratto: [riferimento(input.contratto)] } : {}),
        ...(input.convenzione ? { DatiConvenzione: [riferimento(input.convenzione)] } : {}),
        ...(input.fatturaCollegata ? { DatiFattureCollegate: [riferimento(input.fatturaCollegata)] } : {}),
        ...(input.ddt?.length ? { DatiDDT: input.ddt.map(d => ({ NumeroDDT: d.numero, DataDDT: d.data })) } : {}),
      },
      DatiBeniServizi: { DettaglioLinee: linee, DatiRiepilogo: riepilogo },
      ...(pagamento ? { DatiPagamento: [pagamento] } : {}),
    },
  };

  return { fattura, totali, avvisi, progressivo };
}
