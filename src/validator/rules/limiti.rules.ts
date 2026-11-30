import type { FatturaElettronica } from '../../types/index.js';
import type { FieldError } from '../../errors/index.js';

/**
 * Vincoli dello schema XSD FatturaPA 1.2.4 (specifiche tecniche 1.10) che dipendono
 * solo dal nome dell'elemento: intervalli degli interi, campi solo ASCII, contatti.
 * Il controllo percorre l'intera fattura, così copre ogni sezione in cui il campo compare.
 */

/** Interi con intervallo (NumeroLineaType, NumeroColliType, GiorniTerminePagamentoType, RiferimentoFaseType). */
const INTERI: Record<string, { min: number; max: number }> = {
  NumeroLinea: { min: 1, max: 9999 },
  RiferimentoNumeroLinea: { min: 1, max: 9999 },
  NumeroColli: { min: 1, max: 9999 },
  GiorniTerminiPagamento: { min: 0, max: 999 },
  RiferimentoFase: { min: 1, max: 999 },
};

/** PesoType: [0-9]{1,4}\.[0-9]{1,2} */
const PESI = new Set(['PesoLordo', 'PesoNetto']);

/**
 * Elementi di tipo String…Type / TitoloType / NumeroCivicoType / TelFaxType:
 * ammettono solo Basic Latin (ASCII), quindi niente lettere accentate.
 */
const SOLO_ASCII = new Set([
  'AlgoritmoCompressione', 'CodUfficioPostale', 'CodiceCIG', 'CodiceCUP', 'CodicePagamento', 'CodiceTipo',
  'Fax', 'FormatoAttachment', 'IdDocumento', 'NumItem', 'Numero', 'NumeroCivico', 'NumeroDDT',
  'NumeroFatturaPrincipale', 'NumeroIscrizioneAlbo', 'NumeroLicenzaGuida', 'NumeroREA', 'ProgressivoInvio',
  'RiferimentoAmministrazione', 'Telefono', 'TipoDato', 'Titolo', 'TitoloQuietanzante', 'TotalePercorso',
  'UnitaMisura', 'UnitaMisuraPeso',
]);

/** Sezioni con dati binari o testo libero già controllato altrove. */
const SALTA = new Set(['Attachment']);

function controlla(chiave: string, valore: unknown, campo: string, errors: FieldError[]): void {
  const intervallo = INTERI[chiave];
  if (intervallo && valore !== undefined && valore !== null) {
    if (typeof valore !== 'number' || !Number.isInteger(valore)) {
      errors.push({ field: campo, code: 'INVALID_FORMAT', message: `Deve essere un numero intero (ricevuto ${JSON.stringify(valore)})` });
    } else if (valore < intervallo.min || valore > intervallo.max) {
      errors.push({ field: campo, code: 'INVALID_VALUE', message: `Valore ammesso da ${intervallo.min} a ${intervallo.max} (ricevuto ${valore})` });
    }
    return;
  }

  if (PESI.has(chiave) && typeof valore === 'number') {
    if (!Number.isFinite(valore) || valore < 0 || valore >= 10_000) {
      errors.push({ field: campo, code: 'INVALID_VALUE', message: `Peso ammesso da 0 a 9999.99 (ricevuto ${valore})` });
    }
    return;
  }

  if (typeof valore !== 'string') return;

  if (SOLO_ASCII.has(chiave)) {
    const m = /[^\x20-\x7E]/.exec(valore);
    if (m) {
      errors.push({
        field: campo,
        code: 'INVALID_FORMAT',
        message: `Carattere non ammesso "${m[0]}": questo campo accetta solo caratteri ASCII (niente lettere accentate)`,
      });
    }
  }

  if (chiave === 'Telefono' || chiave === 'Fax') {
    if (valore.length < 5 || valore.length > 12) {
      errors.push({ field: campo, code: 'INVALID_FORMAT', message: `${chiave} deve avere da 5 a 12 caratteri (ricevuti ${valore.length})` });
    }
  }

  // EmailContattiType: 7–256 caratteri, pattern .+@.+[.]+.+
  if (chiave === 'Email') {
    if (valore.length < 7 || valore.length > 256 || !/^.+@.+[.]+.+$/.test(valore)) {
      errors.push({ field: campo, code: 'INVALID_FORMAT', message: 'Email non valida (attesa nella forma nome@dominio.it)' });
    }
  }
}

function walk(value: unknown, chiave: string, path: string, errors: FieldError[]): void {
  if (SALTA.has(chiave)) return;
  if (Array.isArray(value)) {
    // RiferimentoNumeroLinea è una lista di interi: il vincolo vale per ogni elemento
    value.forEach((v, i) => (v !== null && typeof v === 'object' ? walk(v, chiave, `${path}[${i}]`, errors) : controlla(chiave, v, `${path}[${i}]`, errors)));
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) walk(v, k, `${path}.${k}`, errors);
    return;
  }
  controlla(chiave, value, path, errors);
}

export function validateLimitiXsd(fattura: FatturaElettronica): FieldError[] {
  const errors: FieldError[] = [];
  walk(fattura.FatturaElettronicaHeader, 'FatturaElettronicaHeader', 'FatturaElettronicaHeader', errors);
  const bodies = Array.isArray(fattura.FatturaElettronicaBody) ? fattura.FatturaElettronicaBody : [fattura.FatturaElettronicaBody];
  bodies.forEach((b, i) => walk(b, 'FatturaElettronicaBody', `FatturaElettronicaBody[${i}]`, errors));
  return errors;
}
