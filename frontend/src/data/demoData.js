/**
 * Strictly fictional demo dataset for instant recruiter/examiner walkthroughs
 * without needing signup or a running backend.
 */

const today = new Date();
const ymd = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  return ymd(d);
};

export const DEMO_USERS = {
  patient: {
    id: "demo-user-patient",
    email: "patient.demo@medmate.local",
    name: "Raghavan Nair",
    role: "patient",
    phone: "+919876543210",
    preferred_language: "en",
    text_scale: 1.15,
    high_contrast: false,
    voice_enabled: true,
    consent_accepted: true,
  },
  caregiver: {
    id: "demo-user-caregiver",
    email: "caregiver.demo@medmate.local",
    name: "Ananya Nair",
    role: "caregiver",
    phone: "+919876543211",
    preferred_language: "en",
    text_scale: 1.0,
    high_contrast: false,
    voice_enabled: true,
    consent_accepted: true,
  },
};

export const DEMO_PATIENTS = [
  {
    id: "demo-pat-1",
    user: "demo-user-patient",
    full_name: "Raghavan Nair (72 yrs)",
    blood_group: "O+",
    allergies: ["Penicillin", "Sulfa drugs"],
    emergency_contact_name: "Ananya Nair (Daughter)",
    emergency_contact_phone: "+91 98765 43211",
    invite_code: "RAGH72MM",
    timezone: "Asia/Kolkata",
    grace_period_minutes: 30,
    streak_days: 6,
  },
  {
    id: "demo-pat-2",
    user: "demo-user-patient-2",
    full_name: "Lakshmi Devi (68 yrs)",
    blood_group: "B+",
    allergies: ["Aspirin sensitivity"],
    emergency_contact_name: "Ananya Nair",
    emergency_contact_phone: "+91 98765 43211",
    invite_code: "LAKS68MM",
    timezone: "Asia/Kolkata",
    grace_period_minutes: 30,
    streak_days: 11,
  },
];

export const DEMO_MEDICINES = [
  {
    id: "med-1",
    patient: "demo-pat-1",
    name: "Glycomet (Metformin)",
    generic_name: "metformin",
    dosage: "500 mg",
    form: "tablet",
    frequency_label: "1-0-1",
    food_rule: "after_food",
    avoid_with: "Avoid excess alcohol; never skip meals",
    plain_explanation: "Helps lower and steady blood sugar levels in type 2 diabetes.",
    pill_appearance: "White oval tablet with a center score line",
    pill_color: "#f1f5f9",
    pill_shape: "oval",
    is_active: true,
    times: [
      { id: "sch-1a", time_of_day: "08:30", slot_label: "morning" },
      { id: "sch-1b", time_of_day: "20:30", slot_label: "night" },
    ],
    stock: 18,
    low_stock_threshold: 7,
    expiry_date: daysAgo(-90),
  },
  {
    id: "med-2",
    patient: "demo-pat-1",
    name: "Amlopress (Amlodipine)",
    generic_name: "amlodipine",
    dosage: "5 mg",
    form: "tablet",
    frequency_label: "1-0-0",
    food_rule: "anytime",
    avoid_with: "Limit grapefruit juice; stand up slowly from bed",
    plain_explanation: "Relaxes blood vessels to keep blood pressure in a healthy range.",
    pill_appearance: "Small pale-blue octagonal tablet",
    pill_color: "#bae6fd",
    pill_shape: "round",
    is_active: true,
    times: [{ id: "sch-2a", time_of_day: "08:00", slot_label: "morning" }],
    stock: 5,
    low_stock_threshold: 7,
    expiry_date: daysAgo(-10), // Expiring in 10 days -> triggers alert!
  },
  {
    id: "med-3",
    patient: "demo-pat-1",
    name: "Atorva (Atorvastatin)",
    generic_name: "atorvastatin",
    dosage: "20 mg",
    form: "tablet",
    frequency_label: "0-0-1",
    food_rule: "after_food",
    avoid_with: "Avoid grapefruit juice and heavy alcohol",
    plain_explanation: "Lowers bad cholesterol to protect heart and blood vessels.",
    pill_appearance: "Light yellow film-coated oval tablet",
    pill_color: "#fef08a",
    pill_shape: "oval",
    is_active: true,
    times: [{ id: "sch-3a", time_of_day: "21:30", slot_label: "night" }],
    stock: 24,
    low_stock_threshold: 7,
    expiry_date: daysAgo(-180),
  },
  {
    id: "med-4",
    patient: "demo-pat-1",
    name: "Ecosprin (Aspirin)",
    generic_name: "aspirin",
    dosage: "75 mg",
    form: "tablet",
    frequency_label: "0-1-0",
    food_rule: "after_food",
    avoid_with: "Do not take with ibuprofen or on an empty stomach",
    plain_explanation: "Low-dose aspirin helps prevent unwanted blood clots.",
    pill_appearance: "Tiny pink enteric-coated round tablet",
    pill_color: "#fbcfe8",
    pill_shape: "round",
    is_active: true,
    times: [{ id: "sch-4a", time_of_day: "13:30", slot_label: "afternoon" }],
    stock: 22,
    low_stock_threshold: 7,
    expiry_date: daysAgo(-120),
  },
  {
    id: "med-5",
    patient: "demo-pat-2",
    name: "Eltroxin (Levothyroxine)",
    generic_name: "levothyroxine",
    dosage: "50 mcg",
    form: "tablet",
    frequency_label: "1-0-0",
    food_rule: "empty_stomach",
    avoid_with: "Wait 4 hours before calcium or iron tablets",
    plain_explanation: "Replaces thyroid hormone to support daily energy and metabolism.",
    pill_appearance: "Small white round tablet",
    pill_color: "#ffffff",
    pill_shape: "round",
    is_active: true,
    times: [{ id: "sch-5a", time_of_day: "07:00", slot_label: "morning" }],
    stock: 28,
    low_stock_threshold: 7,
    expiry_date: daysAgo(-200),
  },
];

