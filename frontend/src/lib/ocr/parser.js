import { getPlainExplanation, normalizeDrugName } from "../interactions";

/**
 * Parses messy Indian & US prescription OCR text into structured candidate medicines.
 * NOTE: Output MUST always be shown in an editable confirmation UI and never auto-saved.
 */

const FREQUENCY_MAP = [
  { regex: /\b1\s*-\s*0\s*-\s*1\b/i, label: "1-0-1", slots: [{ time: "08:30", slot: "morning" }, { time: "20:30", slot: "night" }] },
  { regex: /\b1\s*-\s*1\s*-\s*1\b/i, label: "1-1-1", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }, { time: "20:30", slot: "night" }] },
  { regex: /\b1\s*-\s*0\s*-\s*0\b/i, label: "1-0-0", slots: [{ time: "08:30", slot: "morning" }] },
  { regex: /\b0\s*-\s*0\s*-\s*1\b/i, label: "0-0-1", slots: [{ time: "21:00", slot: "night" }] },
  { regex: /\b0\s*-\s*1\s*-\s*0\b/i, label: "0-1-0", slots: [{ time: "13:30", slot: "afternoon" }] },
  { regex: /\b1\s*-\s*1\s*-\s*0\b/i, label: "1-1-0", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }] },
  { regex: /\b(bid|bd|twice\s*(a\s*)?daily|two\s*times\s*(a\s*)?day|2x\s*daily)\b/i, label: "twice daily", slots: [{ time: "08:30", slot: "morning" }, { time: "20:30", slot: "night" }] },
  { regex: /\b(tid|tds|thrice\s*(a\s*)?daily|three\s*times\s*(a\s*)?day|3x\s*daily)\b/i, label: "thrice daily", slots: [{ time: "08:30", slot: "morning" }, { time: "13:30", slot: "afternoon" }, { time: "20:30", slot: "night" }] },
  { regex: /\b(qid|four\s*times\s*(a\s*)?day)\b/i, label: "four times daily", slots: [{ time: "08:00", slot: "morning" }, { time: "12:30", slot: "afternoon" }, { time: "17:30", slot: "evening" }, { time: "21:30", slot: "night" }] },
  { regex: /\b(hs|qhs|at\s*bedtime|bed\s*time|once\s*(at\s*)?night)\b/i, label: "once at night", slots: [{ time: "21:30", slot: "night" }] },
  { regex: /\b(od|qd|once\s*(a\s*)?daily|every\s*morning|qam)\b/i, label: "once daily", slots: [{ time: "08:30", slot: "morning" }] },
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
  if (/\b(before\s*food|before\s*meals?|ac|b\/f|empty)\b/i.test(line)) return "before_food";
  if (/\b(after\s*food|after\s*meals?|pc|a\/f)\b/i.test(line)) return "after_food";
  if (/\b(with\s*food|with\s*meals?)\b/i.test(line)) return "with_food";
  return "after_food";
}

function detectForm(line) {
  if (/\b(cap|capsule)s?\.?\b/i.test(line)) return "capsule";
  if (/\b(syp|syrup|susp|suspension|liquid)\b/i.test(line)) return "syrup";
  if (/\b(inj|injection)\b/i.test(line)) return "injection";
  if (/\b(drop|drops)\b/i.test(line)) return "drops";
  if (/\b(inhaler|puff|rotacap)\b/i.test(line)) return "inhaler";
  return "tablet";
}

function detectDurationDays(line) {
  const m = line.match(/\b(?:x|for)?\s*(\d{1,3})\s*(days?|d|weeks?|wks?|months?)\b/i);
  if (!m) return 30;
  const num = parseInt(m[1], 10);
  const unit = m[2].toLowerCase();
  if (unit.startsWith("w")) return num * 7;
  if (unit.startsWith("m")) return num * 30;
  return num;
}

const SKIP_LINE_PATTERNS = [
  /^(rx|dr\.?|doctor|clinic|hospital|date|name|age|sex|address|phone|reg|signature|diagnosis|advice|follow\s*up)\b/i,
  /^\s*[-_=*]{3,}\s*$/,
];

/**
 * Main regex/NLP prescription line parser.
 * Handles both Indian ("Tab. Glycomet 500mg 1-0-1 after food x 30 days")
 * and US ("Lisinopril 10 mg PO once daily #30") formats.
 */
export function parsePrescriptionText(rawText) {
  const lines = String(rawText || "")
    .split(/\r?\n/)
    .map((l) => l.replace(/[|•·]/g, " ").replace(/\s+/g, " ").trim())
    .filter((l) => l.length >= 4);

  const candidates = [];

  for (const line of lines) {
    if (SKIP_LINE_PATTERNS.some((re) => re.test(line))) continue;

    // Must look like a medicine line (form prefix OR dosage OR frequency keyword)
    const hasForm = /\b(tab|tablet|cap|capsule|syp|syrup|inj|drop|inhaler)\.?\b/i.test(line);
    const dosageMatch = line.match(/\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))\b/i);
    const hasFreq = FREQUENCY_MAP.some((f) => f.regex.test(line));

    if (!hasForm && !dosageMatch && !hasFreq) continue;

    const form = detectForm(line);
    const dosage = dosageMatch
      ? dosageMatch[1].replace(/(\d)(mg|mcg|g|ml|iu)/i, "$1 $2").replace(/\s+/g, " ").trim()
      : "1 unit";
    const { frequency_label, times } = generateScheduleFromFrequency(line);
    const food_rule = detectFoodRule(line);
    const duration_days = detectDurationDays(line);

    // Extract medicine name by stripping numbering, form prefix, dosage, frequency, food & duration tokens
    let namePart = line
      .replace(/^\d+[\).\s-]+/, "")
      .replace(/\b(tab|tablet|tablets|cap|capsule|capsules|syp|syrup|inj|injection|drops|inhaler)\.?\b/gi, " ")
      .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu)\b/gi, " ")
      .replace(/\b\d\s*-\s*\d\s*-\s*\d\b/g, " ")
      .replace(/\b(po|oral|by\s*mouth|take|one|two|tablet|bid|bd|tid|tds|qid|od|qd|hs|qhs|twice|thrice|once|daily|day|morning|night|bedtime|before|after|with|food|meals?|empty|stomach|ac|pc|for|x)\b/gi, " ")
      .replace(/#\s*\d+/g, " ")
      .replace(/\b\d+\s*(days?|weeks?|months?)\b/gi, " ")
      .replace(/[^a-zA-Z0-9\s\-\/()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!namePart || namePart.length < 2) continue;
    // Title-case nicely
    namePart = namePart
      .split(" ")
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    const confidence =
      (dosageMatch ? 0.35 : 0.1) +
      (hasFreq ? 0.35 : 0.15) +
      (hasForm ? 0.2 : 0.1) +
      0.1;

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
