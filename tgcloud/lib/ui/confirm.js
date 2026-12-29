import { accountActions } from '../core/account.js';
import { takeQuestion } from '../core/confirm.js';
import { UserError } from '../core/errors.js';
import { logError } from '../core/log.js';
import { privacyActions } from '../core/privacy.js';
import { t } from '../locales/index.js';

const actions = { ...accountActions, ...privacyActions };

/** The owner answered a question from core/confirm.js. */
export async function onConfirmPress(ownerId, data) {
  const [answer, token] = data.split(':');
  const question = await takeQuestion(ownerId, token);
  if (!question) return { text: t('ask_expired') };
  if (answer !== 'yes') return { text: t('ask_kept') };
  try {
    return { text: await actions[question.action](ownerId, question.data) };
  } catch (error) {
    if (error instanceof UserError) return { text: error.message };
    logError(question.action, error);
    return { text: t('ask_unclear') }; // it may have happened, so do not invite a second try
  }
}
