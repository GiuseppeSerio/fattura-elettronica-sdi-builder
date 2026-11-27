/**
 * Proprietà che ogni esito di creaFattura deve rispettare, qualunque sia l'input.
 * Restituisce l'elenco delle violazioni (vuoto = tutto ok).
 */
import { convert } from 'xmlbuilder2';
import { creaFattura, validate } from '../../src/index';
import type { FatturaSemplice, EsitoFattura } from '../../src/index';

const r2 = (n: number): number => Math.round(n * 100) / 100;
const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

type Nodo = Record<string, unknown>;

/** Legge l'XML generato: verifica che sia ben formato e lo trasforma in oggetto. */
function leggiXml(xml: string): Nodo {
  return convert(xml, { format: 'object' }) as Nodo;
}

export function violazioni(input: unknown): string[] {
  const v: string[] = [];
  const snapshot = safeStringify(input);

  let esito: EsitoFattura;
  try {
    esito = creaFattura(input as FatturaSemplice);
  } catch (e) {
    return [`ECCEZIONE: ${(e as Error)?.stack ?? String(e)}`];
  }

  if (safeStringify(input) !== snapshot) v.push('l\'input è stato modificato');

  // Determinismo
  try {
    const bis = creaFattura(input as FatturaSemplice);
    if (JSON.stringify(bis) !== JSON.stringify(esito)) v.push('esito non deterministico');
  } catch { v.push('ECCEZIONE alla seconda chiamata'); }

  if (!esito.ok) {
    if (!Array.isArray(esito.errori) || esito.errori.length === 0) v.push('ok=false senza errori');
    for (const e of esito.errori ?? []) {
      if (typeof e.messaggio !== 'string' || !e.messaggio) v.push(`errore senza messaggio: ${JSON.stringify(e)}`);
      if (/^Fattura(Elettronica)?(Header|Body)/.test(e.campo)) v.push(`campo non tradotto: ${e.campo} (${e.messaggio})`);
    }
    return v;
  }

  // --- Esito positivo
  const { xml, totali, fattura, nomeFile } = esito;
  if (!/^[A-Z]{2}[A-Z0-9]{1,28}_[0-9A-Z]{1,5}\.xml$/.test(nomeFile)) v.push(`nomeFile non conforme: ${nomeFile}`);

  const rivalida = validate(fattura);
  if (!rivalida.ok) v.push(`la fattura restituita non supera validate(): ${rivalida.error.fields.map(f => f.message).join('; ')}`);

  let doc: Nodo;
  try { doc = leggiXml(xml); } catch (e) { return [...v, `XML non ben formato: ${(e as Error).message}`]; }

  const root = (doc['p:FatturaElettronica'] ?? {}) as Nodo;
  const body = asArray(root['FatturaElettronicaBody'] as Nodo)[0] as Nodo;
  const dbs = body['DatiBeniServizi'] as Nodo;
  const linee = asArray(dbs['DettaglioLinee'] as Nodo | Nodo[]);
  const riep = asArray(dbs['DatiRiepilogo'] as Nodo | Nodo[]);
  const dgd = (body['DatiGenerali'] as Nodo)['DatiGeneraliDocumento'] as Nodo;
  const num = (x: unknown): number => Number(x);

  // Numerazione righe
  linee.forEach((l, i) => { if (num(l['NumeroLinea']) !== i + 1) v.push(`NumeroLinea ${l['NumeroLinea']} in posizione ${i + 1}`); });
  const inp = input as FatturaSemplice;
  if (linee.length !== inp.righe.length) v.push(`righe XML ${linee.length} ≠ righe input ${inp.righe.length}`);

  // Riepiloghi coerenti con le righe (per aliquota/natura) e con l'imposta
  const cassa = asArray(dgd['DatiCassaPrevidenziale'] as Nodo | Nodo[]);
  const perChiave = new Map<string, number>();
  const add = (k: string, x: number): void => { perChiave.set(k, (perChiave.get(k) ?? 0) + x); };
  linee.forEach(l => add(`${num(l['AliquotaIVA'])}|${l['Natura'] ?? ''}`, num(l['PrezzoTotale'])));
  cassa.forEach(c => add(`${num(c['AliquotaIVA'])}|${c['Natura'] ?? ''}`, num(c['ImportoContributoCassa'])));
  let sommaImp = 0; let sommaIva = 0;
  for (const r of riep) {
    const k = `${num(r['AliquotaIVA'])}|${r['Natura'] ?? ''}`;
    const imp = num(r['ImponibileImporto']); const iva = num(r['Imposta']);
    sommaImp += imp; sommaIva += iva;
    if (Math.abs(r2(perChiave.get(k) ?? 0) - imp) > 0.005) v.push(`riepilogo ${k}: imponibile ${imp} ≠ somma righe ${r2(perChiave.get(k) ?? 0)}`);
    const attesa = r['Natura'] ? 0 : r2(imp * num(r['AliquotaIVA']) / 100);
    if (Math.abs(attesa - iva) > 0.011) v.push(`riepilogo ${k}: imposta ${iva} ≠ ${attesa}`);
    perChiave.delete(k);
  }
  for (const k of perChiave.keys()) v.push(`aliquota/natura ${k} senza riepilogo`);

  // Totali
  if (Math.abs(r2(sommaImp) - totali.imponibile) > 0.005) v.push(`totali.imponibile ${totali.imponibile} ≠ XML ${r2(sommaImp)}`);
  if (Math.abs(r2(sommaIva) - totali.iva) > 0.005) v.push(`totali.iva ${totali.iva} ≠ XML ${r2(sommaIva)}`);
  if (Math.abs(r2(totali.imponibile + totali.iva) - totali.totale) > 0.005) v.push('totale ≠ imponibile + iva');
  if (Math.abs(num(dgd['ImportoTotaleDocumento']) - totali.totale) > 0.005) v.push('ImportoTotaleDocumento ≠ totali.totale');
  const rit = asArray(dgd['DatiRitenuta'] as Nodo | Nodo[]).reduce((s, x) => s + num((x as Nodo)['ImportoRitenuta']), 0);
  if (Math.abs(r2(rit) - totali.ritenuta) > 0.005) v.push(`totali.ritenuta ${totali.ritenuta} ≠ XML ${rit}`);
  const split = inp.esigibilitaIva === 'split' ? totali.iva : 0;
  if (Math.abs(r2(totali.totale - totali.ritenuta - split) - totali.daPagare) > 0.005) v.push('daPagare incoerente');

  // Pagamento unico = daPagare
  const dp = asArray(body['DatiPagamento'] as Nodo | Nodo[])[0] as Nodo | undefined;
  if (dp && dp['CondizioniPagamento'] === 'TP02') {
    const det = asArray(dp['DettaglioPagamento'] as Nodo | Nodo[])[0] as Nodo;
    if (Math.abs(num(det['ImportoPagamento']) - totali.daPagare) > 0.005) v.push('ImportoPagamento ≠ daPagare');
  }

  // Ogni descrizione arriva intatta nell'XML (escaping corretto)
  // (il parser object di xmlbuilder2 non decodifica le entità: lo facciamo qui)
  const decodifica = (s: unknown): unknown => typeof s === 'string'
    ? s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    : s;
  linee.forEach((l, i) => {
    const attesa = inp.righe[i]?.descrizione;
    if (attesa !== undefined && decodifica(l['Descrizione']) !== attesa) v.push(`descrizione riga ${i + 1} alterata: ${JSON.stringify(l['Descrizione'])}`);
  });

  return v;
}

function safeStringify(x: unknown): string {
  try { return JSON.stringify(x) ?? String(x); } catch { return '[non serializzabile]'; }
}
