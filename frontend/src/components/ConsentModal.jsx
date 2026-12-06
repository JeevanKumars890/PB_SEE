import React from "react";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { useApp } from "../contexts/AppContext";

export default function ConsentModal() {
  const { consentAccepted, acceptConsent, user } = useApp();
  if (consentAccepted || !user) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-display font-bold">Welcome to MedMate</h2>
            <p className="text-sm text-slate-500">Privacy & Safety Consent</p>
          </div>
        </div>

        <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 text-sm text-amber-900 dark:text-amber-200 flex gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 mt-0.5" />
          <p>
            <strong>Support Tool Only:</strong> MedMate helps track medication schedules and basic
            interactions, but it is <strong>not medical advice</strong>. Always verify scanned
            prescriptions and consult a doctor or pharmacist before changing doses.
          </p>
        </div>

        <ul className="text-sm text-slate-600 dark:text-slate-300 space-y-2 list-disc pl-5">
          <li>Prescription photos are protected and only visible to you and your linked caregivers.</li>
          <li>You can export or delete your medication records anytime in Settings.</li>
          <li>Demo mode uses strictly fictional sample patient data.</li>
        </ul>

        <button
          onClick={acceptConsent}
          className="btn-elder w-full bg-teal-600 hover:bg-teal-700 text-white text-base shadow-md"
        >
          I Understand & Continue
        </button>
      </div>
    </div>
  );
}
