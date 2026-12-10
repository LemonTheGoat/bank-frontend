import { mutateCard } from '../../utils/bankDb.js';

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id');
  const body = (await readBody(event).catch(() => ({}))) || {};
  const result = mutateCard(id, body);
  if (!result.ok) {
    setResponseStatus(event, 400);
  }
  return result;
});
