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
    if (el.hasAttribute('data-latex') || el.tagName === 'BR') return true;
  }
  for (const child of Array.from(node.childNodes)) {
    if (hasMeaningfulContent(child)) return true;
  }
  return false;
}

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

type SplitSegment = { kind: 'content'; nodes: Node[] } | { kind: 'break'; node: Node };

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

      if (!el.hasAttribute('data-latex') && el.querySelector('br, div, p')) {
        const innerSegs = splitNodesByLineBreaks(Array.from(el.childNodes));
        for (const seg of innerSegs) {
          if (seg.kind === 'break') {
            flush();
            segments.push(seg);
          } else {
            const shell = el.cloneNode(false) as HTMLElement;
            seg.nodes.forEach((n) => shell.appendChild(n));
            if (hasMeaningfulContent(shell)) {
              cur.push(shell);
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

  for (const seg of segments) {
    if (seg.kind === 'break') {
      out.appendChild(seg.node);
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

function mergeAdjacentSameLists(listEl: HTMLElement): HTMLElement {
  const targetTag = listEl.tagName.toUpperCase();
  const prev = listEl.previousSibling;
  if (prev && prev.nodeType === Node.ELEMENT_NODE && (prev as HTMLElement).tagName.toUpperCase() === targetTag) {
    while (listEl.firstChild) {
      prev.appendChild(listEl.firstChild);
    }
    listEl.parentNode?.removeChild(listEl);
    listEl = prev as HTMLElement;
  }
  const next = listEl.nextSibling;
  if (next && next.nodeType === Node.ELEMENT_NODE && (next as HTMLElement).tagName.toUpperCase() === targetTag) {
    while (next.firstChild) {
      listEl.appendChild(next.firstChild);
    }
    next.parentNode?.removeChild(next);
  }
  return listEl;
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

      const frag = document.createDocumentFragment();

      if (beforeLis.length > 0) {
        const prevList = createListContainer(listType);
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
    const lis = Array.from(parentList.children).filter((c): c is HTMLElement => c.tagName.toUpperCase() === 'LI');
    const idx = lis.indexOf(startLi);
    if (idx > 0) {
      const beforeList = createListContainer(parentList.tagName.toUpperCase() === 'OL' ? 'ordered' : 'bullet');
      lis.slice(0, idx).forEach((li) => beforeList.appendChild(li));
      parentList.parentNode?.insertBefore(beforeList, parentList);
    }
  }
  if (endLi && isListNode(endLi.parentElement)) {
    const parentList = endLi.parentElement;
    const lis = Array.from(parentList.children).filter((c): c is HTMLElement => c.tagName.toUpperCase() === 'LI');
    const idx = lis.indexOf(endLi);
    if (idx !== -1 && idx < lis.length - 1) {
      const afterList = createListContainer(parentList.tagName.toUpperCase() === 'OL' ? 'ordered' : 'bullet');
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
    if (children[startIdx] && !isBrNode(children[startIdx]) && !isListNode(children[startIdx])) {
      while (startIdx > 0 && !isBrNode(children[startIdx - 1]) && !isListNode(children[startIdx - 1])) {
        startIdx -= 1;
      }
    }
    if (children[startIdx] && isBrNode(children[startIdx])) {
      lineRange.setStart(root, startIdx);
    } else {
      lineRange.setStart(root, startIdx);
    }
  } else {
    const top = findTopLevelChild(range.startContainer, root);
    if (!top) return;
    if (isListNode(top)) {
      lineRange.setStartBefore(top);
    } else {
      let cur: Node = top;
      while (cur.previousSibling && !isBrNode(cur.previousSibling) && !isListNode(cur.previousSibling)) {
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
      !isListNode(children[endIdx])
    ) {
      endIdx += 1;
    }
    if (endIdx === idx && endIdx < children.length && isListNode(children[endIdx])) {
      endIdx += 1;
    }
    lineRange.setEnd(
      root,
      lineRange.startContainer === root ? Math.max(endIdx, lineRange.startOffset) : endIdx
    );
  } else {
    const top = findTopLevelChild(range.endContainer, root);
    if (!top) return;
    if (isListNode(top)) {
      lineRange.setEndAfter(top);
    } else {
      let cur: Node = top;
      while (cur.nextSibling && !isBrNode(cur.nextSibling) && !isListNode(cur.nextSibling)) {
        cur = cur.nextSibling;
      }
      lineRange.setEndAfter(cur);
    }
  }

  const extracted = lineRange.extractContents();
  const lineGroups: Node[][] = [];
  let curGroup: Node[] = [];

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
    if (isListNode(child)) {
      if (curGroup.length > 0) {
        pushGroup(curGroup);
        curGroup = [];
      }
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
  const createdLis: HTMLElement[] = [];
  for (const grp of lineGroups) {
    const li = createListItem();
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
    !isListNode(prevSib.previousSibling)
  ) {
    prevSib.parentNode?.removeChild(prevSib);
  }

  const nextSib = listEl.nextSibling;
  if (nextSib && isBrNode(nextSib) && !isSentinelBr(nextSib) && !isSentinelBr(nextSib.nextSibling)) {
    nextSib.parentNode?.removeChild(nextSib);
  }

  mergeAdjacentSameLists(listEl);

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
