import { useMemo, useRef, useState } from "react";
import { Download, FileSpreadsheet, Plus, Search, Trash2, Upload } from "lucide-react";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { formatDubSummary, normalizeSearchText } from "../utils/catalog";
import {
  buildWatchlistCsvExport,
  buildWatchlistJsonExport,
  parseWatchlistBackupFile
} from "../utils/watchlistBackup";
import {
  buildWatchlistInsights,
  filterWatchlistEntries
} from "../utils/insights";
import { PWAInstallButton } from "./PWAInstallButton";

const STATUS_TABS = [
  { id: "all", label: "All saved" },
  { id: "watching", label: "Watching" },
  { id: "plan", label: "Plan to watch" },
  { id: "completed", label: "Completed" },
  { id: "dropped", label: "Dropped" }
];

function triggerFileDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function WatchlistRow({
  entry,
  drama,
  onOpenDetail,
  onUpdateEntry,
  onRemoveEntry
}) {
  const [watchStatus, setWatchStatus] = useState(entry.watchStatus);
  const [episodesWatched, setEpisodesWatched] = useState(entry.episodesWatched);
  const [userRating, setUserRating] = useState(entry.userRating);
  const [notes, setNotes] = useState(entry.notes);
  const [savedToast, setSavedToast] = useState("");

  const handleSave = (e) => {
    e.preventDefault();
    const clampedEps = Math.max(0, Math.min(entry.episodes, episodesWatched));
    const finalEps = watchStatus === "completed" && clampedEps === 0 ? entry.episodes : clampedEps;
    setEpisodesWatched(finalEps);
    onUpdateEntry(entry.dramaId, {
      watchStatus,
      episodesWatched: finalEps,
      userRating,
      notes: notes.trim().slice(0, 500)
    });
    setSavedToast("Progress saved");
    window.setTimeout(() => setSavedToast(""), 2200);
  };

  const handleIncrementEpisode = () => {
    const nextEps = Math.min(entry.episodes, (Number(episodesWatched) || 0) + 1);
    const nextStatus =
      nextEps >= entry.episodes
        ? "completed"
        : watchStatus === "plan"
          ? "watching"
          : watchStatus;
    setEpisodesWatched(nextEps);
    setWatchStatus(nextStatus);
    onUpdateEntry(entry.dramaId, {
      watchStatus: nextStatus,
      episodesWatched: nextEps,
      userRating,
      notes: notes.trim().slice(0, 500)
    });
    setSavedToast(nextEps >= entry.episodes ? "Marked completed" : `Episode ${nextEps} logged`);
    window.setTimeout(() => setSavedToast(""), 2200);
  };

  const progressPct = entry.episodes > 0 ? Math.min(100, Math.round((episodesWatched / entry.episodes) * 100)) : 0;

  return (
    <li
      data-testid="watchlist-item"
      className="border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] rounded-md p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            <span>{entry.region}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className="font-mono tabular-nums">{entry.year}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{entry.network}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{formatDubSummary(entry.dubs)}</span>
          </p>

          <h2 className="mt-1.5 font-serif text-xl sm:text-2xl font-semibold text-stone-950 dark:text-stone-100">
            {drama ? (
              <button
                type="button"
                onClick={() => onOpenDetail(drama)}
                className="text-left hover:text-[#1D3A72] dark:hover:text-[#8AB0F4] transition-colors"
              >
                {entry.title}
              </button>
            ) : (
              entry.title
            )}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid={`quick-ep-btn-${entry.dramaId}`}
            disabled={episodesWatched >= entry.episodes}
            onClick={handleIncrementEpisode}
            className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#1D3A72]/40 dark:border-[#8AB0F4]/40 text-[#1D3A72] dark:text-[#8AB0F4] hover:bg-[#1D3A72] hover:text-white dark:hover:bg-[#8AB0F4] dark:hover:text-[#0E131D] transition-colors disabled:opacity-45 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>1 ep</span>
          </button>

          <button
            type="button"
            onClick={() => onRemoveEntry(entry.dramaId)}
            aria-label={`Remove ${entry.title} from watchlist`}
            className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-700 rounded-md hover:text-red-700 hover:border-red-300 dark:hover:text-red-400 dark:hover:border-red-800 transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Remove</span>
          </button>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
          <div
            className="h-full bg-[#1D3A72] dark:bg-[#8AB0F4] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400 whitespace-nowrap">
          {episodesWatched}/{entry.episodes} eps ({progressPct}%)
        </span>
      </div>

      <form onSubmit={handleSave} className="mt-4 grid grid-cols-2 sm:grid-cols-12 gap-3 sm:gap-4 items-end">
        <div className="col-span-2 sm:col-span-3">
          <label
            htmlFor={`status-${entry.dramaId}`}
            className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            Watch status
          </label>
          <select
            id={`status-${entry.dramaId}`}
            value={watchStatus}
            onChange={(e) => setWatchStatus(e.target.value)}
            className="w-full h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2.5 text-sm text-stone-900 dark:text-stone-100"
          >
            <option value="plan">Plan to watch</option>
            <option value="watching">Watching</option>
            <option value="completed">Completed</option>
            <option value="dropped">Dropped</option>
          </select>
        </div>

        <div className="col-span-1 sm:col-span-3">
          <label
            htmlFor={`eps-${entry.dramaId}`}
            className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            Episodes ({entry.episodes} total)
          </label>
          <input
            id={`eps-${entry.dramaId}`}
            type="number"
            min={0}
            max={entry.episodes}
            value={episodesWatched}
            onChange={(e) => setEpisodesWatched(Number(e.target.value) || 0)}
            className="w-full h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2.5 font-mono text-sm tabular-nums text-stone-900 dark:text-stone-100"
          />
        </div>

        <div className="col-span-1 sm:col-span-2">
          <label
            htmlFor={`rating-${entry.dramaId}`}
            className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            Your rating
          </label>
          <select
            id={`rating-${entry.dramaId}`}
            value={userRating}
            onChange={(e) => setUserRating(Number(e.target.value))}
            className="w-full h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-2.5 font-mono text-sm tabular-nums text-stone-900 dark:text-stone-100"
          >
            <option value={0}>Unrated</option>
            {[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} / 10
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 sm:col-span-4 flex items-center justify-end gap-3">
          {savedToast && (
            <span role="status" className="text-xs font-medium text-[#1D3A72] dark:text-[#8AB0F4]">
              {savedToast}
            </span>
          )}
          <button
            type="submit"
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 sm:h-9 px-4 text-xs font-medium text-white bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] rounded-xl sm:rounded-md transition-colors whitespace-nowrap"
          >
            Save progress
          </button>
        </div>

        <div className="sm:col-span-12">
          <label
            htmlFor={`notes-${entry.dramaId}`}
            className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1"
          >
            Personal notes
          </label>
          <input
            id={`notes-${entry.dramaId}`}
            type="text"
            maxLength={500}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Episode reminder, favorite Urdu dub voice, or thoughts..."
            className="w-full h-10 sm:h-9 rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] px-3 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
          />
        </div>
      </form>
    </li>
  );
}

