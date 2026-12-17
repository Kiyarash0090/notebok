import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeftRight, GitFork, Minus, Plus, X } from 'lucide-react';
import { BranchConnectorStyle, BranchData, BranchNode } from '../../types';
import { createBranchNode } from '../../lib/blocks';
import { InlineText } from './InlineText';
import { RichInlineEditor } from '../editor/RichInlineEditor';

interface BranchDiagramProps {
  data: BranchData;
  editable?: boolean;
  active?: boolean;
  isPrint?: boolean;
  searchQuery?: string;
  onChange?: (next: BranchData) => void;
}

const getTreeLayoutSignature = (node: BranchNode): string => {
  const kids = node.children || [];
  return `${node.id}:${node.text.length}:${node.style || ''}:${node.hasLine ? 1 : 0}[${kids
    .map(getTreeLayoutSignature)
    .join(',')}]`;
};

interface BranchConnectorProps {
  parentRef: React.RefObject<HTMLDivElement | null>;
  stackRef: React.RefObject<HTMLDivElement | null>;
  childCount: number;
  style: BranchConnectorStyle;
  dir: 'rtl' | 'ltr';
  isPrint?: boolean;
  measureKey: string;
}

const BranchConnector: React.FC<BranchConnectorProps> = ({
  parentRef,
  stackRef,
  childCount,
  style,
  dir,
  isPrint = false,
  measureKey,
}) => {
  const [coords, setCoords] = useState<{ parentY: number; centers: number[] }>(() => ({
    parentY: 50,
    centers: Array.from({ length: childCount }, (_, i) => ((i + 0.5) / Math.max(1, childCount)) * 100),
  }));

  const measure = useCallback(() => {
    const stack = stackRef.current;
    if (!stack || childCount <= 0) return;
    const stackRect = stack.getBoundingClientRect();
    if (stackRect.height <= 0) return;

    const rows = Array.from(stack.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el.dataset.branchChild === 'true'
    );
    if (rows.length !== childCount) return;

    const nextCenters = rows.map((row) => {
      const r = row.getBoundingClientRect();
      const center = r.top + r.height / 2 - stackRect.top;
      return Math.max(0.5, Math.min(99.5, (center / stackRect.height) * 100));
    });

    let nextParentY =
      nextCenters.length === 1
        ? nextCenters[0]
        : (nextCenters[0] + nextCenters[nextCenters.length - 1]) / 2;

    if (parentRef.current) {
      const pr = parentRef.current.getBoundingClientRect();
      if (pr.height > 0) {
        const pCenter = pr.top + pr.height / 2 - stackRect.top;
        nextParentY = Math.max(0.5, Math.min(99.5, (pCenter / stackRect.height) * 100));
      }
    }

    setCoords((prev) => {
      if (
        Math.abs(prev.parentY - nextParentY) < 0.25 &&
        prev.centers.length === nextCenters.length &&
        prev.centers.every((v, idx) => Math.abs(v - nextCenters[idx]) < 0.25)
      ) {
        return prev;
      }
      return { parentY: nextParentY, centers: nextCenters };
    });
  }, [parentRef, stackRef, childCount]);

  useLayoutEffect(() => {
    measure();
    const stack = stackRef.current;
    if (!stack || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(stack);
    if (parentRef.current) ro.observe(parentRef.current);
    Array.from(stack.children).forEach((child) => ro.observe(child));
    return () => ro.disconnect();
  }, [measure, parentRef, stackRef, measureKey]);

  const strokeClass = isPrint
    ? 'text-[#334155]'
    : 'text-[#4A6D22]/85 dark:text-[#D0E8B2]/80';

  const fallbackCenters = Array.from(
    { length: childCount },
    (_, i) => ((i + 0.5) / Math.max(1, childCount)) * 100
  );
  const centers = coords.centers.length === childCount ? coords.centers : fallbackCenters;
  const parentY = coords.centers.length === childCount ? coords.parentY : 50;

  if (style === 'brace') {
    const cuspY = Math.max(18, Math.min(82, parentY));
    const topStemEnd = Math.max(12, cuspY - 10);
    const botStemStart = Math.min(88, cuspY + 10);
    const bracePath = `M 3 3 C 14 3, 15 9, 15 18 L 15 ${topStemEnd} C 15 ${cuspY - 3}, 19 ${cuspY}, 26 ${cuspY} C 19 ${cuspY}, 15 ${cuspY + 3}, 15 ${botStemStart} L 15 82 C 15 91, 14 97, 3 97`;
    return (
      <div className={`w-6 sm:w-7 shrink-0 self-stretch ${strokeClass}`} aria-hidden="true">
        <svg
          viewBox="0 0 28 100"
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible block"
        >
          <g transform={dir === 'ltr' ? 'translate(28, 0) scale(-1, 1)' : undefined}>
            <path
              d={bracePath}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        </svg>
      </div>
    );
  }

  const startX = dir === 'rtl' ? 40 : 0;
  const endX = dir === 'rtl' ? 0 : 40;

  return (
    <div className={`w-8 sm:w-11 shrink-0 self-stretch ${strokeClass}`} aria-hidden="true">
      <svg
        viewBox="0 0 40 100"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible block"
      >
        {centers.map((cy, idx) => (
          <line
            key={idx}
            x1={startX}
            y1={parentY}
            x2={endX}
            y2={cy}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
    </div>
  );
};

interface BranchNodeViewProps {
  node: BranchNode;
  dir: 'rtl' | 'ltr';
  depth: number;
  editable: boolean;
  isPrint: boolean;
  searchQuery?: string;
  onUpdateNode: (nextNode: BranchNode) => void;
  onAddSibling?: () => void;
  onDeleteSelf?: () => void;
}

const BranchNodeView: React.FC<BranchNodeViewProps> = ({
  node,
  dir,
  depth,
  editable,
  isPrint,
  searchQuery,
  onUpdateNode,
  onAddSibling,
  onDeleteSelf,
}) => {
  const parentRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const children = node.children || [];
  const hasChildren = children.length > 0;
  const style: BranchConnectorStyle = node.style || 'lines';

  const handleUpdateChild = (index: number, updatedChild: BranchNode) => {
    const nextChildren = children.map((c, i) => (i === index ? updatedChild : c));
    onUpdateNode({ ...node, children: nextChildren });
  };

  const handleAddChildToNode = () => {
    const newChild = createBranchNode('');
    onUpdateNode({
      ...node,
      style: node.style || 'lines',
      hasLine: false,
      children: [...children, newChild],
    });
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-branch-node-id="${newChild.id}"] [data-rich-editor="true"]`
      );
      el?.focus();
    }, 30);
  };

  const handleSplitLeaf = () => {
    if (depth >= 4) return;
    const c1 = createBranchNode('');
    const c2 = createBranchNode('');
    onUpdateNode({
      ...node,
      style: 'lines',
      hasLine: false,
      children: [c1, c2],
    });
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-branch-node-id="${c1.id}"] [data-rich-editor="true"]`
      );
      el?.focus();
    }, 30);
  };

  const handleInsertSiblingAfter = (index: number) => {
    const newSibling = createBranchNode('');
    const nextChildren = [...children];
    nextChildren.splice(index + 1, 0, newSibling);
    onUpdateNode({ ...node, children: nextChildren });
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(
        `[data-branch-node-id="${newSibling.id}"] [data-rich-editor="true"]`
      );
      el?.focus();
    }, 30);
  };

  const handleDeleteChild = (index: number) => {
    const nextChildren = children.filter((_, i) => i !== index);
    onUpdateNode({
      ...node,
      children: nextChildren.length > 0 ? nextChildren : undefined,
    });
  };

  const measureKey = getTreeLayoutSignature(node);

  const nodePill = (
    <div
      data-branch-node-id={node.id}
      className={`group/bnode relative inline-flex items-center gap-1 rounded-xl transition-colors ${
        editable
          ? depth === 0
            ? 'px-2.5 py-1 bg-[#EDF5E0]/75 dark:bg-[#232F1A]/85 border border-[#D0E8B2] dark:border-[#3D522C] shadow-2xs'
            : 'px-2 py-0.5 bg-white/80 dark:bg-[#1C1C17]/80 border border-[#E1E4D5]/90 dark:border-[#43493E]/80 hover:border-[#4A6D22]/50 dark:hover:border-[#D0E8B2]/45'
          : depth === 0
          ? `px-2.5 py-1 rounded-xl font-bold ${
              isPrint
                ? 'bg-[#F2F7EB] border border-[#C6DAA8] text-[#1A1C16]'
                : 'bg-[#EDF5E0]/70 dark:bg-[#232F1A]/80 border border-[#D0E8B2]/80 dark:border-[#3D522C] text-[#1A1C16] dark:text-[#E2E3DC]'
            }`
          : `px-1.5 py-0.5 ${isPrint ? 'text-[#1A1C16]' : 'text-[#1A1C16] dark:text-[#E2E3DC]'}`
      }`}
    >
      {editable ? (
        <RichInlineEditor
          singleLine
          value={node.text}
          placeholder={depth === 0 ? 'موضوع...' : 'شاخه...'}
          dir="auto"
          searchQuery={searchQuery}
          onChange={(nextText) => onUpdateNode({ ...node, text: nextText })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && depth > 0 && onAddSibling) {
              e.preventDefault();
              onAddSibling();
            } else if (e.key === 'Backspace' && node.text === '' && depth > 0 && onDeleteSelf) {
              e.preventDefault();
              onDeleteSelf();
            }
          }}
          className={`!w-auto min-w-[44px] sm:min-w-[54px] max-w-[200px] sm:max-w-[240px] text-xs sm:text-sm leading-snug ${
            depth === 0 ? 'font-bold text-[#1A1C16] dark:text-[#E2E3DC]' : 'font-medium text-[#24292F] dark:text-[#E2E3DC]'
          }`}
        />
      ) : node.text.trim() ? (
        <span className={`text-xs sm:text-sm leading-snug whitespace-pre-wrap ${depth === 0 ? 'font-bold' : 'font-medium'}`}>
          <InlineText text={node.text} isPrint={isPrint} highlightQuery={searchQuery} />
        </span>
      ) : !hasChildren && !node.hasLine ? (
        <span
          className={`inline-block w-10 sm:w-14 h-[1.5px] rounded-full ${
            isPrint ? 'bg-[#334155]' : 'bg-[#4A6D22]/75 dark:bg-[#D0E8B2]/75'
          }`}
        />
      ) : null}

      {editable && (
        <div
          className="hidden group-hover/bnode:flex group-focus-within/bnode:flex items-center gap-0.5 shrink-0"
        >
          {hasChildren ? (
            <>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onUpdateNode({ ...node, style: style === 'lines' ? 'brace' : 'lines' })}
                className="w-5 h-5 rounded-md hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10] text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center text-[10px] font-bold cursor-pointer"
                title={style === 'lines' ? 'تبدیل به آکولاد چندخطی' : 'تبدیل به خطوط شاخه‌ای'}
              >
                {style === 'lines' ? '}' : '╱╲'}
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleAddChildToNode}
                className="w-5 h-5 rounded-md hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10] text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center cursor-pointer"
                title="افزودن شاخه"
              >
                <Plus className="w-3 h-3" />
              </button>
            </>
          ) : (
            <>
              {depth < 4 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleSplitLeaf}
                  className="w-5 h-5 rounded-md hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10] text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center cursor-pointer"
                  title="افزودن زیرشاخه <"
                >
                  <GitFork className="w-3 h-3" />
                </button>
              )}
              {depth > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onUpdateNode({ ...node, hasLine: !node.hasLine })}
                  className={`w-5 h-5 rounded-md flex items-center justify-center cursor-pointer ${
                    node.hasLine
                      ? 'bg-[#D0E8B2] text-[#1A3700] dark:bg-[#324B10] dark:text-[#D0E8B2]'
                      : 'hover:bg-black/5 dark:hover:bg-white/10 text-[#8F9285]'
                  }`}
                  title={node.hasLine ? 'حذف خط ممتد ادامه' : 'افزودن خط ممتد ادامه ───'}
                >
                  <Minus className="w-3 h-3" />
                </button>
              )}
            </>
          )}
          {depth > 0 && onDeleteSelf && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onDeleteSelf}
              className="w-5 h-5 rounded-md hover:bg-[#FCEAE8] dark:hover:bg-[#3B2526] text-[#8F9285] hover:text-[#A64D3B] flex items-center justify-center cursor-pointer"
              title="حذف شاخه"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (!hasChildren) {
    return (
      <div className="inline-flex items-center gap-1.5" dir={dir}>
        {nodePill}
        {node.hasLine && (
          <span
            className={`inline-block w-14 sm:w-24 h-[1.5px] rounded-full shrink-0 ${
              isPrint ? 'bg-[#334155]' : 'bg-[#4A6D22]/80 dark:bg-[#D0E8B2]/75'
            }`}
          />
        )}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center" dir={dir}>
      <div ref={parentRef} className="shrink-0">{nodePill}</div>
      <div className="inline-flex items-stretch">
        <BranchConnector
          parentRef={parentRef}
          stackRef={stackRef}
          childCount={children.length}
          style={style}
          dir={dir}
          isPrint={isPrint}
          measureKey={measureKey}
        />
        <div ref={stackRef} className="flex flex-col justify-center gap-2 sm:gap-2.5 py-0.5">
          {children.map((child, idx) => (
            <div key={child.id} data-branch-child="true" className="flex items-center">
              <BranchNodeView
                node={child}
                dir={dir}
                depth={depth + 1}
                editable={editable}
                isPrint={isPrint}
                searchQuery={searchQuery}
                onUpdateNode={(updated) => handleUpdateChild(idx, updated)}
                onAddSibling={() => handleInsertSiblingAfter(idx)}
                onDeleteSelf={() => handleDeleteChild(idx)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const BranchDiagram: React.FC<BranchDiagramProps> = ({
  data,
  editable = false,
  active = false,
  isPrint = false,
  searchQuery,
  onChange,
}) => {
  const dir: 'rtl' | 'ltr' = data.dir === 'ltr' ? 'ltr' : 'rtl';
  const rootStyle: BranchConnectorStyle = data.root.style || 'lines';
  const rootChildren = data.root.children || [];

  const updateRoot = (nextRoot: BranchNode) => {
    onChange?.({ ...data, root: nextRoot });
  };

  return (
    <div
      className={`rounded-2xl border transition-colors ${
        isPrint
          ? 'bg-[#FAFAF6] border-[#CBD5E1] p-3'
          : editable
          ? `bg-[#F5F6EE]/70 dark:bg-[#1C1C17]/65 ${
              active
                ? 'border-[#D0E8B2] dark:border-[#3D522C]'
                : 'border-[#E1E4D5] dark:border-[#43493E]'
            } p-2.5 sm:p-3.5`
          : 'bg-[#F5F6EE]/65 dark:bg-[#1C1C17]/55 border-[#E1E4D5]/80 dark:border-[#43493E]/80 p-2.5 sm:p-3.5'
      }`}
    >
      {editable && (
        <div
          className={`flex flex-wrap items-center gap-1.5 pb-2 mb-2 border-b border-[#E1E4D5]/70 dark:border-[#43493E]/70 transition-opacity ${
            active
              ? 'opacity-100'
              : 'opacity-80 sm:opacity-65 sm:group-hover/block:opacity-100'
          }`}
          dir="rtl"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              updateRoot({
                ...data.root,
                style: rootStyle === 'lines' ? 'brace' : 'lines',
              })
            }
            className={`flex items-center gap-1 px-2 py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
              rootStyle === 'brace'
                ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                : 'bg-white dark:bg-[#23261F] text-[#3F4A35] dark:text-[#BCC2B2] border border-[#E1E4D5] dark:border-[#43493E] hover:bg-[#D0E8B2]/45'
            }`}
            title="تغییر بین شاخه‌بندی خطی و آکولاد چندخطی"
          >
            <span className="font-mono text-xs">{rootStyle === 'brace' ? '}' : '╱╲'}</span>
            <span>{rootStyle === 'brace' ? 'حالت آکولاد' : 'حالت شاخه‌ای'}</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const nextChild = createBranchNode('');
              updateRoot({
                ...data.root,
                children: [...rootChildren, nextChild],
              });
              setTimeout(() => {
                const el = document.querySelector<HTMLElement>(
                  `[data-branch-node-id="${nextChild.id}"] [data-rich-editor="true"]`
                );
                el?.focus();
              }, 30);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-[#23261F] hover:bg-[#D0E8B2]/60 dark:hover:bg-[#324B10] border border-[#E1E4D5] dark:border-[#43493E] text-[10px] font-bold text-[#4A6D22] dark:text-[#D0E8B2] transition-colors cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>افزودن شاخه</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange?.({ ...data, dir: dir === 'rtl' ? 'ltr' : 'rtl' })}
            className="flex items-center gap-1 px-2 py-1 rounded-xl bg-white dark:bg-[#23261F] hover:bg-black/5 dark:hover:bg-white/10 border border-[#E1E4D5] dark:border-[#43493E] text-[10px] font-bold text-[#5E6258] dark:text-[#8F9285] transition-colors cursor-pointer"
            title="تغییر جهت نمودار (راست‌به‌چپ / چپ‌به‌راست)"
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>{dir === 'rtl' ? 'راست به چپ' : 'چپ به راست'}</span>
          </button>
        </div>
      )}

      <div
        className={`overflow-x-auto py-1 flex ${dir === 'rtl' ? 'justify-start' : 'justify-start'}`}
        dir={dir}
      >
        <div className={editable ? 'pl-7' : ''}>
          <BranchNodeView
            node={data.root}
            dir={dir}
            depth={0}
            editable={editable}
            isPrint={isPrint}
            searchQuery={searchQuery}
            onUpdateNode={updateRoot}
          />
        </div>
      </div>
    </div>
  );
};
