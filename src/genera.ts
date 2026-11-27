import type { FatturaElettronicaInput } from './defaults/index.js';
import { applyDefaults } from './defaults/index.js';
import { validate } from './validator/index.js';
import { buildXml } from './builder/index.js';
import type { BuildOptions } from './builder/index.js';
import type { Result } from './result.js';
import { ok, err } from './result.js';
import { ValidationError } from './errors/index.js';
import type { BuildError } from './errors/index.js';

/**
 * API completa in una chiamata: applyDefaults → validate → buildXml.
 * Per chi lavora direttamente con il tracciato FatturaPA.
 */
export function generaXml(
  input: FatturaElettronicaInput,
  options: BuildOptions = {},
): Result<string, ValidationError | BuildError> {
  let fattura: ReturnType<typeof applyDefaults>;
  try {
    fattura = applyDefaults(input);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return err(new ValidationError([{ field: 'FatturaElettronica', code: 'INVALID_VALUE', message: `Struttura della fattura non valida: ${message}` }]));
  }
  const v = validate(fattura);
  if (!v.ok) return err(v.error);
  const x = buildXml(fattura, options);
  return x.ok ? ok(x.value) : err(x.error);
}
