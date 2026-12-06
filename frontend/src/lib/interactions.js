import INTERACTIONS_DATASET from "../../../backend/data/interactions_seed.json";

export const INTERACTION_RULES = INTERACTIONS_DATASET;

const BRAND_TO_GENERIC = {
  glycomet: "metformin",
  glucophage: "metformin",
  amlopress: "amlodipine",
  norvasc: "amlodipine",
  atorva: "atorvastatin",
  lipitor: "atorvastatin",
  ecosprin: "aspirin",
  disprin: "aspirin",
  clopilet: "clopidogrel",
  plavix: "clopidogrel",
  pan: "pantoprazole",
  pantocid: "pantoprazole",
  omez: "omeprazole",
  prilosec: "omeprazole",
  dolo: "paracetamol",
  crocin: "paracetamol",
  tylenol: "acetaminophen",
  brufen: "ibuprofen",
  advil: "ibuprofen",
  lasix: "furosemide",
  eltroxin: "levothyroxine",
  synthroid: "levothyroxine",
  coumadin: "warfarin",
  amaryl: "glimepiride",
  telma: "telmisartan",
  losar: "losartan",
  cozaar: "losartan",
  zocor: "simvastatin",
  stamlo: "amlodipine",
  lanoxin: "digoxin",
  betaloc: "metoprolol",
};

export const PLAIN_EXPLANATIONS = {
  metformin: "Helps lower and steady blood sugar levels in type 2 diabetes.",
  amlodipine: "Relaxes blood vessels to lower high blood pressure and ease heart workload.",
  atorvastatin: "Lowers LDL ('bad') cholesterol to protect arteries and reduce heart risk.",
  aspirin: "Helps prevent blood clots (low-dose) or eases mild pain and inflammation.",
  clopidogrel: "Keeps platelets from sticking together to prevent heart attacks or strokes.",
  warfarin: "Blood thinner that prevents dangerous clots; requires regular INR blood checks.",
  omeprazole: "Reduces stomach acid to treat reflux, heartburn, and ulcers.",
  pantoprazole: "Reduces stomach acid and protects the stomach lining from irritation.",
  levothyroxine: "Replaces missing thyroid hormone to support energy and metabolism.",
  furosemide: "Water pill (diuretic) that removes excess fluid and reduces swelling.",
  glimepiride: "Helps the pancreas release insulin to lower blood sugar.",
  losartan: "Lowers blood pressure and protects kidneys in diabetes or hypertension.",
  lisinopril: "ACE inhibitor that lowers blood pressure and supports heart function.",
  paracetamol: "Relieves fever and mild-to-moderate pain gently on the stomach.",
  ibuprofen: "Anti-inflammatory pain reliever; use cautiously in older adults or kidney/stomach issues.",
  digoxin: "Strengthens and steadies heartbeats in heart failure or atrial fibrillation.",
};

export function normalizeDrugName(raw) {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d+(\.\d+)?\s*(mg|mcg|g|ml|iu|tab|tablet|cap|capsule|syp|syrup)\b/gi, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  for (const [brand, generic] of Object.entries(BRAND_TO_GENERIC)) {
    if (cleaned.split(" ").includes(brand) || cleaned.includes(brand)) {
      return `${cleaned} ${generic}`.trim();
    }
  }
  return cleaned;
}

export function getPlainExplanation(drugName) {
  const norm = normalizeDrugName(drugName);
  for (const [generic, explanation] of Object.entries(PLAIN_EXPLANATIONS)) {
    if (norm.includes(generic)) return explanation;
  }
  return "Prescribed medication — follow your doctor's exact dosage and timing instructions.";
}

/**
 * Checks a candidate medicine against a list of current medicines.
 * Returns deduplicated warnings sorted by severity: severe > moderate > mild.
 */
export function checkInteractionsAgainstList(candidateName, existingMedicines = []) {
  const target = normalizeDrugName(candidateName);
  if (!target) return [];

  const warnings = [];
  const seen = new Set();

  for (const existing of existingMedicines) {
    const otherRaw = typeof existing === "string" ? existing : existing.generic_name || existing.name;
    const other = normalizeDrugName(otherRaw);
    if (!other) continue;

    for (const rule of INTERACTION_RULES) {
      const a = rule.drug_a.toLowerCase();
      const b = rule.drug_b.toLowerCase();

      const match = (target.includes(a) && other.includes(b)) || (target.includes(b) && other.includes(a));
      if (!match) continue;

      const pairKey = [a, b].sort().join("+") + ":" + (existing.id || otherRaw);
      if (seen.has(pairKey)) continue;
      seen.add(pairKey);

      warnings.push({
        ...rule,
        with_medicine_id: existing.id || null,
        with_medicine_name: typeof existing === "string" ? existing : existing.name,
        disclaimer: "Basic educational interaction warning only. Always consult your doctor or pharmacist.",
      });
    }
  }

  const rank = { severe: 0, moderate: 1, mild: 2 };
  return warnings.sort((x, y) => (rank[x.severity] ?? 3) - (rank[y.severity] ?? 3));
}

/**
 * Checks pairwise interactions across an entire list of medicines.
 */
export function checkAllPairwiseInteractions(medicines = []) {
  const all = [];
  const seen = new Set();
  for (let i = 0; i < medicines.length; i++) {
    const rest = medicines.slice(i + 1);
    const hits = checkInteractionsAgainstList(
      medicines[i].generic_name || medicines[i].name || medicines[i],
      rest
    );
    for (const hit of hits) {
      const key = [hit.drug_a, hit.drug_b].sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      all.push({
        ...hit,
        primary_medicine_name: medicines[i].name || medicines[i],
      });
    }
  }
  const rank = { severe: 0, moderate: 1, mild: 2 };
  return all.sort((x, y) => (rank[x.severity] ?? 3) - (rank[y.severity] ?? 3));
}

/**
 * Optional RxNorm / openFDA label lookup for extra drug context (safe fallback if offline).
 */
export async function fetchOpenFdaLabelSummary(drugName) {
  const clean = normalizeDrugName(drugName).split(" ").pop();
  if (!clean) return null;
  try {
    const res = await fetch(
      `https://api.fda.gov/drug/label.json?search=openfda.generic_name:${encodeURIComponent(clean)}&limit=1`
    );
    if (!res.ok) return null;
    const json = await res.json();
    const item = json.results?.[0];
    if (!item) return null;
    return {
      brandNames: item.openfda?.brand_name?.slice(0, 3) || [],
      warnings: item.warnings?.[0]?.slice(0, 360) || item.drug_interactions?.[0]?.slice(0, 360) || null,
    };
  } catch {
    return null;
  }
}
