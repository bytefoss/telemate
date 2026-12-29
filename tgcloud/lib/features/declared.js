import { choice, clock, flag, number, optionalText, photos, savedChat, words } from '../settings/types.js';

// Features without automatic replies. Their work is in lib/core/tick.js and lib/commands/.

export const messaging = {
  id: 'messaging',
  commands: [
    'help', 'afk', 'back', 'pause', 'resume', 'approve', 'tapprove', 'disapprove', 'mute', 'ignore',
    'save', 'get', 'notes', 'delnote', 'filter', 'filters', 'stop', 'schedule', 'followup', 'sdm',
    'del', 'purge', 'purgeme', 'sed', 'poll', 'button', 'location',
  ],
};

export const information = {
  id: 'information',
  preset: { enabled: { modes: { business: false } } },
  commands: [
    'calc', 'cur', 'weather', 'time', 'cal', 'define', 'wiki', 'movie', 'anime', 'github', 'app', 'ifsc',
    'short', 'unshort', 'qr', 'color', 'hash', 'base64', 'id', 'whois', 'json',
  ],
  settings: { daily_limit: number(1, 5000, 200) },
};

export const games = {
  id: 'games',
  preset: { enabled: { modes: { creator: false, business: false } } },
  commands: ['dice', 'dart', 'basketball', 'football', 'bowling', 'slot'],
};

// Off by default: the service keeps what it is sent.
export const translate = { id: 'translate', preset: { enabled: { default: false } }, commands: ['tl'] };

export const history = {
  id: 'history',
  preset: { enabled: { default: false } },
  commands: ['history'],
  settings: { days: number(1, 365, 90) },
};

export const reminders = {
  id: 'reminders',
  schedule: { from: '09:00', to: '21:00' },
  settings: { hours: number(1, 72, 3) },
};

export const summary = { id: 'summary', settings: { time: clock('20:00') } };

// The work is in lib/core/stats.js.
export const stats = { id: 'stats', settings: { days: number(7, 365, 90) } };

// The work is in lib/core/messagelog.js.
export const log = {
  id: 'log',
  perChat: true,
  preset: { enabled: { default: false } },
  settings: {
    chat: savedChat(),
    direction: choice(['both', 'incoming'], 'both'),
    media: flag(true),
    edits: flag(true),
    deletions: flag(true),
    topics: flag(false),
    silent: flag(true),
    retention_days: number(1, 90, 7),
  },
};

// The work is in lib/core/account.js. Nothing here ever runs from a rule or the AI.
export const account = {
  id: 'account',
  preset: { enabled: { default: false } },
  commands: ['read', 'setname', 'setbio', 'setusername', 'setphoto', 'delphoto', 'stars', 'gifts', 'story', 'editstory', 'stories'],
};

// The work is in lib/core/profile.js.
export const profile = {
  id: 'profile',
  preset: { enabled: { default: false } },
  commands: ['profilephoto'],
  settings: {
    name: optionalText(200),
    bio: optionalText(300),
    list: words([]),
    every_minutes: number(15, 1440, 60),
    lastfm_user: optionalText(64),
    photos: photos(),
  },
};
