/// <reference path="../pb_data/types.d.ts" />

/**
 * Automatic Drug-Drug Interaction Checker on `medicines` create.
 */

onRecordCreate((e) => {
  const { normalizeDrugName, findInteractionsForMedicine } = require(__hooks + "/lib_helpers.js");
  const generic = normalizeDrugName(e.record.getString("generic_name") || e.record.getString("name"));
  e.record.set("generic_name", generic);
  const warnings = findInteractionsForMedicine(e.app, e.record.getString("patient"), generic, "");
  e.record.set("interaction_warnings", warnings);
  e.next();
}, "medicines");

onRecordAfterCreateSuccess((e) => {
  const warnings = JSON.parse(e.record.getString("interaction_warnings") || "[]");
  const severeOrMod = warnings.filter((w) => w.severity === "severe" || w.severity === "moderate");
  if (severeOrMod.length === 0) return;

  const { createAndDispatchNotification } = require(__hooks + "/lib_notify.js");
  try {
    const patient = e.app.findRecordById("patients", e.record.getString("patient"));
    const caregivers = patient.getStringSlice("authorized_caregivers") || [];
    for (const cid of caregivers) {
      const user = e.app.findRecordById("users", cid);
      createAndDispatchNotification(e.app, {
        patientId: patient.id,
        recipientUser: user,
        type: "interaction_alert",
        title: `Interaction Warning for ${patient.getString("full_name")}`,
        body: `${e.record.getString("name")} flagged ${severeOrMod.length} potential interaction(s): ${severeOrMod[0].summary} Consult your doctor or pharmacist.`,
        payload: { medicineId: e.record.id, warnings: severeOrMod },
        preferChannels: ["in_app", "push", "email"],
      });
    }
  } catch (err) {
    e.app.logger().warn("Interaction notification skipped", "error", String(err));
  }
}, "medicines");
