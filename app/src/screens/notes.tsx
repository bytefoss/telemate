import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { EntryFields } from '@/components/list-editor';
import type { Entry, FieldSpec } from '@/components/list-specs';
import { Confirm, Empty, LinkRow, Loaded, Problem, Row, Screen, Section } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { useAction, useApp, useLoad } from '@/lib/app';
import { plain } from '@/lib/rich';
import { call } from '@/lib/telegram';
import type { Note } from '@/lib/types';

const FIELDS: FieldSpec[] = [
  { key: 'reply.text', label: 'Answer', kind: 'message' },
  { key: 'reply.buttons', label: 'Link buttons', kind: 'buttons', hint: 'One per line: the text, a space, then the link.' },
];

export function Notes() {
  const { open } = useApp();
  const list = useLoad<{ notes: Note[] }>('notes');
  return (
    <Screen title="Saved answers" about="Send one in a chat with .get and its name. Answers in the FAQ are also found by people themselves.">
      <Loaded from={list}>
        {({ notes }) => notes.length ? (
          <Section>{notes.map((note) => <LinkRow key={note.id} title={note.name} sub={plain(note.reply.text ?? 'A file')} value={note.faq ? 'In FAQ' : undefined} onClick={() => open(<NoteScreen note={note} />)} />)}</Section>
        ) : <Empty>No saved answers yet.</Empty>}
      </Loaded>
      <Button onClick={() => open(<NoteScreen />)}><PlusIcon /> Add answer</Button>
    </Screen>
  );
}

export function NoteScreen({ note }: { note?: Note }) {
  const { back, say } = useApp();
  const { busy, error, run } = useAction();
  const [draft, setDraft] = useState<Entry>({ name: note?.name ?? '', reply: note?.reply ?? {} });
  const [faq, setFaq] = useState(note?.faq ?? true);
  const act = (input: object, done: string) => run(async () => { await call('notes', input); say(done); back(); });
  return (
    <Screen title={note ? note.name : 'New saved answer'}>
      <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); void act({ action: 'save', ...draft, faq }, 'Saved'); }}>
        <Section>
          {!note && <EntryFields fields={[{ key: 'name', label: 'Name', kind: 'text', hint: 'One word, such as price' }]} entry={draft} onChange={setDraft} />}
          {note?.reply.media && <Row className="text-muted-foreground">Comes with a {note.reply.media.type}. Use .save in a chat to change it.</Row>}
          <EntryFields fields={FIELDS} entry={draft} onChange={setDraft} />
          <Row><label htmlFor="faq" className="flex-1">Show in the FAQ</label><Switch id="faq" checked={faq} onCheckedChange={setFaq} /></Row>
        </Section>
        {error && <Problem>{error}</Problem>}
        <Button type="submit" disabled={busy}>Save answer</Button>
      </form>
      {note && <Section><Confirm button="Delete answer" title={`Delete ${note.name}?`} text="It also leaves the FAQ." action="Delete" busy={busy} onConfirm={() => act({ action: 'delete', id: note.id }, 'Deleted')} /></Section>}
    </Screen>
  );
}
