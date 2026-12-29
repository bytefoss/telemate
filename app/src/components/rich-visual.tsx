import { Mark, Node, mergeAttributes, type ChainedCommands } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { BoldIcon, CodeIcon, EyeOffIcon, HighlighterIcon, ItalicIcon, LinkIcon, StrikethroughIcon, UnderlineIcon, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/components/ui/native-select';
import { fromEditor, toHtml, type RichText } from '@/lib/rich';
import { cn } from '@/lib/utils';

const mark = (name: string, tag: string) => Mark.create({ name, parseHTML: () => [{ tag }], renderHTML: () => [tag, 0] });
const Picture = Node.create({
  name: 'picture', group: 'block', atom: true,
  addAttributes: () => ({ src: { default: null } }),
  parseHTML: () => [{ tag: 'img[src]' }],
  renderHTML: ({ HTMLAttributes }) => ['img', mergeAttributes(HTMLAttributes, { alt: 'Picture' })],
});
/** Drawn as a box, because a real <details> folds up while someone types in it. */
const box = (name: string, content: string, group?: string) => Node.create({
  name, content, group, defining: true,
  parseHTML: () => [{ tag: name }],
  renderHTML: () => [name, 0],
  addNodeView: () => () => {
    const dom = document.createElement('div');
    dom.dataset.box = name;
    return { dom, contentDOM: dom };
  },
});

const extensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { autolink: false, openOnClick: false, protocols: ['tg'] } }),
  Table, TableRow, TableHeader.extend({ content: 'paragraph' }), TableCell.extend({ content: 'paragraph' }),
  mark('spoiler', 'tg-spoiler'), mark('highlight', 'mark'), Picture, box('details', 'summary block+', 'block'), box('summary', 'inline*'),
];

const VARIABLES = {
  first_name: 'Their first name', owner_name: 'Your name', business_name: 'Business name', date: 'Date today', time: 'Time now',
  hours: 'Opening hours', back_at: 'When you are back', reason: 'Why you are away',
};

