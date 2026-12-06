/// <reference path="../pb_data/types.d.ts" />

/**
 * Security guards, immutable audit logging, and refill stock decrement on dose taken.
 */

// Prevent users from self-assigning admin role via public registration or profile updates
onRecordCreateRequest((e) => {
  if (e.requestInfo().auth?.getString("role") !== "admin") {
    if (e.record.getString("role") === "admin") {
      e.record.set("role", "patient");
    }
  }
  e.next();
}, "users");

onRecordUpdateRequest((e) => {
  if (e.requestInfo().auth?.getString("role") !== "admin") {
    const original = e.app.findRecordById("users", e.record.id);
    if (e.record.getString("role") !== original.getString("role")) {
      e.record.set("role", original.getString("role"));
    }
  }
  e.next();
}, "users");

// Audit medicine changes
onRecordAfterCreateSuccess((e) => {
  const { writeAuditLog } = require(__hooks + "/lib_notify.js");
  writeAuditLog(e.app, {
    patientId: e.record.getString("patient"),
    action: "medicine.create",
    collectionName: "medicines",
    recordId: e.record.id,
    metadata: { name: e.record.getString("name"), dosage: e.record.getString("dosage") },
  });
}, "medicines");

// Decrement refill stock when a dose_log transitions to "taken" & alert on low stock
onRecordAfterUpdateSuccess((e) => {
  const { writeAuditLog, createAndDispatchNotification } = require(__hooks + "/lib_notify.js");
  const status = e.record.getString("status");
  if (status !== "taken") return;

  const medId = e.record.getString("medicine");
  const patientId = e.record.getString("patient");

  writeAuditLog(e.app, {
    actorId: e.record.getString("logged_by"),
    patientId,
    action: "dose.taken",
    collectionName: "dose_logs",
    recordId: e.record.id,
    metadata: { medicineId: medId, source: e.record.getString("source") },
  });

  try {
    const refill = e.app.findFirstRecordByData("refills", "medicine", medId);
    const perDose = refill.getFloat("units_per_dose") || 1;
    const nextCount = Math.max(0, refill.getFloat("current_count") - perDose);
    refill.set("current_count", nextCount);

    const threshold = refill.getFloat("low_stock_threshold") || 7;
    if (nextCount <= threshold && !refill.getBool("low_stock_alert_sent")) {
      refill.set("low_stock_alert_sent", true);
      const patient = e.app.findRecordById("patients", patientId);
      const med = e.app.findRecordById("medicines", medId);
      const recipients = [patient.getString("user"), ...(patient.getStringSlice("authorized_caregivers") || [])].filter(Boolean);

      for (const uid of new Set(recipients)) {
        const user = e.app.findRecordById("users", uid);
        createAndDispatchNotification(e.app, {
          patientId,
          recipientUser: user,
          type: "low_stock",
          title: `Low Refill Stock: ${med.getString("name")}`,
          body: `Only ${nextCount} unit(s) left for ${patient.getString("full_name")}. Please plan a refill soon.`,
          payload: { medicineId: medId, remaining: nextCount },
          preferChannels: ["in_app", "push"],
        });
      }
    }

    e.app.save(refill);
  } catch (_) {
    // Refill tracking is optional per medicine
  }
}, "dose_logs");
