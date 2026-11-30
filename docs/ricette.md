# Ricette

Esempi pronti da copiare per i casi più comuni. In tutti gli esempi `fornitore` e `cliente` sono questi:

```ts
import { creaFattura } from 'fattura-elettronica-sdi-builder';
import type { Fornitore, Cliente } from 'fattura-elettronica-sdi-builder';

const fornitore: Fornitore = {
  piva: '01234567890',
  denominazione: 'Studio Rossi Srl',
  indirizzo: { via: 'Via Roma 1', cap: '00100', comune: 'Roma', provincia: 'RM' },
};

const cliente: Cliente = {
  piva: '09876543210',
  denominazione: 'Cliente Spa',
  codiceDestinatario: 'ABC1234',
  indirizzo: { via: 'Via Milano 10', cap: '20100', comune: 'Milano', provincia: 'MI' },
};
```

- [Fattura con più aliquote e sconto](#fattura-con-più-aliquote-e-sconto)
- [Professionista con ritenuta e cassa](#professionista-con-ritenuta-e-cassa)
- [Rivalsa INPS 4%](#rivalsa-inps-4)
- [Regime forfettario](#regime-forfettario)
- [Fattura alla Pubblica Amministrazione](#fattura-alla-pubblica-amministrazione)
- [Cliente privato](#cliente-privato)
- [Cliente estero](#cliente-estero)
- [Reverse charge](#reverse-charge)
- [Nota di credito](#nota-di-credito)
- [Pagamento a rate](#pagamento-a-rate)
- [Trasmissione tramite intermediario](#trasmissione-tramite-intermediario)
- [Salvare il file](#salvare-il-file)
- [Gestire gli errori](#gestire-gli-errori)

---

## Fattura con più aliquote e sconto

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-002',
  righe: [
    { descrizione: 'Licenza software', quantita: 3, prezzo: 99.90, sconto: 10, iva: 22 },
    { descrizione: 'Manuale tecnico', prezzo: 30, iva: 4 },
  ],
  pagamento: { iban: 'IT60X0542811101000000123456', scadenza: '2026-06-30' },
});
// totali → imponibile 299.73, iva 60.54, totale 360.27
```

## Professionista con ritenuta e cassa

Ingegnere persona fisica, Inarcassa 4%, ritenuta d'acconto 20%.

```ts
const esito = creaFattura({
  fornitore: {
    nome: 'Mario', cognome: 'Rossi', codiceFiscale: 'RSSMRA80A01H501Z',
    piva: '01234567890',
    indirizzo: { via: 'Via Roma 1', cap: '00100', comune: 'Roma', provincia: 'RM' },
  },
  cliente,
  tipo: 'parcella',
  numero: 'P-2026-001',
  righe: [{ descrizione: 'Progettazione impianto', prezzo: 1000, iva: 22 }],
  cassa: { tipo: 'TC04', percentuale: 4 },
  ritenuta: { percentuale: 20 },
  pagamento: { iban: 'IT60X0542811101000000123456' },
});
// totali → imponibile 1040, iva 228.80, totale 1268.80, ritenuta 200, daPagare 1068.80
// Tipo ritenuta RT01 (persona fisica) dedotto in automatico
```

## Rivalsa INPS 4%

Per chi è iscritto alla Gestione Separata. La rivalsa entra nella base della ritenuta.

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-003',
  righe: [{ descrizione: 'Consulenza', prezzo: 1000, iva: 22 }],
  cassa: { tipo: 'TC22', percentuale: 4 },
  ritenuta: { percentuale: 20 },
});
// totali → ritenuta 208 (20% di 1000 + 40)
```

## Regime forfettario

Le righe senza `iva` diventano automaticamente N2.2 con il riferimento normativo del forfettario: L. 190/2014 per le fatture fino al 2026, artt. 232-243 del D.Lgs. 117/2026 (nuovo TUIR) dal 1° gennaio 2027. Sopra 77,47 € serve di norma il bollo. Vale lo stesso per ODV e APS in regime forfetario (`regimeFiscale: 'RF21'`, art. 86 D.Lgs. 117/2017).

```ts
const esito = creaFattura({
  fornitore: { ...fornitore, regimeFiscale: 'RF19' },
  cliente,
  numero: 'FT-2026-004',
  righe: [{ descrizione: 'Sviluppo sito web', prezzo: 800 }],
  bollo: true,
});
// Senza bollo: true, esito.avvisi ti ricorda di verificarlo
```

## Fattura alla Pubblica Amministrazione

Il codice ufficio di 6 caratteri attiva il formato FPA12. CIG e CUP vanno nell'ordine (o nel contratto).

```ts
const esito = creaFattura({
  fornitore,
  cliente: {
    codiceFiscale: '80012345678',   // le PA hanno spesso solo il codice fiscale
    denominazione: 'Comune di Esempio',
    codiceDestinatario: 'UFABCD',
    indirizzo: { via: 'Piazza Municipio 1', cap: '00100', comune: 'Roma', provincia: 'RM' },
  },
  numero: 'PA-2026-001',
  righe: [{ descrizione: 'Manutenzione', prezzo: 500, iva: 22 }],
  ordine: { numero: 'ORD-55', data: '2026-04-01', cig: 'Z1234567890', cup: 'B12C34000000001' },
  esigibilitaIva: 'split',
  pagamento: { iban: 'IT60X0542811101000000123456' },
});
// Split payment: daPagare = 500 (l'IVA la versa la PA)
```

## Cliente privato

Senza partita IVA basta il codice fiscale; il codice destinatario diventa `0000000`.

```ts
const esito = creaFattura({
  fornitore,
  cliente: {
    nome: 'Anna', cognome: 'Bianchi', codiceFiscale: 'BNCNNA80A41H501U',
    indirizzo: { via: 'Via Po 2', cap: '10100', comune: 'Torino', provincia: 'TO' },
  },
  numero: 'FT-2026-005',
  righe: [{ descrizione: 'Riparazione', prezzo: 120, iva: 22 }],
});
```

## Cliente estero

Il codice destinatario diventa `XXXXXXX` e il CAP, se manca, `00000`.

```ts
const esito = creaFattura({
  fornitore,
  cliente: {
    piva: 'DE123456789', paese: 'DE', denominazione: 'Kunde GmbH',
    indirizzo: { via: 'Hauptstraße 1', comune: 'Berlin', nazione: 'DE' },
  },
  numero: 'FT-2026-006',
  righe: [{
    descrizione: 'Consulenza', prezzo: 1000, iva: 0,
    natura: 'N2.1', riferimentoNormativo: 'Art. 7-ter DPR 633/72',
  }],
});
```

## Reverse charge

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-007',
  righe: [{
    descrizione: 'Lavori edili in subappalto', prezzo: 5000, iva: 0,
    natura: 'N6.3', riferimentoNormativo: 'Art. 17 c. 6 lett. a DPR 633/72',
  }],
});
```

## Nota di credito

```ts
const esito = creaFattura({
  fornitore, cliente,
  tipo: 'nota di credito',
  numero: 'NC-2026-001',
  fatturaCollegata: { numero: 'FT-2026-001', data: '2026-05-18' },
  righe: [{ descrizione: 'Storno parziale', prezzo: 100, iva: 22 }],
});
```

## Pagamento a rate

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-008',
  righe: [{ descrizione: 'Fornitura', prezzo: 1000, iva: 22 }],
  pagamento: {
    modalita: 'riba',
    rate: [
      { scadenza: '2026-06-30', importo: 610 },
      { scadenza: '2026-07-31', importo: 610 },
    ],
  },
});
```

## Trasmissione tramite intermediario

Se il file lo invia il commercialista o un intermediario, indica il suo codice fiscale come trasmittente.

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-009',
  righe: [{ descrizione: 'Consulenza', prezzo: 100, iva: 22 }],
  trasmittente: { codice: 'RSSMRA80A01H501Z' },
});
```

## Salvare il file

```ts
import { writeFileSync } from 'node:fs';

const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-010',
  righe: [{ descrizione: 'Consulenza', prezzo: 100, iva: 22 }],
});

if (esito.ok) {
  writeFileSync(esito.nomeFile, esito.xml, 'utf8');   // es. IT01234567890_O8CBL.xml
}
```

## Gestire gli errori

```ts
const esito = creaFattura({
  fornitore, cliente,
  numero: 'FT-2026-011',
  righe: [{ descrizione: 'Consulenza', prezzo: 100, iva: 0 }],   // manca la natura
});

if (!esito.ok) {
  for (const e of esito.errori) console.log(`${e.campo}: ${e.messaggio}`);
  // righe[0].natura: Natura obbligatoria quando AliquotaIVA è 0
}
```

Tutti i codici sono spiegati in [errori e codici](./errori.md).
