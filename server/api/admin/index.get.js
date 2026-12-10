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
    customers: db.customers,
    pendingApprovals: db.pendingApprovals,
    kycSubmissions: db.kycSubmissions,
    auditLogs: db.auditLogs,
    policies: {
      minimumBalance: MINIMUM_BALANCE,
      annualInterestRate: ANNUAL_INTEREST_RATE,
      merchantCashbackRate: MERCHANT_CASHBACK_RATE,
    },
  };
});
