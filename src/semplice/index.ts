import { validate } from '../validator/index.js';
import { buildXml } from '../builder/index.js';
import { controlliPreliminari, mappa, progressivoDa } from './mappa.js';
import { traduciErrori } from './errori.js';
import type { FatturaSemplice, EsitoFattura, OpzioniCreazione } from './types.js';

export type * from './types.js';

/**
 * Crea una fattura elettronica pronta per SDI a partire da dati semplici.
 *
 * Calcola da sola numeri di riga, totali di riga, riepiloghi IVA, imposta,
 * totale documento, ritenuta, cassa e netto a pagare; poi applica la
 * validazione completa (regole XSD e SDI) e genera l'XML.
 *
 * Non lancia eccezioni: controlla `esito.ok`.
 *
 * @example
 * const esito = creaFattura({ fornitore, cliente, numero: 'FT-1', righe: [{ descrizione: 'Consulenza', prezzo: 100, iva: 22 }] });
 * if (esito.ok) salva(esito.nomeFile, esito.xml);
 * else console.log(esito.errori);
 */
export function creaFattura(input: FatturaSemplice, opzioni: OpzioniCreazione = {}): EsitoFattura {
  const preliminari = controlliPreliminari(input);
  if (preliminari.length) return { ok: false, errori: preliminari, avvisi: [] };

  let m: ReturnType<typeof mappa>;
  try {
    m = mappa(input);
  } catch (e) {
    const messaggio = e instanceof Error ? e.message : String(e);
    return { ok: false, errori: [{ campo: '', messaggio: `Dati non validi: ${messaggio}`, codice: 'INVALID_VALUE' }], avvisi: [] };
  }

  const p = input.pagamento;
  if (p && !p.rate?.length && m.totali.daPagare <= 0) {
    return {
      ok: false,
      errori: [{
        campo: 'pagamento',
        messaggio: `L'importo da pagare risulta ${m.totali.daPagare} €: togli il pagamento, oppure per uno storno usa una nota di credito (tipo: 'nota di credito') con importi positivi`,
        codice: 'INVALID_VALUE',
      }],
      avvisi: m.avvisi,
    };
  }

  const validazione = validate(m.fattura);
  if (!validazione.ok) {
    return { ok: false, errori: traduciErrori(validazione.error.fields), avvisi: m.avvisi };
  }

  const xml = buildXml(m.fattura, { prettyPrint: opzioni.leggibile ?? false });
  if (!xml.ok) {
    return { ok: false, errori: [{ campo: '', messaggio: xml.error.message, codice: xml.error.code }], avvisi: m.avvisi };
  }

  const t = m.fattura.FatturaElettronicaHeader.DatiTrasmissione.IdTrasmittente;
  const data = (Array.isArray(m.fattura.FatturaElettronicaBody) ? m.fattura.FatturaElettronicaBody[0]! : m.fattura.FatturaElettronicaBody)
    .DatiGenerali.DatiGeneraliDocumento.Data;
  // Il progressivo nel nome file può avere al massimo 5 caratteri
  const progressivoFile = m.progressivo.length <= 5 ? m.progressivo : progressivoDa(input.numero, data);

  return {
    ok: true,
    xml: xml.value,
    nomeFile: `${t.IdPaese}${t.IdCodice}_${progressivoFile}.xml`,
    totali: m.totali,
    avvisi: m.avvisi,
    fattura: m.fattura,
  };
}
