import { forOwner, invalid } from '../lib/core/endpoint.js';
import { loadSettings } from '../lib/settings/index.js';
import { applyMode, createMode, deleteMode, duplicateMode, previewMode, renameMode } from '../lib/settings/modes.js';

const actions = {
  apply: (ownerId, { id }) => applyMode(ownerId, id),
  create: (ownerId, { name }) => createMode(ownerId, name),
  duplicate: (ownerId, { id, name }) => duplicateMode(ownerId, id, name),
  rename: (ownerId, { id, name }) => renameMode(ownerId, id, name),
  delete: (ownerId, { id }) => deleteMode(ownerId, id),
};

export default forOwner(async (input, ownerId) => {
  const { action } = input;
  if (action === 'preview') return previewMode(ownerId, input.id);
  if (action !== undefined) {
    if (!Object.hasOwn(actions, action)) throw invalid();
    await actions[action](ownerId, input);
  }
  const settings = await loadSettings(ownerId);
  return { current: settings.mode().id, modes: settings.modes().map(({ id, name, base }) => ({ id, name, base, own: id !== base })) };
});
