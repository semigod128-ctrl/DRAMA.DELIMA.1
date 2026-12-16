import test from "node:test";
import assert from "node:assert/strict";
import {
  getHttpsUpgradeUrl,
  inspectTransportSecurity,
  isLoopbackHostname,
  upgradeUrlToHttps
} from "./https.js";
import { buildShareableDramaUrl } from "./hashRouter.js";
import { resolveAssetUrl } from "./assets.js";
import { normalizeTvMazeShow } from "./webArchive.js";
import { runSecurityAndHealthScan, upgradeAllowlistedMediaUrl } from "./selfHealing.js";

test("isLoopbackHostname identifies local development hosts without affecting public hosts", () => {
  assert.equal(isLoopbackHostname("localhost"), true);
  assert.equal(isLoopbackHostname("127.0.0.1"), true);
  assert.equal(isLoopbackHostname("127.0.0.42"), true);
  assert.equal(isLoopbackHostname("[::1]"), true);
  assert.equal(isLoopbackHostname("dramadelima.github.io"), false);
  assert.equal(isLoopbackHostname("example.com"), false);
});

test("getHttpsUpgradeUrl redirects public HTTP origins to HTTPS while leaving HTTPS and localhost untouched", () => {
  assert.equal(
    getHttpsUpgradeUrl("http://user.github.io/drama-delima/#drama/parizaad"),
    "https://user.github.io/drama-delima/#drama/parizaad"
  );
  assert.equal(getHttpsUpgradeUrl("https://user.github.io/drama-delima/"), null);
  assert.equal(getHttpsUpgradeUrl("http://localhost:3000/#discover"), null);
  assert.equal(getHttpsUpgradeUrl("http://127.0.0.1:4173/#feed"), null);
});

test("upgradeUrlToHttps and upgradeAllowlistedMediaUrl upgrade trusted HTTP media URLs and block untrusted ones", () => {
  assert.equal(
    upgradeAllowlistedMediaUrl("http://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg"),
    "https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg"
  );
  assert.equal(
    upgradeAllowlistedMediaUrl("http://lh3.googleusercontent.com/a/avatar"),
    "https://lh3.googleusercontent.com/a/avatar"
  );
  assert.equal(upgradeAllowlistedMediaUrl("http://untrusted.example.com/poster.jpg"), "");
  assert.equal(upgradeUrlToHttps("javascript:alert(1)"), "");
  assert.equal(
    resolveAssetUrl("http://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg", "./"),
    "https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg"
  );
});

test("buildShareableDramaUrl and normalizeTvMazeShow enforce HTTPS output", () => {
  assert.equal(
    buildShareableDramaUrl("http://user.github.io/drama-delima/#watchlist", "parizaad"),
    "https://user.github.io/drama-delima/#drama/parizaad"
  );
  assert.equal(
    buildShareableDramaUrl("http://localhost:3000/#watchlist", "parizaad"),
    "http://localhost:3000/#drama/parizaad"
  );
  const mapped = normalizeTvMazeShow({
    id: 99123,
    name: "Test Drama",
    language: "Turkish",
    type: "Scripted",
    premiered: "2025-01-10",
    image: {
      medium: "http://static.tvmaze.com/uploads/images/medium_portrait/9/99.jpg"
    }
  });
  assert.ok(mapped);
  assert.equal(
    mapped.posterUrl,
    "https://static.tvmaze.com/uploads/images/medium_portrait/9/99.jpg"
  );
});

test("inspectTransportSecurity and runSecurityAndHealthScan report HTTPS transport check", async () => {
  assert.equal(
    inspectTransportSecurity({ protocol: "https:", hostname: "dramadelima.github.io" }).status,
    "pass"
  );
  assert.equal(
    inspectTransportSecurity({ protocol: "http:", hostname: "localhost" }).status,
    "pass"
  );
  assert.equal(
    inspectTransportSecurity({ protocol: "http:", hostname: "dramadelima.github.io" }).status,
    "warn"
  );

  const { report } = await runSecurityAndHealthScan({
    dramas: [],
    catalogById: new Map(),
    watchlistKey: "w",
    themeKey: "t",
    webCacheKey: "c",
    isFirebaseReady: false,
    isSignedIn: false,
    checkFirestore: async () => ({ ok: true, detail: "ok" }),
    location: { protocol: "https:", hostname: "dramadelima.github.io" }
  });
  const httpsCheck = report.checks.find((c) => c.id === "transport-https");
  assert.ok(httpsCheck);
  assert.equal(httpsCheck.status, "pass");
});
