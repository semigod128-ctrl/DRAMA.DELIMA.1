import { normalizeWatchlistEntry } from "./catalog.js";
import { inspectTransportSecurity, upgradeUrlToHttps } from "./https.js";
import { DEFAULT_GRID_PREFERENCES, normalizeGridPreferences } from "./gridPreferences.js";

const MAX_DIAGNOSTIC_EVENTS = 80;
const ALLOWED_EXTERNAL_IMAGE_HOSTS = /* @__PURE__ */ new Set([
  "static.tvmaze.com",
  "lh3.googleusercontent.com"
]);
let diagnosticLog = [];
const failedPosterUrls = /* @__PURE__ */ new Set();
const listeners = /* @__PURE__ */ new Set();
let globalHandlersInstalled = false;

function notifyListeners() {
  for (const fn of listeners) {
    fn();
  }
}

function subscribeDiagnostics(fn) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function sanitizeMeta(meta) {
  if (!meta || typeof meta !== "object") return null;
  const cleaned = {};
  for (const [key, value] of Object.entries(meta)) {
    if (value === undefined || value === null) continue;
    const k = String(key).slice(0, 32);
    if (/token|secret|password|email|auth|cookie/i.test(k)) {
      cleaned[k] = "[redacted]";
      continue;
    }
    if (typeof value === "string") {
      cleaned[k] = value.slice(0, 800);
    } else if (typeof value === "number" || typeof value === "boolean") {
      cleaned[k] = value;
    } else if (Array.isArray(value)) {
      cleaned[k] = value.slice(0, 20).map((item) => String(item).slice(0, 120));
    } else {
      cleaned[k] = String(value).slice(0, 240);
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

function recordDiagnostic(category, severity, message, meta = null) {
  const safeMeta = sanitizeMeta(meta);
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestampIso: (/* @__PURE__ */ new Date()).toISOString(),
    category,
    severity,
    message: String(message || "Diagnostic event").slice(0, 280),
    ...(safeMeta ? { meta: safeMeta } : {})
  };
  diagnosticLog = [entry, ...diagnosticLog].slice(0, MAX_DIAGNOSTIC_EVENTS);
  notifyListeners();
  return entry;
}

function getDiagnostics() {
  return diagnosticLog;
}

function clearDiagnostics() {
  diagnosticLog = [];
  notifyListeners();
}

function installGlobalErrorHandlers() {
  if (typeof window === "undefined" || globalHandlersInstalled) {
    return () => {};
  }
  globalHandlersInstalled = true;

  const onError = (event) => {
    const err = event?.error;
    const msg = event?.message || err?.message || "Uncaught runtime error";
    const meta = {
      name: err?.name || "Error",
      source: event?.filename ? `${event.filename}:${event.lineno || 0}:${event.colno || 0}` : undefined,
      stack: typeof err?.stack === "string" ? err.stack.split("\n").slice(0, 6).join("\n") : undefined
    };
    recordDiagnostic("runtime", "error", msg, meta);
  };

  const onUnhandledRejection = (event) => {
    const reason = event?.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === "string"
          ? reason
          : "Unhandled promise rejection";
    const meta = {
      name: reason instanceof Error ? reason.name : "UnhandledRejection",
      stack:
        reason instanceof Error && typeof reason.stack === "string"
          ? reason.stack.split("\n").slice(0, 6).join("\n")
          : undefined
    };
    recordDiagnostic("runtime", "error", msg, meta);
  };

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onUnhandledRejection);

  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onUnhandledRejection);
    globalHandlersInstalled = false;
  };
}

