import { preprocessLatex, renderKatexSafe } from '../components/MathRenderer';

export type HighlightColorId = 'yellow' | 'green' | 'blue' | 'pink';

export const HIGHLIGHT_COLORS: Record<
  HighlightColorId,
  {
    id: HighlightColorId;
    label: string;
    swatch: string;
    className: string;
    printBg: string;
    printText: string;
    printBorder: string;
  }
> = {
  yellow: {
    id: 'yellow',
    label: 'زرد',
    swatch: '#FEF08A',
    className:
      'px-1 py-[1px] rounded-[4px] bg-[#FEF08A]/90 dark:bg-[#EAB308]/35 text-[#1A1C16] dark:text-[#FEF9C3] font-semibold [box-decoration-break:clone]',
    printBg: '#FEF08A',
    printText: '#1A1C16',
    printBorder: '#FACC15',
  },
  green: {
    id: 'green',
    label: 'سبز',
    swatch: '#BBF7D0',
    className:
      'px-1 py-[1px] rounded-[4px] bg-[#BBF7D0]/90 dark:bg-[#16A34A]/35 text-[#14532D] dark:text-[#DCFCE7] font-semibold [box-decoration-break:clone]',
    printBg: '#BBF7D0',
    printText: '#14532D',
    printBorder: '#4ADE80',
  },
  blue: {
    id: 'blue',
    label: 'آبی',
    swatch: '#BAE6FD',
    className:
      'px-1 py-[1px] rounded-[4px] bg-[#BAE6FD]/90 dark:bg-[#0284C7]/35 text-[#0C4A6E] dark:text-[#E0F2FE] font-semibold [box-decoration-break:clone]',
    printBg: '#BAE6FD',
    printText: '#0C4A6E',
    printBorder: '#38BDF8',
  },
  pink: {
    id: 'pink',
    label: 'صورتی',
    swatch: '#FBCFE8',
    className:
      'px-1 py-[1px] rounded-[4px] bg-[#FBCFE8]/90 dark:bg-[#DB2777]/35 text-[#831843] dark:text-[#FCE7F3] font-semibold [box-decoration-break:clone]',
    printBg: '#FBCFE8',
    printText: '#831843',
    printBorder: '#F472B6',
  },
};

export const HIGHLIGHT_COLOR_LIST: HighlightColorId[] = ['yellow', 'green', 'blue', 'pink'];

export function getHighlightColorConfig(color?: string | null) {
  if (color && color in HIGHLIGHT_COLORS) {
    return HIGHLIGHT_COLORS[color as HighlightColorId];
  }
  return HIGHLIGHT_COLORS.yellow;
}

export const RICH_MARK_CLASSES = {
  highlight: HIGHLIGHT_COLORS.yellow.className,
  bold: 'font-bold text-[#1A1C16] dark:text-[#E2E3DC]',
  italic: 'italic',
  underline: 'underline underline-offset-2 decoration-[#4A6D22] dark:decoration-[#D0E8B2]',
  strike: 'line-through text-[#8F9285] dark:text-[#A8AC9F]',
  code:
    'px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#475569] font-mono text-[0.88em] shadow-[0_1px_1px_rgba(0,0,0,0.03)]',
  mathChip:
    'rich-math-chip inline-flex items-center align-middle mx-0.5 px-1.5 py-0.5 rounded-lg bg-[#FAF2DE]/70 dark:bg-[#332A18]/80 hover:bg-[#FAF2DE] dark:hover:bg-[#332A18] border border-[#E8D497]/70 dark:border-[#574728] cursor-pointer select-none transition-colors',
  mathBlockChip:
    'rich-math-chip rich-math-block flex justify-center items-center my-1.5 p-2.5 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/[0.08] dark:hover:bg-white/[0.08] border border-[#E1E4D5] dark:border-[#43493E] cursor-pointer select-none transition-colors overflow-x-auto',
  bulletList: 'list-disc ps-6 my-1 space-y-0.5',
  orderedList: 'list-decimal ps-6 my-1 space-y-0.5',
  listItem: 'leading-relaxed',
} as const;

export const BULLET_LINE_RE = /^[-*•]\s(.*)$/;
export const ORDERED_LINE_RE = /^(\d+)[\.\)]\s(.*)$/;
export const LINE_DIR_RE = /^<div\s+dir="(rtl|ltr)">([\s\S]*)<\/div>$/i;

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str: string): string {
  return escapeHtml(str);
}

