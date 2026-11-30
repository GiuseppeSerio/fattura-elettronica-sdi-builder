import {
  required, maxLength, exactLength, minMaxLength,
  pattern, dateFormat,
  paese, partitaIvaIT, codiceFiscaleIT, cap, provincia,
  iban, bic, numeroFattura, codiceDestinatario, progressivoInvio,
} from '../../src/validator/rules/types';

const f = 'TestField';

describe('required()', () => {
  it('ok se valore presente', ()     => expect(required('abc', f)).toHaveLength(0));
  it('errore se stringa vuota', ()   => expect(required('', f)[0]?.code).toBe('MISSING_REQUIRED_FIELD'));
  it('errore se solo spazi', ()      => expect(required('   ', f)[0]?.code).toBe('MISSING_REQUIRED_FIELD'));
  it('errore se undefined', ()       => expect(required(undefined, f)[0]?.code).toBe('MISSING_REQUIRED_FIELD'));
});

describe('maxLength()', () => {
  it('ok se dentro il limite', ()    => expect(maxLength('abc', 10, f)).toHaveLength(0));
  it('ok se undefined', ()           => expect(maxLength(undefined, 10, f)).toHaveLength(0));
  it('errore se supera il limite', () => expect(maxLength('a'.repeat(11), 10, f)[0]?.code).toBe('EXCEEDS_MAX_LENGTH'));
  it('messaggio include lunghezza', () => {
    const msg = maxLength('a'.repeat(11), 10, f)[0]?.message ?? '';
    expect(msg).toContain('10');
    expect(msg).toContain('11');
  });
});

describe('exactLength()', () => {
  it('ok se lunghezza corretta', ()  => expect(exactLength('AB', 2, f)).toHaveLength(0));
  it('errore se troppo corto', ()    => expect(exactLength('A', 2, f)[0]?.code).toBe('INVALID_LENGTH'));
  it('errore se troppo lungo', ()    => expect(exactLength('ABC', 2, f)[0]?.code).toBe('INVALID_LENGTH'));
});

describe('minMaxLength()', () => {
  it('ok se nel range', ()           => expect(minMaxLength('abc', 2, 5, f)).toHaveLength(0));
  it('errore se sotto il minimo', () => expect(minMaxLength('a', 2, 5, f)[0]?.code).toBe('INVALID_LENGTH'));
  it('errore se sopra il massimo', () => expect(minMaxLength('abcdef', 2, 5, f)[0]?.code).toBe('INVALID_LENGTH'));
});

describe('dateFormat()', () => {
  it('ok con data YYYY-MM-DD', ()    => expect(dateFormat('2026-05-18', f)).toHaveLength(0));
  it('ok se undefined', ()           => expect(dateFormat(undefined, f)).toHaveLength(0));
  it('errore formato DD/MM/YYYY', () => expect(dateFormat('18/05/2026', f)[0]?.code).toBe('INVALID_DATE_FORMAT'));
  it('errore formato YYYYMMDD', ()   => expect(dateFormat('20260518', f)[0]?.code).toBe('INVALID_DATE_FORMAT'));
});

