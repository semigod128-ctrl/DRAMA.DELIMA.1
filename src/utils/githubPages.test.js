import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { normalizeBaseUrl, resolveAssetUrl } from "./assets.js";
import { buildHashRoute, buildShareableDramaUrl, parseHashRoute } from "./hashRouter.js";
import { isSafeMediaUrl } from "./selfHealing.js";
test("resolveAssetUrl converts local image paths safely for root, relative, and GitHub Pages subpaths", () => {
  assert.equal(normalizeBaseUrl("./"), "./");
  assert.equal(normalizeBaseUrl("/drama-delima"), "/drama-delima/");
  assert.equal(
    resolveAssetUrl("/src/assets/images/poster_parizaad_editorial_1797355955710.jpg", "./"),
    "./src/assets/images/poster_parizaad_editorial_1797355955710.jpg"
  );
  assert.equal(
    resolveAssetUrl("/src/assets/images/hero_daily_pick_1797352563941.jpg", "/drama-delima/"),
    "/drama-delima/src/assets/images/hero_daily_pick_1797352563941.jpg"
  );
  assert.equal(
    resolveAssetUrl("https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg", "./"),
    "https://static.tvmaze.com/uploads/images/medium_portrait/1/1.jpg"
  );
  assert.equal(resolveAssetUrl("", "./"), "");
});
test("isSafeMediaUrl allows relative GitHub Pages local assets while blocking traversal and XSS schemes", () => {
  assert.equal(isSafeMediaUrl("./src/assets/images/poster_parizaad_editorial_1797355955710.jpg"), true);
  assert.equal(isSafeMediaUrl("src/assets/images/hero.jpg"), true);
  assert.equal(isSafeMediaUrl("./src/assets/images/../secret.json"), false);
  assert.equal(isSafeMediaUrl("javascript:alert(1)"), false);
});
test("hashRouter parses and builds tab and drama deep links cleanly for GitHub Pages hosting", () => {
  assert.deepEqual(parseHashRoute(""), { tab: "discover", dramaId: null });
  assert.deepEqual(parseHashRoute("#feed"), { tab: "feed", dramaId: null });
  assert.deepEqual(parseHashRoute("#/watchlist"), { tab: "watchlist", dramaId: null });
  assert.deepEqual(parseHashRoute("#drama/parizaad"), { tab: "discover", dramaId: "parizaad" });
  assert.deepEqual(parseHashRoute("#/drama/uzak-sehir?ref=share"), {
    tab: "discover",
    dramaId: "uzak-sehir"
  });
  assert.deepEqual(parseHashRoute("#unknown-route"), { tab: "discover", dramaId: null });
  assert.equal(buildHashRoute("feed"), "#feed");
  assert.equal(buildHashRoute("discover", "parizaad"), "#drama/parizaad");
  assert.equal(
    buildShareableDramaUrl("https://user.github.io/drama-delima/#watchlist", "parizaad"),
    "https://user.github.io/drama-delima/#drama/parizaad"
  );
});
test("dependency manifest and npm lockfile stay in sync with package.json", () => {
  const rootDir = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
  const lockPath = path.join(rootDir, "package-lock.json");
  const docsPath = path.join(rootDir, "DEPENDENCIES.md");
  assert.equal(fs.existsSync(lockPath), true, "package-lock.json must exist for npm ci");
  assert.equal(fs.existsSync(docsPath), true, "DEPENDENCIES.md must exist");
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"));
  const docs = fs.readFileSync(docsPath, "utf8");
  const rootLockDeps = {
    ...(lock.packages?.[""]?.dependencies || {}),
    ...(lock.packages?.[""]?.devDependencies || {})
  };
  for (const depName of [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {})
  ]) {
    assert.ok(depName in rootLockDeps, `${depName} should be locked in package-lock.json`);
    assert.ok(docs.includes(`\`${depName}\``), `${depName} should be documented in DEPENDENCIES.md`);
  }
  for (const [pkgPath, meta] of Object.entries(lock.packages || {})) {
    if (!pkgPath || meta.inBundle || meta.link) continue;
    assert.ok(meta.resolved, `${pkgPath} must have a resolved tarball URL in package-lock.json`);
    assert.ok(meta.integrity, `${pkgPath} must have an integrity hash in package-lock.json`);
  }
});
