import { executeAdminAction } from '../../utils/bankDb.js';

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) || {};
  const result = executeAdminAction(body);
  if (!result.ok) {
    setResponseStatus(event, 400);
  }
  return result;
});
