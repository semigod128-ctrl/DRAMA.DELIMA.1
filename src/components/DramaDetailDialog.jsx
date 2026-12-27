import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageDown,
  Plus,
  Scale,
  Share2,
  X
} from "lucide-react";
import { formatDubSummary } from "../utils/catalog";
import { buildShareableDramaUrl } from "../utils/hashRouter";
import {
  formatBroadcastDaysAndTime,
  formatViewerLocalSlot,
  getNextBroadcastCountdown
} from "../utils/schedule";
import { DramaArtwork } from "./DramaArtwork";
import { getDramaMoods, getMoodDefinition } from "../utils/moods";
import { getSimilarDramas } from "../utils/recommendations";
import { formatWatchStatusLabel } from "../utils/watchlistBackup";
import { estimateTotalHours } from "../utils/insights";
import { downloadEditorialShareCard } from "../utils/shareCard";

function isClickableCredit(name) {
  const clean = String(name || "").trim().toLowerCase();
  return Boolean(clean && clean !== "tba" && clean !== "various" && clean !== "unknown");
}

function CreditButton({ value, onClick }) {
  if (!onClick || !isClickableCredit(value)) {
    return <span>{value}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => onClick(value)}
      className="text-left underline decoration-stone-300 dark:decoration-stone-600 underline-offset-2 hover:text-[#1D3A72] hover:decoration-[#1D3A72] dark:hover:text-[#8AB0F4] dark:hover:decoration-[#8AB0F4] transition-colors"
    >
      {value}
    </button>
  );
}

