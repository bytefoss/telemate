import { activeConnection } from '../lib/core/connections.js';
import { forOwner } from '../lib/core/endpoint.js';
import { searchPeople } from '../lib/ui/work.js';

const SHOWN = 100;

export default forOwner(async ({ query }, ownerId) => {
  const connection = await activeConnection(ownerId);
  const found = connection ? await searchPeople(connection, typeof query === 'string' ? query : '') : [];
  return {
    total: found.length,
    people: found.slice(0, SHOWN).map(({ id, name, username, known, ignored, tags, stage, lastInAt, waitingSince }) =>
      ({ id, name, username, known, ignored, tags: tags ?? [], stage, lastInAt, waitingSince })),
  };
});
