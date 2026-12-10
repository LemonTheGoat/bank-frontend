import { getBankDb } from '../../utils/bankDb.js';

export default defineEventHandler(() => {
  const db = getBankDb();
  return {
    ok: true,
    balance: db.account?.balance ?? '0.00',
    transactions: db.transactions,
  };
});
