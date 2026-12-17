import React, { useEffect, useMemo, useState } from 'react';
import {
  CornerDownLeft,
  Delete,
  Keyboard,
  Search,
  Space,
  X,
} from 'lucide-react';
import {
  NoteSymbol,
  QUICK_DEFAULT_SYMBOLS,
  SYMBOL_CATEGORIES,
} from '../../lib/symbols';
import { BranchPresetKind } from '../../lib/blocks';

const RECENT_STORAGE_KEY = 'notes-recent-symbols-v1';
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
  onInsertBranchPreset,
  onSpace,
  onNewline,
  onBackspace,
}) => {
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

  useEffect(() => {
    if (!isOpen) {
      setSearch('');
    }
  }, [isOpen]);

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
        (p) =>
          p.label.toLowerCase().includes(q) ||
          p.keywords.toLowerCase().includes(q)
      );
    }
    if (activeTab === 'branches') return BRANCH_DIAGRAM_PRESETS;
    return [];
  }, [search, activeTab, onInsertBranchPreset]);

  const dismissSearchIme = () => {
    const active = document.activeElement as HTMLElement | null;
    if (active && active.getAttribute('data-keyboard-search') === 'true') {
      active.blur();
      (navigator as unknown as { virtualKeyboard?: { hide?: () => void } }).virtualKeyboard?.hide?.();
    }
  };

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

  return (
    <div
      data-symbol-keyboard="true"
      data-toolbar="symbol-keyboard"
      dir="rtl"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT') {
          e.preventDefault();
        }
      }}
      className="shrink-0 z-40 border-t border-[#D0E8B2] dark:border-[#3D522C] bg-[#F5F6EE]/98 dark:bg-[#171913]/98 backdrop-blur-md shadow-[0_-10px_30px_-12px_rgba(0,0,0,0.18)] select-none anim-fade-in"
    >
      <div className="max-w-3xl mx-auto px-2.5 sm:px-4 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] space-y-2">
        {/* Header: Title + active symbol description + search + close */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#4A6D22] dark:text-[#D0E8B2] shrink-0">
            <Keyboard className="w-3.5 h-3.5" />
            <span>کیبورد نمادهای جزوه‌نویسی</span>
          </div>

          {previewSymbol && (
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#D0E8B2]/45 dark:bg-[#324B10]/50 text-[10px] font-bold text-[#1A3700] dark:text-[#D0E8B2] max-w-[220px] truncate">
              <span className="text-xs font-extrabold">{previewSymbol.char}</span>
              <span className="opacity-70">:</span>
              <span className="truncate">{previewSymbol.label}</span>
            </div>
          )}

          <div className="flex-1 min-w-[130px] max-w-[220px] mr-auto flex items-center gap-1.5 bg-white dark:bg-[#12140E] border border-[#E1E4D5] dark:border-[#43493E] focus-within:border-[#4A6D22] dark:focus-within:border-[#D0E8B2] rounded-xl px-2 py-1">
            <Search className="w-3 h-3 text-[#8F9285] shrink-0" />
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
              placeholder="جستجوی نماد (مثلاً فلش، آکولاد، شاخه...)"
              className="w-full bg-transparent text-[11px] text-[#1A1C16] dark:text-[#E2E3DC] placeholder:text-[#8F9285] outline-none"
            />
            {search && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setSearch('')}
                className="text-[#8F9285] hover:text-[#1A1C16] dark:hover:text-[#E2E3DC]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {onSwitchToSystemKeyboard && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onSwitchToSystemKeyboard}
              className="h-7 px-2 rounded-xl bg-[#EDEEEB] dark:bg-[#1C1C17] hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10]/70 text-[#4A6D22] dark:text-[#D0E8B2] text-[10px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
              title="بازگشت به کیبورد اصلی گوشی"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>کیبورد گوشی</span>
            </button>
          )}

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="w-7 h-7 rounded-xl bg-[#EDEEEB] dark:bg-[#1C1C17] hover:bg-black/10 dark:hover:bg-white/10 text-[#5E6258] dark:text-[#8F9285] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="بستن کیبورد نمادها"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        {!search.trim() && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setActiveTab('quick')}
              className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                activeTab === 'quick'
                  ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700] shadow-xs'
                  : 'bg-[#EDEEEB] dark:bg-[#1C1C17] text-[#5E6258] dark:text-[#8F9285] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/45'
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
                  className={`shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#4A6D22] text-white dark:bg-[#D0E8B2] dark:text-[#1A3700] shadow-xs'
                      : 'bg-[#EDEEEB] dark:bg-[#1C1C17] text-[#5E6258] dark:text-[#8F9285] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/45'
                  }`}
                >
                  <span className="font-mono">{cat.icon}</span>
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Keycap Symbol Grid + Branch/Brace Diagram Presets */}
        <div className="max-h-40 sm:max-h-48 overflow-y-auto pr-0.5 space-y-2">
          {displayedBranchPresets.length > 0 && onInsertBranchPreset && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold text-[#4A6D22] dark:text-[#D0E8B2] px-0.5">
                نمودارهای شاخه‌ای و آکولاد چندخطی (با امکان نوشتن داخل هر شاخه):
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {displayedBranchPresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onInsertBranchPreset(preset.id)}
                    className="flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl bg-white dark:bg-[#23261F] hover:bg-[#D0E8B2]/75 dark:hover:bg-[#324B10] border border-[#D0E8B2] dark:border-[#3D522C] text-[10px] sm:text-[11px] font-bold text-[#1A1C16] dark:text-[#E2E3DC] shadow-[0_1.5px_0_rgba(0,0,0,0.06)] active:translate-y-[1px] transition-all cursor-pointer"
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
            <div className="grid grid-cols-7 sm:grid-cols-10 md:grid-cols-12 gap-1.5" dir="ltr">
              {displayedSymbols.map((sym, idx) => (
                <button
                  key={`${sym.char}-${idx}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setPreviewSymbol(sym)}
                  onClick={() => handleTapSymbol(sym)}
                  title={`${sym.char} — ${sym.label}`}
                  className="h-9 sm:h-10 rounded-xl bg-white dark:bg-[#23261F] hover:bg-[#D0E8B2] dark:hover:bg-[#324B10] border border-[#E1E4D5] dark:border-[#3A4035] hover:border-[#4A6D22]/50 dark:hover:border-[#D0E8B2]/50 text-[#1A1C16] dark:text-[#E2E3DC] hover:text-[#1A3700] dark:hover:text-[#D0E8B2] text-base sm:text-lg font-medium flex items-center justify-center shadow-[0_1.5px_0_rgba(0,0,0,0.08)] active:translate-y-[1px] active:shadow-none transition-all touch-manipulation cursor-pointer"
                >
                  {sym.char}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Bottom Virtual Keyboard Action Row (Backspace / Space / Enter) */}
        <div className="flex items-center gap-1.5 pt-0.5" dir="rtl">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              dismissSearchIme();
              onNewline();
            }}
            className="h-8 px-3 rounded-xl bg-[#EDEEEB] dark:bg-[#1C1C17] hover:bg-[#D0E8B2]/70 dark:hover:bg-[#324B10]/70 border border-[#E1E4D5] dark:border-[#43493E] text-[11px] font-bold text-[#3F4A35] dark:text-[#BCC2B2] flex items-center justify-center gap-1.5 shadow-[0_1.5px_0_rgba(0,0,0,0.07)] active:translate-y-[1px] transition-all cursor-pointer shrink-0"
            title="خط جدید"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>خط جدید</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              dismissSearchIme();
              onSpace();
            }}
            className="flex-1 h-8 rounded-xl bg-white dark:bg-[#23261F] hover:bg-[#D0E8B2]/45 dark:hover:bg-[#324B10]/55 border border-[#E1E4D5] dark:border-[#3A4035] text-[11px] font-bold text-[#5E6258] dark:text-[#8F9285] flex items-center justify-center gap-1.5 shadow-[0_1.5px_0_rgba(0,0,0,0.07)] active:translate-y-[1px] transition-all cursor-pointer"
            title="درج فاصله"
          >
            <Space className="w-3.5 h-3.5" />
            <span>فاصله</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              dismissSearchIme();
              onBackspace();
            }}
            className="h-8 px-3 rounded-xl bg-[#EDEEEB] dark:bg-[#1C1C17] hover:bg-[#FCEAE8] dark:hover:bg-[#3B2526] border border-[#E1E4D5] dark:border-[#43493E] text-[11px] font-bold text-[#3F4A35] dark:text-[#BCC2B2] hover:text-[#A64D3B] dark:hover:text-[#FFBDB0] flex items-center justify-center gap-1.5 shadow-[0_1.5px_0_rgba(0,0,0,0.07)] active:translate-y-[1px] transition-all cursor-pointer shrink-0"
            title="پاک کردن کاراکتر قبلی"
          >
            <Delete className="w-3.5 h-3.5" />
            <span>پاک کردن</span>
          </button>
        </div>
      </div>
    </div>
  );
};
