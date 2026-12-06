import React from "react";
import { AlertTriangle, BellRing, CheckCircle2, Clock, Radio, ShieldAlert, Users } from "lucide-react";
import { useApp } from "../contexts/AppContext";

export default function CaregiverDashboard() {
  const {
    patients,
    activePatient,
    setActivePatientId,
    doseLogs,
    medicines,
    notifications,
    adherenceRate,
    simulateMissedDoseEscalation,
    pbConnected,
    mode,
  } = useApp();

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysLogs = doseLogs.filter((d) => d.local_date === todayStr);
  const lowStockMeds = medicines.filter((m) => (m.stock ?? 99) <= (m.low_stock_threshold ?? 7));

  return (
    <div className="space-y-6">
      {/* Header + Multi-patient Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-600">
            <Radio className="w-4 h-4 animate-pulse" />
            {mode === "pocketbase" && pbConnected
              ? "PocketBase Realtime SSE Active"
              : "Realtime Caregiver Monitor (Demo Sync)"}
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Caregiver Dashboard</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePatient?.id}
            onChange={(e) => setActivePatientId(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-sm"
          >
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                Patient: {p.full_name}
              </option>
            ))}
          </select>

          <button
            onClick={simulateMissedDoseEscalation}
            className="btn-elder bg-amber-500 hover:bg-amber-600 text-white text-sm"
          >
            <BellRing className="w-4 h-4" />
            Simulate Missed-Dose Escalation
          </button>
        </div>
      </div>

      {/* Patient Overview KPIs */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-bold text-slate-500 uppercase">Adherence Score</div>
          <div className="text-3xl font-display font-extrabold text-teal-600 mt-1">
            {adherenceRate}%
          </div>
          <div className="text-xs text-slate-500 mt-1">14-day rolling window</div>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-bold text-slate-500 uppercase">Today's Doses</div>
          <div className="text-3xl font-display font-extrabold mt-1">
            {todaysLogs.filter((d) => d.status === "taken").length}/{todaysLogs.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Confirmed today</div>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-bold text-slate-500 uppercase">Low Stock Alerts</div>
          <div className="text-3xl font-display font-extrabold text-amber-600 mt-1">
            {lowStockMeds.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lowStockMeds[0] ? lowStockMeds[0].name : "All stocks healthy"}
          </div>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="text-xs font-bold text-slate-500 uppercase">Grace Period</div>
          <div className="text-3xl font-display font-extrabold mt-1">
            {activePatient?.grace_period_minutes || 30}m
          </div>
          <div className="text-xs text-slate-500 mt-1">Before escalation triggers</div>
        </div>
      </div>

      {/* Escalation Chain Visual */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
        <h2 className="text-lg font-display font-bold flex items-center gap-2">
          <Users className="w-5 h-5 text-teal-600" />
          Smart Missed-Dose Escalation Chain
        </h2>
        <div className="grid sm:grid-cols-4 gap-3 text-xs font-bold">
          {[
            { step: "1. Patient (0–20m)", detail: "Web Push + Voice + Escalating Repeat" },
            { step: "2. Primary Caregiver (30m)", detail: "Ananya Nair (Push + Email)" },
            { step: "3. Secondary Caregiver (45m)", detail: "Family Backup (SMS + Push)" },
            { step: "4. Emergency Contact", detail: activePatient?.emergency_contact_phone || "SOS Line" },
          ].map((node, i) => (
            <div
              key={i}
              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700"
            >
              <div className="text-teal-700 dark:text-teal-300">{node.step}</div>
              <div className="font-normal text-slate-600 dark:text-slate-400 mt-1">{node.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Two columns: Live Alert Feed + Today's Dose Timeline */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-lg font-display font-bold">Caregiver Alert Feed</h2>
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-2xl border space-y-1 ${
                  n.type === "emergency_sos"
                    ? "bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-100"
                    : n.type === "missed_dose" || n.type === "interaction_alert"
                    ? "bg-amber-50 border-amber-200 text-amber-950 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-100"
                    : "bg-slate-50 border-slate-200 dark:bg-slate-800/50 dark:border-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm flex items-center gap-1.5">
                    {n.type === "emergency_sos" ? (
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    )}
                    {n.title}
                  </span>
                  <span className="text-[11px] opacity-70">
                    {new Date(n.created).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="text-xs leading-relaxed">{n.body}</p>
                {n.escalation && (
                  <div className="text-[11px] font-semibold opacity-80">
                    Channel: {n.escalation}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
          <h2 className="text-lg font-display font-bold">Today's Patient Dose Timeline</h2>
          <div className="space-y-2.5">
            {todaysLogs.map((d) => (
              <div
                key={d.id}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm">
                    {d.time_of_day} — {d.medicine_name}
                  </div>
                  <div className="text-xs text-slate-500">{d.dosage}</div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                    d.status === "taken"
                      ? "bg-emerald-100 text-emerald-800"
                      : d.status === "missed"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {d.status === "taken" ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5" />
                  )}
                  {d.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
