/// <reference path="../pb_data/types.d.ts" />

/**
 * MedMate Main PocketBase Hooks & Custom API Endpoints
 */

cronAdd("medmate_minute_tick", "* * * * *", () => {
  const { runMedMateCronTick } = require(__hooks + "/cron_reminders.js");
  runMedMateCronTick($app);
});

// Health endpoint
routerAdd("GET", "/api/medmate/health", (e) => {
  return e.json(200, {
    ok: true,
    service: "medmate-pocketbase",
    timestamp: new Date().toISOString(),
  });
});

// Link a caregiver or doctor to a patient via 8-character invite code / QR token
routerAdd("POST", "/api/medmate/link-patient", (e) => {
  const authUser = e.auth;
  if (!authUser) return e.json(401, { error: "Authentication required" });

  const data = e.requestInfo().body || {};
  const code = String(data.invite_code || "").trim().toUpperCase();
  const linkedVia = data.linked_via === "qr" ? "qr" : "invite_code";
  if (!code) return e.json(400, { error: "Invite code is required" });

  let patient;
  try {
    patient = e.app.findFirstRecordByData("patients", "invite_code", code);
  } catch (_) {
    return e.json(404, { error: "Invalid invite code" });
  }

  const role = authUser.getString("role") || "caregiver";
  const linkRole = role === "doctor" ? "doctor" : (data.link_role || "primary_caregiver");
  const permission = role === "doctor" ? "view_only" : "manage";
  const priority = linkRole === "primary_caregiver" ? 1 : linkRole === "secondary_caregiver" ? 2 : linkRole === "emergency_contact" ? 3 : 99;

  const linksCol = e.app.findCollectionByNameOrId("caregivers_links");
  const link = new Record(linksCol);
  link.set("patient", patient.id);
  link.set("caregiver", authUser.id);
  link.set("link_role", linkRole);
  link.set("priority", priority);
  link.set("permission", permission);
  link.set("status", "active");
  link.set("linked_via", linkedVia);
  e.app.save(link);

  const { writeAuditLog } = require(__hooks + "/lib_notify.js");
  writeAuditLog(e.app, {
    actorId: authUser.id,
    patientId: patient.id,
    action: "caregiver.linked",
    collectionName: "caregivers_links",
    recordId: link.id,
    metadata: { linkRole, linkedVia },
  });

  return e.json(200, {
    ok: true,
    patient_id: patient.id,
    patient_name: patient.getString("full_name"),
    link_role: linkRole,
  });
}, $apis.requireAuth());

// One-tap Emergency SOS alert with optional GPS coordinates
routerAdd("POST", "/api/medmate/emergency-sos", (e) => {
  const authUser = e.auth;
  if (!authUser) return e.json(401, { error: "Authentication required" });

  const body = e.requestInfo().body || {};
  const patientId = String(body.patient_id || "");
  if (!patientId) return e.json(400, { error: "patient_id is required" });

  const patient = e.app.findRecordById("patients", patientId);
  const caregivers = patient.getStringSlice("authorized_caregivers") || [];
  const { createAndDispatchNotification, writeAuditLog } = require(__hooks + "/lib_notify.js");

  const coordsText = body.lat && body.lng
    ? ` Location: https://maps.google.com/?q=${body.lat},${body.lng}`
    : "";

  for (const cid of caregivers) {
    const recipient = e.app.findRecordById("users", cid);
    createAndDispatchNotification(e.app, {
      patientId: patient.id,
      recipientUser: recipient,
      type: "emergency_sos",
      title: `EMERGENCY SOS: ${patient.getString("full_name")}`,
      body: `${patient.getString("full_name")} pressed the Emergency Help button.${coordsText}`,
      payload: { lat: body.lat || null, lng: body.lng || null },
      preferChannels: ["in_app", "push", "email", "sms"],
    });
  }

  writeAuditLog(e.app, {
    actorId: authUser.id,
    patientId: patient.id,
    action: "sos.triggered",
    collectionName: "patients",
    recordId: patient.id,
    metadata: { lat: body.lat || null, lng: body.lng || null },
  });

  return e.json(200, { ok: true, notified_caregivers: caregivers.length });
}, $apis.requireAuth());

// Export all patient health records (GDPR / portability)
routerAdd("GET", "/api/medmate/export-data", (e) => {
  const authUser = e.auth;
  if (!authUser) return e.json(401, { error: "Authentication required" });

  const patientId = e.request.url.query().get("patient_id") || "";
  if (!patientId) return e.json(400, { error: "patient_id query param required" });

  const patient = e.app.findRecordById("patients", patientId);
  const isAllowed =
    patient.getString("user") === authUser.id ||
    (patient.getStringSlice("authorized_caregivers") || []).includes(authUser.id);
  if (!isAllowed) return e.json(403, { error: "Forbidden" });

  const filterOpts = { pid: patient.id };
  const payload = {
    exported_at: new Date().toISOString(),
    disclaimer: "Educational/adherence record export from MedMate.",
    patient,
    medicines: e.app.findRecordsByFilter("medicines", "patient = {:pid}", "", 200, 0, filterOpts),
    schedules: e.app.findRecordsByFilter("schedules", "patient = {:pid}", "", 300, 0, filterOpts),
    dose_logs: e.app.findRecordsByFilter("dose_logs", "patient = {:pid}", "-scheduled_for", 1000, 0, filterOpts),
    symptoms: e.app.findRecordsByFilter("symptoms", "patient = {:pid}", "-occurred_at", 500, 0, filterOpts),
    refills: e.app.findRecordsByFilter("refills", "patient = {:pid}", "", 200, 0, filterOpts),
  };

  const { writeAuditLog } = require(__hooks + "/lib_notify.js");
  writeAuditLog(e.app, {
    actorId: authUser.id,
    patientId: patient.id,
    action: "data.exported",
    collectionName: "patients",
    recordId: patient.id,
  });

  return e.json(200, payload);
}, $apis.requireAuth());
