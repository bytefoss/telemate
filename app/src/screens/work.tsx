import { Confirm, Empty, Field, LinkRow, Loaded, Problem, Row, Screen, Section } from '@/components/parts';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAction, useApp, useLoad, useWhen } from '@/lib/app';
import { call } from '@/lib/telegram';
import type { Booking, Planned, Request } from '@/lib/types';
import { FeatureScreen } from './settings';

type Requests = { statuses: string[]; requests: Request[] };

export function Work() {
  const { open } = useApp();
  return (
    <Screen title="Work" root>
      <Section>
        <LinkRow title="Orders" onClick={() => open(<RequestList kind="order" />)} />
        <LinkRow title="Forms people sent" onClick={() => open(<RequestList kind="form" />)} />
        <LinkRow title="Bookings" onClick={() => open(<Bookings />)} />
        <LinkRow title="Planned messages" onClick={() => open(<PlannedMessages />)} />
      </Section>
      <Section title="Set up">
        <LinkRow title="Catalogue and orders" onClick={() => open(<FeatureScreen id="orders" />)} />
        <LinkRow title="Forms" onClick={() => open(<FeatureScreen id="forms" />)} />
        <LinkRow title="Services and booking hours" onClick={() => open(<FeatureScreen id="bookings" />)} />
      </Section>
    </Screen>
  );
}

function RequestList({ kind }: { kind: 'order' | 'form' }) {
  const { open } = useApp();
  const when = useWhen();
  const list = useLoad<Requests>('requests', { kind });
  return (
    <Screen title={kind === 'order' ? 'Orders' : 'Forms people sent'}>
      <Loaded from={list}>
        {({ requests, statuses }) => requests.length ? (
          <Section note="The latest 30 are shown. Export all of them in Settings.">
            {requests.map((request) => (
              <LinkRow key={request.id} title={request.title} sub={`${request.person ?? 'Deleted person'}, ${when(request.createdAt)}`} value={request.status}
                onClick={() => open(<RequestScreen kind={kind} request={request} statuses={statuses} />)} />
            ))}
          </Section>
        ) : <Empty>{kind === 'order' ? 'No orders yet. Add items under Catalogue and orders, then people can order in the chat.' : 'No forms yet. When someone fills in a form in the chat, their answers appear here.'}</Empty>}
      </Loaded>
    </Screen>
  );
}

function RequestScreen({ kind, request, statuses }: { kind: string; request: Request; statuses: string[] }) {
  const { say } = useApp();
  const when = useWhen();
  const { busy, error, run } = useAction();
  const list = useLoad<Requests>('requests', { kind });
  const status = list.data?.requests.find((entry) => entry.id === request.id)?.status ?? request.status;
  return (
    <Screen title={request.title} about={`${request.person ?? 'Deleted person'}, ${when(request.createdAt)}`}>
      {error && <Problem>{error}</Problem>}
      <Section note={`${request.person ?? 'The person'} gets a message when you change the status.`}>
        <Field label="Status">
          {(props) => (
            <NativeSelect {...props} value={status} disabled={busy}
              onChange={(event) => run(async () => { list.set(await call<Requests>('requests', { kind, id: request.id, status: event.target.value })); say('Status changed'); })}>
              {[...new Set([status, ...statuses])].map((name) => <NativeSelectOption key={name}>{name}</NativeSelectOption>)}
            </NativeSelect>
          )}
        </Field>
      </Section>
      {request.answers.length > 0 && (
        <Section title="Answers">
          <dl className="divide-y">
            {request.answers.map(([question, answer], i) => (
              <div key={i} className="px-4 py-3"><dt className="text-sm text-muted-foreground">{question}</dt><dd className="break-words whitespace-pre-line">{answer}</dd></div>
            ))}
          </dl>
        </Section>
      )}
    </Screen>
  );
}

function Bookings() {
  const { say } = useApp();
  const when = useWhen();
  const { busy, error, run } = useAction();
  const list = useLoad<{ bookings: Booking[] }>('bookings');
  return (
    <Screen title="Bookings" about="Upcoming, in your own time.">
      {error && <Problem>{error}</Problem>}
      <Loaded from={list}>
        {({ bookings }) => bookings.length ? bookings.map((booking) => (
          <Section key={booking.id}>
            <Row>
              <span className="flex-1">{booking.service}<span className="block text-sm text-muted-foreground">{booking.person ?? 'Deleted person'}</span></span>
              <span className="text-right">{when(booking.startsAt)}</span>
            </Row>
            <Confirm button="Cancel booking" title="Cancel this booking?" text={`${booking.person ?? 'The person'} gets a message that ${booking.service} is cancelled.`} action="Cancel booking" busy={busy}
              onConfirm={() => run(async () => { list.set(await call('bookings', { cancel: booking.id })); say('Booking cancelled'); })} />
          </Section>
        )) : <Empty>No upcoming bookings.</Empty>}
      </Loaded>
    </Screen>
  );
}

function PlannedMessages() {
  const { say } = useApp();
  const when = useWhen();
  const { busy, error, run } = useAction();
  const list = useLoad<{ planned: Planned[] }>('planned');
  return (
    <Screen title="Planned messages">
      {error && <Problem>{error}</Problem>}
      <Loaded from={list}>
        {({ planned }) => planned.length ? planned.map((job) => (
          <Section key={job.id}>
            <div className="px-4 py-3">
              <p className="text-sm text-muted-foreground">{job.person ?? 'Deleted person'}, {when(job.runAt)}{job.daily && ', every day'}</p>
              <p className="break-words whitespace-pre-line">{job.text}</p>
            </div>
            <Confirm button="Do not send" title="Drop this message?" text="It will not be sent." action="Drop message" busy={busy}
              onConfirm={() => run(async () => { list.set(await call('planned', { cancel: job.id })); say('Message dropped'); })} />
          </Section>
        )) : <Empty>Nothing planned. Write .schedule 2h and your message in a chat to plan one.</Empty>}
      </Loaded>
    </Screen>
  );
}
