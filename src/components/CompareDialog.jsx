import { useEffect, useMemo, useRef } from "react";
import { Bookmark, BookmarkCheck, Trophy, X } from "lucide-react";
import { formatDubSummary } from "../utils/catalog";
import { getDramaMoods, getMoodDefinition } from "../utils/moods";
import { estimateTotalHours, getCompareWinnerSummary } from "../utils/insights";
import { DramaArtwork } from "./DramaArtwork";

export function CompareDialog({
  open,
  dramas,
  savedIds,
  onClose,
  onRemove,
  onOpenDrama,
  onToggleWatchlist
}) {
  const closeBtnRef = useRef(null);
  const winners = useMemo(() => getCompareWinnerSummary(dramas), [dramas]);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !dramas || dramas.length < 2) return null;

  const colClass =
    dramas.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2";

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-dialog-title"
        data-testid="compare-dialog"
        className="relative w-full max-w-5xl max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#141619] text-stone-900 dark:text-stone-100 shadow-2xl"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
          <span className="h-1 w-10 rounded-full bg-stone-300 dark:bg-stone-700" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between gap-4 border-b border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#141619]/95 backdrop-blur-sm px-5 sm:px-6 py-3.5 sm:py-4 shrink-0">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7C5620] dark:text-[#D4A96A]">
              Side-by-Side Comparison Folio
            </p>
            <h2
              id="compare-dialog-title"
              className="font-serif text-xl sm:text-2xl font-semibold text-stone-950 dark:text-stone-100"
            >
              Comparing {dramas.length} Dramas
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 sm:space-y-6">
          {winners.sharedMoods.length > 0 && (
            <p className="rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] px-4 py-2.5 text-xs text-stone-600 dark:text-stone-300">
              <strong className="font-medium text-[#7C5620] dark:text-[#D4A96A]">
                Shared tone:
              </strong>{" "}
              {winners.sharedMoods.join(" · ")}
            </p>
          )}

          <p className="sm:hidden text-[11px] font-mono uppercase tracking-[0.12em] text-stone-500 dark:text-stone-400">
            Swipe to compare {dramas.length} titles →
          </p>
          <div className={`flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 -mx-5 px-5 pb-2 sm:mx-0 sm:px-0 sm:pb-0 sm:grid ${colClass} sm:gap-4`}>
            {dramas.map((drama) => {
              const isSaved = savedIds.has(drama.id);
              const hours = estimateTotalHours(drama);
              const moods = getDramaMoods(drama)
                .map((id) => getMoodDefinition(id)?.label)
                .filter(Boolean);
              const isTopRated = winners.highestRatedId === drama.id;
              const isShortest = winners.shortestRunId === drama.id;
              const isNewest = winners.newestId === drama.id;

              return (
                <article
                  key={drama.id}
                  className="w-[82vw] max-w-[320px] shrink-0 snap-start sm:w-auto sm:max-w-none flex flex-col rounded-2xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenDrama(drama);
                    }}
                    className="block w-full"
                    aria-label={`Open full review for ${drama.title}`}
                  >
                    <DramaArtwork drama={drama} aspectClass="aspect-[4/3]" />
                  </button>

                  <div className="p-4 flex flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-lg font-semibold leading-snug text-stone-950 dark:text-stone-100">
                        {drama.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemove(drama.id)}
                        aria-label={`Remove ${drama.title} from comparison`}
                        className="text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 shrink-0"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {drama.country} · {drama.network}
                    </p>

                    <dl className="mt-4 divide-y divide-stone-200/80 dark:divide-stone-800 text-xs">
                      <div className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-stone-500 dark:text-stone-400">Rating</dt>
                        <dd className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums text-stone-950 dark:text-stone-100">
                          {isTopRated && (
                            <Trophy className="h-3.5 w-3.5 text-[#7C5620] dark:text-[#D4A96A]" aria-hidden="true" />
                          )}
                          <span>{drama.rating.toFixed(1)} / 10</span>
                        </dd>
                      </div>

                      <div className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-stone-500 dark:text-stone-400">Run &amp; Binge</dt>
                        <dd className="font-mono tabular-nums text-stone-800 dark:text-stone-200">
                          {drama.episodes} eps · ~{hours}h{isShortest ? " (Fastest)" : ""}
                        </dd>
                      </div>

                      <div className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-stone-500 dark:text-stone-400">Year</dt>
                        <dd className="font-mono tabular-nums text-stone-800 dark:text-stone-200">
                          {drama.year}{isNewest ? " (Newest)" : ""}
                        </dd>
                      </div>

                      <div className="py-2">
                        <dt className="text-stone-500 dark:text-stone-400">Audio &amp; Dubs</dt>
                        <dd className="mt-0.5 text-stone-800 dark:text-stone-200">
                          {formatDubSummary(drama.dubs)}
                        </dd>
                      </div>

                      <div className="py-2">
                        <dt className="text-stone-500 dark:text-stone-400">Mood &amp; Tone</dt>
                        <dd className="mt-0.5 text-[#7C5620] dark:text-[#D4A96A] font-medium">
                          {moods.join(" · ") || "—"}
                        </dd>
                      </div>

                      <div className="py-2">
                        <dt className="text-stone-500 dark:text-stone-400">Director</dt>
                        <dd className="mt-0.5 text-stone-800 dark:text-stone-200">
                          {drama.director}
                        </dd>
                      </div>

                      <div className="py-2">
                        <dt className="text-stone-500 dark:text-stone-400">Where to Watch</dt>
                        <dd className="mt-0.5 text-stone-800 dark:text-stone-200">
                          {drama.streamingOn.join(", ")}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-auto pt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(drama)}
                        className={`flex-1 min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-xl sm:rounded-md px-3 text-xs font-medium transition-colors ${
                          isSaved
                            ? "border border-[#1D3A72] text-[#1D3A72] dark:border-[#8AB0F4] dark:text-[#8AB0F4] bg-[#1D3A72]/5 dark:bg-[#8AB0F4]/10"
                            : "bg-[#1D3A72] text-white hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D]"
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Save</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDrama(drama);
                        }}
                        className="min-h-[44px] sm:min-h-[38px] px-3 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        Review
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="sm:hidden border-t border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#141619]/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] rounded-xl bg-[#1D3A72] dark:bg-[#8AB0F4] text-sm font-medium text-white dark:text-[#0E131D]"
          >
            Close comparison
          </button>
        </div>
      </div>
    </div>
  );
}
