/// <reference path="../pb_data/types.d.ts" />

migrate((app) => {
  const patientsId = app.findCollectionByNameOrId("patients").id;
  const usersId = app.findCollectionByNameOrId("_pb_users_auth_").id;
  const patients = app.findCollectionByNameOrId("patients");
  patients.fields.add(new BoolField({ name: "caregiver_alerts_enabled" }));
  patients.fields.add(new TextField({ name: "quiet_hours_start", max: 5 }));
  patients.fields.add(new TextField({ name: "quiet_hours_end", max: 5 }));
  patients.updateRule =
    '@request.auth.id != "" && (user = @request.auth.id || (authorized_caregivers ?= @request.auth.id && @request.body.caregiver_alerts_enabled:changed = false && @request.body.quiet_hours_start:changed = false && @request.body.quiet_hours_end:changed = false))';
  app.save(patients);

  const appointments = new Collection({
    name: "appointments",
    type: "base",
    fields: [
      { name: "patient", type: "relation", collectionId: patientsId, maxSelect: 1, required: true, cascadeDelete: true },
      { name: "created_by", type: "relation", collectionId: usersId, maxSelect: 1, required: true },
      { name: "title", type: "text", required: true, max: 160 },
      { name: "starts_at", type: "date", required: true },
      { name: "notes", type: "text", max: 500 },
      { name: "reminder_sent", type: "bool" },
      { name: "created", type: "autodate", onCreate: true, onUpdate: false },
      { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
    ],
    indexes: [
      "CREATE INDEX idx_appointments_patient_start ON appointments (patient, starts_at)",
    ],
    listRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    viewRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_viewers ?= @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    createRule: '@request.auth.id != "" && created_by = @request.auth.id && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    updateRule: '@request.auth.id != "" && @request.body.patient:changed = false && @request.body.created_by:changed = false && @request.body.reminder_sent:changed = false && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
    deleteRule: '@request.auth.id != "" && (patient.user = @request.auth.id || patient.authorized_caregivers ?= @request.auth.id)',
  });
  app.save(appointments);
}, (app) => {
  try {
    app.delete(app.findCollectionByNameOrId("appointments"));
  } catch (_) {}
  const patients = app.findCollectionByNameOrId("patients");
  patients.fields.removeByName("caregiver_alerts_enabled");
  patients.fields.removeByName("quiet_hours_start");
  patients.fields.removeByName("quiet_hours_end");
  patients.updateRule = '@request.auth.id != "" && (user = @request.auth.id || authorized_caregivers ?= @request.auth.id)';
  app.save(patients);
});
