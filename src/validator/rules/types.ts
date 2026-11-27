import type { FieldError } from '../../errors/index.js';

export type Rule<T> = (value: T, path: string) => FieldError[];

// ---- Presenza ---------------------------------------------------------------

/** Descrizione leggibile del tipo ricevuto, per i messaggi di errore. */
export function tipoDi(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Date) return 'Date';
  return typeof value;
}

/** true se il valore è un testo non vuoto (false per qualunque altro tipo). */
export function pieno(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

export function required(value: string | undefined | null, field: string): FieldError[] {
  if (value !== undefined && value !== null && typeof value !== 'string') {
    return [{ field, code: 'INVALID_FORMAT', message: `Deve essere un testo (ricevuto ${tipoDi(value)})` }];
  }
  if (!value || value.trim() === '') {
    return [{ field, code: 'MISSING_REQUIRED_FIELD', message: 'Campo obbligatorio' }];
  }
  return [];
}

// ---- Lunghezza --------------------------------------------------------------

export function maxLength(value: string | undefined, max: number, field: string): FieldError[] {
  if (!value || typeof value !== 'string') return [];
  if (value.length > max) {
    return [{
      field,
      code: 'EXCEEDS_MAX_LENGTH',
      message: `Lunghezza massima ${max} caratteri (ricevuti ${value.length})`,
    }];
  }
  return [];
}

export function exactLength(value: string | undefined, len: number, field: string): FieldError[] {
  if (!value || typeof value !== 'string') return [];
  if (value.length !== len) {
    return [{
      field,
      code: 'INVALID_LENGTH',
      message: `Lunghezza esatta richiesta: ${len} caratteri (ricevuti ${value.length})`,
    }];
  }
  return [];
}

export function minMaxLength(value: string | undefined, min: number, max: number, field: string): FieldError[] {
  if (!value || typeof value !== 'string') return [];
  if (value.length < min || value.length > max) {
    return [{
      field,
      code: 'INVALID_LENGTH',
      message: `Lunghezza richiesta tra ${min} e ${max} caratteri (ricevuti ${value.length})`,
    }];
  }
  return [];
}

// ---- Pattern / formato ------------------------------------------------------

export function pattern(
  value: string | undefined,
  regex: RegExp,
  field: string,
  message: string,
): FieldError[] {
  if (!value) return [];
  if (typeof value !== 'string') return [{ field, code: 'INVALID_FORMAT', message: `Deve essere un testo (ricevuto ${tipoDi(value)})` }];
  if (!regex.test(value)) {
    return [{ field, code: 'INVALID_FORMAT', message }];
  }
  return [];
}

export function dateFormat(value: string | undefined, field: string): FieldError[] {
  if (!value) return [];
  if (typeof value !== 'string') {
    return [{ field, code: 'INVALID_DATE_FORMAT', message: `La data deve essere un testo YYYY-MM-DD (ricevuto ${tipoDi(value)})` }];
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return [{ field, code: 'INVALID_DATE_FORMAT', message: 'Formato data non valido (atteso YYYY-MM-DD)' }];
  }
  // Validazione semantica: la data deve esistere nel calendario.
  // Il round-trip via toISOString cattura sia le date impossibili (Invalid Date)
  // sia quelle normalizzate silenziosamente (es. 2026-02-31 → 2026-03-03).
  const dt = new Date(value + 'T00:00:00Z');
  if (isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== value) {
    return [{ field, code: 'INVALID_DATE_FORMAT', message: `Data inesistente nel calendario: ${value}` }];
  }
  return [];
}

// ---- Regole riutilizzabili da XSD ------------------------------------------

/** ISO 3166-1 alpha-2: esattamente 2 lettere maiuscole */
export function paese(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^[A-Z]{2}$/, field, 'Codice nazione non valido (atteso ISO 3166-1 alpha-2, es. "IT")');
}

/** Partita IVA italiana: 11 cifre */
export function partitaIvaIT(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^\d{11}$/, field, 'Partita IVA italiana non valida (attese 11 cifre)');
}

/**
 * Codice fiscale italiano: 11 cifre (società) o 16 caratteri (persona fisica).
 * Nelle posizioni numeriche del CF a 16 caratteri sono ammesse anche le lettere
 * L M N P Q R S T U V, usate per i casi di omocodia.
 */
const CF_NUM = '[0-9LMNPQRSTUV]';
const CF_REGEX = new RegExp(`^([0-9]{11}|[A-Z]{6}${CF_NUM}{2}[A-Z]${CF_NUM}{2}[A-Z]${CF_NUM}{3}[A-Z])$`);

export function codiceFiscaleIT(value: string | undefined, field: string): FieldError[] {
  return pattern(
    value,
    CF_REGEX,
    field,
    'Codice fiscale non valido (attese 11 cifre o 16 caratteri maiuscoli nel formato del CF persona fisica)',
  );
}

