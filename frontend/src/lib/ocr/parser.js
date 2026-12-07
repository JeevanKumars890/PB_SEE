import { getPlainExplanation, normalizeDrugName } from "../interactions";

/**
 * Parses messy Indian & US prescription OCR text into structured candidate medicines.
 * Features:
 *  - Lexicon + fuzzy OCR spell-repair (fixes 0->o, 1->l/i, rn->m, slight misreads)
 *  - Recognizes Indian/US brand & generic tablet names even without "Tab." or "mg"
 *  - Merges multi-line prescriptions (medicine on line 1, dosage/frequency on line 2)
 * NOTE: Output MUST always be shown in an editable confirmation UI and never auto-saved.
 */

export const COMMON_DRUGS_LEXICON = [
  "Metformin", "Glycomet", "Glucophage", "Glycomet-GP", "Glimepiride", "Amaryl", "Gliclazide",
  "Sitagliptin", "Janumet", "Vildagliptin", "Teneligliptin", "Dapagliflozin", "Empagliflozin", "Insulin",
  "Amlodipine", "Amlopress", "Norvasc", "Stamlo", "Telmisartan", "Telma", "Telma-H", "Telma-AM",
  "Losartan", "Losar", "Cozaar", "Lisinopril", "Enalapril", "Ramipril", "Cardace", "Olmesartan",
  "Atenolol", "Metoprolol", "Betaloc", "Metpure", "Propranolol", "Nebivolol", "Carvedilol", "Bisoprolol",
  "Atorvastatin", "Atorva", "Lipitor", "Rosuvastatin", "Rosuvas", "Crestor", "Simvastatin", "Zocor",
  "Aspirin", "Ecosprin", "Ecosprin-AV", "Disprin", "Clopidogrel", "Clopilet", "Plavix", "Warfarin", "Coumadin", "Apixaban", "Rivaroxaban",
  "Furosemide", "Lasix", "Torsemide", "Dytor", "Spironolactone", "Aldactone", "Hydrochlorothiazide", "Digoxin", "Lanoxin", "Amiodarone",
  "Omeprazole", "Omez", "Prilosec", "Pantoprazole", "Pan", "Pan-D", "Pantocid", "Rabeprazole", "Razo", "Esomeprazole", "Domperidone", "Ondansetron",
  "Paracetamol", "Acetaminophen", "Dolo", "Crocin", "Calpol", "Ibuprofen", "Brufen", "Advil", "Naproxen", "Diclofenac", "Voveran", "Aceclofenac", "Zerodol", "Tramadol",
  "Levothyroxine", "Eltroxin", "Thyronorm", "Synthroid",
  "Azithromycin", "Azithral", "Ciprofloxacin", "Ciplox", "Amoxicillin", "Augmentin", "Clavam", "Cefixime", "Taxim-O", "Levofloxacin", "Doxycycline", "Clarithromycin",
  "Montelukast", "Montair", "Montair-LC", "Cetirizine", "Levocetirizine", "Allegra", "Fexofenadine", "Salbutamol", "Asthalin", "Budesonide",
  "Gabapentin", "Pregabalin", "Sertraline", "Escitalopram", "Alprazolam", "Zolpidem", "Clonazepam",
  "Prednisolone", "Wysolone", "Methylprednisolone", "Tamsulosin", "Urimax", "Allopurinol", "Zyloric",
  "Calcium", "Shelcal", "Vitamin D3", "Cholecalciferol", "Neurobion", "Becosules", "Zincovit", "Iron", "Autrin", "Folic Acid", "Supradyn",
];

const LEXICON_LOWER = COMMON_DRUGS_LEXICON.map((name) => ({
  canonical: name,
  lower: name.toLowerCase(),
}));

