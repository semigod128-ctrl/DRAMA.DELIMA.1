import test from "node:test";
import assert from "node:assert/strict";
import { DRAMAS } from "../data/dramas.js";
import { getSimilarDramas, pickRandomDrama } from "./recommendations.js";

test("getSimilarDramas excludes target drama and surfaces related mood/genre titles", () => {
  const target = DRAMAS.find((d) => d.id === "parizaad");
  assert.ok(target);

  const similar = getSimilarDramas(target, DRAMAS, 4);
  assert.equal(similar.length, 4);
  assert.ok(similar.every((item) => item.drama.id !== target.id));
  assert.ok(similar.every((item) => typeof item.reason === "string" && item.reason.length > 0));
  // Highest-scored similar drama should share a region, mood, or genre with Parizaad
  const top = similar[0].drama;
  assert.ok(
    top.region === target.region ||
      top.genres.some((g) => target.genres.includes(g))
  );
});

test("pickRandomDrama respects active pool and avoids immediate repeat when multiple exist", () => {
  const subset = DRAMAS.slice(0, 3);
  const picked = pickRandomDrama(subset, subset[0].id, () => 0);
  assert.ok(picked);
  assert.notEqual(picked.id, subset[0].id);

  const single = pickRandomDrama([subset[0]], subset[0].id, () => 0.5);
  assert.equal(single?.id, subset[0].id);

  assert.equal(pickRandomDrama([], null), null);
});
