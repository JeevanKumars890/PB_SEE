import React, { useState } from "react";
import {
  AlertTriangle,
  Download,
  PackagePlus,
  Plus,
  ShieldAlert,
  Trash2,
  Utensils,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import PillAvatar from "../components/PillAvatar";
import { checkInteractionsAgainstList } from "../lib/interactions";
import { exportMedicationListPdf } from "../lib/medicationListPdf";

export default function MedicinesPage() {
  const {
    activePatient,
    medicines,
    addMedicineWithSchedules,
    deleteMedicine,
    refillMedicineStock,
    showToast,
  } = useApp();
  const [showAdd, setShowAdd] = useState(false);
  const [refillAmount, setRefillAmount] = useState(30);
  const [form, setForm] = useState({
    name: "",
    dosage: "500 mg",
    frequency_label: "1-0-1",
    food_rule: "after_food",
    avoid_with: "",
    pill_appearance: "White round tablet",
    pill_color: "#f8fafc",
    pill_shape: "round",
    stock: 30,
    low_stock_threshold: 7,
    expiry_date: "2027-06-01",
  });

  const liveWarnings = form.name ? checkInteractionsAgainstList(form.name, medicines) : [];

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await addMedicineWithSchedules(form);
    setForm({ ...form, name: "", avoid_with: "" });
    setShowAdd(false);
  };

  const handleExportMedicationList = async () => {
    try {
      const result = await exportMedicationListPdf({ patient: activePatient, medicines });
      showToast(result === "shared" ? "Medication list shared." : "Medication list PDF downloaded.", "teal");
    } catch (error) {
      if (error?.name !== "AbortError") {
        showToast("Could not export the medication list. Please try again.", "amber");
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">My Medicines & Pill ID</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Visual pill identification, food timing rules, refill stock counts, and expiry alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="flex items-center gap-2 text-sm font-bold">
            Refill units
            <input
              type="number"
              min="1"
              value={refillAmount}
              onChange={(event) => setRefillAmount(Number(event.target.value))}
              className="w-20 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </label>
          <button
            onClick={handleExportMedicationList}
            className="btn-elder border border-teal-600 text-teal-700 dark:text-teal-300"
          >
            <Download className="w-5 h-5" />
            Share / Download List
          </button>
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="btn-elder bg-teal-600 hover:bg-teal-700 text-white"
          >
            <Plus className="w-5 h-5" />
            Add Medicine Manually
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4"
        >
          <h2 className="text-lg font-display font-bold">Add Medicine & Auto-Generate Schedule</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Medicine name (e.g. Ibuprofen)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
              required
            />
            <input
              value={form.dosage}
              onChange={(e) => setForm({ ...form, dosage: e.target.value })}
              placeholder="Dosage (e.g. 400 mg)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              required
            />
            <input
              value={form.frequency_label}
              onChange={(e) => setForm({ ...form, frequency_label: e.target.value })}
              placeholder="1-0-1 / twice daily"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
              required
            />
            <select
              value={form.food_rule}
              onChange={(e) => setForm({ ...form, food_rule: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="after_food">After food</option>
              <option value="before_food">Before food</option>
              <option value="with_food">With food</option>
              <option value="empty_stomach">Empty stomach</option>
              <option value="anytime">Anytime</option>
            </select>
            <input
              value={form.pill_appearance}
              onChange={(e) => setForm({ ...form, pill_appearance: e.target.value })}
              placeholder="Pill appearance"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <input
              value={form.avoid_with}
              onChange={(e) => setForm({ ...form, avoid_with: e.target.value })}
              placeholder="Avoid with (e.g. alcohol)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <input
              type="number"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
              placeholder="Pill count"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <input
              type="number"
              min="1"
              value={form.low_stock_threshold}
              onChange={(e) => setForm({ ...form, low_stock_threshold: Number(e.target.value) })}
              aria-label="Low stock alert threshold"
              placeholder="Low stock alert at"
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
            <input
              type="date"
              value={form.expiry_date}
              onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
              className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent"
            />
          </div>

          {liveWarnings.length > 0 && (
            <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 space-y-1 text-sm text-rose-800 dark:text-rose-200">
              <div className="font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-rose-600" />
                Live Interaction Check ({liveWarnings[0].severity.toUpperCase()})
              </div>
              <p>
                With <strong>{liveWarnings[0].with_medicine_name}</strong>: {liveWarnings[0].summary}
              </p>
              <p className="text-xs italic">{liveWarnings[0].advice}</p>
            </div>
          )}

          <div className="flex gap-2">
            <button type="submit" className="btn-elder bg-teal-600 text-white">
              Save Medicine
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="btn-elder bg-slate-100 dark:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {medicines.map((med) => {
          const lowStock = (med.stock ?? 99) <= (med.low_stock_threshold ?? 7);
          const dailyDoses = Math.max(1, med.times?.length || 1);
          const daysSupply =
            typeof med.stock === "number" ? Math.floor(med.stock / dailyDoses) : null;
          const daysToExpiry = med.expiry_date
            ? Math.ceil((new Date(med.expiry_date) - new Date()) / 86400000)
            : 999;
          const expiringSoon = daysToExpiry <= 14;

          return (
            <div
              key={med.id}
              className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <PillAvatar color={med.pill_color} shape={med.pill_shape} size="lg" />
                  <div>
                    <h3 className="text-lg font-display font-bold">{med.name}</h3>
                    <p className="text-sm font-semibold text-teal-700 dark:text-teal-300">
                      {med.dosage} • {med.frequency_label} •{" "}
                      {(med.food_rule || "after_food").replace("_", " ")}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Schedule: {(med.times || []).map((t) => t.time_of_day).join(", ")}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => deleteMedicine(med.id)}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Remove medicine"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300">{med.plain_explanation}</p>

              <div className="text-xs bg-slate-50 dark:bg-slate-800/70 rounded-2xl p-3 space-y-1">
                <div>
                  <strong>Pill ID:</strong> {med.pill_appearance}
                </div>
                {med.avoid_with && (
                  <div className="text-amber-700 dark:text-amber-300 flex items-center gap-1.5 font-semibold">
                    <Utensils className="w-3.5 h-3.5" /> {med.avoid_with}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span
                    className={`px-2.5 py-1 rounded-full ${
                      lowStock
                        ? "bg-rose-100 text-rose-800"
                        : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    }`}
                  >
                    {typeof med.stock === "number" ? `Stock: ${med.stock} left` : "Stock not tracked"}{" "}
                    {lowStock && typeof med.stock === "number" && "(Low!)"}
                  </span>
                  {daysSupply !== null && (
                    <span className="px-2.5 py-1 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-800 dark:text-sky-200">
                      About {daysSupply} day{daysSupply === 1 ? "" : "s"} left
                    </span>
                  )}
                  {med.expiry_date && (
                    <span
                      className={`px-2.5 py-1 rounded-full ${
                        expiringSoon
                          ? "bg-amber-100 text-amber-800 flex items-center gap-1"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      }`}
                    >
                      {expiringSoon && <AlertTriangle className="w-3 h-3" />}
                      Exp: {med.expiry_date}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => refillMedicineStock(med.id, refillAmount)}
                  disabled={!Number.isFinite(refillAmount) || refillAmount <= 0}
                  className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <PackagePlus className="w-4 h-4" /> +{refillAmount} Refill
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
