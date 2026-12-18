import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowBigUp,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  ClipboardPaste,
  CornerDownLeft,
  Delete,
  Globe,
  Keyboard,
  Pin,
  Search,
  Smile,
  Space,
  Trash2,
  X,
} from 'lucide-react';
import {
  NoteSymbol,
  QUICK_DEFAULT_SYMBOLS,
  SYMBOL_CATEGORIES,
} from '../../lib/symbols';
import { BranchPresetKind } from '../../lib/blocks';
import {
  ClipboardItem,
  EMOJI_CATEGORIES,
  EN_NUMBER_ROW,
  EN_ROWS,
  FA_NUMBER_ROW,
  FA_ROWS,
  getWordSuggestions,
  KeyboardMode,
  KeyDef,
  learnWord,
  loadClipboardHistory,
  NUM_ROWS_EN,
  NUM_ROWS_FA,
  pushClipboardText,
  saveClipboardHistory,
} from '../../lib/keyboardData';

const RECENT_STORAGE_KEY = 'notes-recent-symbols-v1';
const RECENT_EMOJI_STORAGE_KEY = 'nivra-recent-emojis-v1';
const KEYBOARD_MODE_KEY = 'nivra-keyboard-mode-v1';
const MAX_RECENT = 24;

interface BranchPresetItem {
  id: BranchPresetKind;
  label: string;
  keywords: string;
  renderIcon: () => React.ReactNode;
}

