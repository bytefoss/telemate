import { choice, flag, hours } from '../settings/types.js';
import away from './away.js';
import keywords from './keywords.js';
import messaging from './messaging.js';
import welcome from './welcome.js';

/*
 * The feature registry. Menus, help, validation and config.js all follow from it.
 * A feature is:
 *   id         prefix of its settings; its texts are feature.<id>.name and .about
 *   automatic  true when it answers people by itself. It then has plan(context), which
 *              returns null or { reply, cooldown: { key, seconds } }. The order below is
 *              the order in which features get the chance to answer.
 *   rights     business rights it needs
 *   commands   names of the commands it switches on
 *   preset     changes to the settings every feature has
 *   settings   its own settings
 */
const common = ({ automatic, preset = {} }) => ({
  enabled: flag(true, preset.enabled),
  hidden: flag(false, preset.hidden),
  ...(automatic && {
    audience: choice(['everyone', 'strangers', 'known'], 'everyone', preset.audience),
    schedule: hours(),
  }),
});

export const features = [keywords, away, welcome, messaging].map((feature) => {
  const settings = Object.fromEntries(Object.entries({ ...common(feature), ...feature.settings })
    .map(([name, definition]) => [`${feature.id}.${name}`, definition]));
  return { ...feature, settings, settingNames: Object.keys(settings) };
});

export const findFeature = (id) => features.find((feature) => feature.id === id);
export const featureOf = (settingName) => features.find((feature) => feature.settingNames.includes(settingName));
