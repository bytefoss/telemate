import { choice, flag, hours, words } from '../settings/types.js';
import { ai, aiTools } from './ai.js';
import away from './away.js';
import { account, games, history, information, log, messaging, profile, reminders, stats, summary, translate } from './declared.js';
import faq from './faq.js';
import filter from './filter.js';
import hoursFeature from './hours.js';
import keywords from './keywords.js';
import urgent from './urgent.js';
import welcome from './welcome.js';
import { bookings, forms, human, orders, people } from './work.js';

/*
 * The feature registry. Menus, help, validation and config.js all follow from it.
 * A feature is:
 *   id         prefix of its settings; its texts are feature.<id>.name and .about
 *   automatic  true when it answers people by itself. It then has plan(context), which
 *              returns null or { reply, vars?, cooldown?: { key, seconds }, after? }: `after`
 *              are changes to the chat once it was sent. The order below is the order in
 *              which features get the chance to answer.
 *   watch      optional watch(context), called for every message even while replies are
 *              paused. When it returns a plan, that is the only answer considered.
 *   strangers  true when it never applies to known people, whatever the settings say
 *   schedule   true, or default hours, when it has active hours without being automatic
 *
 * Features do not import the SDK: the context gives them notify(), findNotes(), bookingMenu(), askAi() and update().
 * The config check runs in plain Node and loads them too.
 *   perChat    true when it can be switched per person although it is not automatic
 *   rights     business rights it needs
 *   commands   names of the commands it switches on
 *   preset     changes to the settings every feature has
 *   settings   its own settings
 */
const common = ({ automatic, strangers, schedule, preset = {} }) => ({
  enabled: flag(true, preset.enabled),
  hidden: flag(false, preset.hidden),
  ...(automatic && !strangers && { audience: choice(['everyone', 'strangers', 'known'], 'everyone', preset.audience), tags: words([]) }),
  ...((automatic || schedule) && { schedule: hours(schedule) }),
});

export const features = [
  human, keywords, forms, orders, bookings, faq, filter, ai, away, hoursFeature, welcome,
  urgent, reminders, summary, stats, people, messaging, information, games, aiTools, translate, history, log, profile, account,
].map((feature) => {
  const settings = Object.fromEntries(Object.entries({ ...common(feature), ...feature.settings })
    .map(([name, definition]) => [`${feature.id}.${name}`, definition]));
  return { ...feature, settings, settingNames: Object.keys(settings) };
});

export const findFeature = (id) => features.find((feature) => feature.id === id);
export const featureOf = (settingName) => features.find((feature) => feature.settingNames.includes(settingName));
