# Errori e codici

## Leggere gli errori di `creaFattura`

```ts
const esito = creaFattura(dati);

if (!esito.ok) {
  for (const e of esito.errori) {
    console.log(`${e.campo}: ${e.messaggio}`);
    // e.campo    → nome nel tuo input, es. "righe[1].iva" o "cliente.indirizzo.provincia"
    // e.codice   → codice tipizzato, es. "INVALID_FORMAT" (tabella sotto)
    // e.campoXml → percorso nel tracciato FatturaPA, utile per confrontarsi con il commercialista o con SDI
  }
}
```

Esempio di output:

```
righe[0].iva: Indica l'aliquota IVA (es. 22); per operazioni senza IVA usa 0 con la natura
cliente.indirizzo.provincia: Provincia non valida (attese 2 lettere maiuscole, es. "RM")
numero: Numero documento deve contenere almeno un carattere numerico (SDI 00425)
```

Quando un messaggio cita un codice come `SDI 00422`, è lo stesso errore per cui il Sistema di Interscambio scarterebbe la fattura: la libreria lo intercetta prima dell'invio.

Gli **avvisi** (`esito.avvisi`) non bloccano la creazione: segnalano cose da verificare, come un bollo probabilmente dovuto.

---

## Codici errore (`codice`)

La validazione restituisce errori tipizzati tramite `ErrorCode`:

| Codice | Quando viene emesso |
|---|---|
| `MISSING_REQUIRED_FIELD` | Campo obbligatorio assente o vuoto |
| `INVALID_FORMAT` | Valore non rispetta il pattern atteso (P.IVA, CF, IBAN, paese, ecc.) |
| `INVALID_DATE_FORMAT` | Data non nel formato `YYYY-MM-DD` |
| `EXCEEDS_MAX_LENGTH` | Stringa supera la lunghezza massima consentita |
| `INVALID_LENGTH` | Stringa non rispetta la lunghezza esatta o il range richiesto |
| `INVALID_VALUE` | Valore numerico o semantico non valido (percentuale fuori range, `Quantita = 0`, `NumeroLinea` non sequenziale, `Imposta` incoerente, ecc.) |
| `MISSING_NATURA` | `AliquotaIVA = 0` senza `Natura` nel riepilogo o nella riga |
| `MISSING_ANAGRAFICA` | Né `Denominazione` né `Nome`+`Cognome` presenti |
| `MISSING_IDENTIFIER` | Né `IdFiscaleIVA` né `CodiceFiscale` presenti per il cessionario |
| `EMPTY_COLLECTION` | Array obbligatorio (es. `DettaglioPagamento`) è vuoto |
| `BUILD_FAILED` | Errore interno durante la serializzazione XML |

```ts
if (!result.ok) {
  result.error.fields.forEach(({ code, field, message }) => {
    switch (code) {
      case 'MISSING_NATURA':
        // AliquotaIVA 0% senza Natura — obbligatorio per SDI
        break;
      case 'INVALID_VALUE':
        // valore fuori range o semanticamente incoerente
        break;
      case 'EXCEEDS_MAX_LENGTH':
        // campo troppo lungo
        break;
    }
  });
}
```

---

## Tipi di documento supportati (TipoDocumento)