/** CAP italiano: esattamente 5 cifre */
export function cap(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^\d{5}$/, field, 'CAP non valido (attese 5 cifre)');
}

/** Sigla provincia italiana: esattamente 2 lettere maiuscole */
export function provincia(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^[A-Z]{2}$/, field, 'Provincia non valida (attese 2 lettere maiuscole, es. "RM")');
}

/** Cifra di controllo ISO 13616 (mod 97): rileva errori di battitura nell'IBAN. */
function ibanChecksumOk(iban: string): boolean {
  const riordinato = iban.slice(4) + iban.slice(0, 4);
  let resto = 0;
  for (const ch of riordinato) {
    const cifre = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of cifre) resto = (resto * 10 + Number(d)) % 97;
  }
  return resto === 1;
}

/** IBAN: IBANType dell'XSD (2 lettere + 2 cifre + 11-30 alfanumerici) e cifra di controllo. */
export function iban(value: string | undefined, field: string): FieldError[] {
  const formato = pattern(value, /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/, field, 'IBAN non valido (formato atteso: 2 lettere, 2 cifre e da 11 a 30 caratteri, es. IT60X0542811101000000123456)');
  if (formato.length || !value) return formato;
  if (!ibanChecksumOk(value)) {
    return [{ field, code: 'INVALID_VALUE', message: 'IBAN non valido: la cifra di controllo non corrisponde, probabile errore di battitura' }];
  }
  return [];
}

/**
 * AliquotaIVA: percentuale tra 0 e 100. Un valore tra 0 e 1 (es. 0.22) indica quasi
 * sempre l'aliquota scritta come frazione invece che in percentuale (SDI 00424).
 */
export function aliquotaIva(value: number | undefined, field: string): FieldError[] {
  if (typeof value !== 'number' || !Number.isFinite(value)) return [];
  if (value > 100) return [{ field, code: 'INVALID_VALUE', message: `AliquotaIVA oltre 100% (ricevuto ${value})` }];
  if (value > 0 && value < 1) {
    return [{ field, code: 'INVALID_VALUE', message: `AliquotaIVA va indicata in percentuale, es. 22 e non 0.22 (ricevuto ${value}, SDI 00424)` }];
  }
  return [];
}

/** BIC/SWIFT: 8 o 11 caratteri alfanumerici */
export function bic(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^[A-Z0-9]{8}([A-Z0-9]{3})?$/, field, 'BIC/SWIFT non valido (attesi 8 o 11 caratteri)');
}

// ---- Valori numerici --------------------------------------------------------

/** Valore deve essere > 0 */
export function positiveNumber(value: number | undefined, field: string): FieldError[] {
  if (value === undefined) return [];
  if (value <= 0) {
    return [{ field, code: 'INVALID_VALUE', message: `Il valore deve essere maggiore di 0 (ricevuto ${value})` }];
  }
  return [];
}

/** Valore deve essere >= 0 */
export function nonNegativeNumber(value: number | undefined, field: string): FieldError[] {
  if (value === undefined) return [];
  if (value < 0) {
    return [{ field, code: 'INVALID_VALUE', message: `Il valore deve essere >= 0 (ricevuto ${value})` }];
  }
  return [];
}

/** Percentuale deve essere compresa tra 0 e 100 */
export function percentuale(value: number | undefined, field: string): FieldError[] {
  if (value === undefined) return [];
  if (value < 0 || value > 100) {
    return [{ field, code: 'INVALID_VALUE', message: `La percentuale deve essere tra 0 e 100 (ricevuto ${value})` }];
  }
  return [];
}

/**
 * Valida un campo numerico decimale FatturaPA.
 * Controlla sia le cifre decimali sia la lunghezza totale del valore
 * come verrebbe serializzato in XML (almeno 2 cifre decimali, separatore ".").
 */
export interface NumericOptions {
  /** Cifre intere massime ammesse dal tipo XSD (Amount: 11, Quantita: 12, Rate: 3). Default 11. */
  maxInteger?: number;
  /** Il tipo XSD ammette il segno meno (Amount sì, Rate e Quantita no). Default true. */
  allowNegative?: boolean;
}

/** RateType dell'XSD: [0-9]{1,3}\.[0-9]{2} */
export const RATE: NumericOptions = { maxInteger: 3, allowNegative: false };
/** QuantitaType dell'XSD: [0-9]{1,12}\.[0-9]{2,8} */
export const QUANTITA: NumericOptions = { maxInteger: 12, allowNegative: false };

