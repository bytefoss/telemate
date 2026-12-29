import { Node } from '@tiptap/core';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

export interface RichButton { type: 'url' | 'copy_text'; label: string; value: string; style?: string | null }
/** A part that is not written in the text but filled in with a small form. */
export type Block =
  | { type: 'picture'; attrs: { src: string } }
  | { type: 'gallery'; attrs: { slides: boolean; sources: string[] } }
  | { type: 'map'; attrs: { lat: string; long: string; zoom: string } }
  | { type: 'buttons'; attrs: { buttons: RichButton[]; align: string | null } };

const picture = (src: string) => ['img', { src, alt: 'Picture' }] as const;
const block = (name: Block['type'], attributes: string[], tag: string, read: (element: HTMLElement) => object, draw: (attrs: any) => readonly [string, ...unknown[]]) => Node.create({
  name, group: 'block', atom: true,
  addAttributes: () => Object.fromEntries(attributes.map((key) => [key, { default: null, rendered: false }])),
  parseHTML: () => [{ tag, getAttrs: read }],
  renderHTML: ({ node }) => draw(node.attrs) as [string, ...unknown[]],
});
export const blocks = [
  block('picture', ['src'], 'img[src]', (e) => ({ src: e.getAttribute('src') }), ({ src }) => picture(src)),
  block('gallery', ['slides', 'sources'], 'tg-collage, tg-slideshow',
    (e) => ({ slides: e.tagName === 'TG-SLIDESHOW', sources: [...e.querySelectorAll('img')].map((img) => img.getAttribute('src')) }),
    ({ slides, sources }) => [slides ? 'tg-slideshow' : 'tg-collage', ...sources.map(picture)]),
  block('map', ['lat', 'long', 'zoom'], 'tg-map', (e) => Object.fromEntries(['lat', 'long', 'zoom'].map((key) => [key, e.getAttribute(key)])), (attrs) => ['tg-map', { ...attrs }]),
  // "data-style", because the browser would read "style" as CSS and empty it. `fromEditor` renames it.
  block('buttons', ['buttons', 'align'], 'tg-button-row',
    (e) => ({
      align: e.getAttribute('align'),
      buttons: [...e.children].map((b) => {
        const type = b.getAttribute('type');
        return { type, label: b.textContent, value: b.getAttribute(type === 'url' ? 'url' : 'text'), style: b.getAttribute('style') ?? b.getAttribute('data-style') };
      }),
    }),
    ({ buttons, align }: { buttons: RichButton[]; align: string | null }) => ['tg-button-row', { align },
      ...buttons.map(({ type, label, value, style }) => ['tg-button', { type, [type === 'url' ? 'url' : 'text']: value, 'data-style': style }, label])]),
];

export const address = (typed: string) => (/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);

/** Reads "9.93, 76.26" or the long link of a map website. The place itself comes before the middle of the view. */
export function coordinates(typed: string) {
  const [, lat, long] = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(typed) ?? /(-?\d{1,2}(?:\.\d+)?)\s*(?:,|%2C)\s*(-?\d{1,3}(?:\.\d+)?)/i.exec(typed) ?? [];
  return lat && long && Math.abs(Number(lat)) <= 90 && Math.abs(Number(long)) <= 180 ? { lat, long } : null;
}

const EMPTY: RichButton = { type: 'url', label: '', value: '' };
export const NEW_BLOCKS: Record<string, Block> = {
  Buttons: { type: 'buttons', attrs: { buttons: [EMPTY], align: 'center' } },
  Picture: { type: 'picture', attrs: { src: '' } },
  'Photo grid': { type: 'gallery', attrs: { slides: false, sources: [] } },
  Slideshow: { type: 'gallery', attrs: { slides: true, sources: [] } },
  Map: { type: 'map', attrs: { lat: '', long: '', zoom: '15' } },
};

