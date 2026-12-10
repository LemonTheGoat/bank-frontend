import { getBankDb } from '../../utils/bankDb.js';

export default defineEventHandler(() => {
  const db = getBankDb();
  return {
    ok: true,
    cards: db.cards,
  };
});
