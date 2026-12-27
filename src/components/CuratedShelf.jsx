import { useMemo } from "react";
import { ArrowUpRight, Play, Plus } from "lucide-react";
import {
  buildCuratedCollectionSummaries,
  buildEraTimeline
} from "../utils/insights";
import { DramaArtwork } from "./DramaArtwork";

export function CuratedShelf({
  dramas,
  watchlist,
  dramasById,
  activeEra,
  onSelectCollection,
  onSelectEra,
  onOpenDetail,
  onQuickIncrementEpisode
}) {
  const collections = useMemo(() => buildCuratedCollectionSummaries(dramas), [dramas]);
  const eras = useMemo(() => buildEraTimeline(dramas), [dramas]);
  const maxEraCount = useMemo(() => Math.max(1, ...eras.map((e) => e.count)), [eras]);

  const continueWatching = useMemo(
    () =>
      (watchlist || [])
        .filter((e) => e.watchStatus === "watching" && e.episodesWatched < e.episodes)
        .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
        .slice(0, 4),
    [watchlist]
  );

  return (
    <section
      aria-label="Curated collections and era chronicle"
      className="border-t border-stone-200 dark:border-stone-800 pt-8 pb-9 sm:pt-10 sm:pb-11 space-y-9"
    >
      {/* Personal Continue Watching Rail (only when user has active shows) */}
      {continueWatching.length > 0 && (
        <div data-testid="continue-watching-rail">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#1D3A72] dark:text-[#8AB0F4]">
                Resume Shelf
              </p>
              <h2 className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-stone-950 dark:text-stone-100">
                Continue Watching
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
              {continueWatching.length} active
            </span>
          </div>

          <div className="mt-3.5 sm:mt-4 flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-3.5 sm:overflow-visible">
            {continueWatching.map((entry) => {
              const drama = dramasById.get(entry.dramaId);
              const pct =
                entry.episodes > 0
                  ? Math.min(100, Math.round((entry.episodesWatched / entry.episodes) * 100))
                  : 0;
              return (
                <article
                  key={entry.dramaId}
                  className="flex w-[80vw] max-w-[300px] shrink-0 snap-start sm:w-auto sm:max-w-none items-center gap-3 rounded-xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-3"
                >
                  {drama && (
                    <button
                      type="button"
                      onClick={() => onOpenDetail(drama)}
                      aria-label={`Open ${entry.title}`}
                      className="w-12 shrink-0 overflow-hidden rounded-lg sm:rounded border border-stone-200 dark:border-stone-800"
                    >
                      <DramaArtwork drama={drama} aspectClass="aspect-[2/3]" compact />
                    </button>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-serif text-sm font-semibold text-stone-950 dark:text-stone-100">
                      {drama ? (
                        <button
                          type="button"
                          onClick={() => onOpenDetail(drama)}
                          className="text-left hover:text-[#1D3A72] dark:hover:text-[#8AB0F4]"
                        >
                          {entry.title}
                        </button>
                      ) : (
                        entry.title
                      )}
                    </h3>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                      Ep {entry.episodesWatched}/{entry.episodes} · {pct}%
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                      <div
                        className="h-full bg-[#1D3A72] dark:bg-[#8AB0F4] transition-all duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Log next episode for ${entry.title}`}
                    onClick={() => onQuickIncrementEpisode(entry)}
                    className="inline-flex h-11 w-11 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl sm:rounded-md border border-[#1D3A72]/40 dark:border-[#8AB0F4]/40 text-[#1D3A72] dark:text-[#8AB0F4] hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#8AB0F4] dark:hover:text-[#0E131D] transition-colors active:scale-95"
                    title="+1 episode"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Curated Reading Lists */}
      <div data-testid="curated-collections-section">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-[#7C5620] dark:text-[#D4A96A]">
              Curatorial Programs
            </p>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-950 dark:text-stone-100 headline-balance">
              Guided Viewing Lists
            </h2>
          </div>
          <p className="text-xs text-stone-500 dark:text-stone-400 hidden sm:block">
            Select any list to apply matching filters instantly.
          </p>
        </div>
        <p className="sm:hidden mt-2 text-[11px] font-mono text-stone-500 dark:text-stone-400">
          Swipe {collections.length} curated lists →
        </p>

        <div className="mt-2.5 sm:mt-4 flex overflow-x-auto no-scrollbar snap-x snap-mandatory gap-3 -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 sm:overflow-visible">
          {collections.map((col) => (
            <button
              key={col.id}
              type="button"
              data-testid={`collection-card-${col.id}`}
              onClick={() => onSelectCollection(col)}
              className="group flex w-[76vw] max-w-[280px] shrink-0 snap-start sm:w-auto sm:max-w-none flex-col text-left rounded-2xl sm:rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-4 hover:border-[#1D3A72] dark:hover:border-[#8AB0F4] transition-colors active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#7C5620] dark:text-[#D4A96A]">
                <span>{col.kicker}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 text-stone-400 group-hover:text-[#1D3A72] dark:group-hover:text-[#8AB0F4] transition-colors"
                  aria-hidden="true"
                />
              </div>

              <h3 className="mt-2 font-serif text-lg font-semibold leading-snug text-stone-950 dark:text-stone-100 group-hover:text-[#1D3A72] dark:group-hover:text-[#8AB0F4] transition-colors">
                {col.title}
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                {col.subtitle}
              </p>

              <div className="mt-auto pt-3.5 flex items-center justify-between gap-2 border-t border-stone-200/70 dark:border-stone-800/80 w-full">
                <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                  {col.count} titles
                </span>
                {col.leadDrama && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-700 dark:text-stone-300 truncate max-w-[140px]">
                    <Play className="h-2.5 w-2.5 fill-current opacity-60 shrink-0" aria-hidden="true" />
                    <span className="truncate">{col.leadDrama.title}</span>
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive 2000–2026 Era Chronicle */}
      <div data-testid="era-chronicle-section" className="border-t border-stone-200/80 dark:border-stone-800 pt-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] tracking-[0.14em] uppercase text-stone-500 dark:text-stone-400">
              Archive Timeline · 2000–2026
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-stone-950 dark:text-stone-100">
              Browse by Television Era
            </h3>
          </div>
          {activeEra !== "All" && (
            <button
              type="button"
              onClick={() => onSelectEra("All")}
              className="text-xs font-medium text-[#1D3A72] dark:text-[#8AB0F4] hover:underline"
            >
              Show all eras
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {eras.map((era) => {
            const selected = activeEra === era.id;
            const barWidthPct = Math.max(12, Math.round((era.count / maxEraCount) * 100));
            return (
              <button
                key={era.id}
                type="button"
                aria-pressed={selected}
                data-testid={`era-chapter-${era.id}`}
                onClick={() => onSelectEra(selected ? "All" : era.id)}
                className={`min-h-[44px] text-left rounded-xl sm:rounded-md border p-3.5 transition-colors active:scale-[0.98] ${
                  selected
                    ? "border-[#1D3A72] bg-[#1D3A72]/5 dark:border-[#8AB0F4] dark:bg-[#8AB0F4]/10"
                    : "border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] hover:border-stone-300 dark:hover:border-stone-700"
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#7C5620] dark:text-[#D4A96A]">
                    {era.label}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                    {era.count} titles
                  </span>
                </div>
                <p className="mt-1 font-serif text-base font-semibold text-stone-950 dark:text-stone-100">
                  {era.title}
                </p>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-xs bg-stone-200/80 dark:bg-stone-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      selected
                        ? "bg-[#7C5620] dark:bg-[#D4A96A]"
                        : "bg-[#1D3A72] dark:bg-[#8AB0F4]"
                    }`}
                    style={{ width: `${barWidthPct}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-stone-500 dark:text-stone-400 truncate">
                  Avg {era.avgRating.toFixed(2)}/10 · {era.topDrama ? era.topDrama.title : "—"}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
