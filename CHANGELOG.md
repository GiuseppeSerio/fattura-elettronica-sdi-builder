# Changelog

Tutte le modifiche significative a questo progetto sono documentate in questo file.  
Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.0.0/) e il progetto adotta il [Semantic Versioning](https://semver.org/lang/it/).

---

## [Non rilasciato]

> Contiene una modifica incompatibile (`applyDefaults` non muta più l'input): da rilasciare come **2.0.0**.

### Specifiche tecniche 1.10 (schema `Schema_VFPR12_v1.2.4`, utilizzabili dall'11 gennaio 2027)
- **Nuovo regime fiscale `RF21`**: forfetario degli enti del Terzo settore (art. 86 D.Lgs. 117/2017).
- **Causali di pagamento allineate allo schema**: rimosse `J`, `K`, `V2`, che lo schema non prevede (generavano file scartati). `Z` resta esclusa perché non più valida dal 2021.
- **Tipo di ritenuta corretto**: lo schema definisce `RT01` = persone fisiche e `RT02` = persone giuridiche. `creaFattura` e la documentazione li assegnavano al contrario.
- **Nuovi controlli sui limiti dello schema**: `NumeroLinea` e `RiferimentoNumeroLinea` 1–9999, `NumeroColli` 1–9999, `GiorniTerminiPagamento` 0–999, `RiferimentoFase` 1–999, pesi fino a 9999.99, data del documento dal 1970-01-01, telefono/fax 5–12 caratteri, email dei contatti.
- **Campi solo ASCII**: 26 campi dello schema (es. `UnitaMisura`, `NumeroDDT`, `NumeroCivico`, `Titolo`, `CodiceCIG`) non ammettono lettere accentate né simboli come `²` o `°`: ora vengono segnalati.
- Descrizioni dei regimi aggiornate ai riferimenti del D.Lgs. 10/2026 e D.Lgs. 117/2026 riportati nello schema.
- **`creaFattura` e i regimi forfetari**:
  - RF19: il riferimento normativo automatico segue la data della fattura. Fino al 31/12/2026 resta l'art. 1, commi 54-89, L. 190/2014; dal 1° gennaio 2027 diventa artt. 232-243 del D.Lgs. 117/2026 (nuovo TUIR).
  - RF21 (ODV/APS, art. 86 Codice del Terzo settore): stesso trattamento dell'RF19, con natura N2.2 come indicato dalla circolare AdE 1/E/2026.

### Novità: API semplice
- **`creaFattura(dati)`**: crea la fattura da dati con nomi da gestionale (`fornitore`, `cliente`, `righe`, `pagamento`…) e calcola da sola righe, riepiloghi IVA, totale, ritenuta, cassa, importo da pagare, formato FPR12/FPA12, codice destinatario, progressivo e nome file SDI. Restituisce `xml`, `nomeFile`, `totali`, `avvisi` oppure `errori` con il nome del campo dell'input (es. `righe[1].iva`). Passa dalla stessa validazione completa dell'API di basso livello.
- **`generaXml(input)`**: `applyDefaults` + `validate` + `buildXml` in una chiamata per chi usa il tracciato completo.
- **Documentazione riorganizzata**: README di una schermata, [ricette](./docs/ricette.md), [riferimento dei campi](./docs/campi.md), [errori e codici](./docs/errori.md), [API completa](./docs/api-completa.md). `npm run docs:check` esegue ogni esempio della documentazione (anche prima della pubblicazione).

### ⚠️ Breaking
- **`TIPO_DOCUMENTO` non contiene più `TD07`–`TD11`**: sono codici della fattura semplificata (FSM10) e del vecchio esterometro, non validi nel tracciato ordinario. Ora vengono rifiutati con una spiegazione (vedi `TIPO_DOCUMENTO_NON_ORDINARIO`).
- **`applyDefaults` non modifica più l'oggetto in input**: lavora su una copia e restituisce un nuovo oggetto. Usare sempre il valore restituito (`const fattura = applyDefaults(input)`).

### Corretto
- **Builder — sezioni scartate in silenzio**: ora vengono emessi, nell'ordine XSD, `DatiCassaPrevidenziale`, `ScontoMaggiorazione` di documento, `DatiOrdineAcquisto` / `DatiContratto` / `DatiConvenzione` / `DatiRicezione` / `DatiFattureCollegate` (quindi **CIG e CUP**), `DatiSAL`, `DatiTrasporto`, `FatturaPrincipale`, `DatiVeicoli`, i dati del quietanzante, `RappresentanteFiscale` (cedente e cessionario), `TerzoIntermediarioOSoggettoEmittente`, `Titolo` / `CodEORI` del cessionario.
- **Builder — formato numerico**: formatter unico conforme all'XSD; `CapitaleSociale` e `AltriDatiGestionali.RiferimentoNumero` non escono più senza decimali; `ScontoMaggiorazione.Importo` non viene più troncato a 2 decimali.
- **Builder — Anagrafica**: rispettata la choice XSD `Denominazione | Nome+Cognome`.
- **`ImportoTotaleDocumento`**: non sottrae più la ritenuta d'acconto (il totale documento è al lordo; il netto va in `ImportoPagamento`); il bollo è accettato incluso o escluso.
- **SDI 00422** controllato per singola aliquota/natura invece che sul totale; la cassa previdenziale con `Ritenuta = SI` non è più esclusa dall'imponibile.
- **Arrotondamento** half-up robusto al floating-point per `Imposta` e `PrezzoTotale` (prima, ad es., 1,45 × 10% → 0,14).
- **Codice fiscale omocodico** non più rifiutato.
- **Numero documento** allineato all'XSD (spazi e `_` ammessi).
- `DatiBollo.ImportoBollo` opzionale come da schema 1.2.2.
- **Pacchetto npm**: il campo `module` puntava a `dist/index.esm.js`, inesistente (tsup genera `index.mjs`): i bundler ESM non risolvevano il pacchetto. Corretto e aggiunta la mappa `exports` per import/require con i relativi tipi.
- **Data di default** calcolata nel fuso orario locale (prima UTC: in Italia tra mezzanotte e l'1/le 2 veniva usato il giorno precedente).

### Aggiunto
- **SDI 00419**: ogni aliquota/natura usata da linee o cassa deve avere un `DatiRiepilogo`.
- **SDI 00425**: il `Numero` documento deve contenere almeno una cifra.
- `CodiceDestinatario = "XXXXXXX"` verso un cessionario italiano segnalato come errore (SDI 00313).
- **Controllo del set di caratteri** (solo Basic Latin + Latin-1) su tutti i campi testuali, con suggerimento del sostituto (`€` → `EUR`).
- Validazione delle lunghezze di `Anagrafica.Titolo` (2–10) e `CodEORI` (13–17).
- Test di copertura del builder (tutti i campi opzionali, ordine XSD, formato decimali) e regressioni dedicate: 248 test totali.

### Simulazione d'uso (nuova suite `__tests__/simulazione`)
- **21 realtà** con totali calcolati a mano: idraulico, forfettario con rivalsa INPS, avvocato con CPA e spese art. 15, medico esente con ritenuta, ingegnere, fornitore PA con split payment, grossista con DDT e quantità decimali, edilizia in reverse charge, clienti UE/USA/Spagna/San Marino, note di credito, abbuoni, acconti, rate, intermediario, condominio, dollari, 200 righe.
- **76 errori tipici** di chi integra la libreria (dati mancanti, numeri come testo, date in formato italiano, P.IVA errate, aliquote come frazione, IBAN sbagliati…): ognuno deve dare un errore sul campo giusto, mai un'eccezione.
- **Fuzzing con fast-check** (seed fisso, riproducibile): fatture casuali realistiche, input rovinati e valori arbitrari, con invarianti su totali, riepiloghi, XML ben formato, determinismo e immutabilità dell'input. Esplorazione più profonda: `FUZZ_RUNS=20000 FUZZ_SEED=123 npm run test:simulazione`.

### Corretto (dalla simulazione)
- `validate`, `applyDefaults` e `generaXml` non lanciano mai eccezioni, anche con strutture rovinate.
- Limiti numerici dell'XSD: cifre intere (Amount 11, Quantita 12, Rate 3) e segno (Quantita e percentuali non negative).
- IBAN: lunghezza minima XSD e cifra di controllo.
- AliquotaIVA oltre 100 o espressa come frazione (SDI 00424).
- San Marino: codice destinatario `2R4GTO8`.
- `creaFattura`: controllo dei tipi con suggerimenti, base della cassa senza le spese N1 (`Riga.soggettaCassa`), errore chiaro per importi da pagare ≤ 0.

### Rimosso
- Errore su `DataScadenzaPagamento` precedente alla `Data` del documento: non è una regola SDI ed esistono casi legittimi.

### Interno
- Validatori condivisi deduplicati (`sconto.rules.ts`, `indirizzo.rules.ts`), `npm run lint` pulito, `try.ts` fuori dal repository.

---

## [0.1.3] — 2026-05-29

### Aggiunto
- **Suite di test riorganizzata in test-pyramid** (188 test totali, 15 suite):
  - `__tests__/unit/` — funzioni pure isolate (57 test)
  - `__tests__/integration/` — singolo modulo end-to-end, mirror di `src/validator/rules/` (61 test)
  - `__tests__/e2e/` — pipeline completa, scenari realistici + regressions (70 test)
  - `__tests__/fixtures/` e `__tests__/helpers/` con builder (`headerIT()`, `linea()`, `riep()`, `pagamento()`, `bodyStd()`, `fattura()`, `expectOk()`, `expectErr()`) e asserzioni condivise
- **Script `npm` per livello**: `test:unit`, `test:integration`, `test:e2e` (oltre a `test` complessivo); `test:watch` ora limita a unit+integration per velocità
- **Test integration per `applyDefaults()`** (10 test) — colmato gap totalmente scoperto
- **Enum centralizzati in `src/enums.ts`** come singola fonte di verità (12 enum: `FORMATO_TRASMISSIONE`, `REGIME_FISCALE`, `TIPO_DOCUMENTO`, `TIPO_RITENUTA`, `TIPO_CASSA`, `CAUSALE_PAGAMENTO`, `TIPO_CESSIONE_PRESTAZIONE`, `NATURA`, `NATURA_DEPRECATA`, `ESIGIBILITA_IVA`, `MODALITA_PAGAMENTO`, `CONDIZIONI_PAGAMENTO`), esportati pubblicamente in `src/index.ts`
- **Validazione enum `NATURA`** runtime su `DettaglioLinee.Natura`, `DatiRiepilogo.Natura`, `DatiCassaPrevidenziale.Natura` (prima nessun controllo sui codici)
- **Validazione enum `EsigibilitaIVA`** (era dichiarata ma `enumValue` mai chiamato)
- **Cross-check date**:
  - `DataScadenzaPagamento` ≥ `Data` del documento
  - `DataDDT` ≤ `Data` del documento
- **Unicità `Numero` fattura** all'interno di un lotto multi-body
- **Unicità `DatiRiepilogo`** per coppia `(AliquotaIVA, Natura, EsigibilitaIVA)`
- **Validazione calendaristica delle date**: `2026-02-31` o `2026-13-01` ora rilevate come inesistenti, non solo verificate per pattern
- **Validazione formato base64** per `Allegati.Attachment`
- **Validazione `GiorniTerminiPagamento ≥ 0`**
- **Lotto vuoto rilevato**: `FatturaElettronicaBody = []` ora emette `EMPTY_COLLECTION`
- **Documento `CONTRIBUTING.md`** con setup, architettura, helper di validazione, guida per aggiungere regole e blocchi XML
- **README rinnovato**: badge npm/license/TS strict, sezione "Why this library", "Requirements"

### Modificato
- **`validator/rules/` riorganizzato per simmetria header/body**:
  - Nuova cartella `rules/header/` contenente `trasmissione.rules.ts`, `cedente.rules.ts`, `cessionario.rules.ts`
  - Nuovo `rules/header.rules.ts` per le cross-rules dell'header (`validateCodiceDestinatario` estratta da `header.validator.ts`)
  - `header.validator.ts` torna a essere orchestratore puro (11 righe, prima 65)
- **`numericField`** ora arrotonda il valore a `maxDecimals` prima del confronto, distinguendo rumore floating-point da decimali reali tramite soglia epsilon-relativa
- **`dateFormat`** ora valida anche la semantica calendaristica via `new Date(value+'T00:00:00Z')` + round-trip `toISOString()`
- **Tolleranze coherence-check ora float-robust** (arrotondamento della differenza a 2 decimali prima del confronto): `PrezzoTotale` (SDI 00423), `Imposta`, `ImponibileImporto` (SDI 00422), `ImportoTotaleDocumento`
- **CAP estero** ammette fino a 10 caratteri (era max 5): supporta UK `SW1A1AA`, CA `K1A0B1`, ecc.
- `types/common.ts` ora re-esporta i type literal da `src/enums.ts` (eliminata la duplicazione fra type e runtime)

### Risolto
- `NaN` e `Infinity` in qualsiasi campo numerico ora rifiutati esplicitamente (es. `PrezzoUnitario=NaN`, `ImportoPagamento=NaN`) — prima passavano silenziosamente
- Valori float derivati da somma (`0.1 + 0.2 = 0.30000000000000004`) non generano più falsi positivi di "17 decimali" su campi con `maxDecimals` ≤ 8
- Tolleranza `PrezzoTotale` al limite (`Math.abs(100.01 - 100) = 0.010000000000005`) non emette più falso negativo SDI 00423
- `AliquotaIVA` negativa in `DatiRiepilogo` ora rilevata (prima controllata solo in `DettaglioLinee`)
- `Natura` con codice inesistente (`'XYZ'`) ora rifiutata (prima nessun controllo enum)
- `EsigibilitaIVA = 'X'` ora rifiutata
- `Numero` fattura duplicato all'interno di un lotto multi-body ora rilevato
- `DatiRiepilogo` con stessa coppia `(AliquotaIVA, Natura, EsigibilitaIVA)` ripetuta ora rilevato
- Date impossibili come `2026-02-31` o `2026-13-01` ora rilevate (prima superavano il check pattern)
- `Allegati.Attachment` con caratteri non-base64 ora rifiutato
- `GiorniTerminiPagamento` negativo ora rilevato
- CAP esteri di 7 caratteri (UK) non più rifiutati come "troppo lunghi"
- `DataScadenzaPagamento` precedente alla `Data` del documento ora rilevata
- `DataDDT` successiva alla `Data` del documento ora rilevata
- Lotto vuoto `FatturaElettronicaBody = []` ora rilevato come `EMPTY_COLLECTION`

---

## [0.1.2] — 2026-05-27

### Aggiunto
- **Controlli coerenza importi**:
  - `PrezzoTotale` per ogni linea verificato vs `PrezzoUnitario × Quantita` con applicazione cascata di `ScontoMaggiorazione` (tolleranza ±0.01, SDI 00423)
  - `AliquotaIVA` non può essere negativa
  - `ImponibileImporto` in ogni riga di `DatiRiepilogo` verificato vs somma `PrezzoTotale` delle linee con stessa aliquota/natura + casse + spese accessorie + arrotondamento (tolleranza ±1.00, SDI 00422)
  - `ImportoTotaleDocumento` verificato vs `Σ(ImponibileImporto+Imposta) − ImportoRitenuta + ImportoBollo + Arrotondamento` (tolleranza ±1.00)
  - `ImportoPagamento` deve essere > 0
- **`applyDefaults()`** — funzione di deduzione automatica dei campi derivabili:
  - `DatiTrasmissione.IdTrasmittente` ← `CedentePrestatore.IdFiscaleIVA`
  - `DatiTrasmissione.FormatoTrasmissione` ← `"FPR12"` se assente
  - `DatiTrasmissione.CodiceDestinatario` ← `"XXXXXXX"` per cessionari esteri
  - `CessionarioCommittente.IdFiscaleIVA.IdCodice` ← `"OO99999999999"` per extra-UE senza codice
  - `CessionarioCommittente.Sede.CAP` ← `"00000"` per paesi senza CAP
  - `DatiGeneraliDocumento.Divisa` ← `"EUR"`
  - `DatiGeneraliDocumento.Data` ← data odierna
  - `DatiRiepilogo.Imposta` ← calcolata automaticamente
- Tipo `FatturaElettronicaInput` con campi deducibili opzionali
- Helper `enumValue()` per validazione enum a runtime
- File `src/validator/rules/enums.ts` con tutti i valori ammessi a runtime
- Nuovi tipi esportati: `TipoRitenuta`, `TipoCassa`, `CausalePagamento`, `TipoCessionePrestazione`

### Modificato
- **Validazioni enum complete** per i campi che prima usavano solo pattern regex:
  - `TipoDocumento` — enum completo TD01–TD29 con descrizioni
  - `RegimeFiscale` — enum completo RF01–RF20 (aggiunto RF20)
  - `TipoRitenuta` — enum RT01–RT06 (aggiunti RT05, RT06)
  - `TipoCassa` — enum TC01–TC22 (prima regex generica `TC\d{2}`)
  - `CausalePagamento` — enum completo A–ZO (prima regex `[A-Z0-9]{1,2}`)
  - `ModalitaPagamento` — enum MP01–MP23
  - `CondizioniPagamento` — enum TP01–TP03
  - `TipoCessionePrestazione` — enum SC/AB/AC/PR (aggiunto PR)
- **Regole Natura** più precise:
  - `Natura` presente → `AliquotaIVA` deve essere `0` (SDI 00401 / SDI 00430)
  - Codici `N2`, `N3`, `N6` segnalati come deprecati (SDI 00445) — richiedono sottocodice
  - `EsigibilitaIVA = "S"` incompatibile con `Natura = N6.*` (SDI 00420)
- **Validazioni cross-field TipoDocumento** (SDI 00471–00476):
  - TD01/TD06/TD24/TD25: almeno un soggetto con `IdPaese = "IT"`
  - TD16–TD20/TD22–TD23/TD28: cedente ≠ cessionario
  - TD17–TD19: cedente non può avere `IdPaese = "IT"`
  - TD21/TD27: cedente = cessionario; TD21 vieta `AliquotaIVA = 0`
  - TD28: cedente deve avere `IdPaese = "SM"`
  - TD16–TD20/TD22–TD23/TD28–TD29: cessionario deve avere `IdFiscaleIVA`
- Tipi `DatiRitenuta.TipoRitenuta` e `DatiRitenuta.CausalePagamento` ora usano i nuovi union type
- Tipo `DatiCassaPrevidenziale.TipoCassa` ora usa `TipoCassa` invece di `string`
- Tipo `DettaglioLinee.TipoCessionePrestazione` include `"PR"`

---

## [0.1.0] — 2026-05-18

### Aggiunto
- Struttura progetto TypeScript con tsup (CJS + ESM + `.d.ts`)
- API pubblica: `buildXml()` e `validate()` con pattern `Result<T, E>`
- Tipi completi per FatturaPA v1.7.1 Header e Body
- Builder XML modulare (`src/builder/sections/`)
- Validator modulare (`src/validator/rules/` + `src/validator/rules/body/`)
- Validazione Header:
  - `DatiTrasmissione`: IdTrasmittente, ProgressivoInvio, FormatoTrasmissione, CodiceDestinatario
  - `CodiceDestinatario` cross-field: 6 char FPA12, 7 char FPR12, `"XXXXXXX"` per esteri
  - `CedentePrestatore` / `CessionarioCommittente`: P.IVA, CF, Anagrafica, Sede, Indirizzo
  - Placeholder `"OO99999999999"` per cessionari extra-UE senza identificativo
- Validazione Body:
  - `DatiGeneraliDocumento`: TipoDocumento, Divisa ISO 4217, Data, Numero fattura
  - `DatiRitenuta`, `DatiBollo`, `DatiCassaPrevidenziale`, `ScontoMaggiorazione`
  - `DatiDocumentoCorrelato` (OrdineAcquisto, Contratto, Convenzione, Ricezione, FattureCollegate)
  - `DatiDDT`, `FatturaPrincipale`
  - `DettaglioLinee`: NumeroLinea sequenziale, Quantita ≠ 0, periodi, CodiceArticolo
  - `DatiRiepilogo`: MISSING_NATURA, coerenza Imposta (±0.01)
  - `DatiPagamento` / `DettaglioPagamento`: IBAN, BIC, ABI/CAB
  - `DatiVeicoli`, `Allegati`
- Suite di test completa (104 test, ts-jest)
- Script `try.ts` per test manuale
