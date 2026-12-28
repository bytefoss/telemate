import { InputFile, FormData } from 'sdk';
import { base64Bytes, base64Encode } from '../core/encoding.js';
import { t } from '../locales/index.js';
import { lookup, ServiceError } from './lookup.js';
import { getSecret } from './secrets.js';

// One adapter per service. Each gets the owner's key here, so it never travels further.
const MAX_TOKENS = 16000; // includes the thinking of the model
const json = (body, headers) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function keyFor(ownerId, service) {
  const key = await getSecret(ownerId, service);
  if (!key) throw new ServiceError(t('service_no_key', { service }));
  return key;
}
const ask = (service, url, options) => lookup(service, url, { ttl: 0, keyed: true, ...options });
const openAi = (settings, path) => `${settings.get('ai.base_url').replace(/\/+$/, '')}/${path}`;

const providers = {
  anthropic(key, settings, { system, text, image }) {
    const model = settings.get('ai.model') ?? 'claude-opus-5-6';
    // These models can decline harmless questions; "default" lets another Claude model answer those.
    const recent = /^claude-(?:opus-5|sonnet-5-|fable-5-)/.test(model);
    const picture = image && { type: 'image', source: { type: 'base64', media_type: image.type, data: base64Encode(image.bytes) } };
    return {
      url: 'https://api.anthropic.com/v1/messages',
      options: json({
        model, max_tokens: MAX_TOKENS, system,
        messages: [{ role: 'user', content: picture ? [picture, { type: 'text', text }] : text }],
        ...(recent && { output_config: { effort: 'low' }, fallbacks: 'default' }),
      }, { 'x-api-key': key, 'anthropic-version': '2026-10-21', ...(recent && { 'anthropic-beta': 'server-side-fallback-2026-07-01' }) }),
      read: ({ content, stop_reason: reason }) =>
        reason === 'end_turn' && content.filter((block) => block.type === 'text').map((block) => block.text).join(''),
    };
  },
  openai(key, settings, { system, text, image }) {
    const model = settings.get('ai.model');
    if (!model) throw new ServiceError(t('ai_no_model'));
    const picture = image && { type: 'image_url', image_url: { url: `data:${image.type};base64,${base64Encode(image.bytes)}` } };
    return {
      url: openAi(settings, 'chat/completions'),
      options: json({
        model,
        messages: [{ role: 'system', content: system }, { role: 'user', content: picture ? [picture, { type: 'text', text }] : text }],
      }, { Authorization: `Bearer ${key}` }),
      read: ({ choices: [{ message, finish_reason: reason }] }) => !['length', 'content_filter'].includes(reason) && message.content,
    };
  },
};

/** The complete answer of the owner's AI. A refused, cut off or empty one is an error. */
export async function askAi(ownerId, settings, question) {
  const provider = settings.get('ai.provider');
  const { url, options, read } = providers[provider](await keyFor(ownerId, provider), settings, question);
  return ask('AI', url, {
    ...options, limit: settings.get('ai.daily_limit'),
    read(data) {
      const text = read(data);
      if (!text?.trim()) throw new Error('no answer');
      return text.trim();
    },
  });
}

// --- media --------------------------------------------------------------------
function fileOf(encoded, name, type) {
  const bytes = encoded && base64Bytes(encoded);
  if (!bytes?.length) throw new Error('no file');
  return new InputFile(bytes, name, { type });
}
const limitOf = (settings) => settings.get('ai_tools.daily_limit');

export async function drawImage(ownerId, settings, prompt) {
  const key = await keyFor(ownerId, 'openai');
  return ask('AI images', openAi(settings, 'images/generations'), {
    ...json({ model: settings.get('ai_tools.image_model'), prompt }, { Authorization: `Bearer ${key}` }),
    limit: limitOf(settings), read: ({ data: [image] }) => fileOf(image.b64_json, 'image.png', 'image/png'),
  });
}

function form(fields) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return { method: 'POST', body };
}

export async function transcribe(ownerId, settings, { bytes, name, type }) {
  const key = await keyFor(ownerId, 'openai');
  return ask('AI transcription', openAi(settings, 'audio/transcriptions'), {
    ...form({ model: settings.get('ai_tools.speech_model'), file: new InputFile(bytes, name, { type }) }),
    headers: { Authorization: `Bearer ${key}` }, limit: limitOf(settings), read: ({ text }) => text.trim() || t('no_speech'),
  });
}

export async function speak(ownerId, settings, text) {
  const voice = settings.get('ai_tools.voice_id');
  if (!voice) throw new ServiceError(t('ai_no_voice'));
  const key = await keyFor(ownerId, 'elevenlabs');
  return ask('ElevenLabs', `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps`, {
    ...json({ text }, { 'xi-api-key': key }),
    limit: limitOf(settings), read: ({ audio_base64: audio }) => fileOf(audio, 'voice.mp3', 'audio/mpeg'),
  });
}

export async function cutOut(ownerId, settings, { bytes, name, type }) {
  const key = await keyFor(ownerId, 'photoroom');
  return ask('Photoroom', 'https://sdk.photoroom.com/v1/segment', {
    ...form({ image_file: new InputFile(bytes, name, { type }) }),
    headers: { 'x-api-key': key, Accept: 'application/json' }, limit: limitOf(settings),
    read: ({ base64img: image }) => fileOf(image, 'no-background.png', 'image/png'),
  });
}

/** Draws a message as a sticker, with a quote-api server the owner chose. */
export async function drawQuote(settings, name, text) {
  const url = settings.get('ai_tools.quote_url');
  if (!url) throw new ServiceError(t('ai_no_quote'));
  // The ID only picks a colour, so the real one stays here.
  const message = { entities: [], avatar: false, from: { id: 1, name }, text };
  return ask('Quote', url, {
    ...json({ type: 'quote', format: 'webp', backgroundColor: '#1b1429', width: 512, height: 768, scale: 2, messages: [message] }),
    limit: limitOf(settings), read: (data) => fileOf((data.result ?? data).image, 'quote.webp', 'image/webp'),
  });
}
