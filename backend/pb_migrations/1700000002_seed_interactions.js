/// <reference path="../pb_data/types.d.ts" />

/**
 * Seeds 40 curated drug-drug interaction pairs into the `interactions` collection
 * and optionally creates fictional demo patient/caregiver accounts when MEDMATE_SEED_DEMO=true.
 */
migrate((app) => {
  const interactionsCol = app.findCollectionByNameOrId("interactions");
  let seedRaw = null;
  const candidatePaths = [
    $os.getenv("MEDMATE_SEED_PATH") || "",
    "backend/data/interactions_seed.json",
    "data/interactions_seed.json",
    "../data/interactions_seed.json",
  ].filter(Boolean);
  for (const p of candidatePaths) {
    try {
      seedRaw = $os.readFile(p);
      break;
    } catch (_) {}
  }
  const pairs = seedRaw ? JSON.parse(toString(seedRaw)) : [];

  for (const item of pairs) {
    const rec = new Record(interactionsCol);
    rec.set("drug_a", item.drug_a.toLowerCase().trim());
    rec.set("drug_b", item.drug_b.toLowerCase().trim());
    rec.set("severity", item.severity);
    rec.set("summary", item.summary);
    rec.set("advice", item.advice);
    rec.set("source", "MedMate Curated Reference v1");
    app.save(rec);
  }

  // Optional demo data seeding for quick semester/portfolio evaluation
  if (($os.getenv("MEDMATE_SEED_DEMO") || "true") === "true") {
    try {
      const usersCol = app.findCollectionByNameOrId("_pb_users_auth_");
      const patientsCol = app.findCollectionByNameOrId("patients");
      const linksCol = app.findCollectionByNameOrId("caregivers_links");
      const medsCol = app.findCollectionByNameOrId("medicines");
      const schedCol = app.findCollectionByNameOrId("schedules");
      const refillsCol = app.findCollectionByNameOrId("refills");

      const patientUser = new Record(usersCol);
      patientUser.setEmail("patient.demo@medmate.local");
      patientUser.setPassword("MedMateDemo123!");
      patientUser.setVerified(true);
      patientUser.set("name", "Raghavan Nair");
      patientUser.set("role", "patient");
      patientUser.set("phone", "+919876543210");
      patientUser.set("preferred_language", "en");
      patientUser.set("text_scale", 1.2);
      patientUser.set("voice_enabled", true);
      patientUser.set("consent_accepted", true);
      app.save(patientUser);

      const caregiverUser = new Record(usersCol);
      caregiverUser.setEmail("caregiver.demo@medmate.local");
      caregiverUser.setPassword("MedMateDemo123!");
      caregiverUser.setVerified(true);
      caregiverUser.set("name", "Ananya Nair");
      caregiverUser.set("role", "caregiver");
      caregiverUser.set("phone", "+919876543211");
      caregiverUser.set("preferred_language", "en");
      caregiverUser.set("text_scale", 1.0);
      caregiverUser.set("consent_accepted", true);
      app.save(caregiverUser);

      const patientRec = new Record(patientsCol);
      patientRec.set("user", patientUser.id);
      patientRec.set("full_name", "Raghavan Nair");
      patientRec.set("blood_group", "O+");
      patientRec.set("allergies", ["Penicillin", "Sulfa drugs"]);
      patientRec.set("emergency_contact_name", "Ananya Nair (Daughter)");
      patientRec.set("emergency_contact_phone", "+919876543211");
      patientRec.set("invite_code", "RAGH72MM");
      patientRec.set("timezone", "Asia/Kolkata");
      patientRec.set("grace_period_minutes", 30);
      patientRec.set("authorized_caregivers", [caregiverUser.id]);
      patientRec.set("authorized_viewers", [caregiverUser.id]);
      patientRec.set("created_by", patientUser.id);
      app.save(patientRec);

      const linkRec = new Record(linksCol);
      linkRec.set("patient", patientRec.id);
      linkRec.set("caregiver", caregiverUser.id);
      linkRec.set("link_role", "primary_caregiver");
      linkRec.set("priority", 1);
      linkRec.set("permission", "manage");
      linkRec.set("status", "active");
      linkRec.set("linked_via", "invite_code");
      app.save(linkRec);

      const demoMeds = [
        {
          name: "Glycomet (Metformin)",
          generic_name: "metformin",
          dosage: "500 mg",
          form: "tablet",
          frequency_label: "1-0-1",
          food_rule: "after_food",
          avoid_with: "Avoid excess alcohol; never skip meals",
          plain_explanation: "Helps control blood sugar levels steadily throughout the day.",
          pill_appearance: "White oval tablet scored in the middle",
          pill_color: "#e2e8f0",
          times: [
            { time: "08:30", slot: "morning" },
            { time: "20:30", slot: "night" },
          ],
          stock: 18,
        },
        {
          name: "Amlopress (Amlodipine)",
          generic_name: "amlodipine",
          dosage: "5 mg",
          form: "tablet",
          frequency_label: "1-0-0",
          food_rule: "anytime",
          avoid_with: "Limit grapefruit juice; stand up slowly",
          plain_explanation: "Relaxes blood vessels to keep blood pressure in a healthy range.",
          pill_appearance: "Small white octagonal tablet",
          pill_color: "#bae6fd",
          times: [{ time: "08:00", slot: "morning" }],
          stock: 5,
        },
        {
          name: "Atorva (Atorvastatin)",
          generic_name: "atorvastatin",
          dosage: "20 mg",
          form: "tablet",
          frequency_label: "0-0-1",
          food_rule: "after_food",
          avoid_with: "Avoid grapefruit juice and heavy alcohol",
          plain_explanation: "Lowers bad cholesterol to protect heart and arteries.",
          pill_appearance: "Light yellow film-coated oval tablet",
          pill_color: "#fef08a",
          times: [{ time: "21:30", slot: "night" }],
          stock: 24,
        },
      ];

      for (const m of demoMeds) {
        const med = new Record(medsCol);
        med.set("patient", patientRec.id);
        med.set("name", m.name);
        med.set("generic_name", m.generic_name);
        med.set("dosage", m.dosage);
        med.set("form", m.form);
        med.set("frequency_label", m.frequency_label);
        med.set("food_rule", m.food_rule);
        med.set("avoid_with", m.avoid_with);
        med.set("plain_explanation", m.plain_explanation);
        med.set("pill_appearance", m.pill_appearance);
        med.set("pill_color", m.pill_color);
        med.set("is_active", true);
        med.set("interaction_warnings", []);
        app.save(med);

        for (const t of m.times) {
          const s = new Record(schedCol);
          s.set("patient", patientRec.id);
          s.set("medicine", med.id);
          s.set("time_of_day", t.time);
          s.set("slot_label", t.slot);
          s.set("days_of_week", [0, 1, 2, 3, 4, 5, 6]);
          s.set("dose_amount", "1 tablet");
          s.set("is_active", true);
          s.set("reminder_lead_minutes", 0);
          app.save(s);
        }

        const r = new Record(refillsCol);
        r.set("patient", patientRec.id);
        r.set("medicine", med.id);
        r.set("current_count", m.stock);
        r.set("units_per_dose", 1);
        r.set("low_stock_threshold", 7);
        r.set("low_stock_alert_sent", false);
        r.set("expiry_alert_sent", false);
        app.save(r);
      }
    } catch (err) {
      console.log("Demo seed skipped or partial:", err);
    }
  }
}, (app) => {
  try {
    const col = app.findCollectionByNameOrId("interactions");
    const recs = app.findRecordsByFilter(col.id, "id != ''", "", 500, 0);
    for (const r of recs) app.delete(r);
  } catch (_) {}
});
