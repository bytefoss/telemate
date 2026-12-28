/** Describes the lists the owner can edit, so one editor can draw them all. */
export interface FieldSpec {
  key: string; // 'reply.text' is a text inside "reply"
  label: string;
  kind: 'text' | 'long' | 'number' | 'words' | 'choice' | 'flag' | 'hours' | 'buttons' | 'fields' | 'lines';
  hint?: string;
  options?: [value: string, label: string][];
  fields?: FieldSpec[];
}
export type Entry = Record<string, unknown>;
export interface ListSpec {
  noun: string;
  title(entry: Entry): string;
  sub?(entry: Entry): string;
  fields: FieldSpec[];
  blank: Entry;
  /** Set when the setting is { name: value } instead of a list. */
  pairs?: true;
  /** Texts people get, so placeholders such as {first_name} work. */
  message?: true;
  /** Where the ID of a new entry comes from. */
  idFrom?: string;
}

const text = (entry: Entry, key: string) => String(entry[key] ?? '');
const replyText = (entry: Entry) => (entry.reply as { text?: string } | undefined)?.text ?? 'Sends a file';
const REPLY: FieldSpec[] = [
  { key: 'reply.text', label: 'Reply', kind: 'long' },
  { key: 'reply.buttons', label: 'Link buttons', kind: 'buttons', hint: 'One per line: the text, a space, then the link. Such as: Prices https://example.com' },
];
const rules: ListSpec = {
  noun: 'rule', message: true,
  title: (rule) => (rule.words as string[]).join(', '),
  sub: replyText,
  blank: { match: 'contains', words: [], reply: {} },
  fields: [
    { key: 'words', label: 'Words', kind: 'words', hint: 'Separate them with commas.' },
    { key: 'match', label: 'Answer when a message', kind: 'choice', options: [['contains', 'contains one of the words'], ['exact', 'is exactly one of them'], ['starts_with', 'starts with one of them'], ['regex', 'matches a pattern (regular expression)']] },
    ...REPLY,
    { key: 'cooldown', label: 'Wait before answering again (seconds)', kind: 'number' },
    { key: 'priority', label: 'Priority', kind: 'number', hint: 'When several rules fit, the highest number answers.' },
    { key: 'tags', label: 'Only for people with these tags', kind: 'words' },
    { key: 'hours', label: 'Only between', kind: 'hours' },
  ],
};

export const LISTS: Record<string, ListSpec> = {
  'keywords.rules': rules,
  'keywords.added': rules,
  'commands.custom': {
    noun: 'command', message: true, title: (command) => text(command, 'name'), sub: replyText, blank: { name: '', reply: {} },
    fields: [{ key: 'name', label: 'Name', kind: 'text', hint: 'One small word. You type it after your command symbol.' }, ...REPLY],
  },
  'commands.aliases': {
    noun: 'alias', pairs: true, title: (alias) => text(alias, 'name'), sub: (alias) => `Runs ${text(alias, 'value')}`, blank: { name: '', value: '' },
    fields: [{ key: 'name', label: 'Your name for it', kind: 'text' }, { key: 'value', label: 'Runs the command', kind: 'text', hint: 'Such as afk' }],
  },
  'away.statuses': {
    noun: 'status', pairs: true, title: (status) => text(status, 'name'), sub: (status) => `Lasts ${text(status, 'value')}`, blank: { name: '', value: '1h' },
    fields: [{ key: 'name', label: 'Status', kind: 'text', hint: 'In small letters, such as: in a meeting' }, { key: 'value', label: 'Lasts', kind: 'text', hint: 'Such as 30m, 2h or 1d' }],
  },
  'forms.list': {
    noun: 'form', message: true, title: (form) => text(form, 'title'), sub: (form) => `${(form.fields as unknown[]).length} questions`, idFrom: 'title',
    blank: { title: '', words: [], fields: [{ name: 'name', type: 'text', question: 'What is your name?' }] },
    fields: [
      { key: 'title', label: 'Title', kind: 'text' },
      { key: 'words', label: 'Words that start it', kind: 'words', hint: 'Separate them with commas.' },
      {
        key: 'fields', label: 'Questions', kind: 'fields', fields: [
          { key: 'question', label: 'Question', kind: 'text', hint: 'Empty: TeleMate asks for the short name.' },
          { key: 'name', label: 'Short name', kind: 'text', hint: 'Small letters, digits, _ and -' },
          { key: 'type', label: 'Answer', kind: 'choice', options: [['text', 'Text'], ['number', 'Number'], ['phone', 'Phone number'], ['email', 'Email address'], ['date', 'Date'], ['choice', 'One of these options']] },
          { key: 'options', label: 'Options', kind: 'lines', hint: 'Only for "One of these options". One per line.' },
          { key: 'optional', label: 'May be skipped', kind: 'flag' },
        ],
      },
      { key: 'thanks', label: 'Text after the last answer', kind: 'long' },
    ],
  },
  'orders.items': {
    noun: 'item', title: (item) => text(item, 'name'), sub: (item) => text(item, 'price'), blank: { name: '' },
    fields: [
      { key: 'name', label: 'Name', kind: 'text' },
      { key: 'price', label: 'Price', kind: 'text', hint: 'As people should see it, such as ₹500' },
      { key: 'description', label: 'Description', kind: 'long' },
      { key: 'photo', label: 'Photo', kind: 'text', hint: 'A public link to a picture.' },
    ],
  },
  'bookings.services': {
    noun: 'service', title: (service) => text(service, 'name'), sub: (service) => [`${service.minutes} min`, service.price].filter(Boolean).join(', '), blank: { name: '', minutes: 30 },
    fields: [{ key: 'name', label: 'Name', kind: 'text' }, { key: 'minutes', label: 'Minutes', kind: 'number' }, { key: 'price', label: 'Price', kind: 'text' }],
  },
};
