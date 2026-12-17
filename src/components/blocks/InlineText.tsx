import React from 'react';
import { MathRenderer } from '../MathRenderer';
import {
  BULLET_LINE_RE,
  getHighlightColorConfig,
  LINE_DIR_RE,
  ORDERED_LINE_RE,
  RICH_MARK_CLASSES,
} from '../../lib/richText';

interface InlineTextProps {
  text: string;
  className?: string;
  isPrint?: boolean;
  highlightQuery?: string;
  renderMath?: boolean;
}

// Helper to highlight matching text search queries
function applySearchHighlight(node: React.ReactNode, query?: string, keyPrefix = 'hl'): React.ReactNode {
  if (!query || !query.trim() || node === null || node === undefined) return node;
  const q = query.trim();
  if (typeof node === 'string') {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = node.split(new RegExp(`(${escaped})`, 'gi'));
    if (parts.length <= 1) return node;
    return (
      <React.Fragment key={keyPrefix}>
        {parts.map((part, idx) =>
          part.toLowerCase() === q.toLowerCase() ? (
            <mark
              key={`${keyPrefix}-${idx}`}
              className="bg-[#D0E8B2] dark:bg-[#4A6D22] text-[#1A3700] dark:text-[#E2E3DC] font-extrabold px-1 py-0.5 rounded shadow-sm border border-[#4A6D22]/40"
            >
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </React.Fragment>
    );
  }
  return node;
}

// Code spans, inline/block math, environments, and HTML tags are atomic: emphasis markers inside them are literal.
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

const ATOMIC_PATTERN_NO_MATH =
  '(`[^`\\n]+`)|(<mark(?:\\s+data-color="[a-z]+")?>[\\s\\S]*?<\\/mark>)|(<code>[\\s\\S]*?<\\/code>)|(<u>[\\s\\S]*?<\\/u>)|(<del>[\\s\\S]*?<\\/del>)|(<s>[\\s\\S]*?<\\/s>)';

// Pair patterns: allow flexible content including trimmed whitespace
// Delimiters: ==highlight==, ***bold italic***, **bold**, ~~strike~~, __underline__
const PAIR1_PATTERN = '(\\*\\*\\*|\\*\\*|~~|__|==)([^\\n]+?)\\1';
const PAIR2_STAR_PATTERN = '(\\*)([^\\n*]+?)\\1';
const PAIR2_UNDER_PATTERN = '(_)([^\\n_]+?)\\1';

const PLACEHOLDER_SPLIT = /(\uE000\d+\uE001)/g;

type KeyedNode = (key: string) => React.ReactNode;

// Replaces each delimiter pair with a \uE000idx\uE001 token; the render closure
// builds the node lazily, so a placeholder inside later content stays resolvable.
const scanPairs = (
  text: string,
  pattern: string,
  render: (marker: string, inner: string) => KeyedNode,
  store: KeyedNode[]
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

const materialize = (text: string, store: KeyedNode[], kp: string, highlightQuery?: string): React.ReactNode[] =>
  text
    .split(PLACEHOLDER_SPLIT)
    .map((part, i) => {
      const ph = part.match(/^\uE000(\d+)\uE001$/);
      if (ph) return store[Number(ph[1])](`${kp}-n${i}`);
      return applySearchHighlight(part, highlightQuery, `${kp}-t${i}`);
    });

const renderEmphasis = (text: string, kp: string, isPrint = false, highlightQuery?: string): React.ReactNode[] => {
  const store: KeyedNode[] = [];
  let work = scanPairs(
    text,
    PAIR1_PATTERN,
    (marker, inner) => {
      if (marker === '~~') {
        return (key) => (
          <del
            key={key}
            className={`line-through ${isPrint ? 'text-[#64748B]' : 'text-[#8F9285] dark:text-[#A8AC9F]'} print:text-[#64748B]`}
            style={isPrint ? { color: '#64748B' } : undefined}
          >
            {renderEmphasis(inner, key, isPrint, highlightQuery)}
          </del>
        );
      }
      if (marker === '==') {
        if (!inner.replace(/\u200B/g, '')) return () => null;
        return (key) => (
          <mark
            key={key}
            className={`px-1 py-[1px] rounded-[4px] bg-[#FEF08A]/90 ${isPrint ? 'text-[#1A1C16] border border-[#FACC15]' : 'dark:bg-[#EAB308]/35 text-[#1A1C16] dark:text-[#FEF9C3]'} font-semibold [box-decoration-break:clone] print:bg-[#FEF08A] print:text-[#1A1C16] print:border print:border-[#FACC15]`}
            style={{
              backgroundColor: isPrint ? '#FEF08A' : undefined,
              color: isPrint ? '#1A1C16' : undefined,
              borderColor: isPrint ? '#FACC15' : undefined,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }}
            data-mark="highlight"
          >
            {renderEmphasis(inner, key, isPrint, highlightQuery)}
          </mark>
        );
      }
      if (marker === '__') {
        return (key) => (
          <u
            key={key}
            className={`underline underline-offset-2 ${isPrint ? 'text-[#1A1C16] decoration-[#4A6D22]' : 'decoration-[#4A6D22] dark:decoration-[#D0E8B2]'}`}
            style={isPrint ? { color: '#1A1C16' } : undefined}
          >
            {renderEmphasis(inner, key, isPrint, highlightQuery)}
          </u>
        );
      }
      if (marker === '***') {
        return (key) => (
          <em
            key={key}
            className={`italic font-bold ${isPrint ? 'text-[#0F172A]' : ''}`}
            style={isPrint ? { color: '#0F172A' } : undefined}
          >
            {renderEmphasis(inner, key, isPrint, highlightQuery)}
          </em>
        );
      }
      return (key) => (
        <strong
          key={key}
          className={`font-bold ${isPrint ? 'text-[#0F172A]' : 'text-[#1A1C16] dark:text-[#E2E3DC]'} print:text-[#0F172A]`}
          style={isPrint ? { color: '#0F172A' } : undefined}
        >
          {renderEmphasis(inner, key, isPrint, highlightQuery)}
        </strong>
      );
    },
    store
  );

  work = scanPairs(
    work,
    PAIR2_STAR_PATTERN,
    (_marker, inner) => (key) => (
      <em key={key} className="italic">
        {materialize(inner, store, key, highlightQuery)}
      </em>
    ),
    store
  );

  work = scanPairs(
    work,
    PAIR2_UNDER_PATTERN,
    (_marker, inner) => (key) => (
      <em key={key} className="italic">
        {materialize(inner, store, key, highlightQuery)}
      </em>
    ),
    store
  );

  return materialize(work, store, kp, highlightQuery);
};

// Renders markdown-ish emphasis + LaTeX math + code + highlights
export const InlineText: React.FC<InlineTextProps> = ({
  text,
  className,
  isPrint = false,
  highlightQuery,
  renderMath = true,
}) => {
  const parts = React.useMemo(() => {
    if (!text) return [];

    const renderLineContent = (line: string, lineIdx: number): React.ReactNode[] => {
      if (!line) return [];

      const trimmedLine = line.trim();
      const isPureDisplayBlock =
        (trimmedLine.startsWith('$$') && trimmedLine.endsWith('$$')) ||
        (trimmedLine.startsWith('\\[') && trimmedLine.endsWith('\\]')) ||
        (trimmedLine.startsWith('\\begin{') && trimmedLine.endsWith('}'));

      if (renderMath && isPureDisplayBlock) {
        return [<MathRenderer key={`math-line-${lineIdx}`} text={line} />];
      }

      const out: Array<{ key: string; node: React.ReactNode }> = [];
      const re = new RegExp(renderMath ? ATOMIC_PATTERN_MATH : ATOMIC_PATTERN_NO_MATH, 'g');
      let lastIndex = 0;
      let i = 0;
      let m: RegExpExecArray | null;

      while ((m = re.exec(line)) !== null) {
        if (m.index > lastIndex) {
          out.push(
            ...renderEmphasis(line.slice(lastIndex, m.index), `t${lineIdx}-${i}`, isPrint, highlightQuery).map((node, k) => ({
              key: `p${lineIdx}-${i}-${k}`,
              node,
            }))
          );
          i += 1;
        }

        const token = m[0];
        const tokenIdx = i++;

        const isMathToken =
          renderMath &&
          (token.startsWith('$') ||
            token.startsWith('\\') ||
            /^\d+[\.\,]?\d*\s*\\/.test(token));

        if (isMathToken) {
          const elKey = `m${lineIdx}-${tokenIdx}`;
          out.push({
            key: elKey,
            node: <MathRenderer key={elKey} text={token} inline={true} />,
          });
        } else if (token.startsWith('`')) {
          const elKey = `c${lineIdx}-${tokenIdx}`;
          const codeContent = token.slice(1, -1);
          out.push({
            key: elKey,
            node: (
              <code
                key={elKey}
                className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#475569] font-mono text-[0.88em] shadow-[0_1px_1px_rgba(0,0,0,0.03)] print:bg-[#F1F5F9] print:text-[#0F172A] print:border-[#CBD5E1]"
                style={{
                  backgroundColor: isPrint ? '#F1F5F9' : undefined,
                  color: isPrint ? '#0F172A' : undefined,
                  borderColor: isPrint ? '#CBD5E1' : undefined,
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
                data-mark="code"
              >
                {applySearchHighlight(codeContent, highlightQuery, `ic${lineIdx}-${tokenIdx}`)}
              </code>
            ),
          });
        } else if (/^<mark(?:\s+data-color="([a-z]+)")?>/i.test(token)) {
          const elKey = `hm${lineIdx}-${tokenIdx}`;
          const markMatch = token.match(/^<mark(?:\s+data-color="([a-z]+)")?>([\s\S]*?)<\/mark>$/i);
          const colorCfg = getHighlightColorConfig(markMatch?.[1]);
          const inner = markMatch?.[2] || '';
          if (inner.replace(/\u200B/g, '')) {
            out.push({
              key: elKey,
              node: (
                <mark
                  key={elKey}
                  className={
                    isPrint
                      ? 'px-1 py-0.5 rounded font-semibold border'
                      : colorCfg.className
                  }
                  style={{
                    backgroundColor: isPrint ? colorCfg.printBg : undefined,
                    color: isPrint ? colorCfg.printText : undefined,
                    borderColor: isPrint ? colorCfg.printBorder : undefined,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                  data-mark="highlight"
                  data-color={colorCfg.id}
                >
                  {renderEmphasis(inner, elKey, isPrint, highlightQuery)}
                </mark>
              ),
            });
          }
        } else if (token.startsWith('<code>')) {
          const elKey = `hc${lineIdx}-${tokenIdx}`;
          const inner = token.replace(/^<code>|<\/code>$/gi, '');
          out.push({
            key: elKey,
            node: (
              <code
                key={elKey}
                className="px-1.5 py-0.5 rounded-md bg-[#F1F5F9] dark:bg-[#1E293B] text-[#0F172A] dark:text-[#E2E8F0] border border-[#CBD5E1] dark:border-[#475569] font-mono text-[0.88em] print:bg-[#F1F5F9] print:text-[#0F172A] print:border-[#CBD5E1]"
                style={{
                  backgroundColor: isPrint ? '#F1F5F9' : undefined,
                  color: isPrint ? '#0F172A' : undefined,
                  borderColor: isPrint ? '#CBD5E1' : undefined,
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
                data-mark="code"
              >
                {applySearchHighlight(inner, highlightQuery, elKey)}
              </code>
            ),
          });
        } else if (token.startsWith('<u>')) {
          const elKey = `hu${lineIdx}-${tokenIdx}`;
          const inner = token.replace(/^<u>|<\/u>$/gi, '');
          out.push({
            key: elKey,
            node: (
              <u key={elKey} className="underline underline-offset-2">
                {applySearchHighlight(inner, highlightQuery, elKey)}
              </u>
            ),
          });
        } else if (token.startsWith('<del>') || token.startsWith('<s>')) {
          const elKey = `hd${lineIdx}-${tokenIdx}`;
          const inner = token.replace(/^<(del|s)>|<\/(del|s)>$/gi, '');
          out.push({
            key: elKey,
            node: (
              <del key={elKey} className="line-through text-[#8F9285] print:text-[#64748B]">
                {applySearchHighlight(inner, highlightQuery, elKey)}
              </del>
            ),
          });
        }

        lastIndex = re.lastIndex;
      }

      if (lastIndex < line.length) {
        out.push(
          ...renderEmphasis(line.slice(lastIndex), `t${lineIdx}-${i}`, isPrint, highlightQuery).map((node, k) => ({
            key: `p${lineIdx}-${i}-${k}`,
            node,
          }))
        );
      }

      return out.map((o) => o.node);
    };

    const lines = text.split('\n');
    type ListItemChunk = { lines: Array<{ content: string; lineIdx: number }> };
    type LineChunk =
      | { kind: 'line'; line: string; lineIdx: number }
      | { kind: 'dirLine'; dir: 'rtl' | 'ltr'; line: string; lineIdx: number }
      | { kind: 'ul'; dir?: 'rtl' | 'ltr'; items: ListItemChunk[] }
      | { kind: 'ol'; start: number; dir?: 'rtl' | 'ltr'; items: ListItemChunk[] };

    const chunks: LineChunk[] = [];
    lines.forEach((line, lineIdx) => {
      const dirMatch = line.match(LINE_DIR_RE);
      const lineDir = dirMatch ? (dirMatch[1].toLowerCase() as 'rtl' | 'ltr') : undefined;
      const innerLine = dirMatch ? dirMatch[2] : line;

      if (renderMath) {
        const bMatch = innerLine.match(BULLET_LINE_RE);
        if (bMatch) {
          const last = chunks[chunks.length - 1];
          if (last && last.kind === 'ul' && last.dir === lineDir)
            last.items.push({ lines: [{ content: bMatch[1], lineIdx }] });
          else chunks.push({ kind: 'ul', dir: lineDir, items: [{ lines: [{ content: bMatch[1], lineIdx }] }] });
          return;
        }
        const oMatch = innerLine.match(ORDERED_LINE_RE);
        if (oMatch) {
          const startNum = parseInt(oMatch[1], 10) || 1;
          const last = chunks[chunks.length - 1];
          if (last && last.kind === 'ol' && last.dir === lineDir)
            last.items.push({ lines: [{ content: oMatch[2], lineIdx }] });
          else
            chunks.push({
              kind: 'ol',
              start: startNum,
              dir: lineDir,
              items: [{ lines: [{ content: oMatch[2], lineIdx }] }],
            });
          return;
        }
        const contMatch = innerLine.match(/^ {2,}(.*)$/);
        if (contMatch) {
          const last = chunks[chunks.length - 1];
          if (last && (last.kind === 'ul' || last.kind === 'ol') && last.dir === lineDir && last.items.length > 0) {
            last.items[last.items.length - 1].lines.push({ content: contMatch[1], lineIdx });
            return;
          }
        }
      }
      if (lineDir) {
        chunks.push({ kind: 'dirLine', dir: lineDir, line: innerLine, lineIdx });
      } else {
        chunks.push({ kind: 'line', line, lineIdx });
      }
    });

    const result: React.ReactNode[] = [];
    chunks.forEach((chunk, cIdx) => {
      const prev = cIdx > 0 ? chunks[cIdx - 1] : null;
      if (chunk.kind === 'ul' || chunk.kind === 'ol') {
        if (prev && prev.kind === 'line' && prev.line === '') {
          result.push(<br key={`br-pre-${cIdx}`} />);
        }
        const ListTag = chunk.kind;
        const alignCls = chunk.dir === 'ltr' ? ' text-left' : chunk.dir === 'rtl' ? ' text-right' : '';
        const listCls =
          (chunk.kind === 'ul' ? RICH_MARK_CLASSES.bulletList : RICH_MARK_CLASSES.orderedList) + alignCls;
        const listDir = chunk.dir || 'auto';
        result.push(
          <ListTag
            key={`list-${cIdx}`}
            dir={listDir}
            start={chunk.kind === 'ol' && chunk.start > 1 ? chunk.start : undefined}
            className={listCls}
          >
            {chunk.items.map((item) => (
              <li key={`li-${item.lines[0].lineIdx}`} dir={listDir} className={RICH_MARK_CLASSES.listItem}>
                {item.lines.map((sub, sIdx) => (
                  <React.Fragment key={`sub-${sub.lineIdx}`}>
                    {sIdx > 0 && <br />}
                    {sub.content ? renderLineContent(sub.content, sub.lineIdx) : null}
                  </React.Fragment>
                ))}
              </li>
            ))}
          </ListTag>
        );
      } else if (chunk.kind === 'dirLine') {
        if (prev && prev.kind === 'line' && prev.line === '') {
          result.push(<br key={`br-pre-${cIdx}`} />);
        }
        result.push(
          <span
            key={`dir-${chunk.lineIdx}`}
            dir={chunk.dir}
            className={`block w-full ${chunk.dir === 'ltr' ? 'text-left' : 'text-right'}`}
          >
            {chunk.line ? renderLineContent(chunk.line, chunk.lineIdx) : '\u00A0'}
          </span>
        );
      } else {
        if (prev && prev.kind === 'line') {
          result.push(<br key={`br-${chunk.lineIdx}`} />);
        }
        if (chunk.line) {
          result.push(...renderLineContent(chunk.line, chunk.lineIdx));
        }
      }
    });

    return result;
  }, [text, isPrint, highlightQuery, renderMath]);

  return <span className={className}>{parts}</span>;
};

