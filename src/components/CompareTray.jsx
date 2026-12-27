import { Scale, X } from "lucide-react";

export function CompareTray({ dramas, onRemove, onClear, onOpenCompare }) {
  if (!dramas || dramas.length === 0) return null;

  return (
    <div
      data-testid="compare-tray"
      className="fixed bottom-[calc(4.1rem+env(safe-area-inset-bottom))] sm:bottom-5 left-1/2 -translate-x-1/2 z-30 flex max-w-[94vw] items-center gap-2 sm:gap-3 rounded-2xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white/96 dark:bg-[#181A1E]/96 px-3 py-2 shadow-xl backdrop-blur-md"
    >
      <Scale className="h-4 w-4 shrink-0 text-[#7C5620] dark:text-[#D4A96A]" aria-hidden="true" />
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-[44vw] sm:max-w-[360px]">
        {dramas.map((d) => (
          <span
            key={d.id}
            className="inline-flex items-center gap-1 rounded-lg sm:rounded border border-stone-200 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2 py-1 text-[11px] font-medium text-stone-800 dark:text-stone-200 whitespace-nowrap shrink-0"
          >
            <span className="max-w-[96px] truncate">{d.title}</span>
            <button
              type="button"
              onClick={() => onRemove(d.id)}
              aria-label={`Remove ${d.title} from comparison`}
              className="inline-flex h-6 w-6 items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-stone-100"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>

      <button
        type="button"
        data-testid="open-compare-btn"
        disabled={dramas.length < 2}
        onClick={onOpenCompare}
        className="h-10 sm:h-8 px-3 rounded-xl sm:rounded-md bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] text-xs font-medium text-white whitespace-nowrap shrink-0 disabled:opacity-45"
      >
        Compare ({dramas.length})
      </button>

      <button
        type="button"
        onClick={onClear}
        aria-label="Clear comparison tray"
        className="min-h-[40px] sm:min-h-0 px-1 text-[11px] font-medium text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100 whitespace-nowrap shrink-0"
      >
        Clear
      </button>
    </div>
  );
}
