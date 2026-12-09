import React, { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Plus,
  SkipForward,
  Trash2,
  XCircle,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";

function getLocalDateTimeValue(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export default function CalendarPage() {
  const { doseLogs, appointments, saveAppointment, deleteAppointment } = useApp();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [historyDays, setHistoryDays] = useState(14);
  const [appointmentDraft, setAppointmentDraft] = useState({ title: "", starts_at: "", notes: "" });
  const upcomingAppointments = appointments
    .filter((appointment) => new Date(appointment.starts_at).getTime() >= Date.now())
    .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));

  const days = useMemo(() => {
    const arr = [];
    const today = new Date();
    for (let i = historyDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ymd = d.toISOString().slice(0, 10);
      const dayLogs = doseLogs.filter((l) => l.local_date === ymd);
      const taken = dayLogs.filter((l) => l.status === "taken").length;
      const missed = dayLogs.filter((l) => l.status === "missed").length;
      const skipped = dayLogs.filter((l) => l.status === "skipped").length;

      let state = "empty";
      if (dayLogs.length > 0) {
        if (missed > 0) state = "missed";
        else if (skipped > 0 && taken > 0) state = "partial";
        else if (taken === dayLogs.length) state = "all_taken";
        else state = "pending";
      }

      arr.push({
        ymd,
        label: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }),
        total: dayLogs.length,
        taken,
        missed,
        skipped,
        state,
      });
    }
    return arr;
  }, [doseLogs, historyDays]);

  const selectedLogs = doseLogs
    .filter((l) => l.local_date === selectedDate)
    .sort((a, b) => (a.time_of_day || "").localeCompare(b.time_of_day || ""));

  const tileStyle = {
    all_taken: "bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200",
    partial: "bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/50 dark:border-amber-700 dark:text-amber-200",
    missed: "bg-rose-50 border-rose-300 text-rose-900 dark:bg-rose-950/50 dark:border-rose-700 dark:text-rose-200",
    pending: "bg-sky-50 border-sky-300 text-sky-900 dark:bg-sky-950/50 dark:border-sky-700 dark:text-sky-200",
    empty: "bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-900 dark:border-slate-800",
  };

  const handleAppointmentSubmit = async (event) => {
    event.preventDefault();
    const saved = await saveAppointment(appointmentDraft);
    if (saved) setAppointmentDraft({ title: "", starts_at: "", notes: "" });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Dose Log & Calendar History</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Review adherence history and keep upcoming follow-up appointments in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-bold">
            History range
            <select
              value={historyDays}
              onChange={(event) => setHistoryDays(Number(event.target.value))}
              className="ml-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value={14}>14 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
          </label>
        </div>
      </div>

      <section className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="text-lg font-display font-bold flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-teal-600" />
            Follow-up appointments
          </h2>
          <p className="text-sm text-slate-500">
            In-app reminders are created within 24 hours of an appointment.
          </p>
        </div>

        <form onSubmit={handleAppointmentSubmit} className="grid sm:grid-cols-2 gap-3">
          <input
            value={appointmentDraft.title}
            onChange={(event) => setAppointmentDraft({ ...appointmentDraft, title: event.target.value })}
            placeholder="Appointment (e.g. Dr. Rao follow-up)"
            aria-label="Appointment name"
            maxLength={160}
            required
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
          />
          <input
            type="datetime-local"
            value={appointmentDraft.starts_at}
            onChange={(event) => setAppointmentDraft({ ...appointmentDraft, starts_at: event.target.value })}
            aria-label="Appointment date and time"
            min={getLocalDateTimeValue(new Date())}
            required
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            value={appointmentDraft.notes}
            onChange={(event) => setAppointmentDraft({ ...appointmentDraft, notes: event.target.value })}
            placeholder="Notes (optional)"
            aria-label="Appointment notes"
            maxLength={500}
            className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
          />
          <button type="submit" className="btn-elder bg-teal-600 text-white">
            <Plus className="w-4 h-4" /> Save Appointment
          </button>
        </form>

        {upcomingAppointments.length > 0 ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcomingAppointments.map((appointment) => (
              <li key={appointment.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold">{appointment.title}</div>
                  <div className="text-sm text-slate-500">
                    {new Date(appointment.starts_at).toLocaleString()}
                    {appointment.notes ? ` · ${appointment.notes}` : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAppointment(appointment.id)}
                  aria-label={`Delete ${appointment.title}`}
                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No upcoming appointments saved.</p>
        )}
      </section>

      <div className="flex flex-wrap gap-2 text-xs font-bold">
        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">All Taken</span>
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Skipped / Partial</span>
        <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">Missed Dose</span>
        <span className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800">Pending</span>
      </div>

      {/* Adherence history */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
        {days.map((d) => (
          <button
            key={d.ymd}
            onClick={() => setSelectedDate(d.ymd)}
            className={`p-3.5 rounded-2xl border-2 text-left transition ${tileStyle[d.state]} ${
              selectedDate === d.ymd ? "ring-2 ring-teal-600 ring-offset-2" : ""
            }`}
          >
            <div className="text-xs font-bold">{d.label}</div>
            <div className="text-lg font-extrabold mt-1">
              {d.taken}/{d.total}
            </div>
            <div className="text-[11px] opacity-80">
              {d.missed > 0 ? `${d.missed} missed` : d.skipped > 0 ? `${d.skipped} skipped` : "On track"}
            </div>
          </button>
        ))}
      </div>

      {/* Selected Day Drilldown */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-display font-bold flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-teal-600" />
          Doses for {selectedDate}
        </h2>

        {selectedLogs.length === 0 ? (
          <p className="text-sm text-slate-500">No doses logged on this date.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {selectedLogs.map((log) => (
              <div key={log.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold">
                    {log.time_of_day} — {log.medicine_name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {log.dosage} • Logged via {log.source || "app"}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                    log.status === "taken"
                      ? "bg-emerald-100 text-emerald-800"
                      : log.status === "missed"
                      ? "bg-rose-100 text-rose-800"
                      : log.status === "skipped"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {log.status === "taken" && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {log.status === "missed" && <XCircle className="w-3.5 h-3.5" />}
                  {log.status === "skipped" && <SkipForward className="w-3.5 h-3.5" />}
                  {log.status === "pending" && <Clock className="w-3.5 h-3.5" />}
                  {log.status.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
