import test from "node:test";
import assert from "node:assert/strict";
import { DRAMAS } from "../data/dramas.js";
import { buildCommandPaletteResults } from "./commandSearch.js";

test("buildCommandPaletteResults returns curated defaults when query is empty", () => {
  const result = buildCommandPaletteResults(DRAMAS, "", { watchlistCount: 3, theme: "light" });
  assert.ok(result.groups.some((g) => g.id === "dramas"));
  assert.ok(result.groups.some((g) => g.id === "collections"));
  assert.ok(result.groups.some((g) => g.id === "actions"));
  assert.ok(result.flatItems.length > 5);
});

test("buildCommandPaletteResults matches dramas, credits, and moods by text query", () => {
  const byTitle = buildCommandPaletteResults(DRAMAS, "parizaad");
  assert.ok(byTitle.groups.some((g) => g.id === "dramas"));
  assert.equal(byTitle.groups.find((g) => g.id === "dramas").items[0].drama.title, "Parizaad");

  const byMood = buildCommandPaletteResults(DRAMAS, "melancholic");
  assert.ok(byMood.groups.some((g) => g.id === "moods"));

  const byActor = buildCommandPaletteResults(DRAMAS, "ahmed ali akbar");
  assert.ok(byActor.groups.some((g) => g.id === "credits"));
});