const BRANCH_DIAGRAM_PRESETS: BranchPresetItem[] = [
  {
    id: 'tree-nested',
    label: 'شاخه تو در تو',
    keywords: 'شاخه درخت نمودار زیرشاخه خطی nested tree fork',
    renderIcon: () => (
      <svg viewBox="0 0 46 28" className="w-10 h-6 shrink-0 text-[#4A6D22] dark:text-[#D0E8B2]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="33" y="11" width="10" height="6" rx="1.5" strokeWidth="1.3" />
        <path d="M 33 14 L 24 6 M 33 14 L 24 14 M 33 14 L 24 22" />
        <path d="M 22 6 L 13 3 M 22 6 L 13 9" />
        <path d="M 22 14 L 13 12 M 22 14 L 13 16" />
        <path d="M 22 22 L 5 22" />
      </svg>
    ),
  },
  {
    id: 'tree-3',
    label: 'شاخه ۳ تایی',
    keywords: 'شاخه درخت سه‌تایی 3 branch tree',
    renderIcon: () => (
      <svg viewBox="0 0 42 28" className="w-9 h-6 shrink-0 text-[#4A6D22] dark:text-[#D0E8B2]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="29" y="11" width="10" height="6" rx="1.5" strokeWidth="1.3" />
        <path d="M 29 14 L 17 5 M 29 14 L 17 14 M 29 14 L 17 23" />
        <path d="M 15 5 L 5 5 M 15 14 L 5 14 M 15 23 L 5 23" strokeOpacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'tree-2',
    label: 'شاخه ۲ تایی <',
    keywords: 'شاخه دوتایی زیرشاخه < 2 branch tree fork',
    renderIcon: () => (
      <svg viewBox="0 0 40 28" className="w-8 h-6 shrink-0 text-[#4A6D22] dark:text-[#D0E8B2]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="27" y="11" width="10" height="6" rx="1.5" strokeWidth="1.3" />
        <path d="M 27 14 L 14 7 M 27 14 L 14 21" />
        <path d="M 12 7 L 4 7 M 12 21 L 4 21" strokeOpacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'brace-3',
    label: 'آکولاد چندخطی }',
    keywords: 'آکولاد براکت دسته‌بندی چندخطی brace curly',
    renderIcon: () => (
      <svg viewBox="0 0 40 28" className="w-8 h-6 shrink-0 text-[#4A6D22] dark:text-[#D0E8B2]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="27" y="11" width="10" height="6" rx="1.5" strokeWidth="1.3" />
        <path d="M 17 4 C 21 4, 21 6, 21 9 L 21 12 C 21 13.5, 22.5 14, 25 14 C 22.5 14, 21 14.5, 21 16 L 21 19 C 21 22, 21 24, 17 24" />
        <path d="M 5 6 L 14 6 M 5 14 L 14 14 M 5 22 L 14 22" strokeOpacity="0.7" />
      </svg>
    ),
  },
  {
    id: 'brace-4',
    label: 'آکولاد ۴ خطی }',
    keywords: 'آکولاد ۴ خطی فهرست brace curly 4 lines',
    renderIcon: () => (
      <svg viewBox="0 0 40 28" className="w-8 h-6 shrink-0 text-[#4A6D22] dark:text-[#D0E8B2]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="27" y="11" width="10" height="6" rx="1.5" strokeWidth="1.3" />
        <path d="M 17 3 C 21 3, 21 5, 21 8 L 21 12 C 21 13.5, 22.5 14, 25 14 C 22.5 14, 21 14.5, 21 16 L 21 20 C 21 23, 21 25, 17 25" />
        <path d="M 5 5 L 14 5 M 5 11 L 14 11 M 5 17 L 14 17 M 5 23 L 14 23" strokeOpacity="0.7" />
      </svg>
    ),
  },
];

interface NoteSymbolKeyboardProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToSystemKeyboard?: () => void;
  onInsertSymbol: (symbol: NoteSymbol) => void;
  onInsertText?: (text: string) => void;
  onReplaceCurrentWord?: (length: number, replacement: string) => void;
  onMoveCaret?: (delta: -1 | 1) => void;
  getWordContext?: () => string;
  getWordPairContext?: () => { current: string; previous: string };
  onInsertBranchPreset?: (preset: BranchPresetKind) => void;
  onSpace: () => void;
  onNewline: () => void;
  onBackspace: () => void;
}

export const NoteSymbolKeyboard: React.FC<NoteSymbolKeyboardProps> = ({
  isOpen,
  onClose,
  onSwitchToSystemKeyboard,
  onInsertSymbol,
  onInsertText,
  onReplaceCurrentWord,
  onMoveCaret,
  getWordContext,
  getWordPairContext,
  onInsertBranchPreset,
  onSpace,
  onNewline,
  onBackspace,
}) => {
  const [mode, setMode] = useState<KeyboardMode>(() => {
    try {
      const saved = localStorage.getItem(KEYBOARD_MODE_KEY);
      if (
        saved === 'fa' ||
        saved === 'en' ||
        saved === 'num' ||
        saved === 'emoji' ||
        saved === 'clipboard' ||
        saved === 'symbols'
      ) {
        return saved;
      }
    } catch {
      /* ignore */
    }
    return 'fa';
  });

  const [lastTextLang, setLastTextLang] = useState<'fa' | 'en'>(() => (mode === 'en' ? 'en' : 'fa'));
  const [shiftState, setShiftState] = useState<'off' | 'once' | 'locked'>('off');
  const [numVariant, setNumVariant] = useState<'fa' | 'en'>('fa');
  const [wordPair, setWordPair] = useState<{ current: string; previous: string }>({ current: '', previous: '' });
  const [activeKeyPopup, setActiveKeyPopup] = useState<{
    id: string;
    label: string;
    variants?: string[];
    showVariants?: boolean;
  } | null>(null);

  // Emoji & Clipboard states
  const [emojiCatId, setEmojiCatId] = useState<string>('study');
  const [recentEmojis, setRecentEmojis] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_EMOJI_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string').slice(0, 24);
      }
    } catch {
      /* ignore */
    }
    return ['📝', '📌', '💡', '✅', '⚠️', '🔥', '⭐', '👍'];
  });
  const [clipboardItems, setClipboardItems] = useState<ClipboardItem[]>(() => loadClipboardHistory());
  const [clipboardError, setClipboardError] = useState<string | null>(null);

  // Symbols tab states
  const [activeTab, setActiveTab] = useState<string>('quick');
  const [search, setSearch] = useState('');
  const [previewSymbol, setPreviewSymbol] = useState<NoteSymbol | null>(null);
  const [recentChars, setRecentChars] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string').slice(0, MAX_RECENT);
      }
    } catch {
      /* ignore */
    }
    return [];
  });

  const lastShiftTapRef = useRef<number>(0);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);
  const backspaceTimerRef = useRef<number | null>(null);
  const backspaceIntervalRef = useRef<number | null>(null);
  const spaceSwipeStartXRef = useRef<number | null>(null);
  const spaceSwipeMovedRef = useRef(false);
  const [dragY, setDragY] = useState(0);
  const [isDraggingDown, setIsDraggingDown] = useState(false);
  const swipeStartYRef = useRef<number | null>(null);
  const swipeStartTimeRef = useRef<number>(0);

  const switchMode = useCallback((next: KeyboardMode) => {
    setMode(next);
    setShiftState('off');
    setActiveKeyPopup(null);
    setClipboardError(null);
    if (next === 'fa' || next === 'en') {
      setLastTextLang(next);
      setNumVariant(next);
    }
    try {
      localStorage.setItem(KEYBOARD_MODE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const pendingKeyRef = useRef<KeyDef | null>(null);
  const popupHideTimerRef = useRef<number | null>(null);

  const refreshWordContext = useCallback(() => {
    if (getWordPairContext) {
      setWordPair(getWordPairContext());
    } else if (getWordContext) {
      setWordPair({ current: getWordContext(), previous: '' });
    } else {
      setWordPair({ current: '', previous: '' });
    }
  }, [getWordContext, getWordPairContext]);

  // Listen to global copy/cut events so clipboard history stays fresh automatically
  useEffect(() => {
    const captureSelectionOrClipboard = () => {
      const selected = window.getSelection()?.toString()?.trim();
      if (selected) {
        setClipboardItems(pushClipboardText(selected));
        return;
      }
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
        const s = active.selectionStart ?? 0;
        const e = active.selectionEnd ?? 0;
        if (e > s) {
          const text = active.value.slice(s, e).trim();
          if (text) setClipboardItems(pushClipboardText(text));
        }
      }
    };
    document.addEventListener('copy', captureSelectionOrClipboard);
    document.addEventListener('cut', captureSelectionOrClipboard);
    return () => {
      document.removeEventListener('copy', captureSelectionOrClipboard);
      document.removeEventListener('cut', captureSelectionOrClipboard);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
      setActiveKeyPopup(null);
      setShiftState('off');
      setDragY(0);
      setIsDraggingDown(false);
      swipeStartYRef.current = null;
      return;
    }
    setClipboardItems(loadClipboardHistory());
    refreshWordContext();
    const onSelChange = () => refreshWordContext();
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [isOpen, refreshWordContext]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (popupHideTimerRef.current) window.clearTimeout(popupHideTimerRef.current);
      if (backspaceTimerRef.current) window.clearTimeout(backspaceTimerRef.current);
      if (backspaceIntervalRef.current) window.clearInterval(backspaceIntervalRef.current);
    };
  }, []);

  const dismissSearchIme = () => {
    const active = document.activeElement as HTMLElement | null;
    if (active && active.getAttribute('data-keyboard-search') === 'true') {
      active.blur();
      (navigator as unknown as { virtualKeyboard?: { hide?: () => void } }).virtualKeyboard?.hide?.();
    }
  };

  const emitText = useCallback(
    (text: string) => {
      dismissSearchIme();
      if (onInsertText) {
        onInsertText(text);
      } else {
        onInsertSymbol({ char: text, label: text });
      }
      refreshWordContext();
    },
    [onInsertText, onInsertSymbol, refreshWordContext]
  );

  const currentWord = wordPair.current;
  const previousWord = wordPair.previous;

  const suggestions = useMemo(() => {
    const effectiveLang: 'fa' | 'en' =
      currentWord && /^[a-zA-Z]/.test(currentWord)
        ? 'en'
        : currentWord && /[\u0600-\u06FF]/.test(currentWord)
          ? 'fa'
          : mode === 'en'
            ? 'en'
            : mode === 'fa'
              ? 'fa'
              : lastTextLang;
    return getWordSuggestions(currentWord, effectiveLang, 4, previousWord);
  }, [mode, lastTextLang, currentWord, previousWord]);

  const handleSelectSuggestion = (word: string) => {
    dismissSearchIme();
    learnWord(word);
    if (currentWord && onReplaceCurrentWord) {
      onReplaceCurrentWord(currentWord.length, word + ' ');
    } else {
      emitText(word + ' ');
    }
    refreshWordContext();
  };

  const handleKeyCommit = (key: KeyDef, forcedText?: string) => {
    const shifted = shiftState !== 'off';
    const text = forcedText ?? (shifted && key.shiftValue ? key.shiftValue : key.value);
    emitText(text);
    if (shiftState === 'once') {
      setShiftState('off');
    }
  };

  const handleShiftPress = () => {
    const now = Date.now();
    if (mode === 'en') {
      if (shiftState === 'once' && now - lastShiftTapRef.current < 320) {
        setShiftState('locked');
      } else if (shiftState === 'off') {
        setShiftState('once');
      } else {
        setShiftState('off');
      }
    } else {
      setShiftState((prev) => (prev === 'off' ? 'once' : 'off'));
    }
    lastShiftTapRef.current = now;
  };

  const startBackspaceRepeat = () => {
    dismissSearchIme();
    onBackspace();
    refreshWordContext();
    backspaceTimerRef.current = window.setTimeout(() => {
      backspaceIntervalRef.current = window.setInterval(() => {
        onBackspace();
        refreshWordContext();
      }, 65);
    }, 360);
  };

  const stopBackspaceRepeat = () => {
    if (backspaceTimerRef.current) {
      window.clearTimeout(backspaceTimerRef.current);
      backspaceTimerRef.current = null;
    }
    if (backspaceIntervalRef.current) {
      window.clearInterval(backspaceIntervalRef.current);
      backspaceIntervalRef.current = null;
    }
  };

  const handleSpaceAction = () => {
    dismissSearchIme();
    if (currentWord.trim().length >= 2) {
      learnWord(currentWord.trim());
    }
    onSpace();
    refreshWordContext();
  };

  const handleEnterAction = () => {
    dismissSearchIme();
    if (currentWord.trim().length >= 2) {
      learnWord(currentWord.trim());
    }
    onNewline();
    refreshWordContext();
  };

  const handleTapEmoji = (emoji: string) => {
    emitText(emoji);
    setRecentEmojis((prev) => {
      const next = [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 24);
      try {
        localStorage.setItem(RECENT_EMOJI_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handlePasteFromSystemClipboard = async () => {
    setClipboardError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setClipboardItems(pushClipboardText(text));
        emitText(text);
      } else {
        setClipboardError('کلیپ‌بورد سیستم خالی است');
      }
    } catch {
      setClipboardError('دسترسی خواندن کلیپ‌بورد سیستم مسدود است');
    }
  };

  const handleTogglePinClip = (id: string) => {
    setClipboardItems((prev) => {
      const next = prev
        .map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
        .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
      saveClipboardHistory(next);
      return next;
    });
  };

  const handleDeleteClip = (id: string) => {
    setClipboardItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveClipboardHistory(next);
      return next;
    });
  };

  const handleClearUnpinnedClips = () => {
    setClipboardItems((prev) => {
      const next = prev.filter((item) => item.pinned);
      saveClipboardHistory(next);
      return next;
    });
  };

  // Symbols catalog memoization
  const allSymbolsMap = useMemo(() => {
    const map = new Map<string, NoteSymbol>();
    for (const sym of QUICK_DEFAULT_SYMBOLS) {
      if (!map.has(sym.char)) map.set(sym.char, sym);
    }
    for (const cat of SYMBOL_CATEGORIES) {
      for (const sym of cat.items) {
        if (!map.has(sym.char)) map.set(sym.char, sym);
      }
    }
    return map;
  }, []);

  const allUniqueSymbols = useMemo(() => Array.from(allSymbolsMap.values()), [allSymbolsMap]);

  const quickSymbols = useMemo(() => {
    const list: NoteSymbol[] = [];
    const seen = new Set<string>();
    for (const ch of recentChars) {
      const sym = allSymbolsMap.get(ch);
      if (sym && !seen.has(sym.char)) {
        seen.add(sym.char);
        list.push(sym);
      }
    }
    for (const sym of QUICK_DEFAULT_SYMBOLS) {
      if (!seen.has(sym.char)) {
        seen.add(sym.char);
        list.push(sym);
      }
    }
    return list;
  }, [recentChars, allSymbolsMap]);

  const displayedSymbols = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return allUniqueSymbols.filter(
        (sym) =>
          sym.char.toLowerCase().includes(q) ||
          sym.label.toLowerCase().includes(q) ||
          (sym.keywords && sym.keywords.toLowerCase().includes(q)) ||
          (sym.latex && sym.latex.toLowerCase().includes(q))
      );
    }
    if (activeTab === 'quick') return quickSymbols;
    const cat = SYMBOL_CATEGORIES.find((c) => c.id === activeTab);
    return cat ? cat.items : quickSymbols;
  }, [search, activeTab, allUniqueSymbols, quickSymbols]);

  const displayedBranchPresets = useMemo(() => {
    if (!onInsertBranchPreset) return [];
    const q = search.trim().toLowerCase();
    if (q) {
      return BRANCH_DIAGRAM_PRESETS.filter(
        (p) => p.label.toLowerCase().includes(q) || p.keywords.toLowerCase().includes(q)
      );
    }
    if (activeTab === 'branches') return BRANCH_DIAGRAM_PRESETS;
    return [];
  }, [search, activeTab, onInsertBranchPreset]);

  const handleTapSymbol = (sym: NoteSymbol) => {
    dismissSearchIme();
    setPreviewSymbol(sym);
    setRecentChars((prev) => {
      const next = [sym.char, ...prev.filter((c) => c !== sym.char)].slice(0, MAX_RECENT);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    onInsertSymbol(sym);
  };

  if (!isOpen) return null;

  const isShifted = shiftState !== 'off';

  const renderKeyButton = (key: KeyDef, flexClass = 'flex-1') => {
    const display = isShifted && key.shiftLabel ? key.shiftLabel : key.label;
    const isPopupOpen = activeKeyPopup?.id === key.id;
    const hasVariants = Boolean(key.variants && key.variants.length > 0);

    return (
      <div key={key.id} className={`relative ${flexClass} min-w-0`}>
        {isPopupOpen && (
          <div
            className="absolute bottom-[calc(100%+4px)] left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 px-2.5 py-1.5 rounded-2xl bg-white/95 dark:bg-[#1E2219]/95 backdrop-blur-xl border border-white/75 dark:border-white/15 shadow-[0_10px_24px_rgba(0,0,0,0.22)] pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {activeKeyPopup.showVariants && key.variants ? (
              <>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleKeyCommit(key);
                    pendingKeyRef.current = null;
                    setActiveKeyPopup(null);
                  }}
                  className="min-w-[38px] h-10 px-2.5 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-[#4A6D22] hover:text-white text-base font-semibold text-[#1A1C16] dark:text-[#E2E3DC] flex items-center justify-center cursor-pointer"
                >
                  {display}
                </button>
                {key.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      handleKeyCommit(key, v);
                      pendingKeyRef.current = null;
                      setActiveKeyPopup(null);
                    }}
                    className="min-w-[38px] h-10 px-2.5 rounded-xl bg-[#D0E8B2]/55 dark:bg-[#324B10]/70 hover:bg-[#4A6D22] hover:text-white text-base font-semibold text-[#1A3700] dark:text-[#D0E8B2] flex items-center justify-center cursor-pointer"
                  >
                    {v}
                  </button>
                ))}
              </>
            ) : (
              <span className="min-w-[30px] h-8 flex items-center justify-center text-xl font-bold text-[#1A1C16] dark:text-[#E2E3DC]">
                {display}
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            if (popupHideTimerRef.current) {
              window.clearTimeout(popupHideTimerRef.current);
              popupHideTimerRef.current = null;
            }
            // Flush any previous overlapping multi-finger variant key immediately
            if (pendingKeyRef.current) {
              handleKeyCommit(pendingKeyRef.current);
              pendingKeyRef.current = null;
            }
            longPressTriggeredRef.current = false;

            if (!hasVariants) {
              // Zero-latency instant commit on touch down for fast typing
              handleKeyCommit(key);
              setActiveKeyPopup({ id: key.id, label: display, showVariants: false });
              popupHideTimerRef.current = window.setTimeout(() => {
                setActiveKeyPopup((prev) => (prev?.id === key.id ? null : prev));
              }, 70);
            } else {
              pendingKeyRef.current = key;
              setActiveKeyPopup({ id: key.id, label: display, variants: key.variants, showVariants: false });
              longPressTimerRef.current = window.setTimeout(() => {
                longPressTriggeredRef.current = true;
                pendingKeyRef.current = null;
                setActiveKeyPopup({
                  id: key.id,
                  label: display,
                  variants: key.variants,
                  showVariants: true,
                });
              }, 280);
            }
          }}
          onPointerUp={() => {
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            if (hasVariants && !longPressTriggeredRef.current && pendingKeyRef.current?.id === key.id) {
              handleKeyCommit(key);
              pendingKeyRef.current = null;
              setActiveKeyPopup(null);
            } else if (!hasVariants) {
              setActiveKeyPopup((prev) => (prev?.id === key.id ? null : prev));
            }
          }}
          onPointerLeave={() => {
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            if (hasVariants && !longPressTriggeredRef.current && pendingKeyRef.current?.id === key.id) {
              handleKeyCommit(key);
              pendingKeyRef.current = null;
              setActiveKeyPopup(null);
            }
          }}
          onPointerCancel={() => {
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            pendingKeyRef.current = null;
            setActiveKeyPopup(null);
          }}
          className="relative w-full h-12 sm:h-[50px] rounded-xl bg-white/85 dark:bg-white/[0.09] hover:bg-white dark:hover:bg-white/[0.16] active:bg-[#D0E8B2]/80 dark:active:bg-[#324B10]/90 border border-black/[0.06] dark:border-white/[0.09] shadow-[0_1.5px_0_rgba(0,0,0,0.09),inset_0_1px_0_rgba(255,255,255,0.72)] dark:shadow-[0_1.5px_0_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.07)] text-[#1A1C16] dark:text-[#ECEEE7] text-[17px] sm:text-lg font-medium flex items-center justify-center active:scale-[0.96] active:translate-y-[1px] touch-manipulation cursor-pointer select-none"
        >
          <span>{display}</span>
          {hasVariants && (
            <span className="absolute top-1 right-1.5 text-[8px] leading-none text-[#8F9285]/70 pointer-events-none">
              •
            </span>
          )}
        </button>
      </div>
    );
  };

  const renderNumberRow = (keys: KeyDef[]) => (
    <div className="flex items-center gap-[3px] sm:gap-1.5" dir="ltr">
      {keys.map((key) => {
        const display = isShifted && key.shiftLabel ? key.shiftLabel : key.label;
        return (
          <button
            key={key.id}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              handleKeyCommit(key);
            }}
            className="flex-1 h-9 sm:h-10 rounded-lg bg-white/58 dark:bg-white/[0.06] hover:bg-white/90 dark:hover:bg-white/[0.13] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.05] dark:border-white/[0.07] text-[#3F4A35] dark:text-[#C8CEBE] text-sm font-medium tabular-nums flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer"
          >
            {display}
          </button>
        );
      })}
    </div>
  );

  const activeRows = mode === 'fa' ? FA_ROWS : mode === 'en' ? EN_ROWS : numVariant === 'fa' ? NUM_ROWS_FA : NUM_ROWS_EN;

  return (
    <div
      data-symbol-keyboard="true"
      data-toolbar="symbol-keyboard"
      dir="rtl"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
        if (activeKeyPopup?.showVariants) {
          setActiveKeyPopup(null);
        }
      }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
      style={
        dragY > 0
          ? {
              transform: `translateY(${dragY}px)`,
              opacity: Math.max(0.35, 1 - dragY / 260),
              transition: isDraggingDown ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease',
            }
          : isDraggingDown
            ? undefined
            : { transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)' }
      }
      className="shrink-0 z-40 border-t border-white/65 dark:border-white/10 bg-white/75 dark:bg-[#131610]/80 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_-18px_46px_-14px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.68)] dark:shadow-[0_-18px_46px_-14px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.08)] select-none anim-fade-in"
    >
      <div className="max-w-3xl mx-auto px-1.5 sm:px-3 pt-1 pb-[max(0.6rem,env(safe-area-inset-bottom))] space-y-1.5">
        {/* Top Swipe-Down Zone (Glass Grabber + Prediction Bar + Mode Bar) */}
        <div
          className="space-y-1.5 touch-pan-x"
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).tagName === 'INPUT') return;
            swipeStartYRef.current = e.clientY;
            swipeStartTimeRef.current = Date.now();
            setIsDraggingDown(true);
          }}
          onPointerMove={(e) => {
            if (swipeStartYRef.current === null) return;
            const dy = e.clientY - swipeStartYRef.current;
            if (dy > 8) {
              setDragY(Math.min(220, dy - 8));
            } else {
              setDragY(0);
            }
          }}
          onPointerUp={(e) => {
            if (swipeStartYRef.current === null) return;
            const dy = e.clientY - swipeStartYRef.current;
            const elapsed = Math.max(1, Date.now() - swipeStartTimeRef.current);
            const velocity = dy / elapsed;
            swipeStartYRef.current = null;
            setIsDraggingDown(false);
            if (dy > 46 || (dy > 22 && velocity > 0.35)) {
              setDragY(0);
              onClose();
            } else {
              setDragY(0);
            }
          }}
          onPointerCancel={() => {
            swipeStartYRef.current = null;
            setIsDraggingDown(false);
            setDragY(0);
          }}
        >
          {/* Minimal Glass Grabber Pill */}
          <div
            className="w-full flex items-center justify-center py-1 cursor-grab active:cursor-grabbing touch-none"
            title="برای بستن به پایین بکشید"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
          </div>

          {/* Top Word Prediction / Guessing Bar (Always prominent at the very top in FA / EN modes) */}
          {(mode === 'fa' || mode === 'en') && (
            <div
              dir={mode === 'fa' ? 'rtl' : 'ltr'}
              className="flex items-center h-10 rounded-xl bg-white/60 dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-none divide-x divide-x-reverse divide-black/[0.07] dark:divide-white/[0.08] overflow-x-auto no-scrollbar"
            >
              {suggestions.map((word, index) => (
                <button
                  key={`${word}-${index}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectSuggestion(word)}
                  className={`flex-1 min-w-[78px] h-full px-3 text-[13px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                    index === 0 && currentWord
                      ? 'text-[#2D4F0E] dark:text-[#D0E8B2] bg-[#D0E8B2]/30 dark:bg-[#324B10]/35 hover:bg-[#D0E8B2]/55'
                      : 'text-[#1A1C16] dark:text-[#E2E3DC] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/55'
                  }`}
                >
                  {word}
                </button>
              ))}
            </div>
          )}

          {/* Glass Mode & Utility Bar (Language, Numbers, Emoji, Clipboard, Symbols) */}
          <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.07] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('fa')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'fa'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
            >
              فارسی
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('en')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'en'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('num')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'num'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
            >
              ۱۲۳
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('emoji')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'emoji'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
              title="پنل ایموجی"
            >
              <Smile className="w-3.5 h-3.5" />
              <span>ایموجی</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('clipboard')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'clipboard'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
              title="تاریخچه کلیپ‌بورد"
            >
              <Clipboard className="w-3.5 h-3.5" />
              <span>کلیپ‌بورد</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => switchMode('symbols')}
              className={`px-2.5 py-1.5 rounded-[10px] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                mode === 'symbols'
                  ? 'bg-white/95 dark:bg-white/[0.16] text-[#1A3700] dark:text-[#D0E8B2] shadow-xs'
                  : 'text-[#5E6258] dark:text-[#9CA394] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]'
              }`}
            >
              نمادها
            </button>
          </div>

          {/* Utility Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {(mode === 'fa' || mode === 'en' || mode === 'num') && onMoveCaret && (
              <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.06]" dir="ltr">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onMoveCaret(-1)}
                  className="w-7 h-7 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[#5E6258] dark:text-[#A4AB9B] flex items-center justify-center transition-colors cursor-pointer"
                  title="حرکت مکان‌نما به عقب"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onMoveCaret(1)}
                  className="w-7 h-7 rounded-lg hover:bg-white/80 dark:hover:bg-white/10 text-[#5E6258] dark:text-[#A4AB9B] flex items-center justify-center transition-colors cursor-pointer"
                  title="حرکت مکان‌نما به جلو"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {onSwitchToSystemKeyboard && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onSwitchToSystemKeyboard}
                className="h-8 px-2.5 rounded-xl bg-[#D0E8B2]/45 dark:bg-[#324B10]/55 hover:bg-[#D0E8B2]/80 dark:hover:bg-[#324B10]/85 border border-[#4A6D22]/15 dark:border-[#D0E8B2]/15 text-[#2D4F0E] dark:text-[#D0E8B2] text-[10px] font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                title="باز کردن کیبورد گوشی"
              >
                <Keyboard className="w-4 h-4" />
                <span className="hidden md:inline">کیبورد گوشی</span>
              </button>
            )}

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-black/[0.045] dark:bg-white/[0.06] hover:bg-black/10 dark:hover:bg-white/15 text-[#5E6258] dark:text-[#9CA394] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="بستن کیبورد"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          </div>
        </div>

        {/* FA / EN Full Keyboard */}
        {(mode === 'fa' || mode === 'en') && (
          <div className="space-y-1.5">
            {renderNumberRow(mode === 'fa' ? FA_NUMBER_ROW : EN_NUMBER_ROW)}

            <div className="flex items-center gap-[3px] sm:gap-1.5" dir="ltr">
              {activeRows[0].map((k) => renderKeyButton(k))}
            </div>

            <div className={`flex items-center gap-[3px] sm:gap-1.5 ${mode === 'en' ? 'px-3 sm:px-5' : 'px-0.5 sm:px-2'}`} dir="ltr">
              {activeRows[1].map((k) => renderKeyButton(k))}
            </div>

            <div className="flex items-center gap-[3px] sm:gap-1.5" dir="ltr">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleShiftPress();
                }}
                className={`w-12 sm:w-16 h-12 sm:h-[50px] rounded-xl border flex flex-col items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0 ${
                  shiftState === 'locked'
                    ? 'bg-[#4A6D22] text-white border-[#4A6D22] dark:bg-[#D0E8B2] dark:text-[#1A3700] shadow-sm'
                    : shiftState === 'once'
                      ? 'bg-[#D0E8B2]/85 dark:bg-[#324B10] text-[#1A3700] dark:text-[#D0E8B2] border-[#4A6D22]/40'
                      : 'bg-black/[0.05] dark:bg-white/[0.06] hover:bg-white/80 dark:hover:bg-white/[0.12] border-black/[0.06] dark:border-white/[0.08] text-[#3F4A35] dark:text-[#C8CEBE]'
                }`}
                title={mode === 'fa' ? 'حروف جایگزین و اعراب' : 'Shift / Caps Lock'}
              >
                <ArrowBigUp className={`w-5 h-5 ${shiftState !== 'off' ? 'fill-current' : ''}`} />
                {shiftState === 'locked' && <span className="w-2.5 h-0.5 rounded-full bg-current mt-0.5" />}
              </button>

              {activeRows[2].map((k) => renderKeyButton(k))}

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  e.preventDefault();
                  startBackspaceRepeat();
                }}
                onPointerUp={stopBackspaceRepeat}
                onPointerLeave={stopBackspaceRepeat}
                onPointerCancel={stopBackspaceRepeat}
                className="w-12 sm:w-16 h-12 sm:h-[50px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-[#FCEAE8]/90 dark:hover:bg-[#3B2526]/90 border border-black/[0.06] dark:border-white/[0.08] text-[#3F4A35] dark:text-[#C8CEBE] hover:text-[#A64D3B] dark:hover:text-[#FFBDB0] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
                title="پاک کردن"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Numbers & Punctuation Mode */}
        {mode === 'num' && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setNumVariant('fa')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    numVariant === 'fa'
                      ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                      : 'text-[#5E6258] dark:text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  اعداد فارسی (۱۲۳)
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setNumVariant('en')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    numVariant === 'en'
                      ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                      : 'text-[#5E6258] dark:text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  Latin (123)
                </button>
              </div>
              <span className="text-[10px] text-[#8F9285]">نگه‌داشتن کلید برای علائم بیشتر</span>
            </div>

            {activeRows.map((row, idx) => (
              <div key={idx} className="flex items-center gap-[3px] sm:gap-1.5" dir="ltr">
                {row.map((k) => renderKeyButton(k))}
                {idx === activeRows.length - 1 && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      startBackspaceRepeat();
                    }}
                    onPointerUp={stopBackspaceRepeat}
                    onPointerLeave={stopBackspaceRepeat}
                    onPointerCancel={stopBackspaceRepeat}
                    className="w-12 sm:w-16 h-12 sm:h-[50px] rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-[#FCEAE8]/90 dark:hover:bg-[#3B2526]/90 border border-black/[0.06] dark:border-white/[0.08] text-[#3F4A35] dark:text-[#C8CEBE] hover:text-[#A64D3B] dark:hover:text-[#FFBDB0] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
                    title="پاک کردن"
                  >
                    <Delete className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Emoji Panel */}
        {mode === 'emoji' && (
          <div className="space-y-2">
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setEmojiCatId('recent')}
                className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                  emojiCatId === 'recent'
                    ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                    : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#5E6258] dark:text-[#9CA394]'
                }`}
              >
                <span>🕒</span>
                <span>اخیر</span>
              </button>
              {EMOJI_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setEmojiCatId(cat.id)}
                  className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                    emojiCatId === cat.id
                      ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700]'
                      : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#5E6258] dark:text-[#9CA394]'
                  }`}
                >
                  <span>{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            <div className="max-h-48 overflow-y-auto pr-0.5">
              <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5" dir="ltr">
                {(emojiCatId === 'recent'
                  ? recentEmojis
                  : EMOJI_CATEGORIES.find((c) => c.id === emojiCatId)?.items || []
                ).map((emoji, i) => (
                  <button
                    key={`${emoji}-${i}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleTapEmoji(emoji)}
                    className="h-11 sm:h-12 rounded-xl bg-white/75 dark:bg-white/[0.08] hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10]/75 border border-black/[0.05] dark:border-white/[0.08] text-xl sm:text-2xl flex items-center justify-center active:scale-90 transition-all cursor-pointer touch-manipulation"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Clipboard History Panel */}
        {mode === 'clipboard' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handlePasteFromSystemClipboard}
                className="px-3 py-1.5 rounded-xl bg-[#4A6D22]/90 hover:bg-[#3F5E1C] dark:bg-[#D0E8B2]/90 dark:hover:bg-[#D0E8B2] text-white dark:text-[#1A3700] text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>چسباندن از کلیپ‌بورد سیستم</span>
              </button>

              {clipboardItems.some((i) => !i.pinned) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleClearUnpinnedClips}
                  className="px-2.5 py-1.5 rounded-xl bg-black/[0.045] dark:bg-white/[0.06] hover:bg-[#FCEAE8] dark:hover:bg-[#3B2526] text-[11px] font-semibold text-[#5E6258] hover:text-[#A64D3B] dark:text-[#9CA394] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک‌سازی غیرپین‌ها</span>
                </button>
              )}
            </div>

            {clipboardError && (
              <div className="text-[11px] text-[#A64D3B] dark:text-[#FFBDB0] px-1">
                {clipboardError}
              </div>
            )}

            <div className="max-h-44 overflow-y-auto pr-0.5 space-y-1.5">
              {clipboardItems.length === 0 ? (
                <div className="text-center text-xs text-[#8F9285] py-6">
                  هنوز متنی کپی نشده است. هر متنی را در جزوه کپی کنید اینجا ذخیره می‌شود.
                </div>
              ) : (
                clipboardItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-1.5 p-1.5 rounded-xl bg-white/80 dark:bg-white/[0.08] border border-black/[0.06] dark:border-white/[0.09] hover:border-[#4A6D22]/40 transition-colors"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => emitText(item.text)}
                      dir="auto"
                      className="flex-1 text-right px-2 py-1.5 text-xs text-[#1A1C16] dark:text-[#E2E3DC] line-clamp-2 hover:text-[#2D4F0E] dark:hover:text-[#D0E8B2] transition-colors cursor-pointer"
                      title="کلیک برای درج در متن"
                    >
                      {item.text}
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleTogglePinClip(item.id)}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        item.pinned
                          ? 'bg-[#D0E8B2] dark:bg-[#324B10] text-[#1A3700] dark:text-[#D0E8B2]'
                          : 'text-[#8F9285] hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                      title={item.pinned ? 'برداشتن پین' : 'پین کردن'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleDeleteClip(item.id)}
                      className="w-8 h-8 rounded-lg text-[#8F9285] hover:text-[#A64D3B] hover:bg-[#FCEAE8]/70 dark:hover:bg-[#3B2526] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      title="حذف"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Symbols & Branch Diagrams Mode */}
        {mode === 'symbols' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {previewSymbol && (
                <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#D0E8B2]/45 dark:bg-[#324B10]/50 text-[11px] font-semibold text-[#1A3700] dark:text-[#D0E8B2] max-w-[200px] truncate">
                  <span className="text-sm font-bold">{previewSymbol.char}</span>
                  <span className="opacity-60">·</span>
                  <span className="truncate">{previewSymbol.label}</span>
                </div>
              )}

              <div className="flex-1 min-w-[140px] flex items-center gap-1.5 bg-white/70 dark:bg-white/[0.06] border border-black/[0.07] dark:border-white/[0.09] focus-within:border-[#4A6D22] dark:focus-within:border-[#D0E8B2] rounded-xl px-2.5 py-1.5">
                <Search className="w-3.5 h-3.5 text-[#8F9285] shrink-0" />
                <input
                  type="text"
                  data-keyboard-search="true"
                  data-allow-native-keyboard="true"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.currentTarget.blur();
                      (navigator as unknown as { virtualKeyboard?: { hide?: () => void } }).virtualKeyboard?.hide?.();
                    }
                  }}
                  placeholder="جستجوی نماد (فلش، آکولاد، شاخه...)"
                  className="w-full bg-transparent text-[11px] text-[#1A1C16] dark:text-[#E2E3DC] placeholder:text-[#8F9285] outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setSearch('')}
                    className="text-[#8F9285] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {!search.trim() && (
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setActiveTab('quick')}
                  className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                    activeTab === 'quick'
                      ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700] shadow-xs'
                      : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#5E6258] dark:text-[#9CA394] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/45'
                  }`}
                >
                  <span>⚡</span>
                  <span>پراستفاده</span>
                </button>
                {SYMBOL_CATEGORIES.map((cat) => {
                  const isSelected = activeTab === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setActiveTab(cat.id)}
                      className={`shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700] shadow-xs'
                          : 'bg-black/[0.045] dark:bg-white/[0.06] text-[#5E6258] dark:text-[#9CA394] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/45'
                      }`}
                    >
                      <span className="font-mono">{cat.icon}</span>
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="max-h-40 sm:max-h-48 overflow-y-auto pr-0.5 space-y-2">
              {displayedBranchPresets.length > 0 && onInsertBranchPreset && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-[#4A6D22] dark:text-[#D0E8B2] px-0.5">
                    نمودارهای شاخه‌ای و آکولاد چندخطی:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {displayedBranchPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onInsertBranchPreset(preset.id)}
                        className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-white/80 dark:bg-white/[0.08] hover:bg-[#D0E8B2]/75 dark:hover:bg-[#324B10] border border-black/[0.06] dark:border-white/[0.09] text-[10px] sm:text-[11px] font-semibold text-[#1A1C16] dark:text-[#E2E3DC] shadow-[0_1.5px_0_rgba(0,0,0,0.06)] active:translate-y-[1px] transition-all cursor-pointer"
                        title={`درج ${preset.label}`}
                      >
                        {preset.renderIcon()}
                        <span className="truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {displayedSymbols.length === 0 && displayedBranchPresets.length === 0 ? (
                <div className="text-center text-xs text-[#8F9285] py-5">
                  نمادی با این نام یافت نشد
                </div>
              ) : displayedSymbols.length > 0 ? (
                <div className="grid grid-cols-6 sm:grid-cols-9 md:grid-cols-11 gap-1.5" dir="ltr">
                  {displayedSymbols.map((sym, idx) => (
                    <button
                      key={`${sym.char}-${idx}`}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setPreviewSymbol(sym)}
                      onClick={() => handleTapSymbol(sym)}
                      title={`${sym.char} — ${sym.label}`}
                      className="h-11 rounded-xl bg-white/80 dark:bg-white/[0.08] hover:bg-[#D0E8B2] dark:hover:bg-[#324B10] border border-black/[0.06] dark:border-white/[0.09] hover:border-[#4A6D22]/50 dark:hover:border-[#D0E8B2]/50 text-[#1A1C16] dark:text-[#E2E3DC] hover:text-[#1A3700] dark:hover:text-[#D0E8B2] text-lg font-medium flex items-center justify-center shadow-[0_1.5px_0_rgba(0,0,0,0.08)] active:translate-y-[1px] active:shadow-none transition-all touch-manipulation cursor-pointer"
                    >
                      {sym.char}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        )}

        {/* Shared Bottom Action Row (Larger finger-friendly touch targets) */}
        <div className="flex items-center gap-1 sm:gap-1.5 pt-0.5" dir="ltr">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => switchMode(mode === 'num' ? lastTextLang : 'num')}
            className="h-11 sm:h-12 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-white/80 dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#3F4A35] dark:text-[#C8CEBE] flex items-center justify-center active:scale-[0.95] transition-all cursor-pointer shrink-0"
          >
            {mode === 'num' ? (lastTextLang === 'fa' ? 'ابج' : 'ABC') : '۱۲۳'}
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => switchMode(lastTextLang === 'fa' ? 'en' : 'fa')}
            className="h-11 sm:h-12 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-white/80 dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#4A6D22] dark:text-[#D0E8B2] flex items-center justify-center gap-1 active:scale-[0.95] transition-all cursor-pointer shrink-0"
            title="تغییر زبان (فارسی / انگلیسی)"
          >
            <Globe className="w-4 h-4" />
            <span>{lastTextLang === 'fa' ? 'FA' : 'EN'}</span>
          </button>

          {mode === 'fa' ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                emitText('\u200C');
              }}
              className="h-11 sm:h-12 px-3 rounded-xl bg-white/78 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.15] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold text-[#3F4A35] dark:text-[#C8CEBE] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
              title="درج نیم‌فاصله (ZWNJ)"
            >
              ن‌ف
            </button>
          ) : (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                emitText(',');
              }}
              className="w-10 sm:w-11 h-11 sm:h-12 rounded-xl bg-white/78 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.15] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.06] dark:border-white/[0.08] text-lg font-medium text-[#1A1C16] dark:text-[#E2E3DC] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
              title="کاما"
            >
              ,
            </button>
          )}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              spaceSwipeStartXRef.current = e.clientX;
              spaceSwipeMovedRef.current = false;
            }}
            onPointerMove={(e) => {
              if (spaceSwipeStartXRef.current === null || !onMoveCaret) return;
              const dx = e.clientX - spaceSwipeStartXRef.current;
              if (Math.abs(dx) >= 18) {
                spaceSwipeMovedRef.current = true;
                spaceSwipeStartXRef.current = e.clientX;
                onMoveCaret(dx > 0 ? 1 : -1);
              }
            }}
            onPointerUp={() => {
              if (!spaceSwipeMovedRef.current) {
                handleSpaceAction();
              }
              spaceSwipeStartXRef.current = null;
              spaceSwipeMovedRef.current = false;
            }}
            onPointerCancel={() => {
              spaceSwipeStartXRef.current = null;
              spaceSwipeMovedRef.current = false;
            }}
            className="flex-1 h-11 sm:h-12 rounded-xl bg-white/85 dark:bg-white/[0.09] hover:bg-white dark:hover:bg-white/[0.16] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.06] dark:border-white/[0.09] shadow-[0_1.5px_0_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.65)] dark:shadow-[0_1.5px_0_rgba(0,0,0,0.3)] text-xs font-medium text-[#5E6258] dark:text-[#9CA394] flex items-center justify-center gap-1.5 active:scale-[0.98] cursor-pointer touch-pan-y"
            title="فاصله (برای جابه‌جایی مکان‌نما به چپ/راست بکشید)"
          >
            <Space className="w-4 h-4 opacity-60" />
            <span>{lastTextLang === 'fa' ? 'فارسی' : 'English'}</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              emitText(mode === 'fa' ? '،' : '.');
            }}
            className="w-10 sm:w-11 h-11 sm:h-12 rounded-xl bg-white/78 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.15] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.06] dark:border-white/[0.08] text-lg font-medium text-[#1A1C16] dark:text-[#E2E3DC] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
            title={mode === 'fa' ? 'ویرگول فارسی' : 'نقطه'}
          >
            {mode === 'fa' ? '،' : '.'}
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              emitText(mode === 'fa' ? '.' : '?');
            }}
            className="hidden sm:flex w-11 h-11 sm:h-12 rounded-xl bg-white/78 dark:bg-white/[0.08] hover:bg-white dark:hover:bg-white/[0.15] active:bg-[#D0E8B2]/75 dark:active:bg-[#324B10]/85 border border-black/[0.06] dark:border-white/[0.08] text-lg font-medium text-[#1A1C16] dark:text-[#E2E3DC] items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
            title={mode === 'fa' ? 'نقطه' : 'Question Mark'}
          >
            {mode === 'fa' ? '.' : '?'}
          </button>

          {(mode === 'symbols' || mode === 'emoji' || mode === 'clipboard') && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                e.preventDefault();
                startBackspaceRepeat();
              }}
              onPointerUp={stopBackspaceRepeat}
              onPointerLeave={stopBackspaceRepeat}
              onPointerCancel={stopBackspaceRepeat}
              className="h-11 sm:h-12 px-3 rounded-xl bg-black/[0.05] dark:bg-white/[0.06] hover:bg-[#FCEAE8]/90 dark:hover:bg-[#3B2526]/90 border border-black/[0.06] dark:border-white/[0.08] text-[#3F4A35] dark:text-[#C8CEBE] hover:text-[#A64D3B] dark:hover:text-[#FFBDB0] flex items-center justify-center active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
              title="پاک کردن"
            >
              <Delete className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              handleEnterAction();
            }}
            className="h-11 sm:h-12 px-3.5 sm:px-4 rounded-xl bg-[#4A6D22]/90 hover:bg-[#3F5E1C] dark:bg-[#D0E8B2]/90 dark:hover:bg-[#D0E8B2] text-white dark:text-[#1A3700] border border-white/20 shadow-[0_1.5px_0_rgba(0,0,0,0.12)] flex items-center justify-center gap-1 text-xs font-semibold active:scale-[0.96] touch-manipulation cursor-pointer shrink-0"
            title="خط جدید"
          >
            <CornerDownLeft className="w-4 h-4" />
            <span className="hidden sm:inline">خط جدید</span>
          </button>
        </div>
      </div>
    </div>
  );
};
