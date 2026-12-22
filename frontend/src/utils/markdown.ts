export type Inline = { kind: 'text' | 'strong' | 'em' | 'code'; text: string };
export type Block =
  | { kind: 'heading'; level: number; content: Inline[] }
  | { kind: 'paragraph'; content: Inline[] }
  | { kind: 'list'; ordered: boolean; items: Inline[][] };

/** The small part of markdown that the prompts use. Anything else stays visible as plain text. */
export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  const push = (block: Block) => {
    blocks.push(block);
    open = block;
  };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    const current = open as Block | null;
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^(?:([-*])|\d+\.)\s+(.*)$/.exec(line);
    if (line === '') {
      open = null;
    } else if (heading?.[1] && heading[2] !== undefined) {
      push({ kind: 'heading', level: heading[1].length, content: parseInline(heading[2]) });
      open = null;
    } else if (item?.[2] !== undefined) {
      const ordered = item[1] === undefined;
      const content = parseInline(item[2]);
      if (current?.kind === 'list' && current.ordered === ordered) current.items.push(content);
      else push({ kind: 'list', ordered, items: [content] });
    } else if (current?.kind === 'paragraph') {
      current.content.push({ kind: 'text', text: ' ' }, ...parseInline(line));
    } else {
      push({ kind: 'paragraph', content: parseInline(line) });
    }
  }
  return blocks;
}

function parseInline(text: string): Inline[] {
  const parts: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|`(.+?)`|\*(.+?)\*/g)) {
    if (m.index > last) parts.push({ kind: 'text', text: text.slice(last, m.index) });
    if (m[1] !== undefined) parts.push({ kind: 'strong', text: m[1] });
    else if (m[2] !== undefined) parts.push({ kind: 'code', text: m[2] });
    else if (m[3] !== undefined) parts.push({ kind: 'em', text: m[3] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
  return parts;
}

/** The blocks under the first heading that starts with one of the given words. Empty when there is none. */
export function sectionOf(blocks: Block[], start: string): Block[] {
  const at = blocks.findIndex((b) => b.kind === 'heading' && plain(b.content).toLowerCase().startsWith(start.toLowerCase()));
  if (at < 0) return [];
  const rest = blocks.slice(at + 1);
  const end = rest.findIndex((b) => b.kind === 'heading');
  return end < 0 ? rest : rest.slice(0, end);
}

export const plain = (content: Inline[]) => content.map((c) => c.text).join('');
