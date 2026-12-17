import {
  createMarkElement,
  getHighlightColorConfig,
  HIGHLIGHT_COLORS,
  matchesMarkTag,
  renderLatexToChipHtml,
  RICH_MARK_CLASSES,
} from './richText';

// Fallback markers when focus is in a plain textarea
const MARKERS: Record<string, string> = {
  bold: '**',
  italic: '*',
  strike: '~~',
  code: '`',
  highlight: '==',
  underline: '__',
};

function findAncestorMark(node: Node | null, root: HTMLElement, mark: string): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE && matchesMarkTag(cur, mark)) {
      return cur as HTMLElement;
    }
    cur = cur.parentNode;
  }
  return null;
}

function unwrapNestedMark(container: Node, mark: string): void {
  const children = Array.from(container.childNodes);
  for (const child of children) {
    unwrapNestedMark(child, mark);
    if (child.nodeType === Node.ELEMENT_NODE && matchesMarkTag(child, mark)) {
      const parent = child.parentNode;
      if (parent) {
        while (child.firstChild) {
          parent.insertBefore(child.firstChild, child);
        }
        parent.removeChild(child);
      }
    }
  }
}

function hasMeaningfulContent(node: Node): boolean {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent || '').replace(/\u200B/g, '') !== '';
  }
  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    if (el.hasAttribute('data-latex') || el.tagName.toUpperCase() === 'IMG') return true;
  }
  for (const child of Array.from(node.childNodes)) {
    if (hasMeaningfulContent(child)) return true;
  }
  return false;
}

const INLINE_MARK_TAGS = new Set([
  'MARK',
  'CODE',
  'DEL',
  'S',
  'STRIKE',
  'U',
  'STRONG',
  'B',
  'EM',
  'I',
]);

export function isInlineMarkElement(node: Node | null | undefined): node is HTMLElement {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
  const el = node as HTMLElement;
  if (el.hasAttribute('data-latex')) return false;
  const tag = el.tagName.toUpperCase();
  if (INLINE_MARK_TAGS.has(tag)) return true;
  const dm = el.getAttribute('data-mark');
  return dm === 'highlight' || dm === 'code';
}

const INLINE_MARK_SELECTOR =
  'mark, code, del, s, strike, u, strong, b, em, i, [data-mark="highlight"], [data-mark="code"]';

function isSameMarkStyle(a: Node, b: Node, mark: string): boolean {
  if (!matchesMarkTag(a, mark) || !matchesMarkTag(b, mark)) return false;
  if (mark === 'highlight' || mark.startsWith('highlight:')) {
    const colorA = getHighlightColorConfig((a as HTMLElement).getAttribute('data-color')).id;
    const colorB = getHighlightColorConfig((b as HTMLElement).getAttribute('data-color')).id;
    return colorA === colorB;
  }
  return true;
}

function cloneMarkShell(el: HTMLElement): HTMLElement {
  return el.cloneNode(false) as HTMLElement;
}

type SplitSegment =
  | { kind: 'content'; nodes: Node[] }
  | { kind: 'break'; node: Node }
  | { kind: 'block'; node: HTMLElement };

function splitNodesByLineBreaks(nodes: Node[]): SplitSegment[] {
  const segments: SplitSegment[] = [];
  let cur: Node[] = [];

  const flush = () => {
    if (cur.length > 0) {
      segments.push({ kind: 'content', nodes: cur });
      cur = [];
    }
  };

  for (const child of nodes) {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toUpperCase();

      if (tag === 'BR') {
        flush();
        segments.push({ kind: 'break', node: el });
        continue;
      }

      const dirAttr = el.getAttribute('data-dir');
      if (
        tag === 'UL' ||
        tag === 'OL' ||
        tag === 'LI' ||
        ((tag === 'DIV' || tag === 'P') && (dirAttr === 'rtl' || dirAttr === 'ltr'))
      ) {
        flush();
        segments.push({ kind: 'block', node: el });
        continue;
      }

      if ((tag === 'DIV' || tag === 'P') && !el.hasAttribute('data-latex')) {
        flush();
        const innerSegs = splitNodesByLineBreaks(Array.from(el.childNodes));
        if (segments.length > 0 && segments[segments.length - 1].kind !== 'break') {
          segments.push({ kind: 'break', node: document.createElement('br') });
        }
        segments.push(...innerSegs);
        if (innerSegs.length > 0 && innerSegs[innerSegs.length - 1].kind !== 'break') {
          segments.push({ kind: 'break', node: document.createElement('br') });
        }
        continue;
      }

      if (!el.hasAttribute('data-latex') && el.querySelector('br, div, p, ul, ol, li')) {
        const innerSegs = splitNodesByLineBreaks(Array.from(el.childNodes));
        for (const seg of innerSegs) {
          if (seg.kind === 'break' || seg.kind === 'block') {
            flush();
            segments.push(seg);
          } else {
            const shell = el.cloneNode(false) as HTMLElement;
            const strayComments: Node[] = [];
            seg.nodes.forEach((n) => {
              if (n.nodeType === Node.COMMENT_NODE) strayComments.push(n);
              shell.appendChild(n);
            });
            if (hasMeaningfulContent(shell)) {
              cur.push(shell);
            } else {
              strayComments.forEach((c) => cur.push(c));
            }
          }
        }
        continue;
      }
    }

    cur.push(child);
  }

  flush();
  return segments;
}

function wrapFragmentPerLine(
  frag: DocumentFragment,
  mark: string
): { fragment: DocumentFragment; wrappedNodes: HTMLElement[] } {
  unwrapNestedMark(frag, mark);
  const segments = splitNodesByLineBreaks(Array.from(frag.childNodes));
  const out = document.createDocumentFragment();
  const wrappedNodes: HTMLElement[] = [];

  const wrapContainerChildren = (containerEl: HTMLElement) => {
    const innerFrag = document.createDocumentFragment();
    while (containerEl.firstChild) {
      innerFrag.appendChild(containerEl.firstChild);
    }
    const res = wrapFragmentPerLine(innerFrag, mark);
    containerEl.appendChild(res.fragment);
    if (
      (containerEl.tagName.toUpperCase() === 'LI' || isDirDiv(containerEl)) &&
      !hasMeaningfulContent(containerEl) &&
      !containerEl.querySelector('br')
    ) {
      containerEl.appendChild(document.createElement('br'));
    }
    wrappedNodes.push(...res.wrappedNodes);
  };

  for (const seg of segments) {
    if (seg.kind === 'break') {
      out.appendChild(seg.node);
      continue;
    }

    if (seg.kind === 'block') {
      const blockEl = seg.node;
      const blockTag = blockEl.tagName.toUpperCase();
      if (blockTag === 'UL' || blockTag === 'OL') {
        Array.from(blockEl.children).forEach((c) => {
          if (c.tagName.toUpperCase() === 'LI') {
            wrapContainerChildren(c as HTMLElement);
          }
        });
      } else {
        wrapContainerChildren(blockEl);
      }
      out.appendChild(blockEl);
      continue;
    }

    const probe = document.createDocumentFragment();
    seg.nodes.forEach((n) => probe.appendChild(n));
    if (hasMeaningfulContent(probe)) {
      const wrapper = createMarkElement(mark);
      wrapper.appendChild(probe);
      out.appendChild(wrapper);
      wrappedNodes.push(wrapper);
    } else {
      out.appendChild(probe);
    }
  }

  return { fragment: out, wrappedNodes };
}

function mergeAdjacentSameMark(node: HTMLElement, mark: string, mergePrev: boolean, mergeNext: boolean): void {
  if (mergePrev) {
    const prev = node.previousSibling;
    if (prev && isSameMarkStyle(prev, node, mark)) {
      while (prev.lastChild) {
        node.insertBefore(prev.lastChild, node.firstChild);
      }
      prev.parentNode?.removeChild(prev);
    }
  }
  if (mergeNext) {
    const next = node.nextSibling;
    if (next && isSameMarkStyle(next, node, mark)) {
      while (next.firstChild) {
        node.appendChild(next.firstChild);
      }
      next.parentNode?.removeChild(next);
    }
  }
}

function getSelectionMarkCoverage(
  range: Range,
  root: HTMLElement,
  mark: string,
  isHighlight: boolean
): { hasMeaningful: boolean; allCovered: boolean; colors: Set<string> } {
  let hasMeaningful = false;
  let allCovered = true;
  const colors = new Set<string>();

  const checkLeaf = (node: Node) => {
    hasMeaningful = true;
    const anc = findAncestorMark(node, root, mark);
    if (!anc) {
      allCovered = false;
    } else if (isHighlight) {
      colors.add(getHighlightColorConfig(anc.getAttribute('data-color')).id);
    }
  };

  if (range.commonAncestorContainer.nodeType === Node.TEXT_NODE) {
    const txt = range.commonAncestorContainer;
    const slice = (txt.textContent || '').slice(range.startOffset, range.endOffset).replace(/\u200B/g, '');
    if (slice !== '') {
      checkLeaf(txt);
    }
    return { hasMeaningful, allCovered, colors };
  }

  const walker = document.createTreeWalker(
    range.commonAncestorContainer,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT
  );

  let cur: Node | null = walker.nextNode();
  while (cur) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as HTMLElement;
      if (el.hasAttribute('data-latex')) {
        if (range.intersectsNode(el)) {
          checkLeaf(el);
        }
        cur = walker.nextSibling();
        continue;
      }
    } else if (cur.nodeType === Node.TEXT_NODE) {
      if (range.intersectsNode(cur)) {
        const len = cur.textContent?.length || 0;
        const s = cur === range.startContainer ? range.startOffset : 0;
        const e = cur === range.endContainer ? range.endOffset : len;
        const slice = (cur.textContent || '').slice(s, e).replace(/\u200B/g, '');
        if (slice !== '') {
          checkLeaf(cur);
        }
      }
    }
    cur = walker.nextNode();
  }

  return { hasMeaningful, allCovered, colors };
}

