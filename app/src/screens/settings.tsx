import { useState, type ReactNode } from 'react';
import { HoursField, ListRows, type Hours } from '@/components/list-editor';
import { LISTS } from '@/components/list-specs';
import { Field, LinkRow, Loaded, Problem, Row, Screen, Section } from '@/components/parts';
import { RichEditor } from '@/components/rich-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAction, useApp, useLoad } from '@/lib/app';
import { canDraw, plain, preview, type RichText } from '@/lib/rich';
import { call } from '@/lib/telegram';
import type { Setting, SettingsData, Value } from '@/lib/types';
import { Files } from './files';
import { Modes } from './modes';
import { Notes } from './notes';

/** Settings for one chat only, when given. */
type Chat = { id: number; name: string };

export function Settings() {
  const { open } = useApp();
  return (
    <Screen title="Settings" root>
      <Section>
        <LinkRow title="Features" sub="What TeleMate does for you, and how" onClick={() => open(<Features />)} />
        <LinkRow title="Mode" sub="Personal, Creator, Business or your own" onClick={() => open(<Modes />)} />
        <LinkRow title="Saved answers" sub="Texts to reuse, also as an FAQ" onClick={() => open(<Notes />)} />
      </Section>
      <Section>
        <LinkRow title="About you" onClick={() => open(<GroupScreen id="general" />)} />
        <LinkRow title="Automatic replies" onClick={() => open(<GroupScreen id="replies" />)} />
        <LinkRow title="Commands" onClick={() => open(<GroupScreen id="commands" />)} />
      </Section>
      <Section>
        <LinkRow title="Service keys" onClick={() => open(<Keys />)} />
        <LinkRow title="Backup and export" onClick={() => open(<Files />)} />
      </Section>
    </Screen>
  );
}

const useSettings = (chat?: Chat) => useLoad<SettingsData>('settings', chat ? { chatId: chat.id } : {});

