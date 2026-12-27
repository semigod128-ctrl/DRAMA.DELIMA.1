import { normalizeSearchText } from "./catalog.js";
import { MOOD_DEFINITIONS } from "./moods.js";
import { CURATED_COLLECTIONS } from "./insights.js";

/**
 * Builds grouped command-palette results across dramas, creative credits,
 * moods, countries, curated collections, and navigation actions.
 */
function buildCommandPaletteResults(dramas = [], query = "", context = {}) {
  const q = normalizeSearchText(String(query || "").trim());
  const actions = [
    {
      id: "action-pick-random",
      type: "action",
      title: "Pick a drama for me",
      subtitle: "Open a random selection matching active archive filters",
      action: "random"
    },
    {
      id: "action-watchlist",
      type: "action",
      title: "Go to Watchlist & Viewing Folio",
      subtitle: `${context.watchlistCount || 0} saved title${context.watchlistCount === 1 ? "" : "s"}`,
      action: "tab",
      value: "watchlist"
    },
    {
      id: "action-feed",
      type: "action",
      title: "Go to Daily Feed & Broadcast Timings",
      subtitle: "Countdowns across PKT, TRT, AST, and EET",
      action: "tab",
      value: "feed"
    },
    {
      id: "action-discover",
      type: "action",
      title: "Go to Discover Archive",
      subtitle: "Browse hero pick, country index, and catalog",
      action: "tab",
      value: "discover"
    },
    {
      id: "action-theme",
      type: "action",
      title: context.theme === "dark" ? "Switch to Light Edition" : "Switch to Dark Edition",
      subtitle: "Toggle editorial paper vs midnight palette",
      action: "theme"
    }
  ];

  const matchedActions = actions.filter((item) => {
    if (!q) return true;
    return normalizeSearchText(`${item.title} ${item.subtitle}`).includes(q);
  });

  const matchedCollections = CURATED_COLLECTIONS.filter((col) => {
    if (!q) return true;
    return normalizeSearchText(`${col.title} ${col.kicker} ${col.subtitle}`).includes(q);
  }).map((col) => ({
    id: `collection-${col.id}`,
    type: "collection",
    title: col.title,
    subtitle: `${col.kicker} · ${col.subtitle}`,
    collection: col
  }));

  const matchedMoods = MOOD_DEFINITIONS.filter((mood) => {
    if (!q) return false;
    return normalizeSearchText(`${mood.label} ${mood.description}`).includes(q);
  }).map((mood) => ({
    id: `mood-${mood.id}`,
    type: "mood",
    title: mood.label,
    subtitle: mood.description,
    moodId: mood.id
  }));

  const matchedDramas = [];
  const creditCounts = new Map();

  for (const drama of dramas) {
    if (q) {
      const titleNorm = normalizeSearchText(drama.title);
      const origNorm = normalizeSearchText(drama.originalTitle || "");
      const metaNorm = normalizeSearchText(
        [
          drama.country,
          drama.region,
          drama.network,
          drama.director,
          drama.writer,
          ...(drama.leadCast || []),
          ...(drama.genres || [])
        ].join(" ")
      );
      if (titleNorm.includes(q) || origNorm.includes(q) || metaNorm.includes(q)) {
        const rank = titleNorm.startsWith(q) ? 3 : titleNorm.includes(q) ? 2 : 1;
        matchedDramas.push({ drama, rank });
      }

      const creditCandidates = [
        ...(drama.leadCast || []).map((name) => ({ name, role: "Actor" })),
        { name: drama.director, role: "Director" },
        { name: drama.writer, role: "Writer" },
        { name: drama.network, role: "Network" }
      ];
      for (const c of creditCandidates) {
        if (!c.name) continue;
        const norm = normalizeSearchText(c.name);
        if (norm.includes(q) && norm !== "tba" && norm !== "various") {
          const key = `${c.role}:${c.name}`;
          creditCounts.set(key, {
            id: `credit-${key}`,
            type: "credit",
            title: c.name,
            subtitle: `${c.role} · Filter catalog`,
            creditName: c.name,
            count: (creditCounts.get(key)?.count || 0) + 1
          });
        }
      }
    } else if (matchedDramas.length < 6) {
      matchedDramas.push({ drama, rank: drama.rating });
    }
  }

  matchedDramas.sort((a, b) => b.rank - a.rank || b.drama.rating - a.drama.rating);
  const topDramas = matchedDramas.slice(0, q ? 8 : 5).map(({ drama }) => ({
    id: `drama-${drama.id}`,
    type: "drama",
    title: drama.title,
    subtitle: `${drama.region} · ${drama.year} · ${drama.rating.toFixed(1)}/10 · ${drama.episodes} eps`,
    drama
  }));

  const topCredits = Array.from(creditCounts.values())
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, 5)
    .map((c) => ({
      ...c,
      subtitle: `${c.subtitle} (${c.count} ${c.count === 1 ? "title" : "titles"})`
    }));

  const groups = [];
  if (topDramas.length > 0) groups.push({ id: "dramas", label: "Dramas", items: topDramas });
  if (topCredits.length > 0) {
    groups.push({ id: "credits", label: "Cast, Creators & Networks", items: topCredits });
  }
  if (matchedMoods.length > 0) groups.push({ id: "moods", label: "Moods", items: matchedMoods });
  if (matchedCollections.length > 0) {
    groups.push({ id: "collections", label: "Curated Lists", items: matchedCollections });
  }
  if (matchedActions.length > 0) groups.push({ id: "actions", label: "Quick Actions", items: matchedActions });

  return {
    groups,
    flatItems: groups.flatMap((g) => g.items)
  };
}

export { buildCommandPaletteResults };
