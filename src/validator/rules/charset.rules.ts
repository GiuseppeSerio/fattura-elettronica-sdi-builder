import type { FatturaElettronica } from '../../types/index.js';
import type { FieldError } from '../../errors/index.js';

/**
 * I campi testuali dell'XSD FatturaPA ammettono solo Basic Latin e Latin-1 Supplement
 * (pattern [\p{IsBasicLatin}\p{IsLatin-1Supplement}]). Caratteri come "€", "–", le
 * virgolette tipografiche o le emoji rendono il file non conforme e vengono scartati.
 * Tab e a capo sono ammessi: il whitespace facet "replace" li normalizza in spazi.
 */
const NON_LATIN = /[^\t\n\r\x20-\x7E\xA0-\xFF]/u;

/** Campi binari/codificati esclusi dal controllo. */
const SKIP = new Set(['Attachment']);

const SUGGERIMENTI: Record<string, string> = {
  '€': 'EUR',
  '–': '-',
  '—': '-',
  '‘': "'",
  '’': "'",
  '“': '"',
  '”': '"',
  '…': '...',
};

function walk(value: unknown, path: string, errors: FieldError[]): void {
  if (typeof value === 'string') {
    const m = NON_LATIN.exec(value);
    if (m) {
      const ch = m[0];
      const code = ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0');
      const hint = SUGGERIMENTI[ch] ? ` (sostituire con "${SUGGERIMENTI[ch]}")` : '';
      errors.push({
        field: path,
        code: 'INVALID_FORMAT',
        message: `Carattere non ammesso "${ch}" (U+${code}): FatturaPA accetta solo caratteri Latin-1${hint}`,
      });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => walk(v, `${path}[${i}]`, errors));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if (SKIP.has(k)) continue;
      walk(v, `${path}.${k}`, errors);
    }
  }
}

export function validateCharset(fattura: FatturaElettronica): FieldError[] {
  const errors: FieldError[] = [];
  walk(fattura.FatturaElettronicaHeader, 'FatturaElettronicaHeader', errors);
  const bodies = Array.isArray(fattura.FatturaElettronicaBody)
    ? fattura.FatturaElettronicaBody
    : [fattura.FatturaElettronicaBody];
  bodies.forEach((b, i) => walk(b, `FatturaElettronicaBody[${i}]`, errors));
  return errors;
}
