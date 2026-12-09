import React from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BellRing,
  Camera,
  CheckCircle2,
  HeartPulse,
  Lock,
  Mic,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginDemo } = useApp();

  const handleDemo = (role) => {
    loginDemo(role);
    navigate(role === "caregiver" ? "/caregiver" : "/patient");
  };

  return (
    <div className="space-y-16 py-4">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 text-white p-8 sm:p-12 shadow-xl">
        <div className="max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur text-xs sm:text-sm font-semibold">
            <Sparkles className="w-4 h-4 text-amber-300" />
            PocketBase + React PWA • Elderly Medication Safety Companion
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-extrabold leading-tight tracking-tight">
            Right Medicine, Right Time, Every Caregiver Informed.
          </h1>
          <p className="text-base sm:text-lg text-teal-50 leading-relaxed max-w-2xl">
            MedMate helps elderly patients taking multiple medicines stay safe: scan a prescription
            photo, get large-text voice reminders, flag basic drug interactions, and automatically
            alert family caregivers if a dose is missed.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => handleDemo("patient")}
              className="btn-elder bg-white text-teal-800 hover:bg-teal-50 shadow-lg text-base"
            >
              <HeartPulse className="w-5 h-5" />
              Try Patient Demo (No Signup)
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleDemo("caregiver")}
              className="btn-elder bg-teal-900/50 hover:bg-teal-900/70 border border-white/30 text-white text-base"
            >
              <Users className="w-5 h-5" />
              Try Caregiver Dashboard
            </button>
            <button
              onClick={() => navigate("/auth", { state: { authTab: "login" } })}
              className="btn-elder bg-transparent hover:bg-white/10 border border-white/40 text-white text-sm"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate("/auth", { state: { authTab: "signup" } })}
              className="btn-elder bg-white text-teal-800 hover:bg-teal-50 shadow-lg text-sm"
            >
              <UserPlus className="w-4 h-4" />
              Create Account
            </button>
          </div>
        </div>
      </section>

      {/* 3-Step How It Works */}
      <section className="space-y-6">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-display font-bold">How MedMate Works in 3 Steps</h2>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Built for seniors with large touch targets and for busy family caregivers needing peace of mind.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              step: "01",
              icon: Camera,
              title: "Scan & Confirm Prescription",
              desc: "Upload a prescription photo. Client-side preprocessing + Tesseract.js OCR extracts drug names, doses, and 1-0-1 schedules into an editable confirmation table.",
            },
            {
              step: "02",
              icon: ShieldAlert,
              title: "Safety & Interaction Checks",
              desc: "Every new medicine is checked against current medications using our 40-pair dataset, highlighting mild, moderate, or severe warnings with doctor consultation advice.",
            },
            {
              step: "03",
              icon: BellRing,
              title: "Voice Reminders & Escalation",
              desc: "One-tap Taken / Snooze / Skip with Web Speech voice guidance. If overdue past the 30-min grace period, PocketBase cron escalates to primary & secondary caregivers.",
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.step}
                className="hc-card bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 flex items-center justify-center">
                    <Icon className="w-6 h-6" />
                  </div>
                  <span className="text-xs font-extrabold tracking-widest text-slate-400">
                    STEP {card.step}
                  </span>
                </div>
                <h3 className="text-lg font-display font-bold">{card.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { icon: Mic, title: "Voice Reminders & Commands", desc: 'Speaks upcoming doses aloud and accepts "I took my tablet" hands-free.' },
          { icon: CheckCircle2, title: "Offline-First PWA Queue", desc: "Caches schedules in IndexedDB and syncs dose confirmations automatically when online." },
          { icon: Lock, title: "Protected Storage & RBAC", desc: "PocketBase row-level rules isolate patient records; optional client AES-GCM encryption." },
        ].map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex gap-4 items-start"
            >
              <div className="p-2.5 rounded-xl bg-teal-50 dark:bg-teal-950 text-teal-600 shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-base">{f.title}</h4>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{f.desc}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* FAQ */}
      <section className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-display font-bold">Frequently Asked Questions</h2>
        <div className="grid md:grid-cols-2 gap-6 text-sm">
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white">Does OCR auto-save medicines?</h4>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Never. Handwritten or blurry prescriptions can misread numbers, so MedMate always shows
              an editable confirmation screen before adding anything to the schedule.
            </p>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white">Does it replace a doctor or pharmacist?</h4>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              No. MedMate is strictly an adherence support and reminder tool. Always consult your
              doctor or pharmacist regarding interactions or dosage changes.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
