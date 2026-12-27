import test from "node:test";
import assert from "node:assert/strict";
import { DRAMAS } from "../data/dramas.js";
import { normalizeWatchlistEntry } from "./catalog.js";
import {
  buildWatchlistCsvExport,
  buildWatchlistJsonExport,
  mergeWatchlistEntries,
  parseWatchlistBackupFile
} from "./watchlistBackup.js";

const catalogById = new Map(DRAMAS.map((d) => [d.id, d]));

test("buildWatchlistJsonExport and parseWatchlistBackupFile roundtrip entries safely", () => {
  const sample = [
    normalizeWatchlistEntry(
      {
        dramaId: "parizaad",
        watchStatus: "watching",
        episodesWatched: 14,
        userRating: 9,
        notes: "Strong cinematography and score.",
        updatedAtMs: 1734700000000
      },
      catalogById
    ),
    normalizeWatchlistEntry(
      {
        dramaId: "kara-sevda",
        watchStatus: "completed",
        episodesWatched: 74,
        userRating: 10,
        notes: "Classic Turkish tragedy.",
        updatedAtMs: 1734700100000
      },
      catalogById
    )
  ].filter(Boolean);

  const json = buildWatchlistJsonExport(sample, new Date("2026-12-20T12:00:00Z"));
  const parsed = parseWatchlistBackupFile(json, catalogById);

  assert.equal(parsed.entries.length, 2);
  assert.equal(parsed.skippedCount, 0);
  assert.equal(parsed.entries[0].dramaId, "parizaad");
  assert.equal(parsed.entries[0].episodesWatched, 14);
  assert.equal(parsed.entries[1].watchStatus, "completed");
});

test("buildWatchlistCsvExport quotes commas and guards formula prefixes", () => {
  const entry = normalizeWatchlistEntry(
    {
      dramaId: "dastaan",
      watchStatus: "watching",
      episodesWatched: 5,
      userRating: 9,
      notes: "=SUM(A1), heavy historical drama"
    },
    catalogById
  );

  const csv = buildWatchlistCsvExport([entry]);
  assert.ok(csv.startsWith("dramaId,title,region,country,year,watchStatus"));
  assert.ok(csv.includes("\"'=SUM(A1), heavy historical drama\""));
});

test("mergeWatchlistEntries adds new items and updates newer timestamps", () => {
  const existing = [
    normalizeWatchlistEntry(
      {
        dramaId: "parizaad",
        watchStatus: "watching",
        episodesWatched: 5,
        updatedAtMs: 1000
      },
      catalogById
    )
  ];
  const incoming = [
    normalizeWatchlistEntry(
      {
        dramaId: "parizaad",
        watchStatus: "completed",
        episodesWatched: 29,
        updatedAtMs: 2000
      },
      catalogById
    ),
    normalizeWatchlistEntry(
      {
        dramaId: "al-hayba",
        watchStatus: "plan",
        episodesWatched: 0,
        updatedAtMs: 3000
      },
      catalogById
    )
  ];

  const result = mergeWatchlistEntries(existing, incoming);
  assert.equal(result.addedCount, 1);
  assert.equal(result.updatedCount, 1);
  assert.equal(result.merged.length, 2);
  assert.equal(result.merged[0].dramaId, "al-hayba");
  assert.equal(result.merged[1].watchStatus, "completed");
});