export function WatchlistView({
  entries,
  allDramas = [],
  dramasById,
  savedIds,
  theme = "light",
  user,
  authBusy,
  onSignIn,
  onSignOut,
  onOpenDetail,
  onToggleWatchlist,
  onUpdateEntry,
  onRemoveEntry,
  onImportEntries,
  onBrowseCatalog,
  onFeedback
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortMode, setSortMode] = useState("recent");
  const [shelfQuery, setShelfQuery] = useState("");
  const [quickAddQuery, setQuickAddQuery] = useState("");
  const [backupStatus, setBackupStatus] = useState("");
  const [backupError, setBackupError] = useState("");
  const fileInputRef = useRef(null);

  const insights = useMemo(
    () => buildWatchlistInsights(entries, dramasById),
    [entries, dramasById]
  );

  const filtered = useMemo(
    () => filterWatchlistEntries(entries, statusFilter, sortMode, shelfQuery),
    [entries, statusFilter, sortMode, shelfQuery]
  );

  const quickAddMatches = useMemo(() => {
    const q = normalizeSearchText(quickAddQuery.trim());
    if (q.length < 2) return [];
    return allDramas
      .filter((d) => !savedIds?.has(d.id))
      .filter((d) => normalizeSearchText(`${d.title} ${d.originalTitle} ${d.country} ${d.network}`).includes(q))
      .slice(0, 5);
  }, [allDramas, quickAddQuery, savedIds]);

  const isDark = theme === "dark";
  const barColors = isDark
    ? ["#8AB0F4", "#D4A96A", "#94A3B8"]
    : ["#1D3A72", "#7C5620", "#64748B"];

  const handleExportJson = () => {
    setBackupError("");
    const dateStamp = new Date().toISOString().slice(0, 10);
    const payload = buildWatchlistJsonExport(entries);
    triggerFileDownload(
      `dramadelima-watchlist-${dateStamp}.json`,
      payload,
      "application/json;charset=utf-8"
    );
    const msg = `Exported ${entries.length} watchlist ${entries.length === 1 ? "drama" : "dramas"} as JSON backup.`;
    setBackupStatus(msg);
    onFeedback?.(msg);
  };

  const handleExportCsv = () => {
    setBackupError("");
    const dateStamp = new Date().toISOString().slice(0, 10);
    const payload = buildWatchlistCsvExport(entries);
    triggerFileDownload(
      `dramadelima-watchlist-${dateStamp}.csv`,
      payload,
      "text/csv;charset=utf-8"
    );
    const msg = `Exported ${entries.length} watchlist ${entries.length === 1 ? "drama" : "dramas"} as CSV.`;
    setBackupStatus(msg);
    onFeedback?.(msg);
  };

  const handleImportFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBackupError("");
    setBackupStatus("");
    try {
      const rawText = await file.text();
      const parsed = parseWatchlistBackupFile(rawText, dramasById);
      if (parsed.entries.length === 0) {
        setBackupError("No valid drama entries were found in that backup file.");
        return;
      }
      const res = onImportEntries?.(parsed.entries);
      const summary = res
        ? `Restored ${parsed.entries.length} item(s): ${res.addedCount} added, ${res.updatedCount} updated.${parsed.skippedCount > 0 ? ` (${parsed.skippedCount} skipped)` : ""}`
        : `Restored ${parsed.entries.length} watchlist item(s).`;
      setBackupStatus(summary);
      onFeedback?.(summary);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : "Could not read backup file.");
    }
  };

  return (
    <section aria-labelledby="watchlist-heading" className="pt-8 pb-16">
      <div className="border-b border-stone-200 dark:border-stone-800 pb-6">
        <p className="font-mono text-xs tracking-[0.14em] uppercase text-[#7C5620] dark:text-[#D4A96A]">
          Personal Viewing Folio
        </p>
        <h1
          id="watchlist-heading"
          className="mt-2 font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-950 dark:text-stone-100"
        >
          Your Watchlist
        </h1>
        <p className="mt-2 max-w-2xl text-sm sm:text-base text-stone-600 dark:text-stone-400">
          Keep track of Pakistani, Turkish, and Middle Eastern dramas you plan to watch, episode progress, personal scores, viewing hours, and portable backups.
        </p>
      </div>

      {/* Personal Viewing Folio Stats & Taste Insights */}
      {entries.length > 0 && (
        <div
          data-testid="watchlist-folio-insights"
          className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-4"
        >
          <div className="lg:col-span-7 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-5 flex flex-col justify-between">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Logged
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-950 dark:text-stone-100">
                  {insights.episodesWatchedTotal}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  of {insights.episodesPlannedTotal} eps
                </p>
              </div>

              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Time
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-950 dark:text-stone-100">
                  {insights.estimatedHoursWatched}h
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  ~{insights.estimatedHoursRemaining}h left
                </p>
              </div>

              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Completion
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1D3A72] dark:text-[#8AB0F4]">
                  {insights.completionPct}%
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {insights.completedCount} finished
                </p>
              </div>

              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Avg Score
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#7C5620] dark:text-[#D4A96A]">
                  {insights.avgPersonalRating > 0 ? insights.avgPersonalRating.toFixed(1) : "—"}
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  Archive {insights.avgArchiveRating.toFixed(1)}
                </p>
              </div>
            </div>

            {insights.topMoods.length > 0 && (
              <div className="mt-5 border-t border-stone-200/80 dark:border-stone-800 pt-3.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2">
                  Signature Moods on Your Shelf
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-stone-700 dark:text-stone-300">
                  {insights.topMoods.map((m) => (
                    <span key={m.id} className="whitespace-nowrap">
                      <strong className="font-medium text-stone-900 dark:text-stone-100">
                        {m.label}
                      </strong>{" "}
                      <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                        {m.count}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-md border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Regional Balance
            </p>
            <div className="mt-3 h-32 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={insights.regionBreakdown}
                  layout="vertical"
                  margin={{ top: 2, right: 18, left: 6, bottom: 2 }}
                >
                  <XAxis type="number" allowDecimals={false} hide />
                  <YAxis
                    type="category"
                    dataKey="shortLabel"
                    width={72}
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: isDark ? "#D6D3D1" : "#44403C",
                      fontSize: 12,
                      fontFamily: "Plus Jakarta Sans, sans-serif"
                    }}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} title${value === 1 ? "" : "s"}`, "Saved"]}
                    contentStyle={{
                      backgroundColor: isDark ? "#181A1E" : "#F9F8F4",
                      borderColor: isDark ? "#3F3F46" : "#E7E4DC",
                      borderRadius: "6px",
                      fontSize: "12px"
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                    {insights.regionBreakdown.map((item, idx) => (
                      <Cell key={item.region} fill={barColors[idx % barColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Quiet Sync, Quick-Add & Offline Backup Strip */}
      <div className="mt-6 space-y-4 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] rounded-md px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {user ? (
            <>
              <div>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  Signed in as {user.displayName}
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  {entries.length} saved · Synced to your Google account across devices
                </p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="min-h-[40px] sm:min-h-0 px-3.5 py-2 text-xs font-medium text-stone-700 dark:text-stone-200 border border-stone-300 dark:border-stone-700 rounded-md hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <div>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  Saved in this browser
                </p>
                <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                  Sign in with Google for cloud sync, or export a JSON/CSV backup file to keep offline.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="min-h-[40px] sm:min-h-0 px-4 py-2 text-xs font-medium text-white bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] rounded-md transition-colors whitespace-nowrap"
              >
                {authBusy ? "Signing in..." : "Sign in with Google"}
              </button>
            </>
          )}
        </div>

        {/* Inline Quick-Add from Archive */}
        {allDramas.length > 0 && onToggleWatchlist && (
          <div className="border-t border-stone-200/80 dark:border-stone-800 pt-3.5">
            <label htmlFor="watchlist-quick-add" className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1.5">
              Quick-add a drama from the archive
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
              <input
                id="watchlist-quick-add"
                type="search"
                value={quickAddQuery}
                onChange={(e) => setQuickAddQuery(e.target.value)}
                placeholder="Type a title (e.g. Humsafar, Ezel, Parizaad)..."
                className="w-full h-9 rounded-md border border-stone-300 dark:border-stone-700 bg-[#F9F8F4] dark:bg-[#111214] pl-8 pr-3 text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
              />
            </div>
            {quickAddMatches.length > 0 && (
              <ul className="mt-2 divide-y divide-stone-200/80 dark:divide-stone-800 rounded-md border border-stone-200 dark:border-stone-800 bg-[#F9F8F4] dark:bg-[#111214]">
                {quickAddMatches.map((drama) => (
                  <li key={drama.id} className="flex items-center justify-between gap-3 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-medium text-stone-900 dark:text-stone-100 truncate block">
                        {drama.title}
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        {drama.region} · {drama.year} · {drama.episodes} eps
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onToggleWatchlist(drama);
                        setQuickAddQuery("");
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1D3A72] dark:bg-[#8AB0F4] px-2.5 text-xs font-medium text-white dark:text-[#0E131D] whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div
          data-testid="watchlist-backup-bar"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 dark:border-stone-800 pt-3.5"
        >
          <div className="w-full sm:w-auto grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="export-watchlist-json-btn"
              onClick={handleExportJson}
              disabled={entries.length === 0}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:border-[#1D3A72] hover:text-[#1D3A72] dark:hover:border-[#8AB0F4] dark:hover:text-[#8AB0F4] transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              data-testid="export-watchlist-csv-btn"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:border-[#1D3A72] hover:text-[#1D3A72] dark:hover:border-[#8AB0F4] dark:hover:text-[#8AB0F4] transition-colors disabled:opacity-45 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              data-testid="import-watchlist-file-input"
              onChange={handleImportFile}
              className="sr-only"
              aria-label="Import watchlist JSON backup file"
            />
            <button
              type="button"
              data-testid="import-watchlist-btn"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-xl sm:rounded-md border border-[#7C5620]/50 dark:border-[#D4A96A]/50 text-[#7C5620] dark:text-[#D4A96A] hover:bg-[#7C5620] hover:text-white dark:hover:bg-[#D4A96A] dark:hover:text-[#111214] transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Import</span>
            </button>
          </div>

          <PWAInstallButton variant="primary" />
        </div>

        {(backupStatus || backupError) && (
          <p
            role="status"
            data-testid="watchlist-backup-status"
            className={`text-xs ${backupError ? "text-red-700 dark:text-red-400" : "text-[#1D3A72] dark:text-[#8AB0F4]"}`}
          >
            {backupError || backupStatus}
          </p>
        )}
      </div>

      {entries.length > 0 && (
        <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter watchlist shelf"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible"
          >
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              const count =
                tab.id === "all"
                  ? entries.length
                  : entries.filter((e) => e.watchStatus === tab.id).length;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-medium rounded-xl sm:rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#1D3A72] text-white dark:bg-[#8AB0F4] dark:text-[#0E131D]"
                      : "text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="ml-1.5 font-mono tabular-nums opacity-75">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex w-full sm:w-auto items-center gap-2">
            <input
              type="search"
              aria-label="Filter saved watchlist"
              value={shelfQuery}
              onChange={(e) => setShelfQuery(e.target.value)}
              placeholder="Filter shelf..."
              className="flex-1 min-w-0 sm:w-44 h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] px-2.5 text-xs text-stone-900 dark:text-stone-100 placeholder:text-stone-400"
            />
            <select
              aria-label="Sort watchlist"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value)}
              className="flex-1 min-w-0 sm:flex-none h-11 sm:h-9 rounded-xl sm:rounded-md border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] px-2.5 text-xs text-stone-900 dark:text-stone-100"
            >
              <option value="recent">Recently updated</option>
              <option value="rating">Highest rated</option>
              <option value="remaining">Fewest eps left</option>
              <option value="title">Title (A–Z)</option>
            </select>
          </div>
        </div>
      )}

      {filtered.length > 0 ? (
        <ul data-testid="watchlist-list" className="mt-6 space-y-4">
          {filtered.map((entry) => (
            <WatchlistRow
              key={`${entry.dramaId}-${entry.updatedAtMs}`}
              entry={entry}
              drama={dramasById.get(entry.dramaId)}
              onOpenDetail={onOpenDetail}
              onUpdateEntry={onUpdateEntry}
              onRemoveEntry={onRemoveEntry}
            />
          ))}
        </ul>
      ) : (
        <div
          data-testid="watchlist-empty"
          className="mt-8 border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#181A1E] rounded-md px-6 py-12 text-center"
        >
          <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
            {entries.length === 0 ? "Your watchlist is empty" : "No dramas match this view"}
          </h2>
          <p className="mt-2 max-w-md mx-auto text-sm text-stone-600 dark:text-stone-400">
            {entries.length === 0
              ? "Save any drama from the Daily Pick, Catalog, or Daily Feed—or use Quick-Add or Import above—to track episodes and notes."
              : "Choose another watch status filter or clear your shelf search query."}
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1D3A72] hover:bg-[#162D59] dark:bg-[#8AB0F4] dark:text-[#0E131D] rounded-md transition-colors"
          >
            Browse the catalog
          </button>
        </div>
      )}
    </section>
  );
}