export function renderLatexToChipHtml(rawToken: string, displayMode = false): string {
  let inner = rawToken.trim();
  if (inner.startsWith('$$') && inner.endsWith('$$')) {
    inner = inner.slice(2, -2).trim();
    displayMode = true;
  } else if (inner.startsWith('\\[') && inner.endsWith('\\]')) {
    inner = inner.slice(2, -2).trim();
    displayMode = true;
  } else if (inner.startsWith('$') && inner.endsWith('$')) {
    inner = inner.slice(1, -1).trim();
  } else if (inner.startsWith('\\(') && inner.endsWith('\\)')) {
    inner = inner.slice(2, -2).trim();
  }

  const processed = preprocessLatex(inner);
  let rendered = '';
  try {
    rendered = renderKatexSafe(processed, displayMode);
  } catch {
    rendered = `<code class="text-xs text-red-500">${escapeHtml(rawToken)}</code>`;
  }

  const cls = displayMode ? RICH_MARK_CLASSES.mathBlockChip : RICH_MARK_CLASSES.mathChip;
  return `<span contenteditable="false" data-latex="${escapeAttr(rawToken)}" data-display="${displayMode ? '1' : '0'}" dir="ltr" style="unicode-bidi:isolate" class="${cls}" title="برای ویرایش فرمول کلیک کنید">${rendered}</span>`;
}

// Same atomic & emphasis patterns as blocks/InlineText.tsx so rendering is 100% consistent
const ATOMIC_PATTERN_MATH =
  '(`[^`\\n]+`)' +
  '|(\\$\\$[\\s\\S]*?\\$\\$)' +
  '|(\\\\[\\x5B\\x5D][\\s\\S]*?\\\\[\\x5B\\x5D])' +
  '|(\\$[^$\\n]+\\$)' +
  '|(\\\\[\\x28\\x29][\\s\\S]*?\\\\[\\x28\\x29])' +
  '|(\\\\begin\\{[a-zA-Z0-9_*]+\\}[\\s\\S]*?\\\\end\\{[a-zA-Z0-9_*]+\\})' +
  '|((?:(?:\\d+[\\.\\,]?\\d*\\s*)?\\\\[a-zA-Z]+(?:\\{[^\\}\\n]*\\}|\\[[^\\]\\n]*\\])*(?:\\s*(?:[\\+\\-\\*/=\\>\\<]|\\\\(?:rightarrow|leftarrow|Rightarrow|Leftarrow|to|times|div|le|ge|ne|approx|in|cdot)\\b|\\rightarrow|\\leftarrow|\\&)\\s*(?:\\d+[\\.\\,]?\\d*\\s*)?(?:\\\\[a-zA-Z]+(?:\\{[^\\}\\n]*\\}|\\[[^\\]\\n]*\\])*|[a-zA-Z0-9]+))*)+)' +
  '|(<mark(?:\\s+data-color="[a-z]+")?>[\\s\\S]*?<\\/mark>)' +
  '|(<code>[\\s\\S]*?<\\/code>)' +
  '|(<u>[\\s\\S]*?<\\/u>)' +
  '|(<del>[\\s\\S]*?<\\/del>)' +
  '|(<s>[\\s\\S]*?<\\/s>)';

const PAIR1_PATTERN = '(\\*\\*\\*|\\*\\*|~~|__|==)([^\\n]+?)\\1';
const PAIR2_STAR_PATTERN = '(\\*)([^\\n*]+?)\\1';
const PAIR2_UNDER_PATTERN = '(_)([^\\n_]+?)\\1';
const PLACEHOLDER_SPLIT = /(\uE000\d+\uE001)/g;

const scanPairsHtml = (
  text: string,
  pattern: string,
  render: (marker: string, inner: string) => string,
  store: string[]
): string => {
  const re = new RegExp(pattern, 'g');
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    out += text.slice(last, m.index);
    const idx = store.push(render(m[1], m[2])) - 1;
    out += `\uE000${idx}\uE001`;
    last = re.lastIndex;
  }
  return out + text.slice(last);
};

const materializeHtml = (text: string, store: string[]): string =>
  text
    .split(PLACEHOLDER_SPLIT)
    .map((part) => {
      const ph = part.match(/^\uE000(\d+)\uE001$/);
      if (ph) return store[Number(ph[1])];
      return escapeHtml(part);
    })
    .join('');

function renderEmphasisHtml(text: string): string {
  const store: string[] = [];
  let work = scanPairsHtml(
    text,
    PAIR1_PATTERN,
    (marker, inner) => {
      const innerHtml = renderEmphasisHtml(inner);
      if (marker === '~~') {
        return `<del class="${RICH_MARK_CLASSES.strike}">${innerHtml}</del>`;
      }
      if (marker === '==') {
        if (!inner.replace(/\u200B/g, '')) return '';
        return `<mark data-mark="highlight" data-color="yellow" class="${HIGHLIGHT_COLORS.yellow.className}">${innerHtml}</mark>`;
      }
      if (marker === '__') {
        return `<u class="${RICH_MARK_CLASSES.underline}">${innerHtml}</u>`;
      }
      if (marker === '***') {
        return `<strong class="${RICH_MARK_CLASSES.bold}"><em class="${RICH_MARK_CLASSES.italic}">${innerHtml}</em></strong>`;
      }
      return `<strong class="${RICH_MARK_CLASSES.bold}">${innerHtml}</strong>`;
    },
    store
  );

  work = scanPairsHtml(
    work,
    PAIR2_STAR_PATTERN,
    (_marker, inner) => `<em class="${RICH_MARK_CLASSES.italic}">${materializeHtml(inner, store)}</em>`,
    store
  );

  work = scanPairsHtml(
    work,
    PAIR2_UNDER_PATTERN,
    (_marker, inner) => `<em class="${RICH_MARK_CLASSES.italic}">${materializeHtml(inner, store)}</em>`,
    store
  );

  return materializeHtml(work, store);
}

