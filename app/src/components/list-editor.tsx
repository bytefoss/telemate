import { PlusIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Confirm, Empty, Field, LinkRow, Problem, Row, Screen, Section } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useAction, useApp } from '@/lib/app';
import type { Entry, FieldSpec, ListSpec } from './list-specs';

const toEntries = (spec: ListSpec, value: unknown) =>
  spec.pairs ? Object.entries(value as object).map(([name, entry]) => ({ name, value: entry }) as Entry) : (value as Entry[]);
const fromEntries = (spec: ListSpec, entries: Entry[]) => (spec.pairs ? Object.fromEntries(entries.map((entry) => [entry.name, entry.value])) : entries);

/** Rows for a list setting. `save` stores the whole list. */
export function ListRows({ spec, value, save }: { spec: ListSpec; value: unknown; save(value: unknown): Promise<unknown> }) {
  const { open } = useApp();
  const entries = toEntries(spec, value);
  const edit = (index: number) =>
    open(
      <EntryScreen
        spec={spec}
        entry={entries[index] ?? spec.blank}
        isNew={index === entries.length}
        save={(entry) => save(fromEntries(spec, entry ? entries.toSpliced(index, 1, entry) : entries.toSpliced(index, 1)))}
      />,
    );
  return (
    <>
      {entries.map((entry, i) => <LinkRow key={i} title={spec.title(entry)} sub={spec.sub?.(entry)} onClick={() => edit(i)} />)}
      {!entries.length && <Empty>None yet.</Empty>}
      <div className="p-2"><Button variant="ghost" className="w-full text-link" onClick={() => edit(entries.length)}><PlusIcon /> Add {spec.noun}</Button></div>
    </>
  );
}

function EntryScreen({ spec, entry, isNew, save }: { spec: ListSpec; entry: Entry; isNew: boolean; save(entry: Entry | null): Promise<unknown> }) {
  const { back, say } = useApp();
  const { busy, error, run } = useAction();
  const [draft, setDraft] = useState(entry);
  const finish = (next: Entry | null, done: string) => run(async () => { await save(next); say(done); back(); });
  const submit = () => {
    const ready = { ...draft };
    // Rules keep their ID, because the statistics and the waiting time go by it.
    if (spec.idFrom && !ready.id) ready.id = `${String(ready[spec.idFrom]).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20)}-${Date.now().toString(36)}`.replace(/^-/, '');
    void finish(ready, 'Saved');
  };
  return (
    <Screen title={`${isNew ? 'New' : 'Edit'} ${spec.noun}`} about={spec.message ? 'Texts can use {first_name}, {owner_name}, {business_name}, {date}, {time}, {hours} and {back_at}.' : undefined}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <Section><EntryFields fields={spec.fields} entry={draft} onChange={setDraft} /></Section>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={busy}>Save {spec.noun}</Button>
      </form>
      {!isNew && <Section><Confirm button={`Delete ${spec.noun}`} title={`Delete this ${spec.noun}?`} text={spec.title(entry)} action="Delete" busy={busy} onConfirm={() => finish(null, 'Deleted')} /></Section>}
    </Screen>
  );
}

const read = (entry: Entry, key: string) => key.split('.').reduce<unknown>((value, part) => (value as Entry | undefined)?.[part], entry);
/** Empty fields are left out, which means "use the default". */
function write(entry: Entry, key: string, value: unknown): Entry {
  const [first, ...rest] = key.split('.');
  const next = rest.length ? write((entry[first] ?? {}) as Entry, rest.join('.'), value) : value;
  const { [first]: _, ...others } = entry;
  return next === undefined ? others : { ...entry, [first]: next };
}

export function EntryFields({ fields, entry, onChange }: { fields: FieldSpec[]; entry: Entry; onChange(entry: Entry): void }) {
  return fields.map((field) => <EntryField key={field.key} field={field} value={read(entry, field.key)} onChange={(value) => onChange(write(entry, field.key, value))} />);
}

type Buttons = { text: string; url: string }[][];
const splitLines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);
/** Texts that stand for something else. They are only read back when the owner changes them. */
const TYPED: Partial<Record<FieldSpec['kind'], { show(value: never): string; read(text: string): unknown[] }>> = {
  words: { show: (value: string[]) => value.join(', '), read: (text) => text.split(',').map((word) => word.trim()).filter(Boolean) },
  lines: { show: (value: string[]) => value.join('\n'), read: splitLines },
  buttons: {
    show: (rows: Buttons) => rows.flat().map((button) => `${button.text} ${button.url}`).join('\n'),
    read: (text) => splitLines(text).map((line) => {
      const [, label, url] = /^(.*?)\s*(\S+)$/.exec(line)!;
      return [{ text: label, url }];
    }),
  },
};

