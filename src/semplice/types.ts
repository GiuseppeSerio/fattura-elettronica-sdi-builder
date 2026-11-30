import type {
  RegimeFiscale,
  TipoDocumento,
  NaturaIVA,
  TipoCassa,
  TipoRitenuta,
  CausalePagamento,
  ModalitaPagamento,
} from '../enums.js';
import type { FatturaElettronica } from '../types/index.js';

// ---- Soggetti --------------------------------------------------------------

export interface IndirizzoSemplice {
  via: string;
  civico?: string;
  /** Obbligatorio in Italia; per l'estero, se omesso, viene usato "00000". */
  cap?: string;
  comune: string;
  /** Sigla di 2 lettere, obbligatoria in Italia (es. "MI"). */
  provincia?: string;
  /** Codice ISO di 2 lettere. Default "IT". */
  nazione?: string;
}

/** Ragione sociale (`denominazione`) oppure persona fisica (`nome` + `cognome`). */
interface Anagrafe {
  denominazione?: string;
  nome?: string;
  cognome?: string;
  codiceFiscale?: string;
}

export interface Fornitore extends Anagrafe {
  /** Partita IVA (per l'Italia 11 cifre, senza prefisso "IT"). */
  piva: string;
  /** Paese della partita IVA. Default "IT". */
  paese?: string;
  /** Default "RF01" (regime ordinario). Con "RF19" o "RF21" (forfetari) le righe senza `iva` diventano N2.2. */
  regimeFiscale?: RegimeFiscale;
  indirizzo: IndirizzoSemplice;
  rea?: {
    ufficio: string;
    numero: string;
    capitaleSociale?: number;
    /** true = socio unico, false = più soci. Omesso se non applicabile. */
    socioUnico?: boolean;
    /** Default false. */
    inLiquidazione?: boolean;
  };
  contatti?: { telefono?: string; email?: string };
}

export interface Cliente extends Anagrafe {
  /** Partita IVA. Omettila per un privato (serve allora il codice fiscale). */
  piva?: string;
  /** Paese del cliente. Default "IT" (o `indirizzo.nazione` se indicata). */
  paese?: string;
  indirizzo: IndirizzoSemplice;
  /**
   * Codice SDI (7 caratteri) o codice ufficio PA (6 caratteri: la fattura diventa FPA12).
   * Se omesso: "0000000" per clienti italiani, "2R4GTO8" per San Marino, "XXXXXXX" per gli altri clienti esteri.
   */
  codiceDestinatario?: string;
  /** PEC del destinatario, se non ha un codice SDI. */
  pec?: string;
}

// ---- Righe e importi -------------------------------------------------------

export interface Riga {
  descrizione: string;
  /** Default 1. */
  quantita?: number;
  unitaMisura?: string;
  /** Prezzo unitario, IVA esclusa. */
  prezzo: number;
  /**
   * Aliquota IVA in percentuale (22, 10, 5, 4, 0).
   * Obbligatoria, salvo per i regimi forfetari (RF19, RF21): lì default 0 con natura N2.2.
   */
  iva?: number;
  /** Obbligatoria quando `iva` è 0 (es. "N2.2", "N4", "N6.7"). */
  natura?: NaturaIVA;
  /** Norma che giustifica l'operazione senza IVA. */
  riferimentoNormativo?: string;
  /** Sconto in percentuale sulla riga. */
  sconto?: number;
  /** Codice articolo interno. */
  codice?: string;
  /** Se la riga è soggetta a ritenuta. Default: true quando la fattura ha una `ritenuta`. */
  soggettaRitenuta?: boolean;
  /** Se la riga concorre alla base della cassa previdenziale. Default: true, false per natura N1 (spese anticipate art. 15). */
  soggettaCassa?: boolean;
  dataInizio?: string;
  dataFine?: string;
}

export interface Ritenuta {
  /** Percentuale, es. 20. */
  percentuale: number;
  /** Default: "RT01" (persone fisiche) se il fornitore è una persona fisica, altrimenti "RT02" (persone giuridiche). */
  tipo?: TipoRitenuta;
  /** Causale del modello 770. Default "A" (lavoro autonomo abituale). */
  causale?: CausalePagamento;
}

