import type { FatturaElettronicaBody } from '../../types/index.js';
import type { FieldError } from '../../errors/index.js';
import { validateDatiGenerali }   from './body/dati-generali.rules.js';
import { validateDettaglioLinee } from './body/linee.rules.js';
import { validateDatiRiepilogo }  from './body/riepilogo.rules.js';
import { validateDatiPagamento }  from './body/pagamento.rules.js';
import { validateAllegati, validateDatiVeicoli } from './body/allegati.rules.js';
import { roundHalfUp } from '../../utils/round.js';

const AMOUNT_TOLERANCE = 1.00; // ±1.00 Euro (SDI 00422)

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

/** Chiave di raggruppamento del riepilogo IVA: aliquota (normalizzata) + natura. */
function chiaveIVA(aliquota: number, natura: string | undefined): string {
  return `${aliquota.toFixed(2)}|${natura ?? ''}`;
}

function descriviChiave(key: string): string {
  const [aliquota, natura] = key.split('|');
  return natura ? `AliquotaIVA ${aliquota} / Natura ${natura}` : `AliquotaIVA ${aliquota}`;
}

function validateCrossDates(body: FatturaElettronicaBody, base: string): FieldError[] {
  const errors: FieldError[] = [];
  const dataDoc = body.DatiGenerali.DatiGeneraliDocumento.Data;
  if (!dataDoc || !/^\d{4}-\d{2}-\d{2}$/.test(dataDoc)) return errors;

  // DataDDT non può essere successiva alla Data del documento (DDT precede sempre la fatturazione)
  body.DatiGenerali.DatiDDT?.forEach((ddt, i) => {
    if (ddt.DataDDT && /^\d{4}-\d{2}-\d{2}$/.test(ddt.DataDDT) && ddt.DataDDT > dataDoc) {
      errors.push({
        field: `${base}.DatiGenerali.DatiDDT[${i}].DataDDT`,
        code: 'INVALID_VALUE',
        message: `DataDDT (${ddt.DataDDT}) non può essere successiva alla Data del documento (${dataDoc})`,
      });
    }
  });

  // DataScadenzaPagamento non può essere precedente alla Data del documento
  body.DatiPagamento?.forEach((dp, i) => {
    dp.DettaglioPagamento.forEach((det, j) => {
      if (det.DataScadenzaPagamento && /^\d{4}-\d{2}-\d{2}$/.test(det.DataScadenzaPagamento)
          && det.DataScadenzaPagamento < dataDoc) {
        errors.push({
          field: `${base}.DatiPagamento[${i}].DettaglioPagamento[${j}].DataScadenzaPagamento`,
          code: 'INVALID_VALUE',
          message: `DataScadenzaPagamento (${det.DataScadenzaPagamento}) non può essere precedente alla Data del documento (${dataDoc})`,
        });
      }
    });
  });

  return errors;
}

function validateRiepilogoUniqueness(body: FatturaElettronicaBody, base: string): FieldError[] {
  const errors: FieldError[] = [];
  const seen = new Map<string, number>();
  body.DatiBeniServizi.DatiRiepilogo.forEach((r, i) => {
    const key = `${r.AliquotaIVA}|${r.Natura ?? ''}|${r.EsigibilitaIVA ?? ''}`;
    const prev = seen.get(key);
    if (prev !== undefined) {
      errors.push({
        field: `${base}.DatiBeniServizi.DatiRiepilogo[${i}]`,
        code: 'INVALID_VALUE',
        message: `Riepilogo IVA duplicato: stessa combinazione AliquotaIVA/Natura/EsigibilitaIVA già presente a riga [${prev}]`,
      });
    } else {
      seen.set(key, i);
    }
  });
  return errors;
}

