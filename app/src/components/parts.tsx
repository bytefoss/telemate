import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useApp } from '@/lib/app';
import { inTelegram } from '@/lib/telegram';
import { cn } from '@/lib/utils';

export function Screen({ title, about, root, children }: { title: string; about?: string; root?: boolean; children: ReactNode }) {
  const { back } = useApp();
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pt-5 pb-8">
      <header>
        {/* Inside Telegram its own back button does this. */}
        {!root && !inTelegram && (
          <Button variant="ghost" size="sm" onClick={back} className="-ml-3 text-link">
            <ChevronLeftIcon /> Back
          </Button>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-balance">{title}</h1>
        {about && <p className="mt-1 text-[15px] text-pretty text-muted-foreground">{about}</p>}
      </header>
      {children}
    </main>
  );
}

export function Section({ title, note, children, className }: { title?: string; note?: ReactNode; children: ReactNode; className?: string }) {
  const id = useId();
  return (
    <section aria-labelledby={title && id}>
      {title && <h2 id={id} className="mb-2 px-4 text-[15px] font-semibold text-muted-foreground">{title}</h2>}
      <div className={cn('divide-y overflow-hidden rounded-xl bg-background', className)}>{children}</div>
      {note && <p className="mt-2 px-4 text-sm text-pretty text-muted-foreground">{note}</p>}
    </section>
  );
}

const row = 'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left';
export const Row = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cn(row, className)}>{children}</div>;

/** A row that opens something. */
export function LinkRow({ title, sub, value, onClick, disabled }: { title: ReactNode; sub?: ReactNode; value?: ReactNode; onClick(): void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn(row, 'cursor-pointer active:bg-accent focus-visible:-outline-offset-2 disabled:opacity-50')}>
      <span className="min-w-0 flex-1">
        <span className="block text-base break-words">{title}</span>
        {sub && <span className="line-clamp-2 text-sm break-words text-muted-foreground">{sub}</span>}
      </span>
      {value !== undefined && <span className="max-w-[45%] truncate text-[15px] text-muted-foreground">{value}</span>}
      <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

export const Loading = () => (
  <div role="status" className="flex flex-col gap-3">
    <span className="sr-only">Loading</span>
    <Skeleton className="h-24 rounded-xl" />
    <Skeleton className="h-12 rounded-xl" />
    <Skeleton className="h-12 rounded-xl" />
  </div>
);
export const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="px-4 text-[15px] text-destructive">{children}</p>;
export const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-6 text-center text-[15px] text-pretty text-muted-foreground">{children}</p>;

/** Shows the loading, error or loaded state of `useLoad`. */
export function Loaded<T>({ from, children }: { from: { data?: T; error?: string; reload(): void }; children(data: T): ReactNode }) {
  return (
    <>
      {from.error && (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-background p-4">
          <p role="alert">{from.error}</p>
          <Button variant="secondary" onClick={from.reload}>Try again</Button>
        </div>
      )}
      {from.data ? children(from.data) : !from.error && <Loading />}
    </>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children(props: { id: string; 'aria-describedby'?: string }): ReactNode }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2 p-4">
      <Label htmlFor={id} className="text-[15px]">{label}</Label>
      {children({ id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && <p id={`${id}-hint`} className="text-sm whitespace-pre-line text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** A button that asks before it does something that cannot be undone. */
export function Confirm({ button, title, text, action, onConfirm, busy }: { button: ReactNode; title: string; text: string; action: string; onConfirm(): void; busy?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="w-full text-destructive" disabled={busy}>{button}</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="text-[15px]">{text}</DialogDescription>
        <DialogFooter>
          <DialogClose asChild><Button variant="secondary">Go back</Button></DialogClose>
          <DialogClose asChild><Button variant="outline" className="text-destructive" onClick={onConfirm}>{action}</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
