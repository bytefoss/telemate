import { publicLink } from '../core/links.js';
import { choice, customText, flag, number, optionalText } from '../settings/types.js';

const off = { enabled: { default: false } };
const link = (v) => (typeof v === 'string' && publicLink(v) ? null : 'must be a public http or https address');
const model = (value) => customText(value, (v) => (typeof v === 'string' && /^[\w./:-]{1,100}$/.test(v) ? null : 'must be a model name'));

/** Answers in a task, because an AI is slow. Later features may greet meanwhile. */
export const ai = {
  id: 'ai',
  automatic: true,
  preset: off,
  settings: {
    replies: choice(['suggest', 'auto'], 'suggest'),
    provider: choice(['anthropic', 'openai'], 'anthropic'),
    base_url: customText('https://api.openai.com/v1', link),
    model: optionalText(100),
    tone: optionalText(200),
    instructions: optionalText(4000),
    knowledge: optionalText(30000),
    context_messages: number(1, 50, 15),
    daily_limit: number(1, 5000, 100),
    notice: flag(true),
    notice_text: optionalText(300, { template: 'ai_notice' }),
    fallback: optionalText(1000, { template: 'ai_fallback' }),
  },
  async plan({ message, askAi }) {
    if (message.text ?? message.caption) await askAi();
    return null;
  },
};

export const aiTools = {
  id: 'ai_tools',
  preset: off,
  commands: ['ai', 'summary', 'rewrite', 'fixgrammar', 'imagine', 'stt', 'tts', 'ocr', 'rmbg', 'quote'],
  settings: {
    daily_limit: number(1, 1000, 50),
    image_model: model('gpt-image-2.6-flare'),
    speech_model: model('gpt-transcribe'),
    voice_id: customText(null, (v) => (v === null || /^\w{1,64}$/.test(v) ? null : 'must be a voice ID')),
    quote_url: customText(null, (v) => (v === null ? null : link(v))),
  },
};
