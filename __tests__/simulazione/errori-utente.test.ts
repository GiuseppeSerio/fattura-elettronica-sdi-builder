/**
 * Simulazione degli errori tipici di chi integra la libreria: dati incompleti,
 * tipi sbagliati (es. numeri come stringhe da un form), valori impossibili,
 * incoerenze fiscali. Per ognuno: nessuna eccezione, esito ko, errore sul campo giusto
 * e messaggio comprensibile.
 */
import { creaFattura } from '../../src/index';
import type { FatturaSemplice } from '../../src/index';
import { violazioni } from './invarianti';

const valida = (): FatturaSemplice => ({
  fornitore: { piva: '01234567890', denominazione: 'Alfa Srl', indirizzo: { via: 'Via Roma 1', cap: '20121', comune: 'Milano', provincia: 'MI' } },
  cliente: { piva: '09876543210', denominazione: 'Beta Spa', codiceDestinatario: 'M5UXCR1', indirizzo: { via: 'Viale Europa 1', cap: '10121', comune: 'Torino', provincia: 'TO' } },
  numero: 'FT-2026-1',
  data: '2026-05-18',
  righe: [{ descrizione: 'Servizio', prezzo: 100, iva: 22 }],
});

type Modifica = (f: FatturaSemplice) => void;
const set = (path: string, value: unknown): Modifica => f => {
  const keys = path.split('.');
  let o: Record<string, unknown> = f as unknown as Record<string, unknown>;
  for (const k of keys.slice(0, -1)) o = o[k] as Record<string, unknown>;
  if (value === undefined) delete o[keys.at(-1)!]; else o[keys.at(-1)!] = value;
};
const riga = (i: number, r: Record<string, unknown>): Modifica => f => { (f.righe as unknown[])[i] = { ...f.righe[i], ...r }; };