function selectNodeSpan(sel: Selection, first: Node | undefined, last: Node | undefined): void {
  if (!first || !last || !first.isConnected || !last.isConnected) return;
  const nextRange = document.createRange();
  nextRange.setStartBefore(first);
  nextRange.setEndAfter(last);
  sel.removeAllRanges();
  sel.addRange(nextRange);
}

function applyMarkToRichEditor(root: HTMLElement, mark: string): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  const isHighlight = mark === 'highlight' || mark.startsWith('highlight:');
  const requestedColor = isHighlight ? getHighlightColorConfig(mark.split(':')[1]).id : null;

  if (!range.collapsed) {
    let startAnc = findAncestorMark(range.startContainer, root, mark);
    let endAnc = findAncestorMark(range.endContainer, root, mark);
    if (startAnc && endAnc && startAnc !== endAnc) {
      if (startAnc.contains(endAnc)) endAnc = startAnc;
      else if (endAnc.contains(startAnc)) startAnc = endAnc;
    }

    const coverage = getSelectionMarkCoverage(range, root, mark, isHighlight);
    const shouldRemove =
      coverage.hasMeaningful &&
      coverage.allCovered &&
      !(isHighlight && requestedColor && Array.from(coverage.colors).some((c) => c !== requestedColor));

    if (startAnc && endAnc && startAnc === endAnc) {
      const parent = startAnc.parentNode;
      if (!parent) return;
      const refNode = startAnc.nextSibling;

      const afterRange = document.createRange();
      afterRange.setStart(range.endContainer, range.endOffset);
      afterRange.setEnd(startAnc, startAnc.childNodes.length);
      const afterFrag = afterRange.extractContents();

      const selectedFrag = range.extractContents();
      unwrapNestedMark(selectedFrag, mark);

      if (shouldRemove) {
        const insertedNodes = Array.from(selectedFrag.childNodes);
        parent.insertBefore(selectedFrag, refNode);

        if (hasMeaningfulContent(afterFrag)) {
          const afterEl = cloneMarkShell(startAnc);
          afterEl.appendChild(afterFrag);
          parent.insertBefore(afterEl, refNode);
        }
        if (!hasMeaningfulContent(startAnc)) {
          parent.removeChild(startAnc);
        }

        selectNodeSpan(sel, insertedNodes[0], insertedNodes[insertedNodes.length - 1]);
      } else {
        const { fragment, wrappedNodes } = wrapFragmentPerLine(selectedFrag, mark);
        parent.insertBefore(fragment, refNode);

        if (hasMeaningfulContent(afterFrag)) {
          const afterEl = cloneMarkShell(startAnc);
          afterEl.appendChild(afterFrag);
          parent.insertBefore(afterEl, refNode);
        }
        if (!hasMeaningfulContent(startAnc)) {
          parent.removeChild(startAnc);
        }

        if (wrappedNodes.length > 0) {
          const first = wrappedNodes[0];
          const last = wrappedNodes[wrappedNodes.length - 1];
          mergeAdjacentSameMark(first, mark, true, first === last);
          if (last !== first) mergeAdjacentSameMark(last, mark, false, true);
          selectNodeSpan(sel, first, last);
        }
      }
    } else {
      if (endAnc) {
        const afterRange = document.createRange();
        afterRange.setStart(range.endContainer, range.endOffset);
        afterRange.setEnd(endAnc, endAnc.childNodes.length);
        const afterFrag = afterRange.extractContents();
        if (hasMeaningfulContent(afterFrag) && endAnc.parentNode) {
          const afterEl = cloneMarkShell(endAnc);
          afterEl.appendChild(afterFrag);
          endAnc.parentNode.insertBefore(afterEl, endAnc.nextSibling);
        }
        range.setEndAfter(endAnc);
      }

      if (startAnc) {
        const beforeRange = document.createRange();
        beforeRange.setStart(startAnc, 0);
        beforeRange.setEnd(range.startContainer, range.startOffset);
        const beforeFrag = beforeRange.extractContents();
        if (hasMeaningfulContent(beforeFrag) && startAnc.parentNode) {
          const beforeEl = cloneMarkShell(startAnc);
          beforeEl.appendChild(beforeFrag);
          startAnc.parentNode.insertBefore(beforeEl, startAnc);
        }
        range.setStartBefore(startAnc);
      }

      const selectedFrag = range.extractContents();
      unwrapNestedMark(selectedFrag, mark);

      if (shouldRemove) {
        const insertedNodes = Array.from(selectedFrag.childNodes);
        range.insertNode(selectedFrag);
        selectNodeSpan(sel, insertedNodes[0], insertedNodes[insertedNodes.length - 1]);
      } else {
        const { fragment, wrappedNodes } = wrapFragmentPerLine(selectedFrag, mark);
        range.insertNode(fragment);

        if (wrappedNodes.length > 0) {
          const first = wrappedNodes[0];
          const last = wrappedNodes[wrappedNodes.length - 1];
          mergeAdjacentSameMark(first, mark, true, first === last);
          if (last !== first) mergeAdjacentSameMark(last, mark, false, true);
          selectNodeSpan(sel, first, last);
        }
      }
    }
  } else {
    // Collapsed caret
    const anc = findAncestorMark(range.startContainer, root, mark);
    if (anc) {
      const existingColor = isHighlight
        ? getHighlightColorConfig(anc.getAttribute('data-color')).id
        : null;

      if (isHighlight && requestedColor && existingColor !== requestedColor) {
        // Switch color of current mark element at caret
        const cfg = HIGHLIGHT_COLORS[requestedColor];
        anc.setAttribute('data-color', cfg.id);
        anc.className = cfg.className;
      } else {
        // Split out of current mark
        const afterRange = document.createRange();
        afterRange.setStart(range.startContainer, range.startOffset);
        afterRange.setEnd(anc, anc.childNodes.length);
        const afterFrag = afterRange.extractContents();

        const parent = anc.parentNode;
        if (!parent) return;

        const zwsp = document.createTextNode('\u200B');
        const refNode = anc.nextSibling;
        parent.insertBefore(zwsp, refNode);

        if (hasMeaningfulContent(afterFrag)) {
          const afterEl = isHighlight
            ? createMarkElement(`highlight:${existingColor || 'yellow'}`)
            : createMarkElement(mark);
          afterEl.appendChild(afterFrag);
          parent.insertBefore(afterEl, refNode);
        }

        if (!hasMeaningfulContent(anc)) {
          parent.removeChild(anc);
        }

        const nextRange = document.createRange();
        nextRange.setStart(zwsp, 1);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    } else {
      // Enter a new mark at caret
      const wrapper = createMarkElement(mark);
      const zwsp = document.createTextNode('\u200B');
      wrapper.appendChild(zwsp);
      range.insertNode(wrapper);

      const nextRange = document.createRange();
      nextRange.setStart(zwsp, 1);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
  }

  root.focus({ preventScroll: true });
  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
}

function findActiveRichRoot(): HTMLElement | null {
  const el = document.activeElement;
  if (el instanceof HTMLElement) {
    const root = el.closest('[data-rich-editor="true"]') as HTMLElement | null;
    if (root) return root;
  }
  const sel = window.getSelection();
  if (sel && sel.rangeCount > 0) {
    const node = sel.getRangeAt(0).commonAncestorContainer;
    const nodeEl = node.nodeType === Node.ELEMENT_NODE ? (node as HTMLElement) : node.parentElement;
    return (nodeEl?.closest('[data-rich-editor="true"]') as HTMLElement | null) || null;
  }
  return null;
}

export const applyInlineMath = (): boolean => {
  const richRoot = findActiveRichRoot();
  if (!richRoot) return false;

  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  if (range.collapsed || !richRoot.contains(range.commonAncestorContainer)) return false;

  let text = range.toString().trim();
  if (!text) return false;
  if (text.startsWith('$') && text.endsWith('$') && text.length > 2) {
    text = text.slice(1, -1).trim();
  }

  range.deleteContents();
  const temp = document.createElement('span');
  temp.innerHTML = renderLatexToChipHtml(`$${text}$`, false);
  const chip = temp.firstChild;
  if (!chip) return false;

  const zwsp = document.createTextNode('\u200B');
  range.insertNode(zwsp);
  range.insertNode(chip);

  const nextRange = document.createRange();
  nextRange.setStart(zwsp, 1);
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);

  richRoot.focus({ preventScroll: true });
  richRoot.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
  return true;
};

