import { Fragment } from 'react';
import type { Block, Inline } from '../utils/markdown';

export function InlineText({ content }: { content: Inline[] }) {
  return content.map((part, i) => {
    if (part.kind === 'strong') return <strong key={i}>{part.text}</strong>;
    if (part.kind === 'em') return <em key={i}>{part.text}</em>;
    if (part.kind === 'code') return <code key={i}>{part.text}</code>;
    return <Fragment key={i}>{part.text}</Fragment>;
  });
}

/** Headings become level four at most, so that a prompt never outranks the page around it. */
export function Markdown({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, i) => {
    if (block.kind === 'heading') return <h4 key={i}><InlineText content={block.content} /></h4>;
    if (block.kind === 'paragraph') return <p key={i}><InlineText content={block.content} /></p>;
    const items = block.items.map((item, n) => <li key={n}><InlineText content={item} /></li>);
    return block.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
  });
}
