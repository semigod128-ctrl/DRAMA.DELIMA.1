import { normalizeSearchText } from "./catalog.js";

const MOOD_DEFINITIONS = Object.freeze([
  {
    id: "melancholic",
    label: "Melancholic",
    description: "Bittersweet longing, quiet heartbreak, and poetic reflection"
  },
  {
    id: "intense-romance",
    label: "Intense Romance",
    description: "Passionate love stories, forbidden devotion, and yearning"
  },
  {
    id: "political-intrigue",
    label: "Political Intrigue",
    description: "Palace power plays, empire building, and clandestine plots"
  },
  {
    id: "family-feud",
    label: "Family Feud",
    description: "Generational rivalries, clan honor, and inheritance clashes"
  },
  {
    id: "slow-burn-mystery",
    label: "Slow-Burn Mystery",
    description: "Vanishings, buried secrets, and taut psychological suspense"
  },
  {
    id: "revenge-redemption",
    label: "Revenge & Redemption",
    description: "Betrayal, hard-won justice, and moral reckoning"
  },
  {
    id: "social-commentary",
    label: "Social Commentary",
    description: "Class divides, dignity, ethics, and sharp societal portraits"
  },
  {
    id: "comfort-warmth",
    label: "Comfort & Warmth",
    description: "Witty humor, uplifting bonds, and tender everyday life"
  }
]);

const MOOD_BY_ID = new Map(MOOD_DEFINITIONS.map((m) => [m.id, m]));

const MOOD_KEYWORD_PATTERNS = {
  melancholic:
    /\b(grief|loss|late|mourning|orphan|broken|heartbreak|tragic|tragedy|bittersweet|poet|poetry|lonel|melanchol|quiet|sorrow|wistful|regret|sacrifice|memory|memories|separation|yearn|bereav|unrequited|outcast|underestimated|illness|hospital|farewell|tear|emotional|hushed|elegiac|nostalg|displacement|widow|partition|upheaval|torn apart|spiritual|calligraph|scar|silence|misty|exile|haunt|longing|melodrama)\b/,
  "intense-romance":
    /\b(love|romance|romantic|marriage|arranged|bride|groom|husband|wife|affair|passion|forbidden|devot|crush|engaged|engagement|soulmate|chemistry|lovers|courtship|fianc|triangle|infatuation|wedding|desire|obsess|blackmail|elop|second chance|unspoken)\b/,
  "political-intrigue":
    /\b(sultan|ottoman|palace|throne|war|caliph|mandate|espionage|intelligence|agency|clandestine|conspirac|alliance|treaty|commander|political|politics|statecraft|regime|minister|spy|mission|rebellion|uprising|colonial|occupation|ruler|court|seljuk|mongol|crusader|kayi|tribal|revolution|parliament|republic|sultanate|kingdom|propaganda|secret service|geopolit)\b/,
  "family-feud":
    /\b(feud|rivalry|rival|clan|patriarch|matriarch|mansion|haveli|estate|inheritance|heir|siblings|brothers|sisters|in-law|mother-in-law|stepmother|divorce|custody|bloodline|ancestral|vendetta|honor|honour|property|dynasty|household|family empire|powerful family|wealthy family|generations|generational|border village|spite|manipulat|secret marriage)\b/,
  "slow-burn-mystery":
    /\b(mystery|secret|disappear|vanish|investigat|detective|clue|unravel|truth|hidden|suspect|conspirac|corridor|double life|mask|impostor|disguis|supernatural|curse|jinn|ghost|unsolved|forensic|case|thriller|suspense|paranormal|shadow|psychological|unreliable|cold case|missing)\b/,
  "revenge-redemption":
    /\b(revenge|vengeance|betray|frame|framed|prison|exile|justice|lawyer|attorney|courtroom|prosecut|redemption|retribution|payback|mafia|underworld|cartel|syndicate|heist|murder|assassinat|crime|criminal|gang|smuggl|mob|boss|corrupt|escape|reckoning|forgiv|guilt|life sentence|outwit)\b/,
  "social-commentary":
    /\b(class|status|society|social|poverty|modest|privileged|inequal|patriarch|women|woman|feminis|school|bully|bullying|taboo|mental health|trauma|ethics|moral|corruption|working-class|immigrant|identity|prejudice|colorism|dark-skinned|struggle|self-reliant|ambition|career|education|stereotype|hypocris|middle-class|activis|entrenched|abuse|silence|dowry|wage)\b/,
  "comfort-warmth":
    /\b(comedy|humor|humour|hilarious|uproarious|witty|breezy|warm|lighthearted|charm|playful|ramadan|eid|friendship|friends|neighbor|neighbourhood|bakery|cooking|parenting|children|kids|twins|heartwarming|gentle|cozy|quirky|satire|farce|misadventure|joy|cheerful|banter|sitcom|rom-com|capers|caper)\b/
};