export function buildDemoDoseLogs() {
  const todayStr = ymd(today);
  const logs = [
    {
      id: "dl-today-1",
      patient: "demo-pat-1",
      medicine: "med-2",
      medicine_name: "Amlopress (Amlodipine)",
      dosage: "5 mg",
      time_of_day: "08:00",
      slot_label: "morning",
      local_date: todayStr,
      scheduled_for: `${todayStr}T08:00:00`,
      status: "taken",
      taken_at: `${todayStr}T08:09:00`,
      source: "tap",
    },
    {
      id: "dl-today-2",
      patient: "demo-pat-1",
      medicine: "med-1",
      medicine_name: "Glycomet (Metformin)",
      dosage: "500 mg",
      time_of_day: "08:30",
      slot_label: "morning",
      local_date: todayStr,
      scheduled_for: `${todayStr}T08:30:00`,
      status: "taken",
      taken_at: `${todayStr}T08:34:00`,
      source: "voice",
    },
    {
      id: "dl-today-3",
      patient: "demo-pat-1",
      medicine: "med-4",
      medicine_name: "Ecosprin (Aspirin)",
      dosage: "75 mg",
      time_of_day: "13:30",
      slot_label: "afternoon",
      local_date: todayStr,
      scheduled_for: `${todayStr}T13:30:00`,
      status: "pending",
      taken_at: null,
      source: "cron",
    },
    {
      id: "dl-today-4",
      patient: "demo-pat-1",
      medicine: "med-1",
      medicine_name: "Glycomet (Metformin)",
      dosage: "500 mg",
      time_of_day: "20:30",
      slot_label: "night",
      local_date: todayStr,
      scheduled_for: `${todayStr}T20:30:00`,
      status: "pending",
      taken_at: null,
      source: "cron",
    },
    {
      id: "dl-today-5",
      patient: "demo-pat-1",
      medicine: "med-3",
      medicine_name: "Atorva (Atorvastatin)",
      dosage: "20 mg",
      time_of_day: "21:30",
      slot_label: "night",
      local_date: todayStr,
      scheduled_for: `${todayStr}T21:30:00`,
      status: "pending",
      taken_at: null,
      source: "cron",
    },
  ];

  // Add 13 prior days for rich calendar, streak & chart analytics
  const pattern = ["taken", "taken", "taken", "taken", "missed", "taken", "taken", "skipped", "taken", "taken", "missed", "taken", "taken"];
  for (let d = 1; d <= 13; d++) {
    const dt = daysAgo(d);
    const nightStatus = pattern[d - 1] || "taken";
    logs.push(
      {
        id: `dl-hist-${d}-m`,
        patient: "demo-pat-1",
        medicine: "med-2",
        medicine_name: "Amlopress (Amlodipine)",
        dosage: "5 mg",
        time_of_day: "08:00",
        slot_label: "morning",
        local_date: dt,
        scheduled_for: `${dt}T08:00:00`,
        status: "taken",
        taken_at: `${dt}T08:12:00`,
        source: "tap",
      },
      {
        id: `dl-hist-${d}-a`,
        patient: "demo-pat-1",
        medicine: "med-4",
        medicine_name: "Ecosprin (Aspirin)",
        dosage: "75 mg",
        time_of_day: "13:30",
        slot_label: "afternoon",
        local_date: dt,
        scheduled_for: `${dt}T13:30:00`,
        status: d === 4 ? "skipped" : "taken",
        taken_at: d === 4 ? null : `${dt}T13:45:00`,
        source: "tap",
      },
      {
        id: `dl-hist-${d}-n`,
        patient: "demo-pat-1",
        medicine: "med-3",
        medicine_name: "Atorva (Atorvastatin)",
        dosage: "20 mg",
        time_of_day: "21:30",
        slot_label: "night",
        local_date: dt,
        scheduled_for: `${dt}T21:30:00`,
        status: nightStatus,
        taken_at: nightStatus === "taken" ? `${dt}T21:40:00` : null,
        source: nightStatus === "missed" ? "cron" : "tap",
      }
    );
  }

  return logs;
}