function renderInlineLineHtml(line: string, renderMath: boolean): string {
  if (!line) return '';

  const trimmedLine = line.trim();
  const isPureDisplayBlock =
    (trimmedLine.startsWith('$$') && trimmedLine.endsWith('$$')) ||
    (trimmedLine.startsWith('\\[') && trimmedLine.endsWith('\\]')) ||
    (trimmedLine.startsWith('\\begin{') && trimmedLine.endsWith('}'));

  if (renderMath && isPureDisplayBlock) {
    return renderLatexToChipHtml(trimmedLine, true);
  }

  if (!renderMath) {
    return escapeHtml(line);
  }

  const re = new RegExp(ATOMIC_PATTERN_MATH, 'g');
  let out = '';
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(line)) !== null) {
    if (m.index > lastIndex) {
      out += renderEmphasisHtml(line.slice(lastIndex, m.index));
    }

    const token = m[0];
    const isMathToken =
      token.startsWith('$') || token.startsWith('\\') || /^\d+[\.\,]?\d*\s*\\/.test(token);

    if (isMathToken) {
      out += renderLatexToChipHtml(token, token.startsWith('$$') || token.startsWith('\\['));
    } else if (token.startsWith('`')) {
      out += `<code data-mark="code" class="${RICH_MARK_CLASSES.code}">${escapeHtml(token.slice(1, -1))}</code>`;
    } else if (/^<mark(?:\s+data-color="([a-z]+)")?>/i.test(token)) {
      const markMatch = token.match(/^<mark(?:\s+data-color="([a-z]+)")?>([\s\S]*?)<\/mark>$/i);
      const colorId = getHighlightColorConfig(markMatch?.[1]).id;
      const inner = markMatch?.[2] || '';
      if (inner.replace(/\u200B/g, '')) {
        const colorCfg = HIGHLIGHT_COLORS[colorId];
        out += `<mark data-mark="highlight" data-color="${colorId}" class="${colorCfg.className}">${renderEmphasisHtml(inner)}</mark>`;
      }
    } else if (token.startsWith('<code>')) {
      const inner = token.replace(/^<code>|<\/code>$/gi, '');
      out += `<code data-mark="code" class="${RICH_MARK_CLASSES.code}">${escapeHtml(inner)}</code>`;
    } else if (token.startsWith('<u>')) {
      const inner = token.replace(/^<u>|<\/u>$/gi, '');
      out += `<u class="${RICH_MARK_CLASSES.underline}">${escapeHtml(inner)}</u>`;
    } else if (token.startsWith('<del>') || token.startsWith('<s>')) {
      const inner = token.replace(/^<(del|s)>|<\/(del|s)>$/gi, '');
      out += `<del class="${RICH_MARK_CLASSES.strike}">${escapeHtml(inner)}</del>`;
    }

    lastIndex = re.lastIndex;
  }

  if (lastIndex < line.length) {
    out += renderEmphasisHtml(line.slice(lastIndex));
  }

  return out;
}

