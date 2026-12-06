import React from "react";
import { Download, Globe, Shield, Trash2, Volume2 } from "lucide-react";
import { useApp } from "../contexts/AppContext";

export default function SettingsPage() {
  const {
    language,
    setLanguage,
    textScale,
    setTextScale,
    highContrast,
    setHighContrast,
    darkMode,
    setDarkMode,
    voiceEnabled,
    setVoiceEnabled,
    auditLogs,
    exportPatientJson,
    deleteAllLocalData,
  } = useApp();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-bold">Accessibility, Language & Privacy</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Customize text size, high-contrast elderly UI, voice alerts, language, and data controls.
        </p>
      </div>

      {/* Accessibility & Language */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <h2 className="text-lg font-display font-bold flex items-center gap-2">
          <Globe className="w-5 h-5 text-teal-600" />
          Language & Elderly Accessibility
        </h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-bold mb-1">Display Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="ta">தமிழ் (Tamil)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-bold mb-1">
              Text Size Scale: {Math.round(textScale * 100)}%
            </label>
            <input
              type="range"
              min="1"
              max="1.45"
              step="0.05"
              value={textScale}
              onChange={(e) => setTextScale(parseFloat(e.target.value))}
              className="w-full mt-3 accent-teal-600"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 pt-2">
          <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
            <span className="font-bold text-sm">High Contrast Mode</span>
            <input
              type="checkbox"
              checked={highContrast}
              onChange={(e) => setHighContrast(e.target.checked)}
              className="w-5 h-5 accent-teal-600"
            />
          </label>
          <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
            <span className="font-bold text-sm">Dark Theme</span>
            <input
              type="checkbox"
              checked={darkMode}
              onChange={(e) => setDarkMode(e.target.checked)}
              className="w-5 h-5 accent-teal-600"
            />
          </label>
          <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
            <span className="font-bold text-sm flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-teal-600" /> Voice Alerts
            </span>
            <input
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="w-5 h-5 accent-teal-600"
            />
          </label>
        </div>
      </div>

      {/* Data Portability & Audit Log */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4">
        <h2 className="text-lg font-display font-bold flex items-center gap-2">
          <Shield className="w-5 h-5 text-teal-600" />
          Privacy, Export & Audit Log
        </h2>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={exportPatientJson}
            className="btn-elder bg-teal-600 hover:bg-teal-700 text-white text-sm"
          >
            <Download className="w-4 h-4" /> Export All Data (JSON)
          </button>
          <button
            onClick={deleteAllLocalData}
            className="btn-elder bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm"
          >
            <Trash2 className="w-4 h-4" /> Clear Local Session Data
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Recent Security & Action Audit Log
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs font-mono">
            {auditLogs.map((a) => (
              <div
                key={a.id}
                className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 flex justify-between gap-3"
              >
                <span>
                  <strong className="text-teal-700 dark:text-teal-300">{a.action}</strong> — {a.detail}
                </span>
                <span className="text-slate-400 shrink-0">
                  {new Date(a.created).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
