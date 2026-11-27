import type { FatturaElettronica, FatturaElettronicaBody } from '../types/index.js';
import type { FatturaElettronicaInput } from './types.js';
import { applyTrasmissioneDefaults } from './trasmissione.defaults.js';
import { applyAnagraficaDefaults }   from './anagrafica.defaults.js';
import { applyDocumentoDefaults }    from './documento.defaults.js';

export type { FatturaElettronicaInput } from './types.js';

function isObj(v: unknown): v is Record<string, any> { // eslint-disable-line @typescript-eslint/no-explicit-any
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Copia profonda di dati plain (oggetti, array, primitivi) — l'input è JSON-like. */
function deepClone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(deepClone) as unknown as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = deepClone(v);
    return out as T;
  }
  return value;
}

/**
 * Applica valori di default deducibili alla fattura.
 *
 * Regole applicate (in ordine):
 * 1. DatiTrasmissione.IdTrasmittente  ← CedentePrestatore.IdFiscaleIVA
 * 2. DatiTrasmissione.FormatoTrasmissione ← "FPR12"
 * 3. DatiTrasmissione.CodiceDestinatario  ← "XXXXXXX" se cessionario estero
 * 4. CessionarioCommittente.IdFiscaleIVA.IdCodice ← "OO99999999999" se estero senza codice
 * 5. CessionarioCommittente.Sede.CAP ← "00000" se estero senza CAP
 * 6. DatiGeneraliDocumento.Divisa ← "EUR"
 * 7. DatiGeneraliDocumento.Data   ← data odierna (YYYY-MM-DD)
 * 8. DatiRiepilogo.Imposta        ← calcolata da ImponibileImporto × AliquotaIVA / 100
 *
 * I campi già valorizzati NON vengono sovrascritti.
 * L'input non viene modificato: la funzione restituisce una nuova FatturaElettronica.
 */
export function applyDefaults(input: FatturaElettronicaInput): FatturaElettronica {
  const fattura = deepClone(input) as unknown as FatturaElettronica;
  if (!isObj(fattura)) return fattura;

  // Ogni regola si applica solo se la sezione su cui lavora esiste: con dati
  // incompleti non si lancia nulla, sarà validate() a segnalare cosa manca.
  const h = fattura.FatturaElettronicaHeader;
  if (isObj(h) && isObj(h.CedentePrestatore) && isObj(h.CessionarioCommittente)) {
    if (isObj(h.DatiTrasmissione)) applyTrasmissioneDefaults(h);
    if (isObj(h.CessionarioCommittente.DatiAnagrafici)) applyAnagraficaDefaults(h);
  }

  const bodies: unknown[] = Array.isArray(fattura.FatturaElettronicaBody)
    ? fattura.FatturaElettronicaBody
    : [fattura.FatturaElettronicaBody];

  for (const body of bodies) {
    const b = body as FatturaElettronicaBody;
    if (isObj(b) && isObj(b.DatiGenerali) && isObj(b.DatiGenerali.DatiGeneraliDocumento)
        && isObj(b.DatiBeniServizi) && Array.isArray(b.DatiBeniServizi.DatiRiepilogo)) {
      applyDocumentoDefaults(b);
    }
  }

  return fattura;
}