export function markdownToEditorHtml(text: string, renderMath = true, renderLists = renderMath): string {
  if (!text) return '';

  const lines = text.split('\n');
  type HtmlChunk =
    | { kind: 'line'; html: string; isEmpty: boolean }
    | { kind: 'dirLine'; dir: 'rtl' | 'ltr'; html: string; isEmpty: boolean }
    | { kind: 'ul'; dir?: 'rtl' | 'ltr'; items: string[] }
    | { kind: 'ol'; start: number; dir?: 'rtl' | 'ltr'; items: string[] };

  const chunks: HtmlChunk[] = [];

  for (const line of lines) {
    const dirMatch = line.match(LINE_DIR_RE);
    const lineDir = dirMatch ? (dirMatch[1].toLowerCase() as 'rtl' | 'ltr') : undefined;
    const innerLine = dirMatch ? dirMatch[2] : line;

    if (renderLists) {
      const bMatch = innerLine.match(BULLET_LINE_RE);
      if (bMatch) {
        const itemHtml = renderInlineLineHtml(bMatch[1], renderMath) || '<br>';
        const last = chunks[chunks.length - 1];
        if (last && last.kind === 'ul' && last.dir === lineDir) last.items.push(itemHtml);
        else chunks.push({ kind: 'ul', dir: lineDir, items: [itemHtml] });
        continue;
      }

      const oMatch = innerLine.match(ORDERED_LINE_RE);
      if (oMatch) {
        const startNum = parseInt(oMatch[1], 10) || 1;
        const itemHtml = renderInlineLineHtml(oMatch[2], renderMath) || '<br>';
        const last = chunks[chunks.length - 1];
        if (last && last.kind === 'ol' && last.dir === lineDir) last.items.push(itemHtml);
        else chunks.push({ kind: 'ol', start: startNum, dir: lineDir, items: [itemHtml] });
        continue;
      }

      const contMatch = innerLine.match(/^ {2,}(.*)$/);
      if (contMatch) {
        const last = chunks[chunks.length - 1];
        if (last && (last.kind === 'ul' || last.kind === 'ol') && last.dir === lineDir && last.items.length > 0) {
          const contHtml = renderInlineLineHtml(contMatch[1], renderMath);
          const curLast = last.items[last.items.length - 1];
          last.items[last.items.length - 1] = curLast === '<br>' ? `<br>${contHtml || '<br>'}` : `${curLast}<br>${contHtml}`;
          continue;
        }
      }
    }

    if (lineDir) {
      const rendered = renderInlineLineHtml(innerLine, renderMath);
      chunks.push({
        kind: 'dirLine',
        dir: lineDir,
        html: rendered || '<br>',
        isEmpty: innerLine === '',
      });
    } else {
      chunks.push({
        kind: 'line',
        html: renderInlineLineHtml(line, renderMath),
        isEmpty: line === '',
      });
    }
  }

  let out = '';
  for (let i = 0; i < chunks.length; i++) {
    const prev = i > 0 ? chunks[i - 1] : null;
    const cur = chunks[i];
    const isLast = i === chunks.length - 1;

    if (cur.kind === 'ul' || cur.kind === 'ol') {
      if (prev && prev.kind === 'line' && prev.isEmpty) {
        out += '<br>';
      }
      const tag = cur.kind;
      const alignCls = cur.dir === 'ltr' ? ' text-left' : cur.dir === 'rtl' ? ' text-right' : '';
      const listCls =
        (cur.kind === 'ul' ? RICH_MARK_CLASSES.bulletList : RICH_MARK_CLASSES.orderedList) + alignCls;
      const dirAttr = cur.dir ? ` data-dir="${cur.dir}" dir="${cur.dir}"` : ' dir="auto"';
      const startAttr = cur.kind === 'ol' && cur.start > 1 ? ` start="${cur.start}"` : '';
      const itemDir = cur.dir || 'auto';
      const lis = cur.items
        .map((html) => `<li dir="${itemDir}" class="${RICH_MARK_CLASSES.listItem}">${html}</li>`)
        .join('');
      out += `<${tag}${dirAttr}${startAttr} class="${listCls}">${lis}</${tag}>`;
    } else if (cur.kind === 'dirLine') {
      if (prev && prev.kind === 'line' && prev.isEmpty) {
        out += '<br>';
      }
      const alignCls = cur.dir === 'ltr' ? 'text-left' : 'text-right';
      out += `<div data-dir="${cur.dir}" dir="${cur.dir}" class="${alignCls}">${cur.html}</div>`;
    } else if (isLast && cur.isEmpty && chunks.length > 1) {
      if (prev && (prev.kind === 'ul' || prev.kind === 'ol' || prev.kind === 'dirLine')) {
        out += '\u200B<br data-sentinel="true">';
      } else {
        out += '<br><br data-sentinel="true">';
      }
    } else {
      if (prev && prev.kind === 'line') {
        out += '<br>';
      }
      out += cur.html;
    }
  }

  return out;
}

type MarkDelimiter = {
  open: string;
  close: string;
};

function wrapLinesWithMark(innerMd: string, { open, close }: MarkDelimiter): string {
  if (!innerMd) return '';
  if (!innerMd.includes('\n')) {
    return `${open}${innerMd}${close}`;
  }
  return innerMd
    .split('\n')
    .map((line) => (line ? `${open}${line}${close}` : ''))
    .join('\n');
}