const FREQUENCY_MAP = [
  { regex: /\b1\s*[-+]\s*0\s*[-+]\s*1\b/i, label: "1-0-1", slots: [{ time: "08:30", slot: "morning" }, { time: "20:30", slot: "night" }] },
  { regex: /\b1\s*[-+]\s*1\s*[-+]\s*1\b/i, label: "1-1-1", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }, { time: "20:30", slot: "night" }] },
  { regex: /\b1\s*[-+]\s*0\s*[-+]\s*0\b/i, label: "1-0-0", slots: [{ time: "08:30", slot: "morning" }] },
  { regex: /\b0\s*[-+]\s*0\s*[-+]\s*1\b/i, label: "0-0-1", slots: [{ time: "21:00", slot: "night" }] },
  { regex: /\b0\s*[-+]\s*1\s*[-+]\s*0\b/i, label: "0-1-0", slots: [{ time: "13:30", slot: "afternoon" }] },
  { regex: /\b1\s*[-+]\s*1\s*[-+]\s*0\b/i, label: "1-1-0", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }] },
  { regex: /\b0\s*[-+]\s*1\s*[-+]\s*1\b/i, label: "0-1-1", slots: [{ time: "13:30", slot: "afternoon" }, { time: "20:30", slot: "night" }] },
  { regex: /\b(b\.?\s*i\.?\s*d\.?|b\.?\s*d\.?|twice\s*(a\s*)?daily|two\s*times\s*(a\s*)?day|2x\s*daily)\b/i, label: "twice daily", slots: [{ time: "08:30", slot: "morning" }, { time: "20:30", slot: "night" }] },
  { regex: /\b(t\.?\s*i\.?\s*d\.?|t\.?\s*d\.?\s*s\.?|thrice\s*(a\s*)?daily|three\s*times\s*(a\s*)?day|3x\s*daily)\b/i, label: "thrice daily", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }, { time: "20:30", slot: "night" }] },
  { regex: /\b(q\.?\s*i\.?\s*d\.?|four\s*times\s*(a\s*)?day)\b/i, label: "four times daily", slots: [{ time: "08:00", slot: "morning" }, { time: "12:30", slot: "afternoon" }, { time: "17:30", slot: "evening" }, { time: "21:30", slot: "night" }] },
  { regex: /\b(h\.?\s*s\.?|q\.?\s*h\.?\s*s\.?|at\s*bedtime|bed\s*time|once\s*(at\s*)?night)\b/i, label: "once at night", slots: [{ time: "21:30", slot: "night" }] },
  { regex: /\b(o\.?\s*d\.?|q\.?\s*d\.?|once\s*(a\s*)?daily|every\s*morning|q\.?\s*a\.?\s*m\.?)\b/i, label: "once daily", slots: [{ time: "08:30", slot: "morning" }] },
  { regex: /\b(s\.?\s*o\.?\s*s\.?|as\s*needed|when\s*required)\b/i, label: "as needed (SOS)", slots: [{ time: "09:00", slot: "custom" }] },
];

export function generateScheduleFromFrequency(freqText) {
  const raw = String(freqText || "").trim();
  for (const item of FREQUENCY_MAP) {
    if (item.regex.test(raw)) {
      return { frequency_label: item.label, times: item.slots };
    }
  }
  return { frequency_label: raw || "once daily", times: [{ time: "08:30", slot: "morning" }] };
}

function detectFoodRule(line) {
  if (/\b(empty\s*stomach|before\s*breakfast)\b/i.test(line)) return "empty_stomach";
  if (/\b(before\s*food|before\s*meals?|b\/f|a\.?\s*c\.?)\b/i.test(line)) return "before_food";
  if (/\b(after\s*food|after\s*meals?|a\/f|p\.?\s*c\.?)\b/i.test(line)) return "after_food";
  if (/\b(with\s*food|with\s*meals?)\b/i.test(line)) return "with_food";
  return null;
}

function detectForm(line) {
  if (/\b(cap|caps|capsule|capsules|c\.)\.?\b/i.test(line)) return "capsule";
  if (/\b(syp|syrup|susp|suspension|liquid)\b/i.test(line)) return "syrup";
  if (/\b(inj|injection)\b/i.test(line)) return "injection";
  if (/\b(drop|drops)\b/i.test(line)) return "drops";
  if (/\b(inhaler|puff|rotacap)\b/i.test(line)) return "inhaler";
  return "tablet";
}

function detectDurationDays(line) {
  const m = line.match(/\b(?:x|for)?\s*(\d{1,3})\s*(days?|d|weeks?|wks?|months?)\b/i);
  if (!m) return null;
  const num = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("w")) return num * 7;
  if (unit.startsWith("m")) return num * 30;
  return num;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function repairOcrToken(word) {
  return word
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/5/g, "s")
    .replace(/rn/g, "m");
}

/**
 * Attempts to match/correct extracted words against COMMON_DRUGS_LEXICON.
 * Returns { matchedCanonical, exactOrFuzzy } or null if no strong match.
 */
