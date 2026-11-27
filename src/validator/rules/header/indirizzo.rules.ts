import type { Indirizzo } from '../../../types/index.js';
import type { FieldError } from '../../../errors/index.js';
import { required, maxLength, paese, cap, provincia } from '../types.js';

/** IndirizzoType: condiviso da Sede e StabileOrganizzazione di cedente e cessionario. */
export function validateIndirizzo(sede: Indirizzo, path: string): FieldError[] {
  const errors: FieldError[] = [];

  errors.push(...required(sede.Indirizzo, `${path}.Indirizzo`));
  errors.push(...maxLength(sede.Indirizzo, 60, `${path}.Indirizzo`));

  errors.push(...maxLength(sede.NumeroCivico, 8, `${path}.NumeroCivico`));

  errors.push(...required(sede.CAP, `${path}.CAP`));
  // CAP: 5 cifre solo per nazione IT — per l'estero formato libero (UK SW1A1AA, CA K1A0B1, ecc.)
  if (sede.Nazione === 'IT') {
    errors.push(...cap(sede.CAP, `${path}.CAP`));
  } else {
    errors.push(...maxLength(sede.CAP, 10, `${path}.CAP`));
  }

  errors.push(...required(sede.Comune, `${path}.Comune`));
  errors.push(...maxLength(sede.Comune, 60, `${path}.Comune`));

  // Provincia: obbligatoria e 2 lettere maiuscole per nazione IT
  if (sede.Nazione === 'IT') {
    if (!sede.Provincia) {
      errors.push({ field: `${path}.Provincia`, code: 'MISSING_REQUIRED_FIELD', message: 'Provincia obbligatoria per nazione IT' });
    } else {
      errors.push(...provincia(sede.Provincia, `${path}.Provincia`));
    }
  } else if (sede.Provincia !== undefined) {
    errors.push(...maxLength(sede.Provincia, 2, `${path}.Provincia`));
  }

  errors.push(...required(sede.Nazione, `${path}.Nazione`));
  errors.push(...paese(sede.Nazione, `${path}.Nazione`));

  return errors;
}
