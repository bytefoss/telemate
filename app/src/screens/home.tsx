import { useState } from 'react';
import { Field, LinkRow, Loaded, Problem, Row, Screen, Section } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ago, useAction, useApp, useLoad, useWhen } from '@/lib/app';
import { call } from '@/lib/telegram';
import type { Overview } from '@/lib/types';
import { cn } from '@/lib/utils';
import { PersonScreen } from './people';
import { Statistics } from './statistics';

export function Home() {
  const overview = useLoad<Overview>('overview');
  const { open } = useApp();
  return (
    <Screen title="TeleMate" root>
      <Loaded from={overview}>
        {(data) => (
          <>
            {!data.connected && (
              <Section title="Not connected yet">
                <p className="p-4">In Telegram Settings, add your bot as your chatbot. TeleMate starts working once that is done.</p>
              </Section>
            )}
            {data.problems.length > 0 && (
              <Section title="config.js has mistakes" note="The default is used instead until you correct it.">
                {data.problems.map((problem) => <Row key={problem} className="text-destructive">{problem}</Row>)}
              </Section>
            )}
            <DoorSign data={data} reload={overview.reload} />
            <Section title="Waiting for your reply">
              {data.waiting.map((chat) => (
                <LinkRow key={chat.id} title={chat.name} value={ago(chat.since)} onClick={() => open(<PersonScreen id={chat.id} />)} />
              ))}
              {!data.waiting.length && <Row className="text-muted-foreground">Nobody. You have answered everyone.</Row>}
            </Section>
            <Section title="Last 7 days">
              <LinkRow
                title={`${data.week.messages} messages from people`}
                sub={`${data.week.people} new people, ${data.week.replies} automatic replies`}
                onClick={() => open(<Statistics />)}
              />
            </Section>
          </>
        )}
      </Loaded>
    </Screen>
  );
}

const SIGNS = ['Available', 'Away', 'Paused'] as const;

/** The sign on the secretary's door: what people who write to you meet right now. */
function DoorSign({ data, reload }: { data: Overview; reload(): Promise<void> }) {
  const when = useWhen();
  const { busy, error, run } = useAction();
  const [leaving, setLeaving] = useState(false);
  const [reason, setReason] = useState('');
  const now = data.paused ? 2 : data.away ? 1 : 0;
  const shown = leaving ? 1 : now;

  const act = (...actions: object[]) =>
    run(async () => {
      for (const action of actions) await call('control', action);
      await reload();
      setLeaving(false);
      setReason('');
    });
  const choose = (sign: number) => {
    if (sign === 1) return now === 1 ? undefined : setLeaving(true);
    setLeaving(false);
    if (sign === now) return undefined;
    return sign === 2 ? act({ action: 'pause' }) : act(...(data.paused ? [{ action: 'resume' }] : []), ...(data.away ? [{ action: 'back' }] : []));
  };
  const goAway = (why: string) => act(...(data.paused ? [{ action: 'resume' }] : []), { action: 'away', reason: why });

  const text = data.paused
    ? `Nothing is answered automatically${data.paused.until ? ` until ${when(data.paused.until)}` : ' until you switch it back'}.`
    : data.away
      ? `People who write are told you are away${data.away.reason ? ` (${data.away.reason})` : ''}${data.away.until ? `, back ${when(data.away.until)}` : ''}.`
      : data.repliesOn
        ? `Your ${data.mode} mode is on. Rules, saved answers and welcome messages are sent for you.`
        : 'Automatic replies are switched off in Settings.';

  return (
    <section aria-label="Your status" className="rounded-xl bg-background p-4">
      <div role="radiogroup" aria-label="Status" className="relative grid grid-cols-3 rounded-lg bg-accent p-1">
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-md bg-primary transition-transform duration-200 ease-out"
          style={{ transform: `translateX(${shown * 100}%)` }}
        />
        {SIGNS.map((sign, i) => (
          <button
            key={sign}
            type="button"
            role="radio"
            aria-checked={shown === i}
            disabled={busy}
            onClick={() => choose(i)}
            className={cn('relative min-h-12 cursor-pointer rounded-md text-base font-semibold transition-colors', shown === i && 'text-primary-foreground')}
          >
            {sign}
          </button>
        ))}
      </div>
      {leaving ? (
        <form className="-mx-4 mt-2" onSubmit={(event) => { event.preventDefault(); void goAway(reason); }}>
          <Field label="Why, and for how long?" hint="Both are optional. A time such as 30m, 2h or 1d ends it by itself.">
            {(props) => <Input {...props} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="lunch 1h" maxLength={200} />}
          </Field>
          <div className="flex flex-wrap gap-2 px-4">
            {data.statuses.map((status) => <Button key={status} type="button" variant="secondary" size="sm" className="h-11" disabled={busy} onClick={() => goAway(status)}>{status}</Button>)}
          </div>
          <div className="mt-4 flex gap-2 px-4 pb-2">
            <Button type="submit" disabled={busy} className="flex-1">Set me away</Button>
            <Button type="button" variant="secondary" onClick={() => setLeaving(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <p className="mt-4 text-[17px] leading-snug text-pretty">{text}</p>
      )}
      {error && <div className="mt-3"><Problem>{error}</Problem></div>}
    </section>
  );
}
