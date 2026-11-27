import type { FatturaElettronicaBody } from '../types/index.js';
import { calcolaImposta } from '../utils/round.js';

/**
 * Data odierna YYYY-MM-DD nel fuso orario locale.
 * (toISOString() userebbe UTC: in Italia tra mezzanotte e l'1/le 2 darebbe il giorno prima.)
 */
export function today(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deduce valori del documento:
 * - Divisa → "EUR"
 * - Data   → data odierna
 * - DatiRiepilogo.Imposta → calcolata da ImponibileImporto × AliquotaIVA / 100
 *                           (o 0 se Natura è presente)
 */
export function applyDocumentoDefaults(body: FatturaElettronicaBody): void {
  const dgd = body.DatiGenerali.DatiGeneraliDocumento;

  if (!dgd.Divisa) {
    dgd.Divisa = 'EUR';
  }

  if (!dgd.Data) {
    dgd.Data = today();
  }

  // Calcola Imposta per ogni riga di riepilogo in cui manca
  for (const r of body.DatiBeniServizi.DatiRiepilogo) {
    if (!r || typeof r !== 'object') continue;
    if (r.Imposta === undefined || r.Imposta === null) {
      if (r.Natura) {
        r.Imposta = 0;
      } else if (typeof r.ImponibileImporto === 'number' && typeof r.AliquotaIVA === 'number') {
        r.Imposta = calcolaImposta(r.ImponibileImporto, r.AliquotaIVA);
      }
    }
  }
}