function createListContainer(listType: 'bullet' | 'ordered'): HTMLElement {
  const el = document.createElement(listType === 'bullet' ? 'ul' : 'ol');
  el.dir = 'auto';
  el.className = listType === 'bullet' ? RICH_MARK_CLASSES.bulletList : RICH_MARK_CLASSES.orderedList;
  return el;
}

function createListItem(): HTMLElement {
  const li = document.createElement('li');
  li.dir = 'auto';
  li.className = RICH_MARK_CLASSES.listItem;
  return li;
}

function isBrNode(node: Node | null | undefined): boolean {
  return Boolean(node && node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName.toUpperCase() === 'BR');
}

function isSentinelBr(node: Node | null | undefined): boolean {
  return isBrNode(node) && (node as HTMLElement).getAttribute('data-sentinel') === 'true';
}

function isListNode(node: Node | null | undefined): node is HTMLElement {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
  const tag = (node as HTMLElement).tagName.toUpperCase();
  return tag === 'UL' || tag === 'OL';
}

function findTopLevelChild(node: Node, root: HTMLElement): Node | null {
  let cur: Node | null = node;
  while (cur && cur !== root && cur.parentNode !== root) {
    cur = cur.parentNode;
  }
  return cur && cur.parentNode === root ? cur : null;
}

function findClosestLi(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur.nodeType === Node.ELEMENT_NODE && (cur as HTMLElement).tagName.toUpperCase() === 'LI') {
      return cur as HTMLElement;
    }
    cur = cur.parentNode;
  }
  return null;
}

function isDirDiv(node: Node | null | undefined): node is HTMLElement {
  if (!node || node.nodeType !== Node.ELEMENT_NODE) return false;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  const dir = el.getAttribute('data-dir');
  return (tag === 'DIV' || tag === 'P') && (dir === 'rtl' || dir === 'ltr');
}

function findClosestDirDiv(node: Node | null, root: HTMLElement): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (isDirDiv(cur)) return cur;
    cur = cur.parentNode;
  }
  return null;
}

function createDirDiv(dir: 'rtl' | 'ltr'): HTMLElement {
  const div = document.createElement('div');
  div.setAttribute('data-dir', dir);
  div.dir = dir;
  div.className = dir === 'ltr' ? 'text-left' : 'text-right';
  return div;
}

function setListDirection(listEl: HTMLElement, dir: 'rtl' | 'ltr' | null): void {
  listEl.classList.remove('text-left', 'text-right');
  if (dir) {
    listEl.setAttribute('data-dir', dir);
    listEl.dir = dir;
    listEl.classList.add(dir === 'ltr' ? 'text-left' : 'text-right');
  } else {
    listEl.removeAttribute('data-dir');
    listEl.dir = 'auto';
  }
  Array.from(listEl.children).forEach((c) => {
    if (c.tagName.toUpperCase() === 'LI') {
      (c as HTMLElement).dir = dir || 'auto';
    }
  });
}

function mergeAdjacentSameLists(listEl: HTMLElement): HTMLElement {
  const targetTag = listEl.tagName.toUpperCase();
  const targetDir = listEl.getAttribute('data-dir') || '';
  const prev = listEl.previousSibling;
  if (
    prev &&
    prev.nodeType === Node.ELEMENT_NODE &&
    (prev as HTMLElement).tagName.toUpperCase() === targetTag &&
    ((prev as HTMLElement).getAttribute('data-dir') || '') === targetDir
  ) {
    while (listEl.firstChild) {
      prev.appendChild(listEl.firstChild);
    }
    listEl.parentNode?.removeChild(listEl);
    listEl = prev as HTMLElement;
  }
  const next = listEl.nextSibling;
  if (
    next &&
    next.nodeType === Node.ELEMENT_NODE &&
    (next as HTMLElement).tagName.toUpperCase() === targetTag &&
    ((next as HTMLElement).getAttribute('data-dir') || '') === targetDir
  ) {
    while (next.firstChild) {
      listEl.appendChild(next.firstChild);
    }
    next.parentNode?.removeChild(next);
  }
  return listEl;
}

function isEmptyBlockLine(node: Node): boolean {
  if (node.nodeType !== Node.ELEMENT_NODE) return false;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag !== 'DIV' && tag !== 'P') return false;
  return (el.textContent || '').replace(/\u200B/g, '') === '' && !el.querySelector('[data-latex]');
}

function findContinuationOrderedList(listEl: HTMLElement): HTMLElement | null {
  const between: Node[] = [];
  let cur: Node | null = listEl.previousSibling;
  let prevOl: HTMLElement | null = null;

  while (cur) {
    if (cur.nodeType === Node.TEXT_NODE && (cur.textContent || '').replace(/\u200B/g, '') === '') {
      cur = cur.previousSibling;
      continue;
    }
    if (isSentinelBr(cur)) {
      cur = cur.previousSibling;
      continue;
    }
    if (isListNode(cur)) {
      if (cur.tagName.toUpperCase() === 'OL') {
        prevOl = cur as HTMLElement;
      }
      break;
    }
    if (isEmptyBlockLine(cur)) {
      return null;
    }
    between.unshift(cur);
    cur = cur.previousSibling;
  }

  if (!prevOl) return null;

  for (let i = 0; i < between.length; i++) {
    const node = between[i];
    if (isBrNode(node)) {
      const before = i > 0 ? between[i - 1] : null;
      const after = i < between.length - 1 ? between[i + 1] : null;
      const beforeIsInline = Boolean(before && !isBrNode(before) && !isDirDiv(before));
      const afterIsInline = Boolean(after && !isBrNode(after) && !isDirDiv(after));
      if (!beforeIsInline || !afterIsInline) {
        return null;
      }
    }
  }

  return prevOl;
}

function getOrderedListNextStart(ol: HTMLElement): number {
  const start = parseInt(ol.getAttribute('start') || '1', 10) || 1;
  const count = Array.from(ol.children).filter(
    (c) => c.tagName.toUpperCase() === 'LI'
  ).length;
  return start + count;
}

