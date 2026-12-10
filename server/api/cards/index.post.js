import { createCard } from '../../utils/bankDb.js';

export default defineEventHandler(async (event) => {
  const body = (await readBody(event).catch(() => ({}))) || {};
  setResponseStatus(event, 201);
  return createCard(body);
});
