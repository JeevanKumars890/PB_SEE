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
  const [patients, setPatients] = useState(DEMO_PATIENTS);
  const [activePatientId, setActivePatientId] = useState("demo-pat-1");

  // Clinical / adherence state
  const [medicines, setMedicines] = useState(DEMO_MEDICINES);
  const [doseLogs, setDoseLogs] = useState(() => buildDemoDoseLogs());
  const [symptoms, setSymptoms] = useState(DEMO_SYMPTOMS);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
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
        const [meds, logs, syms, notifs] = await Promise.all([
          pb.collection("medicines").getFullList({ filter: `patient = "${pats[0].id}"` }),
          pb.collection("dose_logs").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "-scheduled_for" }),
          pb.collection("symptoms").getFullList({ filter: `patient = "${pats[0].id}"`, sort: "-occurred_at" }),
          pb.collection("notifications").getFullList({ sort: "-created" }),
        ]);
        setMedicines(meds);
        setDoseLogs(logs);
        setSymptoms(syms);
        setNotifications(notifs);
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
    const { times, frequency_label } = generateScheduleFromFrequency(medInput.frequency_label);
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
      times: times.map((t, i) => ({ id: `sch-${Date.now()}-${i}`, time_of_day: t.time, slot_label: t.slot })),
      stock: Number(medInput.stock ?? 30),
      low_stock_threshold: 7,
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
    setDoseLogs((prev) => [...newLogs, ...prev]);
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
        for (const t of newMed.times) {
          await pb.collection("schedules").create({
            patient: pid,
            medicine: createdMed.id,
            time_of_day: t.time_of_day,
            slot_label: t.slot_label,
            days_of_week: [0, 1, 2, 3, 4, 5, 6],
            dose_amount: newMed.dosage,
            is_active: true,
          });
        }
      } catch {}
    }

    return { newMed, warnings };
  };

  const deleteMedicine = (medId) => {
    setMedicines((prev) => prev.filter((m) => m.id !== medId));
    setDoseLogs((prev) => prev.filter((d) => d.medicine !== medId));
    appendAudit("medicine.delete", `Removed medicine ${medId}`);
    showToast("Medicine removed from schedule.", "slate");
  };

  const refillMedicineStock = (medId, addUnits = 30) => {
    setMedicines((prev) =>
      prev.map((m) => (m.id === medId ? { ...m, stock: (m.stock || 0) + addUnits } : m))
    );
    appendAudit("refill.updated", `Added ${addUnits} units to ${medId}`);
    showToast(`Added ${addUnits} units to refill stock.`, "teal");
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
      symptoms: symptoms.filter((s) => s.patient === activePatient?.id),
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
    setSymptoms([]);
    setNotifications([]);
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
        deleteMedicine,
        refillMedicineStock,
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