function applyListToRichEditor(root: HTMLElement, listType: 'bullet' | 'ordered'): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  const targetTag = listType === 'bullet' ? 'UL' : 'OL';

  // Empty editor -> insert a single list item and focus it
  if (
    root.childNodes.length === 0 ||
    (root.childNodes.length === 1 && isBrNode(root.firstChild))
  ) {
    root.innerHTML = '';
    const listEl = createListContainer(listType);
    const li = createListItem();
    li.appendChild(document.createElement('br'));
    listEl.appendChild(li);
    root.appendChild(listEl);

    const r = document.createRange();
    r.setStart(li, 0);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    root.focus({ preventScroll: true });
    root.dispatchEvent(new Event('input', { bubbles: true }));
    document.dispatchEvent(new Event('selectionchange'));
    return;
  }

  const startLi = findClosestLi(range.startContainer, root);
  const endLi = findClosestLi(range.endContainer, root);

  // Determine whether the entire selection lies inside existing <li> items of the target type
  const allLis = Array.from(root.querySelectorAll('li'));
  const touchedLis = range.collapsed
    ? startLi
      ? [startLi]
      : []
    : allLis.filter((li) => range.intersectsNode(li));

  const startTop =
    range.startContainer === root
      ? root.childNodes[Math.min(range.startOffset, Math.max(0, root.childNodes.length - 1))] || null
      : findTopLevelChild(range.startContainer, root);
  const endTop =
    range.endContainer === root
      ? root.childNodes[Math.min(Math.max(0, range.endOffset - 1), Math.max(0, root.childNodes.length - 1))] || null
      : findTopLevelChild(range.endContainer, root);

  // If selection touches ONLY <li> elements of the SAME target list type -> unwrap them back to normal lines
  const onlyListItemsTouched =
    touchedLis.length > 0 &&
    Boolean(startLi && endLi) &&
    isListNode(startTop) &&
    isListNode(endTop) &&
    touchedLis.every((li) => li.parentElement?.tagName.toUpperCase() === targetTag);

  if (onlyListItemsTouched) {
    const groupedByList = new Map<HTMLElement, HTMLElement[]>();
    for (const li of touchedLis) {
      const parentList = li.parentElement;
      if (!parentList) continue;
      const arr = groupedByList.get(parentList) || [];
      arr.push(li);
      groupedByList.set(parentList, arr);
    }

    const focusNodes: Node[] = [];

    groupedByList.forEach((selectedLis, listEl) => {
      const allChildren = Array.from(listEl.children).filter(
        (c): c is HTMLElement => c.tagName.toUpperCase() === 'LI'
      );
      const firstIdx = allChildren.indexOf(selectedLis[0]);
      const lastIdx = allChildren.indexOf(selectedLis[selectedLis.length - 1]);
      if (firstIdx === -1 || lastIdx === -1) return;

      const beforeLis = allChildren.slice(0, firstIdx);
      const middleLis = allChildren.slice(firstIdx, lastIdx + 1);
      const afterLis = allChildren.slice(lastIdx + 1);
      const origStart = parseInt(listEl.getAttribute('start') || '1', 10) || 1;
      const rawDir = listEl.getAttribute('data-dir');
      const validDir = rawDir === 'rtl' || rawDir === 'ltr' ? rawDir : null;

      const frag = document.createDocumentFragment();

      if (beforeLis.length > 0) {
        const prevList = createListContainer(listType);
        if (validDir) setListDirection(prevList, validDir);
        if (listType === 'ordered' && origStart > 1) {
          prevList.setAttribute('start', String(origStart));
        }
        beforeLis.forEach((li) => prevList.appendChild(li));
        frag.appendChild(prevList);
      } else if (
        listEl.previousSibling &&
        !isBrNode(listEl.previousSibling) &&
        !isListNode(listEl.previousSibling)
      ) {
        frag.appendChild(document.createElement('br'));
      }

      middleLis.forEach((li, idx) => {
        if (idx > 0) {
          frag.appendChild(document.createElement('br'));
        }
        // Strip trailing placeholder <br> in empty <li>
        const children = Array.from(li.childNodes);
        while (children.length > 0 && isBrNode(children[children.length - 1])) {
          children.pop();
        }
        if (children.length === 0) {
          const zwsp = document.createTextNode('\u200B');
          frag.appendChild(zwsp);
          focusNodes.push(zwsp);
        } else {
          children.forEach((c) => {
            frag.appendChild(c);
            focusNodes.push(c);
          });
        }
      });

      if (afterLis.length > 0) {
        const nextList = createListContainer(listType);
        if (validDir) setListDirection(nextList, validDir);
        if (listType === 'ordered') {
          const nextStart = origStart + lastIdx + 1;
          if (nextStart > 1) {
            nextList.setAttribute('start', String(nextStart));
          }
        }
        afterLis.forEach((li) => nextList.appendChild(li));
        frag.appendChild(nextList);
      } else if (
        listEl.nextSibling &&
        !isBrNode(listEl.nextSibling) &&
        !isListNode(listEl.nextSibling)
      ) {
        frag.appendChild(document.createElement('br'));
      } else if (!listEl.nextSibling && middleLis.length > 0) {
        // Ensure empty trailing line stays visible if unwrapped at very end
        const lastFocus = focusNodes[focusNodes.length - 1];
        if (lastFocus && lastFocus.nodeType === Node.TEXT_NODE && lastFocus.textContent === '\u200B') {
          const sentinel = document.createElement('br');
          sentinel.setAttribute('data-sentinel', 'true');
          frag.appendChild(sentinel);
        }
      }

      listEl.parentNode?.replaceChild(frag, listEl);
    });

    if (focusNodes.length > 0) {
      if (range.collapsed && focusNodes.length === 1 && focusNodes[0].textContent === '\u200B') {
        const r = document.createRange();
        r.setStart(focusNodes[0], 1);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
      } else {
        selectNodeSpan(sel, focusNodes[0], focusNodes[focusNodes.length - 1]);
      }
    }

    root.focus({ preventScroll: true });
    root.dispatchEvent(new Event('input', { bubbles: true }));
    document.dispatchEvent(new Event('selectionchange'));
    return;
  }

  // Otherwise convert touched lines / list items into target list type
  // First, if start or end is inside an <li> in a list with extra unselected <li>s before/after, split that list cleanly
  if (startLi && isListNode(startLi.parentElement)) {
    const parentList = startLi.parentElement;
    const isParentOl = parentList.tagName.toUpperCase() === 'OL';
    const origStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
    const rawDir = parentList.getAttribute('data-dir');
    const validDir = rawDir === 'rtl' || rawDir === 'ltr' ? rawDir : null;
    const lis = Array.from(parentList.children).filter((c): c is HTMLElement => c.tagName.toUpperCase() === 'LI');
    const idx = lis.indexOf(startLi);
    if (idx > 0) {
      const beforeList = createListContainer(isParentOl ? 'ordered' : 'bullet');
      if (validDir) setListDirection(beforeList, validDir);
      if (isParentOl && origStart > 1) beforeList.setAttribute('start', String(origStart));
      lis.slice(0, idx).forEach((li) => beforeList.appendChild(li));
      if (isParentOl) {
        parentList.setAttribute('start', String(origStart + idx));
      }
      parentList.parentNode?.insertBefore(beforeList, parentList);
    }
  }
  if (endLi && isListNode(endLi.parentElement)) {
    const parentList = endLi.parentElement;
    const isParentOl = parentList.tagName.toUpperCase() === 'OL';
    const curStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
    const rawDir = parentList.getAttribute('data-dir');
    const validDir = rawDir === 'rtl' || rawDir === 'ltr' ? rawDir : null;
    const lis = Array.from(parentList.children).filter((c): c is HTMLElement => c.tagName.toUpperCase() === 'LI');
    const idx = lis.indexOf(endLi);
    if (idx !== -1 && idx < lis.length - 1) {
      const afterList = createListContainer(isParentOl ? 'ordered' : 'bullet');
      if (validDir) setListDirection(afterList, validDir);
      if (isParentOl) {
        const afterStart = curStart + idx + 1;
        if (afterStart > 1) afterList.setAttribute('start', String(afterStart));
      }
      lis.slice(idx + 1).forEach((li) => afterList.appendChild(li));
      parentList.parentNode?.insertBefore(afterList, parentList.nextSibling);
    }
  }

  // Recompute top-level boundaries inside root
  const lineRange = document.createRange();

  if (range.startContainer === root) {
    const children = Array.from(root.childNodes);
    let idx = Math.min(range.startOffset, children.length);
    if (idx === children.length && idx > 0) idx -= 1;
    // If pointing at a BR or sentinel at end, handle empty line
    let startIdx = idx;
    if (children[startIdx] && !isBrNode(children[startIdx]) && !isListNode(children[startIdx]) && !isDirDiv(children[startIdx])) {
      while (startIdx > 0 && !isBrNode(children[startIdx - 1]) && !isListNode(children[startIdx - 1]) && !isDirDiv(children[startIdx - 1])) {
        startIdx -= 1;
      }
    }
    lineRange.setStart(root, startIdx);
  } else {
    const top = findTopLevelChild(range.startContainer, root);
    if (!top) return;
    if (isListNode(top) || isDirDiv(top)) {
      lineRange.setStartBefore(top);
    } else {
      let cur: Node = top;
      while (cur.previousSibling && !isBrNode(cur.previousSibling) && !isListNode(cur.previousSibling) && !isDirDiv(cur.previousSibling)) {
        cur = cur.previousSibling;
      }
      lineRange.setStartBefore(cur);
    }
  }

  if (range.endContainer === root) {
    const children = Array.from(root.childNodes);
    let idx = Math.max(0, Math.min(range.endOffset, children.length));
    if (idx > 0 && isSentinelBr(children[idx - 1])) idx -= 1;
    let endIdx = idx;
    while (
      endIdx < children.length &&
      !isBrNode(children[endIdx]) &&
      !isListNode(children[endIdx]) &&
      !isDirDiv(children[endIdx])
    ) {
      endIdx += 1;
    }
    if (endIdx === idx && endIdx < children.length && (isListNode(children[endIdx]) || isDirDiv(children[endIdx]))) {
      endIdx += 1;
    }
    lineRange.setEnd(
      root,
      lineRange.startContainer === root ? Math.max(endIdx, lineRange.startOffset) : endIdx
    );
  } else {
    const top = findTopLevelChild(range.endContainer, root);
    if (!top) return;
    if (isListNode(top) || isDirDiv(top)) {
      lineRange.setEndAfter(top);
    } else {
      let cur: Node = top;
      while (cur.nextSibling && !isBrNode(cur.nextSibling) && !isListNode(cur.nextSibling) && !isDirDiv(cur.nextSibling)) {
        cur = cur.nextSibling;
      }
      lineRange.setEndAfter(cur);
    }
  }

  const extracted = lineRange.extractContents();
  const lineGroups: Node[][] = [];
  let curGroup: Node[] = [];
  let detectedDir: 'rtl' | 'ltr' | null = null;

  const pushGroup = (nodes: Node[]) => {
    // Trim pure sentinel BRs
    const filtered = nodes.filter((n) => !isSentinelBr(n));
    if (filtered.length > 0) {
      lineGroups.push(filtered);
    }
  };

  for (const child of Array.from(extracted.childNodes)) {
    if (isBrNode(child)) {
      pushGroup(curGroup);
      curGroup = [];
      continue;
    }
    if (isDirDiv(child)) {
      if (curGroup.length > 0) {
        pushGroup(curGroup);
        curGroup = [];
      }
      const d = child.getAttribute('data-dir');
      if (!detectedDir && (d === 'rtl' || d === 'ltr')) detectedDir = d;
      const inner = Array.from(child.childNodes).filter((n) => !isBrNode(n));
      lineGroups.push(inner);
      continue;
    }
    if (isListNode(child)) {
      if (curGroup.length > 0) {
        pushGroup(curGroup);
        curGroup = [];
      }
      const d = child.getAttribute('data-dir');
      if (!detectedDir && (d === 'rtl' || d === 'ltr')) detectedDir = d;
      for (const li of Array.from(child.children)) {
        if (li.tagName.toUpperCase() === 'LI') {
          const liNodes = Array.from(li.childNodes).filter((n) => !isBrNode(n));
          lineGroups.push(liNodes);
        }
      }
      continue;
    }
    curGroup.push(child);
  }
  pushGroup(curGroup);

  if (lineGroups.length === 0) {
    lineGroups.push([]);
  }

  const listEl = createListContainer(listType);
  if (detectedDir) setListDirection(listEl, detectedDir);
  const createdLis: HTMLElement[] = [];
  for (const grp of lineGroups) {
    const li = createListItem();
    if (detectedDir) li.dir = detectedDir;
    grp.forEach((n) => li.appendChild(n));
    if (!hasMeaningfulContent(li)) {
      li.innerHTML = '';
      li.appendChild(document.createElement('br'));
    }
    listEl.appendChild(li);
    createdLis.push(li);
  }

  lineRange.insertNode(listEl);

  // Clean adjacent <br> around the newly inserted list so line counts stay exact
  const prevSib = listEl.previousSibling;
  if (
    prevSib &&
    isBrNode(prevSib) &&
    !isSentinelBr(prevSib) &&
    prevSib.previousSibling &&
    !isBrNode(prevSib.previousSibling) &&
    !isListNode(prevSib.previousSibling) &&
    !isDirDiv(prevSib.previousSibling)
  ) {
    prevSib.parentNode?.removeChild(prevSib);
  }

  const nextSib = listEl.nextSibling;
  if (nextSib && isBrNode(nextSib) && !isSentinelBr(nextSib) && !isSentinelBr(nextSib.nextSibling)) {
    nextSib.parentNode?.removeChild(nextSib);
  }

  const finalList = mergeAdjacentSameLists(listEl);

  if (listType === 'ordered' && finalList === listEl) {
    const prevOl = findContinuationOrderedList(finalList);
    if (prevOl) {
      const nextStart = getOrderedListNextStart(prevOl);
      if (nextStart > 1) {
        finalList.setAttribute('start', String(nextStart));
      }
    }
  }

  const firstLi = createdLis[0];
  const lastLi = createdLis[createdLis.length - 1];
  if (firstLi && lastLi && firstLi.isConnected && lastLi.isConnected) {
    const r = document.createRange();
    if (range.collapsed && firstLi === lastLi) {
      r.selectNodeContents(firstLi);
      r.collapse(false);
    } else {
      r.setStart(firstLi, 0);
      r.setEnd(lastLi, lastLi.childNodes.length);
    }
    sel.removeAllRanges();
    sel.addRange(r);
  }

  root.focus({ preventScroll: true });
  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
}

