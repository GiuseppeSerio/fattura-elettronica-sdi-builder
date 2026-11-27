import type { XMLBuilder } from 'xmlbuilder2/lib/interfaces.js';
import type { DatiGenerali, DatiDocumentoCorrelato, DatiTrasporto } from '../../types/index.js';
import { dec2 } from '../format.js';
import { buildAnagrafica, buildIdFiscale } from './anagrafica.js';
import { buildIndirizzo } from './indirizzo.js';
import { buildScontoMaggiorazione } from './sconto.js';

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

function buildDocumentoCorrelato(parent: XMLBuilder, tag: string, d: DatiDocumentoCorrelato): void {
  const n = parent.ele(tag);
  for (const r of d.RiferimentoNumeroLinea ?? []) n.ele('RiferimentoNumeroLinea').txt(String(r)).up();
  n.ele('IdDocumento').txt(d.IdDocumento).up();
  if (d.Data) n.ele('Data').txt(d.Data).up();
  if (d.NumItem) n.ele('NumItem').txt(d.NumItem).up();
  if (d.CodiceCommessaConvenzione) n.ele('CodiceCommessaConvenzione').txt(d.CodiceCommessaConvenzione).up();
  if (d.CodiceCUP) n.ele('CodiceCUP').txt(d.CodiceCUP).up();
  if (d.CodiceCIG) n.ele('CodiceCIG').txt(d.CodiceCIG).up();
  n.up();
}

function buildDatiTrasporto(parent: XMLBuilder, t: DatiTrasporto): void {
  const n = parent.ele('DatiTrasporto');

  if (t.DatiAnagraficiVettore) {
    const v = t.DatiAnagraficiVettore;
    const da = n.ele('DatiAnagraficiVettore');
    if (v.IdFiscaleIVA) buildIdFiscale(da, 'IdFiscaleIVA', v.IdFiscaleIVA);
    if (v.CodiceFiscale) da.ele('CodiceFiscale').txt(v.CodiceFiscale).up();
    buildAnagrafica(da, v.Anagrafica);
    if (v.NumeroLicenzaGuida) da.ele('NumeroLicenzaGuida').txt(v.NumeroLicenzaGuida).up();
    da.up();
  }

  if (t.MezzoTrasporto) n.ele('MezzoTrasporto').txt(t.MezzoTrasporto).up();
  if (t.CausaleTrasporto) n.ele('CausaleTrasporto').txt(t.CausaleTrasporto).up();
  if (t.NumeroColli !== undefined) n.ele('NumeroColli').txt(String(t.NumeroColli)).up();
  if (t.Descrizione) n.ele('Descrizione').txt(t.Descrizione).up();
  if (t.UnitaMisuraPeso) n.ele('UnitaMisuraPeso').txt(t.UnitaMisuraPeso).up();
  if (t.PesoLordo !== undefined) n.ele('PesoLordo').txt(dec2(t.PesoLordo)).up();
  if (t.PesoNetto !== undefined) n.ele('PesoNetto').txt(dec2(t.PesoNetto)).up();
  if (t.DataOraRitiro) n.ele('DataOraRitiro').txt(t.DataOraRitiro).up();
  if (t.DataInizioTrasporto) n.ele('DataInizioTrasporto').txt(t.DataInizioTrasporto).up();
  if (t.TipoResa) n.ele('TipoResa').txt(t.TipoResa).up();
  if (t.IndirizzoResa) {
    const ir = n.ele('IndirizzoResa');
    buildIndirizzo(ir, t.IndirizzoResa);
    ir.up();
  }
  if (t.DataOraConsegna) n.ele('DataOraConsegna').txt(t.DataOraConsegna).up();

  n.up();
}

