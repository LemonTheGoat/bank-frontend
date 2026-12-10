import {
  ANNUAL_INTEREST_RATE,
  getBankDb,
  MERCHANT_CASHBACK_RATE,
  MINIMUM_BALANCE,
} from '../../utils/bankDb.js';

export default defineEventHandler(() => {
  const db = getBankDb();
  return {
    ok: true,
    user: db.user,
    account: db.account,
    loan: db.loan,
    kyc: db.kyc,
    policies: {
      minimumBalance: MINIMUM_BALANCE,
      annualInterestRate: ANNUAL_INTEREST_RATE,
      merchantCashbackRate: MERCHANT_CASHBACK_RATE,
    },
  };
});