function applyDirectionToRichEditor(root: HTMLElement, targetDir: 'rtl' | 'ltr'): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;

  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return;

  // Empty editor -> start a directed line immediately
  if (
    root.childNodes.length === 0 ||
    (root.childNodes.length === 1 && isBrNode(root.firstChild))
  ) {
    root.innerHTML = '';
    const div = createDirDiv(targetDir);
    div.appendChild(document.createElement('br'));
    root.appendChild(div);

    const r = document.createRange();
    r.setStart(div, 0);
    r.collapse(true);
    sel.removeAllRanges();
    sel.addRange(r);
    root.focus({ preventScroll: true });
    root.dispatchEvent(new Event('input', { bubbles: true }));
    document.dispatchEvent(new Event('selectionchange'));
    return;
  }

  // Handle collapsed caret sitting directly on an empty line inside root
  if (range.collapsed && range.startContainer === root) {
    const children = Array.from(root.childNodes);
    const idx = Math.min(range.startOffset, children.length);
    const prev = idx > 0 ? children[idx - 1] : null;
    const at = children[idx] || null;
    const prevIsBoundary = !prev || isBrNode(prev) || isDirDiv(prev) || isListNode(prev);

    if (prevIsBoundary && (!at || isBrNode(at) || isDirDiv(at) || isListNode(at))) {
      const div = createDirDiv(targetDir);
      div.appendChild(document.createElement('br'));

      if (at && isBrNode(at)) {
        if (isSentinelBr(at)) {
          root.replaceChild(div, at);
          if (prev && isBrNode(prev) && !isSentinelBr(prev)) {
            root.removeChild(prev);
          }
        } else {
          root.replaceChild(div, at);
        }
      } else if (prev && isBrNode(prev) && !isSentinelBr(prev) && (at && (isDirDiv(at) || isListNode(at)))) {
        root.replaceChild(div, prev);
      } else {
        root.insertBefore(div, at);
      }

      const r = document.createRange();
      r.setStart(div, 0);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      root.focus({ preventScroll: true });
      root.dispatchEvent(new Event('input', { bubbles: true }));
      document.dispatchEvent(new Event('selectionchange'));
      return;
    }
  }

  const startLi = findClosestLi(range.startContainer, root);
  const endLi = findClosestLi(range.endContainer, root);
  const startDirDiv = findClosestDirDiv(range.startContainer, root);
  const endDirDiv = findClosestDirDiv(range.endContainer, root);

  // Split partial lists if selection starts/ends mid-list so unselected items keep their direction
  if (startLi && isListNode(startLi.parentElement)) {
    const parentList = startLi.parentElement;
    const isParentOl = parentList.tagName.toUpperCase() === 'OL';
    const origStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
    const prevDir = parentList.getAttribute('data-dir');
    const validPrevDir = prevDir === 'rtl' || prevDir === 'ltr' ? prevDir : null;
    const lis = Array.from(parentList.children).filter(
      (c): c is HTMLElement => c.tagName.toUpperCase() === 'LI'
    );
    const idx = lis.indexOf(startLi);
    if (idx > 0) {
      const beforeList = createListContainer(isParentOl ? 'ordered' : 'bullet');
      if (validPrevDir) setListDirection(beforeList, validPrevDir);
      if (isParentOl && origStart > 1) beforeList.setAttribute('start', String(origStart));
      lis.slice(0, idx).forEach((li) => beforeList.appendChild(li));
      if (isParentOl) parentList.setAttribute('start', String(origStart + idx));
      parentList.parentNode?.insertBefore(beforeList, parentList);
    }
  }
  if (endLi && isListNode(endLi.parentElement)) {
    const parentList = endLi.parentElement;
    const isParentOl = parentList.tagName.toUpperCase() === 'OL';
    const curStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
    const prevDir = parentList.getAttribute('data-dir');
    const validPrevDir = prevDir === 'rtl' || prevDir === 'ltr' ? prevDir : null;
    const lis = Array.from(parentList.children).filter(
      (c): c is HTMLElement => c.tagName.toUpperCase() === 'LI'
    );
    const idx = lis.indexOf(endLi);
    if (idx !== -1 && idx < lis.length - 1) {
      const afterList = createListContainer(isParentOl ? 'ordered' : 'bullet');
      if (validPrevDir) setListDirection(afterList, validPrevDir);
      if (isParentOl) {
        const afterStart = curStart + idx + 1;
        if (afterStart > 1) afterList.setAttribute('start', String(afterStart));
      }
      lis.slice(idx + 1).forEach((li) => afterList.appendChild(li));
      parentList.parentNode?.insertBefore(afterList, parentList.nextSibling);
    }
  }

  // If collapsed inside a dirDiv -> toggle or switch its direction in place without disturbing surrounding lines
  if (range.collapsed && startDirDiv && startDirDiv === endDirDiv) {
    const currentDir = startDirDiv.getAttribute('data-dir');
    if (currentDir === targetDir) {
      // Unwrap dirDiv back to a plain line
      const frag = document.createDocumentFragment();
      if (
        startDirDiv.previousSibling &&
        !isBrNode(startDirDiv.previousSibling) &&
        !isListNode(startDirDiv.previousSibling) &&
        !isDirDiv(startDirDiv.previousSibling)
      ) {
        frag.appendChild(document.createElement('br'));
      }
      const children = Array.from(startDirDiv.childNodes);
      while (children.length > 0 && isBrNode(children[children.length - 1])) {
        children.pop();
      }
      let focusNode: Node;
      let focusOffset = 0;
      if (children.length === 0) {
        const zwsp = document.createTextNode('\u200B');
        frag.appendChild(zwsp);
        focusNode = zwsp;
        focusOffset = 1;
      } else {
        children.forEach((c) => frag.appendChild(c));
        focusNode = children[children.length - 1];
        focusOffset =
          focusNode.nodeType === Node.TEXT_NODE
            ? focusNode.textContent?.length || 0
            : focusNode.childNodes.length;
      }
      if (
        startDirDiv.nextSibling &&
        !isBrNode(startDirDiv.nextSibling) &&
        !isListNode(startDirDiv.nextSibling) &&
        !isDirDiv(startDirDiv.nextSibling)
      ) {
        frag.appendChild(document.createElement('br'));
      } else if (!startDirDiv.nextSibling && children.length === 0) {
        const sentinel = document.createElement('br');
        sentinel.setAttribute('data-sentinel', 'true');
        frag.appendChild(sentinel);
      }
      startDirDiv.parentNode?.replaceChild(frag, startDirDiv);

      const r = document.createRange();
      if (focusNode.nodeType === Node.TEXT_NODE) {
        r.setStart(focusNode, focusOffset);
      } else {
        r.setStartAfter(focusNode);
      }
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
    } else {
      startDirDiv.setAttribute('data-dir', targetDir);
      startDirDiv.dir = targetDir;
      startDirDiv.className = targetDir === 'ltr' ? 'text-left' : 'text-right';
    }

    root.focus({ preventScroll: true });
    root.dispatchEvent(new Event('input', { bubbles: true }));
    document.dispatchEvent(new Event('selectionchange'));
    return;
  }

  // Compute top-level range across root covering all touched lines/lists/dirDivs
  const lineRange = document.createRange();
  const isBlockBoundary = (n: Node | null | undefined) =>
    isBrNode(n) || isListNode(n) || isDirDiv(n);

  if (range.startContainer === root) {
    const children = Array.from(root.childNodes);
    let idx = Math.min(range.startOffset, children.length);
    if (idx === children.length && idx > 0) idx -= 1;
    let startIdx = idx;
    if (children[startIdx] && !isBlockBoundary(children[startIdx])) {
      while (startIdx > 0 && !isBlockBoundary(children[startIdx - 1])) {
        startIdx -= 1;
      }
    }
    lineRange.setStart(root, startIdx);
  } else {
    const top = findTopLevelChild(range.startContainer, root);
    if (!top) return;
    if (isListNode(top) || isDirDiv(top)) {
      lineRange.setStartBefore(top);
    } else {
      let cur: Node = top;
      while (cur.previousSibling && !isBlockBoundary(cur.previousSibling)) {
        cur = cur.previousSibling;
      }
      lineRange.setStartBefore(cur);
    }
  }

  if (range.endContainer === root) {
    const children = Array.from(root.childNodes);
    let idx = Math.max(0, Math.min(range.endOffset, children.length));
    if (idx > 0 && isSentinelBr(children[idx - 1])) idx -= 1;
    let endIdx = idx;
    while (endIdx < children.length && !isBlockBoundary(children[endIdx])) {
      endIdx += 1;
    }
    if (endIdx === idx && endIdx < children.length && (isListNode(children[endIdx]) || isDirDiv(children[endIdx]))) {
      endIdx += 1;
    }
    lineRange.setEnd(
      root,
      lineRange.startContainer === root ? Math.max(endIdx, lineRange.startOffset) : endIdx
    );
  } else {
    const top = findTopLevelChild(range.endContainer, root);
    if (!top) return;
    if (isListNode(top) || isDirDiv(top)) {
      lineRange.setEndAfter(top);
    } else {
      let cur: Node = top;
      while (cur.nextSibling && !isBlockBoundary(cur.nextSibling)) {
        cur = cur.nextSibling;
      }
      lineRange.setEndAfter(cur);
    }
  }

  const prevBeforeRange =
    lineRange.startContainer === root && lineRange.startOffset > 0
      ? root.childNodes[lineRange.startOffset - 1]
      : null;
  const nextAfterRange =
    lineRange.endContainer === root && lineRange.endOffset < root.childNodes.length
      ? root.childNodes[lineRange.endOffset]
      : null;

  const extracted = lineRange.extractContents();
  type Unit =
    | { kind: 'line'; nodes: Node[]; dir?: 'rtl' | 'ltr' }
    | { kind: 'list'; el: HTMLElement; dir?: 'rtl' | 'ltr' };

  const units: Unit[] = [];
  let curNodes: Node[] = [];
  let sawInlineOrBreak = false;

  const flushCur = () => {
    const filtered = curNodes.filter((n) => !isSentinelBr(n));
    if (filtered.length > 0 || sawInlineOrBreak) {
      units.push({ kind: 'line', nodes: filtered });
    }
    curNodes = [];
    sawInlineOrBreak = false;
  };

  for (const child of Array.from(extracted.childNodes)) {
    if (isSentinelBr(child)) {
      if (curNodes.length > 0) flushCur();
      continue;
    }
    if (isBrNode(child)) {
      if (curNodes.length > 0 || units.length === 0 || units[units.length - 1].kind === 'line') {
        sawInlineOrBreak = true;
        flushCur();
      } else {
        // Blank line immediately following a dirDiv or list
        units.push({ kind: 'line', nodes: [] });
      }
      continue;
    }
    if (isDirDiv(child)) {
      if (curNodes.length > 0) flushCur();
      const d = child.getAttribute('data-dir') as 'rtl' | 'ltr';
      const innerNodes = Array.from(child.childNodes);
      while (innerNodes.length > 0 && isBrNode(innerNodes[innerNodes.length - 1])) {
        innerNodes.pop();
      }
      units.push({ kind: 'line', nodes: innerNodes, dir: d });
      continue;
    }
    if (isListNode(child)) {
      if (curNodes.length > 0) flushCur();
      const d = child.getAttribute('data-dir');
      units.push({
        kind: 'list',
        el: child,
        dir: d === 'rtl' || d === 'ltr' ? d : undefined,
      });
      continue;
    }
    curNodes.push(child);
    sawInlineOrBreak = true;
  }
  if (curNodes.length > 0 || units.length === 0) {
    flushCur();
  }

  const allAlreadyTarget = units.length > 0 && units.every((u) => u.dir === targetDir);
  const nextDir = allAlreadyTarget ? null : targetDir;

  const frag = document.createDocumentFragment();
  const focusNodes: Node[] = [];

  units.forEach((u, uIdx) => {
    const prevUnit = uIdx > 0 ? units[uIdx - 1] : null;
    if (u.kind === 'list') {
      setListDirection(u.el, nextDir);
      frag.appendChild(u.el);
      focusNodes.push(u.el);
      return;
    }

    if (nextDir) {
      const div = createDirDiv(nextDir);
      const meaningful = u.nodes.filter(
        (n) => n.nodeType !== Node.TEXT_NODE || (n.textContent || '').replace(/\u200B/g, '') !== ''
      );
      if (meaningful.length === 0) {
        div.appendChild(document.createElement('br'));
      } else {
        meaningful.forEach((n) => div.appendChild(n));
      }
      frag.appendChild(div);
      focusNodes.push(div);
    } else {
      // Unwrapped plain line
      const prevWasPlain = prevUnit
        ? prevUnit.kind === 'line'
        : Boolean(prevBeforeRange && !isBrNode(prevBeforeRange) && !isDirDiv(prevBeforeRange) && !isListNode(prevBeforeRange));
      if (prevWasPlain) {
        frag.appendChild(document.createElement('br'));
      }
      if (u.nodes.length === 0) {
        const zwsp = document.createTextNode('\u200B');
        frag.appendChild(zwsp);
        focusNodes.push(zwsp);
      } else {
        u.nodes.forEach((n) => {
          frag.appendChild(n);
          focusNodes.push(n);
        });
      }
    }
  });

  if (!nextDir) {
    const lastUnit = units[units.length - 1];
    if (
      lastUnit &&
      lastUnit.kind === 'line' &&
      nextAfterRange &&
      !isBrNode(nextAfterRange) &&
      !isDirDiv(nextAfterRange) &&
      !isListNode(nextAfterRange)
    ) {
      frag.appendChild(document.createElement('br'));
    } else if (
      lastUnit &&
      lastUnit.kind === 'line' &&
      lastUnit.nodes.length === 0 &&
      !nextAfterRange
    ) {
      const sentinel = document.createElement('br');
      sentinel.setAttribute('data-sentinel', 'true');
      frag.appendChild(sentinel);
    }
  }

  lineRange.insertNode(frag);

  // Merge any adjacent same-direction lists
  Array.from(root.querySelectorAll('ul, ol')).forEach((l) => {
    if (l.isConnected) mergeAdjacentSameLists(l as HTMLElement);
  });

  if (focusNodes.length > 0) {
    const first = focusNodes[0];
    const last = focusNodes[focusNodes.length - 1];
    if (range.collapsed && first === last && first.isConnected) {
      const r = document.createRange();
      r.selectNodeContents(first);
      r.collapse(false);
      sel.removeAllRanges();
      sel.addRange(r);
    } else if (first.isConnected && last.isConnected) {
      selectNodeSpan(sel, first, last);
    }
  }

  root.focus({ preventScroll: true });
  root.dispatchEvent(new Event('input', { bubbles: true }));
  document.dispatchEvent(new Event('selectionchange'));
}

