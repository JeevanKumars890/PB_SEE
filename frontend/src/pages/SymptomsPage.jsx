import React, { useState } from "react";
import { Activity, Plus } from "lucide-react";
import { useApp } from "../contexts/AppContext";

export default function SymptomsPage() {
  const { symptoms, medicines, addSymptom } = useApp();
  const [symptom, setSymptom] = useState("");
  const [severity, setSeverity] = useState("mild");
  const [medicineName, setMedicineName] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!symptom.trim()) return;
    addSymptom({ symptom, severity, medicine_name: medicineName, notes });
    setSymptom("");
    setNotes("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold">Side-Effect & Symptom Diary</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Record side effects or symptoms to discuss with your doctor — automatically included in the PDF report.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4"
      >
        <h2 className="text-lg font-display font-bold">Log New Symptom</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <input
            value={symptom}
            onChange={(e) => setSymptom(e.target.value)}
            placeholder="Symptom (e.g. Dizziness after breakfast)"
            className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
            required
          />
          <select
            value={medicineName}
            onChange={(e) => setMedicineName(e.target.value)}
            className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="">Suspected medicine (optional)</option>
            {medicines.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="mild">Mild</option>
            <option value="moderate">Moderate</option>
            <option value="severe">Severe (seek medical help)</option>
          </select>
        </div>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes for your doctor visit..."
          className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
        />
        <button type="submit" className="btn-elder bg-teal-600 hover:bg-teal-700 text-white">
          <Plus className="w-4 h-4" /> Save Symptom Note
        </button>
      </form>

      <div className="space-y-3">
        {symptoms.map((s) => (
          <div
            key={s.id}
            className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-start justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-teal-600" />
                <span className="font-bold">{s.symptom}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${
                    s.severity === "severe"
                      ? "bg-rose-100 text-rose-800"
                      : s.severity === "moderate"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {s.severity}
                </span>
              </div>
              {s.medicine_name && (
                <div className="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  Related to: {s.medicine_name}
                </div>
              )}
              {s.notes && <p className="text-sm text-slate-600 dark:text-slate-400">{s.notes}</p>}
            </div>
            <span className="text-xs text-slate-500 shrink-0">{s.occurred_at}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
