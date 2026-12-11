import { getQrReceipt } from '../../utils/bankDb.js';

export default defineEventHandler((event) => {
  const query = getQuery(event);
  const reqId = String(query.reqId || '').trim();
  if (!reqId) {
    return { ok: false, settled: false };
  }
  const payment = getQrReceipt(reqId);
  return {
    ok: true,
    settled: Boolean(payment),
    payment: payment || null,
  };
});
