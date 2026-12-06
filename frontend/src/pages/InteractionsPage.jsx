import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Search, ShieldAlert } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import {
  INTERACTION_RULES,
  checkInteractionsAgainstList,
  fetchOpenFdaLabelSummary,
} from "../lib/interactions";

export default function InteractionsPage() {
  const { medicines, interactions } = useApp();
  const [drugA, setDrugA] = useState("Warfarin");
  const [drugB, setDrugB] = useState("Aspirin");
  const [manualResults, setManualResults] = useState(() =>
    checkInteractionsAgainstList("Warfarin", ["Aspirin"])
  );
  const [fdaInfo, setFdaInfo] = useState(null);
  const [loadingFda, setLoadingFda] = useState(false);

  const handleManualCheck = async (e) => {
    e.preventDefault();
    const listToCompare = drugB.trim() ? [drugB, ...medicines] : medicines;
    const hits = checkInteractionsAgainstList(drugA, listToCompare);
    setManualResults(hits);

    setLoadingFda(true);
    const fda = await fetchOpenFdaLabelSummary(drugA);
    setFdaInfo(fda);
    setLoadingFda(false);
  };

  const badgeClass = (sev) =>
    sev === "severe"
      ? "bg-rose-600 text-white"
      : sev === "moderate"
      ? "bg-amber-500 text-white"
      : "bg-sky-600 text-white";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold">Drug Interaction Checker</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Automatic screening against your active medications plus a manual pair checker ({INTERACTION_RULES.length} curated reference pairs + optional openFDA lookup).
        </p>
      </div>

      <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 text-sm text-amber-900 dark:text-amber-200 flex gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" />
        <p>
          <strong>Important:</strong> Interaction warnings shown here are basic educational checks
          only. They do not cover all possible drug, food, or herbal interactions. Always{" "}
          <strong>consult your doctor or pharmacist</strong> before combining medicines.
        </p>
      </div>

      {/* Automatic Patient List Screening */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-display font-bold">
          Active Patient Medication Screening ({medicines.length} medicines)
        </h2>

        {interactions.length === 0 ? (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            No interactions detected among the current active medicines in our reference dataset.
          </div>
        ) : (
          <div className="space-y-3">
            {interactions.map((w, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/30 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase ${badgeClass(w.severity)}`}>
                    {w.severity}
                  </span>
                  <span className="font-bold capitalize">
                    {w.drug_a} + {w.drug_b}
                  </span>
                </div>
                <p className="text-sm">{w.summary}</p>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{w.advice}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Manual Pair & Patient Checker */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-display font-bold">Manual Interaction Lookup</h2>
        <form onSubmit={handleManualCheck} className="grid sm:grid-cols-3 gap-3">
          <input
            value={drugA}
            onChange={(e) => setDrugA(e.target.value)}
            placeholder="Medicine 1 (e.g. Warfarin)"
            className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
            required
          />
          <input
            value={drugB}
            onChange={(e) => setDrugB(e.target.value)}
            placeholder="Medicine 2 (optional — checks active list too)"
            className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent font-semibold"
          />
          <button type="submit" className="btn-elder bg-teal-600 hover:bg-teal-700 text-white">
            <Search className="w-4 h-4" />
            Check Interactions
          </button>
        </form>

        {manualResults.length === 0 ? (
          <p className="text-sm text-slate-500">
            No reference warnings found for "{drugA}" {drugB ? `+ "${drugB}"` : "against current medicines"}.
          </p>
        ) : (
          <div className="space-y-3">
            {manualResults.map((w, i) => (
              <div
                key={i}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-1.5"
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${badgeClass(w.severity)}`}>
                    {w.severity}
                  </span>
                  <span className="font-bold capitalize">
                    {w.drug_a} + {w.drug_b}
                  </span>
                </div>
                <p className="text-sm">{w.summary}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">{w.advice}</p>
              </div>
            ))}
          </div>
        )}

        {loadingFda && <p className="text-xs text-slate-500">Checking optional openFDA drug label...</p>}
        {fdaInfo && (
          <div className="p-4 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-xs space-y-1">
            <div className="font-bold text-sky-900 dark:text-sky-200">
              openFDA Label Context ({fdaInfo.brandNames.join(", ") || drugA}):
            </div>
            <p className="text-sky-800 dark:text-sky-300">{fdaInfo.warnings || "Label found."}</p>
          </div>
        )}
      </div>
    </div>
  );
}
