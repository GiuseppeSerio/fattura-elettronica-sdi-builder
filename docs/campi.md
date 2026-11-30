# `creaFattura` — tutti i campi

```ts
import { creaFattura } from 'fattura-elettronica-sdi-builder';

const esito = creaFattura(dati, { leggibile: true });
```

Sono obbligatori solo **`fornitore`, `cliente`, `numero` e `righe`**. Tutto il resto è facoltativo oppure viene calcolato.

- [Cosa viene calcolato](#cosa-viene-calcolato)
- [Fattura](#fattura)
- [Fornitore](#fornitore) · [Cliente](#cliente) · [Indirizzo](#indirizzo)
- [Righe](#righe)
- [Ritenuta](#ritenuta) · [Cassa](#cassa)
- [Pagamento](#pagamento)
- [Riferimenti: ordine, contratto, fattura collegata, DDT](#riferimenti)
- [Esito](#esito)

---

## Cosa viene calcolato

| Non devi scrivere | Come viene ottenuto |
|---|---|
| Numero di riga | Progressivo 1, 2, 3… |
| Prezzo totale di riga | `prezzo × quantità − sconto`, arrotondato al centesimo |
| Riepiloghi IVA | Uno per ogni aliquota/natura, con imponibile e imposta |
| Totale documento | Imponibile + IVA |
| Ritenuta | `percentuale` × righe soggette (+ rivalsa INPS) |
| Contributo cassa | `percentuale` × imponibile delle righe |
| Importo da pagare | Totale − ritenuta (− IVA in split payment) |
| Formato | `FPA12` se il codice destinatario ha 6 caratteri, altrimenti `FPR12` |
| Codice destinatario | `0000000` per clienti italiani, `XXXXXXX` per clienti esteri |
| Trasmittente | Il fornitore stesso |
| Progressivo invio e nome file | Dedotti da anno, sezionale e numero (vedi sotto) |
| Data | Oggi, se omessa |

---

## Fattura

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `fornitore` | [Fornitore](#fornitore) | — | **Obbligatorio** |
| `cliente` | [Cliente](#cliente) | — | **Obbligatorio** |
| `numero` | `string` | — | **Obbligatorio**. Deve contenere almeno una cifra, max 20 caratteri |
| `righe` | [`Riga[]`](#righe) | — | **Obbligatorio**, almeno una |
| `data` | `string` | oggi | `YYYY-MM-DD` |
| `tipo` | `string` | `"fattura"` | `"fattura"`, `"acconto"`, `"nota di credito"`, `"nota di debito"`, `"parcella"`, `"differita"` oppure un codice `TD01`–`TD06` / `TD16`–`TD29` |
| `causale` | `string \| string[]` | — | Descrizione libera del documento |
| `ritenuta` | [Ritenuta](#ritenuta) | — | |
| `cassa` | [Cassa](#cassa) | — | |
| `bollo` | `boolean` | `false` | Aggiunge il bollo virtuale da 2 € |
| `pagamento` | [Pagamento](#pagamento) | — | |
| `esigibilitaIva` | `string` | — | `"immediata"`, `"differita"`, `"split"` (scissione dei pagamenti) |
| `ordine`, `contratto`, `convenzione` | [Riferimento](#riferimenti) | — | Con `cig` e `cup` per la PA |
| `fatturaCollegata` | `{ numero, data? }` | — | Per note di credito/debito |
| `ddt` | `{ numero, data }[]` | — | Documenti di trasporto |
| `divisa` | `string` | `"EUR"` | Codice ISO 4217 |
| `progressivoInvio` | `string` | dedotto | Max 10 caratteri alfanumerici, vedi [nome file](#nome-file) |
| `trasmittente` | `{ paese?, codice }` | il fornitore | Se un intermediario trasmette per conto del fornitore |

---

## Fornitore

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `piva` | `string` | — | **Obbligatorio**. 11 cifre; sono accettati anche il prefisso `IT` e gli spazi |
| `denominazione` | `string` | — | Ragione sociale. In alternativa `nome` + `cognome` |
| `nome`, `cognome` | `string` | — | Per persone fisiche (professionisti, ditte individuali) |
| `codiceFiscale` | `string` | — | |
| `regimeFiscale` | `string` | `"RF01"` | `"RF19"` (forfetario) e `"RF21"` (forfetario ODV/APS, art. 86 CTS): le righe senza `iva` diventano N2.2 con il riferimento normativo. Per RF19 il riferimento segue la data: L. 190/2014 fino al 2026, artt. 232-243 D.Lgs. 117/2026 dal 2027 |
| `indirizzo` | [Indirizzo](#indirizzo) | — | **Obbligatorio** |
| `paese` | `string` | `"IT"` | Paese della partita IVA |
| `rea` | `{ ufficio, numero, capitaleSociale?, socioUnico?, inLiquidazione? }` | — | Iscrizione al registro imprese |
| `contatti` | `{ telefono?, email? }` | — | |

## Cliente

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `piva` | `string` | — | Omettila per un privato (serve il `codiceFiscale`) |
| `codiceFiscale` | `string` | — | Obbligatorio per i privati italiani |
| `denominazione` | `string` | — | In alternativa `nome` + `cognome` |
| `indirizzo` | [Indirizzo](#indirizzo) | — | **Obbligatorio** |
| `codiceDestinatario` | `string` | `0000000` / `XXXXXXX` | 7 caratteri (codice SDI) oppure 6 (codice ufficio PA → FPA12) |
| `pec` | `string` | — | Se il cliente riceve via PEC |
| `paese` | `string` | `indirizzo.nazione` o `"IT"` | Per un cliente estero, es. `"DE"` |

## Indirizzo

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `via` | `string` | — | **Obbligatorio** |
| `civico` | `string` | — | |
| `cap` | `string` | `"00000"` all'estero | 5 cifre in Italia |
| `comune` | `string` | — | **Obbligatorio** |
| `provincia` | `string` | — | Sigla di 2 lettere, obbligatoria in Italia |
| `nazione` | `string` | `"IT"` | Codice ISO di 2 lettere |

---

## Righe

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `descrizione` | `string` | — | **Obbligatorio** |
| `prezzo` | `number` | — | **Obbligatorio**. Prezzo unitario IVA esclusa |
| `iva` | `number` | — | **Obbligatorio** (tranne in regime forfettario). Aliquota: `22`, `10`, `5`, `4`, `0` |
| `natura` | `string` | — | Obbligatoria se `iva` è `0`: es. `"N2.2"`, `"N4"`, `"N6.7"` |
| `riferimentoNormativo` | `string` | — | Norma che giustifica l'operazione senza IVA |
| `quantita` | `number` | 1 | |
| `unitaMisura` | `string` | — | Es. `"ore"`, `"pz"` |
| `sconto` | `number` | — | Percentuale |
| `codice` | `string` | — | Codice articolo interno |
| `soggettaRitenuta` | `boolean` | `true` se c'è una `ritenuta` | Metti `false` per escludere una riga, es. spese anticipate |
| `dataInizio`, `dataFine` | `string` | — | Periodo di riferimento |

---

## Ritenuta

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `percentuale` | `number` | — | **Obbligatorio**, es. `20` |
| `tipo` | `string` | `RT01` per persone fisiche, `RT02` per persone giuridiche | |
| `causale` | `string` | `"A"` | Causale del modello 770 |

L'importo viene calcolato sulle righe soggette, più il contributo cassa se è soggetto a ritenuta. Il totale documento resta **al lordo** della ritenuta; il netto va nel pagamento.

## Cassa

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `tipo` | `string` | — | **Obbligatorio**: `"TC22"` rivalsa INPS, `"TC04"` Inarcassa, ecc. |
| `percentuale` | `number` | — | **Obbligatorio**, es. `4` |
| `iva` | `number` | aliquota delle righe | Obbligatoria solo se le righe hanno aliquote diverse |
| `natura` | `string` | — | Se `iva` è `0` |
| `soggettaRitenuta` | `boolean` | `true` per `TC22`, `false` per le altre casse | |

---

## Pagamento

| Campo | Tipo | Default | Note |
|---|---|---|---|
| `modalita` | `string` | `"bonifico"` | `"contanti"`, `"assegno"`, `"assegno circolare"`, `"bonifico"`, `"carta"`, `"rid"`, `"riba"`, `"mav"`, `"bollettino postale"`, `"sdd"`, `"pagopa"` oppure `MP01`–`MP23` |
| `iban` | `string` | — | Spazi ammessi |
| `scadenza` | `string` | — | `YYYY-MM-DD`, pagamento unico |
| `rate` | `{ scadenza, importo }[]` | — | In alternativa a `scadenza`; se la somma non torna ricevi un avviso |
| `istituto` | `string` | — | Nome della banca |
| `beneficiario` | `string` | — | |

L'importo del pagamento unico è calcolato: totale − ritenuta (− IVA in split payment).

---

## Riferimenti

`ordine`, `contratto` e `convenzione` accettano `{ numero, data?, cig?, cup? }`. Per le fatture alla PA il CIG e il CUP vanno qui.

`fatturaCollegata` accetta `{ numero, data? }`; `ddt` accetta `[{ numero, data }]`.

---

## Esito

```ts
type EsitoFattura =
  | { ok: true;  xml: string; nomeFile: string; totali: Totali; avvisi: string[]; fattura: FatturaElettronica }
  | { ok: false; errori: ErroreFattura[]; avvisi: string[] };
```

| Campo | Contenuto |
|---|---|
| `xml` | L'XML pronto da inviare a SDI |
| `nomeFile` | Nome nel formato SDI, es. `IT01234567890_O8CBL.xml` |
| `totali` | `{ imponibile, iva, totale, ritenuta, daPagare }` |
| `avvisi` | Segnalazioni non bloccanti, es. bollo probabilmente dovuto |
| `fattura` | La fattura nel tracciato FatturaPA completo, per salvarla o rielaborarla con l'[API completa](./api-completa.md) |
| `errori` | `{ campo, messaggio, codice, campoXml }[]` — vedi [errori](./errori.md) |

`creaFattura` non lancia eccezioni e non modifica i dati che le passi.

### Nome file

SDI scarta i file con un nome già ricevuto. Il progressivo del nome file viene dedotto in modo **deterministico** (la stessa fattura produce sempre lo stesso nome) da anno, sezionale (le lettere del numero, es. `FT`, `NC`) e ultimo gruppo di cifre del numero. Sezionali diversi con lo stesso numero producono nomi diversi.

Se ti serve una garanzia assoluta di unicità, per esempio con più di 99.999 fatture l'anno per sezionale, passa `progressivoInvio` da un tuo contatore (max 5 caratteri per usarlo anche nel nome file).
