import { chatOf, forOwner, invalid } from '../lib/core/endpoint.js';
import { UserError } from '../lib/core/errors.js';
import { definitions, isManaged } from '../lib/settings/definitions.js';
import { loadSettings, resetSetting, setSetting } from '../lib/settings/index.js';
import { describeSetting } from '../lib/ui/format.js';

export default forOwner(async ({ name, value, reset, chatId }, ownerId) => {
  // A mode is switched through its own endpoint, which checks that it exists.
  if (!Object.hasOwn(definitions, name ?? '') || name === 'mode' || isManaged(name)) throw invalid();
  const chat = chatId === undefined ? null : (await chatOf(ownerId, chatId)).chat;
  const target = chat ? { chatId: chat.id } : { ownerId };
  if (reset === true) await resetSetting(target, name);
  else {
    const problem = definitions[name].check(value);
    if (problem) throw new UserError(problem);
    await setSetting(target, name, value);
  }
  return describeSetting(await loadSettings(ownerId, chat), name);
});
