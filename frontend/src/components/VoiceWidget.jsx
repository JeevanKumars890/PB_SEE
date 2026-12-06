import React, { useState } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { speakReminder, startVoiceCommandListener } from "../lib/voice";

export default function VoiceWidget({ nextDose, onCommandAction }) {
  const { language, voiceEnabled, showToast } = useApp();
  const [listening, setListening] = useState(false);
  const [lastHeard, setLastHeard] = useState("");

  const handleReadNext = () => {
    if (!nextDose) {
      speakReminder("All of your scheduled medicines for today are completed. Great job!", language);
      return;
    }
    const msg = `Next medicine: ${nextDose.medicine_name}, ${nextDose.dosage}, scheduled at ${nextDose.time_of_day}.`;
    const ok = speakReminder(msg, language);
    if (!ok) showToast("Text-to-speech is unavailable in this browser.", "amber");
  };

  const handleListen = () => {
    if (listening) return;
    setListening(true);
    startVoiceCommandListener({
      lang: language,
      onResult: (parsed) => {
        setListening(false);
        setLastHeard(parsed.transcript);
        if (parsed.action === "unknown") {
          showToast(`Heard "${parsed.transcript}" — try saying "I took my medicine", "snooze", or "skip".`, "amber");
        } else {
          onCommandAction?.(parsed.action);
        }
      },
      onError: (err) => {
        setListening(false);
        showToast(typeof err === "string" ? err : "Could not capture voice command.", "amber");
      },
    });
  };

  if (!voiceEnabled) return null;

  return (
    <div className="hc-card bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-950/50 dark:to-slate-900 border border-teal-200 dark:border-teal-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <div className="text-sm font-bold text-teal-900 dark:text-teal-200">
          Voice Assistant (Web Speech API)
        </div>
        <div className="text-xs text-teal-700 dark:text-teal-300">
          {lastHeard
            ? `Last voice command: "${lastHeard}"`
            : 'Tap Voice Command and say: "I took my medicine", "Snooze", or "Help"'}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={handleReadNext}
          className="btn-elder bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 text-sm"
        >
          <Volume2 className="w-5 h-5" />
          Read Next Dose
        </button>
        <button
          onClick={handleListen}
          className={`btn-elder text-sm text-white ${
            listening ? "bg-rose-600 animate-pulse" : "bg-teal-600 hover:bg-teal-700"
          }`}
        >
          {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          {listening ? "Listening..." : "Voice Command"}
        </button>
      </div>
    </div>
  );
}