type Work = (chain: ChainedCommands) => ChainedCommands;
const MARKS: { name: string; Icon: LucideIcon; mark: string }[] = [
  { name: 'Bold', Icon: BoldIcon, mark: 'bold' },
  { name: 'Italic', Icon: ItalicIcon, mark: 'italic' },
  { name: 'Underline', Icon: UnderlineIcon, mark: 'underline' },
  { name: 'Strikethrough', Icon: StrikethroughIcon, mark: 'strike' },
  { name: 'Highlight', Icon: HighlighterIcon, mark: 'highlight' },
  { name: 'Hide until tapped', Icon: EyeOffIcon, mark: 'spoiler' },
  { name: 'Code', Icon: CodeIcon, mark: 'code' },
];
/** What a paragraph can be. Each `toggle` also switches it off again. */
const KINDS: { name: string; is: [type: string, attributes?: object]; toggle: Work }[] = [
  { name: 'Large heading', is: ['heading', { level: 1 }], toggle: (c) => c.toggleHeading({ level: 1 }) },
  { name: 'Heading', is: ['heading', { level: 2 }], toggle: (c) => c.toggleHeading({ level: 2 }) },
  { name: 'Small heading', is: ['heading', { level: 3 }], toggle: (c) => c.toggleHeading({ level: 3 }) },
  { name: 'List', is: ['bulletList'], toggle: (c) => c.toggleBulletList() },
  { name: 'Numbered list', is: ['orderedList'], toggle: (c) => c.toggleOrderedList() },
  { name: 'Quote', is: ['blockquote'], toggle: (c) => c.toggleBlockquote() },
];
const ADD: Record<string, Work> = {
  Table: (c) => c.insertTable({ rows: 3, cols: 2, withHeaderRow: true }),
  'Fold-out text': (c) => c.insertContent({ type: 'details', content: [{ type: 'summary', content: [{ type: 'text', text: 'Tap to read more' }] }, { type: 'paragraph' }] }),
  'Dividing line': (c) => c.setHorizontalRule(),
};
const TABLE_TOOLS: [string, Work][] = [
  ['Add row', (c) => c.addRowAfter()], ['Add column', (c) => c.addColumnAfter()], ['Remove row', (c) => c.deleteRow()],
  ['Remove column', (c) => c.deleteColumn()], ['Remove table', (c) => c.deleteTable()],
];
const address = (typed: string) => (/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`);

export interface VisualProps { label: string; value?: RichText; placeholder?: string; variables: boolean; onChange(value: RichText | undefined): void }

export default function Visual({ label, value, placeholder, variables, onChange }: VisualProps) {
  const [asking, setAsking] = useState<'link' | 'picture'>();
  const [url, setUrl] = useState('');
  const editor = useEditor({
    extensions,
    content: value === undefined ? '' : toHtml(value),
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'rich min-h-32 px-3 py-2 outline-none' } },
    onUpdate: ({ editor: changed }) => onChange(fromEditor(changed.getHTML())),
  });
  const now = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      marks: MARKS.filter(({ mark: name }) => e.isActive(name)).map(({ mark: name }) => name),
      kind: KINDS.find(({ is }) => e.isActive(...is))?.name ?? '', table: e.isActive('table'), link: e.isActive('link'), empty: e.isEmpty,
    }),
  });
  const run = (work: Work) => work(editor.chain().focus()).run();
  const ask = (what: 'link' | 'picture') => {
    setUrl(what === 'link' ? (editor.getAttributes('link').href ?? '') : '');
    setAsking(asking === what ? undefined : what);
  };
  const insert = () => {
    const typed = url.trim();
    if (asking === 'picture' && typed) run((c) => c.insertContent({ type: 'picture', attrs: { src: address(typed) } }));
    else if (asking === 'link' && !typed) run((c) => c.extendMarkRange('link').unsetLink());
    else if (asking === 'link' && editor.state.selection.empty && !now.link) run((c) => c.insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href: address(typed) } }] }));
    else if (asking === 'link') run((c) => c.extendMarkRange('link').setLink({ href: address(typed) }));
    setAsking(undefined);
  };
  const setKind = (name: string) => {
    const [old, next] = [now.kind, name].map((kind) => KINDS.find((entry) => entry.name === kind)?.toggle);
    run((c) => { if (old) c = old(c); return next ? next(c) : c; });
  };
  const add = (name: string) => {
    if (name === 'Picture') ask('picture');
    else run(ADD[name] ?? ((c) => c.insertContent(`{${name}}`)));
  };
  const tool = (name: string, Icon: LucideIcon, on: boolean, act: () => void) => (
    // The text keeps its selection, because a tap on the button never takes the focus.
    <button key={name} type="button" aria-label={name} title={name} aria-pressed={on} onMouseDown={(event) => event.preventDefault()} onClick={act}
      className={cn('flex h-11 max-w-12 flex-1 cursor-pointer items-center justify-center rounded-md active:bg-accent', on && 'bg-accent text-link')}>
      <Icon aria-hidden className="size-[18px]" />
    </button>
  );
  const picker = 'h-11 border-0 shadow-none';
  return (
    <div className="rounded-md border border-input focus-within:border-ring">
      <div role="toolbar" aria-label={`Formatting for ${label}`} className="rich-tools border-b p-1">
        <div className="flex">
          {MARKS.map(({ name, Icon, mark: type }) => tool(name, Icon, now.marks.includes(type), () => run((c) => c.toggleMark(type))))}
          {tool('Link', LinkIcon, now.link || asking === 'link', () => ask('link'))}
        </div>
        <div className="flex justify-between">
          <NativeSelect aria-label="Kind of text" className={picker} value={now.kind} onChange={(event) => setKind(event.target.value)}>
            <NativeSelectOption value="">Text</NativeSelectOption>
            {KINDS.map(({ name }) => <NativeSelectOption key={name}>{name}</NativeSelectOption>)}
          </NativeSelect>
          <NativeSelect aria-label="Add something" className={picker} value="" onChange={(event) => add(event.target.value)}>
            <NativeSelectOption value="" disabled>Add…</NativeSelectOption>
            {['Picture', ...Object.keys(ADD)].map((name) => <NativeSelectOption key={name} disabled={name === 'Table' && now.table}>{name}</NativeSelectOption>)}
            {variables && (
              <NativeSelectOptGroup label="Filled in when it is sent">
                {Object.entries(VARIABLES).map(([name, about]) => <NativeSelectOption key={name} value={name}>{about}</NativeSelectOption>)}
              </NativeSelectOptGroup>
            )}
          </NativeSelect>
        </div>
        {now.table && (
          <div className="flex flex-wrap border-t">
            {TABLE_TOOLS.map(([name, work]) => <Button key={name} type="button" variant="ghost" size="sm" className="h-11 px-2.5 text-link" onMouseDown={(event) => event.preventDefault()} onClick={() => run(work)}>{name}</Button>)}
          </div>
        )}
        {asking && (
          <div className="flex gap-2 border-t p-2">
            <Input autoFocus type="text" inputMode="url" autoCapitalize="none" aria-label={asking === 'link' ? 'Address of the link' : 'Public address of the picture'} placeholder={asking === 'link' ? 'https://example.com' : 'https://example.com/picture.jpg'} value={url}
              onChange={(event) => setUrl(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); insert(); } }} />
            <Button type="button" onClick={insert}>{asking === 'link' && now.link && !url.trim() ? 'Remove' : 'Insert'}</Button>
          </div>
        )}
      </div>
      <div className="relative">
        {now.empty && placeholder && <p aria-hidden className="pointer-events-none absolute inset-x-3 top-2 line-clamp-5 whitespace-pre-line text-muted-foreground">{placeholder}</p>}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