function validateAmounts(body: FatturaElettronicaBody, base: string): FieldError[] {
  const errors: FieldError[] = [];
  const dgd = body.DatiGenerali.DatiGeneraliDocumento;
  const linee = body.DatiBeniServizi.DettaglioLinee;
  const riepilogo = body.DatiBeniServizi.DatiRiepilogo;
  const casse = toArray(dgd.DatiCassaPrevidenziale);

  // --- SDI 00419 / 00422 — controllo per aliquota/natura.
  //     Per ogni coppia (AliquotaIVA, Natura):
  //       Σ ImponibileImporto dei riepiloghi
  //         ≈ Σ PrezzoTotale delle linee + Σ ImportoContributoCassa delle casse
  //           + Σ SpeseAccessorie + Σ Arrotondamento dei riepiloghi   (±1.00 €)
  //     Ogni aliquota/natura usata da linee o casse deve avere un riepilogo (00419).
  const attesoPerChiave = new Map<string, number>();
  const riepilogoPerChiave = new Map<string, number>();
  const add = (m: Map<string, number>, k: string, v: number): void => {
    m.set(k, (m.get(k) ?? 0) + v);
  };

  for (const l of linee) {
    if (l.AliquotaIVA === undefined || l.PrezzoTotale === undefined) continue;
    add(attesoPerChiave, chiaveIVA(l.AliquotaIVA, l.Natura), l.PrezzoTotale);
  }
  for (const c of casse) {
    if (c.AliquotaIVA === undefined || c.ImportoContributoCassa === undefined) continue;
    add(attesoPerChiave, chiaveIVA(c.AliquotaIVA, c.Natura), c.ImportoContributoCassa);
  }
  for (const r of riepilogo) {
    if (r.AliquotaIVA === undefined) continue;
    const k = chiaveIVA(r.AliquotaIVA, r.Natura);
    add(riepilogoPerChiave, k, r.ImponibileImporto ?? 0);
    add(attesoPerChiave, k, (r.SpeseAccessorie ?? 0) + (r.Arrotondamento ?? 0));
  }

  for (const [k, atteso] of attesoPerChiave) {
    if (!riepilogoPerChiave.has(k)) {
      errors.push({
        field: `${base}.DatiBeniServizi.DatiRiepilogo`,
        code: 'MISSING_REQUIRED_FIELD',
        message: `Manca il DatiRiepilogo per ${descriviChiave(k)} usata nelle linee o nella cassa previdenziale (SDI 00419)`,
      });
      continue;
    }
    const ricevuto = riepilogoPerChiave.get(k)!;
    if (roundHalfUp(Math.abs(ricevuto - atteso)) > AMOUNT_TOLERANCE) {
      errors.push({
        field: `${base}.DatiBeniServizi.DatiRiepilogo`,
        code: 'INVALID_VALUE',
        message: `ImponibileImporto non coerente per ${descriviChiave(k)}: atteso ${roundHalfUp(atteso)}, ricevuto ${roundHalfUp(ricevuto)} (tolleranza ±${AMOUNT_TOLERANCE}, SDI 00422)`,
      });
    }
  }

  // --- ImportoTotaleDocumento (controllo di coerenza della libreria, non verificato da SDI).
  //     Secondo le specifiche FatturaPA è il totale comprensivo di IVA, al lordo
  //     della ritenuta d'acconto (il netto a pagare va in DettaglioPagamento.ImportoPagamento).
  //     Il bollo può essere incluso o meno: sono accettate entrambe le prassi.
  if (dgd.ImportoTotaleDocumento !== undefined) {
    const totaleRiepilogo = riepilogo.reduce((acc, r) => acc + (r.ImponibileImporto ?? 0) + (r.Imposta ?? 0), 0);
    const arrotDoc = dgd.Arrotondamento ?? 0;
    const bollo = dgd.DatiBollo?.ImportoBollo ?? 0;

    const senzaBollo = roundHalfUp(totaleRiepilogo + arrotDoc);
    const conBollo = roundHalfUp(totaleRiepilogo + bollo + arrotDoc);
    const entro = (atteso: number): boolean => roundHalfUp(Math.abs(dgd.ImportoTotaleDocumento! - atteso)) <= AMOUNT_TOLERANCE;

    if (!entro(senzaBollo) && !entro(conBollo)) {
      const totaleRitenuta = toArray(dgd.DatiRitenuta).reduce((acc, dr) => acc + (dr.ImportoRitenuta ?? 0), 0);
      const nettoRitenuta = totaleRitenuta > 0 && entro(roundHalfUp(conBollo - totaleRitenuta))
        || totaleRitenuta > 0 && entro(roundHalfUp(senzaBollo - totaleRitenuta));
      const atteso = bollo ? `${senzaBollo} (o ${conBollo} includendo il bollo)` : `${senzaBollo}`;
      errors.push({
        field: `${base}.DatiGenerali.DatiGeneraliDocumento.ImportoTotaleDocumento`,
        code: 'INVALID_VALUE',
        message: nettoRitenuta
          ? `ImportoTotaleDocumento va indicato al lordo della ritenuta: atteso ${atteso}, ricevuto ${dgd.ImportoTotaleDocumento}. Il netto a pagare va in DettaglioPagamento.ImportoPagamento`
          : `ImportoTotaleDocumento non coerente: atteso ${atteso}, ricevuto ${dgd.ImportoTotaleDocumento} (tolleranza ±${AMOUNT_TOLERANCE})`,
      });
    }
  }

  return errors;
}

export function validateBody(body: FatturaElettronicaBody, index: number): FieldError[] {
  const base = `FatturaElettronicaBody[${index}]`;

  return [
    ...validateDatiGenerali(body.DatiGenerali, base),
    ...validateDettaglioLinee(body.DatiBeniServizi.DettaglioLinee, base),
    ...validateDatiRiepilogo(body.DatiBeniServizi.DatiRiepilogo, base),
    ...validateRiepilogoUniqueness(body, base),
    ...validateCrossDates(body, base),
    ...validateAmounts(body, base),
    ...(body.DatiVeicoli ? validateDatiVeicoli(body.DatiVeicoli, base) : []),
    ...(body.DatiPagamento ?? []).flatMap((dp, i) =>
      validateDatiPagamento(dp, `${base}.DatiPagamento[${i}]`)
    ),
    ...(body.Allegati?.length ? validateAllegati(body.Allegati, base) : []),
  ];
}