/** Asks for the contents of a block. It gives nothing back until they are complete. */
export function BlockForm({ block: start, editing, onDone, onCancel }: { block: Block; editing: boolean; onDone(block: Block): void; onCancel(): void }) {
  const [text, setText] = useState(start.type === 'picture' ? start.attrs.src : start.type === 'gallery' ? start.attrs.sources.join('\n') : start.type === 'map' && start.attrs.lat ? `${start.attrs.lat}, ${start.attrs.long}` : '');
  const [buttons, setButtons] = useState(start.type === 'buttons' ? start.attrs.buttons : []);
  const [problem, setProblem] = useState('');
  const change = (index: number, part: Partial<RichButton>) => setButtons(buttons.map((button, i) => (i === index ? { ...button, ...part } : button)));

  const done = () => {
    const lines = text.split('\n').map((line) => line.trim()).filter(Boolean).map(address);
    if (start.type === 'buttons') {
      const filled = buttons.map((b) => ({ ...b, label: b.label.trim(), value: b.type === 'url' && b.value.trim() ? address(b.value.trim()) : b.value.trim() }));
      if (filled.some((b) => !b.label || !b.value)) return setProblem('Fill in both fields of each button.');
      return onDone({ ...start, attrs: { ...start.attrs, buttons: filled } });
    }
    if (start.type === 'map') {
      const place = coordinates(text);
      return place ? onDone({ ...start, attrs: { ...start.attrs, ...place } }) : setProblem('No coordinates found. Short map links do not contain them: hold the place in your map app and copy its coordinates.');
    }
    if (!lines.length || lines.some((line) => !/^https?:\/\/[^\s"<>]+$/i.test(line))) return setProblem('Write a web address, such as https://example.com/picture.jpg');
    if (start.type === 'picture') return onDone({ type: 'picture', attrs: { src: lines[0] } });
    return lines.length < 2 ? setProblem('Add at least two pictures, each on its own line.') : onDone({ ...start, attrs: { ...start.attrs, sources: lines } });
  };
  // Enter would send the form around the editor.
  const onKeyDown = (event: React.KeyboardEvent) => { if (event.key === 'Enter') { event.preventDefault(); done(); } };

  return (
    <div className="flex flex-col gap-2 border-t p-2">
      {start.type === 'buttons' && buttons.map((button, i) => (
        <div key={i} role="group" aria-label={`Button ${i + 1}`} className="flex flex-col gap-2 border-b pb-2">
          <div className="flex gap-2">
            <NativeSelect aria-label="What the button does" value={button.type} onChange={(event) => change(i, { type: event.target.value as RichButton['type'] })}>
              <NativeSelectOption value="url">Opens a link</NativeSelectOption>
              <NativeSelectOption value="copy_text">Copies a text</NativeSelectOption>
            </NativeSelect>
            {buttons.length > 1 && <Button type="button" variant="ghost" className="ml-auto text-link" onClick={() => setButtons(buttons.filter((_, n) => n !== i))}>Remove</Button>}
          </div>
          <Input aria-label="Text on the button" placeholder="Text on the button" value={button.label} onChange={(event) => change(i, { label: event.target.value })} onKeyDown={onKeyDown} />
          <Input aria-label={button.type === 'url' ? 'Link' : 'Text to copy'} placeholder={button.type === 'url' ? 'https://example.com' : 'Text to copy, such as a code'} autoCapitalize="none" inputMode={button.type === 'url' ? 'url' : undefined}
            maxLength={button.type === 'url' ? undefined : 256} value={button.value} onChange={(event) => change(i, { value: event.target.value })} onKeyDown={onKeyDown} />
        </div>
      ))}
      {start.type === 'gallery' && <Textarea autoFocus aria-label="Public addresses of the pictures, one per line" placeholder={'https://example.com/one.jpg\nhttps://example.com/two.jpg'} autoCapitalize="none" spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} />}
      {start.type === 'picture' && <Input autoFocus inputMode="url" autoCapitalize="none" aria-label="Public address of the picture" placeholder="https://example.com/picture.jpg" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />}
      {start.type === 'map' && <Input autoFocus aria-label="Coordinates or a map link" placeholder="9.9312, 76.2673 or a map link" value={text} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />}
      {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={done}>{editing ? 'Update' : 'Insert'}</Button>
        {/* Telegram allows 8 in a row; more than 3 do not fit on a phone. */}
        {start.type === 'buttons' && buttons.length < 3 && <Button type="button" variant="secondary" onClick={() => setButtons([...buttons, EMPTY])}>Another beside it</Button>}
        <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
