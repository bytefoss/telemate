import { confirm } from '../core/confirm.js';
import { countPeople } from '../core/privacy.js';
import { t } from '../locales/index.js';

// Features that keep texts or send something to a service while they are on.
const TELLING = ['log', 'ai', 'ai_tools', 'translate', 'information', 'history', 'profile'];

export const privacy = {
  name: 'privacy', where: 'bot', target: 'optional', quiet: true,
  async run({ ownerId, chat, args, settings, usage }) {
    if (chat) {
      return confirm(ownerId, { text: t('ask_forget', { name: chat.name }), yes: t('button_forget', { name: chat.name.slice(0, 40) }), action: 'forgetPerson', data: { chatRowId: chat.id } });
    }
    if (args.toLowerCase() === 'delete everything') {
      return confirm(ownerId, { text: t('ask_forget_all'), yes: t('button_forget_all'), action: 'forgetEverything' });
    }
    if (args) return { error: usage };
    const lines = TELLING.filter((id) => settings.get(`${id}.enabled`)).map((id) => `- ${t(`feature.${id}.name`)}: ${t(`privacy.${id}`, {
      days: id === 'log' ? settings.get('log.retention_days') : settings.get('history.days'), provider: settings.get('ai.provider'),
    })}`);
    return { text: t('privacy', { people: await countPeople(ownerId), features: lines.join('\n') || t('privacy_none') }) };
  },
};
