import { describe, expect, it } from 'vitest';
import { buildQrPayloadUrl, parseQrFromQuery, parseQrPayload } from '../utils/qrPayload.js';

describe('qrPayload parser and builder', () => {
  it('builds and parses SecureBank deep-link QR URLs', () => {
    const url = buildQrPayloadUrl({
      origin: 'https://bank-frontend-nine-opal.vercel.app',
      name: 'Liam Salcedo',
      accountNumber: 'PH-8820-1092-44',
      qrType: 'merchant',
      amount: '250.50',
      reqId: 'qr_test_1',
    });

    const parsed = parseQrPayload(url);
    expect(parsed).toMatchObject({
      name: 'Liam Salcedo',
      accountNumber: 'PH-8820-1092-44',
      qrType: 'merchant',
      amount: '250.50',
      reqId: 'qr_test_1',
      source: 'securebank',
    });
  });

  it('parses query parameters directly for OS camera deep-links', () => {
    const parsed = parseQrFromQuery({
      qr: '1',
      t: 'p',
      n: 'Maria Santos',
      a: 'PH-4417-0356-18',
      amt: '100',
    });
    expect(parsed).toMatchObject({
      name: 'Maria Santos',
      accountNumber: 'PH-4417-0356-18',
      qrType: 'personal',
      amount: '100.00',
    });
  });

  it('parses direct PH account numbers and JSON payloads', () => {
    const acct = parseQrPayload('PH-8820-1092-44');
    expect(acct.qrType).toBe('personal');
    expect(acct.accountNumber).toBe('PH-8820-1092-44');

    const json = parseQrPayload(JSON.stringify({ name: 'Juan', accountNumber: 'PH-2239-7741-03', qrType: 'personal', amount: 75 }));
    expect(json).toMatchObject({
      name: 'Juan',
      accountNumber: 'PH-2239-7741-03',
      qrType: 'personal',
      amount: '75.00',
    });
  });
});