function serializeChildren(node: Node): string {
  let out = '';
  const children = Array.from(node.childNodes);

  for (let i = 0; i < children.length; i++) {
    const child = children[i];

    if (child.nodeType === Node.TEXT_NODE) {
      out += (child.textContent || '').replace(/\u200B/g, '');
      continue;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (el.hasAttribute('data-latex')) {
      out += el.getAttribute('data-latex') || '';
      continue;
    }

    if (tag === 'BR') {
      if (el.getAttribute('data-sentinel') === 'true') continue;
      out += '\n';
      continue;
    }

    if (tag === 'UL' || tag === 'OL') {
      const isOrdered = tag === 'OL';
      const listDir = el.getAttribute('data-dir');
      const hasListDir = listDir === 'rtl' || listDir === 'ltr';
      if (i > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      const listItems = Array.from(el.children).filter(
        (c) => c.tagName.toUpperCase() === 'LI'
      );
      const itemLines: string[] = [];
      const rawStart = parseInt(el.getAttribute('start') || '1', 10);
      let orderIdx = Number.isFinite(rawStart) && rawStart > 0 ? rawStart : 1;
      for (const li of listItems) {
        const liText = serializeChildren(li).replace(/\n+$/g, '');
        const subLines = liText.split('\n');
        const firstLine = isOrdered ? `${orderIdx}. ${subLines[0] ?? ''}` : `- ${subLines[0] ?? ''}`;
        if (isOrdered) orderIdx += 1;
        itemLines.push(hasListDir ? `<div dir="${listDir}">${firstLine}</div>` : firstLine);
        for (let sIdx = 1; sIdx < subLines.length; sIdx++) {
          const indented = `  ${subLines[sIdx]}`;
          itemLines.push(hasListDir ? `<div dir="${listDir}">${indented}</div>` : indented);
        }
      }
      out += itemLines.join('\n');
      if (i < children.length - 1) {
        const nextChild = children[i + 1];
        const isNextSentinel =
          nextChild.nodeType === Node.ELEMENT_NODE &&
          (nextChild as HTMLElement).getAttribute('data-sentinel') === 'true';
        if (!isNextSentinel && !out.endsWith('\n')) {
          out += '\n';
        }
      }
      continue;
    }

    if (tag === 'LI') {
      out += serializeChildren(el).replace(/\n+$/g, '');
      continue;
    }

    if (tag === 'DIV' || tag === 'P') {
      const explicitDir = el.getAttribute('data-dir');
      let inner = serializeChildren(el);
      if (i > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      if (explicitDir === 'rtl' || explicitDir === 'ltr') {
        if (
          el.lastChild &&
          el.lastChild.nodeType === Node.ELEMENT_NODE &&
          (el.lastChild as HTMLElement).tagName.toUpperCase() === 'BR'
        ) {
          inner = inner.replace(/\n$/, '');
        }
        out += inner
          .split('\n')
          .map((line) => `<div dir="${explicitDir}">${line}</div>`)
          .join('\n');
        if (i < children.length - 1 && !out.endsWith('\n')) {
          out += '\n';
        }
        continue;
      }
      if (inner === '\n') {
        out += '\n';
      } else {
        out += inner;
        if (i < children.length - 1 && !out.endsWith('\n')) {
          out += '\n';
        }
      }
      continue;
    }

    if (tag === 'MARK' || el.getAttribute('data-mark') === 'highlight') {
      const rawColor = el.getAttribute('data-color');
      const colorCfg = getHighlightColorConfig(rawColor);
      if (colorCfg.id !== 'yellow') {
        out += wrapLinesWithMark(serializeChildren(el), {
          open: `<mark data-color="${colorCfg.id}">`,
          close: '</mark>',
        });
      } else {
        out += wrapLinesWithMark(serializeChildren(el), { open: '==', close: '==' });
      }
      continue;
    }

    if (tag === 'CODE' || el.getAttribute('data-mark') === 'code') {
      out += wrapLinesWithMark(serializeChildren(el), { open: '`', close: '`' });
      continue;
    }

    if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') {
      out += wrapLinesWithMark(serializeChildren(el), { open: '~~', close: '~~' });
      continue;
    }

    if (tag === 'U') {
      out += wrapLinesWithMark(serializeChildren(el), { open: '__', close: '__' });
      continue;
    }

    if (tag === 'STRONG' || tag === 'B') {
      const meaningfulChildren = Array.from(el.childNodes).filter(
        (n) => n.nodeType !== Node.TEXT_NODE || (n.textContent || '').replace(/\u200B/g, '') !== ''
      );
      if (
        meaningfulChildren.length === 1 &&
        meaningfulChildren[0].nodeType === Node.ELEMENT_NODE &&
        ['EM', 'I'].includes((meaningfulChildren[0] as HTMLElement).tagName.toUpperCase())
      ) {
        out += wrapLinesWithMark(serializeChildren(meaningfulChildren[0]), { open: '***', close: '***' });
      } else {
        const inner = serializeChildren(el);
        if (inner.endsWith('*') && !inner.endsWith('**')) {
          out += wrapLinesWithMark(inner.replace(/\*([^*]+)\*$/, ''), { open: '**', close: '**' });
          const trailingMatch = inner.match(/\*([^*]+)\*$/);
          if (trailingMatch) {
            out += wrapLinesWithMark(trailingMatch[1], { open: '***', close: '***' });
          }
        } else {
          out += wrapLinesWithMark(inner, { open: '**', close: '**' });
        }
      }
      continue;
    }

    if (tag === 'EM' || tag === 'I') {
      const meaningfulChildren = Array.from(el.childNodes).filter(
        (n) => n.nodeType !== Node.TEXT_NODE || (n.textContent || '').replace(/\u200B/g, '') !== ''
      );
      if (
        meaningfulChildren.length === 1 &&
        meaningfulChildren[0].nodeType === Node.ELEMENT_NODE &&
        ['STRONG', 'B'].includes((meaningfulChildren[0] as HTMLElement).tagName.toUpperCase())
      ) {
        out += wrapLinesWithMark(serializeChildren(meaningfulChildren[0]), { open: '***', close: '***' });
      } else {
        out += wrapLinesWithMark(serializeChildren(el), { open: '*', close: '*' });
      }
      continue;
    }

    if (tag === 'SPAN') {
      const style = el.style;
      let inner = serializeChildren(el);
      if (!inner) continue;
      if (style.backgroundColor && style.backgroundColor !== 'transparent') {
        inner = wrapLinesWithMark(inner, { open: '==', close: '==' });
      }
      if (style.textDecorationLine?.includes('line-through') || style.textDecoration?.includes('line-through')) {
        inner = wrapLinesWithMark(inner, { open: '~~', close: '~~' });
      }
      if (style.textDecorationLine?.includes('underline') || style.textDecoration?.includes('underline')) {
        inner = wrapLinesWithMark(inner, { open: '__', close: '__' });
      }
      if (style.fontStyle === 'italic') {
        inner = wrapLinesWithMark(inner, { open: '*', close: '*' });
      }
      if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 600) {
        inner = wrapLinesWithMark(inner, { open: '**', close: '**' });
      }
      out += inner;
      continue;
    }

    out += serializeChildren(el);
  }

  return out;
}

export function editorHtmlToMarkdown(root: HTMLElement): string {
  return serializeChildren(root);
}

export function createMarkElement(mark: string): HTMLElement {
  if (mark === 'highlight' || mark.startsWith('highlight:')) {
    const colorId = getHighlightColorConfig(mark.split(':')[1]).id;
    const el = document.createElement('mark');
    el.setAttribute('data-mark', 'highlight');
    el.setAttribute('data-color', colorId);
    el.className = HIGHLIGHT_COLORS[colorId].className;
    return el;
  }

  switch (mark) {
    case 'bold': {
      const el = document.createElement('strong');
      el.className = RICH_MARK_CLASSES.bold;
      return el;
    }
    case 'italic': {
      const el = document.createElement('em');
      el.className = RICH_MARK_CLASSES.italic;
      return el;
    }
    case 'underline': {
      const el = document.createElement('u');
      el.className = RICH_MARK_CLASSES.underline;
      return el;
    }
    case 'strike': {
      const el = document.createElement('del');
      el.className = RICH_MARK_CLASSES.strike;
      return el;
    }
    case 'code': {
      const el = document.createElement('code');
      el.setAttribute('data-mark', 'code');
      el.className = RICH_MARK_CLASSES.code;
      return el;
    }
    default: {
      const el = document.createElement('mark');
      el.setAttribute('data-mark', 'highlight');
      el.setAttribute('data-color', 'yellow');
      el.className = HIGHLIGHT_COLORS.yellow.className;
      return el;
    }
  }
}

export function matchesMarkTag(node: Node, mark: string): boolean {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  const baseMark = mark.startsWith('highlight:') ? 'highlight' : mark;
  switch (baseMark) {
    case 'bold':
      return tag === 'STRONG' || tag === 'B';
    case 'italic':
      return tag === 'EM' || tag === 'I';
    case 'underline':
      return tag === 'U';
    case 'strike':
      return tag === 'DEL' || tag === 'S' || tag === 'STRIKE';
    case 'code':
      return tag === 'CODE' || el.getAttribute('data-mark') === 'code';
    case 'highlight':
      return tag === 'MARK' || el.getAttribute('data-mark') === 'highlight';
    default:
      return false;
  }
}

export function getActiveMarksAtSelection(root: HTMLElement): {
  marks: Set<string>;
  highlightColor: HighlightColorId | null;
} {
  const active = new Set<string>();
  let highlightColor: HighlightColorId | null = null;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return { marks: active, highlightColor };
  let node: Node | null = sel.anchorNode;
  if (!node || !root.contains(node)) return { marks: active, highlightColor };

  if (node === root) {
    const child =
      root.childNodes[sel.anchorOffset] || root.childNodes[Math.max(0, sel.anchorOffset - 1)];
    if (child && child.nodeType === Node.ELEMENT_NODE) {
      const dir = (child as HTMLElement).getAttribute('data-dir');
      if (dir === 'rtl' || dir === 'ltr') active.add(`dir:${dir}`);
    }
  }

  const marks = ['bold', 'italic', 'underline', 'strike', 'code', 'highlight'];
  while (node && node !== root) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (tag === 'UL') active.add('bulletList');
      if (tag === 'OL') active.add('orderedList');
      const dir = el.getAttribute('data-dir');
      if (dir === 'rtl' || dir === 'ltr') {
        active.add(`dir:${dir}`);
      }
    }
    for (const m of marks) {
      if (matchesMarkTag(node, m)) {
        active.add(m);
        if (m === 'highlight' && !highlightColor && node instanceof HTMLElement) {
          highlightColor = getHighlightColorConfig(node.getAttribute('data-color')).id;
        }
      }
    }
    node = node.parentNode;
  }
  return { marks: active, highlightColor };
}

