import { useState } from 'react';
import { Confirm, Field, LinkRow, Loaded, Problem, Screen, Section } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAction, useApp, useLoad } from '@/lib/app';
import { call } from '@/lib/telegram';
import type { Mode, ModePreview } from '@/lib/types';

type ModeList = { current: string; modes: Mode[] };

export function Modes() {
  const { open, say } = useApp();
  const list = useLoad<ModeList>('modes');
  const { busy, error, run } = useAction();
  const [name, setName] = useState('');
  return (
    <Screen title="Mode" about="A mode is a set of starting values for all features. What you change yourself stays when you switch.">
      <Loaded from={list}>
        {({ current, modes }) => (
          <Section>
            {modes.map((mode) => (
              <LinkRow key={mode.id} title={mode.name} sub={mode.own ? `Yours, based on ${mode.base}` : undefined} value={mode.id === current ? 'In use' : undefined} onClick={() => open(<ModeScreen mode={mode} active={mode.id === current} />)} />
            ))}
          </Section>
        )}
      </Loaded>
      <form onSubmit={(event) => { event.preventDefault(); void run(async () => { list.set(await call('modes', { action: 'create', name })); setName(''); say('Mode saved'); }); }}>
        <Section title="Keep your changes as a mode" note="Your name, timezone, AI instructions and chats are not part of a mode, so you can share it.">
          <Field label="Name">{(props) => <Input {...props} value={name} maxLength={32} required placeholder="My studio" onChange={(event) => setName(event.target.value)} />}</Field>
          <div className="p-4"><Button type="submit" disabled={busy} className="w-full">Save as a mode</Button></div>
        </Section>
      </form>
      {error && <Problem>{error}</Problem>}
    </Screen>
  );
}

function ModeScreen({ mode, active }: { mode: Mode; active: boolean }) {
  const { back, say } = useApp();
  const preview = useLoad<ModePreview>('modes', { action: 'preview', id: mode.id });
  const { busy, error, run } = useAction();
  const [name, setName] = useState(mode.own ? mode.name : `My ${mode.name}`);
  const act = (input: object, done: string) => run(async () => { await call('modes', { id: mode.id, ...input }); say(done); back(); });
  return (
    <Screen title={mode.name}>
      {error && <Problem>{error}</Problem>}
      {!active && (
        <Loaded from={preview}>
          {({ changes, kept }) => (
            <>
              <Section title="Switching changes">
                {changes.length ? (
                  <dl className="divide-y">{changes.map((change) => <div key={change.name} className="px-4 py-2.5"><dt>{change.label}</dt><dd className="line-clamp-3 text-sm break-words text-muted-foreground">from {change.from} to {change.to}</dd></div>)}</dl>
                ) : <p className="p-4">Nothing. Your settings already match.</p>}
              </Section>
              {kept.length > 0 && <Section title="You set these yourself, so they stay"><dl className="divide-y">{kept.map((entry) => <div key={entry.name} className="px-4 py-2.5"><dt>{entry.label}</dt><dd className="line-clamp-3 text-sm text-muted-foreground">{entry.value}</dd></div>)}</dl></Section>}
              <Button disabled={busy} onClick={() => act({ action: 'apply' }, `Switched to ${mode.name}`)}>Switch to {mode.name}</Button>
            </>
          )}
        </Loaded>
      )}
      <Section>
        <Field label="Name">{(props) => <Input {...props} value={name} maxLength={32} onChange={(event) => setName(event.target.value)} />}</Field>
        <div className="flex gap-2 p-4">
          {mode.own && <Button className="flex-1" disabled={busy || !name.trim() || name === mode.name} onClick={() => act({ action: 'rename', name }, 'Renamed')}>Rename</Button>}
          <Button variant="secondary" className="flex-1" disabled={busy || !name.trim()} onClick={() => act({ action: 'duplicate', name }, 'Copied')}>Make a copy</Button>
        </div>
      </Section>
      <Section note="The file is sent to your bot chat. It contains the texts and rules you wrote, so read it before you share it.">
        <Button variant="ghost" className="w-full text-link" disabled={busy} onClick={() => run(async () => { await call('exportData', { what: 'mode', id: mode.id }); say('Sent to your bot chat'); })}>Export this mode</Button>
      </Section>
      {mode.own && <Section><Confirm button="Delete mode" title={`Delete ${mode.name}?`} text={active ? `You switch back to ${mode.base}.` : 'Your other settings stay.'} action="Delete" busy={busy} onConfirm={() => act({ action: 'delete' }, 'Deleted')} /></Section>}
    </Screen>
  );
}
