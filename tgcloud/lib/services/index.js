import { fetch } from 'sdk';
import { t } from '../locales/index.js';
import { lookup, notFound, ServiceError } from './lookup.js';

// One adapter per outside service. Checked live in December 2026.
//   Frankfurter, dictionaryapi.dev, Wikipedia, GitHub, iTunes Search, Razorpay IFSC: free, no key.
//   Open-Meteo: free for non-commercial use only; its terms ask for a link next to the data.
//   AniList: free for non-commercial use and small businesses.
//   is.gd: links are permanent. MyMemory: keeps the texts it gets. OMDb: needs a free key.

const query = (params) => Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const lines = (...parts) => parts.filter(Boolean).join('\n');
const short = (text, max = 700) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const convert = (amount, from, to, limit) =>
  lookup('Frankfurter', `https://api.frankfurter.dev/v1/latest?${query({ base: from, symbols: to })}`, {
    limit,
    read: ({ rates, date }) => {
      if (!rates?.[to]) throw notFound();
      return { rate: rates[to], date };
    },
  }).then(({ rate, date }) => {
    const show = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
    return `${show(amount)} ${from} = ${show(amount * rate)} ${to}\n${t('rate_from', { date })}`;
  });

/** The largest place of that name: the service itself lists the Kochi in Japan before the one in India. */
export const findPlace = (name, limit) =>
  lookup('Open-Meteo', `https://geocoding-api.open-meteo.com/v1/search?${query({ name, count: 10 })}`, {
    limit, ttl: 86400,
    read: ({ results }) => {
      if (!results?.length) throw notFound();
      const [best] = [...results].sort((a, b) => (b.population ?? 0) - (a.population ?? 0));
      const { latitude, longitude, timezone } = best;
      return { name: [best.name, best.country].filter(Boolean).join(', '), latitude, longitude, timezone };
    },
  });

const WEATHER = [[0, 'clear'], [3, 'cloudy'], [48, 'fog'], [57, 'drizzle'], [67, 'rain'], [77, 'snow'], [82, 'rain'], [86, 'snow'], [99, 'thunder']];

export async function weather(name, limit) {
  const place = await findPlace(name, limit);
  const url = `https://api.open-meteo.com/v1/forecast?${query({
    latitude: place.latitude, longitude: place.longitude, timezone: 'auto', forecast_days: 1,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  })}`;
  return lookup('Open-Meteo', url, {
    limit, ttl: 900,
    read: ({ current, daily }) => t('weather', {
      place: place.name,
      sky: t(`sky_${WEATHER.find(([code]) => current.weather_code <= code)[1]}`),
      now: Math.round(current.temperature_2m), feels: Math.round(current.apparent_temperature),
      max: Math.round(daily.temperature_2m_max[0]), min: Math.round(daily.temperature_2m_min[0]),
      rain: daily.precipitation_probability_max[0] ?? 0, humidity: current.relative_humidity_2m, wind: Math.round(current.wind_speed_10m),
    }),
  });
}

export const define = (word, limit) =>
  lookup('dictionaryapi.dev', `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, {
    limit, ttl: 86400,
    read: ([entry]) => lines(entry.word, ...entry.meanings.slice(0, 3).map((m) => `${m.partOfSpeech}: ${m.definitions[0].definition}`)),
  });

export const wiki = (text, limit) =>
  lookup('Wikipedia', `https://en.wikipedia.org/w/api.php?${query({
    action: 'query', format: 'json', formatversion: 2, generator: 'search', gsrsearch: text, gsrlimit: 1,
    prop: 'extracts|info', inprop: 'url', exintro: 1, explaintext: 1, exsentences: 3,
  })}`, {
    limit, ttl: 86400,
    read: (data) => {
      const page = data.query?.pages?.[0];
      if (!page) throw notFound();
      return lines(page.title, short(page.extract ?? ''), page.fullurl);
    },
  });

export const anime = (search, limit) =>
  lookup('AniList', 'https://graphql.anilist.co', {
    limit, ttl: 86400, method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'query($s:String){Media(search:$s,type:ANIME){title{romaji english} episodes averageScore siteUrl description}}',
      variables: { s: search },
    }),
    read: ({ data: { Media: m } }) => lines(
      m.title.english ?? m.title.romaji,
      [m.averageScore && `${m.averageScore}/100`, m.episodes && t('episodes', { count: m.episodes })].filter(Boolean).join(', '),
      short((m.description ?? '').replace(/<[^>]*>/g, '').trim(), 500), m.siteUrl,
    ),
  });

export const github = (name, limit) =>
  lookup('GitHub', `https://api.github.com/${name.includes('/') ? 'repos' : 'users'}/${name}`, {
    limit,
    read: (r) => (r.full_name
      ? lines(r.full_name, r.description, [`${r.stargazers_count} stars`, r.language].filter(Boolean).join(', '), r.html_url)
      : lines(r.name ? `${r.name} (${r.login})` : r.login, r.bio, t('github_user', { repos: r.public_repos, followers: r.followers }), r.html_url)),
  });

