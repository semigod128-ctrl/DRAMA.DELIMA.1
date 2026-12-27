import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Moon,
  Search,
  Shuffle,
  Sparkles,
  Sun,
  User,
  X
} from "lucide-react";
import { buildCommandPaletteResults } from "../utils/commandSearch";

function renderItemIcon(item, theme) {
  switch (item.type) {
    case "drama":
      return <BookOpen className="h-4 w-4 shrink-0 text-[#1D3A72] dark:text-[#8AB0F4]" aria-hidden="true" />;
    case "credit":
      return <User className="h-4 w-4 shrink-0 text-[#7C5620] dark:text-[#D4A96A]" aria-hidden="true" />;
    case "mood":
      return <Sparkles className="h-4 w-4 shrink-0 text-[#7C5620] dark:text-[#D4A96A]" aria-hidden="true" />;
    case "collection":
      return <Compass className="h-4 w-4 shrink-0 text-[#1D3A72] dark:text-[#8AB0F4]" aria-hidden="true" />;
    case "action":
    default:
      if (item.action === "random") {
        return <Shuffle className="h-4 w-4 shrink-0 text-[#7C5620] dark:text-[#D4A96A]" aria-hidden="true" />;
      }
      if (item.action === "theme") {
        return theme === "dark"
          ? <Sun className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true" />
          : <Moon className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true" />;
      }
      return <ArrowRight className="h-4 w-4 shrink-0 text-stone-500 dark:text-stone-400" aria-hidden="true" />;
  }
}

export function CommandPalette({
  open,
  dramas,
  watchlistCount,
  theme,
  onClose,
  onOpenDrama,
  onSelectCredit,
  onSelectMood,
  onSelectCollection,
  onSelectTab,
  onPickRandom,
  onToggleTheme
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const { groups, flatItems } = useMemo(
    () => buildCommandPaletteResults(dramas, query, { watchlistCount, theme }),
    [dramas, query, watchlistCount, theme]
  );

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-palette-index="${activeIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  if (!open) return null;

  const executeItem = (item) => {
    if (!item) return;
    onClose();
    if (item.type === "drama" && item.drama) {
      onOpenDrama(item.drama);
    } else if (item.type === "credit" && item.creditName) {
      onSelectCredit(item.creditName);
    } else if (item.type === "mood" && item.moodId) {
      onSelectMood(item.moodId);
    } else if (item.type === "collection" && item.collection) {
      onSelectCollection(item.collection);
    } else if (item.type === "action") {
      if (item.action === "random") onPickRandom();
      else if (item.action === "tab") onSelectTab(item.value);
      else if (item.action === "theme") onToggleTheme();
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (flatItems.length === 0 ? 0 : (prev + 1) % flatItems.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) =>
        flatItems.length === 0 ? 0 : (prev - 1 + flatItems.length) % flatItems.length
      );
    } else if (event.key === "Enter") {
      event.preventDefault();
      executeItem(flatItems[activeIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-start justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:px-6 sm:pt-[10vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick jump search palette"
        data-testid="command-palette"
        onKeyDown={handleKeyDown}
        className="flex w-full max-w-2xl max-h-[86vh] sm:max-h-[76vh] flex-col overflow-hidden rounded-t-3xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#141619] text-stone-900 dark:text-stone-100 shadow-2xl"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="h-1 w-10 rounded-full bg-stone-300 dark:bg-stone-700" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-3 border-b border-stone-200 dark:border-stone-800 px-4 py-3 sm:px-5">
          <Search className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a drama, actor, director, mood, or action..."
            aria-label="Search archive commands and titles"
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base text-stone-950 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-stone-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search palette"
            className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-xl sm:rounded text-stone-500 hover:bg-stone-200/70 dark:hover:bg-stone-800 dark:text-stone-400 shrink-0"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div ref={listRef} className="flex-1 overflow-y-auto px-2 py-2.5 sm:px-3">
          {flatItems.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-stone-500 dark:text-stone-400">
              No titles, creators, moods, or actions matched &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <div className="space-y-4">
              {groups.map((group) => (
                <div key={group.id}>
                  <p className="px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
                    {group.label}
                  </p>
                  <ul role="listbox" aria-label={group.label}>
                    {group.items.map((item) => {
                      runningIndex += 1;
                      const currentIdx = runningIndex;
                      const selected = currentIdx === activeIndex;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={selected}
                            data-palette-index={currentIdx}
                            onMouseEnter={() => setActiveIndex(currentIdx)}
                            onClick={() => executeItem(item)}
                            className={`flex w-full min-h-[52px] sm:min-h-0 items-center gap-3 rounded-xl sm:rounded-md px-3 py-2.5 text-left transition-colors ${
                              selected
                                ? "bg-[#1D3A72]/10 text-[#1D3A72] dark:bg-[#8AB0F4]/15 dark:text-[#8AB0F4]"
                                : "text-stone-800 dark:text-stone-200 hover:bg-stone-200/50 dark:hover:bg-stone-800/60"
                            }`}
                          >
                            {renderItemIcon(item, theme)}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">
                                {item.title}
                              </span>
                              <span className="block truncate text-xs text-stone-500 dark:text-stone-400">
                                {item.subtitle}
                              </span>
                            </span>
                            {selected && (
                              <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-wider opacity-70 shrink-0">
                                Enter
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 dark:border-stone-800 bg-[#F4F2EC] dark:bg-[#111214] px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] text-[11px] font-mono text-stone-500 dark:text-stone-400">
          <span className="hidden sm:inline">↑↓ Navigate · Enter Select · Esc Close</span>
          <span>{dramas.length} indexed titles</span>
        </div>
      </div>
    </div>
  );
}