| Codice | Descrizione | Regola SDI |
|---|---|---|
| `TD01` | Fattura | Almeno un soggetto IT (SDI 00476) |
| `TD02` | Acconto/anticipo su fattura | — |
| `TD03` | Acconto/anticipo su parcella | — |
| `TD04` | Nota di credito | — |
| `TD05` | Nota di debito | — |
| `TD06` | Parcella | Almeno un soggetto IT (SDI 00476) |
| `TD16` | Reverse charge interno | Cedente ≠ Cessionario; Cessionario con P.IVA (SDI 00471/00475) |
| `TD17` | Autofattura servizi esteri | Cedente non IT (SDI 00473); Cessionario con P.IVA (SDI 00475) |
| `TD18` | Autofattura beni intraUE | Cedente non IT (SDI 00473); Cessionario con P.IVA (SDI 00475) |
| `TD19` | Autofattura beni art. 17 | Cedente non IT (SDI 00473); Cessionario con P.IVA (SDI 00475) |
| `TD20` | Autofattura regolarizzazione | Cedente ≠ Cessionario; Cessionario con P.IVA (SDI 00471/00475) |
| `TD21` | Splafonamento | Cedente = Cessionario; AliquotaIVA ≠ 0 (SDI 00472/00474) |
| `TD22` | Estrazione deposito IVA | Cedente ≠ Cessionario; Cessionario con P.IVA (SDI 00471/00475) |
| `TD23` | Estrazione deposito IVA con versamento | Cedente ≠ Cessionario; Cessionario con P.IVA (SDI 00471/00475) |
| `TD24` | Fattura differita (beni) | Almeno un soggetto IT (SDI 00476) |
| `TD25` | Fattura differita (servizi) | Almeno un soggetto IT (SDI 00476) |
| `TD26` | Cessione beni ammortizzabili | — |
| `TD27` | Autoconsumo | Cedente = Cessionario (SDI 00472) |
| `TD28` | Acquisto da San Marino con IVA | Cedente IdPaese = "SM" (SDI 00473); Cessionario con P.IVA (SDI 00475) |
| `TD29` | Autofattura fattura non ricevuta | Cessionario con P.IVA (SDI 00475) |

`TD07`–`TD09` (fattura semplificata, formato FSM10) e `TD10`–`TD11` (vecchio esterometro) non appartengono al tracciato ordinario e vengono rifiutati con un messaggio che lo spiega.

---

## Regimi fiscali (RegimeFiscale)

| Codice | Descrizione |
|---|---|
| `RF01` | Ordinario |
| `RF02` | Contribuenti minimi (art. 1, c. 96-117, L. 244/07) |
| `RF04` | Agricoltura e attività connesse e pesca |
| `RF05` | Vendita sali e tabacchi |
| `RF06` | Commercio fiammiferi |
| `RF07` | Editoria |
| `RF08` | Gestione servizi telefonia pubblica |
| `RF09` | Rivendita documenti trasporto pubblico |
| `RF10` | Intrattenimenti, giochi e altre attività |
| `RF11` | Agenzie viaggi e turismo |
| `RF12` | Agriturismo |
| `RF13` | Vendite a domicilio (art. 39, c. 6 D.Lgs. 33/2025) |
| `RF14` | Rivendita beni usati / oggetti d'arte |
| `RF15` | Agenzie di vendite all'asta |
| `RF16` | IVA per cassa P.A. |
| `RF17` | IVA per cassa |
| `RF18` | Altro |
| `RF19` | Regime forfetario (artt. 232-243 D.Lgs. 117/2026; prima art. 1, c. 54-89, L. 190/14) |
| `RF20` | Regime transfrontaliero di Franchigia IVA (Direttiva UE 2020/285) |
| `RF21` | Regime forfetario degli enti del Terzo settore (art. 86 D.Lgs. 117/2017) — nuovo con le specifiche 1.10 |

Descrizioni allineate allo schema `Schema_VFPR12_v1.2.4` (specifiche tecniche 1.10, utilizzabili dall'11 gennaio 2027).

---

## Riferimenti

- [Specifiche tecniche FatturaPA v1.7.1](https://www.fatturapa.gov.it/it/norme-e-regole/documentazione-fattura-elettronica/formato-fatturapa/)
- [Schema XSD ufficiale (download diretto)](https://www.fatturapa.gov.it/it/norme-e-regole/documentazione-fattura-elettronica/formato-fatturapa/)
- [Errori SDI — tabella codici ufficiali](https://www.fatturapa.gov.it/it/norme-e-regole/documentazione-fattura-elettronica/)

