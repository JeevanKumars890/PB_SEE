import React from "react";
import { BookOpen, Cpu, Database, ShieldCheck, Users } from "lucide-react";

export default function CaseStudyPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-widest text-teal-600">
          Semester Project & Product Case Study
        </span>
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold">
          MedMate: Designing Safe Medication Adherence for Seniors
        </h1>
        <p className="text-slate-600 dark:text-slate-400 text-base">
          An end-to-end overview of user personas, PocketBase backend architecture, human-in-the-loop
          OCR safety, and engineering trade-offs.
        </p>
      </div>

      {/* Personas */}
      <section className="grid md:grid-cols-2 gap-5">
        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-teal-600 font-bold text-sm">
            <Users className="w-4 h-4" /> Primary Persona: Raghavan (72 yrs)
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Manages diabetes, hypertension, and cholesterol across 4 daily pills. Struggles with tiny
            prescription print, remembering "before vs after food" rules, and telling look-alike
            white tablets apart. Needs large touch buttons, regional language support, and voice readouts.
          </p>
        </div>

        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-2">
          <div className="flex items-center gap-2 text-teal-600 font-bold text-sm">
            <Users className="w-4 h-4" /> Secondary Persona: Ananya (38 yrs, Caregiver)
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Works full-time in another city. Needs realtime confidence that morning and night doses
            were taken, instant alerts when a 30-minute grace window passes, refill stock warnings,
            and a one-click PDF report for quarterly doctor visits.
          </p>
        </div>
      </section>

      {/* Architecture & Trade-offs */}
      <section className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-xl font-display font-bold flex items-center gap-2">
          <Database className="w-5 h-5 text-teal-600" />
          Why PocketBase + Client-Side OCR?
        </h2>
        <div className="grid sm:grid-cols-2 gap-4 text-sm text-slate-600 dark:text-slate-300">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-teal-600" /> PocketBase Single-Binary Backend
            </h4>
            <p>
              Provides SQLite storage, JWT auth, protected file fields for prescription photos,
              Server-Sent Events (SSE) realtime subscriptions, and embedded Goja JS hooks (`pb_hooks`)
              with a 1-minute cron scheduler — eliminating separate Redis/BullMQ ops overhead.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
            <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-teal-600" /> Human-in-the-Loop OCR Safety
            </h4>
            <p>
              Image preprocessing (canvas grayscale + contrast stretching) and Tesseract.js run locally
              in the browser for privacy. Extracted doses are never auto-saved without explicit user
              checkbox verification to prevent dosage errors.
            </p>
          </div>
        </div>
      </section>

      {/* Limitations & Future Scope */}
      <section className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
        <h2 className="text-xl font-display font-bold flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-teal-600" />
          Known Limitations & Future Scope
        </h2>
        <ul className="list-disc pl-5 text-sm text-slate-600 dark:text-slate-300 space-y-1.5">
          <li>
            <strong>Cursive doctor handwriting:</strong> Pure client OCR struggles with heavy cursive;
            our pluggable Google Cloud Vision + LLM JSON adapter addresses this when API keys are enabled.
          </li>
          <li>
            <strong>Clinical interaction depth:</strong> Our 40-pair curated dataset covers high-frequency
            geriatric interactions; future versions can integrate RxNorm / DrugBank enterprise APIs.
          </li>
          <li>
            <strong>IoT Smart Pillbox Integration:</strong> Future BLE/MQTT hardware cap sensors can
            emit automatic `dose_logs` events into PocketBase.
          </li>
        </ul>
      </section>
    </div>
  );
}