function removeEmptyMarksInSubtree(container: Node): void {
  const rootEl = container instanceof Element || container instanceof DocumentFragment ? container : null;
  if (!rootEl) return;
  const marks = Array.from(rootEl.querySelectorAll(INLINE_MARK_SELECTOR)).reverse();
  for (const m of marks) {
    if (!isInlineMarkElement(m)) continue;
    if (!hasMeaningfulContent(m) && !m.querySelector('br, div, p, ul, ol, li')) {
      m.parentNode?.removeChild(m);
    }
  }
}

export function sanitizeInlineMarks(
  root: HTMLElement,
  options?: { removeEmptyAtCaret?: boolean }
): boolean {
  const removeEmptyAtCaret = Boolean(options?.removeEmptyAtCaret);
  const candidates = Array.from(root.querySelectorAll(INLINE_MARK_SELECTOR)).filter(
    (el): el is HTMLElement => isInlineMarkElement(el)
  );
  if (candidates.length === 0) return false;

  const sel = window.getSelection();
  const activeRange =
    sel && sel.rangeCount > 0 && root.contains(sel.getRangeAt(0).commonAncestorContainer)
      ? sel.getRangeAt(0)
      : null;

  const needsSplit = candidates.some((el) => Boolean(el.querySelector('br, div, p, ul, ol, li')));
  const hasEmpty = candidates.some((el) => !hasMeaningfulContent(el));
  if (!needsSplit && !hasEmpty) return false;

  let startComment: Comment | null = null;
  let endComment: Comment | null = null;
  let changed = false;

  const placeSelectionMarkers = () => {
    if (!activeRange || startComment || endComment) return;
    const isCollapsed = activeRange.collapsed;
    if (!isCollapsed) {
      const endR = document.createRange();
      endR.setStart(activeRange.endContainer, activeRange.endOffset);
      endR.collapse(true);
      endComment = document.createComment('__sel_end__');
      endR.insertNode(endComment);
    }
    const startR = document.createRange();
    startR.setStart(activeRange.startContainer, activeRange.startOffset);
    startR.collapse(true);
    startComment = document.createComment('__sel_start__');
    startR.insertNode(startComment);
  };

  // Pass 1: Split any inline mark element that spans line breaks or block elements
  if (needsSplit) {
    let guard = 0;
    while (guard < 64) {
      guard += 1;
      const badMark = Array.from(root.querySelectorAll(INLINE_MARK_SELECTOR)).find(
        (el): el is HTMLElement =>
          isInlineMarkElement(el) && Boolean(el.querySelector('br, div, p, ul, ol, li'))
      );
      if (!badMark || !badMark.parentNode) break;

      placeSelectionMarkers();
      const segs = splitNodesByLineBreaks(Array.from(badMark.childNodes));
      const frag = document.createDocumentFragment();
      for (const seg of segs) {
        if (seg.kind === 'break' || seg.kind === 'block') {
          frag.appendChild(seg.node);
        } else {
          const shell = cloneMarkShell(badMark);
          const comments: Comment[] = [];
          seg.nodes.forEach((n) => {
            if (n.nodeType === Node.COMMENT_NODE) {
              comments.push(n as Comment);
            } else {
              shell.appendChild(n);
            }
          });
          if (hasMeaningfulContent(shell)) {
            comments.forEach((c) => shell.appendChild(c));
            frag.appendChild(shell);
          } else {
            comments.forEach((c) => frag.appendChild(c));
          }
        }
      }
      badMark.parentNode.replaceChild(frag, badMark);
      changed = true;
    }
  }

  // Pass 2: Remove empty inline mark elements (inner-to-outer)
  const remainingMarks = Array.from(root.querySelectorAll(INLINE_MARK_SELECTOR))
    .filter((el): el is HTMLElement => isInlineMarkElement(el))
    .reverse();

  for (const markEl of remainingMarks) {
    if (!markEl.isConnected || !markEl.parentNode) continue;
    if (hasMeaningfulContent(markEl)) continue;

    // Keep an active ZWSP typing mark only if the collapsed caret is currently inside it
    const isActivePlaceholder =
      !removeEmptyAtCaret &&
      activeRange &&
      activeRange.collapsed &&
      ((startComment && markEl.contains(startComment)) ||
        (!startComment && markEl.contains(activeRange.startContainer))) &&
      (markEl.textContent || '').includes('\u200B');

    if (isActivePlaceholder) continue;

    placeSelectionMarkers();
    if (startComment && markEl.contains(startComment)) {
      markEl.parentNode.insertBefore(startComment, markEl);
    }
    if (endComment && markEl.contains(endComment)) {
      markEl.parentNode.insertBefore(endComment, markEl);
    }
    markEl.parentNode.removeChild(markEl);
    changed = true;
  }

  // Restore selection from temporary markers
  if (sel && (startComment || endComment)) {
    const nextRange = document.createRange();
    if (startComment && startComment.parentNode) {
      const p = startComment.parentNode;
      const idx = Array.prototype.indexOf.call(p.childNodes, startComment);
      p.removeChild(startComment);
      nextRange.setStart(p, Math.min(idx, p.childNodes.length));
    }
    if (endComment && endComment.parentNode) {
      const p = endComment.parentNode;
      const idx = Array.prototype.indexOf.call(p.childNodes, endComment);
      p.removeChild(endComment);
      nextRange.setEnd(p, Math.min(idx, p.childNodes.length));
    } else {
      nextRange.collapse(true);
    }
    sel.removeAllRanges();
    sel.addRange(nextRange);
  }

  return changed;
}

