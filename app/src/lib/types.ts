import type { RichText } from './rich';

export type Value = unknown;
export interface Setting {
  value: Value;
  source: 'chat' | 'owner' | 'config' | 'mode' | 'default';
  type: 'flag' | 'choice' | 'number' | 'text' | 'words' | 'hours' | 'list' | 'chat' | 'photos';
  label: string;
  min?: number;
  max?: number;
  prompt?: string;
  template?: string;
  options?: { value: string; label: string }[];
}
export interface Feature {
  id: string;
  name: string;
  about: string;
  settings: string[];
  perChat: boolean;
  missing: string[];
}
export interface SettingsData {
  features: Feature[];
  groups: { id: string; name: string; settings: string[] }[];
  settings: Record<string, Setting>;
  sources: Record<Setting['source'], string>;
  keys: { id: string; url: string; stored: boolean }[];
  sample: Record<string, string>;
}
export interface Report {
  messages: number;
  people: number;
  replies: number;
  responseSeconds: number | null;
  rules: { name: string; count: number }[];
  features: { name: string; count: number }[];
  byDay: { date: string; messages: number; people: number; replies: number }[];
  unanswered: { id: number; chatId: number; person: string; text: string; askedAt: number }[];
}
export interface Overview {
  connected: boolean;
  rights: Record<string, boolean>;
  repliesOn: boolean;
  paused: false | { until: number | null };
  away: false | { until: number | null; reason: string | null };
  mode: string;
  timezone: string;
  premium: boolean;
  statuses: string[];
  waiting: { id: number; name: string; since: number }[];
  week: Report;
  problems: string[];
}
export interface PersonRow {
  id: number;
  name: string;
  username: string | null;
  known: boolean;
  ignored: boolean;
  tags: string[];
  stage: string | null;
  lastInAt: number | null;
  waitingSince: number | null;
}
export interface Person extends PersonRow {
  muted: boolean;
  paused: false | number;
  memo: string | null;
  stages: string[];
  firstSeenAt: number | null;
}
export interface Request {
  id: number;
  chatId: number;
  person: string | null;
  title: string;
  answers: [string, string][];
  status: string;
  createdAt: number;
}
export interface Booking {
  id: number;
  person: string | null;
  service: string;
  startsAt: number;
  endsAt: number;
}
export interface Planned {
  id: number;
  person: string | null;
  text: string;
  runAt: number;
  daily: boolean;
}
export interface Reply {
  text?: RichText;
  media?: { type: string; file: string };
  buttons?: { text: string; url: string }[][];
}
export interface Note {
  id: number;
  name: string;
  reply: Reply;
  faq: boolean;
}
export interface Mode {
  id: string;
  name: string;
  base: string;
  own: boolean;
}
export interface ModePreview {
  name: string;
  changes: { name: string; label: string; from: string; to: string }[];
  kept: { name: string; label: string; value: string }[];
}
