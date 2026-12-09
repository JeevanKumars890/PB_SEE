import { describe, expect, it } from "vitest";
import {
  INTERACTION_RULES,
  checkAllPairwiseInteractions,
  checkInteractionsAgainstList,
  normalizeDrugName,
} from "../lib/interactions";
import {
  generateScheduleFromFrequency,
  parsePrescriptionText,
  selectBestPrescriptionOcrResult,
} from "../lib/ocr/parser";
import { buildDoseReminderText, interpretVoiceCommand } from "../lib/voice";
import { isValidMedicationSchedule } from "../lib/medicationSchedule";

describe("OCR Prescription Parser", () => {
  it("parses Indian prescription format with 1-0-1 and food rules", () => {
    const raw = `Dr. Rao Clinic
    1. Tab. Glycomet 500mg 1-0-1 after food x 30 days
    2. Cap. Omez 20mg 1-0-0 before food x 14 days`;

    const res = parsePrescriptionText(raw);
    expect(res).toHaveLength(2);
    expect(res[0].name).toContain("Glycomet");
    expect(res[0].dosage).toBe("500 mg");
    expect(res[0].frequency_label).toBe("1-0-1");
    expect(res[0].food_rule).toBe("after_food");
    expect(res[0].times).toHaveLength(2);
    expect(res[0].duration_days).toBe(30);

    expect(res[1].form).toBe("capsule");
    expect(res[1].food_rule).toBe("before_food");
    expect(res[1].duration_days).toBe(14);
  });

  it("repairs OCR typos in tablet names and handles Rx prefix + bare strengths", () => {
    const raw = `Rx 1. Tab. Metf0rmin 500mg B.D. after food
    2) Teb. Dolo 650 S.O.S.
    3. Amlodlpine 5mg O.D.`;

    const res = parsePrescriptionText(raw);
    expect(res).toHaveLength(3);
    expect(res[0].name).toBe("Metformin");
    expect(res[0].frequency_label).toBe("twice daily");
    expect(res[1].name).toBe("Dolo");
    expect(res[1].dosage).toBe("650 mg");
    expect(res[2].name).toBe("Amlodipine");
    expect(res[2].frequency_label).toBe("once daily");
  });

  it("merges multi-line instructions onto the preceding tablet", () => {
    const raw = `1. Tab. Atorvastatin 20mg
    0-0-1 after food for 30 days`;

    const res = parsePrescriptionText(raw);
    expect(res).toHaveLength(1);
    expect(res[0].name).toBe("Atorvastatin");
    expect(res[0].frequency_label).toBe("0-0-1");
    expect(res[0].duration_days).toBe(30);
  });

  it("parses US prescription format with twice daily", () => {
    const raw = `Lisinopril 10 mg PO once daily #30
    Ibuprofen 400 mg PO twice daily for 7 days`;

    const res = parsePrescriptionText(raw);
    expect(res).toHaveLength(2);
    expect(res[0].frequency_label).toBe("once daily");
    expect(res[1].frequency_label).toBe("twice daily");
    expect(res[1].times).toHaveLength(2);
    expect(res[1].duration_days).toBe(7);
  });

  it("skips header/non-medicine noise lines cleanly", () => {
    const raw = `Hospital Name: City Care
    Date: 12/06/2026
    Doctor Signature: ____`;
    expect(parsePrescriptionText(raw)).toHaveLength(0);
  });

  it("prefers an OCR pass with a matching medicine name over higher-confidence noise", () => {
    const result = selectBestPrescriptionOcrResult([
      {
        candidates: [
          { text: "Dr Rao Clinic Date Patient Signature", confidence: 96 },
          { text: "Tab. Metformin 500mg 1-0-1 after food", confidence: 42 },
        ],
      },
    ]);

    expect(result.parsed).toHaveLength(1);
    expect(result.parsed[0].name).toBe("Metformin");
    expect(result.parsed[0].lexicon_match_quality).toBe("exact");
  });

  it("maps frequency labels to expected time slots", () => {
    expect(generateScheduleFromFrequency("0-0-1").times).toHaveLength(1);
    expect(generateScheduleFromFrequency("1-1-1").times).toHaveLength(3);
    expect(generateScheduleFromFrequency("BD").times).toHaveLength(2);
  });
});

describe("Drug-Drug Interaction Checker", () => {
  it("contains at least 30 curated interaction pairs", () => {
    expect(INTERACTION_RULES.length).toBeGreaterThanOrEqual(30);
  });

  it("detects severe Warfarin + Aspirin interaction including Indian brand Ecosprin", () => {
    const hits = checkInteractionsAgainstList("Warfarin 5mg", [
      { id: "m1", name: "Ecosprin (Aspirin)" },
    ]);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].severity).toBe("severe");
    expect(hits[0].advice.toLowerCase()).toContain("doctor or pharmacist");
  });

  it("normalizes brand names to generic keywords", () => {
    expect(normalizeDrugName("Tab. Glycomet 500 mg")).toContain("metformin");
    expect(normalizeDrugName("Brufen 400mg")).toContain("ibuprofen");
  });

  it("detects pairwise interactions across a medication list", () => {
    const hits = checkAllPairwiseInteractions([
      { name: "Clopilet (Clopidogrel)" },
      { name: "Omez (Omeprazole)" },
    ]);
    expect(hits).toHaveLength(1);
    expect(hits[0].severity).toBe("moderate");
  });
});

describe("Voice Command Interpreter", () => {
  it("recognizes taken, snooze, skip, and SOS phrases", () => {
    expect(interpretVoiceCommand("I took my tablet").action).toBe("taken");
    expect(interpretVoiceCommand("Please snooze 10 minutes").action).toBe("snooze");
    expect(interpretVoiceCommand("Skip this dose").action).toBe("skip");
    expect(interpretVoiceCommand("Emergency help I feel dizzy").action).toBe("sos");
  });

  it("speaks dose reminders in the selected language without changing medicine details", () => {
    const dose = { medicine_name: "Metformin", dosage: "500 mg", time_of_day: "08:30" };
    expect(buildDoseReminderText(dose, "hi")).toContain("Metformin, मात्रा 500 mg, समय 08:30");
    expect(buildDoseReminderText(null, "ta")).toContain("மருந்துகளையும்");
  });
});

describe("Medication schedule validation", () => {
  it("accepts unique 24-hour dose times and rejects empty, invalid, or duplicate times", () => {
    expect(isValidMedicationSchedule([{ time_of_day: "08:30" }, { time_of_day: "20:30" }])).toBe(true);
    expect(isValidMedicationSchedule([{ time: "08:30" }])).toBe(true);
    expect(isValidMedicationSchedule([])).toBe(false);
    expect(isValidMedicationSchedule([{ time_of_day: "25:00" }])).toBe(false);
    expect(isValidMedicationSchedule([{ time_of_day: "08:30" }, { time_of_day: "08:30" }])).toBe(false);
  });
});