export function DramaDetailDialog({
  drama,
  allDramas = [],
  browseList = [],
  isSaved,
  isCompared = false,
  theme = "light",
  watchlistEntry,
  onClose,
  onToggleWatchlist,
  onUpdateWatchlistEntry,
  onToggleCompare,
  onShareFeedback,
  onSelectMood,
  onSelectCredit,
  onOpenDrama
}) {
  const closeBtnRef = useRef(null);
  const dialogScrollRef = useRef(null);
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);

  const navInfo = useMemo(() => {
    if (!drama || !Array.isArray(browseList) || browseList.length < 2) {
      return { prev: null, next: null, index: -1, total: 0 };
    }
    const idx = browseList.findIndex((item) => item.id === drama.id);
    if (idx === -1) return { prev: null, next: null, index: -1, total: 0 };
    const prev = browseList[(idx - 1 + browseList.length) % browseList.length];
    const next = browseList[(idx + 1) % browseList.length];
    return { prev, next, index: idx, total: browseList.length };
  }, [browseList, drama]);

  useEffect(() => {
    if (!drama) return;
    closeBtnRef.current?.focus();
    if (dialogScrollRef.current) {
      dialogScrollRef.current.scrollTop = 0;
    }
    const onKeyDown = (event) => {
      const target = event.target;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (!inInput && event.key === "ArrowLeft" && navInfo.prev && onOpenDrama) {
        event.preventDefault();
        onOpenDrama(navInfo.prev);
      } else if (!inInput && event.key === "ArrowRight" && navInfo.next && onOpenDrama) {
        event.preventDefault();
        onOpenDrama(navInfo.next);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1e3);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.clearInterval(timer);
    };
  }, [drama, navInfo.next, navInfo.prev, onClose, onOpenDrama]);

  useEffect(() => {
    setCopied(false);
  }, [drama?.id]);

  const similarDramas = useMemo(
    () => (drama ? getSimilarDramas(drama, allDramas, 4) : []),
    [drama, allDramas]
  );

  if (!drama) {
    return null;
  }

  const handleShare = async () => {
    const shareUrl = buildShareableDramaUrl(window.location.href, drama.id);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = shareUrl;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        document.body.removeChild(input);
      }
      setCopied(true);
      onShareFeedback?.(`Copied share link for ${drama.title}`);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onShareFeedback?.("Share URL ready in your browser address bar");
    }
  };

  const handleDownloadCard = () => {
    const ok = downloadEditorialShareCard(drama, theme);
    if (ok) {
      onShareFeedback?.(`Downloaded share card for ${drama.title}`);
    } else {
      onShareFeedback?.("Could not generate share card in this browser");
    }
  };

  const handleQuickEp = () => {
    if (!watchlistEntry || !onUpdateWatchlistEntry) return;
    const nextEps = Math.min(watchlistEntry.episodes, (Number(watchlistEntry.episodesWatched) || 0) + 1);
    const nextStatus =
      nextEps >= watchlistEntry.episodes
        ? "completed"
        : watchlistEntry.watchStatus === "plan"
          ? "watching"
          : watchlistEntry.watchStatus;
    onUpdateWatchlistEntry(watchlistEntry.dramaId, {
      episodesWatched: nextEps,
      watchStatus: nextStatus
    });
    onShareFeedback?.(
      nextEps >= watchlistEntry.episodes
        ? `Marked "${drama.title}" completed`
        : `Logged episode ${nextEps}/${watchlistEntry.episodes}`
    );
  };

  const slotText = formatBroadcastDaysAndTime(drama.broadcastSlot);
  const localSlotText = formatViewerLocalSlot(drama.broadcastSlot, now);
  const countdown = getNextBroadcastCountdown(drama.broadcastSlot, now);
  const totalHours = estimateTotalHours(drama);
  const dramaMoods = getDramaMoods(drama)
    .map((id) => getMoodDefinition(id))
    .filter(Boolean);
  const shelfProgressPct =
    watchlistEntry && watchlistEntry.episodes > 0
      ? Math.min(100, Math.round((watchlistEntry.episodesWatched / watchlistEntry.episodes) * 100))
      : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogScrollRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drama-dialog-title"
        className="relative sm:my-auto w-full max-w-3xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#141619] text-stone-900 dark:text-stone-100 shadow-2xl"
      >
        {/* Mobile sheet drag-handle cue */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#F9F8F4] dark:bg-[#141619]">
          <span className="h-1 w-10 rounded-full bg-stone-300 dark:bg-stone-700" aria-hidden="true" />
        </div>

        {/* Top Modal Bar with Prev/Next Monograph Navigation */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#141619]/95 backdrop-blur-sm px-5 sm:px-6 py-3 sm:py-3.5">
          <div className="min-w-0 flex items-center gap-3">
            <p className="font-mono text-xs tracking-widest uppercase text-stone-500 dark:text-stone-400 truncate">
              {drama.accessionNo} · {drama.region} Archive
            </p>
            {navInfo.total > 1 && (
              <span className="hidden md:inline font-mono text-[11px] tabular-nums text-stone-400 dark:text-stone-500">
                {navInfo.index + 1} / {navInfo.total}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {navInfo.prev && onOpenDrama && (
              <button
                type="button"
                data-testid="dialog-prev-btn"
                onClick={() => onOpenDrama(navInfo.prev)}
                aria-label={`Previous drama: ${navInfo.prev.title}`}
                title={`Previous: ${navInfo.prev.title} (←)`}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {navInfo.next && onOpenDrama && (
              <button
                type="button"
                data-testid="dialog-next-btn"
                onClick={() => onOpenDrama(navInfo.next)}
                aria-label={`Next drama: ${navInfo.next.title}`}
                title={`Next: ${navInfo.next.title} (→)`}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close review"
              className="inline-flex h-10 w-10 sm:h-8 sm:w-8 items-center justify-center rounded-md border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 transition-colors active:scale-95"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 pb-10">
          <figure>
            <div className="overflow-hidden rounded-md border border-stone-200 dark:border-stone-800">
              <DramaArtwork drama={drama} aspectClass="aspect-[16/9]" preferLandscape priority />
            </div>
            {drama.imageCaption && (
              <figcaption className="mt-2 font-serif text-xs italic text-stone-500 dark:text-stone-400">
                {drama.imageCaption}
              </figcaption>
            )}
          </figure>

          <div className="mt-6">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              <span>{drama.country}</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{drama.genres.join(" / ")}</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-mono tabular-nums">{drama.year}</span>
            </p>

            <h2
              id="drama-dialog-title"
              className="mt-2 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-950 dark:text-stone-100 headline-balance"
            >
              {drama.title}
            </h2>
            <p className="mt-1 font-serif text-lg italic text-stone-600 dark:text-stone-400">
              {drama.originalTitle}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="mt-5 grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 pb-6 border-b border-stone-200 dark:border-stone-800">
            <button
              type="button"
              aria-pressed={isSaved}
              onClick={() => onToggleWatchlist(drama)}
              className={`min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl sm:rounded-md transition-colors whitespace-nowrap ${
                isSaved
                  ? "border border-[#1D3A72] text-[#1D3A72] dark:border-[#8AB0F4] dark:text-[#8AB0F4] bg-[#1D3A72]/5 dark:bg-[#8AB0F4]/10"
                  : "bg-[#1D3A72] text-white hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D]"
              }`}
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Saved in watchlist</span>
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" aria-hidden="true" />
                  <span>Save to watchlist</span>
                </>
              )}
            </button>

            {onToggleCompare && (
              <button
                type="button"
                data-testid="dialog-compare-btn"
                aria-pressed={isCompared}
                onClick={() => onToggleCompare(drama)}
                className={`min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-xl sm:rounded-md border transition-colors whitespace-nowrap ${
                  isCompared
                    ? "border-[#7C5620] bg-[#7C5620] text-white dark:border-[#D4A96A] dark:bg-[#D4A96A] dark:text-[#111214]"
                    : "border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] text-stone-800 dark:text-stone-200 hover:border-[#7C5620] hover:text-[#7C5620] dark:hover:border-[#D4A96A] dark:hover:text-[#D4A96A]"
                }`}
              >
                <Scale className="h-4 w-4" aria-hidden="true" />
                <span>{isCompared ? "Comparing" : "Compare"}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="share-drama-btn"
              onClick={handleShare}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] text-stone-800 dark:text-stone-200 hover:border-[#1D3A72] hover:text-[#1D3A72] dark:hover:border-[#8AB0F4] dark:hover:text-[#8AB0F4] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  <span>Share link</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="download-share-card-btn"
              onClick={handleDownloadCard}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] text-stone-800 dark:text-stone-200 hover:border-[#1D3A72] hover:text-[#1D3A72] dark:hover:border-[#8AB0F4] dark:hover:text-[#8AB0F4] transition-colors whitespace-nowrap"
            >
              <ImageDown className="h-4 w-4" aria-hidden="true" />
              <span>Save card PNG</span>
            </button>

            <div className="col-span-2 sm:w-full pt-1 text-xs text-stone-600 dark:text-stone-400">
              <span className="font-mono font-medium tabular-nums text-stone-900 dark:text-stone-100">
                {drama.rating.toFixed(1)} / 10
              </span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-mono tabular-nums">
                {drama.episodes} episodes ({drama.seasonsCount}{" "}
                {drama.seasonsCount === 1 ? "season" : "seasons"})
              </span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-mono tabular-nums">~{totalHours}h total</span>
              <span aria-hidden="true" className="mx-2">·</span>
              <span>{drama.status}</span>
            </div>
          </div>

          {/* Inline Personal Shelf Tracker Strip when Saved */}
          {watchlistEntry && onUpdateWatchlistEntry && (
            <div
              data-testid="dialog-inline-tracker"
              className="mt-5 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#1D3A72] dark:text-[#8AB0F4]">
                    Your Shelf · {formatWatchStatusLabel(watchlistEntry.watchStatus)}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
                    {watchlistEntry.episodesWatched}/{watchlistEntry.episodes} eps ({shelfProgressPct}%)
                  </span>
                </div>

                <button
                  type="button"
                  data-testid="dialog-quick-ep-btn"
                  disabled={watchlistEntry.episodesWatched >= watchlistEntry.episodes}
                  onClick={handleQuickEp}
                  className="min-h-[44px] sm:min-h-[32px] inline-flex items-center gap-1 rounded-xl sm:rounded-md border border-[#1D3A72]/40 dark:border-[#8AB0F4]/40 px-3 text-xs font-medium text-[#1D3A72] dark:text-[#8AB0F4] hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#8AB0F4] dark:hover:text-[#0E131D] transition-colors disabled:opacity-45 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>1 ep</span>
                </button>
              </div>

              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                <div
                  className="h-full bg-[#1D3A72] dark:bg-[#8AB0F4] transition-all duration-200"
                  style={{ width: `${shelfProgressPct}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="dialog-status-select"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="dialog-status-select"
                    value={watchlistEntry.watchStatus}
                    onChange={(e) => {
                      const nextStatus = e.target.value;
                      const patch = { watchStatus: nextStatus };
                      if (nextStatus === "completed" && watchlistEntry.episodesWatched < watchlistEntry.episodes) {
                        patch.episodesWatched = watchlistEntry.episodes;
                      }
                      onUpdateWatchlistEntry(watchlistEntry.dramaId, patch);
                    }}
                    className="w-full h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2.5 text-xs text-stone-900 dark:text-stone-100"
                  >
                    <option value="plan">Plan to watch</option>
                    <option value="watching">Watching</option>
                    <option value="completed">Completed</option>
                    <option value="dropped">Dropped</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="dialog-rating-select"
                    className="block text-[11px] font-medium text-stone-500 dark:text-stone-400 mb-1"
                  >
                    Your rating
                  </label>
                  <select
                    id="dialog-rating-select"
                    value={watchlistEntry.userRating}
                    onChange={(e) =>
                      onUpdateWatchlistEntry(watchlistEntry.dramaId, {
                        userRating: Number(e.target.value)
                      })
                    }
                    className="w-full h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2.5 font-mono text-xs tabular-nums text-stone-900 dark:text-stone-100"
                  >
                    <option value={0}>Unrated</option>
                    {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} / 10
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Editorial Essay */}
          <div className="mt-7 max-w-prose">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#7C5620] dark:text-[#D4A96A]">
              Editorial Note
            </h3>
            <p className="mt-3 editorial-dropcap text-[15.5px] leading-[1.78] text-stone-800 dark:text-stone-200">
              {drama.editorialNote}
            </p>

            <h3 className="mt-7 font-mono text-xs uppercase tracking-[0.14em] text-stone-500 dark:text-stone-400">
              Synopsis
            </h3>
            <p className="mt-2.5 text-[15px] leading-[1.72] text-stone-700 dark:text-stone-300">
              {drama.synopsis}
            </p>
          </div>

          {/* Accession Metadata Grid */}
          <dl className="mt-8 border-t border-stone-200 dark:border-stone-800 divide-y divide-stone-200 dark:divide-stone-800 text-sm">
            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Broadcast &amp; Dub Schedule
              </dt>
              <dd className="sm:col-span-8 text-stone-800 dark:text-stone-200">
                <p className="font-mono text-xs sm:text-sm font-medium text-stone-900 dark:text-stone-100">
                  {slotText}
                </p>
                <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
                  {drama.broadcastSlot.slotNote} · Your local time: {localSlotText} · Next window in{" "}
                  <span className="font-mono font-medium tabular-nums text-[#1D3A72] dark:text-[#8AB0F4]">
                    {countdown.formatted}
                  </span>
                </p>
              </dd>
            </div>

            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Audio &amp; Dubbing
              </dt>
              <dd className="sm:col-span-8 text-stone-800 dark:text-stone-200">
                <p className="font-medium text-[#7C5620] dark:text-[#D4A96A]">
                  {formatDubSummary(drama.dubs)}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {drama.dubDetails}
                </p>
              </dd>
            </div>

            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Original Language &amp; Network
              </dt>
              <dd className="sm:col-span-8 text-stone-800 dark:text-stone-200">
                {drama.originalLanguage} (<CreditButton value={drama.network} onClick={onSelectCredit} />)
              </dd>
            </div>

            {dramaMoods.length > 0 && (
              <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
                <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Mood &amp; Tone
                </dt>
                <dd className="sm:col-span-8 flex flex-wrap gap-2">
                  {dramaMoods.map((mood) =>
                    onSelectMood ? (
                      <button
                        key={mood.id}
                        type="button"
                        onClick={() => onSelectMood(mood.id)}
                        className="min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-xl sm:rounded-md border border-[#7C5620]/40 bg-[#7C5620]/5 text-[#7C5620] hover:bg-[#7C5620] hover:text-white dark:border-[#D4A96A]/40 dark:bg-[#D4A96A]/10 dark:text-[#D4A96A] dark:hover:bg-[#D4A96A] dark:hover:text-[#111214] transition-colors"
                      >
                        {mood.label}
                      </button>
                    ) : (
                      <span
                        key={mood.id}
                        className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#7C5620]/30 text-[#7C5620] dark:border-[#D4A96A]/30 dark:text-[#D4A96A]"
                      >
                        {mood.label}
                      </span>
                    )
                  )}
                </dd>
              </div>
            )}

            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Lead Cast
              </dt>
              <dd className="sm:col-span-8 text-stone-800 dark:text-stone-200">
                {drama.leadCast.map((actor, idx) => (
                  <span key={actor}>
                    {idx > 0 && ", "}
                    <CreditButton value={actor} onClick={onSelectCredit} />
                  </span>
                ))}
              </dd>
            </div>

            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Director &amp; Writer
              </dt>
              <dd className="sm:col-span-8 text-stone-800 dark:text-stone-200">
                Directed by <CreditButton value={drama.director} onClick={onSelectCredit} /> · Written by{" "}
                <CreditButton value={drama.writer} onClick={onSelectCredit} />
              </dd>
            </div>

            <div className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4">
              <dt className="sm:col-span-4 text-xs font-medium uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Where to Watch
              </dt>
              <dd className="sm:col-span-8 flex flex-wrap gap-3">
                {drama.streamingOn.map((service) => (
                  <a
                    key={service}
                    href={`https://www.google.com/search?q=${encodeURIComponent(
                      `watch ${drama.title} ${service} urdu english`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D3A72] dark:text-[#8AB0F4] hover:underline"
                  >
                    <span>{service}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ))}
              </dd>
            </div>
          </dl>

          {/* Similar Dramas Shelf */}
          {similarDramas.length > 0 && onOpenDrama && (
            <div
              data-testid="similar-dramas-shelf"
              className="mt-8 border-t border-stone-200 dark:border-stone-800 pt-6"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-[#7C5620] dark:text-[#D4A96A]">
                  Similar Dramas to Watch Next
                </h3>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  Matched by mood, genre &amp; team
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {similarDramas.map(({ drama: sim, reason }) => (
                  <button
                    key={sim.id}
                    type="button"
                    data-testid={`similar-drama-card-${sim.id}`}
                    onClick={() => onOpenDrama(sim)}
                    className="group text-left rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] overflow-hidden hover:border-[#1D3A72] dark:hover:border-[#8AB0F4] transition-colors flex flex-col"
                  >
                    <DramaArtwork drama={sim} aspectClass="aspect-[4/3]" compact />
                    <div className="p-2.5 flex-1 flex flex-col">
                      <p className="font-serif text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100 group-hover:text-[#1D3A72] dark:group-hover:text-[#8AB0F4] line-clamp-2 leading-snug">
                        {sim.title}
                      </p>
                      <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                        {reason}
                      </p>
                      <p className="mt-auto pt-1.5 font-mono text-[10px] tabular-nums text-stone-500 dark:text-stone-400">
                        {sim.rating.toFixed(1)} · {sim.year}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mobile Sticky Thumb-Zone Action Bar */}
        <div className="sm:hidden sticky bottom-0 z-20 flex items-center gap-2 border-t border-stone-200 dark:border-stone-800 bg-[#F9F8F4]/95 dark:bg-[#141619]/95 backdrop-blur-md px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            aria-pressed={isSaved}
            onClick={() => onToggleWatchlist(drama)}
            className={`min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors active:scale-[0.98] whitespace-nowrap ${
              isSaved
                ? "border border-[#1D3A72] text-[#1D3A72] dark:border-[#8AB0F4] dark:text-[#8AB0F4] bg-[#1D3A72]/5 dark:bg-[#8AB0F4]/10"
                : "bg-[#1D3A72] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D]"
            }`}
          >
            {isSaved ? (
              <>
                <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                <span>Save to watchlist</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label={`Copy share link for ${drama.title}`}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 active:scale-[0.98] shrink-0"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 active:scale-[0.98] whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