describe('paese()', () => {
  it('ok con "IT"', ()               => expect(paese('IT', f)).toHaveLength(0));
  it('ok con "DE"', ()               => expect(paese('DE', f)).toHaveLength(0));
  it('errore con "it" minuscolo', () => expect(paese('it', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con 3 lettere', ()      => expect(paese('ITA', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con cifra', ()          => expect(paese('I1', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('partitaIvaIT()', () => {
  it('ok con 11 cifre', ()               => expect(partitaIvaIT('01234567890', f)).toHaveLength(0));
  it('errore con 10 cifre', ()           => expect(partitaIvaIT('0123456789', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con 12 cifre', ()           => expect(partitaIvaIT('012345678901', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con lettere', ()            => expect(partitaIvaIT('0123456789A', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('codiceFiscaleIT()', () => {
  it('ok con 11 cifre (società)', ()                   => expect(codiceFiscaleIT('01234567890', f)).toHaveLength(0));
  it('ok con CF persona fisica 16 caratteri', ()        => expect(codiceFiscaleIT('RSSMRA80A01H501Z', f)).toHaveLength(0));
  it('errore con 10 caratteri', ()                     => expect(codiceFiscaleIT('0123456789', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con 17 caratteri', ()                     => expect(codiceFiscaleIT('RSSMRA80A01H501ZZ', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('ok con CF omocodico', ()                          => expect(codiceFiscaleIT('RSSMRA85T10A5LPS', f)).toHaveLength(0));
  it('errore con lettera non da omocodia in posizione numerica', () => expect(codiceFiscaleIT('RSSMRA8AT10A562S', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('cap()', () => {
  it('ok con 5 cifre', ()           => expect(cap('00100', f)).toHaveLength(0));
  it('errore con 4 cifre', ()       => expect(cap('0010', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con lettere', ()       => expect(cap('0010A', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('provincia()', () => {
  it('ok con "RM"', ()              => expect(provincia('RM', f)).toHaveLength(0));
  it('errore con "rm" minuscolo', ()=> expect(provincia('rm', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con 3 lettere', ()     => expect(provincia('ROM', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('iban()', () => {
  it('ok con IBAN italiano', ()     => expect(iban('IT60X0542811101000000123456', f)).toHaveLength(0));
  it('ok se undefined', ()          => expect(iban(undefined, f)).toHaveLength(0));
  it('errore con IBAN senza paese', ()=> expect(iban('600542811101000000123456', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con lettere minuscole', ()=> expect(iban('it60X054281110100000012345', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('bic()', () => {
  it('ok con 8 caratteri', ()       => expect(bic('BNLIITRR', f)).toHaveLength(0));
  it('ok con 11 caratteri', ()      => expect(bic('BNLIITRR001', f)).toHaveLength(0));
  it('ok se undefined', ()          => expect(bic(undefined, f)).toHaveLength(0));
  it('errore con 7 caratteri', ()   => expect(bic('BNLIIT1', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con 9 caratteri', ()   => expect(bic('BNLIITRR0', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('numeroFattura()', () => {
  it('ok con formato valido', ()          => expect(numeroFattura('FT-2026-001', f)).toHaveLength(0));
  it('ok con solo cifre', ()              => expect(numeroFattura('20260001', f)).toHaveLength(0));
  it('errore se supera 20 caratteri', ()  => expect(numeroFattura('a'.repeat(21), f).some(e => e.code === 'EXCEEDS_MAX_LENGTH')).toBe(true));
  it('ok con spazi e underscore (ammessi da String20Type)', () => expect(numeroFattura('FT 2026_001', f)).toHaveLength(0));
  it('errore con caratteri non ASCII', ()  => expect(numeroFattura('FT€1', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore senza cifre (SDI 00425)', ()   => expect(numeroFattura('ABC', f).some(e => /00425/.test(e.message))).toBe(true));
});

describe('codiceDestinatario()', () => {
  it('ok con 7 caratteri maiuscoli', ()  => expect(codiceDestinatario('ABC1234', f)).toHaveLength(0));
  it('ok con 0000000', ()               => expect(codiceDestinatario('0000000', f)).toHaveLength(0));
  it('errore con 6 caratteri', ()       => expect(codiceDestinatario('ABC123', f)[0]?.code).toBe('INVALID_FORMAT'));
  it('errore con lettere minuscole', () => expect(codiceDestinatario('abc1234', f)[0]?.code).toBe('INVALID_FORMAT'));
});

describe('progressivoInvio()', () => {
  it('ok con alfanumerico max 10', ()   => expect(progressivoInvio('00001', f)).toHaveLength(0));
  it('errore se supera 10 caratteri', ()=> expect(progressivoInvio('a'.repeat(11), f).some(e => e.code === 'EXCEEDS_MAX_LENGTH')).toBe(true));
  it('errore con caratteri speciali', ()=> expect(progressivoInvio('00-001', f).some(e => e.code === 'INVALID_FORMAT')).toBe(true));
});


describe('regressioni simulazione 2026-11', () => {
  const { numericField, iban, aliquotaIva, required, RATE, QUANTITA } = jest.requireActual('../../src/validator/rules/types');
  it('numericField: oltre 11 cifre intere è errore (Amount XSD)', () => {
    expect(numericField(1e13, 21, 8, 'x').some((e: { message: string }) => /cifre intere/.test(e.message))).toBe(true);
    expect(numericField(99_999_999_999.99, 15, 2, 'x')).toHaveLength(0);
  });
  it('numericField: valori enormi non vanno in notazione esponenziale', () => {
    expect(numericField(1e25, 21, 8, 'x').length).toBeGreaterThan(0);
  });
  it('numericField: Quantita e Rate non ammettono negativi', () => {
    expect(numericField(-1, 21, 8, 'x', QUANTITA)[0]?.code).toBe('INVALID_VALUE');
    expect(numericField(-1, 6, 2, 'x', RATE)[0]?.code).toBe('INVALID_VALUE');
  });
  it('numericField: un numero scritto come testo dà un messaggio chiaro', () => {
    expect(numericField('100,50' as never, 15, 2, 'x')[0]?.message).toMatch(/punto/);
  });
  it('iban: cifra di controllo', () => {
    expect(iban('IT60X0542811101000000123456', 'x')).toHaveLength(0);
    expect(iban('IT61X0542811101000000123456', 'x')[0]?.message).toMatch(/cifra di controllo/);
    expect(iban('IT60X', 'x')[0]?.code).toBe('INVALID_FORMAT');
  });
  it('aliquotaIva: frazione e oltre 100', () => {
    expect(aliquotaIva(0.22, 'x')[0]?.message).toMatch(/00424/);
    expect(aliquotaIva(122, 'x')).toHaveLength(1);
    expect(aliquotaIva(22, 'x')).toHaveLength(0);
  });
  it('required: tipo non testuale non lancia', () => {
    expect(required(new Date() as never, 'x')[0]?.message).toMatch(/testo/);
  });
});

describe('limiti XSD 1.2.4 (limiti.rules)', () => {
  const { validateLimitiXsd } = jest.requireActual('../../src/validator/rules/limiti.rules');
  const fattura = (body: unknown, header: unknown = {}) => ({ FatturaElettronicaHeader: header, FatturaElettronicaBody: body });
  const campi = (f: unknown): string[] => validateLimitiXsd(f).map((e: { field: string }) => e.field);

  it('NumeroLinea oltre 9999', () => {
    expect(campi(fattura({ DatiBeniServizi: { DettaglioLinee: [{ NumeroLinea: 10000 }] } }))).toEqual(['FatturaElettronicaBody[0].DatiBeniServizi.DettaglioLinee[0].NumeroLinea']);
  });
  it('RiferimentoNumeroLinea: ogni elemento della lista', () => {
    expect(campi(fattura({ DatiGenerali: { DatiDDT: [{ RiferimentoNumeroLinea: [1, 0, 2.5] }] } })))
      .toEqual(['FatturaElettronicaBody[0].DatiGenerali.DatiDDT[0].RiferimentoNumeroLinea[1]', 'FatturaElettronicaBody[0].DatiGenerali.DatiDDT[0].RiferimentoNumeroLinea[2]']);
  });
  it('GiorniTerminiPagamento, NumeroColli, RiferimentoFase, pesi', () => {
    const f = fattura({ DatiPagamento: [{ DettaglioPagamento: [{ GiorniTerminiPagamento: 1000 }] }], DatiGenerali: { DatiSAL: [{ RiferimentoFase: 0 }], DatiTrasporto: { NumeroColli: 0, PesoLordo: 10000 } } });
    expect(campi(f)).toHaveLength(4);
  });
  it('campi solo ASCII', () => {
    expect(campi(fattura({}, { CedentePrestatore: { Sede: { NumeroCivico: '3/à' } } }))).toEqual(['FatturaElettronicaHeader.CedentePrestatore.Sede.NumeroCivico']);
  });
  it('contatti: email e telefono', () => {
    expect(campi(fattura({}, { CedentePrestatore: { Contatti: { Email: 'a@b', Telefono: '12' } } }))).toHaveLength(2);
    expect(campi(fattura({}, { CedentePrestatore: { Contatti: { Email: 'info@azienda.it', Telefono: '0212345678' } } }))).toHaveLength(0);
  });
});