export function buildDatiGenerali(parent: XMLBuilder, dg: DatiGenerali): void {
  const node = parent.ele('DatiGenerali');
  const doc = dg.DatiGeneraliDocumento;
  const dgd = node.ele('DatiGeneraliDocumento');

  dgd.ele('TipoDocumento').txt(doc.TipoDocumento).up();
  dgd.ele('Divisa').txt(doc.Divisa).up();
  dgd.ele('Data').txt(doc.Data).up();
  dgd.ele('Numero').txt(doc.Numero).up();

  for (const r of toArray(doc.DatiRitenuta)) {
    const n = dgd.ele('DatiRitenuta');
    n.ele('TipoRitenuta').txt(r.TipoRitenuta).up();
    n.ele('ImportoRitenuta').txt(dec2(r.ImportoRitenuta)).up();
    n.ele('AliquotaRitenuta').txt(dec2(r.AliquotaRitenuta)).up();
    n.ele('CausalePagamento').txt(r.CausalePagamento).up();
    n.up();
  }

  if (doc.DatiBollo) {
    const b = dgd.ele('DatiBollo');
    b.ele('BolloVirtuale').txt(doc.DatiBollo.BolloVirtuale).up();
    if (doc.DatiBollo.ImportoBollo !== undefined) b.ele('ImportoBollo').txt(dec2(doc.DatiBollo.ImportoBollo)).up();
    b.up();
  }

  for (const c of toArray(doc.DatiCassaPrevidenziale)) {
    const n = dgd.ele('DatiCassaPrevidenziale');
    n.ele('TipoCassa').txt(c.TipoCassa).up();
    n.ele('AlCassa').txt(dec2(c.AlCassa)).up();
    n.ele('ImportoContributoCassa').txt(dec2(c.ImportoContributoCassa)).up();
    if (c.ImponibileCassa !== undefined) n.ele('ImponibileCassa').txt(dec2(c.ImponibileCassa)).up();
    n.ele('AliquotaIVA').txt(dec2(c.AliquotaIVA)).up();
    if (c.Ritenuta) n.ele('Ritenuta').txt(c.Ritenuta).up();
    if (c.Natura) n.ele('Natura').txt(c.Natura).up();
    if (c.RiferimentoAmministrazione) n.ele('RiferimentoAmministrazione').txt(c.RiferimentoAmministrazione).up();
    n.up();
  }

  for (const sm of toArray(doc.ScontoMaggiorazione)) buildScontoMaggiorazione(dgd, sm);

  if (doc.ImportoTotaleDocumento !== undefined) {
    dgd.ele('ImportoTotaleDocumento').txt(dec2(doc.ImportoTotaleDocumento)).up();
  }

  if (doc.Arrotondamento !== undefined) {
    dgd.ele('Arrotondamento').txt(dec2(doc.Arrotondamento)).up();
  }

  for (const c of toArray(doc.Causale)) dgd.ele('Causale').txt(c).up();

  if (doc.Art73) dgd.ele('Art73').txt(doc.Art73).up();

  dgd.up();

  for (const d of dg.DatiOrdineAcquisto ?? []) buildDocumentoCorrelato(node, 'DatiOrdineAcquisto', d);
  for (const d of dg.DatiContratto ?? []) buildDocumentoCorrelato(node, 'DatiContratto', d);
  for (const d of dg.DatiConvenzione ?? []) buildDocumentoCorrelato(node, 'DatiConvenzione', d);
  for (const d of dg.DatiRicezione ?? []) buildDocumentoCorrelato(node, 'DatiRicezione', d);
  for (const d of dg.DatiFattureCollegate ?? []) buildDocumentoCorrelato(node, 'DatiFattureCollegate', d);

  for (const sal of dg.DatiSAL ?? []) {
    node.ele('DatiSAL').ele('RiferimentoFase').txt(String(sal.RiferimentoFase)).up().up();
  }

  for (const ddt of dg.DatiDDT ?? []) {
    const n = node.ele('DatiDDT');
    n.ele('NumeroDDT').txt(ddt.NumeroDDT).up();
    n.ele('DataDDT').txt(ddt.DataDDT).up();
    for (const r of ddt.RiferimentoNumeroLinea ?? []) n.ele('RiferimentoNumeroLinea').txt(String(r)).up();
    n.up();
  }

  if (dg.DatiTrasporto) buildDatiTrasporto(node, dg.DatiTrasporto);

  if (dg.FatturaPrincipale) {
    const fp = node.ele('FatturaPrincipale');
    fp.ele('NumeroFatturaPrincipale').txt(dg.FatturaPrincipale.NumeroFatturaPrincipale).up();
    fp.ele('DataFatturaPrincipale').txt(dg.FatturaPrincipale.DataFatturaPrincipale).up();
    fp.up();
  }

  node.up();
}
