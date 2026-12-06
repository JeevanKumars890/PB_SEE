/// <reference path="../pb_data/types.d.ts" />

/**
 * MedMate PocketBase Schema Migration (PocketBase v0.25+)
 * Creates all 13 collections, RBAC API rules, and relational indexes.
 */
migrate((app) => {
  // ---------------------------------------------------------------------------
  // 1. Extend built-in `users` auth collection
  // ---------------------------------------------------------------------------
  const users = app.findCollectionByNameOrId("_pb_users_auth_");

  users.fields.add(new SelectField({
    name: "role",
    values: ["patient", "caregiver", "doctor", "admin"],
    maxSelect: 1,
    required: true,
  }));
  users.fields.add(new TextField({ name: "phone", max: 32 }));
  users.fields.add(new SelectField({
    name: "preferred_language",
    values: ["en", "hi", "kn", "ta"],
    maxSelect: 1,
  }));
  users.fields.add(new NumberField({ name: "text_scale", min: 1, max: 1.6 }));
  users.fields.add(new BoolField({ name: "high_contrast" }));
  users.fields.add(new BoolField({ name: "voice_enabled" }));
  users.fields.add(new BoolField({ name: "consent_accepted" }));
  users.fields.add(new DateField({ name: "consent_accepted_at" }));

  users.listRule = "id = @request.auth.id";
  users.viewRule = 'id = @request.auth.id || @request.auth.role = "admin"';
  users.createRule = "";
  users.updateRule = "id = @request.auth.id";
  users.deleteRule = "id = @request.auth.id";
  app.save(users);

  // ---------------------------------------------------------------------------
  // 2. `patients`
  // ---------------------------------------------------------------------------
  const patients = new Collection({
    name: "patients",
    type: "base",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "full_name", type: "text", required: true, max: 160 },
      { name: "date_of_birth", type: "date" },
      { name: "blood_group", type: "text", max: 16 },
      { name: "allergies", type: "json" },
      { name: "emergency_contact_name", type: "text", max: 120 },
      { name: "emergency_contact_phone", type: "text", max: 32 },
      { name: "invite_code", type: "text", max: 16 },
      { name: "invite_expires_at", type: "date" },
      { name: "timezone", type: "text", max: 64 },
      { name: "grace_period_minutes", type: "number", min: 5, max: 180 },
      { name: "authorized_caregivers", type: "relation", collectionId: users.id, maxSelect: 20 },
      { name: "authorized_viewers", type: "relation", collectionId: users.id, maxSelect: 30 },
      { name: "created_by", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_patients_invite_code ON patients (invite_code) WHERE invite_code != ''",
    ],
    listRule: '@request.auth.id != "" && (user = @request.auth.id || created_by = @request.auth.id || authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (user = @request.auth.id || created_by = @request.auth.id || authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && @request.body.created_by = @request.auth.id',
    updateRule: '@request.auth.id != "" && (user = @request.auth.id || authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (user = @request.auth.id || created_by = @request.auth.id)',
  });
  app.save(patients);
  const patientsId = app.findCollectionByNameOrId("patients").id;

  // ---------------------------------------------------------------------------
  // 3. `caregivers_links`
  // ---------------------------------------------------------------------------
  const caregiversLinks = new Collection({
    name: "caregivers_links",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "caregiver", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      {
        name: "link_role",
        type: "select",
        values: ["primary_caregiver", "secondary_caregiver", "emergency_contact", "doctor"],
        maxSelect: 1,
        required: true,
      },
      { name: "priority", type: "number", min: 1, max: 99 },
      { name: "permission", type: "select", values: ["manage", "view_only"], maxSelect: 1 },
      { name: "status", type: "select", values: ["pending", "active", "revoked"], maxSelect: 1 },
      { name: "linked_via", type: "select", values: ["invite_code", "qr", "direct"], maxSelect: 1 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_caregiver_patient_unique ON caregivers_links (patient, caregiver)",
    ],
    listRule: '@request.auth.id != "" && (caregiver = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (caregiver = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (caregiver = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (caregiver = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(caregiversLinks);

  // ---------------------------------------------------------------------------
  // 4. `prescriptions`
  // ---------------------------------------------------------------------------
  const prescriptions = new Collection({
    name: "prescriptions",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "uploaded_by", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      {
        name: "image",
        type: "file",
        maxSelect: 1,
        maxSize: 10485760,
        mimeTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
        protected: true,
      },
      { name: "is_encrypted", type: "bool" },
      { name: "raw_ocr_text", type: "text" },
      { name: "parsed_json", type: "json" },
      { name: "doctor_name", type: "text", max: 120 },
      { name: "prescribed_date", type: "date" },
      { name: "verified_by_user", type: "bool" },
      { name: "notes", type: "text" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(prescriptions);
  const prescriptionsId = app.findCollectionByNameOrId("prescriptions").id;

  // ---------------------------------------------------------------------------
  // 5. `medicines`
  // ---------------------------------------------------------------------------
  const medicines = new Collection({
    name: "medicines",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "prescription", type: "relation", collectionId: prescriptionsId, maxSelect: 1 },
      { name: "name", type: "text", required: true, max: 160 },
      { name: "generic_name", type: "text", max: 160 },
      { name: "dosage", type: "text", required: true, max: 80 },
      {
        name: "form",
        type: "select",
        values: ["tablet", "capsule", "syrup", "injection", "drops", "inhaler", "other"],
        maxSelect: 1,
      },
      { name: "frequency_label", type: "text", max: 80 },
      {
        name: "food_rule",
        type: "select",
        values: ["before_food", "after_food", "with_food", "empty_stomach", "anytime"],
        maxSelect: 1,
      },
      { name: "avoid_with", type: "text", max: 240 },
      { name: "plain_explanation", type: "text", max: 500 },
      {
        name: "pill_photo",
        type: "file",
        maxSelect: 1,
        maxSize: 5242880,
        mimeTypes: ["image/jpeg", "image/png", "image/webp"],
        protected: true,
      },
      { name: "pill_appearance", type: "text", max: 200 },
      { name: "pill_color", type: "text", max: 32 },
      { name: "start_date", type: "date" },
      { name: "end_date", type: "date" },
      { name: "is_active", type: "bool" },
      { name: "interaction_warnings", type: "json" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(medicines);
  const medicinesId = app.findCollectionByNameOrId("medicines").id;

  // ---------------------------------------------------------------------------
  // 6. `schedules`
  // ---------------------------------------------------------------------------
  const schedules = new Collection({
    name: "schedules",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "medicine", type: "relation", collectionId: medicinesId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "time_of_day", type: "text", required: true, max: 10 },
      {
        name: "slot_label",
        type: "select",
        values: ["morning", "afternoon", "evening", "night", "custom"],
        maxSelect: 1,
      },
      { name: "days_of_week", type: "json" },
      { name: "dose_amount", type: "text", max: 64 },
      { name: "is_active", type: "bool" },
      { name: "reminder_lead_minutes", type: "number", min: 0, max: 60 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(schedules);
  const schedulesId = app.findCollectionByNameOrId("schedules").id;

  // ---------------------------------------------------------------------------
  // 7. `dose_logs`
  // ---------------------------------------------------------------------------
  const doseLogs = new Collection({
    name: "dose_logs",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "medicine", type: "relation", collectionId: medicinesId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "schedule", type: "relation", collectionId: schedulesId, maxSelect: 1 },
      { name: "scheduled_for", type: "date", required: true },
      { name: "local_date", type: "text", required: true, max: 16 },
      {
        name: "status",
        type: "select",
        values: ["pending", "snoozed", "taken", "skipped", "missed"],
        maxSelect: 1,
        required: true,
      },
      { name: "taken_at", type: "date" },
      { name: "snoozed_until", type: "date" },
      { name: "reminder_attempts", type: "number", min: 0, max: 20 },
      { name: "escalation_level", type: "number", min: 0, max: 5 },
      { name: "logged_by", type: "relation", collectionId: users.id, maxSelect: 1 },
      {
        name: "source",
        type: "select",
        values: ["tap", "voice", "offline_sync", "caregiver", "cron"],
        maxSelect: 1,
      },
      { name: "notes", type: "text", max: 300 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_dose_logs_schedule_day ON dose_logs (schedule, local_date) WHERE schedule != ''",
      "CREATE INDEX idx_dose_logs_patient_date ON dose_logs (patient, local_date)",
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(doseLogs);
  const doseLogsId = app.findCollectionByNameOrId("dose_logs").id;

  // ---------------------------------------------------------------------------
  // 8. `interactions`
  // ---------------------------------------------------------------------------
  const interactions = new Collection({
    name: "interactions",
    type: "base",
    fields: [
      { name: "drug_a", type: "text", required: true, max: 120 },
      { name: "drug_b", type: "text", required: true, max: 120 },
      { name: "severity", type: "select", values: ["mild", "moderate", "severe"], maxSelect: 1, required: true },
      { name: "summary", type: "text", required: true, max: 500 },
      { name: "advice", type: "text", required: true, max: 500 },
      { name: "source", type: "text", max: 120 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX idx_interactions_drugs ON interactions (drug_a, drug_b)",
    ],
    listRule: '@request.auth.id != ""',
    viewRule: '@request.auth.id != ""',
    createRule: '@request.auth.role = "admin"',
    updateRule: '@request.auth.role = "admin"',
    deleteRule: '@request.auth.role = "admin"',
  });
  app.save(interactions);

  // ---------------------------------------------------------------------------
  // 9. `notifications`
  // ---------------------------------------------------------------------------
  const notifications = new Collection({
    name: "notifications",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "recipient", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "dose_log", type: "relation", collectionId: doseLogsId, maxSelect: 1 },
      {
        name: "type",
        type: "select",
        values: ["dose_reminder", "missed_dose", "low_stock", "expiry_alert", "interaction_alert", "emergency_sos", "trend_alert"],
        maxSelect: 1,
        required: true,
      },
      { name: "channel", type: "select", values: ["push", "email", "sms", "in_app"], maxSelect: 1 },
      { name: "title", type: "text", required: true, max: 180 },
      { name: "body", type: "text", required: true, max: 600 },
      { name: "payload", type: "json" },
      { name: "status", type: "select", values: ["queued", "sent", "failed", "read"], maxSelect: 1 },
      { name: "sent_at", type: "date" },
      { name: "read_at", type: "date" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: '@request.auth.id != "" && (recipient = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (recipient = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && recipient = @request.auth.id',
    deleteRule: null,
  });
  app.save(notifications);

  // ---------------------------------------------------------------------------
  // 10. `symptoms`
  // ---------------------------------------------------------------------------
  const symptoms = new Collection({
    name: "symptoms",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "medicine", type: "relation", collectionId: medicinesId, maxSelect: 1 },
      { name: "logged_by", type: "relation", collectionId: users.id, maxSelect: 1, required: true },
      { name: "symptom", type: "text", required: true, max: 160 },
      { name: "severity", type: "select", values: ["mild", "moderate", "severe"], maxSelect: 1, required: true },
      { name: "occurred_at", type: "date", required: true },
      { name: "notes", type: "text", max: 600 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(symptoms);

  // ---------------------------------------------------------------------------
  // 11. `refills`
  // ---------------------------------------------------------------------------
  const refills = new Collection({
    name: "refills",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "medicine", type: "relation", collectionId: medicinesId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "current_count", type: "number", min: 0 },
      { name: "units_per_dose", type: "number", min: 0.25 },
      { name: "low_stock_threshold", type: "number", min: 1 },
      { name: "expiry_date", type: "date" },
      { name: "last_refilled_at", type: "date" },
      { name: "low_stock_alert_sent", type: "bool" },
      { name: "expiry_alert_sent", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_refills_medicine_unique ON refills (medicine)",
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(refills);

  // ---------------------------------------------------------------------------
  // 12. `audit_logs`
  // ---------------------------------------------------------------------------
  const auditLogs = new Collection({
    name: "audit_logs",
    type: "base",
    fields: [
      { name: "actor", type: "relation", collectionId: users.id, maxSelect: 1 },
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1 },
      { name: "action", type: "text", required: true, max: 100 },
      { name: "collection_name", type: "text", max: 64 },
      { name: "record_id", type: "text", max: 64 },
      { name: "metadata", type: "json" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
    ],
    listRule: '@request.auth.id != "" && (actor = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id || @request.auth.role = "admin")',
    viewRule: '@request.auth.id != "" && (actor = @request.auth.id || patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id || @request.auth.role = "admin")',
    createRule: null,
    updateRule: null,
    deleteRule: null,
  });
  app.save(auditLogs);

  // ---------------------------------------------------------------------------
  // 13. `push_subscriptions`
  // ---------------------------------------------------------------------------
  const pushSubs = new Collection({
    name: "push_subscriptions",
    type: "base",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "endpoint", type: "text", required: true },
      { name: "p256dh", type: "text", required: true },
      { name: "auth", type: "text", required: true },
      { name: "device_label", type: "text", max: 120 },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE UNIQUE INDEX idx_push_endpoint_unique ON push_subscriptions (endpoint)",
    ],
    listRule: '@request.auth.id != "" && user = @request.auth.id',
    viewRule: '@request.auth.id != "" && user = @request.auth.id',
    createRule: '@request.auth.id != "" && @request.body.user = @request.auth.id',
    updateRule: '@request.auth.id != "" && user = @request.auth.id',
    deleteRule: '@request.auth.id != "" && user = @request.auth.id',
  });
  app.save(pushSubs);
}, (app) => {
  const names = [
    "push_subscriptions",
    "audit_logs",
    "refills",
    "symptoms",
    "notifications",
    "interactions",
    "dose_logs",
    "schedules",
    "medicines",
    "prescriptions",
    "caregivers_links",
    "patients",
  ];
  for (const name of names) {
    try {
      const col = app.findCollectionByNameOrId(name);
      app.delete(col);
    } catch (_) {}
  }
});
