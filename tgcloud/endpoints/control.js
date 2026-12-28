import { startAway } from '../lib/core/away.js';
import { forOwner, invalid } from '../lib/core/endpoint.js';
import { clearState, setState } from '../lib/core/state.js';
import { loadSettings } from '../lib/settings/index.js';

const actions = {
  pause: (ownerId) => setState('pause', ownerId, { until: null }),
  resume: (ownerId) => clearState('pause', ownerId),
  away: async (ownerId, { reason }) => startAway(ownerId, await loadSettings(ownerId), typeof reason === 'string' ? reason : ''),
  back: (ownerId) => clearState('away', ownerId),
};

export default forOwner(async (input, ownerId) => {
  if (!Object.hasOwn(actions, input.action ?? '')) throw invalid();
  await actions[input.action](ownerId, input);
  return {};
});
