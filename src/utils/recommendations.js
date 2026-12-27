import { getDramaMoods, getMoodDefinition } from "./moods.js";

function normalizeNameSet(values) {
  const set = new Set();
  for (const val of Array.isArray(values) ? values : [values]) {
    const clean = String(val || "").trim().toLowerCase();
    if (clean && clean !== "tba" && clean !== "various" && clean !== "unknown") {
      set.add(clean);
    }
  }
  return set;
}

export function getSimilarDramas(targetDrama, allDramas, limit = 4) {
  if (!targetDrama || !Array.isArray(allDramas) || allDramas.length <= 1) {
    return [];
  }

  const targetMoods = new Set(getDramaMoods(targetDrama));
  const targetGenres = new Set(targetDrama.genres || []);
  const targetCreators = normalizeNameSet([
    targetDrama.director,
    targetDrama.writer,
    ...(targetDrama.leadCast || [])
  ]);

  const scored = [];
  for (const candidate of allDramas) {
    if (!candidate || candidate.id === targetDrama.id) continue;

    let score = 0;
    const sharedMoodIds = [];
    for (const moodId of getDramaMoods(candidate)) {
      if (targetMoods.has(moodId)) {
        score += 3;
        sharedMoodIds.push(moodId);
      }
    }

    const sharedGenres = [];
    for (const genre of candidate.genres || []) {
      if (targetGenres.has(genre)) {
        score += 2;
        sharedGenres.push(genre);
      }
    }

    if (candidate.region === targetDrama.region) {
      score += 1.5;
    }
    if (
      candidate.country &&
      targetDrama.country &&
      candidate.country.toLowerCase() === targetDrama.country.toLowerCase()
    ) {
      score += 1.5;
    }

    const candidateCreators = normalizeNameSet([
      candidate.director,
      candidate.writer,
      ...(candidate.leadCast || [])
    ]);
    let sharedCreators = 0;
    for (const name of candidateCreators) {
      if (targetCreators.has(name)) {
        sharedCreators += 1;
        score += 2.5;
      }
    }

    score += (Number(candidate.rating) || 0) * 0.15;

    let reason = `${candidate.region} · ${candidate.year}`;
    if (sharedMoodIds.length > 0) {
      const moodLabel = getMoodDefinition(sharedMoodIds[0])?.label || sharedMoodIds[0];
      reason =
        sharedGenres.length > 0
          ? `${moodLabel} · ${sharedGenres[0]}`
          : `${moodLabel} · ${candidate.region}`;
    } else if (sharedCreators > 0) {
      reason = `Shared creative team · ${candidate.region}`;
    } else if (sharedGenres.length > 0) {
      reason = `${sharedGenres[0]} · ${candidate.region}`;
    }

    scored.push({
      drama: candidate,
      score,
      reason
    });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.drama.rating - a.drama.rating ||
      b.drama.year - a.drama.year
  );

  return scored.slice(0, Math.max(1, limit));
}

export function pickRandomDrama(dramas, excludeId = null, randomFn = Math.random) {
  if (!Array.isArray(dramas) || dramas.length === 0) {
    return null;
  }
  if (dramas.length === 1) {
    return dramas[0];
  }
  const pool = excludeId ? dramas.filter((d) => d.id !== excludeId) : dramas;
  const activePool = pool.length > 0 ? pool : dramas;
  const raw = Math.max(0, Math.min(0.999999, Number(randomFn()) || 0));
  const index = Math.floor(raw * activePool.length);
  return activePool[index] || activePool[0];
}
