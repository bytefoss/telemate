import { lazy, Suspense, useState } from 'react';
import { Problem } from '@/components/parts';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { useAction, useApp } from '@/lib/app';
import { canDraw, needsPremium, toHtml, type RichText } from '@/lib/rich';
import { call } from '@/lib/telegram';
import { cn } from '@/lib/utils';

const Visual = lazy(() => import('./rich-visual'));

/** The editor for every text people receive. It gives a string, or { html } once there is formatting. */
export function RichEditor({ label, value, placeholder, variables = true, compact, onChange }: { label: string; value?: RichText; placeholder?: string; variables?: boolean; compact?: boolean; onChange(value: RichText | undefined): void }) {
  const { say, premium } = useApp();
  const { busy, error, run } = useAction();
  const drawable = value === undefined || canDraw(value);
  const [code, setCode] = useState(!drawable);
  return (
    <div className={cn('flex flex-col gap-2 p-4', compact && '[&:not(:focus-within)_.rich-tools]:hidden [&_.rich]:min-h-11')}>
      <Label className="text-[15px]" asChild><span>{label}</span></Label>
      {code ? (
        <Textarea aria-label={`${label}, as HTML`} spellCheck={false} autoCapitalize="none" className="min-h-32 font-mono text-sm" value={value === undefined ? '' : toHtml(value)}
          onChange={(event) => onChange(event.target.value ? { html: event.target.value } : undefined)} />
      ) : (
        <Suspense fallback={<Skeleton className="h-56" />}><Visual label={label} value={value} placeholder={placeholder} variables={variables} onChange={onChange} /></Suspense>
      )}
      {code && !drawable && <p className="text-sm text-muted-foreground">The editor cannot show this HTML. Send yourself a test to see it in Telegram.</p>}
      {!premium && value !== undefined && needsPremium(value) && <p className="text-sm text-muted-foreground">Some of this formatting needs Telegram Premium. People get a simpler version, which you can see with a test.</p>}
      <div className="rich-tools flex flex-wrap gap-2" onMouseDown={(event) => event.preventDefault() /* keeps the tools open in Safari */}>
        <Button type="button" variant="secondary" className="flex-1" disabled={busy || value === undefined} onClick={() => run(async () => { await call('send', { text: value }); say('Sent to your bot chat'); })}>Send me a test</Button>
        <Button type="button" variant="ghost" className="text-link" disabled={code && !drawable} onClick={() => setCode(!code)}>{code ? 'Back to the editor' : 'Edit as HTML'}</Button>
      </div>
      {error && <Problem>{error}</Problem>}
    </div>
  );
}