export function cleanupDetachedEmptyMarks(root: HTMLElement): boolean {
  const candidates = root.querySelectorAll(INLINE_MARK_SELECTOR);
  if (candidates.length === 0) return false;
  return sanitizeInlineMarks(root, { removeEmptyAtCaret: false });
}

export function unwrapListItemToPlainLine(
  li: HTMLElement,
  root: HTMLElement,
  sel: Selection
): void {
  const parentList = li.parentElement;
  if (!parentList || !root.contains(parentList)) return;

  const listTag = parentList.tagName.toLowerCase() === 'ol' ? 'ol' : 'ul';
  const listClass = parentList.className;
  const origStart = parseInt(parentList.getAttribute('start') || '1', 10) || 1;
  const parentDir = parentList.getAttribute('data-dir');
  const validDir = parentDir === 'rtl' || parentDir === 'ltr' ? parentDir : null;
  const allLis = Array.from(parentList.children).filter(
    (c): c is HTMLElement => c.tagName.toUpperCase() === 'LI'
  );
  const idx = allLis.indexOf(li);
  if (idx === -1) return;

  const beforeLis = allLis.slice(0, idx);
  const afterLis = allLis.slice(idx + 1);

  const frag = document.createDocumentFragment();

  if (beforeLis.length > 0) {
    const prevList = document.createElement(listTag);
    prevList.dir = validDir || 'auto';
    if (validDir) prevList.setAttribute('data-dir', validDir);
    if (listTag === 'ol' && origStart > 1) {
      prevList.setAttribute('start', String(origStart));
    }
    prevList.className = listClass;
    beforeLis.forEach((item) => prevList.appendChild(item));
    frag.appendChild(prevList);
  } else if (
    parentList.previousSibling &&
    !(
      parentList.previousSibling.nodeType === Node.ELEMENT_NODE &&
      ['BR', 'UL', 'OL'].includes((parentList.previousSibling as HTMLElement).tagName.toUpperCase())
    )
  ) {
    frag.appendChild(document.createElement('br'));
  }

  const liChildren = Array.from(li.childNodes);
  while (
    liChildren.length > 0 &&
    liChildren[liChildren.length - 1].nodeType === Node.ELEMENT_NODE &&
    (liChildren[liChildren.length - 1] as HTMLElement).tagName.toUpperCase() === 'BR'
  ) {
    liChildren.pop();
  }

  const liHasMeaningful = hasMeaningfulContent(li);

  let focusTarget: Node;
  let focusOffset = 0;

  if (!liHasMeaningful || liChildren.length === 0) {
    const zwsp = document.createTextNode('\u200B');
    frag.appendChild(zwsp);
    focusTarget = zwsp;
    focusOffset = 1;
  } else {
    liChildren.forEach((child) => frag.appendChild(child));
    focusTarget = liChildren[0];
    focusOffset = 0;
  }

  if (afterLis.length > 0) {
    frag.appendChild(document.createElement('br'));
    const nextList = document.createElement(listTag);
    nextList.dir = validDir || 'auto';
    if (validDir) nextList.setAttribute('data-dir', validDir);
    if (listTag === 'ol') {
      const nextStart = origStart + idx + 1;
      if (nextStart > 1) {
        nextList.setAttribute('start', String(nextStart));
      }
    }
    nextList.className = listClass;
    afterLis.forEach((item) => nextList.appendChild(item));
    frag.appendChild(nextList);
  } else if (parentList.nextSibling) {
    const nextSib = parentList.nextSibling;
    const isNextSentinel =
      nextSib.nodeType === Node.ELEMENT_NODE &&
      (nextSib as HTMLElement).getAttribute('data-sentinel') === 'true';
    if (!isNextSentinel) {
      frag.appendChild(document.createElement('br'));
    }
  } else if (!liHasMeaningful || liChildren.length === 0) {
    root.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());
    const sentinel = document.createElement('br');
    sentinel.setAttribute('data-sentinel', 'true');
    frag.appendChild(sentinel);
  }

  parentList.parentNode?.replaceChild(frag, parentList);

  const nextRange = document.createRange();
  if (focusTarget.nodeType === Node.TEXT_NODE) {
    nextRange.setStart(focusTarget, focusOffset);
  } else {
    nextRange.setStartBefore(focusTarget);
  }
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
}

function setCaretAtStartOfContent(node: Node, sel: Selection): void {
  let cur: Node = node;
  while (cur.nodeType === Node.ELEMENT_NODE && cur.firstChild && !(cur as HTMLElement).hasAttribute('data-latex')) {
    if ((cur.firstChild as HTMLElement).tagName?.toUpperCase() === 'BR') break;
    cur = cur.firstChild;
  }
  const r = document.createRange();
  if (cur.nodeType === Node.TEXT_NODE) {
    r.setStart(cur, 0);
  } else if (cur.nodeType === Node.ELEMENT_NODE && (cur as HTMLElement).hasAttribute('data-latex')) {
    r.setStartBefore(cur);
  } else {
    r.setStart(cur, 0);
  }
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}

