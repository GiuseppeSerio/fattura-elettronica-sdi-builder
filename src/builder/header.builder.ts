import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { FatturaElettronicaHeader } from '../types/index.js';
import { buildDatiTrasmissione, buildCedentePrestatore, buildCessionarioCommittente } from './sections/index.js';
import { buildDatiAnagraficiSoggetto } from './sections/anagrafica.js';

export function buildHeader(parent: XMLBuilder, header: FatturaElettronicaHeader): void {
  const node = parent.ele('FatturaElettronicaHeader');

  buildDatiTrasmissione(node, header.DatiTrasmissione);
  buildCedentePrestatore(node, header.CedentePrestatore);

  if (header.RappresentanteFiscale) {
    const rf = node.ele('RappresentanteFiscale');
    buildDatiAnagraficiSoggetto(rf, header.RappresentanteFiscale.DatiAnagrafici);
    rf.up();
  }

  buildCessionarioCommittente(node, header.CessionarioCommittente);

  if (header.TerzoIntermediarioOSoggettoEmittente) {
    const t = node.ele('TerzoIntermediarioOSoggettoEmittente');
    buildDatiAnagraficiSoggetto(t, header.TerzoIntermediarioOSoggettoEmittente.DatiAnagrafici);
    t.up();
  }

  if (header.SoggettoEmittente) node.ele('SoggettoEmittente').txt(header.SoggettoEmittente).up();

  node.up();
}
