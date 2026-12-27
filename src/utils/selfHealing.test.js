import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  autoHealBrowserStorage,
  buildDebugReport,
  clearDiagnostics,
  getDiagnostics,
  getFailedPosterUrls,
  inspectRuntimeEnvironment,
  markPosterBroken,
  recordDiagnostic,
  resetBrokenPosterRegistry
} from "./selfHealing.js";

function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    }
  };
}

describe("selfHealing diagnostics & recovery", () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    clearDiagnostics();
    resetBrokenPosterRegistry();
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = originalLocalStorage;
    }
  });

  it("records diagnostics with sanitized metadata and caps history at 80 entries", () => {
    const entry = recordDiagnostic("runtime", "error", "Boom", {
      name: "TypeError",
      email: "reader@example.com",
      authToken: "secret-123",
      detail: "safe context"
    });
    assert.equal(entry.category, "runtime");
    assert.equal(entry.severity, "error");
    assert.equal(entry.meta.email, "[redacted]");
    assert.equal(entry.meta.authToken, "[redacted]");
    assert.equal(entry.meta.detail, "safe context");

    for (let i = 0; i < 90; i += 1) {
      recordDiagnostic("info-test", "info", `Event ${i}`);
    }
    assert.equal(getDiagnostics().length, 80);
    assert.equal(getDiagnostics()[0].message, "Event 89");
  });

  it("tracks broken poster URLs and clears them on reset", () => {
    markPosterBroken("https://static.tvmaze.com/broken-1.jpg");
    markPosterBroken("https://static.tvmaze.com/broken-1.jpg");
    markPosterBroken("https://static.tvmaze.com/broken-2.jpg");
    assert.deepEqual(getFailedPosterUrls(), [
      "https://static.tvmaze.com/broken-1.jpg",
      "https://static.tvmaze.com/broken-2.jpg"
    ]);
    const cleared = resetBrokenPosterRegistry();
    assert.equal(cleared, 2);
    assert.deepEqual(getFailedPosterUrls(), []);
  });

  it("auto-heals invalid theme, corrupt watchlist JSON, bad cache, and corrupt grid preferences", () => {
    const storage = createMemoryStorage({
      "theme-key": "neon-purple",
      "watchlist-key": "{not valid json",
      "cache-key": "1234",
      "grid-key": "{broken"
    });
    globalThis.localStorage = storage;

    const result = autoHealBrowserStorage(
      new Map(),
      "watchlist-key",
      "theme-key",
      "cache-key",
      "grid-key"
    );

    assert.equal(result.repairedCount, 4);
    assert.equal(storage.getItem("theme-key"), "light");
    assert.equal(storage.getItem("watchlist-key"), null);
    assert.equal(storage.getItem("cache-key"), null);
    assert.ok(result.healedGridPrefs);
    assert.equal(JSON.parse(storage.getItem("grid-key")).layout, "grid");
    assert.equal(result.notes.length, 4);
  });

  it("normalizes out-of-range grid preference values", () => {
    const storage = createMemoryStorage({
      "grid-key": JSON.stringify({
        layout: "invalid",
        mobileColumns: 99,
        desktopColumns: 3,
        posterAspect: "gallery",
        density: "comfortable",
        showSynopsis: true,
        showSchedule: true,
        showDubs: true
      })
    });
    globalThis.localStorage = storage;

    const result = autoHealBrowserStorage(
      new Map(),
      "watchlist-key",
      "theme-key",
      "cache-key",
      "grid-key"
    );
    assert.equal(result.repairedCount, 1);
    assert.equal(result.healedGridPrefs.layout, "grid");
    assert.equal(result.healedGridPrefs.mobileColumns, 2);
  });

  it("builds a runtime environment snapshot and redacted debug JSON bundle", () => {
    globalThis.localStorage = createMemoryStorage({
      "dramadelima-theme": "dark"
    });
    recordDiagnostic("pwa", "info", "SW registered.");
    markPosterBroken("https://static.tvmaze.com/missing.jpg");

    const env = inspectRuntimeEnvironment();
    assert.equal(env.storageKeyCount, 1);
    assert.equal(env.brokenPosterCount, 1);
    assert.deepEqual(env.failedPosterUrls, ["https://static.tvmaze.com/missing.jpg"]);

    const bundle = buildDebugReport({
      environment: env,
      scanReport: {
        scannedAtIso: "2026-12-27T00:00:00.000Z",
        overallStatus: "healed",
        repairedCount: 0,
        checks: [{ id: "c1", area: "Catalog", status: "pass", detail: "OK" }]
      },
      events: getDiagnostics(),
      appContext: {
        activeTab: "discover",
        email: "hidden@example.com",
        watchlistCount: 3
      }
    });

    assert.equal(bundle.app, "DRAMA.DELIMA");
    assert.equal(bundle.schemaVersion, 1);
    assert.equal(bundle.context.email, "[redacted]");
    assert.equal(bundle.context.watchlistCount, 3);
    assert.equal(bundle.healthScan.checks.length, 1);
    assert.ok(bundle.diagnostics.length >= 2);
  });
});
