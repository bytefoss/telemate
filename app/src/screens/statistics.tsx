import { useState } from 'react';
import { Empty, LinkRow, Loaded, Row, Screen, Section } from '@/components/parts';
import { useApp, useLoad } from '@/lib/app';
import type { Report } from '@/lib/types';
import { NoteScreen } from './notes';

const RANGES = [7, 30, 90];
const dayName = (date: string) => new Date(`${date}T00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });

export function Statistics() {
  const { open } = useApp();
  const [days, setDays] = useState(7);
  const report = useLoad<Report>('stats', { days });
  return (
    <Screen title="Statistics">
      <div role="radiogroup" aria-label="Period" className="grid grid-cols-3 rounded-lg bg-background p-1">
        {RANGES.map((range) => (
          <button key={range} type="button" role="radio" aria-checked={range === days} onClick={() => setDays(range)} className="min-h-11 cursor-pointer rounded-md font-medium aria-checked:bg-primary aria-checked:text-primary-foreground">{range} days</button>
        ))}
      </div>
      <Loaded from={report}>
        {(data) => (
          <>
            <Section title="Messages from people">
              {data.messages ? <DayChart days={data.byDay} /> : <Empty>No messages in this time.</Empty>}
            </Section>
            <Section>
              <Row><span className="flex-1">Messages</span>{data.messages}</Row>
              <Row><span className="flex-1">New people</span>{data.people}</Row>
              <Row><span className="flex-1">Automatic replies</span>{data.replies}</Row>
              <Row><span className="flex-1">You answer after about</span>{data.responseSeconds === null ? 'No answers yet' : `${Math.max(1, Math.round(data.responseSeconds / 60))} min`}</Row>
            </Section>
            {data.rules.length > 0 && <Section title="Rules used most">{data.rules.map((rule) => <Row key={rule.name}><span className="min-w-0 flex-1 break-words">{rule.name}</span>{rule.count}</Row>)}</Section>}
            {data.unanswered.length > 0 && (
              <Section title="Questions the AI had no answer to" note="Tap one to add a saved answer. They are deleted after 30 days.">
                {data.unanswered.map((question) => <LinkRow key={question.id} title={question.text} sub={question.person} onClick={() => open(<NoteScreen />)} />)}
              </Section>
            )}
          </>
        )}
      </Loaded>
    </Screen>
  );
}

/** One bar per day. The chosen day is written out above, and a table holds every number. */
function DayChart({ days }: { days: Report['byDay'] }) {
  const [chosen, setChosen] = useState<number>();
  const most = Math.max(...days.map((day) => day.messages));
  const best = days.findIndex((day) => day.messages === most);
  const day = days[chosen ?? best] ?? days[best];
  return (
    <div className="p-4">
      <p aria-live="polite" className="mb-3 text-[15px]">
        <strong className="text-xl">{day.messages}</strong> on {dayName(day.date)}{chosen === undefined && ', the busiest day'}
      </p>
      <div className="flex h-36 items-end border-b" onPointerLeave={() => setChosen(undefined)}>
        {days.map((entry, i) => (
          <button
            key={entry.date}
            type="button"
            tabIndex={days.length > 30 ? -1 : 0}
            aria-label={`${dayName(entry.date)}: ${entry.messages} messages`}
            onPointerEnter={() => setChosen(i)}
            onFocus={() => setChosen(i)}
            className="group flex h-full min-w-0 flex-1 items-end justify-center px-px"
          >
            <span className="w-full max-w-6 rounded-t bg-primary group-hover:opacity-75" style={{ height: `${(entry.messages / most) * 100}%` }} />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted-foreground"><span>{dayName(days[0].date)}</span><span>{dayName(days.at(-1)!.date)}</span></div>
      <details className="mt-3">
        <summary className="cursor-pointer py-1 text-[15px] text-link">Show as a table</summary>
        <table className="mt-2 w-full text-left text-[15px] tabular-nums">
          <thead className="text-muted-foreground"><tr><th className="py-1 font-medium">Day</th><th className="text-right font-medium">Messages</th><th className="text-right font-medium">New people</th></tr></thead>
          <tbody>{days.map((entry) => <tr key={entry.date} className="border-t"><td className="py-1.5">{dayName(entry.date)}</td><td className="text-right">{entry.messages}</td><td className="text-right">{entry.people}</td></tr>)}</tbody>
        </table>
      </details>
    </div>
  );
}
