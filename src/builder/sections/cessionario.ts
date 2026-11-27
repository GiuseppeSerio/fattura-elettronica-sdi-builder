import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { CessionarioCommittente } from '../../types/index.js';
import { buildIndirizzo } from './indirizzo.js';
import { buildAnagrafica, buildIdFiscale } from './anagrafica.js';

export function buildCessionarioCommittente(parent: XMLBuilder, cc: CessionarioCommittente): void {
  const node = parent.ele('CessionarioCommittente');

  const da = node.ele('DatiAnagrafici');

  if (cc.DatiAnagrafici.IdFiscaleIVA) {
    buildIdFiscale(da, 'IdFiscaleIVA', cc.DatiAnagrafici.IdFiscaleIVA);
  }

  if (cc.DatiAnagrafici.CodiceFiscale) da.ele('CodiceFiscale').txt(cc.DatiAnagrafici.CodiceFiscale).up();

  buildAnagrafica(da, cc.DatiAnagrafici.Anagrafica);

  da.up();

  const sede = node.ele('Sede');
  buildIndirizzo(sede, cc.Sede);
  sede.up();

  if (cc.StabileOrganizzazione) {
    const so = node.ele('StabileOrganizzazione');
    buildIndirizzo(so, cc.StabileOrganizzazione);
    so.up();
  }

  if (cc.RappresentanteFiscale) {
    const rf = cc.RappresentanteFiscale;
    const n = node.ele('RappresentanteFiscale');
    buildIdFiscale(n, 'IdFiscaleIVA', rf.IdFiscaleIVA);
    if (rf.Denominazione) {
      n.ele('Denominazione').txt(rf.Denominazione).up();
    } else {
      if (rf.Nome) n.ele('Nome').txt(rf.Nome).up();
      if (rf.Cognome) n.ele('Cognome').txt(rf.Cognome).up();
    }
    n.up();
  }

  node.up();
}