const AUTO_PATTERNS: Array<{ regex: RegExp; mark: string | 'math' }> = [
  { regex: /==([^=\n]+)==$/, mark: 'highlight:yellow' },
  { regex: /\*\*([^*\n]+)\*\*$/, mark: 'bold' },
  { regex: /~~([^~\n]+)~~$/, mark: 'strike' },
  { regex: /__([^_\n]+)__$/, mark: 'underline' },
  { regex: /`([^`\n]+)`$/, mark: 'code' },
  { regex: /\$([^$\n]+)\$$/, mark: 'math' },
];

export function tryAutoConvertListPrefix(root: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return false;

  const parentEl = node.parentNode as HTMLElement | null;
  const parentDirAttr = parentEl?.getAttribute?.('data-dir');
  const enclosingDirDiv =
    parentEl &&
    parentEl !== root &&
    (parentEl.tagName.toUpperCase() === 'DIV' || parentEl.tagName.toUpperCase() === 'P') &&
    (parentDirAttr === 'rtl' || parentDirAttr === 'ltr')
      ? parentEl
      : null;

  // Must be directly inside root or a single-line dirDiv (not already inside LI, CODE, or other wrapper)
  if (parentEl !== root && !enclosingDirDiv) return false;

  if (!enclosingDirDiv) {
    // Check if node is at the start of a visual line (first child or preceded immediately by BR, UL, OL, or dirDiv)
    const prev = node.previousSibling;
    if (prev) {
      if (prev.nodeType !== Node.ELEMENT_NODE) return false;
      const prevEl = prev as HTMLElement;
      const prevTag = prevEl.tagName.toUpperCase();
      const isPrevDir =
        (prevTag === 'DIV' || prevTag === 'P') &&
        (prevEl.getAttribute('data-dir') === 'rtl' || prevEl.getAttribute('data-dir') === 'ltr');
      if (prevTag !== 'BR' && prevTag !== 'UL' && prevTag !== 'OL' && !isPrevDir) return false;
    }
  } else if (node.previousSibling) {
    return false;
  }

  const text = node.textContent || '';
  const offset = range.startOffset;
  const before = text.slice(0, offset);
  const after = text.slice(offset);

  let listType: 'ul' | 'ol' | null = null;
  let orderedStart = 1;
  if (before === '- ' || before === '* ' || before === '• ') {
    listType = 'ul';
  } else if (/^\d+\.\s$/.test(before)) {
    listType = 'ol';
    orderedStart = Math.max(1, parseInt(before, 10) || 1);
  }
  if (!listType) return false;

  const listDir = enclosingDirDiv ? (parentDirAttr as 'rtl' | 'ltr') : null;
  const listEl = document.createElement(listType);
  listEl.dir = listDir || 'auto';
  if (listDir) listEl.setAttribute('data-dir', listDir);
  if (listType === 'ol' && orderedStart > 1) {
    listEl.setAttribute('start', String(orderedStart));
  }
  listEl.className =
    (listType === 'ul' ? RICH_MARK_CLASSES.bulletList : RICH_MARK_CLASSES.orderedList) +
    (listDir === 'ltr' ? ' text-left' : listDir === 'rtl' ? ' text-right' : '');

  const li = document.createElement('li');
  li.dir = listDir || 'auto';
  li.className = RICH_MARK_CLASSES.listItem;

  // Collect remaining inline nodes on this same line after `node`
  const sameLineRest: Node[] = [];
  let scan: Node | null = node.nextSibling;
  while (scan) {
    if (scan.nodeType === Node.ELEMENT_NODE) {
      const scanEl = scan as HTMLElement;
      const t = scanEl.tagName.toUpperCase();
      const isScanDir =
        (t === 'DIV' || t === 'P') &&
        (scanEl.getAttribute('data-dir') === 'rtl' || scanEl.getAttribute('data-dir') === 'ltr');
      if (t === 'BR' || t === 'UL' || t === 'OL' || isScanDir) break;
    }
    const nextScan = scan.nextSibling;
    sameLineRest.push(scan);
    scan = nextScan;
  }

  const afterTextNode = after ? document.createTextNode(after) : null;
  if (afterTextNode) li.appendChild(afterTextNode);
  sameLineRest.forEach((n) => li.appendChild(n));
  if (!li.hasChildNodes()) {
    li.appendChild(document.createElement('br'));
  }

  listEl.appendChild(li);
  if (enclosingDirDiv) {
    root.replaceChild(listEl, enclosingDirDiv);
  } else {
    root.replaceChild(listEl, node);
  }

  // Drop preceding non-sentinel <br> after inline content so starting a list on the next line stays tight
  const beforeList = listEl.previousSibling;
  if (
    beforeList &&
    beforeList.nodeType === Node.ELEMENT_NODE &&
    (beforeList as HTMLElement).tagName.toUpperCase() === 'BR' &&
    (beforeList as HTMLElement).getAttribute('data-sentinel') !== 'true' &&
    beforeList.previousSibling
  ) {
    const prevBefore = beforeList.previousSibling;
    const prevBeforeTag =
      prevBefore.nodeType === Node.ELEMENT_NODE ? (prevBefore as HTMLElement).tagName.toUpperCase() : '';
    const isPrevBeforeBlock =
      prevBeforeTag === 'BR' ||
      prevBeforeTag === 'UL' ||
      prevBeforeTag === 'OL' ||
      ((prevBeforeTag === 'DIV' || prevBeforeTag === 'P') &&
        ((prevBefore as HTMLElement).getAttribute('data-dir') === 'rtl' ||
          (prevBefore as HTMLElement).getAttribute('data-dir') === 'ltr'));
    if (!isPrevBeforeBlock) {
      root.removeChild(beforeList);
    }
  }

  // If followed immediately by a non-sentinel <br> and another line, drop that <br> to keep exact line count
  if (
    listEl.nextSibling &&
    listEl.nextSibling.nodeType === Node.ELEMENT_NODE &&
    (listEl.nextSibling as HTMLElement).tagName.toUpperCase() === 'BR' &&
    (listEl.nextSibling as HTMLElement).getAttribute('data-sentinel') !== 'true' &&
    listEl.nextSibling.nextSibling
  ) {
    const nextTag =
      listEl.nextSibling.nextSibling.nodeType === Node.ELEMENT_NODE
        ? (listEl.nextSibling.nextSibling as HTMLElement).tagName.toUpperCase()
        : '';
    if (nextTag !== 'BR') {
      root.removeChild(listEl.nextSibling);
    }
  }

  // Merge with adjacent same-type list if direction matches
  const targetDirAttr = listEl.getAttribute('data-dir') || '';
  const prevSib = listEl.previousSibling;
  if (
    prevSib &&
    prevSib.nodeType === Node.ELEMENT_NODE &&
    (prevSib as HTMLElement).tagName.toLowerCase() === listType &&
    ((prevSib as HTMLElement).getAttribute('data-dir') || '') === targetDirAttr
  ) {
    while (listEl.firstChild) prevSib.appendChild(listEl.firstChild);
    listEl.parentNode?.removeChild(listEl);
  } else {
    const nextSib = listEl.nextSibling;
    if (
      nextSib &&
      nextSib.nodeType === Node.ELEMENT_NODE &&
      (nextSib as HTMLElement).tagName.toLowerCase() === listType &&
      ((nextSib as HTMLElement).getAttribute('data-dir') || '') === targetDirAttr
    ) {
      while (nextSib.firstChild) listEl.appendChild(nextSib.firstChild);
      nextSib.parentNode?.removeChild(nextSib);
    }
  }

  const nextRange = document.createRange();
  if (afterTextNode) {
    nextRange.setStart(afterTextNode, 0);
  } else {
    nextRange.setStart(li, 0);
  }
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  return true;
}

export function tryAutoConvertDelimiter(root: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.isCollapsed || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  if (node.nodeType !== Node.TEXT_NODE || !root.contains(node)) return false;

  let p: Node | null = node.parentNode;
  while (p && p !== root) {
    if (matchesMarkTag(p, 'code')) return false;
    p = p.parentNode;
  }

  const text = node.textContent || '';
  const offset = range.startOffset;
  const before = text.slice(0, offset);
  const after = text.slice(offset);

  for (const { regex, mark } of AUTO_PATTERNS) {
    const m = before.match(regex);
    if (!m || m.index === undefined) continue;
    const inner = m[1];
    if (!inner || !inner.trim()) continue;

    if (mark === 'math' && (before.endsWith('$$') || before.slice(0, m.index).endsWith('$'))) {
      continue;
    }

    const prefixText = before.slice(0, m.index);
    const parent = node.parentNode;
    if (!parent) continue;

    let insertedNode: Node;
    if (mark === 'math') {
      const temp = document.createElement('span');
      temp.innerHTML = renderLatexToChipHtml(`$${inner}$`, false);
      insertedNode = temp.firstChild!;
    } else {
      const el = createMarkElement(mark);
      el.textContent = inner;
      insertedNode = el;
    }

    const prefixNode = prefixText ? document.createTextNode(prefixText) : null;
    const trailText = after || '\u200B';
    const trailNode = document.createTextNode(trailText);

    if (prefixNode) parent.insertBefore(prefixNode, node);
    parent.insertBefore(insertedNode, node);
    parent.insertBefore(trailNode, node);
    parent.removeChild(node);

    const nextRange = document.createRange();
    nextRange.setStart(trailNode, after ? 0 : 1);
    nextRange.collapse(true);
    sel.removeAllRanges();
    sel.addRange(nextRange);
    return true;
  }

  return false;
}