export const DEMO_SYMPTOMS = [
  {
    id: "sym-1",
    patient: "demo-pat-1",
    medicine: "med-2",
    medicine_name: "Amlopress (Amlodipine)",
    symptom: "Mild ankle swelling & lightheadedness on standing",
    severity: "mild",
    occurred_at: daysAgo(2),
    notes: "Happened after morning walk; subsided after resting 15 mins. Ask Dr. Rao at next checkup.",
  },
  {
    id: "sym-2",
    patient: "demo-pat-1",
    medicine: "med-1",
    medicine_name: "Glycomet (Metformin)",
    symptom: "Slight stomach upset when dinner was delayed",
    severity: "mild",
    occurred_at: daysAgo(5),
    notes: "Resolved once taken strictly after food.",
  },
];

export const DEMO_NOTIFICATIONS = [
  {
    id: "notif-1",
    patient: "demo-pat-1",
    type: "low_stock",
    title: "Low Refill Stock: Amlopress (5 mg)",
    body: "Only 5 tablets remaining for Raghavan Nair (expiring in 10 days). Plan a pharmacy refill.",
    created: new Date(Date.now() - 3600 * 1000).toISOString(),
    status: "sent",
    escalation: "Primary Caregiver (Ananya Nair)",
  },
  {
    id: "notif-2",
    patient: "demo-pat-1",
    type: "trend_alert",
    title: "Weekly Trend Alert: Evening Doses",
    body: "2 night doses were missed in the past 10 days. Consider shifting night reminder 30 mins earlier.",
    created: new Date(Date.now() - 86400 * 1000).toISOString(),
    status: "sent",
    escalation: "Caregiver Insights",
  },
  {
    id: "notif-3",
    patient: "demo-pat-1",
    type: "missed_dose",
    title: "Missed Dose Escalation (Resolved)",
    body: "Atorva 20 mg exceeded 30-min grace period 5 days ago. Alert delivered to Primary Caregiver.",
    created: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
    status: "read",
    escalation: "Primary -> Secondary Caregiver",
  },
];

export const SAMPLE_PRESCRIPTION_TEXTS = {
  indian: `Dr. S. K. Sharma (MD General Medicine)
Patient: Raghavan Nair   Age: 72/M
Rx
1. Tab. Glycomet 500mg  1-0-1 after food x 30 days
2. Tab. Amlopress 5 mg  1-0-0 anytime x 30 days
3. Tab. Atorva 20mg  0-0-1 after food x 30 days
4. Tab. Brufen 400 mg  1-0-1 after food x 5 days
5. Cap. Omez 20mg  1-0-0 before food x 14 days`,
  us: `City Heart & Diabetes Clinic
Patient: Raghavan Nair (DOB: 04/12/1954)
1. Lisinopril 10 mg PO once daily #30
2. Warfarin 5 mg PO once at night #30
3. Aspirin 81 mg PO once daily after food #30
4. Ibuprofen 400 mg PO twice daily for 7 days`,
};