const DARK_TONE_PATTERN =
  /\b(abuse|abused|assault|murder|assassinat|tragedy|tragic|partition|grief|war|trauma|revenge|vendetta|prison|blackmail|betray|mafia|cartel|syndicate|curse|supernatural|horror|jinn|entrenched|silence|brutal|blood|kill|slaughter|gaza|exile|kidnap|rape|violence|darkness)\b/;

function getMoodDefinition(moodId) {
  return MOOD_BY_ID.get(moodId) || null;
}

function getDramaMoods(drama) {
  if (!drama) return [];
  if (Array.isArray(drama.moods) && drama.moods.length > 0) {
    const valid = drama.moods.filter((id) => MOOD_BY_ID.has(id));
    if (valid.length > 0) return valid;
  }

  const genres = Array.isArray(drama.genres) ? drama.genres : [];
  const text = normalizeSearchText(
    [
      drama.title || "",
      drama.synopsis || "",
      drama.editorialNote || "",
      drama.feedHeadline || "",
      drama.feedNote || "",
      ...genres
    ].join(" ")
  );

  const scores = new Map();
  const bump = (id, amount) => {
    scores.set(id, (scores.get(id) || 0) + amount);
  };

  for (const mood of MOOD_DEFINITIONS) {
    const pattern = MOOD_KEYWORD_PATTERNS[mood.id];
    const matches = text.match(new RegExp(pattern.source, "g"));
    if (matches && matches.length > 0) {
      bump(mood.id, Math.min(matches.length, 4) * 1.4);
    }
  }

  // Genre priors align curated & live TVMaze imports cleanly.
  if (genres.includes("Romance")) bump("intense-romance", 3.0);
  if (genres.includes("Historical") || genres.includes("Period")) {
    bump("political-intrigue", 2.0);
    bump("melancholic", 1.2);
  }
  if (genres.includes("Family")) {
    bump("family-feud", 1.4);
  }
  if (genres.includes("Mystery") || genres.includes("Thriller")) {
    bump("slow-burn-mystery", 3.2);
  }
  if (genres.includes("Crime")) {
    bump("revenge-redemption", 3.0);
  }
  if (genres.includes("Psychological")) {
    bump("slow-burn-mystery", 1.4);
    bump("melancholic", 2.2);
  }
  if (genres.includes("Social Drama")) {
    bump("social-commentary", 3.2);
  }
  if (genres.includes("Comedy")) {
    bump("comfort-warmth", 4.5);
  }

  // Prevent dark dramas mentioning music/friendship/family from being mislabeled cozy.
  if (DARK_TONE_PATTERN.test(text) && !genres.includes("Comedy")) {
    const currentWarmth = scores.get("comfort-warmth") || 0;
    if (currentWarmth > 0) {
      scores.set("comfort-warmth", currentWarmth - 3.5);
    }
  }

  // Avoid tagging lighthearted comedies as intense family feuds unless strongly justified.
  if (genres.includes("Comedy") && (scores.get("family-feud") || 0) < 3.5) {
    scores.set("family-feud", Math.max(0, (scores.get("family-feud") || 0) - 2.0));
  }

  if (genres.includes("Drama") && Array.from(scores.values()).every((v) => v < 1.5)) {
    bump("melancholic", 2.2);
    bump("social-commentary", 1.6);
  }

  const ranked = Array.from(scores.entries())
    .filter(([, score]) => score >= 1.8)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  if (ranked.length === 0) {
    return ["social-commentary"];
  }

  // Keep the top 1–3 strongest mood tags so tags feel curated and discriminative.
  const topScore = ranked[0][1];
  const threshold = Math.max(2.2, topScore * 0.48);
  return ranked
    .filter(([, score], idx) => idx === 0 || (idx < 3 && score >= threshold))
    .map(([id]) => id);
}

function dramaMatchesMood(drama, moodId) {
  if (!moodId || moodId === "All") return true;
  return getDramaMoods(drama).includes(moodId);
}

function countByMood(dramas) {
  const counts = { All: dramas.length };
  for (const mood of MOOD_DEFINITIONS) {
    counts[mood.id] = 0;
  }
  for (const drama of dramas) {
    for (const moodId of getDramaMoods(drama)) {
      if (moodId in counts) {
        counts[moodId] += 1;
      }
    }
  }
  return counts;
}

export {
  MOOD_DEFINITIONS,
  countByMood,
  dramaMatchesMood,
  getDramaMoods,
  getMoodDefinition
};
