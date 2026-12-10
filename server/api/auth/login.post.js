import { loginUser } from '../../utils/bankDb.js';

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) || {};
  return loginUser(body);
});
