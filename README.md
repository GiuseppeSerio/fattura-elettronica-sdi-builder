# fattura-elettronica-sdi-builder

[![npm version](https://img.shields.io/npm/v/fattura-elettronica-sdi-builder)](https://www.npmjs.com/package/fattura-elettronica-sdi-builder)
[![npm downloads](https://img.shields.io/npm/dm/fattura-elettronica-sdi-builder)](https://www.npmjs.com/package/fattura-elettronica-sdi-builder)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/tsconfig#strict)

**Crea l'XML della fattura elettronica italiana, pronto per lo SDI, partendo da dati semplici.**
Tu indichi chi vende, chi compra e cosa. La libreria calcola i totali e controlla le regole dell'Agenzia delle Entrate prima dell'invio.

```bash
npm install fattura-elettronica-sdi-builder
```

## Esempio

```ts
import { creaFattura } from 'fattura-elettronica-sdi-builder';

const esito = creaFattura({
  fornitore: {
    piva: '01234567890',
    denominazione: 'Studio Rossi Srl',
    indirizzo: { via: 'Via Roma 1', cap: '00100', comune: 'Roma', provincia: 'RM' },
  },
  cliente: {
    piva: '09876543210',
    denominazione: 'Cliente Spa',
    codiceDestinatario: 'ABC1234',
    indirizzo: { via: 'Via Milano 10', cap: '20100', comune: 'Milano', provincia: 'MI' },
  },
  numero: 'FT-2026-001',
  righe: [
    { descrizione: 'Consulenza', quantita: 10, prezzo: 50, iva: 22 },
    { descrizione: 'Libro tecnico', prezzo: 30, iva: 4 },
  ],
  pagamento: { modalita: 'bonifico', iban: 'IT60X0542811101000000123456', scadenza: '2026-06-30' },
});

if (esito.ok) {
  esito.xml        // l'XML da inviare
  esito.nomeFile   // "IT01234567890_O8CBL.xml"
  esito.totali     // { imponibile: 530, iva: 111.2, totale: 641.2, ritenuta: 0, daPagare: 641.2 }
} else {
  esito.errori     // [{ campo: 'righe[1].iva', messaggio: '...' }]
}
```

## Cosa fa per te

- **Calcola**: righe, riepiloghi IVA per aliquota, totale, ritenuta, cassa previdenziale, importo da pagare.
- **Deduce**: formato privati/PA, codice destinatario per privati ed esteri, trasmittente, nome file SDI.
- **Controlla** le regole del tracciato e dello SDI (00419, 00422, 00425, 00471…) e segnala i problemi con il nome del tuo campo, per esempio `cliente.indirizzo.provincia`.
- **Non lancia eccezioni** e non modifica i dati che le passi.

## Ricette

[Professionista con ritenuta e cassa](./docs/ricette.md#professionista-con-ritenuta-e-cassa) ·
[Regime forfettario](./docs/ricette.md#regime-forfettario) ·
[Pubblica Amministrazione](./docs/ricette.md#fattura-alla-pubblica-amministrazione) ·
[Cliente privato](./docs/ricette.md#cliente-privato) ·
[Cliente estero](./docs/ricette.md#cliente-estero) ·
[Reverse charge](./docs/ricette.md#reverse-charge) ·
[Nota di credito](./docs/ricette.md#nota-di-credito) ·
[Pagamento a rate](./docs/ricette.md#pagamento-a-rate) ·
[Salvare il file](./docs/ricette.md#salvare-il-file)

## Documentazione

| | |
|---|---|
| [Tutti i campi di `creaFattura`](./docs/campi.md) | Cosa puoi indicare, i valori di default e cosa viene calcolato |
| [Errori e codici](./docs/errori.md) | Come leggere gli errori, i codici SDI, i tipi di documento e i regimi fiscali |
| [API completa](./docs/api-completa.md) | Per chi vuole controllare ogni campo del tracciato FatturaPA |

Funziona con Node.js 18 o superiore, in TypeScript e in JavaScript (ESM e CommonJS).

---

Segnalazioni e proposte: [issue su GitHub](https://github.com/GiuseppeSerio/fattura-elettronica-sdi-builder/issues) · [gserio95@gmail.com](mailto:gserio95@gmail.com) · Per contribuire: [CONTRIBUTING.md](./CONTRIBUTING.md) · Licenza MIT
