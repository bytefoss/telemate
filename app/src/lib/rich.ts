/** A text people receive: a string, or HTML with Telegram's tags when it has formatting. */
export type RichText = string | { html: string };

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html').body;

/** One line without formatting, for lists. */
export const plain = (text: RichText) =>
  (typeof text === 'string' ? text : parse(text.html.replace(/<[^>]+>/g, ' ')).textContent!.replace(/\s+/g, ' ').trim());

// Everything the editor can draw. Other tags and attributes would be lost in it.
const DRAWABLE = /<\/?(?:p|br|strong|b|em|i|u|ins|s|del|strike|mark|code|pre|tg-spoiler|h[1-3]|ul|ol|li|blockquote|hr|table|tr|th|td|details|summary)\s*\/?>|<a href="(?:https?|mailto|tel|tg):[^"<>]*">|<\/a>|<img src="https?:[^"<>]*"\s*\/?>|<code class="language-[\w+#-]*">/gi;
export const canDraw = (text: RichText) => typeof text === 'string' || !text.html.replace(DRAWABLE, '').includes('<');

export const toHtml = (text: RichText) => (typeof text === 'string' ? text.split('\n').map((line) => `<p>${escape(line)}</p>`).join('') : text.html);

/** The text as people get it, with sample values. Only for texts that pass `canDraw`. */
export const preview = (text: RichText, sample: Record<string, string>) =>
  toHtml(text).replace(/\{(\w+)\}/g, (whole, key: string) => (sample[key] === undefined ? whole : escape(sample[key])));

const KEPT: Record<string, string> = { A: 'href', IMG: 'src', CODE: 'class' };

/** What the editor holds, as Telegram wants it. Without any formatting it stays an ordinary text. */
export function fromEditor(html: string): RichText | undefined {
  const body = parse(html);
  if (!body.querySelector(':not(p, br)')) {
    for (const br of body.querySelectorAll('br')) br.replaceWith('\n');
    return [...body.children].map((line) => line.textContent).join('\n').trim() || undefined;
  }
  for (const element of body.querySelectorAll('colgroup')) element.remove();
  for (const element of body.querySelectorAll('tbody')) element.replaceWith(...element.childNodes);
  for (const element of body.querySelectorAll('*')) {
    for (const name of element.getAttributeNames()) if (name !== KEPT[element.tagName]) element.removeAttribute(name);
  }
  // Telegram takes these without paragraphs inside, so their lines are separated by <br>.
  for (const p of body.querySelectorAll('li > p:first-child, td > p, th > p, blockquote > p')) {
    if (p.nextElementSibling?.tagName === 'P') p.append(document.createElement('br'));
    p.replaceWith(...p.childNodes);
  }
  for (const p of body.querySelectorAll('p')) if (!p.childNodes.length) p.remove();
  return body.textContent!.trim() || body.querySelector('img') ? { html: body.innerHTML } : undefined;
}
