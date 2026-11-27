import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { ScontoMaggiorazione } from '../../types/index.js';
import { dec2, decN } from '../format.js';

/** ScontoMaggiorazioneType: Tipo, Percentuale? (RateType), Importo? (Amount8DecimalType) */
export function buildScontoMaggiorazione(parent: XMLBuilder, sm: ScontoMaggiorazione): void {
  const s = parent.ele('ScontoMaggiorazione');
  s.ele('Tipo').txt(sm.Tipo).up();
  if (sm.Percentuale !== undefined) s.ele('Percentuale').txt(dec2(sm.Percentuale)).up();
  if (sm.Importo !== undefined) s.ele('Importo').txt(decN(sm.Importo)).up();
  s.up();
}
