import test from "node:test";
import assert from "node:assert/strict";
import { DRAMAS } from "../data/dramas.js";
import { filterAndSortDramas } from "./catalog.js";
import {
  countByMood,
  dramaMatchesMood,
  getDramaMoods,
  getMoodDefinition,
  MOOD_DEFINITIONS
} from "./moods.js";

test("every mood definition has valid metadata and matches dramas across the 120-show catalog", () => {
  const counts = countByMood(DRAMAS);
  assert.equal(counts.All, DRAMAS.length);
  for (const mood of MOOD_DEFINITIONS) {
    assert.ok(mood.id && mood.label && mood.description);
    assert.equal(getMoodDefinition(mood.id)?.label, mood.label);
    assert.ok(counts[mood.id] >= 10, `Expected at least 10 dramas for ${mood.label}, got ${counts[mood.id]}`);
  }
  for (const label of ["Melancholic", "Intense Romance", "Political Intrigue", "Family Feud"]) {
    assert.ok(MOOD_DEFINITIONS.some((m) => m.label === label), `Missing requested mood ${label}`);
  }
});

test("getDramaMoods classifies curated dramas accurately and suppresses cozy tags on heavy themes", () => {
  for (const drama of DRAMAS) {
    const moods = getDramaMoods(drama);
    assert.ok(moods.length >= 1 && moods.length <= 3, `Expected 1–3 moods for ${drama.id}`);
  }
  const byId = new Map(DRAMAS.map((d) => [d.id, d]));
  assert.equal(dramaMatchesMood(byId.get("dastaan"), "melancholic"), true);
  assert.equal(dramaMatchesMood(byId.get("parizaad"), "melancholic"), true);
  assert.equal(dramaMatchesMood(byId.get("kara-sevda"), "intense-romance"), true);
  assert.equal(dramaMatchesMood(byId.get("muhtesem-yuzyil"), "political-intrigue"), true);
  assert.equal(dramaMatchesMood(byId.get("al-hayba"), "family-feud"), true);
  assert.equal(dramaMatchesMood(byId.get("suno-chanda"), "comfort-warmth"), true);
  assert.equal(dramaMatchesMood(byId.get("udaari"), "comfort-warmth"), false);
  assert.equal(dramaMatchesMood(byId.get("udaari"), "social-commentary"), true);
});

test("filterAndSortDramas supports mood filter tags, mood search text, and explicit drama.moods override", () => {
  const melancholic = filterAndSortDramas(DRAMAS, {
    query: "",
    region: "All",
    country: "All",
    dub: "All",
    genre: "All",
    mood: "melancholic",
    era: "All",
    ratingRange: "All",
    sort: "rating"
  });
  assert.ok(melancholic.length >= 10);
  assert.ok(melancholic.every((d) => dramaMatchesMood(d, "melancholic")));

  const searchedByMood = filterAndSortDramas(DRAMAS, {
    query: "political intrigue",
    region: "All",
    country: "All",
    dub: "All",
    genre: "All",
    mood: "All",
    era: "All",
    ratingRange: "All",
    sort: "editorial"
  });
  assert.ok(searchedByMood.length >= 10);
  assert.ok(searchedByMood.every((d) => dramaMatchesMood(d, "political-intrigue")));

  const explicit = {
    id: "custom-web",
    title: "Evening Serial",
    originalTitle: "Evening Serial",
    region: "Turkish",
    country: "Turkey",
    year: 2026,
    network: "TRT",
    episodes: 10,
    rating: 8.5,
    dubs: ["English Subtitles"],
    genres: ["Drama"],
    moods: ["family-feud"],
    leadCast: [],
    director: "Director",
    writer: "Writer",
    synopsis: "A short test synopsis.",
    editorialNote: "",
    dubDetails: "",
    streamingOn: []
  };
  assert.deepEqual(getDramaMoods(explicit), ["family-feud"]);
  assert.equal(dramaMatchesMood(explicit, "All"), true);
  assert.equal(dramaMatchesMood(explicit, "melancholic"), false);
});
