import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { MINIMUM_BALANCE, useAccountStore } from '../stores/accountStore.js';

describe('useAccountStore banking rules', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('deposits valid funds and ignores zero or negative amounts', () => {
    const store = useAccountStore();
    const initial = Number(store.account.balance);

    store.depositFunds(1000);
    expect(Number(store.account.balance)).toBe(initial + 1000);

    store.depositFunds(0);
    store.depositFunds(-500);
    expect(Number(store.account.balance)).toBe(initial + 1000);
  });

  it('blocks transfers that exceed balance or drop below ₱500 maintaining balance', () => {
    const store = useAccountStore();
    const initial = Number(store.account.balance);

    const overBalance = store.transferFunds({
      amount: initial + 100,
      destination: 'PH-4417-0356-18',
      description: 'Over balance test',
    });
    expect(overBalance.ok).toBe(false);
    expect(overBalance.error).toMatch(/Insufficient funds/i);

    const belowFloor = store.transferFunds({
      amount: initial - (MINIMUM_BALANCE - 1),
      destination: 'PH-4417-0356-18',
      description: 'Floor test',
    });
    expect(belowFloor.ok).toBe(false);
    expect(belowFloor.error).toMatch(/maintaining balance/i);
    expect(Number(store.account.balance)).toBe(initial);
  });

  it('executes valid transfer and records transaction', () => {
    const store = useAccountStore();
    const initial = Number(store.account.balance);

    const res = store.transferFunds({
      amount: 1500,
      destination: 'PH-4417-0356-18',
      description: 'Rent share',
    });
    expect(res.ok).toBe(true);
    expect(Number(store.account.balance)).toBe(initial - 1500);
    expect(store.transactions[0].type).toBe('transfer');
  });

  it('credits daily interest at 4.0% p.a. / 365', () => {
    const store = useAccountStore();
    store.account.balance = '25000.00';

    const res = store.creditDailyInterest();
    expect(res.ok).toBe(true);
    expect(res.interest).toBe('2.74');
    expect(store.account.balance).toBe('25002.74');
  });

  it('applies 2% cashback on merchant QR payments and 0% on personal QR', () => {
    const store = useAccountStore();
    store.account.balance = '10000.00';

    const merchantRes = store.payViaQr({
      recipient: 'Mercury Drug Store',
      amount: 1000,
      qrType: 'merchant',
    });
    expect(merchantRes.ok).toBe(true);
    expect(merchantRes.cashback).toBe('20.00');
    expect(store.account.balance).toBe('9020.00');

    const personalRes = store.payViaQr({
      recipient: 'Maria Santos',
      amount: 500,
      qrType: 'personal',
    });
    expect(personalRes.ok).toBe(true);
    expect(personalRes.cashback).toBe('0.00');
    expect(store.account.balance).toBe('8520.00');
  });

  it('validates bills payment, mobile load, and card freeze', () => {
    const store = useAccountStore();

    const billRes = store.payBill({ biller: 'Meralco', accountNumber: '1092837465', amount: 500 });
    expect(billRes.ok).toBe(true);

    const loadRes = store.buyLoad({ network: 'Globe', mobileNumber: '09171234567', promoName: 'Go50', amount: 50 });
    expect(loadRes.ok).toBe(true);

    const freezeRes = store.toggleCardFreeze(1);
    expect(freezeRes.ok).toBe(true);
    expect(freezeRes.status).toBe('Frozen');
  });
});