function EntryField({ field, value, onChange }: { field: FieldSpec; value: unknown; onChange(value: unknown): void }) {
  const id = useId();
  const typed = TYPED[field.kind];
  const [text, setText] = useState(() => (typed && value ? typed.show(value as never) : ''));
  if (typed) {
    const change = (next: string) => {
      setText(next);
      const list = typed.read(next);
      onChange(list.length || field.key === 'words' ? list : undefined);
    };
    return (
      <Field label={field.label} hint={field.hint}>
        {(props) => (field.kind === 'words' ? <Input {...props} value={text} onChange={(event) => change(event.target.value)} /> : <Textarea {...props} value={text} onChange={(event) => change(event.target.value)} />)}
      </Field>
    );
  }
  if (field.kind === 'flag') {
    return <Row><label htmlFor={id} className="flex-1">{field.label}</label><Switch id={id} checked={value === true} onCheckedChange={(on) => onChange(on || undefined)} /></Row>;
  }
  if (field.kind === 'fields') return <Questions field={field} value={(value ?? []) as Entry[]} onChange={onChange} />;
  if (field.kind === 'hours') return <HoursField label={field.label} hint={field.hint} value={value as Hours | undefined} onChange={(hours) => onChange(hours ?? undefined)} />;
  return (
    <Field label={field.label} hint={field.hint}>
      {(props) =>
        field.kind === 'choice' ? (
          <NativeSelect {...props} value={value as string} onChange={(event) => onChange(event.target.value)}>
            {field.options!.map(([option, label]) => <NativeSelectOption key={option} value={option}>{label}</NativeSelectOption>)}
          </NativeSelect>
        ) : field.kind === 'long' ? (
          <Textarea {...props} value={(value as string) ?? ''} onChange={(event) => onChange(event.target.value || undefined)} />
        ) : field.kind === 'number' ? (
          <Input {...props} type="number" inputMode="numeric" value={(value as number) ?? ''} onChange={(event) => onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)} />
        ) : (
          <Input {...props} value={(value as string) ?? ''} onChange={(event) => onChange(event.target.value || undefined)} />
        )
      }
    </Field>
  );
}

function Questions({ field, value, onChange }: { field: FieldSpec; value: Entry[]; onChange(value: Entry[]): void }) {
  // Each question keeps a key of its own, so that deleting one does not mix up what is typed in the others.
  const [keys, setKeys] = useState(() => value.map((_, i) => i));
  return (
    <fieldset className="flex flex-col gap-3 p-4">
      <legend className="float-left text-[15px] font-medium">{field.label}</legend>
      {value.map((question, i) => (
        <div key={keys[i]} role="group" aria-label={`Question ${i + 1}`} className="divide-y rounded-lg border">
          <EntryFields fields={field.fields!} entry={question} onChange={(next) => onChange(value.with(i, next))} />
          {value.length > 1 && (
            <Button type="button" variant="ghost" className="w-full text-destructive" onClick={() => { setKeys(keys.toSpliced(i, 1)); onChange(value.toSpliced(i, 1)); }}>Remove question {i + 1}</Button>
          )}
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={() => { setKeys([...keys, Math.max(...keys, 0) + 1]); onChange([...value, { name: `question${value.length + 1}`, type: 'text' }]); }}><PlusIcon /> Add question</Button>
    </fieldset>
  );
}

export type Hours = { from: string; to: string };
export function HoursField({ label, hint, value, onChange }: { label: string; hint?: string; value?: Hours | null; onChange(value: Hours | null): void }) {
  const change = (part: keyof Hours, time: string) => {
    const next = { from: value?.from ?? '', to: value?.to ?? '', [part]: time };
    onChange(next.from || next.to ? next : null);
  };
  return (
    <Field label={label} hint={hint}>
      {(props) => (
        <div className="flex items-center gap-2">
          <Input {...props} type="time" aria-label={`${label}, from`} value={value?.from ?? ''} onChange={(event) => change('from', event.target.value)} />
          <span aria-hidden>to</span>
          <Input type="time" aria-label={`${label}, to`} value={value?.to ?? ''} onChange={(event) => change('to', event.target.value)} />
        </div>
      )}
    </Field>
  );
}
