import type { FatturaElettronicaInput } from './defaults/index.js';
import { applyDefaults } from './defaults/index.js';
import { validate } from './validator/index.js';
import { buildXml } from './builder/index.js';
import type { BuildOptions } from './builder/index.js';
import type { Result } from './result.js';
import { ok, err } from './result.js';
import type { ValidationError, BuildError } from './errors/index.js';

/**
 * API completa in una chiamata: applyDefaults → validate → buildXml.
 * Per chi lavora direttamente con il tracciato FatturaPA.
 */
export function generaXml(
  input: FatturaElettronicaInput,
  options: BuildOptions = {},
): Result<string, ValidationError | BuildError> {
  const fattura = applyDefaults(input);
  const v = validate(fattura);
  if (!v.ok) return err(v.error);
  const x = buildXml(fattura, options);
  return x.ok ? ok(x.value) : err(x.error);
}