/** [descrizione, modifica, campo atteso nell'errore] */
const CASI: [string, Modifica, string][] = [
  // --- Dati mancanti
  ['fornitore senza P.IVA', set('fornitore.piva', undefined), 'fornitore.piva'],
  ['fornitore senza nome né denominazione', set('fornitore.denominazione', undefined), 'fornitore.denominazione'],
  ['fornitore persona fisica con solo nome', f => { delete f.fornitore.denominazione; f.fornitore.nome = 'Mario'; }, 'fornitore.denominazione'],
  ['fornitore senza indirizzo', set('fornitore.indirizzo', undefined), 'fornitore.indirizzo'],
  ['indirizzo senza via', set('fornitore.indirizzo.via', undefined), 'fornitore.indirizzo.via'],
  ['indirizzo senza comune', set('cliente.indirizzo.comune', ''), 'cliente.indirizzo.comune'],
  ['CAP mancante in Italia', set('cliente.indirizzo.cap', undefined), 'cliente.indirizzo.cap'],
  ['provincia mancante in Italia', set('cliente.indirizzo.provincia', undefined), 'cliente.indirizzo.provincia'],
  ['cliente senza P.IVA né CF', set('cliente.piva', undefined), 'cliente.piva'],
  ['numero vuoto', set('numero', ''), 'numero'],
  ['righe vuote', set('righe', []), 'righe'],
  ['riga senza descrizione', riga(0, { descrizione: '' }), 'righe[0].descrizione'],
  ['riga senza prezzo', riga(0, { prezzo: undefined }), 'righe[0].prezzo'],

  // --- Tipi sbagliati (tipico input da form o JSON)
  ['prezzo come stringa', riga(0, { prezzo: '100' }), 'righe[0].prezzo'],
  ['prezzo con virgola decimale', riga(0, { prezzo: '100,50' }), 'righe[0].prezzo'],
  ['iva come stringa', riga(0, { iva: '22' }), 'righe[0].iva'],
  ['quantità come stringa', riga(0, { quantita: '2' }), 'righe[0].quantita'],
  ['prezzo NaN', riga(0, { prezzo: NaN }), 'righe[0].prezzo'],
  ['prezzo Infinity', riga(0, { prezzo: Infinity }), 'righe[0].prezzo'],
  ['righe non è un array', set('righe', { descrizione: 'x' }), 'righe'],
  ['riga null', set('righe', [null]), 'righe[0]'],
  ['numero come number', set('numero', 123), 'numero'],
  ['data come oggetto Date', set('data', new Date('2026-05-18')), 'data'],
  ['P.IVA come number', set('fornitore.piva', 1234567890), 'fornitore.piva'],

  // --- Valori impossibili o fuori formato
  ['data inesistente', set('data', '2026-02-30'), 'data'],
  ['data in formato italiano', set('data', '18/05/2026'), 'data'],
  ['P.IVA di 10 cifre', set('fornitore.piva', '0123456789'), 'fornitore.piva'],
  ['P.IVA con lettere', set('cliente.piva', '0987654321A'), 'cliente.piva'],
  ['CF malformato', f => { delete f.cliente.piva; f.cliente.codiceFiscale = 'RSSMRA80'; }, 'cliente.codiceFiscale'],
  ['CAP di 4 cifre', set('fornitore.indirizzo.cap', '2012'), 'fornitore.indirizzo.cap'],
  ['provincia per esteso', set('cliente.indirizzo.provincia', 'Torino'), 'cliente.indirizzo.provincia'],
  ['nazione di 3 lettere', set('cliente.indirizzo.nazione', 'ITA'), 'cliente.indirizzo.nazione'],
  ['codice destinatario di 5 caratteri', set('cliente.codiceDestinatario', 'ABC12'), 'cliente.codiceDestinatario'],
  ['XXXXXXX a cliente italiano', set('cliente.codiceDestinatario', 'XXXXXXX'), 'cliente.codiceDestinatario'],
  ['numero senza cifre', set('numero', 'FATTURA'), 'numero'],
  ['numero troppo lungo', set('numero', 'FT-2026-0000000000001'), 'numero'],
  ['aliquota IVA negativa', riga(0, { iva: -22 }), 'righe[0].iva'],
  ['aliquota IVA oltre 100', riga(0, { iva: 122 }), 'righe[0].iva'],
  ['aliquota con 3 decimali', riga(0, { iva: 22.123 }), 'righe[0].iva'],
  ['iva 0 senza natura', riga(0, { iva: 0 }), 'righe[0].natura'],
  ['natura con iva 22', riga(0, { natura: 'N4' }), 'righe[0].iva'],
  ['natura inesistente', riga(0, { iva: 0, natura: 'N9' }), 'righe[0].natura'],
  ['natura deprecata N2', riga(0, { iva: 0, natura: 'N2' }), 'righe[0].natura'],
  ['quantità zero', riga(0, { quantita: 0 }), 'righe[0].quantita'],
  ['quantità negativa', riga(0, { quantita: -1 }), 'righe[0].quantita'],
  ['aliquota come frazione (0.22)', riga(0, { iva: 0.22 }), 'righe[0].iva'],
  ['IBAN con cifra di controllo errata', set('pagamento', { iban: 'IT61X0542811101000000123456' }), 'pagamento.iban'],
  ['San Marino con XXXXXXX sostituito da codice errato', f => { f.cliente = { piva: 'SM12345', paese: 'SM', denominazione: 'Titano Srl', codiceDestinatario: 'ABC1234', indirizzo: { via: 'Via 1', comune: 'San Marino', nazione: 'SM' } }; f.righe = [{ descrizione: 'X', prezzo: 10, iva: 0, natura: 'N3.3' }]; }, 'cliente.codiceDestinatario'],
  ['sconto oltre 100%', riga(0, { sconto: 150 }), 'righe[0].sconto'],
  ['descrizione oltre 1000 caratteri', riga(0, { descrizione: 'x'.repeat(1001) }), 'righe[0].descrizione'],
  ['emoji nella descrizione', riga(0, { descrizione: 'Pizza 🍕' }), 'righe[0].descrizione'],
  ['unità di misura con simbolo m² (campo solo ASCII)', riga(0, { unitaMisura: 'm²' }), 'righe[0].unitaMisura'],
  ['numero DDT con n° (campo solo ASCII)', set('ddt', [{ numero: 'n° 15', data: '2026-05-10' }]), 'ddt.numero'],
  ['email del fornitore non valida', set('fornitore.contatti', { email: 'mario@' }), 'fornitore.contatti'],
  ['telefono troppo corto', set('fornitore.contatti', { telefono: '123' }), 'fornitore.contatti'],
  ['causale ritenuta non prevista dallo schema', set('ritenuta', { percentuale: 20, causale: 'J' }), 'ritenuta'],
  ['data anteriore al 1970', set('data', '1969-12-31'), 'data'],
  ['virgolette tipografiche nella denominazione', set('cliente.denominazione', 'Bar “Da Mario”'), 'cliente.denominazione'],
  ['prezzo con 9 decimali', riga(0, { prezzo: 0.123456789 }), 'righe[0].prezzo'],
  ['importo oltre il massimo XSD', riga(0, { prezzo: 1e13 }), 'righe[0].prezzo'],
  ['tipo documento inesistente', set('tipo', 'scontrino'), 'tipo'],
  ['tipo documento TD99', set('tipo', 'TD99'), 'tipo'],
  ['regime fiscale inesistente', set('fornitore.regimeFiscale', 'RF99'), 'fornitore.regimeFiscale'],
  ['divisa non ISO', set('divisa', 'EURO'), 'divisa'],

  // --- Ritenuta, cassa, pagamento
  ['ritenuta oltre 100%', set('ritenuta', { percentuale: 120 }), 'ritenuta'],
  ['ritenuta negativa', set('ritenuta', { percentuale: -20 }), 'ritenuta'],
  ['ritenuta senza percentuale', set('ritenuta', {}), 'ritenuta.percentuale'],
  ['tipo ritenuta inesistente', set('ritenuta', { percentuale: 20, tipo: 'RT99' }), 'ritenuta'],
  ['cassa con tipo inesistente', set('cassa', { tipo: 'TC99', percentuale: 4 }), 'cassa'],
  ['cassa senza percentuale', set('cassa', { tipo: 'TC22' }), 'cassa.percentuale'],
  ['modalità di pagamento sconosciuta', set('pagamento', { modalita: 'bitcoin' }), 'pagamento.modalita'],
  ['IBAN troppo corto', set('pagamento', { iban: 'IT60X' }), 'pagamento.iban'],
  ['scadenza in formato italiano', set('pagamento', { scadenza: '30/06/2026' }), 'pagamento.scadenza'],
  ['scadenza e rate insieme', set('pagamento', { scadenza: '2026-06-30', rate: [{ scadenza: '2026-06-30', importo: 122 }] }), 'pagamento'],
  ['rata con data errata', set('pagamento', { rate: [{ scadenza: '2026-13-01', importo: 122 }] }), 'pagamento.scadenza'],
  ['rata con importo zero', set('pagamento', { rate: [{ scadenza: '2026-06-30', importo: 0 }] }), 'pagamento.importo'],
  ['totale negativo con pagamento', f => { f.righe = [{ descrizione: 'Storno', prezzo: -100, iva: 22 }]; f.pagamento = { iban: 'IT60X0542811101000000123456' }; }, 'pagamento'],

  // --- Riferimenti
  ['ordine senza numero', set('ordine', { cig: 'Z123' }), 'ordine.numero'],
  ['CIG troppo lungo', set('ordine', { numero: 'O1', cig: 'Z'.repeat(16) }), 'ordine.cig'],
  ['fattura collegata con data errata', set('fatturaCollegata', { numero: 'FT-1', data: '2026/05/01' }), 'fatturaCollegata.data'],
  ['DDT successivo alla fattura', set('ddt', [{ numero: 'D1', data: '2026-06-01' }]), 'ddt.data'],
  ['progressivo con caratteri non ammessi', set('progressivoInvio', 'A-01'), 'progressivoInvio'],
];

describe('Simulazione — errori di chi usa la libreria', () => {
  it.each(CASI)('%s', (_, modifica, campoAtteso) => {
    const input = valida();
    modifica(input);
    expect(violazioni(input)).toEqual([]);
    const esito = creaFattura(input);
    if (esito.ok) throw new Error('accettato, atteso un errore');
    const campi = esito.errori.map(e => e.campo);
    if (!campi.includes(campoAtteso)) {
      throw new Error(`atteso errore su "${campoAtteso}", ricevuti:\n${esito.errori.map(e => `  ${e.campo}: ${e.messaggio}`).join('\n')}`);
    }
  });
});
