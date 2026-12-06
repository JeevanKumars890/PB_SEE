import { jsPDF } from "jspdf";

/**
 * Exports a clean, doctor-ready Adherence & Medication PDF report.
 */
export function exportDoctorPdfReport({
  patient,
  medicines = [],
  doseLogs = [],
  symptoms = [],
  interactions = [],
  adherenceRate = 0,
}) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const left = 42;
  let y = 46;

  const addLine = (text, opts = {}) => {
    const { size = 10, bold = false, color = [30, 41, 59], gap = 15 } = opts;
    if (y > 760) {
      doc.addPage();
      y = 46;
    }
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(String(text), 510);
    doc.text(wrapped, left, y);
    y += wrapped.length * (size + 3) + (gap - 12);
  };

  // Header Banner
  doc.setFillColor(13, 148, 136);
  doc.rect(0, 0, 595, 72, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("MedMate – Clinical Adherence Summary", left, 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Generated: ${new Date().toLocaleString()} | Support Tool Report (Not Medical Advice)`, left, 54);

  y = 96;
  addLine(`Patient: ${patient?.full_name || "Sample Patient"}`, { size: 13, bold: true, gap: 16 });
  addLine(
    `Blood Group: ${patient?.blood_group || "N/A"}   |   Allergies: ${(patient?.allergies || []).join(", ") || "None recorded"}`,
    { size: 10, color: [71, 85, 105], gap: 16 }
  );

  // Adherence Metrics
  const taken = doseLogs.filter((d) => d.status === "taken").length;
  const missed = doseLogs.filter((d) => d.status === "missed").length;
  const skipped = doseLogs.filter((d) => d.status === "skipped").length;

  addLine("1. Adherence Overview", { size: 12, bold: true, color: [13, 148, 136], gap: 16 });
  addLine(
    `Overall Adherence Rate: ${adherenceRate}%   |   Taken: ${taken}   |   Missed: ${missed}   |   Skipped: ${skipped}`,
    { size: 10, gap: 18 }
  );

  // Active Medicines
  addLine("2. Current Medication List", { size: 12, bold: true, color: [13, 148, 136], gap: 16 });
  if (medicines.length === 0) {
    addLine("No active medicines recorded.", { size: 10, gap: 14 });
  } else {
    medicines.forEach((m, i) => {
      addLine(
        `${i + 1}. ${m.name} (${m.dosage}) — ${m.frequency_label} | ${(m.food_rule || "anytime").replace("_", " ")}`,
        { size: 10, bold: true, gap: 12 }
      );
      if (m.plain_explanation) {
        addLine(`   Purpose: ${m.plain_explanation}`, { size: 9, color: [71, 85, 105], gap: 13 });
      }
    });
  }

  y += 6;
  addLine("3. Flagged Drug-Drug Interactions (Reference Check)", {
    size: 12,
    bold: true,
    color: [180, 83, 9],
    gap: 16,
  });
  if (interactions.length === 0) {
    addLine("No known interactions detected in MedMate's basic reference dataset.", { size: 10, gap: 15 });
  } else {
    interactions.forEach((w) => {
      addLine(`[${w.severity.toUpperCase()}] ${w.drug_a} + ${w.drug_b}: ${w.summary}`, {
        size: 9.5,
        gap: 14,
      });
    });
  }

  y += 6;
  addLine("4. Recent Symptom & Side-Effect Diary", { size: 12, bold: true, color: [13, 148, 136], gap: 16 });
  if (symptoms.length === 0) {
    addLine("No symptoms logged.", { size: 10, gap: 15 });
  } else {
    symptoms.slice(0, 10).forEach((s) => {
      addLine(
        `• ${String(s.occurred_at || "").slice(0, 10)} — ${s.symptom} (${s.severity}): ${s.notes || ""}`,
        { size: 9.5, gap: 13 }
      );
    });
  }

  y += 10;
  addLine(
    "Disclaimer: MedMate is an educational medication adherence companion, not a medical device. Please verify all details clinically.",
    { size: 8.5, color: [100, 116, 139], gap: 12 }
  );

  const safeName = (patient?.full_name || "patient").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`medmate-report-${safeName}.pdf`);
}