export function matchKnownDrugName(candidateText) {
  const rawWords = String(candidateText || "")
    .split(/[\s,/]+/)
    .map((w) => w.replace(/[^a-zA-Z0-9-]/g, ""))
    .filter((w) => w.length >= 3);

  // Check multi-word phrase or individual words
  for (const word of rawWords) {
    const clean = word.toLowerCase();
    const repaired = repairOcrToken(word);
    const altRepaired = word.toLowerCase().replace(/0/g, "o").replace(/1/g, "l").replace(/5/g, "s");

    // 1. Exact match
    const exact = LEXICON_LOWER.find(
      (d) => d.lower === clean || d.lower === repaired || d.lower === altRepaired
    );
    if (exact) return { matched: exact.canonical, quality: "exact" };

    // 2. Fuzzy match (handles 1-2 char OCR typos like "Metf0rmin", "Amlodlpine", "Pantoprazo1e")
    if (clean.length >= 4) {
      let best = null;
      let bestDist = 99;
      const maxDist = clean.length >= 7 ? 2 : 1;

      for (const entry of LEXICON_LOWER) {
        if (entry.lower.length < 4) continue;
        const dist = Math.min(
          levenshtein(repaired, entry.lower),
          levenshtein(altRepaired, entry.lower)
        );
        if (dist <= maxDist && dist < bestDist) {
          bestDist = dist;
          best = entry.canonical;
        }
      }
      if (best) return { matched: best, quality: "fuzzy" };
    }
  }
  return null;
}

const HEADER_LINE_PATTERNS = [
  /^(dr\.?|doctor|clinic|hospital|medical\s*center|pharmacy|date|patient\s*name|name\s*:|age\s*[:/]|sex\s*[:/]|gender|address|phone|mob|reg\.?\s*no|signature|diagnosis|c\/o|o\/e|vitals|bp\s*:|weight|follow\s*up)\b/i,
  /^\s*[-_=*]{3,}\s*$/,
];

const FORM_PREFIX_REGEX = /\b(tab|tabs|tablet|tablets|teb|tah|7ab|cap|caps|capsule|capsules|syp|syrup|susp|inj|injection|drop|drops|inhaler|rotacap)\.?\b/i;

/**
 * Main regex/NLP + fuzzy-lexicon prescription parser.
 * Handles printed/OCR'd Indian & US formats, standalone brand numbers (Dolo 650, Pan 40),
 * OCR typos (Metf0rmin -> Metformin), and multi-line instructions.
 */
