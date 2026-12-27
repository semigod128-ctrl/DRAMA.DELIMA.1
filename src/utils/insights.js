import { normalizeSearchText } from "./catalog.js";
import { getDramaMoods, MOOD_DEFINITIONS } from "./moods.js";

/**
 * Curated editorial reading lists that apply exact combined catalog filters
 * with a single click, turning 120+ archive entries into guided discovery paths.
 */
const CURATED_COLLECTIONS = Object.freeze([
  {
    id: "short-masterpieces",
    kicker: "Weekend Binge",
    title: "Short Masterpieces",
    subtitle: "Acclaimed limited runs of 20 episodes or fewer.",
    filterPatch: {
      region: "All",
      country: "All",
      dub: "All",
      genre: "All",
      mood: "All",
      era: "All",
      ratingRange: "8.9-9.1",
      sort: "shortest",
      query: ""
    },
    matchFn: (d) => d.episodes <= 20 && d.rating >= 8.7
  },
  {
    id: "urdu-ottoman-epics",
    kicker: "Grand Period",
    title: "Urdu-Dubbed Historical Epics",
    subtitle: "Sweeping empires, treaties, and palace strategy with Urdu dubs.",
    filterPatch: {
      region: "All",
      country: "All",
      dub: "Urdu Dubbed",
      genre: "Historical",
      mood: "political-intrigue",
      era: "All",
      ratingRange: "All",
      sort: "rating",
      query: ""
    },
    matchFn: (d) => d.dubs.includes("Urdu Dubbed") && d.genres.includes("Historical")
  },
  {
    id: "quiet-poetic",
    kicker: "Late Night",
    title: "Quiet & Poetic Classics",
    subtitle: "Melancholic writing, longing, and unforgettable performances.",
    filterPatch: {
      region: "All",
      country: "All",
      dub: "All",
      genre: "All",
      mood: "melancholic",
      era: "All",
      ratingRange: "9.2+",
      sort: "rating",
      query: ""
    },
    matchFn: (d) => getDramaMoods(d).includes("melancholic") && d.rating >= 8.9
  },
  {
    id: "fresh-2025-2026",
    kicker: "Now Showing",
    title: "2025–2026 Essential Premieres",
    subtitle: "The newest standout dramas across Pakistan, Turkey, and MENA.",
    filterPatch: {
      region: "All",
      country: "All",
      dub: "All",
      genre: "All",
      mood: "All",
      era: "2025-2026",
      ratingRange: "All",
      sort: "newest",
      query: ""
    },
    matchFn: (d) => d.year >= 2025
  }
]);

const ERA_CHAPTERS = Object.freeze([
  { id: "classic", label: "2000–2009", title: "Classics", minYear: 0, maxYear: 2009 },
  { id: "2010-2019", label: "2010–2019", title: "Golden Decade", minYear: 2010, maxYear: 2019 },
  { id: "2020-2024", label: "2020–2024", title: "Global Wave", minYear: 2020, maxYear: 2024 },
  { id: "2025-2026", label: "2025–2026", title: "Latest Era", minYear: 2025, maxYear: 2035 }
]);

/**
 * Estimates typical episode runtime (in minutes) by television tradition
 * so watch-hour calculations stay realistic across Pakistani, Turkish, and MENA formats.
 */
function estimateMinutesPerEpisode(region, episodes = 0) {
  if (region === "Turkish") {
    // Traditional weekly Turkish dizi run ~120 min; shorter streaming editions run ~50 min.
    return episodes > 0 && episodes <= 12 ? 52 : 95;
  }
  if (region === "Pakistani") {
    return 40;
  }
  return 45;
}

function estimateTotalHours(drama) {
  if (!drama) return 0;
  const mins = (Number(drama.episodes) || 0) * estimateMinutesPerEpisode(drama.region, drama.episodes);
  return Math.round((mins / 60) * 10) / 10;
}

function buildEraTimeline(dramas = []) {
  return ERA_CHAPTERS.map((chapter) => {
    const items = dramas.filter((d) => d.year >= chapter.minYear && d.year <= chapter.maxYear);
    const avgRating =
      items.length > 0
        ? Number((items.reduce((sum, d) => sum + d.rating, 0) / items.length).toFixed(2))
        : 0;
    const pakistaniCount = items.filter((d) => d.region === "Pakistani").length;
    const turkishCount = items.filter((d) => d.region === "Turkish").length;
    const menaCount = items.filter((d) => d.region === "Middle Eastern").length;
    const topDrama =
      items.slice().sort((a, b) => b.rating - a.rating || b.year - a.year)[0] || null;
    return {
      ...chapter,
      count: items.length,
      avgRating,
      pakistaniCount,
      turkishCount,
      menaCount,
      topDrama
    };
  });
}

function buildCuratedCollectionSummaries(dramas = []) {
  return CURATED_COLLECTIONS.map((col) => {
    const matched = dramas
      .filter((d) => col.matchFn(d))
      .sort((a, b) => b.rating - a.rating || b.year - a.year);
    return {
      ...col,
      count: matched.length,
      leadDrama: matched[0] || null,
      previewDramas: matched.slice(0, 3)
    };
  });
}