export interface Cassa {
  /** Es. "TC22" (rivalsa INPS), "TC04" (Cassa ingegneri/architetti). */
  tipo: TipoCassa;
  /** Percentuale del contributo, es. 4. */
  percentuale: number;
  /** Aliquota IVA del contributo. Default: l'aliquota delle righe, se è una sola. */
  iva?: number;
  natura?: NaturaIVA;
  /** Se il contributo è soggetto a ritenuta. Default: true per TC22 (rivalsa INPS), false per le altre casse. */
  soggettaRitenuta?: boolean;
}

export type ModalitaSemplice =
  | 'contanti' | 'assegno' | 'assegno circolare' | 'bonifico' | 'carta' | 'rid'
  | 'riba' | 'mav' | 'bollettino postale' | 'sdd' | 'pagopa'
  | ModalitaPagamento;

export interface Pagamento {
  /** Default "bonifico". Accetta anche i codici MPxx. */
  modalita?: ModalitaSemplice;
  iban?: string;
  /** Data di scadenza YYYY-MM-DD (pagamento unico). */
  scadenza?: string;
  /** Pagamento a rate: ogni rata con scadenza e importo. */
  rate?: { scadenza: string; importo: number }[];
  istituto?: string;
  beneficiario?: string;
}

export interface Riferimento {
  numero: string;
  data?: string;
  /** Codice Identificativo Gara (fatture PA). */
  cig?: string;
  /** Codice Unico di Progetto (fatture PA). */
  cup?: string;
}

export type TipoSemplice =
  | 'fattura' | 'acconto' | 'nota di credito' | 'nota di debito' | 'parcella' | 'differita'
  | TipoDocumento;

// ---- Fattura ---------------------------------------------------------------

export interface FatturaSemplice {
  fornitore: Fornitore;
  cliente: Cliente;
  /** Numero della fattura: deve contenere almeno una cifra. */
  numero: string;
  /** YYYY-MM-DD. Default: oggi. */
  data?: string;
  /** Default "fattura" (TD01). Accetta anche i codici TDxx. */
  tipo?: TipoSemplice;
  righe: Riga[];
  causale?: string | string[];
  ritenuta?: Ritenuta;
  cassa?: Cassa;
  /** Imposta di bollo virtuale da 2 €. */
  bollo?: boolean;
  pagamento?: Pagamento;
  /** "split" = scissione dei pagamenti (tipico verso la PA). */
  esigibilitaIva?: 'immediata' | 'differita' | 'split';
  ordine?: Riferimento;
  contratto?: Riferimento;
  convenzione?: Riferimento;
  /** Fattura a cui si riferisce una nota di credito/debito. */
  fatturaCollegata?: { numero: string; data?: string };
  ddt?: { numero: string; data: string }[];
  divisa?: string;
  /** Default: derivato dal numero. Max 10 caratteri alfanumerici. */
  progressivoInvio?: string;
  /** Se un intermediario trasmette per conto del fornitore. Default: il fornitore stesso. */
  trasmittente?: { paese?: string; codice: string };
}

// ---- Esito -----------------------------------------------------------------

export interface Totali {
  /** Somma degli imponibili (righe + cassa). */
  imponibile: number;
  iva: number;
  /** Imponibile + IVA (ImportoTotaleDocumento). */
  totale: number;
  ritenuta: number;
  /** Importo che il cliente deve pagare: totale − ritenuta (− IVA in split payment). */
  daPagare: number;
}

export interface ErroreFattura {
  /** Campo dell'input semplice, es. "righe[1].iva" o "cliente.codiceDestinatario". */
  campo: string;
  messaggio: string;
  codice: string;
  /** Percorso nel tracciato FatturaPA, per chi conosce l'XML. */
  campoXml?: string;
}

export interface OpzioniCreazione {
  /** XML indentato e leggibile. Default false. */
  leggibile?: boolean;
}

export type EsitoFattura =
  | {
      ok: true;
      xml: string;
      /** Nome file nel formato SDI: IT01234567890_XXXXX.xml */
      nomeFile: string;
      totali: Totali;
      /** Segnalazioni non bloccanti (es. possibile bollo dovuto). */
      avvisi: string[];
      /** La fattura completa nel formato FatturaPA, per salvarla o modificarla. */
      fattura: FatturaElettronica;
    }
  | { ok: false; errori: ErroreFattura[]; avvisi: string[] };
