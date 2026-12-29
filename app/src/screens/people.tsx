import { useDeferredValue, useState } from 'react';
import { Confirm, Empty, Field, LinkRow, Loaded, Problem, Row, Screen, Section } from '@/components/parts';
import { RichEditor } from '@/components/rich-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { ago, useAction, useApp, useLoad, useWhen } from '@/lib/app';
import type { RichText } from '@/lib/rich';
import { call } from '@/lib/telegram';
import type { Person, PersonRow } from '@/lib/types';
import { Features } from './settings';

export function People() {
  const { open } = useApp();
  const [typed, setTyped] = useState('');
  const query = useDeferredValue(typed);
  const people = useLoad<{ total: number; people: PersonRow[] }>('people', { query });
  return (
    <Screen title="People" root>
      <Input type="search" aria-label="Search people" placeholder="Name, username, tag or stage" value={typed} onChange={(event) => setTyped(event.target.value)} className="bg-background" />
      <Loaded from={people}>
        {(data) => data.people.length ? (
          <Section note={data.total > data.people.length ? `Showing ${data.people.length} of ${data.total}. Search to find the others.` : undefined}>
            {data.people.map((person) => (
              <LinkRow
                key={person.id}
                title={person.name}
                sub={[person.known ? 'Known' : 'Stranger', person.ignored && 'ignored', person.stage, ...person.tags].filter(Boolean).join(', ')}
                value={person.waitingSince ? `waits ${ago(person.waitingSince)}` : undefined}
                onClick={() => open(<PersonScreen id={person.id} />)}
              />
            ))}
          </Section>
        ) : <Empty>{query ? 'Nobody matches this search.' : 'People appear here after they write to you.'}</Empty>}
      </Loaded>
    </Screen>
  );
}

export function PersonScreen({ id }: { id: number }) {
  const person = useLoad<Person>('person', { id });
  return person.data ? <PersonPage key={JSON.stringify([person.data.tags, person.data.memo])} person={person.data} set={person.set} /> : <Screen title="Person"><Loaded from={person}>{() => null}</Loaded></Screen>;
}

function PersonPage({ person, set }: { person: Person; set(person: Person): void }) {
  const { open, back, say } = useApp();
  const when = useWhen();
  const { busy, error, run } = useAction();
  const [tags, setTags] = useState(person.tags.join(', '));
  const [memo, setMemo] = useState(person.memo ?? '');
  const { id } = person;
  const change = (input: object, done?: string) => run(async () => {
    set(await call<Person>('person', { id, ...input }));
    if (done) say(done);
  });
  const toggles = [
    { label: 'I know this person', sub: 'Strangers can get a welcome message and the stranger filter.', on: person.known, set: 'known', unset: 'unknown' },
    { label: 'Never reply automatically', on: person.muted, set: 'mute', unset: 'unmute' },
    { label: 'Ignore', sub: 'No replies, alerts or reminders.', on: person.ignored, set: 'ignore', unset: 'unignore' },
    { label: 'Pause replies for now', sub: person.paused ? `Until ${when(person.paused)}` : undefined, on: Boolean(person.paused), set: 'pause', unset: 'resume' },
  ];
  return (
    <Screen title={person.name} about={[person.username && `@${person.username}`, person.lastInAt && `last wrote ${when(person.lastInAt)}`].filter(Boolean).join(', ')}>
      {error && <Problem>{error}</Problem>}
      <Section>
        <LinkRow title="Write a message" sub="With headings, lists, tables or pictures, now or later" onClick={() => open(<MessageScreen id={id} name={person.name} />)} />
      </Section>
      <Section>
        {toggles.map((toggle) => (
          <Row key={toggle.set}>
            <label htmlFor={`t-${toggle.set}`} className="flex-1">
              {toggle.label}
              {toggle.sub && <span className="block text-sm text-muted-foreground">{toggle.sub}</span>}
            </label>
            <Switch id={`t-${toggle.set}`} checked={toggle.on} disabled={busy} onCheckedChange={(on) => change({ action: on ? toggle.set : toggle.unset })} />
          </Row>
        ))}
      </Section>
      <form onSubmit={(event) => { event.preventDefault(); void change({ memo, tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean) }, 'Saved'); }}>
        <Section title="Private notes" note="Only you see these.">
          <Field label="Stage">
            {(props) => (
              <NativeSelect {...props} value={person.stage ?? ''} disabled={busy} onChange={(event) => change({ stage: event.target.value || null }, 'Saved')}>
                <NativeSelectOption value="">None</NativeSelectOption>
                {[...new Set([...person.stages, ...(person.stage ? [person.stage] : [])])].map((stage) => <NativeSelectOption key={stage}>{stage}</NativeSelectOption>)}
              </NativeSelect>
            )}
          </Field>
          <Field label="Tags" hint="Separate them with commas.">{(props) => <Input {...props} value={tags} onChange={(event) => setTags(event.target.value)} />}</Field>
          <Field label="Note">{(props) => <Textarea {...props} value={memo} maxLength={2000} onChange={(event) => setMemo(event.target.value)} />}</Field>
          <div className="p-4"><Button type="submit" disabled={busy} className="w-full">Save notes</Button></div>
        </Section>
      </form>
      <Section>
        <LinkRow title="Settings for this person" sub="Change how features behave in this chat only" onClick={() => open(<Features chat={{ id, name: person.name }} />)} />
      </Section>
      <Section note="The chat in Telegram stays as it is.">
        <Confirm
          button="Delete everything about this person"
          title={`Delete what TeleMate knows about ${person.name}?`}
          text="This removes their notes, tags, forms, orders, bookings, planned messages and logged messages from TeleMate. It cannot be undone."
          action="Delete"
          busy={busy}
          onConfirm={() => run(async () => { await call('person', { id, action: 'forget' }); say('Deleted'); back(); })}
        />
      </Section>
    </Screen>
  );
}

function MessageScreen({ id, name }: { id: number; name: string }) {
  const { back, say } = useApp();
  const { busy, error, run } = useAction();
  const [text, setText] = useState<RichText>();
  const [when, setWhen] = useState('');
  const later = when.trim();
  return (
    <Screen title={`Message to ${name}`}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void run(async () => { await call('send', { id, text, when: later }); say(later ? 'Planned' : 'Sent'); back(); }); }}>
        <Section note="Telegram only delivers it when they wrote to you in the last 24 hours.">
          <RichEditor label="Message" value={text} variables={false} onChange={setText} />
          <Field label="Send later" hint="Empty: right now. Or a time such as 2h, 18:30 or 2027-01-15 09:00.">{(props) => <Input {...props} value={when} onChange={(event) => setWhen(event.target.value)} />}</Field>
        </Section>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={busy || text === undefined}>{later ? 'Plan message' : `Send to ${name}`}</Button>
      </form>
    </Screen>
  );
}
