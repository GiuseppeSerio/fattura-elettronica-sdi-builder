import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { DatiRiepilogo } from '../../types/index.js';
import { dec2, decN } from '../format.js';

export function buildDatiRiepilogo(parent: XMLBuilder, r: DatiRiepilogo): void {
  const node = parent.ele('DatiRiepilogo');

  node.ele('AliquotaIVA').txt(dec2(r.AliquotaIVA)).up();
  if (r.Natura) node.ele('Natura').txt(r.Natura).up();
  if (r.SpeseAccessorie !== undefined) node.ele('SpeseAccessorie').txt(dec2(r.SpeseAccessorie)).up();
  if (r.Arrotondamento !== undefined) node.ele('Arrotondamento').txt(decN(r.Arrotondamento)).up();
  node.ele('ImponibileImporto').txt(dec2(r.ImponibileImporto)).up();
  node.ele('Imposta').txt(dec2(r.Imposta)).up();
  if (r.EsigibilitaIVA) node.ele('EsigibilitaIVA').txt(r.EsigibilitaIVA).up();
  if (r.RiferimentoNormativo) node.ele('RiferimentoNormativo').txt(r.RiferimentoNormativo).up();

  node.up();
}
