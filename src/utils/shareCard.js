import { formatDubSummary } from "./catalog.js";
import { getDramaMoods, getMoodDefinition } from "./moods.js";

function wrapCanvasText(ctx, text, maxWidth, maxLines) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (words.length > 0 && lines.length === maxLines) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 6) {
      last = last.slice(0, -1).trimEnd();
    }
    if (text.length > lines.join(" ").length) {
      lines[lastIdx] = `${last}…`;
    }
  }
  return lines;
}

/**
 * Generates an editorial monograph PNG share card directly in the browser
 * using Canvas 2D (no external server or CORS-tainted imagery required).
 */
export function downloadEditorialShareCard(drama, theme = "light") {
  if (!drama || typeof document === "undefined") {
    return false;
  }

  const width = 1200;
  const height = 675;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  const isDark = theme === "dark";
  const bg = isDark ? "#111214" : "#F9F8F4";
  const surface = isDark ? "#181A1E" : "#FFFFFF";
  const ink = isDark ? "#F5F5F4" : "#181715";
  const muted = isDark ? "#A8A29E" : "#57534E";
  const line = isDark ? "#2D3036" : "#E3DFD5";
  const accent = isDark ? "#8AB0F4" : "#1D3A72";
  const bronze = isDark ? "#D4A96A" : "#7C5620";

  // Base archival canvas
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric editorial frame
  ctx.fillStyle = surface;
  ctx.fillRect(42, 42, width - 84, height - 84);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, width - 84, height - 84);

  // Right-hand color plate derived from drama's editorial swatch
  const plateX = 810;
  const plateY = 74;
  const plateW = 316;
  const plateH = 527;
  ctx.fillStyle = drama.swatch || "#1D3A72";
  ctx.fillRect(plateX, plateY, plateW, plateH);

  // Quiet architectural arch lines inside color plate
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(plateX + 22, plateY + 22, plateW - 44, plateH - 44);
  ctx.beginPath();
  ctx.arc(plateX + plateW / 2, plateY + 235, 92, Math.PI, 0);
  ctx.lineTo(plateX + plateW / 2 + 92, plateY + 410);
  ctx.lineTo(plateX + plateW / 2 - 92, plateY + 410);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Score & plate metadata
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(drama.accessionNo || "DD-00", plateX + 38, plateY + 62);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 68px "Playfair Display", Georgia, serif';
  ctx.textAlign = "center";
  ctx.fillText(drama.rating.toFixed(1), plateX + plateW / 2, plateY + 268);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = "rgba(255,255,255,0.84)";
  ctx.fillText("OUT OF 10", plateX + plateW / 2, plateY + 300);
  ctx.font = 'italic 22px "Playfair Display", Georgia, serif';
  ctx.fillText(drama.region, plateX + plateW / 2, plateY + 356);
  ctx.font = '500 16px "IBM Plex Mono", monospace';
  ctx.fillText(`${drama.episodes} EPS · ${drama.year}`, plateX + plateW / 2, plateY + 388);
  ctx.textAlign = "left";

  // Left editorial typography column
  const leftX = 88;
  const maxTextW = 676;

  ctx.fillStyle = bronze;
  ctx.font = '600 14px "IBM Plex Mono", monospace';
  ctx.fillText(`${drama.country.toUpperCase()}  ·  ${drama.genres.slice(0, 2).join(" / ").toUpperCase()}`, leftX, 108);

  // Title
  ctx.fillStyle = ink;
  ctx.font = '700 54px "Playfair Display", Georgia, serif';
  const titleLines = wrapCanvasText(ctx, drama.title, maxTextW, 2);
  let y = 178;
  for (const tLine of titleLines) {
    ctx.fillText(tLine, leftX, y);
    y += 62;
  }

  // Original title
  if (drama.originalTitle) {
    ctx.fillStyle = muted;
    ctx.font = 'italic 26px "Playfair Display", Georgia, serif';
    ctx.fillText(drama.originalTitle, leftX, y + 6);
    y += 48;
  } else {
    y += 16;
  }

  // Hairline rule
  ctx.strokeStyle = line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(leftX, y);
  ctx.lineTo(leftX + maxTextW, y);
  ctx.stroke();
  y += 38;

  // Editorial excerpt
  ctx.fillStyle = ink;
  ctx.font = '400 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  const noteLines = wrapCanvasText(ctx, drama.editorialNote || drama.synopsis, maxTextW, 4);
  for (const nLine of noteLines) {
    ctx.fillText(nLine, leftX, y);
    y += 34;
  }

  // Mood line
  const moods = getDramaMoods(drama)
    .map((id) => getMoodDefinition(id)?.label)
    .filter(Boolean)
    .slice(0, 3);
  if (moods.length > 0) {
    ctx.fillStyle = bronze;
    ctx.font = '500 17px "Plus Jakarta Sans", -apple-system, sans-serif';
    ctx.fillText(`Mood: ${moods.join(" · ")}`, leftX, 512);
  }

  // Credits & dubs
  ctx.fillStyle = muted;
  ctx.font = '500 16px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText(`Directed by ${drama.director}  ·  ${drama.network}`, leftX, 544);
  ctx.fillText(formatDubSummary(drama.dubs), leftX, 572);

  // Wordmark footer
  ctx.fillStyle = accent;
  ctx.font = '700 18px "Playfair Display", Georgia, serif';
  ctx.fillText("DRAMA.DELIMA", leftX, 608);
  ctx.fillStyle = muted;
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText("ARCHIVAL EDITION", leftX + 162, 608);

  const safeSlug = String(drama.id || "drama").replace(/[^a-z0-9-_]/gi, "-");
  const dataUrl = canvas.toDataURL("image/png");
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `dramadelima-${safeSlug}.png`;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
