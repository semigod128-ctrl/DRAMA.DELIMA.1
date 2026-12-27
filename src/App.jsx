import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { DRAMAS } from "./data/dramas";
import {
  buildCountryGenreIndex,
  buildDailyFeed,
  countByRegion,
  filterAndSortDramas,
  getDailyPick,
  getUniqueGenres,
  normalizeWatchlistEntry
} from "./utils/catalog";
import { countByMood } from "./utils/moods";
import { pickRandomDrama } from "./utils/recommendations";
import { mergeWatchlistEntries } from "./utils/watchlistBackup";
import {
  autoHealBrowserStorage,
  resetBrokenPosterRegistry,
  runSecurityAndHealthScan
} from "./utils/selfHealing";
import {
  DEFAULT_GRID_PREFERENCES,
  GRID_PREFS_STORAGE_KEY,
  loadGridPreferences,
  saveGridPreferences
} from "./utils/gridPreferences";
import { buildHashRoute, parseHashRoute } from "./utils/hashRouter";
import {
  buildDramaDedupeKey,
  buildExistingDramaKeys,
  clearWebLibrary,
  loadSavedWebLibrary,
  saveWebLibrary,
  WEB_ARCHIVE_CACHE_KEY
} from "./utils/webArchive";
import {
  checkFirestoreHealth,
  deleteCloudWatchlistItem,
  describeAuthError,
  ensureReaderProfile,
  isFirebaseReady,
  saveCloudWatchlistItem,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  subscribeCloudWatchlist,
  updateCloudTheme,
  updateCloudWatchlistTracking
} from "./lib/firebase";
import { Header } from "./components/Header";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { DailyPickHero } from "./components/DailyPickHero";
import { CountryGenreSection } from "./components/CountryGenreSection";
import { CatalogSection } from "./components/CatalogSection";
import { DailyFeedView } from "./components/DailyFeedView";
import { WatchlistView } from "./components/WatchlistView";
import { DramaDetailDialog } from "./components/DramaDetailDialog";
import { MaintenanceDialog } from "./components/MaintenanceDialog";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { CommandPalette } from "./components/CommandPalette";
import { CuratedShelf } from "./components/CuratedShelf";
import { CompareTray } from "./components/CompareTray";
import { CompareDialog } from "./components/CompareDialog";
import { Footer } from "./components/Footer";
const WATCHLIST_STORAGE_KEY = "dramadelima-watchlist-v1";
const THEME_STORAGE_KEY = "dramadelima-theme";
const DEFAULT_FILTERS = {
  query: "",
  region: "All",
  country: "All",
  dub: "All",
  genre: "All",
  mood: "All",
  era: "All",
  ratingRange: "All",
  sort: "editorial"
};
function readInitialTheme() {
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) {
    return "dark";
  }
  return "light";
}
function readLocalWatchlist(catalogById) {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const list = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of parsed) {
      const normalized = normalizeWatchlistEntry(item, catalogById);
      if (normalized && !seen.has(normalized.dramaId)) {
        seen.add(normalized.dramaId);
        list.push(normalized);
      }
    }
    return list;
  } catch {
    return [];
  }
}
function writeLocalWatchlist(entries) {
  try {
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(entries));
  } catch {
  }
}
function App() {
  const [webDramas, setWebDramas] = useState(() => loadSavedWebLibrary());
  const allDramas = useMemo(() => {
    if (webDramas.length === 0) return DRAMAS;
    const seen = buildExistingDramaKeys(DRAMAS);
    const extras = [];
    for (const d of webDramas) {
      const titleKey = buildDramaDedupeKey(d.title);
      if (seen.has(d.id) || titleKey && seen.has(titleKey)) continue;
      seen.add(d.id);
      if (titleKey) seen.add(titleKey);
      extras.push(d);
    }
    return [...DRAMAS, ...extras];
  }, [webDramas]);
  const existingDramaKeys = useMemo(() => buildExistingDramaKeys(allDramas), [allDramas]);
  const dramasById = useMemo(
    () => new Map(allDramas.map((d) => [d.id, d])),
    [allDramas]
  );
  const dramasByIdRef = useRef(dramasById);
  dramasByIdRef.current = dramasById;
  const genres = useMemo(() => getUniqueGenres(allDramas), [allDramas]);
  const regionCounts = useMemo(() => countByRegion(allDramas), [allDramas]);
  const countrySummaries = useMemo(() => buildCountryGenreIndex(allDramas), [allDramas]);
  const initialRoute = useMemo(
    () => parseHashRoute(typeof window !== "undefined" ? window.location.hash : ""),
    []
  );
  const [activeTab, setActiveTab] = useState(initialRoute.tab);
  const [dayOffset, setDayOffset] = useState(0);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [gridPrefs, setGridPrefs] = useState(() => loadGridPreferences());
  const [feedRegion, setFeedRegion] = useState("All");
  const [selectedDrama, setSelectedDrama] = useState(
    () => initialRoute.dramaId ? dramasById.get(initialRoute.dramaId) ?? null : null
  );
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [compareDialogOpen, setCompareDialogOpen] = useState(false);
  const [theme, setTheme] = useState(readInitialTheme);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const [watchlist, setWatchlist] = useState(() => {
    const initialMap = new Map(DRAMAS.map((d) => [d.id, d]));
    const heal = autoHealBrowserStorage(
      initialMap,
      WATCHLIST_STORAGE_KEY,
      THEME_STORAGE_KEY,
      WEB_ARCHIVE_CACHE_KEY,
      GRID_PREFS_STORAGE_KEY
    );
    if (heal.repairedCount > 0 && heal.healedWatchlist.length > 0) {
      return heal.healedWatchlist;
    }
    return readLocalWatchlist(initialMap);
  });
  const [user, setUser] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [toast, setToast] = useState("");
  const toastTimerRef = useRef(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast("");
      toastTimerRef.current = null;
    }, 2600);
  }, []);
  useEffect(() => {
    const syncFromHash = () => {
      const parsed = parseHashRoute(window.location.hash);
      if (parsed.dramaId) {
        const match = dramasByIdRef.current.get(parsed.dramaId);
        if (match) {
          setSelectedDrama(match);
          return;
        }
      }
      setSelectedDrama(null);
      setActiveTab(parsed.tab);
    };
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("popstate", syncFromHash);
    return () => {
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("popstate", syncFromHash);
    };
  }, []);
  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 560);
    };
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (event.key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !(document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement || document.activeElement instanceof HTMLSelectElement || document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable)) {
        event.preventDefault();
        setActiveTab("discover");
        window.setTimeout(() => {
          const el = document.getElementById("catalog-search");
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            el.focus();
          }
        }, 40);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
    }
    const meta = document.getElementById("meta-theme-color");
    if (meta) {
      meta.setAttribute("content", theme === "dark" ? "#111214" : "#f9f8f4");
    }
  }, [theme]);
  useEffect(() => {
    saveGridPreferences(gridPrefs);
  }, [gridPrefs]);
  useEffect(() => {
    let active = true;
    let unsubscribeWatchlist = null;
    const unsubscribeAuth = subscribeAuth((nextUser) => {
      if (!active) return;
      if (unsubscribeWatchlist) {
        unsubscribeWatchlist();
        unsubscribeWatchlist = null;
      }
      setUser(nextUser);
      setAuthBusy(false);
      if (!nextUser) {
        setWatchlist(readLocalWatchlist(dramasByIdRef.current));
        return;
      }
      const guestSnapshot = readLocalWatchlist(dramasByIdRef.current);
      let guestMerged = false;
      ensureReaderProfile({ theme: themeRef.current, defaultRegion: "All" }).then((profile) => {
        if (!active) return;
        if (profile && (profile.theme === "dark" || profile.theme === "light")) {
          setTheme(profile.theme);
        }
        unsubscribeWatchlist = subscribeCloudWatchlist(
          nextUser.uid,
          (cloudRaw) => {
            if (!active) return;
            const catalogMap = dramasByIdRef.current;
            const merged = [];
            const seen = /* @__PURE__ */ new Set();
            for (const raw of cloudRaw) {
              const clean = normalizeWatchlistEntry(raw, catalogMap);
              if (clean && !seen.has(clean.dramaId)) {
                seen.add(clean.dramaId);
                merged.push(clean);
              }
            }
            if (!guestMerged && guestSnapshot.length > 0) {
              guestMerged = true;
              const toUpload = [];
              for (const guestItem of guestSnapshot) {
                if (!seen.has(guestItem.dramaId) && toUpload.length < 25) {
                  seen.add(guestItem.dramaId);
                  merged.unshift(guestItem);
                  toUpload.push(guestItem);
                }
              }
              for (const item of toUpload) {
                void saveCloudWatchlistItem(item).catch(() => {
                });
              }
            }
            setWatchlist(merged);
          },
          () => {
            if (active) {
              setNotice(
                "Live cloud sync paused. Changes remain saved locally until reconnected."
              );
            }
          }
        );
      }).catch(() => {
        if (active) {
          setNotice(
            "Could not sync your cloud profile right now. Changes remain saved in this browser."
          );
        }
      });
    });
    return () => {
      active = false;
      if (unsubscribeWatchlist) unsubscribeWatchlist();
      unsubscribeAuth();
    };
  }, []);
  const dailyPick = useMemo(
    () => getDailyPick(DRAMAS, /* @__PURE__ */ new Date(), dayOffset),
    [dayOffset]
  );
  const dramasForChart = useMemo(
    () => filterAndSortDramas(allDramas, {
      ...filters,
      ratingRange: "All"
    }),
    [allDramas, filters]
  );
  const dramasForMoodCounts = useMemo(
    () => filterAndSortDramas(allDramas, {
      ...filters,
      mood: "All"
    }),
    [allDramas, filters]
  );
  const moodCounts = useMemo(
    () => countByMood(dramasForMoodCounts),
    [dramasForMoodCounts]
  );
  const filteredDramas = useMemo(
    () => filterAndSortDramas(allDramas, filters),
    [allDramas, filters]
  );
  const feedItems = useMemo(
    () => buildDailyFeed(allDramas, feedRegion),
    [allDramas, feedRegion]
  );
  const savedIds = useMemo(
    () => new Set(watchlist.map((entry) => entry.dramaId)),
    [watchlist]
  );
  const watchlistById = useMemo(
    () => new Map(watchlist.map((entry) => [entry.dramaId, entry])),
    [watchlist]
  );
  const comparedIdSet = useMemo(() => new Set(compareIds), [compareIds]);
  const comparedDramas = useMemo(
    () => compareIds.map((id) => dramasById.get(id)).filter(Boolean),
    [compareIds, dramasById]
  );
  const lastRandomPickRef = useRef(null);
  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (user) {
        void updateCloudTheme(next).catch(() => {
        });
      }
      return next;
    });
  }, [user]);
  const handleSignIn = useCallback(() => {
    setAuthBusy(true);
    setNotice("");
    signInWithGoogle().catch((err) => {
      const info = describeAuthError(err);
      if (!info.silent && info.message) {
        setNotice(info.message);
      }
    }).finally(() => {
      setAuthBusy(false);
    });
  }, []);
  const handleSignOut = useCallback(() => {
    setAuthBusy(true);
    signOutAccount().catch(() => {
      setNotice("Could not sign out right now. Please try again.");
    }).finally(() => {
      setAuthBusy(false);
    });
  }, []);
  const handleAddWebDramas = useCallback((items) => {
    setWebDramas((prev) => {
      const seen = buildExistingDramaKeys([...DRAMAS, ...prev]);
      const fresh = [];
      for (const d of items) {
        const titleKey = buildDramaDedupeKey(d.title);
        if (seen.has(d.id) || titleKey && seen.has(titleKey)) continue;
        seen.add(d.id);
        if (titleKey) seen.add(titleKey);
        fresh.push(d);
      }
      if (fresh.length === 0) return prev;
      const next = [...fresh, ...prev];
      saveWebLibrary(next);
      return next;
    });
  }, []);
  const handleToggleWatchlist = useCallback(
    (drama) => {
      const wasSaved = savedIds.has(drama.id);
      setWatchlist((prev) => {
        const exists = prev.some((e) => e.dramaId === drama.id);
        let next;
        if (exists) {
          next = prev.filter((e) => e.dramaId !== drama.id);
          if (user) {
            void deleteCloudWatchlistItem(drama.id).catch(() => {
              setNotice("Cloud removal failed; please retry when online.");
            });
          } else {
            writeLocalWatchlist(next);
          }
        } else {
          const created = normalizeWatchlistEntry(
            {
              dramaId: drama.id,
              watchStatus: "plan",
              userRating: 0,
              episodesWatched: 0,
              notes: "",
              updatedAtMs: Date.now()
            },
            dramasById
          );
          if (!created) return prev;
          next = [created, ...prev];
          if (user) {
            void saveCloudWatchlistItem(created).catch(() => {
              setNotice("Could not save to cloud right now.");
            });
          } else {
            writeLocalWatchlist(next);
          }
        }
        return next;
      });
      showToast(
        wasSaved ? `Removed "${drama.title}" from your watchlist` : `Saved "${drama.title}" to your watchlist`
      );
    },
    [dramasById, savedIds, showToast, user]
  );
  const handleUpdateWatchlistEntry = useCallback(
    (dramaId, patch) => {
      setWatchlist((prev) => {
        const next = prev.map(
          (entry) => entry.dramaId === dramaId ? {
            ...entry,
            ...patch,
            updatedAtMs: Date.now()
          } : entry
        );
        if (user) {
          void updateCloudWatchlistTracking(dramaId, patch).catch(() => {
            setNotice("Could not update cloud progress right now.");
          });
        } else {
          writeLocalWatchlist(next);
        }
        return next;
      });
    },
    [user]
  );
  const handleRemoveWatchlistEntry = useCallback(
    (dramaId) => {
      setWatchlist((prev) => {
        const next = prev.filter((e) => e.dramaId !== dramaId);
        if (user) {
          void deleteCloudWatchlistItem(dramaId).catch(() => {
          });
        } else {
          writeLocalWatchlist(next);
        }
        return next;
      });
    },
    [user]
  );
  const handleImportWatchlistEntries = useCallback(
    (importedEntries) => {
      let summary = { addedCount: 0, updatedCount: 0 };
      setWatchlist((prev) => {
        const res = mergeWatchlistEntries(prev, importedEntries);
        summary = { addedCount: res.addedCount, updatedCount: res.updatedCount };
        if (user) {
          for (const item of res.changedEntries) {
            void saveCloudWatchlistItem(item).catch(() => {
              setNotice("Some restored entries could not sync to cloud yet.");
            });
          }
        } else {
          writeLocalWatchlist(res.merged);
        }
        return res.merged;
      });
      return summary;
    },
    [user]
  );
  const handleRunMaintenanceScan = useCallback(async () => {
    const { report, healedWatchlist, healedGridPrefs } = await runSecurityAndHealthScan({
      dramas: allDramas,
      catalogById: dramasById,
      watchlistKey: WATCHLIST_STORAGE_KEY,
      themeKey: THEME_STORAGE_KEY,
      webCacheKey: WEB_ARCHIVE_CACHE_KEY,
      gridPrefsKey: GRID_PREFS_STORAGE_KEY,
      isFirebaseReady: isFirebaseReady(),
      isSignedIn: Boolean(user),
      checkFirestore: checkFirestoreHealth
    });
    if (healedWatchlist && !user) {
      setWatchlist(healedWatchlist);
    }
    if (healedGridPrefs) {
      setGridPrefs(healedGridPrefs);
    }
    return report;
  }, [allDramas, dramasById, user]);
  const handleManualAutoHeal = useCallback(() => {
    const res = autoHealBrowserStorage(
      dramasById,
      WATCHLIST_STORAGE_KEY,
      THEME_STORAGE_KEY,
      WEB_ARCHIVE_CACHE_KEY,
      GRID_PREFS_STORAGE_KEY
    );
    if (res.repairedCount > 0 && !user) {
      setWatchlist(res.healedWatchlist);
    }
    if (res.healedGridPrefs) {
      setGridPrefs(res.healedGridPrefs);
    }
    return { repairedCount: res.repairedCount, notes: res.notes };
  }, [dramasById, user]);
  const getDebugContext = useCallback(() => ({
    activeTab,
    totalDramas: allDramas.length,
    curatedDramas: DRAMAS.length,
    webLibraryDramas: webDramas.length,
    watchlistCount: watchlist.length,
    theme,
    signedIn: Boolean(user),
    gridLayout: gridPrefs.layout
  }), [activeTab, allDramas.length, webDramas.length, watchlist.length, theme, user, gridPrefs.layout]);
  const handleResetCaches = useCallback(() => {
    const clearedPosters = resetBrokenPosterRegistry();
    try {
      localStorage.removeItem(WEB_ARCHIVE_CACHE_KEY);
    } catch {
    }
    clearWebLibrary();
    setWebDramas([]);
    return { clearedPosters };
  }, []);
  const handleOpenDrama = useCallback((drama) => {
    setSelectedDrama(drama);
    const nextHash = buildHashRoute(activeTab, drama.id);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash);
    }
  }, [activeTab]);
  const handleCloseDrama = useCallback(() => {
    setSelectedDrama(null);
    const nextHash = buildHashRoute(activeTab);
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
  }, [activeTab]);
  const handleSelectTab = useCallback((tab) => {
    setSelectedDrama(null);
    setActiveTab(tab);
    const nextHash = buildHashRoute(tab);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextHash);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const handleSelectMoodFromDialog = useCallback((moodId) => {
    setSelectedDrama(null);
    setActiveTab("discover");
    setFilters((prev) => ({ ...prev, mood: moodId }));
    const nextHash = buildHashRoute("discover");
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
    window.setTimeout(() => {
      const el = document.getElementById("catalog-mood-bar") || document.getElementById("catalog");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);
  }, []);
  const handleSelectCreditFromDialog = useCallback((creditName) => {
    setSelectedDrama(null);
    setActiveTab("discover");
    setFilters((prev) => ({
      ...DEFAULT_FILTERS,
      sort: prev.sort,
      query: creditName
    }));
    const nextHash = buildHashRoute("discover");
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
    showToast(`Filtered archive by "${creditName}"`);
    window.setTimeout(() => {
      const el = document.getElementById("catalog-search") || document.getElementById("catalog");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }, 60);
  }, [showToast]);
  const handlePickRandomDrama = useCallback(() => {
    const picked = pickRandomDrama(filteredDramas, lastRandomPickRef.current);
    if (!picked) return;
    lastRandomPickRef.current = picked.id;
    handleOpenDrama(picked);
    showToast(`Picked from ${filteredDramas.length} matching titles: ${picked.title}`);
  }, [filteredDramas, handleOpenDrama, showToast]);
  const handleToggleCompare = useCallback((drama) => {
    setCompareIds((prev) => {
      if (prev.includes(drama.id)) {
        const next = prev.filter((id) => id !== drama.id);
        if (next.length < 2) setCompareDialogOpen(false);
        return next;
      }
      if (prev.length >= 3) {
        showToast("Compare up to 3 dramas at a time — remove one first");
        return prev;
      }
      const next = [...prev, drama.id];
      showToast(
        next.length === 1
          ? `Added "${drama.title}" — pick 1 more to compare`
          : `Added "${drama.title}" to comparison (${next.length}/3)`
      );
      return next;
    });
  }, [showToast]);
  const handleSelectCollection = useCallback((collection) => {
    setSelectedDrama(null);
    setActiveTab("discover");
    setFilters({ ...DEFAULT_FILTERS, ...collection.filterPatch });
    const nextHash = buildHashRoute("discover");
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
    showToast(`Viewing "${collection.title}"`);
    window.setTimeout(() => {
      const el = document.getElementById("catalog");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }, [showToast]);
  const handleSelectEraFromTimeline = useCallback((era) => {
    setActiveTab("discover");
    setFilters((prev) => ({ ...prev, era }));
    if (era !== "All") {
      window.setTimeout(() => {
        const el = document.getElementById("catalog");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }, []);
  const handleQuickIncrementContinueWatching = useCallback((entry) => {
    const nextEps = Math.min(entry.episodes, (Number(entry.episodesWatched) || 0) + 1);
    const nextStatus = nextEps >= entry.episodes ? "completed" : "watching";
    handleUpdateWatchlistEntry(entry.dramaId, {
      episodesWatched: nextEps,
      watchStatus: nextStatus
    });
    showToast(
      nextEps >= entry.episodes
        ? `Marked "${entry.title}" completed`
        : `Logged episode ${nextEps}/${entry.episodes} of "${entry.title}"`
    );
  }, [handleUpdateWatchlistEntry, showToast]);
  const showCompareTray = comparedDramas.length > 0 && activeTab !== "watchlist" && !selectedDrama && !compareDialogOpen && !commandPaletteOpen;
  return <div className={`min-h-screen flex flex-col bg-[#F9F8F4] text-[#181715] dark:bg-[#111214] dark:text-[#EAE8E3] ${showCompareTray ? "pb-20 sm:pb-24" : ""}`}>
      <a
    href="#main-content"
    className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-[#1D3A72] focus:text-white focus:text-sm"
  >
        Skip to content
      </a>

      <Header
    activeTab={activeTab}
    onSelectTab={handleSelectTab}
    watchlistCount={watchlist.length}
    theme={theme}
    onToggleTheme={handleToggleTheme}
    user={user}
    authBusy={authBusy}
    onSignIn={handleSignIn}
    onSignOut={handleSignOut}
    onOpenCommandPalette={() => setCommandPaletteOpen(true)}
  />

      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
        {notice && <div
    role="status"
    className="mt-4 flex items-center justify-between gap-4 border border-stone-300 dark:border-stone-700 bg-white dark:bg-[#181A1E] rounded-md px-4 py-3 text-xs text-stone-700 dark:text-stone-300"
  >
            <span>{notice}</span>
            <button
    type="button"
    onClick={() => setNotice("")}
    className="font-medium text-[#1D3A72] dark:text-[#8AB0F4] hover:underline whitespace-nowrap"
  >
              Dismiss
            </button>
          </div>}

        {activeTab === "discover" && <>
            <DailyPickHero
    drama={dailyPick}
    dayOffset={dayOffset}
    onStepDay={(delta) => setDayOffset((prev) => prev + delta)}
    onResetToday={() => setDayOffset(0)}
    onOpenDetail={handleOpenDrama}
    isSaved={savedIds.has(dailyPick.id)}
    onToggleWatchlist={handleToggleWatchlist}
    onOpenCommandPalette={() => setCommandPaletteOpen(true)}
    onSelectCredit={handleSelectCreditFromDialog}
  />

            <CuratedShelf
    dramas={allDramas}
    watchlist={watchlist}
    dramasById={dramasById}
    activeEra={filters.era}
    onSelectCollection={handleSelectCollection}
    onSelectEra={handleSelectEraFromTimeline}
    onOpenDetail={handleOpenDrama}
    onQuickIncrementEpisode={handleQuickIncrementContinueWatching}
  />

            <CountryGenreSection
    countrySummaries={countrySummaries}
    activeCountry={filters.country}
    activeGenre={filters.genre}
    onSelectCountryGenre={(country, genre) => setFilters((prev) => ({
      ...prev,
      region: "All",
      country,
      genre
    }))}
    onClearCountry={() => setFilters((prev) => ({
      ...prev,
      country: "All"
    }))}
    onOpenDetail={handleOpenDrama}
  />

            <CatalogSection
    dramas={filteredDramas}
    allDramasForChart={dramasForChart}
    watchlist={watchlist}
    theme={theme}
    totalCount={allDramas.length}
    curatedCount={DRAMAS.length}
    webLibraryCount={allDramas.length - DRAMAS.length}
    existingDramaKeys={existingDramaKeys}
    regionCounts={regionCounts}
    moodCounts={moodCounts}
    genres={genres}
    filters={filters}
    gridPrefs={gridPrefs}
    savedIds={savedIds}
    comparedIds={comparedIdSet}
    onUpdateFilters={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
    onResetFilters={() => setFilters(DEFAULT_FILTERS)}
    onUpdateGridPrefs={(patch) => setGridPrefs((prev) => ({ ...prev, ...patch }))}
    onResetGridPrefs={() => setGridPrefs({ ...DEFAULT_GRID_PREFERENCES })}
    onOpenDetail={handleOpenDrama}
    onToggleWatchlist={handleToggleWatchlist}
    onToggleCompare={handleToggleCompare}
    onOpenCommandPalette={() => setCommandPaletteOpen(true)}
    onAddWebDramas={handleAddWebDramas}
    onPickRandom={handlePickRandomDrama}
  />
          </>}

        {activeTab === "feed" && <DailyFeedView
    feedItems={feedItems}
    regionFilter={feedRegion}
    onChangeRegion={setFeedRegion}
    dramasById={dramasById}
    savedIds={savedIds}
    onOpenDetail={handleOpenDrama}
    onToggleWatchlist={handleToggleWatchlist}
  />}

        {activeTab === "watchlist" && <WatchlistView
    entries={watchlist}
    allDramas={allDramas}
    dramasById={dramasById}
    savedIds={savedIds}
    theme={theme}
    user={user}
    authBusy={authBusy}
    onSignIn={handleSignIn}
    onSignOut={handleSignOut}
    onOpenDetail={handleOpenDrama}
    onToggleWatchlist={handleToggleWatchlist}
    onUpdateEntry={handleUpdateWatchlistEntry}
    onRemoveEntry={handleRemoveWatchlistEntry}
    onImportEntries={handleImportWatchlistEntries}
    onBrowseCatalog={() => handleSelectTab("discover")}
    onFeedback={showToast}
  />}
      </main>

      <Footer
    theme={theme}
    onToggleTheme={handleToggleTheme}
    onOpenMaintenance={() => setMaintenanceOpen(true)}
  />

      <MobileBottomNav
    activeTab={activeTab}
    watchlistCount={watchlist.length}
    searchOpen={commandPaletteOpen}
    onSelectTab={handleSelectTab}
    onOpenSearch={() => setCommandPaletteOpen(true)}
  />

      <OfflineIndicator />

      {showBackToTop && !selectedDrama && !compareDialogOpen && !commandPaletteOpen && <button
    type="button"
    data-testid="back-to-top-btn"
    aria-label="Scroll back to top"
    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    className={`fixed right-4 bottom-20 sm:bottom-6 sm:right-6 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-stone-300 dark:border-stone-700 bg-white/95 dark:bg-[#181A1E]/95 text-stone-800 dark:text-stone-100 shadow-lg backdrop-blur-sm hover:border-[#1D3A72] hover:text-[#1D3A72] dark:hover:border-[#8AB0F4] dark:hover:text-[#8AB0F4] transition-all active:scale-95 ${showCompareTray ? "max-sm:hidden" : ""}`}
  >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
        </button>}

      {showCompareTray && <CompareTray
    dramas={comparedDramas}
    onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
    onClear={() => {
      setCompareIds([]);
      setCompareDialogOpen(false);
    }}
    onOpenCompare={() => setCompareDialogOpen(true)}
  />}

      <CompareDialog
    open={compareDialogOpen}
    dramas={comparedDramas}
    savedIds={savedIds}
    onClose={() => setCompareDialogOpen(false)}
    onRemove={(id) => setCompareIds((prev) => {
      const next = prev.filter((item) => item !== id);
      if (next.length < 2) setCompareDialogOpen(false);
      return next;
    })}
    onOpenDrama={handleOpenDrama}
    onToggleWatchlist={handleToggleWatchlist}
  />

      <CommandPalette
    open={commandPaletteOpen}
    dramas={allDramas}
    watchlistCount={watchlist.length}
    theme={theme}
    onClose={() => setCommandPaletteOpen(false)}
    onOpenDrama={handleOpenDrama}
    onSelectCredit={handleSelectCreditFromDialog}
    onSelectMood={handleSelectMoodFromDialog}
    onSelectCollection={handleSelectCollection}
    onSelectTab={handleSelectTab}
    onPickRandom={handlePickRandomDrama}
    onToggleTheme={handleToggleTheme}
  />

      <DramaDetailDialog
    drama={selectedDrama}
    allDramas={allDramas}
    browseList={filteredDramas}
    isSaved={selectedDrama ? savedIds.has(selectedDrama.id) : false}
    isCompared={selectedDrama ? comparedIdSet.has(selectedDrama.id) : false}
    theme={theme}
    watchlistEntry={selectedDrama ? watchlistById.get(selectedDrama.id) : null}
    onClose={handleCloseDrama}
    onToggleWatchlist={handleToggleWatchlist}
    onUpdateWatchlistEntry={handleUpdateWatchlistEntry}
    onToggleCompare={handleToggleCompare}
    onShareFeedback={showToast}
    onSelectMood={handleSelectMoodFromDialog}
    onSelectCredit={handleSelectCreditFromDialog}
    onOpenDrama={handleOpenDrama}
  />

      <MaintenanceDialog
    open={maintenanceOpen}
    onClose={() => setMaintenanceOpen(false)}
    onRunScan={handleRunMaintenanceScan}
    onAutoHeal={handleManualAutoHeal}
    onResetCaches={handleResetCaches}
    getDebugContext={getDebugContext}
  />

      {toast && <div
    role="status"
    aria-live="polite"
    data-testid="ux-toast"
    className="fixed left-1/2 -translate-x-1/2 bottom-20 sm:bottom-6 z-[60] max-w-[90vw] rounded-md border border-stone-700 dark:border-stone-600 bg-stone-950/95 dark:bg-stone-100/95 px-4 py-2.5 text-xs font-medium text-white dark:text-stone-950 shadow-xl backdrop-blur-sm"
  >
          {toast}
        </div>}
    </div>;
}
export {
  App as default
};
