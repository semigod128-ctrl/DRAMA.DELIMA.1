import test from "node:test";
import assert from "node:assert/strict";
import { DRAMAS } from "../data/dramas.js";
import {
  buildCuratedCollectionSummaries,
  buildEraTimeline,
  buildWatchlistInsights,
  estimateMinutesPerEpisode,
  estimateTotalHours,
  filterWatchlistEntries,
  getCompareWinnerSummary
} from "./insights.js";

test("estimateMinutesPerEpisode and estimateTotalHours handle regional formats accurately", () => {
  assert.equal(estimateMinutesPerEpisode("Pakistani", 30), 40);
  assert.equal(estimateMinutesPerEpisode("Turkish", 10), 52);
  assert.equal(estimateMinutesPerEpisode("Turkish", 150), 95);
  assert.equal(estimateMinutesPerEpisode("Middle Eastern", 30), 45);
  assert.ok(estimateTotalHours(DRAMAS[0]) > 0);
});

test("buildEraTimeline and buildCuratedCollectionSummaries partition the archive cleanly", () => {
  const eras = buildEraTimeline(DRAMAS);
  assert.equal(eras.length, 4);
  const sum = eras.reduce((acc, e) => acc + e.count, 0);
  assert.equal(sum, DRAMAS.length);

  const collections = buildCuratedCollectionSummaries(DRAMAS);
  assert.equal(collections.length, 4);
  assert.ok(collections.every((c) => c.count > 0 && c.leadDrama));
});

test("buildWatchlistInsights aggregates progress, hours, scores, and mood balance", () => {
  const byId = new Map(DRAMAS.map((d) => [d.id, d]));
  const d1 = DRAMAS[0];
  const d2 = DRAMAS[1];
  const entries = [
    {
      dramaId: d1.id,
      title: d1.title,
      region: d1.region,
      country: d1.country,
      network: d1.network,
      episodes: d1.episodes,
      episodesWatched: 10,
      watchStatus: "watching",
      userRating: 9,
      rating: d1.rating,
      notes: "Great pacing",
      updatedAtMs: 2000
    },
    {
      dramaId: d2.id,
      title: d2.title,
      region: d2.region,
      country: d2.country,
      network: d2.network,
      episodes: d2.episodes,
      episodesWatched: d2.episodes,
      watchStatus: "completed",
      userRating: 10,
      rating: d2.rating,
      notes: "Classic",
      updatedAtMs: 1000
    }
  ];

  const stats = buildWatchlistInsights(entries, byId);
  assert.equal(stats.totalSaved, 2);
  assert.equal(stats.watchingCount, 1);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.avgPersonalRating, 9.5);
  assert.ok(stats.estimatedHoursWatched > 0);
  assert.equal(stats.topMoods.length > 0, true);

  const sortedByRating = filterWatchlistEntries(entries, "all", "rating", "");
  assert.equal(sortedByRating[0].dramaId, d2.id);

  const filtered = filterWatchlistEntries(entries, "all", "recent", "classic");
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].dramaId, d2.id);
});

test("getCompareWinnerSummary identifies highest rated, shortest run, and newest dramas", () => {
  const trio = DRAMAS.slice(0, 3);
  const res = getCompareWinnerSummary(trio);
  assert.ok(res.highestRatedId);
  assert.ok(res.shortestRunId);
  assert.ok(res.newestId);
  assert.ok(Array.isArray(res.sharedMoods));
});
