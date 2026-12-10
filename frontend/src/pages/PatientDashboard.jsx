import React, { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlarmClock,
  AlertOctagon,
  Camera,
  Check,
  Clock,
  Flame,
  PhoneCall,
  Plus,
  SkipForward,
  Utensils,
  Volume2,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import PillAvatar from "../components/PillAvatar";
import VoiceWidget from "../components/VoiceWidget";
import { speakReminder } from "../lib/voice";

export default function PatientDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    activePatient,
    medicines,
    doseLogs,
    interactions,
    adherenceRate,
    markDoseStatus,
    triggerEmergencySos,
    language,
  } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);

  const todaysDoses = useMemo(() => {
    return doseLogs
      .filter((d) => d.local_date === todayStr)
      .sort((a, b) => (a.time_of_day || "").localeCompare(b.time_of_day || ""));
  }, [doseLogs, todayStr]);

  const nextDue = useMemo(
    () => todaysDoses.find((d) => d.status === "pending" || d.status === "snoozed"),
    [todaysDoses]
  );

  const medById = useMemo(() => {
    const map = {};
    medicines.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [medicines]);

  const handleVoiceAction = (action) => {
    if (action === "sos") {
      triggerEmergencySos();
      return;
    }
    if (!nextDue) return;
    if (action === "taken") markDoseStatus(nextDue.id, "taken", "voice");
    if (action === "snooze") markDoseStatus(nextDue.id, "snoozed", "voice");
    if (action === "skip") markDoseStatus(nextDue.id, "skipped", "voice");
  };

  const completedToday = todaysDoses.filter((d) => d.status === "taken").length;

  return (
    <div className="space-y-6">
      {/* Top Patient Hero Summary */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-teal-600 uppercase tracking-wider">
              Good Day, {activePatient?.full_name}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-extrabold">
              {completedToday} of {todaysDoses.length} doses taken today
            </h1>
            {nextDue ? (
              <p className="text-base text-slate-600 dark:text-slate-300 flex items-center gap-2 pt-1">
                <Clock className="w-5 h-5 text-teal-600" />
                Next up: <strong>{nextDue.medicine_name}</strong> at{" "}
                <span className="font-mono font-bold text-teal-700 dark:text-teal-300">
                  {nextDue.time_of_day}
                </span>
              </p>
            ) : (
              <p className="text-base text-emerald-600 font-semibold pt-1">
                All doses for today are handled!
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-center">
              <div className="flex items-center justify-center gap-1 text-amber-600 font-extrabold text-xl">
                <Flame className="w-5 h-5" />
                {activePatient?.streak_days || 6}d
              </div>
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">Streak</div>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-center">
              <div className="text-teal-700 dark:text-teal-300 font-extrabold text-xl">
                {adherenceRate}%
              </div>
              <div className="text-xs font-semibold text-teal-800 dark:text-teal-300">Adherence</div>
            </div>
          </div>
        </div>

        {/* Emergency SOS & Quick Scan */}
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
          <button
            onClick={triggerEmergencySos}
            className="btn-elder bg-rose-600 hover:bg-rose-700 text-white shadow-lg text-base"
          >
            <PhoneCall className="w-5 h-5" />
            {t("actions.sos")}
          </button>
          <button
            onClick={() => navigate("/scan")}
            className="btn-elder bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 text-white text-base"
          >
            <Camera className="w-5 h-5" />
            Scan Prescription
          </button>
        </div>
      </div>

      {/* Interaction Warning Banner if any active severe/moderate */}
      {interactions.length > 0 && (
        <div className="bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-300 dark:border-rose-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertOctagon className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-rose-900 dark:text-rose-200">
                {interactions.length} Drug Interaction Notice(s) Detected
              </h3>
              <p className="text-sm text-rose-800 dark:text-rose-300">
                {interactions[0].drug_a} + {interactions[0].drug_b} ({interactions[0].severity}):{" "}
                {interactions[0].summary} Always consult your doctor or pharmacist.
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/interactions")}
            className="btn-elder bg-rose-600 text-white text-sm shrink-0"
          >
            Review Interactions
          </button>
        </div>
      )}

      {/* Voice Assistant Bar */}
      <VoiceWidget nextDose={nextDue} onCommandAction={handleVoiceAction} />

      {/* Today's Large-Card Medicine Schedule */}
      <section className="space-y-4">
        <h2 className="text-xl font-display font-bold">{t("nav.patient")}</h2>

        {medicines.length === 0 ? (
          <div className="hc-card bg-white dark:bg-slate-900 border border-dashed border-teal-300 dark:border-teal-800 rounded-3xl p-6 text-center space-y-3">
            <h3 className="text-lg font-bold">No tablets added yet</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Add your medicines, then enter the dose times you want reminders for.
            </p>
            <button
              onClick={() => navigate("/medicines")}
              className="btn-elder mx-auto bg-teal-600 hover:bg-teal-700 text-white"
            >
              <Plus className="w-5 h-5" />
              Add Tablets & Set Times
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
          {todaysDoses.map((dose) => {
            const med = medById[dose.medicine] || {};
            const isDone = dose.status === "taken";
            const isSkipped = dose.status === "skipped";
            const isMissed = dose.status === "missed";

            return (
              <div
                key={dose.id}
                className={`hc-card rounded-3xl p-5 border-2 transition space-y-4 ${
                  isDone
                    ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                    : isMissed
                    ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-300"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <PillAvatar
                      color={med.pill_color || "#e2e8f0"}
                      shape={med.pill_shape || "round"}
                      size="lg"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                          {dose.time_of_day}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          {dose.slot_label}
                        </span>
                      </div>
                      <h3 className="text-xl font-display font-bold mt-1">{dose.medicine_name}</h3>
                      <p className="text-sm font-semibold text-teal-700 dark:text-teal-300">
                        {dose.dosage} • {t(`food.${med.food_rule || "after_food"}`)}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() =>
                      speakReminder(
                        `${dose.medicine_name}, ${dose.dosage}, ${t(`food.${med.food_rule || "after_food"}`)}. ${med.plain_explanation || ""}`,
                        language
                      )
                    }
                    title={t("actions.speak")}
                    className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-100 text-slate-700 dark:text-slate-200"
                  >
                    <Volume2 className="w-5 h-5" />
                  </button>
                </div>

                {/* Pill visual ID & food safety tip */}
                <div className="text-sm bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-3 space-y-1">
                  <div className="font-medium">
                    <span className="text-slate-500">Look for:</span>{" "}
                    {med.pill_appearance || "Standard tablet"}
                  </div>
                  {med.avoid_with && (
                    <div className="text-amber-700 dark:text-amber-300 flex items-center gap-1.5 text-xs font-semibold">
                      <Utensils className="w-3.5 h-3.5 shrink-0" />
                      {med.avoid_with}
                    </div>
                  )}
                </div>

                {/* Large One-Tap Elderly Action Buttons */}
                {isDone ? (
                  <div className="flex items-center justify-between bg-emerald-600 text-white px-4 py-3 rounded-2xl font-bold">
                    <span className="flex items-center gap-2">
                      <Check className="w-5 h-5" />
                      Taken {dose.taken_at ? `at ${new Date(dose.taken_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                    </span>
                    <button
                      onClick={() => markDoseStatus(dose.id, "pending")}
                      className="text-xs underline opacity-90"
                    >
                      Undo
                    </button>
                  </div>
                ) : isSkipped || isMissed ? (
                  <div className="flex items-center justify-between bg-slate-200 dark:bg-slate-800 px-4 py-3 rounded-2xl font-bold">
                    <span>Status: {t(`status.${dose.status}`)}</span>
                    <button
                      onClick={() => markDoseStatus(dose.id, "taken")}
                      className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-sm"
                    >
                      Mark Taken Now
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => markDoseStatus(dose.id, "taken")}
                      className="btn-elder bg-teal-600 hover:bg-teal-700 text-white text-base col-span-3 sm:col-span-1"
                    >
                      <Check className="w-5 h-5" />
                      {t("actions.taken")}
                    </button>
                    <button
                      onClick={() => markDoseStatus(dose.id, "snoozed")}
                      className="btn-elder bg-amber-100 hover:bg-amber-200 text-amber-900 text-sm col-span-2 sm:col-span-1"
                    >
                      <AlarmClock className="w-4 h-4" />
                      {t("actions.snooze")}
                    </button>
                    <button
                      onClick={() => markDoseStatus(dose.id, "skipped")}
                      className="btn-elder bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm"
                    >
                      <SkipForward className="w-4 h-4" />
                      {t("actions.skip")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          </div>
        )}
      </section>
    </div>
  );
}
