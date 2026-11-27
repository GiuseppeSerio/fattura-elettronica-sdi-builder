/**
 * Serializzazione numerica conforme ai tipi XSD FatturaPA.
 *
 * - Amount2DecimalType / RateType → esattamente 2 decimali ("10.00")
 * - Amount8DecimalType / QuantitaType → da 2 a 8 decimali ("1.50", "0.12345678")
 *
 * Nessun tipo decimale dell'XSD accetta un valore senza parte decimale:
 * `String(10)` produrrebbe "10", che SDI scarta. Usare sempre queste funzioni.
 */

/** Esattamente 2 decimali. Normalizza -0 in "0.00". */
export function dec2(n: number): string {
  const s = n.toFixed(2);
  return s === '-0.00' ? '0.00' : s;
}

/**
 * Da 2 a `maxDecimals` decimali: arrotonda a `maxDecimals` e rimuove gli zeri
 * finali superflui, senza mai scendere sotto 2 decimali.
 */
export function decN(n: number, maxDecimals = 8): string {
  let s = n.toFixed(maxDecimals);
  if (maxDecimals > 2) {
    s = s.replace(/0+$/, '');
    const dot = s.indexOf('.');
    const decimals = s.length - dot - 1;
    if (decimals < 2) s = s + '0'.repeat(2 - decimals);
  }
  return /^-0\.0+$/.test(s) ? s.slice(1) : s;
}