export function parsePrescriptionText(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/[|•·▪▫►▶]/g, " ")
        .replace(/^\s*(?:rx|r\/)\s*/i, "") // strip leading Rx so "Rx 1. Tab. Pan 40" is kept!
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter((l) => l.length >= 3);

  const candidates = [];

  for (const line of lines) {
    if (HEADER_LINE_PATTERNS.some((re) => re.test(line))) continue;

    const hasForm = FORM_PREFIX_REGEX.test(line);
    const dosageMatch = line.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|gm|ml|iu|%))\b/i);
    const bareStrengthMatch = !dosageMatch
      ? line.match(/\b(5|10|20|25|40|50|75|81|100|150|200|250|300|400|500|625|650|850|1000)\b(?!\s*(?:days?|d|weeks?|months?|-))/i)
      : null;
    const hasFreq = FREQUENCY_MAP.some((f) => f.regex.test(line));
    const lexiconHit = matchKnownDrugName(line);

    const isInstructionContinuation =
      !hasForm &&
      !lexiconHit &&
      (hasFreq || /\b(before|after|with)\s*(food|meals?|breakfast)\b/i.test(line) || /\b\d+\s*(days?|weeks?)\b/i.test(line));

    // Merge orphan instruction line into previous medicine if applicable
    if (isInstructionContinuation && candidates.length > 0 && !dosageMatch) {
      const prev = candidates[candidates.length - 1];
      if (hasFreq) {
        const sched = generateScheduleFromFrequency(line);
        prev.frequency_label = sched.frequency_label;
        prev.times = sched.times;
      }
      const food = detectFoodRule(line);
      if (food) prev.food_rule = food;
      const dur = detectDurationDays(line);
      if (dur) prev.duration_days = dur;
      prev.raw_line = `${prev.raw_line} | ${line}`;
      continue;
    }

    if (!hasForm && !dosageMatch && !hasFreq && !lexiconHit) continue;

    const form = detectForm(line);
    let dosage = "1 unit";
    if (dosageMatch) {
      dosage = dosageMatch[1]
        .replace(/(\d)(mg|mcg|g|gm|ml|iu)/i, "$1 $2")
        .replace(/\bgm\b/i, "g")
        .replace(/\s+/g, " ")
        .trim();
    } else if (bareStrengthMatch && (hasForm || lexiconHit)) {
      dosage = `${bareStrengthMatch[1]} mg`;
    }

    const { frequency_label, times } = generateScheduleFromFrequency(line);
    const food_rule = detectFoodRule(line) || "after_food";
    const duration_days = detectDurationDays(line) || 30;

    // Clean drug name candidate
    let namePart = line
      .replace(/^\d+[\).\s-]+/, "")
      .replace(/\b(tab|tabs|tablet|tablets|teb|tah|7ab|cap|caps|capsule|capsules|syp|syrup|susp|inj|injection|drops|inhaler|rotacap)\.?\b/gi, " ")
      .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|gm|ml|iu|%)\b/gi, " ")
      .replace(/\b\d\s*[-+]\s*\d\s*[-+]\s*\d\b/g, " ")
      .replace(
        /\b(po|oral|by\s*mouth|take|one|two|half|b\.?\s*i\.?\s*d\.?|b\.?\s*d\.?|t\.?\s*i\.?\s*d\.?|t\.?\s*d\.?\s*s\.?|q\.?\s*i\.?\s*d\.?|o\.?\s*d\.?|q\.?\s*d\.?|h\.?\s*s\.?|q\.?\s*h\.?\s*s\.?|s\.?\s*o\.?\s*s\.?|twice|thrice|once|daily|day|morning|afternoon|evening|night|bedtime|before|after|with|food|meals?|breakfast|empty|stomach|a\.?\s*c\.?|p\.?\s*c\.?|for|x|or)\b/gi,
        " "
      )
      .replace(/#\s*\d+/g, " ")
      .replace(/\b\d+\s*(days?|weeks?|wks?|months?)\b/gi, " ")
      .replace(/[^a-zA-Z0-9\s\-\/()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    // Remove trailing standalone strength if we extracted it as dosage
    if (bareStrengthMatch) {
      namePart = namePart.replace(new RegExp(`\\b${bareStrengthMatch[1]}\\b`, "g"), "").trim();
    }

    // Apply lexicon spell-correction if matched
    if (lexiconHit) {
      if (!namePart || namePart.length < 3 || lexiconHit.quality === "fuzzy") {
        namePart = lexiconHit.matched;
      } else {
        // Keep combination suffixes like "Telma H" or "Glycomet GP" while fixing typo in main word
        const words = namePart.split(" ").map((w) => {
          const singleHit = matchKnownDrugName(w);
          return singleHit ? singleHit.matched : w;
        });
        namePart = words.join(" ");
      }
    }

    if (!namePart || namePart.length < 2) continue;

    // Title-case cleanly
    namePart = namePart
      .split(" ")
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => (w.length <= 2 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1)))
      .join(" ");

    const confidence =
      (lexiconHit ? 0.3 : 0.05) +
      (dosageMatch || bareStrengthMatch ? 0.3 : 0.1) +
      (hasFreq ? 0.25 : 0.1) +
      (hasForm ? 0.15 : 0.05);

    candidates.push({
      id: `rx-${candidates.length + 1}`,
      name: namePart,
      generic_name: normalizeDrugName(namePart),
      dosage,
      form,
      frequency_label,
      times,
      food_rule,
      duration_days,
      plain_explanation: getPlainExplanation(namePart),
      confidence: Math.min(0.99, Number(confidence.toFixed(2))),
      lexicon_matched: Boolean(lexiconHit),
      raw_line: line,
      confirmed: true,
    });
  }

  return candidates;
}

/**
 * Optional LLM-assisted cleanup adapter (invoked only if VITE_LLM_OCR_ENDPOINT is configured).
 */
export async function parseWithOptionalLlmFallback(rawText, fallbackCandidates) {
  const endpoint = import.meta.env?.VITE_LLM_OCR_ENDPOINT;
  if (!endpoint) return fallbackCandidates;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText }),
    });
    if (!res.ok) return fallbackCandidates;
    const data = await res.json();
    if (Array.isArray(data?.medicines) && data.medicines.length > 0) {
      return data.medicines.map((m, idx) => ({
        ...m,
        id: `llm-${idx + 1}`,
        times: generateScheduleFromFrequency(m.frequency_label).times,
        plain_explanation: m.plain_explanation || getPlainExplanation(m.name),
        confirmed: true,
      }));
    }
  } catch (_) {}
  return fallbackCandidates;
}
