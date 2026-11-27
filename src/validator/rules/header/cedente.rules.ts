import type { CedentePrestatore } from '../../../types/index.js';
import type { FieldError } from '../../../errors/index.js';
import {
  required,
  maxLength,
  minMaxLength,
  paese,
  partitaIvaIT,
  codiceFiscaleIT,
  pattern,
  enumValue,
  pieno,
} from '../types.js';
import { REGIME_FISCALE } from '../../../enums.js';
import { validateIndirizzo } from './indirizzo.rules.js';

const BASE = 'FatturaElettronicaHeader.CedentePrestatore';

export function validateCedentePrestatore(cp: CedentePrestatore): FieldError[] {
  const errors: FieldError[] = [];
  const da = cp.DatiAnagrafici;

  // IdFiscaleIVA
  errors.push(...required(da.IdFiscaleIVA.IdPaese, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdPaese`));
  errors.push(...paese(da.IdFiscaleIVA.IdPaese, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdPaese`));

  errors.push(...required(da.IdFiscaleIVA.IdCodice, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdCodice`));
  // P.IVA italiana: 11 cifre; straniera: max 28 alfanumerici
  if (da.IdFiscaleIVA.IdPaese === 'IT') {
    errors.push(...partitaIvaIT(da.IdFiscaleIVA.IdCodice, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdCodice`));
  } else {
    errors.push(...maxLength(da.IdFiscaleIVA.IdCodice, 28, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdCodice`));
    errors.push(...pattern(da.IdFiscaleIVA.IdCodice, /^[0-9A-Z]{1,28}$/, `${BASE}.DatiAnagrafici.IdFiscaleIVA.IdCodice`, 'IdCodice estero non valido (ammessi cifre e lettere maiuscole, max 28)'));
  }

  // CodiceFiscale (opzionale)
  if (da.CodiceFiscale) {
    errors.push(...codiceFiscaleIT(da.CodiceFiscale, `${BASE}.DatiAnagrafici.CodiceFiscale`));
  }

  // Anagrafica: Denominazione o Nome+Cognome
  const a = da.Anagrafica;
  const hasDenominazione = pieno(a.Denominazione);
  const hasNomeCognome = pieno(a.Nome) && pieno(a.Cognome);
  if (!hasDenominazione && !hasNomeCognome) {
    errors.push({
      field: `${BASE}.DatiAnagrafici.Anagrafica`,
      code: 'MISSING_ANAGRAFICA',
      message: 'Obbligatorio: Denominazione oppure Nome+Cognome',
    });
  }
  errors.push(...maxLength(a.Denominazione, 80, `${BASE}.DatiAnagrafici.Anagrafica.Denominazione`));
  errors.push(...maxLength(a.Nome, 60, `${BASE}.DatiAnagrafici.Anagrafica.Nome`));
  errors.push(...maxLength(a.Cognome, 60, `${BASE}.DatiAnagrafici.Anagrafica.Cognome`));
  errors.push(...minMaxLength(a.Titolo, 2, 10, `${BASE}.DatiAnagrafici.Anagrafica.Titolo`));
  errors.push(...minMaxLength(a.CodEORI, 13, 17, `${BASE}.DatiAnagrafici.Anagrafica.CodEORI`));

  // RegimeFiscale — presenza + valore ammesso (RF01-RF20)
  errors.push(...required(da.RegimeFiscale, `${BASE}.DatiAnagrafici.RegimeFiscale`));
  errors.push(...enumValue(da.RegimeFiscale, REGIME_FISCALE, `${BASE}.DatiAnagrafici.RegimeFiscale`));

  // Sede
  errors.push(...validateIndirizzo(cp.Sede, `${BASE}.Sede`));

  return errors;
}

