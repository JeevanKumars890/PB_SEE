import { jsPDF } from "jspdf";

export async function exportMedicationListPdf({ patient, medicines }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const filename = `medmate-medications-${(patient?.full_name || "patient")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.pdf`;
  const left = 44;
  let y = 52;

  const addText = (text, { size = 10, bold = false, color = [30, 41, 59] } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(String(text), 505);
    if (y + lines.length * (size + 4) > 790) {
      doc.addPage();
      y = 48;
    }
    doc.text(lines, left, y);
    y += lines.length * (size + 4) + 10;
  };

  doc.setFillColor(13, 148, 136);
  doc.rect(0, 0, 595, 82, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Current Medication List", left, 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`Generated ${new Date().toLocaleString()}`, left, 59);

  y = 110;
  addText(`Patient: ${patient?.full_name || "Not specified"}`, { size: 13, bold: true });
  addText(`Allergies: ${(patient?.allergies || []).join(", ") || "None recorded"}`);

  if (medicines.length === 0) {
    addText("No active medicines recorded.");
  } else {
    medicines.forEach((medicine, index) => {
      addText(`${index + 1}. ${medicine.name} — ${medicine.dosage}`, {
        size: 11,
        bold: true,
        color: [13, 110, 110],
      });
      addText(
        `Schedule: ${medicine.frequency_label || "Not specified"} | ${(medicine.food_rule || "Not specified").replaceAll("_", " ")}`
      );
      if (medicine.avoid_with) addText(`Notes: ${medicine.avoid_with}`);
    });
  }

  addText(
    "Support document only, not medical advice. Confirm this list with the prescribing clinician.",
    { size: 8, color: [100, 116, 139] }
  );

  if (typeof File === "undefined") {
    doc.save(filename);
    return "downloaded";
  }
  const file = new File([doc.output("blob")], filename, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] }) && navigator.share) {
    await navigator.share({ files: [file], title: "Current Medication List" });
    return "shared";
  }

  doc.save(filename);
  return "downloaded";
}
