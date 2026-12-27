export const en = {
  welcome: 'Hi {first_name}! Thanks for writing. {owner_name} will reply when they can.',
  away: 'Hi {first_name}, {owner_name} is away right now.',
  away_reason: 'Reason: {reason}',
  away_until: 'Back around {back_at}.',

  no_owner: 'Your Telegram ID is {id}.\n\nTo use this bot, put it in ownerIds in tgcloud/lib/config.js and deploy again.',
  connected: 'TeleMate is connected to your account.',
  missing_reply_right:
    'TeleMate does not have permission to reply in your chats, so automatic replies are not being sent.\n\nOpen Telegram Settings, find this bot under your connected chatbots and allow it to reply to messages.',
  window_closed:
    'TeleMate could not send a message to {name}: they have not written in the last 24 hours, so Telegram does not allow it. You can send it yourself:\n\n{text}',

  help:
    '/away [duration] [reason] - send away messages, e.g. /away 2h in a meeting\n/back - stop away messages\n/pause [duration] - stop all automatic replies\n/resume - start them again\n/status - what is on right now\n\nTo pause or mute one person, open their chat and tap Manage Bot at the top.',
  start: 'Welcome to TeleMate, your personal secretary.',
  bad_duration: 'I did not understand that duration. Try 30m, 2h, 1h30m or 2d (30 days at most).',
  paused: 'Automatic replies are paused. Send /resume to start them again.',
  paused_until: 'Automatic replies are paused until {until}. Send /resume to start them sooner.',
  resumed: 'Automatic replies are on. Chats you paused one by one stay paused.',
  away_on: 'You are away. People who write will be told. Send /back when you return.',
  away_on_until: 'You are away until {until}. People who write will be told. Send /back if you return sooner.',
  away_off: 'Welcome back. Away messages are off.',

  status_connected: 'Connected, replies allowed',
  status_no_right: 'Connected, but not allowed to reply',
  status_disconnected: 'Not connected. In Telegram Settings, add this bot as your chatbot.',
  status: '{connection}\nAutomatic replies: {replies}\nAway: {away}\nMode: {mode}\nYour time: {time} ({timezone})',
  status_problems: 'Mistakes in config.js (safe defaults are used instead):\n{problems}',

  chat_unknown: 'TeleMate has not seen a message in that chat yet. Try again after the next one.',
  chat_panel: '{name}\n\nAutomatic replies: {replies}\nMarked as: {kind}',
  on: 'on',
  off: 'off',
  paused_state: 'paused',
  paused_state_until: 'paused until {until}',
  muted: 'never for this person',
  known: 'someone you know',
  stranger: 'a stranger',
  button_pause: 'Pause for 1 hour',
  button_resume: 'Resume',
  button_mute: 'Never auto-reply',
  button_unmute: 'Allow auto-replies',
  button_known: 'I know this person',
  button_unknown: 'Mark as stranger',
};
