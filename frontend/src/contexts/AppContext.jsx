import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  DEMO_MEDICINES,
  DEMO_NOTIFICATIONS,
  DEMO_PATIENTS,
  DEMO_SYMPTOMS,
  DEMO_USERS,
  buildDemoDoseLogs,
} from "../data/demoData";
import {
  checkAllPairwiseInteractions,
  checkInteractionsAgainstList,
  getPlainExplanation,
  normalizeDrugName,
} from "../lib/interactions";
import {
  cacheOfflineSnapshot,
  enqueueOfflineAction,
  getPendingOfflineActions,
  loadOfflineSnapshot,
  removeOfflineAction,
} from "../lib/offlineQueue";
import { pb, checkPocketBaseHealth } from "../lib/pb";
import { isValidMedicationSchedule } from "../lib/medicationSchedule";
import { generateScheduleFromFrequency } from "../lib/ocr/parser";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const { i18n } = useTranslation();

  // Connectivity & backend detection
  const [isOnline, setIsOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);
  const [pbConnected, setPbConnected] = useState(false);
  const [mode, setMode] = useState(() => localStorage.getItem("medmate_mode") || "demo"); // "demo" | "pocketbase"

  // Auth & active patient
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("medmate_demo_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [patients, setPatients] = useState(() =>
    DEMO_PATIENTS.map((patient) => ({
      ...patient,
      ...JSON.parse(localStorage.getItem(`medmate_alert_preferences_${patient.id}`) || "{}"),
    }))
  );
  const [activePatientId, setActivePatientId] = useState("demo-pat-1");

  // Clinical / adherence state
  const [medicines, setMedicines] = useState(DEMO_MEDICINES);
  const [doseLogs, setDoseLogs] = useState(() => buildDemoDoseLogs());
  const [symptoms, setSymptoms] = useState(DEMO_SYMPTOMS);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const [appointments, setAppointments] = useState(() =>
    JSON.parse(localStorage.getItem("medmate_appointments") || "[]")
  );
  const [auditLogs, setAuditLogs] = useState([
    { id: "aud-1", action: "session.ready", detail: "Demo dataset initialized", created: new Date().toISOString() },
  ]);
  const [pendingQueue, setPendingQueue] = useState([]);
  const [toast, setToast] = useState(null);

  // Accessibility & UI Preferences
  const [textScale, setTextScale] = useState(() => Number(localStorage.getItem("medmate_scale") || 1.05));
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem("medmate_hc") === "true");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("medmate_dark") === "true");
  const [voiceEnabled, setVoiceEnabled] = useState(() => localStorage.getItem("medmate_voice") !== "false");
  const [consentAccepted, setConsentAccepted] = useState(() => localStorage.getItem("medmate_consent") === "true");

  const showToast = useCallback((message, tone = "teal") => {
    setToast({ id: Date.now(), message, tone });
    setTimeout(() => setToast(null), 4500);
  }, []);

  // Apply accessibility classes & CSS scale variable
  useEffect(() => {
    document.documentElement.style.setProperty("--medmate-scale", String(textScale));
    document.documentElement.classList.toggle("high-contrast", highContrast);
    document.documentElement.classList.toggle("dark", darkMode);
    localStorage.setItem("medmate_scale", String(textScale));
    localStorage.setItem("medmate_hc", String(highContrast));
    localStorage.setItem("medmate_dark", String(darkMode));
    localStorage.setItem("medmate_voice", String(voiceEnabled));
  }, [textScale, highContrast, darkMode, voiceEnabled]);

  // Monitor PocketBase health & network connectivity
  useEffect(() => {
    checkPocketBaseHealth().then(setPbConnected);
    getPendingOfflineActions().then(setPendingQueue);

    const onOnline = () => {
      setIsOnline(true);
      showToast("Back online — syncing queued medication logs...", "teal");
    };
    const onOffline = () => {
      setIsOnline(false);
      showToast("Offline mode active — actions will save locally and sync automatically.", "amber");
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [showToast]);

  // Flush offline queue whenever online
  useEffect(() => {
    if (!isOnline || pendingQueue.length === 0) return;
    (async () => {
      for (const action of pendingQueue) {
        if (mode === "pocketbase" && pb.authStore.isValid && action.type === "DOSE_UPDATE") {
          try {
            await pb.collection("dose_logs").update(action.doseId, action.patch);
          } catch {}
        }
        await removeOfflineAction(action.queueId);
      }
      setPendingQueue([]);
    })();
  }, [isOnline, pendingQueue, mode]);

  // Cache schedule snapshot for offline viewing
  useEffect(() => {
    cacheOfflineSnapshot("medmate_snapshot", { medicines, doseLogs, activePatientId });
  }, [medicines, doseLogs, activePatientId]);

  useEffect(() => {
    if (mode === "demo") {
      localStorage.setItem("medmate_appointments", JSON.stringify(appointments));
    } else {
      localStorage.removeItem("medmate_appointments");
    }
  }, [appointments, mode]);

  useEffect(() => {
    if (mode === "pocketbase") return undefined;
    const checkAppointmentReminders = () => {
      const now = Date.now();
      const due = appointments.filter((appointment) => {
        const startsAt = new Date(appointment.starts_at).getTime();
        return !appointment.reminder_sent && startsAt > now && startsAt <= now + 86400000;
      });
      if (due.length === 0) return;

      const dueIds = new Set(due.map((appointment) => appointment.id));
      setAppointments((prev) =>
        prev.map((appointment) =>
          dueIds.has(appointment.id) ? { ...appointment, reminder_sent: true } : appointment
        )
      );
      setNotifications((prev) => [
        ...due
          .filter((appointment) => !prev.some((notification) => notification.id === `appointment-${appointment.id}`))
          .map((appointment) => ({
            id: `appointment-${appointment.id}`,
            patient: appointment.patient,
            type: "dose_reminder",
            title: `Upcoming appointment: ${appointment.title}`,
            body: `Appointment scheduled for ${new Date(appointment.starts_at).toLocaleString()}.`,
            created: new Date().toISOString(),
            status: "sent",
            escalation: "In-app reminder",
          })),
        ...prev,
      ]);
    };

    checkAppointmentReminders();
    const intervalId = window.setInterval(checkAppointmentReminders, 60000);
    return () => window.clearInterval(intervalId);
  }, [appointments, mode]);

  // Load cached offline snapshot on startup if offline
  useEffect(() => {
    if (!isOnline) {
      loadOfflineSnapshot("medmate_snapshot").then((snap) => {
        if (snap?.medicines) setMedicines(snap.medicines);
        if (snap?.doseLogs) setDoseLogs(snap.doseLogs);
      });
    }
  }, [isOnline]);

  const setLanguage = (lng) => {
    i18n.changeLanguage(lng);
    localStorage.setItem("medmate_lang", lng);
  };

  // ---------------------------------------------------------------------------
  // Auth & Demo Flows
  // ---------------------------------------------------------------------------
  const loginDemo = (role = "patient") => {
    const demoUser = role === "caregiver" ? DEMO_USERS.caregiver : role === "doctor"
      ? { ...DEMO_USERS.caregiver, id: "demo-user-doctor", name: "Dr. Meera Iyer", role: "doctor" }
      : DEMO_USERS.patient;

    setMode("demo");
    localStorage.setItem("medmate_mode", "demo");
    localStorage.setItem("medmate_demo_user", JSON.stringify(demoUser));
    setAppointments(JSON.parse(localStorage.getItem("medmate_appointments") || "[]"));
    setUser(demoUser);
    setActivePatientId("demo-pat-1");
    showToast(`Signed in as ${demoUser.name} (${demoUser.role})`, "teal");
  };

  const loginPocketBase = async (email, password) => {
    const authData = await pb.collection("users").authWithPassword(email, password);
    setMode("pocketbase");
    localStorage.setItem("medmate_mode", "pocketbase");
    setUser(authData.record);
    await hydrateFromPocketBase(authData.record);
    showToast(`Connected to PocketBase as ${authData.record.name}`, "teal");
  };

  const signupPocketBase = async ({ name, email, password, role, phone }) => {
    await pb.collection("users").create({
      name,
      email,
      password,
      passwordConfirm: password,
      role,
      phone,
      preferred_language: i18n.language,
      text_scale: textScale,
      voice_enabled: voiceEnabled,
      consent_accepted: consentAccepted,
    });
    await loginPocketBase(email, password);
    if (role === "patient") {
      await pb.collection("patients").create({
        user: pb.authStore.record.id,
        full_name: name,
        created_by: pb.authStore.record.id,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        grace_period_minutes: 30,
      });
      await hydrateFromPocketBase(pb.authStore.record);
    }
  };

  const hydrateFromPocketBase = async () => {
    try {
      const pats = await pb.collection("patients").getFullList({ sort: "-created" });
      if (pats.length > 0) {
        setPatients(pats);
        setActivePatientId(pats[0].id);
        const [meds, logs, syms, notifs, patientAppointments, refills, schedules] = await Promise.all([
          pb.collection("medicines").getFullList({ filter: `patient = "${pats[0].id}"` }),
          pb.collection("dose_logs").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "-scheduled_for" }),
          pb.collection("symptoms").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "-occurred_at" }),
          pb.collection("notifications").getFullList({ sort: "-created" }),
          pb.collection("appointments").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "starts_at" }),
          pb.collection("refills").getFullList({ filter: `patient = "${pats[0].id}"` }),
          pb.collection("schedules").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "time_of_day" }),
        ]);
        setMedicines(
          meds.map((medicine) => {
            const refill = refills.find((record) => record.medicine === medicine.id);
            const medicineSchedules = schedules.filter(
              (schedule) => schedule.medicine === medicine.id && schedule.is_active
            );
            return {
              ...medicine,
              times:
                medicineSchedules.length > 0
                  ? medicineSchedules.map((schedule) => ({
                      id: schedule.id,
                      time_of_day: schedule.time_of_day,
                      slot_label: schedule.slot_label,
                    }))
                  : medicine.times ||
                generateScheduleFromFrequency(medicine.frequency_label).times.map((time) => ({
                  time_of_day: time.time,
                  slot_label: time.slot,
                })),
              stock: refill?.current_count ?? medicine.stock,
              low_stock_threshold: refill?.low_stock_threshold ?? 7,
              expiry_date: refill?.expiry_date || medicine.expiry_date,
              refill_id: refill?.id,
            };
          })
        );
        setDoseLogs(
          logs.map((log) => {
            const medicine = meds.find((item) => item.id === log.medicine);
            const schedule = schedules.find((item) => item.id === log.schedule);
            return {
              ...log,
              medicine_name: medicine?.name || "Medicine",
              dosage: medicine?.dosage || "",
              time_of_day: schedule?.time_of_day || log.time_of_day || "",
              slot_label: schedule?.slot_label || log.slot_label || "",
            };
          })
        );
        setSymptoms(syms);
        setNotifications(notifs);
        setAppointments(patientAppointments);
      }
    } catch (err) {
      console.warn("PocketBase hydration fallback:", err);
    }
  };

  // Realtime subscription when connected to PocketBase
  useEffect(() => {
    if (mode !== "pocketbase" || !pb.authStore.isValid) return;
    pb.collection("dose_logs").subscribe("*", (e) => {
      if (e.action === "update" || e.action === "create") {
        setDoseLogs((prev) => {
          const exists = prev.some((d) => d.id === e.record.id);
          return exists ? prev.map((d) => (d.id === e.record.id ? e.record : d)) : [e.record, ...prev];
        });
      }
    });
    pb.collection("notifications").subscribe("*", (e) => {
      if (e.action === "create") {
        setNotifications((prev) => [e.record, ...prev]);
        showToast(e.record.title, "amber");
      }
    });
    return () => {
      pb.collection("dose_logs").unsubscribe("*");
      pb.collection("notifications").unsubscribe("*");
    };
  }, [mode, showToast]);

  const logout = () => {
    pb.authStore.clear();
    localStorage.removeItem("medmate_demo_user");
    setUser(null);
    showToast("Signed out safely.", "slate");
  };

  // ---------------------------------------------------------------------------
  // Core Clinical & Adherence Mutations (Demo + Offline + PocketBase)
  // ---------------------------------------------------------------------------
  const activePatient = useMemo(
    () => patients.find((p) => p.id === activePatientId) || patients[0],
    [patients, activePatientId]
  );

  const patientMedicines = useMemo(
    () => medicines.filter((m) => m.patient === activePatient?.id && m.is_active !== false),
    [medicines, activePatient]
  );

  const patientDoseLogs = useMemo(
    () => doseLogs.filter((d) => d.patient === activePatient?.id),
    [doseLogs, activePatient]
  );

  const patientAppointments = useMemo(
    () => appointments.filter((appointment) => appointment.patient === activePatient?.id),
    [appointments, activePatient]
  );

  const patientInteractions = useMemo(
    () => checkAllPairwiseInteractions(patientMedicines),
    [patientMedicines]
  );

  const adherenceRate = useMemo(() => {
    const finalized = patientDoseLogs.filter((d) => ["taken", "missed", "skipped"].includes(d.status));
    if (finalized.length === 0) return 100;
    const taken = finalized.filter((d) => d.status === "taken").length;
    return Math.round((taken / finalized.length) * 100);
  }, [patientDoseLogs]);

  const appendAudit = useCallback((action, detail) => {
    setAuditLogs((prev) => [
      { id: `aud-${Date.now()}`, action, detail, created: new Date().toISOString() },
      ...prev.slice(0, 49),
    ]);
  }, []);

  const markDoseStatus = async (doseId, status, source = "tap") => {
    const nowIso = new Date().toISOString();
    const snoozedUntil = status === "snoozed" ? new Date(Date.now() + 10 * 60000).toISOString() : null;
    const patch = {
      status,
      taken_at: status === "taken" ? nowIso : null,
      snoozed_until: snoozedUntil,
      source,
    };

    let targetMedId = null;
    setDoseLogs((prev) =>
      prev.map((d) => {
        if (d.id === doseId) {
          targetMedId = d.medicine;
          return { ...d, ...patch };
        }
        return d;
      })
    );

    // Decrement pill stock locally on taken
    if (status === "taken" && targetMedId) {
      setMedicines((prev) =>
        prev.map((m) =>
          m.id === targetMedId && typeof m.stock === "number"
            ? { ...m, stock: Math.max(0, m.stock - 1) }
            : m
        )
      );
    }

    appendAudit(`dose.${status}`, `Dose ${doseId} marked ${status} via ${source}`);

    if (!isOnline) {
      const queued = await enqueueOfflineAction({ type: "DOSE_UPDATE", doseId, patch });
      setPendingQueue((prev) => [...prev, queued]);
      showToast(`Saved offline (${status}). Will sync when online.`, "amber");
      return;
    }

    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        await pb.collection("dose_logs").update(doseId, patch);
      } catch {}
    }

    showToast(
      status === "taken"
        ? "Great job! Dose marked as taken."
        : status === "snoozed"
        ? "Reminder snoozed for 10 minutes."
        : "Dose marked as skipped.",
      status === "taken" ? "teal" : "amber"
    );
  };

  const addMedicineWithSchedules = async (medInput) => {
    const pid = activePatient?.id || "demo-pat-1";
    const generatedSchedule = generateScheduleFromFrequency(medInput.frequency_label);
    const times = medInput.times?.length ? medInput.times : generatedSchedule.times;
    if (!isValidMedicationSchedule(times)) {
      showToast("Add at least one valid, unique dose time.", "amber");
      return null;
    }
    const frequency_label = generatedSchedule.frequency_label;
    const warnings = checkInteractionsAgainstList(medInput.name, patientMedicines);

    const newMed = {
      id: `med-${Date.now()}`,
      patient: pid,
      name: medInput.name,
      generic_name: normalizeDrugName(medInput.generic_name || medInput.name),
      dosage: medInput.dosage || "1 tablet",
      form: medInput.form || "tablet",
      frequency_label,
      food_rule: medInput.food_rule || "after_food",
      avoid_with: medInput.avoid_with || "Check label for food/alcohol warnings",
      plain_explanation: medInput.plain_explanation || getPlainExplanation(medInput.name),
      pill_appearance: medInput.pill_appearance || "Standard tablet",
      pill_color: medInput.pill_color || "#cbd5e1",
      pill_shape: medInput.pill_shape || "round",
      is_active: true,
      times: times.map((time, i) => ({
        id: `sch-${Date.now()}-${i}`,
        time_of_day: time.time_of_day || time.time,
        slot_label: time.slot_label || time.slot || "custom",
      })),
      stock: Number(medInput.stock ?? 30),
      low_stock_threshold: Number(medInput.low_stock_threshold ?? 7),
      expiry_date: medInput.expiry_date || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
      interaction_warnings: warnings,
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    const newLogs = newMed.times.map((t, idx) => ({
      id: `dl-${Date.now()}-${idx}`,
      patient: pid,
      medicine: newMed.id,
      medicine_name: newMed.name,
      dosage: newMed.dosage,
      time_of_day: t.time_of_day,
      slot_label: t.slot_label,
      local_date: todayStr,
      scheduled_for: `${todayStr}T${t.time_of_day}:00`,
      status: "pending",
      taken_at: null,
      source: "schedule",
    }));

    setMedicines((prev) => [newMed, ...prev]);
    if (mode !== "pocketbase" || !pb.authStore.isValid) {
      setDoseLogs((prev) => [...newLogs, ...prev]);
    }
    appendAudit("medicine.create", `Added ${newMed.name} (${newMed.dosage})`);

    if (warnings.length > 0) {
      setNotifications((prev) => [
        {
          id: `notif-${Date.now()}`,
          patient: pid,
          type: "interaction_alert",
          title: `Interaction Alert: ${newMed.name}`,
          body: `${warnings[0].summary} Consult your doctor or pharmacist.`,
          created: new Date().toISOString(),
          status: "sent",
          escalation: "Patient & Caregiver",
        },
        ...prev,
      ]);
    }

    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        const createdMed = await pb.collection("medicines").create({
          patient: pid,
          name: newMed.name,
          generic_name: newMed.generic_name,
          dosage: newMed.dosage,
          form: newMed.form,
          frequency_label: newMed.frequency_label,
          food_rule: newMed.food_rule,
          avoid_with: newMed.avoid_with,
          plain_explanation: newMed.plain_explanation,
          pill_appearance: newMed.pill_appearance,
          pill_color: newMed.pill_color,
          is_active: true,
        });
        const createdSchedules = [];
        for (const t of newMed.times) {
          const schedule = await pb.collection("schedules").create({
            patient: pid,
            medicine: createdMed.id,
            time_of_day: t.time_of_day,
            slot_label: t.slot_label || "custom",
            days_of_week: [0, 1, 2, 3, 4, 5, 6],
            dose_amount: newMed.dosage,
            is_active: true,
          });
          createdSchedules.push({
            id: schedule.id,
            time_of_day: schedule.time_of_day,
            slot_label: schedule.slot_label,
          });
        }
        const refill = await pb.collection("refills").create({
          patient: pid,
          medicine: createdMed.id,
          current_count: newMed.stock,
          units_per_dose: 1,
          low_stock_threshold: newMed.low_stock_threshold,
          expiry_date: newMed.expiry_date,
          low_stock_alert_sent: false,
          expiry_alert_sent: false,
        });
        setMedicines((prev) =>
          prev.map((medicine) =>
            medicine.id === newMed.id
              ? { ...medicine, id: createdMed.id, refill_id: refill.id, times: createdSchedules }
              : medicine
          )
        );
        setDoseLogs((prev) =>
          prev.map((log) =>
            log.medicine === newMed.id ? { ...log, medicine: createdMed.id } : log
          )
        );
      } catch (error) {
        console.error("PocketBase medicine sync failed", error);
        showToast("Medicine was added locally, but cloud stock syncing did not complete.", "amber");
      }
    }

    return { newMed, warnings };
  };

  const updateMedicineAndSchedules = async (medId, medInput) => {
    const existing = medicines.find((medicine) => medicine.id === medId);
    const times = medInput.times || existing?.times || [];
    if (!existing || !medInput.name?.trim() || !medInput.dosage?.trim()) {
      showToast("Enter a medicine name and dosage.", "amber");
      return false;
    }
    if (!isValidMedicationSchedule(times)) {
      showToast("Add at least one valid, unique dose time.", "amber");
      return false;
    }

    const fields = {
      name: medInput.name.trim(),
      generic_name: normalizeDrugName(medInput.generic_name || medInput.name),
      dosage: medInput.dosage.trim(),
      form: medInput.form || existing.form || "tablet",
      frequency_label: String(medInput.frequency_label || existing.frequency_label || "").trim(),
      food_rule: medInput.food_rule || existing.food_rule || "after_food",
      avoid_with: medInput.avoid_with || "",
      plain_explanation: medInput.plain_explanation || existing.plain_explanation || "",
      pill_appearance: medInput.pill_appearance || "",
      pill_color: medInput.pill_color || existing.pill_color || "#cbd5e1",
      pill_shape: medInput.pill_shape || existing.pill_shape || "round",
      stock:
        medInput.stock === ""
          ? existing.stock
          : Number(medInput.stock ?? existing.stock ?? 0),
      low_stock_threshold: Number(medInput.low_stock_threshold ?? existing.low_stock_threshold ?? 7),
      expiry_date: medInput.expiry_date || existing.expiry_date || "",
      interaction_warnings: checkInteractionsAgainstList(
        medInput.name,
        patientMedicines.filter((medicine) => medicine.id !== medId)
      ),
    };
    if (!fields.frequency_label) {
      showToast("Enter the prescribed frequency.", "amber");
      return false;
    }

    const updatedTimes = times.map((time, index) => ({
      id: existing.times?.[index]?.id || `sch-${Date.now()}-${index}`,
      time_of_day: time.time_of_day || time.time,
      slot_label: time.slot_label || time.slot || "custom",
    }));

    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        const updatedRecord = await pb.collection("medicines").update(medId, {
          name: fields.name,
          generic_name: fields.generic_name,
          dosage: fields.dosage,
          form: fields.form,
          frequency_label: fields.frequency_label,
          food_rule: fields.food_rule,
          avoid_with: fields.avoid_with,
          plain_explanation: fields.plain_explanation,
          pill_appearance: fields.pill_appearance,
          pill_color: fields.pill_color,
          interaction_warnings: fields.interaction_warnings,
        });
        const schedules = await pb.collection("schedules").getFullList({
          filter: `medicine = "${medId}"`,
          sort: "time_of_day",
        });
        const savedSchedules = [];
        for (const [index, time] of updatedTimes.entries()) {
          const scheduleFields = {
            time_of_day: time.time_of_day,
            slot_label: time.slot_label,
            dose_amount: fields.dosage,
            is_active: true,
          };
          const schedule = schedules[index];
          const savedSchedule = schedule
            ? await pb.collection("schedules").update(schedule.id, scheduleFields)
            : await pb.collection("schedules").create({
                ...scheduleFields,
                patient: existing.patient,
                medicine: medId,
                days_of_week: [0, 1, 2, 3, 4, 5, 6],
              });
          savedSchedules.push({
            id: savedSchedule.id,
            time_of_day: savedSchedule.time_of_day,
            slot_label: savedSchedule.slot_label,
          });
        }
        for (const schedule of schedules.slice(updatedTimes.length)) {
          if (schedule.is_active) {
            await pb.collection("schedules").update(schedule.id, { is_active: false });
          }
        }
        const today = new Date().toISOString().slice(0, 10);
        const pendingToday = await pb.collection("dose_logs").getFullList({
          filter: `medicine = "${medId}" && local_date = "${today}" && status = "pending"`,
        });
        await Promise.all(
          pendingToday.map((log) => pb.collection("dose_logs").delete(log.id))
        );
        setDoseLogs((prev) =>
          prev.filter(
            (log) =>
              !(
                log.medicine === medId &&
                log.local_date === today &&
                log.status === "pending"
              )
          )
        );
        if (existing.refill_id) {
          await pb.collection("refills").update(existing.refill_id, {
            current_count: fields.stock,
            low_stock_threshold: fields.low_stock_threshold,
            expiry_date: fields.expiry_date || "",
          });
        }
        setMedicines((prev) =>
          prev.map((medicine) =>
            medicine.id === medId
              ? { ...medicine, ...updatedRecord, ...fields, times: savedSchedules }
              : medicine
          )
        );
      } catch (error) {
        console.error("PocketBase medicine update failed", error);
        await hydrateFromPocketBase();
        showToast("Could not save all medicine changes. Check the current values and retry.", "amber");
        return false;
      }
    } else {
      setMedicines((prev) =>
        prev.map((medicine) =>
          medicine.id === medId ? { ...medicine, ...fields, times: updatedTimes } : medicine
        )
      );
      const today = new Date().toISOString().slice(0, 10);
      setDoseLogs((prev) => {
        const todayPending = prev
          .filter(
            (log) =>
              log.medicine === medId &&
              log.local_date === today &&
              log.status === "pending"
          )
          .sort((a, b) => (a.time_of_day || "").localeCompare(b.time_of_day || ""));
        const pendingIds = new Set(todayPending.map((log) => log.id));
        const retained = prev.filter((log) => !pendingIds.has(log.id));
        const replacementLogs = updatedTimes.map((time, index) => ({
          ...(todayPending[index] || {
            id: `dl-${Date.now()}-${index}`,
            patient: existing.patient,
            medicine: medId,
            source: "schedule",
            taken_at: null,
          }),
          medicine_name: fields.name,
          dosage: fields.dosage,
          time_of_day: time.time_of_day,
          slot_label: time.slot_label,
          local_date: today,
          scheduled_for: `${today}T${time.time_of_day}:00`,
          status: "pending",
        }));
        return [...replacementLogs, ...retained];
      });
    }

    appendAudit("medicine.updated", `${fields.name} and its schedule`);
    showToast("Medicine and schedule updated.", "teal");
    return true;
  };

  const deleteMedicine = (medId) => {
    setMedicines((prev) => prev.filter((m) => m.id !== medId));
    setDoseLogs((prev) => prev.filter((d) => d.medicine !== medId));
    appendAudit("medicine.delete", `Removed medicine ${medId}`);
    showToast("Medicine removed from schedule.", "slate");
  };

  const refillMedicineStock = async (medId, addUnits = 30) => {
    const medicine = medicines.find((item) => item.id === medId);
    if (!medicine || !Number.isFinite(addUnits) || addUnits <= 0) {
      showToast("Enter a valid refill amount.", "amber");
      return;
    }

    const nextStock = (medicine.stock || 0) + addUnits;
    if (mode === "pocketbase" && pb.authStore.isValid) {
      if (!medicine.refill_id) {
        showToast("Refill tracking is not available for this medicine yet.", "amber");
        return;
      }
      try {
        await pb.collection("refills").update(medicine.refill_id, {
          current_count: nextStock,
          low_stock_alert_sent: false,
          last_refilled_at: new Date().toISOString(),
        });
      } catch {
        showToast("Could not update refill stock. Please retry.", "amber");
        return;
      }
    }

    setMedicines((prev) =>
      prev.map((m) => (m.id === medId ? { ...m, stock: nextStock } : m))
    );
    appendAudit("refill.updated", `Added ${addUnits} units to ${medId}`);
    showToast(`Added ${addUnits} units to refill stock.`, "teal");
  };

  const saveAppointment = async ({ id, title, starts_at, notes = "" }) => {
    const startsAt = new Date(starts_at);
    if (
      !activePatient ||
      !title.trim() ||
      Number.isNaN(startsAt.getTime()) ||
      startsAt.getTime() <= Date.now()
    ) {
      showToast("Enter an appointment name and a future date and time.", "amber");
      return false;
    }

    const payload = {
      patient: activePatient.id,
      title: title.trim(),
      starts_at: startsAt.toISOString(),
      notes: notes.trim(),
      reminder_sent: false,
    };

    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        const record = id && !id.startsWith("local-")
          ? await pb.collection("appointments").update(id, payload)
          : await pb.collection("appointments").create({
              ...payload,
              created_by: pb.authStore.record.id,
            });
        setAppointments((prev) => [
          record,
          ...prev.filter((appointment) => appointment.id !== id && appointment.id !== record.id),
        ]);
      } catch {
        showToast("Could not save this appointment to PocketBase. Please retry.", "amber");
        return false;
      }
    } else {
      const appointment = {
        ...payload,
        id: id || `local-${Date.now()}`,
        reminder_sent: false,
      };
      setAppointments((prev) => [
        appointment,
        ...prev.filter((existing) => existing.id !== appointment.id),
      ]);
    }

    appendAudit(id ? "appointment.updated" : "appointment.created", title.trim());
    showToast("Appointment saved. An in-app reminder will appear within 24 hours.", "teal");
    return true;
  };

  const deleteAppointment = async (appointmentId) => {
    if (mode === "pocketbase" && pb.authStore.isValid && !appointmentId.startsWith("local-")) {
      try {
        await pb.collection("appointments").delete(appointmentId);
      } catch {
        showToast("Could not delete this appointment. Please retry.", "amber");
        return false;
      }
    }
    setAppointments((prev) => prev.filter((appointment) => appointment.id !== appointmentId));
    appendAudit("appointment.deleted", appointmentId);
    showToast("Appointment removed.", "slate");
    return true;
  };

  const updateNotificationPreferences = async (updates) => {
    if (!activePatient) return false;
    if (activePatient.user && user?.id !== activePatient.user) {
      showToast("Only the patient can change caregiver alert preferences.", "amber");
      return false;
    }

    const preferences = {
      caregiver_alerts_enabled: activePatient.caregiver_alerts_enabled ?? false,
      quiet_hours_start: activePatient.quiet_hours_start || "",
      quiet_hours_end: activePatient.quiet_hours_end || "",
      ...updates,
    };

    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        const updatedPatient = await pb.collection("patients").update(activePatient.id, preferences);
        setPatients((prev) =>
          prev.map((patient) => (patient.id === activePatient.id ? updatedPatient : patient))
        );
      } catch {
        showToast("Could not save notification preferences. Please retry.", "amber");
        return false;
      }
    } else {
      setPatients((prev) =>
        prev.map((patient) =>
          patient.id === activePatient.id ? { ...patient, ...preferences } : patient
        )
      );
      localStorage.setItem(
        `medmate_alert_preferences_${activePatient.id}`,
        JSON.stringify(preferences)
      );
    }

    appendAudit("notifications.preferences_updated", activePatient.id);
    showToast("Caregiver alert preferences saved.", "teal");
    return true;
  };

  const addSymptom = (entry) => {
    const newEntry = {
      id: `sym-${Date.now()}`,
      patient: activePatient?.id || "demo-pat-1",
      ...entry,
      occurred_at: entry.occurred_at || new Date().toISOString().slice(0, 10),
    };
    setSymptoms((prev) => [newEntry, ...prev]);
    appendAudit("symptom.logged", `${newEntry.symptom} (${newEntry.severity})`);
    showToast("Symptom saved to doctor visit diary.", "teal");
  };

  const triggerEmergencySos = () => {
    const sendSos = (coordsText = "") => {
      const alertObj = {
        id: `sos-${Date.now()}`,
        patient: activePatient?.id,
        type: "emergency_sos",
        title: `EMERGENCY SOS: ${activePatient?.full_name}`,
        body: `${activePatient?.full_name} tapped the Emergency Help button.${coordsText}`,
        created: new Date().toISOString(),
        status: "sent",
        escalation: "Primary + Secondary Caregiver + Emergency Contact",
      };
      setNotifications((prev) => [alertObj, ...prev]);
      appendAudit("sos.triggered", alertObj.body);
      showToast("Emergency SOS sent to caregiver with your alert!", "rose");
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          sendSos(
            ` Location: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
          ),
        () => sendSos(" (Location unavailable)"),
        { timeout: 3000 }
      );
    } else {
      sendSos("");
    }
  };

  const simulateMissedDoseEscalation = () => {
    const pending = patientDoseLogs.find((d) => d.status === "pending");
    const targetName = pending ? pending.medicine_name : "Atorva (Atorvastatin)";
    if (pending) {
      setDoseLogs((prev) =>
        prev.map((d) => (d.id === pending.id ? { ...d, status: "missed", escalation_level: 1 } : d))
      );
    }
    setNotifications((prev) => [
      {
        id: `notif-sim-${Date.now()}`,
        patient: activePatient?.id,
        type: "missed_dose",
        title: `Missed Dose Escalation: ${activePatient?.full_name}`,
        body: `${targetName} was not marked taken within 30 min grace period. Alerting Primary Caregiver -> Secondary Caregiver.`,
        created: new Date().toISOString(),
        status: "sent",
        escalation: "Primary Caregiver (Push + Email + SMS)",
      },
      ...prev,
    ]);
    appendAudit("cron.missed_dose", `Simulated missed-dose escalation for ${targetName}`);
    showToast("Simulated missed-dose escalation sent to Caregiver Dashboard!", "amber");
  };

  const linkCaregiverByCode = async (code) => {
    const clean = code.trim().toUpperCase();
    const match = patients.find((p) => p.invite_code === clean);
    if (mode === "pocketbase" && pb.authStore.isValid) {
      try {
        const res = await pb.send("/api/medmate/link-patient", {
          method: "POST",
          body: { invite_code: clean, linked_via: "invite_code" },
        });
        await hydrateFromPocketBase();
        showToast(`Linked to ${res.patient_name}`, "teal");
        return true;
      } catch {
        return false;
      }
    }
    if (match) {
      setActivePatientId(match.id);
      appendAudit("caregiver.linked", `Linked via invite code ${clean}`);
      showToast(`Linked to ${match.full_name}`, "teal");
      return true;
    }
    return false;
  };

  const acceptConsent = () => {
    setConsentAccepted(true);
    localStorage.setItem("medmate_consent", "true");
    appendAudit("privacy.consent", "User accepted privacy & educational disclaimer");
  };

  const exportPatientJson = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      disclaimer: "Educational/support record export from MedMate.",
      patient: activePatient,
      medicines: patientMedicines,
      dose_logs: patientDoseLogs,
      appointments: patientAppointments,
      symptoms: symptoms.filter((s) => s.patient === activePatient?.id),
      notification_preferences: {
        caregiver_alerts_enabled: Boolean(activePatient?.caregiver_alerts_enabled),
        quiet_hours_start: activePatient?.quiet_hours_start || "",
        quiet_hours_end: activePatient?.quiet_hours_end || "",
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `medmate-export-${activePatient?.id || "patient"}.json`;
    a.click();
    URL.revokeObjectURL(url);
    appendAudit("data.exported", "Downloaded JSON health data backup");
    showToast("Downloaded your JSON health data export.", "teal");
  };

  const deleteAllLocalData = () => {
    localStorage.clear();
    setMedicines([]);
    setDoseLogs([]);
    setAppointments([]);
    setSymptoms([]);
    setNotifications([]);
    setPatients(
      DEMO_PATIENTS.map((patient) => ({
        ...patient,
        caregiver_alerts_enabled: false,
        quiet_hours_start: "",
        quiet_hours_end: "",
      }))
    );
    setUser(null);
    showToast("All local session data cleared.", "slate");
  };

  return (
    <AppContext.Provider
      value={{
        isOnline,
        pbConnected,
        mode,
        user,
        patients,
        activePatient,
        setActivePatientId,
        medicines: patientMedicines,
        allMedicines: medicines,
        doseLogs: patientDoseLogs,
        appointments: patientAppointments,
        symptoms: symptoms.filter((s) => s.patient === activePatient?.id),
        notifications,
        auditLogs,
        interactions: patientInteractions,
        adherenceRate,
        pendingQueueCount: pendingQueue.length,
        toast,
        showToast,
        textScale,
        setTextScale,
        highContrast,
        setHighContrast,
        darkMode,
        setDarkMode,
        voiceEnabled,
        setVoiceEnabled,
        language: i18n.language,
        setLanguage,
        consentAccepted,
        acceptConsent,
        loginDemo,
        loginPocketBase,
        signupPocketBase,
        logout,
        markDoseStatus,
        addMedicineWithSchedules,
        updateMedicineAndSchedules,
        deleteMedicine,
        refillMedicineStock,
        saveAppointment,
        deleteAppointment,
        updateNotificationPreferences,
        addSymptom,
        triggerEmergencySos,
        simulateMissedDoseEscalation,
        linkCaregiverByCode,
        exportPatientJson,
        deleteAllLocalData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
