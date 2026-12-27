import { normalizeWatchlistEntry } from "./catalog.js";

const BACKUP_SCHEMA_VERSION = 1;
const MAX_IMPORT_ITEMS = 500;

export function formatWatchStatusLabel(status) {
  switch (status) {
    case "watching":
      return "Watching";
    case "plan":
      return "Plan to watch";
    case "completed":
      return "Completed";
    case "dropped":
      return "Dropped";
    default:
      return "Saved";
  }
}

export function buildWatchlistJsonExport(entries, now = new Date()) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const payload = {
    app: "DRAMA.DELIMA",
    version: BACKUP_SCHEMA_VERSION,
    exportedAtIso: now.toISOString(),
    count: safeEntries.length,
    entries: safeEntries.map((entry) => ({
      dramaId: entry.dramaId,
      title: entry.title,
      region: entry.region,
      country: entry.country,
      year: entry.year,
      episodes: entry.episodes,
      rating: entry.rating,
      network: entry.network,
      dubs: entry.dubs,
      genres: entry.genres,
      watchStatus: entry.watchStatus,
      episodesWatched: entry.episodesWatched,
      userRating: entry.userRating,
      notes: entry.notes || "",
      updatedAtMs: entry.updatedAtMs
    }))
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value) {
  const raw = String(value ?? "");
  // Guard against spreadsheet formula injection on CSV open while preserving plain text
  const formulaSafe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}

export function buildWatchlistCsvExport(entries) {
  const safeEntries = Array.isArray(entries) ? entries : [];
  const headers = [
    "dramaId",
    "title",
    "region",
    "country",
    "year",
    "watchStatus",
    "episodesWatched",
    "episodes",
    "userRating",
    "network",
    "dubs",
    "notes",
    "updatedAtIso"
  ];
  const rows = [headers.join(",")];
  for (const entry of safeEntries) {
    const updatedIso = entry.updatedAtMs
      ? new Date(entry.updatedAtMs).toISOString()
      : "";
    const row = [
      entry.dramaId,
      entry.title,
      entry.region,
      entry.country,
      entry.year,
      entry.watchStatus,
      entry.episodesWatched,
      entry.episodes,
      entry.userRating,
      entry.network,
      Array.isArray(entry.dubs) ? entry.dubs.join(" / ") : "",
      entry.notes || "",
      updatedIso
    ].map(escapeCsvCell);
    rows.push(row.join(","));
  }
  return rows.join("\r\n");
}

export function parseWatchlistBackupFile(rawText, catalogById) {
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    throw new Error("The selected backup file is empty.");
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error("Invalid JSON backup file. Choose a DRAMA.DELIMA watchlist .json export.");
  }

  const rawEntries = Array.isArray(parsed)
    ? parsed
    : parsed && Array.isArray(parsed.entries)
      ? parsed.entries
      : null;

  if (!rawEntries) {
    throw new Error("Backup file does not contain a watchlist entries array.");
  }

  const entries = [];
  const seen = new Set();
  let skippedCount = 0;

  for (const item of rawEntries.slice(0, MAX_IMPORT_ITEMS)) {
    if (!item || typeof item !== "object") {
      skippedCount += 1;
      continue;
    }
    const normalized = normalizeWatchlistEntry(item, catalogById);
    if (!normalized || seen.has(normalized.dramaId)) {
      skippedCount += 1;
      continue;
    }
    seen.add(normalized.dramaId);
    entries.push(normalized);
  }

  return {
    entries,
    skippedCount: skippedCount + Math.max(0, rawEntries.length - MAX_IMPORT_ITEMS)
  };
}

export function mergeWatchlistEntries(existingEntries, importedEntries) {
  const byId = new Map();
  for (const entry of Array.isArray(existingEntries) ? existingEntries : []) {
    byId.set(entry.dramaId, entry);
  }

  let addedCount = 0;
  let updatedCount = 0;
  const changedEntries = [];

  for (const incoming of Array.isArray(importedEntries) ? importedEntries : []) {
    const existing = byId.get(incoming.dramaId);
    if (!existing) {
      byId.set(incoming.dramaId, incoming);
      addedCount += 1;
      changedEntries.push(incoming);
    } else if ((incoming.updatedAtMs || 0) >= (existing.updatedAtMs || 0)) {
      byId.set(incoming.dramaId, incoming);
      updatedCount += 1;
      changedEntries.push(incoming);
    }
  }

  const merged = Array.from(byId.values()).sort(
    (a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0)
  );

  return {
    merged,
    addedCount,
    updatedCount,
    changedEntries
  };
}
