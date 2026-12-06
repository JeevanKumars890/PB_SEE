/**
 * Shared pure helpers for PocketBase pb_hooks (required inside isolated hook handlers).
 */

function syncPatientAccessLists(app, patientId) {
  if (!patientId) return;
  try {
    const patient = app.findRecordById("patients", patientId);
    const links = app.findRecordsByFilter(
      "caregivers_links",
      "patient = {:pid} && status = 'active'",
      "priority",
      50,
      0,
      { pid: patientId }
    );

    const caregivers = [];
    const viewers = [];

    for (const link of links) {
      const cid = link.getString("caregiver");
      const perm = link.getString("permission") || "manage";
      const role = link.getString("link_role");
      if (!cid) continue;
      if (!viewers.includes(cid)) viewers.push(cid);
      if (perm === "manage" && role !== "doctor" && !caregivers.includes(cid)) {
        caregivers.push(cid);
      }
    }

    patient.set("authorized_caregivers", caregivers);
    patient.set("authorized_viewers", viewers);
    app.save(patient);
  } catch (err) {
    app.logger().warn("syncPatientAccessLists error", "error", String(err));
  }
}

function normalizeDrugName(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d+\s*(mg|mcg|g|ml|iu|tablet|tab|cap|capsule)\b/gi, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findInteractionsForMedicine(app, patientId, newDrugName, excludeMedId) {
  const target = normalizeDrugName(newDrugName);
  if (!target) return [];

  const activeMeds = app.findRecordsByFilter(
    "medicines",
    "patient = {:pid} && is_active = true",
    "",
    100,
    0,
    { pid: patientId }
  );

  const allRules = app.findRecordsByFilter("interactions", "id != ''", "", 500, 0);
  const warnings = [];
  const seen = new Set();

  for (const med of activeMeds) {
    if (excludeMedId && med.id === excludeMedId) continue;
    const otherName = normalizeDrugName(med.getString("generic_name") || med.getString("name"));
    if (!otherName) continue;

    for (const rule of allRules) {
      const a = rule.getString("drug_a").toLowerCase().trim();
      const b = rule.getString("drug_b").toLowerCase().trim();

      const matchAB = target.includes(a) && otherName.includes(b);
      const matchBA = target.includes(b) && otherName.includes(a);

      if (matchAB || matchBA) {
        const key = `${rule.id}:${med.id}`;
        if (seen.has(key)) continue;
        seen.add(key);

        warnings.push({
          interaction_id: rule.id,
          with_medicine_id: med.id,
          with_medicine_name: med.getString("name"),
          drug_a: a,
          drug_b: b,
          severity: rule.getString("severity"),
          summary: rule.getString("summary"),
          advice: rule.getString("advice"),
          disclaimer: "Basic interaction check only. Always consult your doctor or pharmacist.",
        });
      }
    }
  }

  return warnings;
}

module.exports = {
  syncPatientAccessLists,
  normalizeDrugName,
  findInteractionsForMedicine,
};
