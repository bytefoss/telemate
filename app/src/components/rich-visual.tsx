import { Mark, Node, type ChainedCommands } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { NodeSelection } from '@tiptap/pm/state';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { BoldIcon, CodeIcon, EyeOffIcon, HighlighterIcon, ItalicIcon, LinkIcon, StrikethroughIcon, UnderlineIcon, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { address, BlockForm, blocks, NEW_BLOCKS, type Block } from '@/components/rich-blocks';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from '@/components/ui/native-select';
import { useApp } from '@/lib/app';
import { fromEditor, toDraw, type RichText } from '@/lib/rich';
import { cn } from '@/lib/utils';

const mark = (name: string, tag: string) => Mark.create({ name, parseHTML: () => [{ tag }], renderHTML: () => [tag, 0] });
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
  mark('spoiler', 'tg-spoiler'), mark('highlight', 'mark'), ...blocks, box('details', 'summary block+', 'block'), box('summary', 'inline*'),
];

const VARIABLES = {
  first_name: 'Their first name', owner_name: 'Your name', business_name: 'Business name', date: 'Date today', time: 'Time now',
  hours: 'Opening hours', back_at: 'When you are back', reason: 'Why you are away',
};

/** What an ordinary message can show too. Everything else needs Telegram Premium. */
const WITHOUT_PREMIUM = ['Bold', 'Italic', 'Underline', 'Strikethrough', 'Hide until tapped', 'Code', 'Quote', 'Buttons'];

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

export interface VisualProps { label: string; value?: RichText; placeholder?: string; variables: boolean; onChange(value: RichText | undefined): void }

export default function Visual({ label, value, placeholder, variables, onChange }: VisualProps) {
  const { premium } = useApp();
  const offered = (name: string) => premium || WITHOUT_PREMIUM.includes(name);
  const [linking, setLinking] = useState(false);
  const [url, setUrl] = useState('');
  const [form, setForm] = useState<{ block: Block; editing: boolean; key: number }>();
  const editor = useEditor({
    extensions,
    content: value === undefined ? '' : toDraw(value),
    editorProps: { attributes: { role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'rich min-h-32 px-3 py-2 outline-none' } },
    onUpdate: ({ editor: changed }) => onChange(fromEditor(changed.getHTML())),
  });
  const now = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      marks: MARKS.filter(({ mark: name }) => e.isActive(name)).map(({ mark: name }) => name),
      kind: KINDS.find(({ is }) => e.isActive(...is))?.name ?? '', table: e.isActive('table'), link: e.isActive('link'), empty: e.isEmpty,
      block: e.state.selection instanceof NodeSelection && blocks.some(({ name }) => e.isActive(name)) ? { type: e.state.selection.node.type.name, attrs: e.state.selection.node.attrs } as Block : undefined,
    }),
  });
  const run = (work: Work) => work(editor.chain().focus()).run();
  const openForm = (block: Block, editing: boolean) => {
    setLinking(false);
    setForm({ block, editing, key: Date.now() });
  };
  const askLink = () => {
    setForm(undefined);
    setUrl(editor.getAttributes('link').href ?? '');
    setLinking(!linking);
  };
  const setLink = () => {
    const typed = url.trim();
    if (!typed) run((c) => c.extendMarkRange('link').unsetLink());
    else if (editor.state.selection.empty && !now.link) run((c) => c.insertContent({ type: 'text', text: typed, marks: [{ type: 'link', attrs: { href: address(typed) } }] }));
    else run((c) => c.extendMarkRange('link').setLink({ href: address(typed) }));
    setLinking(false);
  };
  const putBlock = (block: Block) => {
    // Adding never replaces a block that happens to be selected; editing does.
    run((c) => (form?.editing || !now.block ? c.insertContent(block) : c.insertContentAt(editor.state.selection.to, block)));
    setForm(undefined);
  };
  const setKind = (name: string) => {
    const [old, next] = [now.kind, name].map((kind) => KINDS.find((entry) => entry.name === kind)?.toggle);
    run((c) => { if (old) c = old(c); return next ? next(c) : c; });
  };
  const add = (name: string) => {
    if (NEW_BLOCKS[name]) openForm(NEW_BLOCKS[name], false);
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
          {MARKS.filter(({ name, mark: type }) => offered(name) || now.marks.includes(type)).map(({ name, Icon, mark: type }) => tool(name, Icon, now.marks.includes(type), () => run((c) => c.toggleMark(type))))}
          {tool('Link', LinkIcon, now.link || linking, askLink)}
        </div>
        <div className="flex justify-between">
          <NativeSelect aria-label="Kind of text" className={picker} value={now.kind} onChange={(event) => setKind(event.target.value)}>
            <NativeSelectOption value="">Text</NativeSelectOption>
            {KINDS.filter(({ name }) => offered(name) || name === now.kind).map(({ name }) => <NativeSelectOption key={name}>{name}</NativeSelectOption>)}
          </NativeSelect>
          <NativeSelect aria-label="Add something" className={picker} value="" onChange={(event) => add(event.target.value)}>
            <NativeSelectOption value="" disabled>Add…</NativeSelectOption>
            {[...Object.keys(NEW_BLOCKS), ...Object.keys(ADD)].filter(offered).map((name) => <NativeSelectOption key={name} disabled={name === 'Table' && now.table}>{name}</NativeSelectOption>)}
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
        {now.block && !form && (
          <div className="flex border-t">
            <Button type="button" variant="ghost" size="sm" className="h-11 px-2.5 text-link" onMouseDown={(event) => event.preventDefault()} onClick={() => openForm(now.block!, true)}>Change it</Button>
            <Button type="button" variant="ghost" size="sm" className="h-11 px-2.5 text-link" onMouseDown={(event) => event.preventDefault()} onClick={() => run((c) => c.deleteSelection())}>Remove it</Button>
          </div>
        )}
        {form && <BlockForm key={form.key} block={form.block} editing={form.editing} onDone={putBlock} onCancel={() => setForm(undefined)} />}
        {linking && (
          <div className="flex gap-2 border-t p-2">
            <Input autoFocus type="text" inputMode="url" autoCapitalize="none" aria-label="Address of the link" placeholder="https://example.com" value={url}
              onChange={(event) => setUrl(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); setLink(); } }} />
            <Button type="button" onClick={setLink}>{now.link && !url.trim() ? 'Remove' : 'Insert'}</Button>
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