function buildWatchlistInsights(entries = [], dramasById = new Map()) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  let episodesWatchedTotal = 0;
  let episodesPlannedTotal = 0;
  let estimatedHoursWatched = 0;
  let estimatedHoursRemaining = 0;
  let completedCount = 0;
  let watchingCount = 0;
  let planCount = 0;
  let droppedCount = 0;
  let ratedSum = 0;
  let ratedCount = 0;
  let archiveSum = 0;
  let archiveCount = 0;

  const regionCounts = new Map([
    ["Pakistani", 0],
    ["Turkish", 0],
    ["Middle Eastern", 0]
  ]);
  const moodCounts = new Map();
  const moodLabels = new Map(MOOD_DEFINITIONS.map((m) => [m.id, m.label]));

  for (const entry of safeEntries) {
    const drama = dramasById.get(entry.dramaId);
    const totalEps = Math.max(0, Number(entry.episodes) || 0);
    const watchedEps = Math.max(0, Math.min(totalEps || Infinity, Number(entry.episodesWatched) || 0));
    episodesWatchedTotal += watchedEps;
    episodesPlannedTotal += totalEps;

    const minPerEp = estimateMinutesPerEpisode(entry.region, totalEps);
    estimatedHoursWatched += (watchedEps * minPerEp) / 60;
    if (entry.watchStatus !== "dropped" && entry.watchStatus !== "completed") {
      estimatedHoursRemaining += (Math.max(0, totalEps - watchedEps) * minPerEp) / 60;
    }

    if (entry.watchStatus === "completed") completedCount += 1;
    else if (entry.watchStatus === "watching") watchingCount += 1;
    else if (entry.watchStatus === "dropped") droppedCount += 1;
    else planCount += 1;

    if (entry.userRating > 0) {
      ratedSum += entry.userRating;
      ratedCount += 1;
    }
    const baseRating = Number(drama?.rating ?? entry.rating ?? 0);
    if (baseRating > 0) {
      archiveSum += baseRating;
      archiveCount += 1;
    }

    if (regionCounts.has(entry.region)) {
      regionCounts.set(entry.region, regionCounts.get(entry.region) + 1);
    }

    if (drama) {
      for (const moodId of getDramaMoods(drama)) {
        moodCounts.set(moodId, (moodCounts.get(moodId) || 0) + 1);
      }
    }
  }

  const regionBreakdown = Array.from(regionCounts.entries()).map(([region, count]) => ({
    region,
    shortLabel: region === "Middle Eastern" ? "MENA" : region,
    count,
    sharePct: safeEntries.length > 0 ? Math.round((count / safeEntries.length) * 100) : 0
  }));

  const topMoods = Array.from(moodCounts.entries())
    .map(([id, count]) => ({
      id,
      label: moodLabels.get(id) || id,
      count,
      sharePct: safeEntries.length > 0 ? Math.round((count / safeEntries.length) * 100) : 0
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 5);

  const completionPct =
    episodesPlannedTotal > 0
      ? Math.min(100, Math.round((episodesWatchedTotal / episodesPlannedTotal) * 100))
      : 0;

  return {
    totalSaved: safeEntries.length,
    completedCount,
    watchingCount,
    planCount,
    droppedCount,
    episodesWatchedTotal,
    episodesPlannedTotal,
    completionPct,
    estimatedHoursWatched: Math.round(estimatedHoursWatched * 10) / 10,
    estimatedHoursRemaining: Math.round(estimatedHoursRemaining * 10) / 10,
    avgPersonalRating: ratedCount > 0 ? Number((ratedSum / ratedCount).toFixed(2)) : 0,
    ratedCount,
    avgArchiveRating: archiveCount > 0 ? Number((archiveSum / archiveCount).toFixed(2)) : 0,
    regionBreakdown,
    topMoods
  };
}

function getCompareWinnerSummary(dramas = []) {
  if (!Array.isArray(dramas) || dramas.length < 2) {
    return { highestRatedId: null, shortestRunId: null, newestId: null, sharedMoods: [] };
  }
  const highestRated = dramas.slice().sort((a, b) => b.rating - a.rating || b.year - a.year)[0];
  const shortestRun = dramas
    .slice()
    .sort((a, b) => estimateTotalHours(a) - estimateTotalHours(b) || a.episodes - b.episodes)[0];
  const newest = dramas.slice().sort((a, b) => b.year - a.year || b.rating - a.rating)[0];

  const moodSets = dramas.map((d) => new Set(getDramaMoods(d)));
  const sharedMoodIds = Array.from(moodSets[0]).filter((m) => moodSets.every((s) => s.has(m)));
  const moodLabels = new Map(MOOD_DEFINITIONS.map((m) => [m.id, m.label]));

  return {
    highestRatedId: highestRated.id,
    shortestRunId: shortestRun.id,
    newestId: newest.id,
    sharedMoods: sharedMoodIds.map((id) => moodLabels.get(id) || id)
  };
}

function filterWatchlistEntries(entries = [], statusFilter = "all", sortMode = "recent", query = "") {
  const cleanQuery = normalizeSearchText(String(query || "").trim());
  const filtered = entries.filter((item) => {
    if (statusFilter !== "all" && item.watchStatus !== statusFilter) {
      return false;
    }
    if (cleanQuery) {
      const hay = normalizeSearchText(
        [item.title, item.region, item.country, item.network, item.notes].join(" ")
      );
      if (!hay.includes(cleanQuery)) return false;
    }
    return true;
  });

  const sorted = filtered.slice();
  switch (sortMode) {
    case "rating":
      sorted.sort((a, b) => (b.userRating || 0) - (a.userRating || 0) || b.rating - a.rating);
      break;
    case "remaining":
      sorted.sort(
        (a, b) =>
          Math.max(0, a.episodes - a.episodesWatched) -
            Math.max(0, b.episodes - b.episodesWatched) || b.rating - a.rating
      );
      break;
    case "title":
      sorted.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case "recent":
    default:
      sorted.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
      break;
  }
  return sorted;
}

export {
  CURATED_COLLECTIONS,
  ERA_CHAPTERS,
  buildCuratedCollectionSummaries,
  buildEraTimeline,
  buildWatchlistInsights,
  estimateMinutesPerEpisode,
  estimateTotalHours,
  filterWatchlistEntries,
  getCompareWinnerSummary
};
