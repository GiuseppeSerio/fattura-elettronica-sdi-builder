import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { Anagrafica, IdFiscale } from '../../types/index.js';

/** IdFiscaleIVA / IdTrasmittente: IdPaese + IdCodice. */
export function buildIdFiscale(parent: XMLBuilder, tag: string, id: IdFiscale): void {
  const n = parent.ele(tag);
  n.ele('IdPaese').txt(id.IdPaese).up();
  n.ele('IdCodice').txt(id.IdCodice).up();
  n.up();
}

/** AnagraficaType: (Denominazione | Nome+Cognome), Titolo?, CodEORI? */
export function buildAnagrafica(parent: XMLBuilder, a: Anagrafica): void {
  const n = parent.ele('Anagrafica');
  if (a.Denominazione) {
    n.ele('Denominazione').txt(a.Denominazione).up();
  } else {
    if (a.Nome) n.ele('Nome').txt(a.Nome).up();
    if (a.Cognome) n.ele('Cognome').txt(a.Cognome).up();
  }
  if (a.Titolo) n.ele('Titolo').txt(a.Titolo).up();
  if (a.CodEORI) n.ele('CodEORI').txt(a.CodEORI).up();
  n.up();
}

/** DatiAnagrafici di RappresentanteFiscale / TerzoIntermediario: IdFiscaleIVA?, CodiceFiscale?, Anagrafica */
export function buildDatiAnagraficiSoggetto(
  parent: XMLBuilder,
  da: { IdFiscaleIVA?: IdFiscale; CodiceFiscale?: string; Anagrafica: Anagrafica },
): void {
  const n = parent.ele('DatiAnagrafici');
  if (da.IdFiscaleIVA) buildIdFiscale(n, 'IdFiscaleIVA', da.IdFiscaleIVA);
  if (da.CodiceFiscale) n.ele('CodiceFiscale').txt(da.CodiceFiscale).up();
  buildAnagrafica(n, da.Anagrafica);
  n.up();
}