export function numericField(
  value: number | undefined,
  maxChars: number,
  maxDecimals: number,
  field: string,
  options: NumericOptions = {},
): FieldError[] {
  if (value === undefined || value === null) return [];
  const errors: FieldError[] = [];

  if (typeof value !== 'number') {
    const hint = typeof value === 'string' && /^-?\d+,\d+$/.test(value) ? ' — usa il punto come separatore decimale, es. 100.50' : '';
    return [{ field, code: 'INVALID_FORMAT', message: `Deve essere un numero (ricevuto ${tipoDi(value)}${typeof value === 'string' ? ` "${value}"` : ''})${hint}` }];
  }

  if (!Number.isFinite(value)) {
    return [{ field, code: 'INVALID_VALUE', message: 'Valore numerico non valido (NaN o Infinity non ammessi)' }];
  }

  // Arrotonda a maxDecimals per filtrare il "rumore" floating-point (es. 0.1+0.2 = 0.30000000000000004).
  // Confrontiamo l'errore relativo: se è dell'ordine dell'epsilon macchina, è rumore; altrimenti
  // il valore ha davvero più decimali del consentito.
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(value * factor) / factor;
  const diff = Math.abs(value - rounded);
  const relativeNoise = Math.abs(value) * 1e-12 + 1e-12;
  if (diff > relativeNoise) {
    errors.push({ field, code: 'INVALID_FORMAT', message: `Massimo ${maxDecimals} cifre decimali` });
  }

  // Per il check di lunghezza XML, usiamo il valore arrotondato (è quello che il builder
  // serializza con .toFixed(N)).
  // String() userebbe la notazione esponenziale per valori grandi o piccolissimi
  // ("1e+21", "1e-7"): calcoliamo cifre intere e decimali in modo esplicito.
  const abs = Math.abs(rounded);
  const intLen = abs >= 1e21 ? Math.floor(Math.log10(abs)) + 1 : Math.trunc(abs).toFixed(0).length;
  const fixed = abs >= 1e21 ? '' : abs.toFixed(maxDecimals).replace(/0+$/, '');
  const decCount = fixed.includes('.') ? fixed.length - fixed.indexOf('.') - 1 : 0;
  const decFormatted = Math.max(2, Math.min(decCount, maxDecimals));
  const signLen = rounded < 0 ? 1 : 0;
  const totalLen = signLen + intLen + 1 + decFormatted;

  const maxInteger = options.maxInteger ?? 11;
  if (intLen > maxInteger) {
    errors.push({
      field,
      code: 'INVALID_FORMAT',
      message: `Valore troppo grande: massimo ${maxInteger} cifre intere (ricevute ${intLen})`,
    });
  }
  if (options.allowNegative === false && rounded < 0) {
    errors.push({ field, code: 'INVALID_VALUE', message: `Il valore non può essere negativo (ricevuto ${value})` });
  }

  if (totalLen > maxChars) {
    errors.push({
      field,
      code: 'INVALID_FORMAT',
      message: `Valore eccede ${maxChars} caratteri nella rappresentazione XML (occupa ${totalLen})`,
    });
  }

  return errors;
}

/** Valuta ISO 4217: esattamente 3 lettere maiuscole */
export function isoValuta(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^[A-Z]{3}$/, field, 'Codice valuta non valido (atteso ISO 4217, es. "EUR")');
}

/**
 * Numero fattura: String20Type dell'XSD (caratteri Basic Latin stampabili, max 20)
 * e almeno una cifra (SDI 00425).
 */
export function numeroFattura(value: string | undefined, field: string): FieldError[] {
  if (!value) return [];
  const errors = [
    ...maxLength(value, 20, field),
    ...pattern(value, /^[\x20-\x7E]+$/, field, 'Numero documento non valido (ammessi solo caratteri ASCII stampabili)'),
  ];
  if (!/[0-9]/.test(value)) {
    errors.push({ field, code: 'INVALID_FORMAT', message: 'Numero documento deve contenere almeno un carattere numerico (SDI 00425)' });
  }
  return errors;
}

/** Codice destinatario SDI: esattamente 7 caratteri alfanumerici maiuscoli */
export function codiceDestinatario(value: string | undefined, field: string): FieldError[] {
  return pattern(value, /^[A-Z0-9]{7}$/, field, 'CodiceDestinatario non valido (attesi 7 caratteri alfanumerici maiuscoli)');
}

/** Valore deve essere uno dei valori ammessi dall'enum */
export function enumValue(
  value: string | undefined,
  allowed: readonly string[],
  field: string,
): FieldError[] {
  if (!value) return [];
  if (!(allowed as readonly string[]).includes(value)) {
    return [{
      field,
      code: 'INVALID_VALUE',
      message: `Valore non valido: "${value}". Valori ammessi: ${allowed.join(', ')}`,
    }];
  }
  return [];
}

/** ProgressivoInvio: max 10 caratteri alfanumerici */
export function progressivoInvio(value: string | undefined, field: string): FieldError[] {
  return [
    ...maxLength(value, 10, field),
    ...pattern(value, /^[a-zA-Z0-9]{1,10}$/, field, 'ProgressivoInvio non valido (max 10 caratteri alfanumerici)'),
  ];
}
