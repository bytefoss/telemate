import { useState } from 'react';
import { Field, LinkRow, Problem, Screen, Section } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAction, useApp } from '@/lib/app';
import { call } from '@/lib/telegram';

const FILES = [
  ['backup', 'Settings and saved answers', 'To restore them later. Without keys and people.'],
  ['people', 'People', 'CSV for a spreadsheet'],
  ['requests', 'Forms and orders', 'CSV for a spreadsheet'],
  ['bookings', 'Bookings', 'CSV for a spreadsheet'],
  ['stats', 'Statistics', 'CSV for a spreadsheet'],
];

export function Files() {
  const { say } = useApp();
  const { busy, error, run } = useAction();
  const [file, setFile] = useState<{ text: string; about: string }>();
  const pick = (chosen?: File) => {
    setFile(undefined);
    if (chosen) void run(async () => {
      const text = await chosen.text();
      setFile({ text, ...(await call<{ about: string }>('importData', { text })) });
    });
  };
  return (
    <Screen title="Backup and export">
      <Section title="Send a file to your bot chat">
        {FILES.map(([what, title, sub]) => <LinkRow key={what} title={title} sub={sub} disabled={busy} onClick={() => run(async () => { await call('exportData', { what }); say('Sent to your bot chat'); })} />)}
      </Section>
      <Section title="Import">
        <Field label="A backup or a mode" hint="A .json file from TeleMate. You see what it changes first.">
          {(props) => <Input {...props} type="file" accept=".json,application/json" disabled={busy} className="h-auto py-2.5" onChange={(event) => pick(event.target.files?.[0])} />}
        </Field>
        {file && (
          <div className="flex flex-col gap-4 p-4">
            <p className="break-words whitespace-pre-line">{file.about}</p>
            <Button disabled={busy} onClick={() => run(async () => { await call('importData', { text: file.text, confirm: true }); setFile(undefined); say('Imported'); })}>Import</Button>
          </div>
        )}
      </Section>
      {error && <Problem>{error}</Problem>}
    </Screen>
  );
}