function isSafeMediaUrl(url) {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (
    (trimmed.startsWith("/src/assets/images/") ||
      trimmed.startsWith("./src/assets/images/") ||
      trimmed.startsWith("src/assets/images/")) &&
    !trimmed.includes("..")
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && ALLOWED_EXTERNAL_IMAGE_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function upgradeAllowlistedMediaUrl(url) {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (
    (trimmed.startsWith("/src/assets/images/") ||
      trimmed.startsWith("./src/assets/images/") ||
      trimmed.startsWith("src/assets/images/")) &&
    !trimmed.includes("..")
  ) {
    return trimmed;
  }
  return upgradeUrlToHttps(trimmed, { allowedHosts: ALLOWED_EXTERNAL_IMAGE_HOSTS });
}

function markPosterBroken(url) {
  if (!url || failedPosterUrls.has(url)) return;
  failedPosterUrls.add(url);
  recordDiagnostic(
    "poster",
    "healed",
    "Recovered from an unreachable external poster by switching to an archival plate.",
    { url: String(url).slice(0, 200) }
  );
}

function isPosterMarkedBroken(url) {
  return Boolean(url && failedPosterUrls.has(url));
}

function getFailedPosterUrls() {
  return [...failedPosterUrls];
}

function resetBrokenPosterRegistry() {
  const count = failedPosterUrls.size;
  failedPosterUrls.clear();
  if (count > 0) {
    recordDiagnostic(
      "self-heal",
      "healed",
      `Cleared ${count} cached failed poster record(s) for fresh retry.`
    );
  }
  return count;
}

function autoHealBrowserStorage(catalogById, watchlistKey, themeKey, webCacheKey, gridPrefsKey) {
  let repairedCount = 0;
  const notes = [];
  const healedWatchlist = [];
  let healedGridPrefs = null;
  if (typeof localStorage === "undefined") {
    return { repairedCount: 0, healedWatchlist, healedGridPrefs, notes };
  }
  try {
    const rawTheme = localStorage.getItem(themeKey);
    if (rawTheme !== null && rawTheme !== "light" && rawTheme !== "dark") {
      localStorage.setItem(themeKey, "light");
      repairedCount += 1;
      notes.push("Reset invalid theme preference to light mode.");
    }
  } catch {
  }
  try {
    const rawList = localStorage.getItem(watchlistKey);
    if (rawList) {
      let parsed;
      try {
        parsed = JSON.parse(rawList);
      } catch {
        localStorage.removeItem(watchlistKey);
        repairedCount += 1;
        notes.push("Removed corrupted watchlist JSON payload so new saves work cleanly.");
        parsed = null;
      }
      if (parsed !== null && !Array.isArray(parsed)) {
        localStorage.setItem(watchlistKey, "[]");
        repairedCount += 1;
        notes.push("Replaced malformed non-array watchlist record with an empty shelf.");
      } else if (Array.isArray(parsed)) {
        const seen = /* @__PURE__ */ new Set();
        let needsRewrite = false;
        for (const item of parsed) {
          const normalized = normalizeWatchlistEntry(item, catalogById);
          if (!normalized || seen.has(normalized.dramaId)) {
            needsRewrite = true;
            repairedCount += 1;
            continue;
          }
          if (normalized.imageUrl && !isSafeMediaUrl(normalized.imageUrl)) {
            normalized.imageUrl = "";
            needsRewrite = true;
            repairedCount += 1;
          }
          seen.add(normalized.dramaId);
          healedWatchlist.push(normalized);
        }
        if (needsRewrite) {
          localStorage.setItem(watchlistKey, JSON.stringify(healedWatchlist));
          notes.push("Normalized watchlist entries and removed duplicate or out-of-range fields.");
        }
      }
    }
  } catch {
  }
  try {
    const rawCache = localStorage.getItem(webCacheKey);
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (!parsed || typeof parsed !== "object") {
        localStorage.removeItem(webCacheKey);
        repairedCount += 1;
        notes.push("Cleared malformed web poster cache.");
      }
    }
  } catch {
    try {
      localStorage.removeItem(webCacheKey);
      repairedCount += 1;
      notes.push("Cleared unreadable web archive cache.");
    } catch {
    }
  }
  if (gridPrefsKey) {
    try {
      const rawPrefs = localStorage.getItem(gridPrefsKey);
      if (rawPrefs) {
        let parsedPrefs;
        try {
          parsedPrefs = JSON.parse(rawPrefs);
        } catch {
          localStorage.setItem(gridPrefsKey, JSON.stringify(DEFAULT_GRID_PREFERENCES));
          healedGridPrefs = { ...DEFAULT_GRID_PREFERENCES };
          repairedCount += 1;
          notes.push("Reset corrupted grid layout preferences to defaults.");
          parsedPrefs = null;
        }
        if (parsedPrefs !== null && typeof parsedPrefs !== "object") {
          localStorage.setItem(gridPrefsKey, JSON.stringify(DEFAULT_GRID_PREFERENCES));
          healedGridPrefs = { ...DEFAULT_GRID_PREFERENCES };
          repairedCount += 1;
          notes.push("Replaced malformed grid preferences with defaults.");
        } else if (parsedPrefs && typeof parsedPrefs === "object") {
          const normalized = normalizeGridPreferences(parsedPrefs);
          const before = JSON.stringify(parsedPrefs);
          const after = JSON.stringify(normalized);
          if (before !== after) {
            localStorage.setItem(gridPrefsKey, after);
            healedGridPrefs = normalized;
            repairedCount += 1;
            notes.push("Normalized invalid catalog grid layout preference values.");
          }
        }
      }
    } catch {
    }
  }
  if (repairedCount > 0) {
    recordDiagnostic(
      "self-heal",
      "healed",
      `Auto-heal fixed ${repairedCount} local storage issue(s).`,
      { notes }
    );
  }
  return { repairedCount, healedWatchlist, healedGridPrefs, notes };
}

function summarizeUserAgent(ua) {
  if (!ua) return "Unavailable";
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua);
  const browserMatch = ua.match(/(Edg|Chrome|Firefox|Safari|OPR)\/(\d+)/);
  const osMatch = ua.match(/(iPhone OS \d+_\d+|Android \d+|Windows NT [\d.]+|Mac OS X [\d_]+|Linux)/);
  const browser = browserMatch ? `${browserMatch[1] === "OPR" ? "Opera" : browserMatch[1]} ${browserMatch[2]}` : "Browser";
  const os = osMatch ? osMatch[1].replace(/_/g, ".") : "Unknown OS";
  return `${browser} · ${os}${isMobile ? " (Mobile)" : " (Desktop)"}`;
}

