/**
 * Arrotondamento commerciale (half-up, lontano dallo zero) a N decimali.
 *
 * `Math.round(x * 100) / 100` sbaglia per via della rappresentazione binaria:
 * 1.45 × 10% = 0.145 è memorizzato come 0.14499999999999999 e diventerebbe 0.14.
 * Normalizziamo il valore scalato a 15 cifre significative (il limite di
 * precisione affidabile di un double) prima di arrotondare, eliminando il rumore.
 */
export function roundHalfUp(n: number, decimals = 2): number {
  if (!Number.isFinite(n)) return n;
  const factor = 10 ** decimals;
  const scaled = Number((Math.abs(n) * factor).toPrecision(15));
  const rounded = Math.round(scaled) / factor;
  return n < 0 && rounded !== 0 ? -rounded : rounded;
}

/** Imposta = ImponibileImporto × AliquotaIVA / 100, arrotondata al centesimo. */
export function calcolaImposta(imponibile: number, aliquota: number): number {
  return roundHalfUp((imponibile * aliquota) / 100);
}