export function Features({ chat }: { chat?: Chat }) {
  const { open } = useApp();
  const data = useSettings(chat);
  return (
    <Screen title={chat ? `Settings for ${chat.name}` : 'Features'} about={chat && 'Changes here only count in this chat.'}>
      <Loaded from={data}>
        {({ features, settings }) => {
          const shown = features.filter((feature) => !chat || feature.perChat);
          const isHidden = (id: string) => settings[`${id}.hidden`]?.value === true;
          const rows = (list: typeof features): ReactNode => list.map((feature) => {
            const on = settings[`${feature.id}.enabled`];
            return <LinkRow key={feature.id} title={feature.name} sub={feature.missing.length ? `Needs permission to ${feature.missing.join(', ')}` : undefined} value={on && (on.value ? 'On' : 'Off')} onClick={() => open(<FeatureScreen id={feature.id} chat={chat} />)} />;
          });
          const hidden = shown.filter((feature) => isHidden(feature.id));
          return (
            <>
              <Section>{rows(shown.filter((feature) => !isHidden(feature.id)))}</Section>
              {hidden.length > 0 && <Section title="More features" note="Hidden in your mode. They work the same once you switch them on.">{rows(hidden)}</Section>}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

export function FeatureScreen({ id, chat }: { id: string; chat?: Chat }) {
  const data = useSettings(chat);
  const feature = data.data?.features.find((entry) => entry.id === id);
  return (
    <Screen title={feature?.name ?? 'Feature'} about={feature?.about}>
      <Loaded from={data}>
        {(loaded) => (
          <>
            {feature!.missing.length > 0 && <Problem>Your bot needs permission to {feature!.missing.join(', ')}. Allow it in Telegram Settings, under your connected chatbots.</Problem>}
            <SettingList data={loaded} names={feature!.settings} chat={chat} set={data.set} />
          </>
        )}
      </Loaded>
    </Screen>
  );
}

function GroupScreen({ id }: { id: string }) {
  const data = useSettings();
  const group = data.data?.groups.find((entry) => entry.id === id);
  return (
    <Screen title={group?.name ?? 'Settings'}>
      <Loaded from={data}>{(loaded) => <SettingList data={loaded} names={group!.settings.filter((name) => name !== 'mode')} set={data.set} />}</Loaded>
    </Screen>
  );
}

function SettingList({ data, names, chat, set }: { data: SettingsData; names: string[]; chat?: Chat; set(data: SettingsData): void }) {
  const { say } = useApp();
  const { busy, error, run } = useAction();
  const store = async (name: string, input: object) => {
    const setting = await call<Setting>('saveSetting', { name, ...input, ...(chat && { chatId: chat.id }) });
    set({ ...data, settings: { ...data.settings, [name]: setting } });
  };
  const mine = chat ? 'chat' : 'owner';
  const parts = (name: string) => {
    const setting = data.settings[name];
    const reset = () => store(name, { reset: true });
    return {
      name, setting, sample: data.sample, busy,
      save: (value: Value) => store(name, { value }),
      change: (value: Value) => run(() => store(name, { value })),
      reset: setting.source === mine ? reset : undefined,
      source: setting.source !== 'default' && (
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          Set by: {data.sources[setting.source]}
          {setting.source === mine && <button type="button" className="min-h-9 cursor-pointer px-1 text-link" disabled={busy} aria-label={`Reset ${setting.label}`} onClick={() => run(async () => { await reset(); say('Reset'); })}>Reset</button>}
        </span>
      ),
    };
  };
  const isList = (name: string) => data.settings[name].type === 'list';
  return (
    <>
      {error && <Problem>{error}</Problem>}
      <Section>{names.filter((name) => !isList(name)).map((name) => <SettingField key={name} {...parts(name)} />)}</Section>
      {names.filter(isList).map((name) => {
        const { setting, source, save } = parts(name);
        return <Section key={name} title={setting.label}><ListRows spec={LISTS[name]} value={setting.value} save={save} />{source && <Row>{source}</Row>}</Section>;
      })}
    </>
  );
}

interface FieldProps { name: string; setting: Setting; source: ReactNode; sample: Record<string, string>; busy: boolean; save(value: Value): Promise<unknown>; change(value: Value): void; reset?(): Promise<unknown> }

function SettingField({ setting, source, busy, change, ...rest }: FieldProps) {
  const { open } = useApp();
  const { type, value, options } = setting;
  const label = rest.name.endsWith('.enabled') ? 'Switched on' : setting.label;
  if (type === 'flag') {
    const id = `s-${rest.name}`;
    return (
      <Row>
        <div className="flex-1"><label htmlFor={id}>{label}</label>{source}</div>
        <Switch id={id} checked={value === true} disabled={busy} onCheckedChange={change} />
      </Row>
    );
  }
  if (type === 'choice') {
    return (
      <Field label={label}>
        {(props) => (
          <>
            <NativeSelect {...props} value={value as string} disabled={busy} onChange={(event) => change(event.target.value)}>
              {options!.map((option) => <NativeSelectOption key={option.value} value={option.value}>{option.label}</NativeSelectOption>)}
            </NativeSelect>
            {source}
          </>
        )}
      </Field>
    );
  }
  if (type === 'chat') return <Row><div className="flex-1">{label}{source}</div><span className="text-muted-foreground">{value ? 'Chosen' : 'Choose it with /log in the bot chat'}</span></Row>;
  if (type === 'photos') return <Row><div className="flex-1">{label}{source}</div><span className="text-muted-foreground">{`${(value as string[]).length}. Add with /profilephoto in the bot chat`}</span></Row>;
  return (
    <LinkRow
      title={label}
      sub={<>{show(setting)}{source && setting.source !== 'mode' && <span className="block">Changed</span>}</>}
      onClick={() => open(<EditScreen setting={setting} source={source} busy={busy} change={change} {...rest} />)}
    />
  );
}

function show({ type, value, template }: Setting) {
  if (type === 'hours') return value ? `${(value as Hours).from} to ${(value as Hours).to}` : 'Any time';
  if (type === 'words') return (value as string[]).join(', ') || 'None';
  return value === null ? (template ?? 'Not set') : template ? plain(value as RichText) : String(value);
}

/** One value on a screen of its own, saved with a button. */
function EditScreen({ setting, name, sample, save, reset }: FieldProps) {
  const { back, say } = useApp();
  const { busy, error, run } = useAction();
  const { type, label, prompt, template, min, max } = setting;
  const [value, setValue] = useState<Value>(type === 'words' ? (setting.value as string[]).join(', ') : setting.value);
  const text = typeof value === 'string' ? value : '';
  const long = /instructions|knowledge|week|holidays/.test(name);
  const isMessage = Boolean(template);
  const ready = () => (type === 'words' ? text.split(',').map((word) => word.trim()).filter(Boolean) : type === 'text' && !isMessage ? text.trim() || null : value ?? null);
  const hint = type === 'number' ? `From ${min} to ${max}` : type === 'words' ? 'Separate them with commas.' : prompt;
  const store = (send: () => Promise<unknown>, done: string) => run(async () => { await send(); say(done); back(); });
  return (
    <Screen title={label}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void store(() => save(ready()), 'Saved'); }}>
        <Section>
          {type === 'hours' ? (
            <HoursField label={label} hint="Your own time. Leave both empty for any time." value={value as Hours | null} onChange={setValue} />
          ) : isMessage ? (
            <RichEditor label={label} value={(value as RichText | null) ?? undefined} placeholder={template} onChange={setValue} />
          ) : (
            <Field label={label} hint={hint}>
              {(props) =>
                type === 'number' ? (
                  <Input {...props} type="number" inputMode="numeric" min={min} max={max} value={(value as number) ?? ''} onChange={(event) => setValue(event.target.value === '' ? null : event.target.valueAsNumber)} />
                ) : long ? (
                  <Textarea {...props} className="min-h-32" value={text} onChange={(event) => setValue(event.target.value)} />
                ) : (
                  <Input {...props} value={text} onChange={(event) => setValue(event.target.value)} />
                )
              }
            </Field>
          )}
        </Section>
        {isMessage && canDraw((value as RichText | null) ?? '') && (
          <Section title="With names and times filled in">
            <div className="rich p-4" dangerouslySetInnerHTML={{ __html: preview((value as RichText | null) ?? template!, sample) }} />
          </Section>
        )}
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={busy}>Save</Button>
      </form>
      {reset && <Button type="button" variant="secondary" disabled={busy} onClick={() => store(reset, 'Reset')}>Reset to default</Button>}
    </Screen>
  );
}

function Keys() {
  const data = useSettings();
  return (
    <Screen title="Service keys" about="Some commands use a service that needs a key of your own.">
      <Loaded from={data}>
        {({ keys }) => (
          <Section note="Add or replace a key in the private chat with your bot: send /key, the name and the key. Your message is deleted right away and the key is never shown again.">
            {keys.map((key) => (
              <Row key={key.id}>
                <span className="flex-1">{key.id}<a className="block text-sm text-link" href={key.url} target="_blank" rel="noreferrer">Get a key</a></span>
                <span className="text-muted-foreground">{key.stored ? 'Stored' : 'Not set'}</span>
              </Row>
            ))}
          </Section>
        )}
      </Loaded>
    </Screen>
  );
}