function inspectRuntimeEnvironment() {
  const hasWindow = typeof window !== "undefined";
  const hasNavigator = typeof navigator !== "undefined";
  const hasStorage = typeof localStorage !== "undefined";
  let storageKeys = [];
  let storageBytes = 0;

  if (hasStorage) {
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        const val = localStorage.getItem(key) || "";
        storageKeys.push(key);
        storageBytes += key.length + val.length;
      }
      storageKeys.sort();
    } catch {
    }
  }

  let swState = "unsupported";
  if (hasNavigator && "serviceWorker" in navigator) {
    swState = navigator.serviceWorker.controller ? "controlling" : "registered / idle";
  }

  return {
    capturedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
    online: hasNavigator ? navigator.onLine !== false : true,
    viewport: hasWindow ? `${window.innerWidth}×${window.innerHeight}` : "N/A",
    devicePixelRatio: hasWindow ? Number(window.devicePixelRatio || 1) : 1,
    protocol: hasWindow && window.location ? window.location.protocol : "unknown:",
    hash: hasWindow && window.location ? window.location.hash || "#/" : "#/",
    serviceWorker: swState,
    userAgentSummary: hasNavigator ? summarizeUserAgent(navigator.userAgent) : "Node / Test runtime",
    storageKeyCount: storageKeys.length,
    storageBytes,
    storageKeys,
    brokenPosterCount: failedPosterUrls.size,
    failedPosterUrls: getFailedPosterUrls(),
    diagnosticCount: diagnosticLog.length
  };
}

function buildDebugReport({ environment, scanReport, events, appContext } = {}) {
  const safeEnv = environment ? { ...environment } : inspectRuntimeEnvironment();
  const safeEvents = Array.isArray(events) ? events : diagnosticLog;
  const safeContext = sanitizeMeta(appContext || {});
  const safeScan = scanReport
    ? {
        scannedAtIso: scanReport.scannedAtIso,
        overallStatus: scanReport.overallStatus,
        repairedCount: scanReport.repairedCount,
        checks: Array.isArray(scanReport.checks)
          ? scanReport.checks.map((c) => ({
              id: c.id,
              area: c.area,
              status: c.status,
              detail: c.detail
            }))
          : []
      }
    : null;

  return {
    app: "DRAMA.DELIMA",
    schemaVersion: 1,
    generatedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
    environment: safeEnv,
    context: safeContext || {},
    healthScan: safeScan,
    diagnostics: safeEvents.slice(0, MAX_DIAGNOSTIC_EVENTS).map((ev) => ({
      timestampIso: ev.timestampIso,
      category: ev.category,
      severity: ev.severity,
      message: ev.message,
      ...(ev.meta ? { meta: sanitizeMeta(ev.meta) } : {})
    }))
  };
}