export const app = (term, limit) =>
  lookup('App Store', `https://itunes.apple.com/search?${query({ term, entity: 'software', limit: 1 })}`, {
    limit, ttl: 86400,
    read: ({ results: [found] }) => {
      if (!found) throw notFound();
      const rating = found.averageUserRating && `${found.averageUserRating.toFixed(1)}/5`;
      return lines(found.trackName, found.sellerName, [rating, found.formattedPrice].filter(Boolean).join(', '), found.trackViewUrl);
    },
  });

export const ifsc = (code, limit) =>
  lookup('Razorpay IFSC', `https://ifsc.razorpay.com/${code}`, {
    limit, ttl: 86400,
    read: (b) => lines(`${b.BANK}, ${b.BRANCH}`, b.ADDRESS, [b.CITY, b.STATE].filter(Boolean).join(', '), `IFSC ${b.IFSC}`),
  });

export const movie = (title, limit, key) =>
  lookup('OMDb', `https://www.omdbapi.com/?${query({ apikey: key, t: title })}`, {
    limit, ttl: 86400,
    read: (m) => {
      if (m.Response !== 'True') throw notFound();
      return lines(`${m.Title} (${m.Year})`, `IMDb ${m.imdbRating}`, short(m.Plot ?? '', 500), `https://www.imdb.com/title/${m.imdbID}/`);
    },
  });

export const translate = (text, to, limit) =>
  lookup('MyMemory', `https://api.mymemory.translated.net/get?${query({ q: text, langpair: `Autodetect|${to}` })}`, {
    limit, ttl: 0,
    read: ({ responseData, responseStatus }) => {
      if (Number(responseStatus) !== 200) throw new ServiceError(t('lookup_down', { service: 'MyMemory' }));
      return responseData.translatedText;
    },
  });

export const shorten = (url, limit) =>
  lookup('is.gd', `https://is.gd/create.php?${query({ format: 'json', url })}`, {
    limit, ttl: 86400,
    read: ({ shorturl }) => {
      if (!shorturl) throw notFound();
      return shorturl;
    },
  });

/** Where a link ends up. The request follows the redirects; the page itself is not read. */
export async function expand(url) {
  try {
    return (await fetch(url, { headers: { 'User-Agent': 'TeleMate' } })).url;
  } catch {
    throw new ServiceError(t('lookup_down', { service: url }));
  }
}

/** Telegram fetches the picture itself. */
export const qrUrl = (text) => `https://api.qrserver.com/v1/create-qr-code/?${query({ size: '400x400', margin: 16, data: text })}`;

/** The song someone plays right now, or ''. Last.fm wants to be named where its data is shown. */
export const nowPlaying = (user, key) =>
  lookup('Last.fm', `https://ws.audioscrobbler.com/2.0/?${query({ method: 'user.getrecenttracks', user, api_key: key, format: 'json', limit: 1 })}`, {
    limit: 500, ttl: 0,
    read: ({ recenttracks }) => {
      const track = [recenttracks.track].flat()[0];
      return track?.['@attr']?.nowplaying === 'true' ? `${short(`${track.artist['#text']} - ${track.name}`, 90)} (last.fm)` : '';
    },
  });
