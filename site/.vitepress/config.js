import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitepress';

// The address of this website, without a slash at the end. Search engines and link previews need it.
const SITE = 'https://telemate.bytefossorg.workers.dev';

// The public repository. Used for the GitHub links and for "Edit this page".
const REPO = 'https://github.com/bytefoss/telemate';

const CHANNEL = 'https://t.me/TelemateUpdates';
const SUPPORT = 'https://t.me/TelemateSupport';

const page = (text, link) => ({ text, link });
const guide = [
  { text: 'Start here', items: [
    page('What TeleMate does', '/guide/what-is-telemate'),
    page('Install it', '/guide/install'),
    page('Connect your account', '/guide/connect'),
    page('Your first five minutes', '/guide/first-steps'),
    page('The Mini App', '/guide/mini-app'),
    page('Modes', '/guide/modes'),
    page('Settings for one person', '/guide/person'),
    page('Update or remove it', '/guide/update'),
    page('Troubleshooting', '/guide/troubleshooting'),
  ] },
];
const features = [
  { text: 'Overview', items: [
    page('All features', '/features/'),
    page('How TeleMate decides', '/features/how-it-decides'),
  ] },
  { text: 'Answering people', items: [
    page('Away messages', '/features/away'),
    page('Welcome message', '/features/welcome'),
    page('Stranger filter', '/features/stranger-filter'),
    page('Keyword replies', '/features/keyword-replies'),
    page('Saved answers and FAQ', '/features/faq'),
    page('Formatted messages', '/features/rich-messages'),
    page('Opening hours', '/features/opening-hours'),
    page('Talk to a human', '/features/human'),
  ] },
  { text: 'Business tools', items: [
    page('Forms', '/features/forms'),
    page('Catalogue and orders', '/features/orders'),
    page('Bookings', '/features/bookings'),
  ] },
  { text: 'Keeping you informed', items: [
    page('Urgent alerts', '/features/urgent'),
    page('Reminders and daily summary', '/features/reminders'),
    page('Statistics', '/features/statistics'),
    page('People records', '/features/people'),
    page('Name history', '/features/name-history'),
  ] },
  { text: 'Commands in your chats', items: [
    page('Using commands', '/features/commands'),
    page('Planned and temporary messages', '/features/planned-messages'),
    page('Edit and delete', '/features/edit-delete'),
    page('Polls, buttons and places', '/features/polls-buttons'),
    page('Information commands', '/features/information'),
    page('Games', '/features/games'),
    page('Translation', '/features/translation'),
  ] },
  { text: 'AI', items: [
    page('Service keys', '/features/keys'),
    page('AI replies', '/features/ai-replies'),
    page('AI commands', '/features/ai-commands'),
  ] },
  { text: 'Advanced', items: [
    page('Message log', '/features/message-log'),
    page('Automatic profile', '/features/automatic-profile'),
    page('Account tools', '/features/account-tools'),
    page('Export, import and delete', '/features/export-import'),
  ] },
];
const reference = [
  { text: 'Reference', items: [
    page('All commands', '/reference/commands'),
    page('General settings', '/reference/settings'),
    page('The config file', '/reference/config'),
    page('Privacy', '/reference/privacy'),
    page('Limits', '/reference/limits'),
  ] },
];

export default defineConfig({
  title: 'TeleMate',
  titleTemplate: ':title | TeleMate for Telegram',
  description: 'An open-source personal secretary for your Telegram account. Setup, every feature and every setting explained.',
  lang: 'en',
  cleanUrls: true,
  srcExclude: ['.settings/**', 'README.md'],
  head: [
    ['link', { rel: 'icon', href: '/favicon.ico', sizes: '32x32' }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    ['link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }],
    ['meta', { name: 'theme-color', content: '#FF6B4A' }],
    ['meta', { property: 'og:site_name', content: 'TeleMate' }],
    ['meta', { property: 'og:locale', content: 'en' }],
    ['meta', { property: 'og:image', content: `${SITE}/og.png` }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { property: 'og:image:alt', content: 'TeleMate, an open-source secretary for your own Telegram account' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],
  sitemap: { hostname: SITE },
  transformHead({ page, title, description }) {
    if (page === '404.md') return [['meta', { name: 'robots', content: 'noindex' }]];
    const home = page === 'index.md';
    const url = `${SITE}/${page.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')}`;
    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:type', content: home ? 'website' : 'article' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      // Tells Google the name of the site.
      ...(home ? [['script', { type: 'application/ld+json' }, JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'TeleMate', url })]] : []),
    ];
  },
  buildEnd({ outDir }) {
    writeFileSync(join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  },
  themeConfig: {
    logo: '/logo.svg',
    nav: [
      { text: 'Guide', link: '/guide/what-is-telemate', activeMatch: '^/guide/' },
      { text: 'Features', link: '/features/', activeMatch: '^/features/' },
      { text: 'Reference', link: '/reference/commands', activeMatch: '^/reference/' },
    ],
    sidebar: { '/guide/': guide, '/features/': features, '/reference/': reference },
    socialLinks: [{ icon: 'telegram', link: CHANNEL, ariaLabel: 'News channel on Telegram' }, { icon: 'github', link: REPO }],
    editLink: { pattern: `${REPO}/edit/main/site/:path`, text: 'Improve this page' },
    outline: { level: [2, 3], label: 'On this page' },
    search: { provider: 'local' },
    footer: { message: 'TeleMate is an unofficial project. It is not affiliated with or endorsed by Telegram.', copyright: `Open source under the MIT licence. <a href="${CHANNEL}">News</a> and <a href="${SUPPORT}">support</a> on Telegram.` },
  },
});
