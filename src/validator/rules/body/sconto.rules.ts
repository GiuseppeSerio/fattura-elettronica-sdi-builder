import type { ScontoMaggiorazione } from '../../../types/index.js';
import type { FieldError } from '../../../errors/index.js';
import { percentuale, numericField, RATE } from '../types.js';

/** ScontoMaggiorazione (documento e linea): Percentuale oppure Importo. */
export function validateScontoMaggiorazione(sm: ScontoMaggiorazione, path: string): FieldError[] {
  const errors: FieldError[] = [];
  if (sm.Percentuale === undefined && sm.Importo === undefined) {
    errors.push({ field: path, code: 'MISSING_REQUIRED_FIELD', message: 'Obbligatorio: Percentuale oppure Importo' });
  }
  errors.push(...percentuale(sm.Percentuale, `${path}.Percentuale`));
  errors.push(...numericField(sm.Percentuale, 6, 2, `${path}.Percentuale`, RATE));
  errors.push(...numericField(sm.Importo, 15, 8, `${path}.Importo`));
  return errors;
}