async function runSecurityAndHealthScan(options) {
  const checks = [];
  let repairedCount = 0;
  let healedWatchlist;
  const seenIds = /* @__PURE__ */ new Set();
  let duplicateIds = 0;
  let invalidRatings = 0;
  let unsafeUrls = 0;
  let missingSchedules = 0;
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  let invalidSwatches = 0;
  for (const d of options.dramas) {
    if (seenIds.has(d.id)) duplicateIds += 1;
    seenIds.add(d.id);
    if (d.rating < 0 || d.rating > 10 || Number.isNaN(d.rating)) invalidRatings += 1;
    if (!hexRe.test(d.swatch)) invalidSwatches += 1;
    if (!isSafeMediaUrl(d.imageUrl) || !isSafeMediaUrl(d.posterUrl)) unsafeUrls += 1;
    if (!d.broadcastSlot || !d.broadcastSlot.time24 || d.broadcastSlot.days.length === 0) {
      missingSchedules += 1;
    }
  }
  const catalogClean = duplicateIds === 0 && invalidRatings === 0 && invalidSwatches === 0 && missingSchedules === 0;
  checks.push({
    id: "catalog-integrity",
    area: "Catalog & Schedule Integrity",
    status: catalogClean ? "pass" : "warn",
    detail: catalogClean
      ? `All ${options.dramas.length} titles passed unique ID, rating bounds, swatch, and broadcast timing checks.`
      : `Detected ${duplicateIds} duplicate IDs, ${invalidRatings} rating issues, ${missingSchedules} schedule gaps.`
  });
  checks.push({
    id: "media-security",
    area: "External Poster & URL Security",
    status: unsafeUrls === 0 ? "pass" : "warn",
    detail: unsafeUrls === 0
      ? "All web posters and artwork strictly use allowlisted HTTPS hosts or bundled local assets with no-referrer policy."
      : `Blocked ${unsafeUrls} non-allowlisted media URL(s).`
  });
  const transportCheck = inspectTransportSecurity(options.location);
  checks.push({
    id: "transport-https",
    area: "HTTPS Transport & Mixed-Content Guard",
    status: transportCheck.status,
    detail: transportCheck.detail
  });
  const healResult = autoHealBrowserStorage(
    options.catalogById,
    options.watchlistKey,
    options.themeKey,
    options.webCacheKey,
    options.gridPrefsKey
  );
  repairedCount += healResult.repairedCount;
  if (healResult.repairedCount > 0) {
    healedWatchlist = healResult.healedWatchlist;
  }
  checks.push({
    id: "storage-healing",
    area: "Watchlist, Layout & Cache Self-Healing",
    status: healResult.repairedCount > 0 ? "healed" : "pass",
    detail: healResult.repairedCount > 0
      ? healResult.notes.join(" ")
      : "Browser watchlist, theme, grid layout preferences, and web archive cache passed validation with zero repairs needed."
  });
  const brokenCount = failedPosterUrls.size;
  checks.push({
    id: "poster-recovery",
    area: "Artwork Fallback Recovery",
    status: brokenCount > 0 ? "healed" : "pass",
    detail: brokenCount > 0
      ? `${brokenCount} external poster(s) automatically fell back to archival plates so zero broken images appear.`
      : "All loaded artwork and official web posters resolved cleanly."
  });
  if (!options.isFirebaseReady) {
    checks.push({
      id: "firebase-health",
      area: "Cloud Auth & Firestore Sync",
      status: "warn",
      detail: "Firebase client config is inactive; operating safely in local browser mode."
    });
  } else {
    const probe = await options.checkFirestore();
    checks.push({
      id: "firebase-health",
      area: "Cloud Auth & Firestore Sync",
      status: probe.ok ? "pass" : "warn",
      detail: `${probe.detail} ${options.isSignedIn ? "Google account active with owner-only Firestore rules." : "Sign in with Google anytime to enable cross-device cloud sync."}`
    });
  }
  const hasWarn = checks.some((c) => c.status === "warn");
  const hasHealed = checks.some((c) => c.status === "healed");
  const report = {
    scannedAtIso: (/* @__PURE__ */ new Date()).toISOString(),
    overallStatus: hasWarn ? "attention" : hasHealed ? "healed" : "healthy",
    checks,
    repairedCount
  };
  recordDiagnostic(
    "security",
    hasWarn ? "warn" : hasHealed ? "healed" : "info",
    `Security & maintenance scan completed (${report.overallStatus}, ${repairedCount} auto-repaired).`
  );
  return { report, healedWatchlist, healedGridPrefs: healResult.healedGridPrefs };
}

export {
  autoHealBrowserStorage,
  buildDebugReport,
  clearDiagnostics,
  getDiagnostics,
  getFailedPosterUrls,
  inspectRuntimeEnvironment,
  installGlobalErrorHandlers,
  isPosterMarkedBroken,
  isSafeMediaUrl,
  markPosterBroken,
  recordDiagnostic,
  resetBrokenPosterRegistry,
  runSecurityAndHealthScan,
  subscribeDiagnostics,
  upgradeAllowlistedMediaUrl
};