export function insertLineBreakInRichEditor(root: HTMLElement, isShift = false): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return false;

  if (!range.collapsed) {
    range.deleteContents();
  }

  const activeLi = findClosestLi(range.startContainer, root);
  if (activeLi && !isShift) {
    if (!hasMeaningfulContent(activeLi)) {
      unwrapListItemToPlainLine(activeLi, root, sel);
      return true;
    }

    const afterRange = document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEnd(activeLi, activeLi.childNodes.length);
    const afterFrag = afterRange.extractContents();
    removeEmptyMarksInSubtree(afterFrag);
    removeEmptyMarksInSubtree(activeLi);

    const parentListDir = activeLi.parentElement?.getAttribute('data-dir');
    const newLi = document.createElement('li');
    newLi.dir = parentListDir === 'rtl' || parentListDir === 'ltr' ? parentListDir : 'auto';
    newLi.className = RICH_MARK_CLASSES.listItem;
    newLi.appendChild(afterFrag);

    const newHasContent = hasMeaningfulContent(newLi);
    if (!newHasContent) {
      newLi.innerHTML = '';
      newLi.appendChild(document.createElement('br'));
    }

    if (!hasMeaningfulContent(activeLi)) {
      activeLi.innerHTML = '';
      activeLi.appendChild(document.createElement('br'));
    }

    activeLi.parentNode?.insertBefore(newLi, activeLi.nextSibling);

    if (newHasContent) {
      setCaretAtStartOfContent(newLi, sel);
    } else {
      const nextRange = document.createRange();
      nextRange.setStart(newLi, 0);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
    return true;
  }

  const activeDirDiv = !activeLi ? findClosestDirDiv(range.startContainer, root) : null;
  if (activeDirDiv) {
    const lineDir = activeDirDiv.getAttribute('data-dir') as 'rtl' | 'ltr';
    const afterRange = document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEnd(activeDirDiv, activeDirDiv.childNodes.length);
    const afterFrag = afterRange.extractContents();
    removeEmptyMarksInSubtree(afterFrag);
    removeEmptyMarksInSubtree(activeDirDiv);

    const newDiv = createDirDiv(lineDir);
    newDiv.appendChild(afterFrag);

    const newHasContent = hasMeaningfulContent(newDiv);
    if (!newHasContent) {
      newDiv.innerHTML = '';
      newDiv.appendChild(document.createElement('br'));
    }

    if (!hasMeaningfulContent(activeDirDiv)) {
      activeDirDiv.innerHTML = '';
      activeDirDiv.appendChild(document.createElement('br'));
    }

    activeDirDiv.parentNode?.insertBefore(newDiv, activeDirDiv.nextSibling);

    if (newHasContent) {
      setCaretAtStartOfContent(newDiv, sel);
    } else {
      const nextRange = document.createRange();
      nextRange.setStart(newDiv, 0);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
    return true;
  }

  const container = activeLi || root;

  // Find outermost inline mark ancestor inside container so <br> is NEVER inserted inside a mark
  let outerMark: HTMLElement | null = null;
  let walk: Node | null = range.startContainer;
  while (walk && walk !== container) {
    if (isInlineMarkElement(walk)) {
      outerMark = walk;
    }
    walk = walk.parentNode;
  }

  const appendSentinelIfNeeded = (br: HTMLBRElement) => {
    container.querySelectorAll('br[data-sentinel="true"]').forEach((s) => s.remove());
    const tailRange = document.createRange();
    tailRange.setStartAfter(br);
    tailRange.setEnd(container, container.childNodes.length);
    const tailText = tailRange.toString().replace(/\u200B/g, '');
    const tailFrag = tailRange.cloneContents();
    const hasNonSentinelAfter =
      tailText.length > 0 ||
      Array.from(tailFrag.querySelectorAll('*')).some(
        (node) => !(node.tagName === 'BR' && node.getAttribute('data-sentinel') === 'true')
      );
    if (!hasNonSentinelAfter) {
      const sentinel = document.createElement('br');
      sentinel.setAttribute('data-sentinel', 'true');
      br.parentNode?.insertBefore(sentinel, br.nextSibling);
    }
  };

  if (outerMark && outerMark.parentNode) {
    const parent = outerMark.parentNode;
    const afterRange = document.createRange();
    afterRange.setStart(range.startContainer, range.startOffset);
    afterRange.setEnd(outerMark, outerMark.childNodes.length);
    const afterFrag = afterRange.extractContents();
    removeEmptyMarksInSubtree(afterFrag);
    removeEmptyMarksInSubtree(outerMark);

    const beforeHas = hasMeaningfulContent(outerMark);
    const afterHas = hasMeaningfulContent(afterFrag);
    const br = document.createElement('br');

    if (beforeHas && !afterHas) {
      // Caret was at the end of the mark: exit the mark onto the new line
      parent.insertBefore(br, outerMark.nextSibling);
      appendSentinelIfNeeded(br);
      const nextRange = document.createRange();
      nextRange.setStartAfter(br);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    } else if (!beforeHas && afterHas) {
      // Caret was at the start of the mark: insert line break before the mark without leaving an empty pill
      const firstAfter = afterFrag.firstChild;
      parent.insertBefore(br, outerMark);
      parent.insertBefore(afterFrag, outerMark);
      parent.removeChild(outerMark);
      if (firstAfter) {
        setCaretAtStartOfContent(firstAfter, sel);
      } else {
        const nextRange = document.createRange();
        nextRange.setStartAfter(br);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    } else if (beforeHas && afterHas) {
      // Caret was in the middle of the mark: split into two separate marks across <br>
      const firstAfter = afterFrag.firstChild;
      const insertRef = outerMark.nextSibling;
      parent.insertBefore(br, insertRef);
      parent.insertBefore(afterFrag, insertRef);
      if (firstAfter) {
        setCaretAtStartOfContent(firstAfter, sel);
      } else {
        const nextRange = document.createRange();
        nextRange.setStartAfter(br);
        nextRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(nextRange);
      }
    } else {
      // Mark was empty: remove it and insert a clean line break
      parent.insertBefore(br, outerMark);
      parent.removeChild(outerMark);
      appendSentinelIfNeeded(br);
      const nextRange = document.createRange();
      nextRange.setStartAfter(br);
      nextRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }

    return true;
  }

  // Standard <br> insertion outside inline marks
  const br = document.createElement('br');
  range.insertNode(br);
  appendSentinelIfNeeded(br);

  const nextRange = document.createRange();
  nextRange.setStartAfter(br);
  nextRange.collapse(true);
  sel.removeAllRanges();
  sel.addRange(nextRange);
  return true;
}

export const applyMark = (mark: string): { id: string; text: string } | null => {
  if (mark === 'math') {
    applyInlineMath();
    return null;
  }

  const richRoot = findActiveRichRoot();
  if (richRoot) {
    if (mark === 'bulletList') {
      applyListToRichEditor(richRoot, 'bullet');
      return null;
    }
    if (mark === 'orderedList') {
      applyListToRichEditor(richRoot, 'ordered');
      return null;
    }
    if (mark === 'dir:rtl' || mark === 'dir:ltr') {
      applyDirectionToRichEditor(richRoot, mark === 'dir:rtl' ? 'rtl' : 'ltr');
      return null;
    }
    applyMarkToRichEditor(richRoot, mark);
    return null;
  }

  const el = document.activeElement;
  if (!(el instanceof HTMLTextAreaElement)) return null;

  if (mark === 'bulletList' || mark === 'orderedList') {
    const { selectionStart: start, selectionEnd: end, value } = el;
    const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const rawLineEnd = value.indexOf('\n', end);
    const lineEnd = rawLineEnd === -1 ? value.length : rawLineEnd;
    const block = value.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    const converted = lines
      .map((line, i) => {
        const stripped = line.replace(/^([-*•]|\d+[\.\)])\s+/, '');
        return mark === 'bulletList' ? `- ${stripped}` : `${i + 1}. ${stripped}`;
      })
      .join('\n');
    const next = value.slice(0, lineStart) + converted + value.slice(lineEnd);
    requestAnimationFrame(() => {
      el.setSelectionRange(lineStart, lineStart + converted.length);
      el.focus();
    });
    return { id: el.dataset.blockId || '', text: next };
  }

  const baseMark = mark.startsWith('highlight:') ? 'highlight' : mark;
  const marker = MARKERS[baseMark];
  if (!marker) return null;

  const { selectionStart: start, selectionEnd: end, value } = el;
  const selected = value.slice(start, end);
  const wrapped = `${marker}${selected}${marker}`;
  const next = value.slice(0, start) + wrapped + value.slice(end);

  const caret = selected ? start + wrapped.length : start + marker.length;
  requestAnimationFrame(() => {
    el.setSelectionRange(caret, caret);
    el.focus();
  });

  return { id: el.dataset.blockId || '', text: next };
};
