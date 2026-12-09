/**
 * Web Speech API Voice Assistant for Elderly Patients:
 * 1. Text-to-Speech reminders ("Time to take Glycomet 500 mg after food")
 * 2. Voice Command recognition ("I took my medicine", "snooze", "skip", "help")
 */

const LANG_MAP = {
  en: "en-IN",
  hi: "hi-IN",
  kn: "kn-IN",
  ta: "ta-IN",
};

const DOSE_SPEECH = {
  en: {
    complete: "All of your scheduled medicines for today are completed. Great job!",
    next: (dose) => `Next medicine: ${dose.medicine_name}, ${dose.dosage}, scheduled at ${dose.time_of_day}.`,
  },
  hi: {
    complete: "आज की सभी निर्धारित दवाइयाँ पूरी हो गई हैं। बहुत अच्छा!",
    next: (dose) => `अगली दवा: ${dose.medicine_name}, मात्रा ${dose.dosage}, समय ${dose.time_of_day}।`,
  },
  kn: {
    complete: "ಇಂದಿನ ಎಲ್ಲಾ ನಿಗದಿತ ಔಷಧಿಗಳನ್ನು ತೆಗೆದುಕೊಂಡಿದ್ದೀರಿ. ಚೆನ್ನಾಗಿದೆ!",
    next: (dose) => `ಮುಂದಿನ ಔಷಧಿ: ${dose.medicine_name}, ಪ್ರಮಾಣ ${dose.dosage}, ಸಮಯ ${dose.time_of_day}.`,
  },
  ta: {
    complete: "இன்றைய அனைத்து திட்டமிட்ட மருந்துகளையும் எடுத்துவிட்டீர்கள். நன்று!",
    next: (dose) => `அடுத்த மருந்து: ${dose.medicine_name}, அளவு ${dose.dosage}, நேரம் ${dose.time_of_day}.`,
  },
};

export function buildDoseReminderText(nextDose, language = "en") {
  const messages = DOSE_SPEECH[language] || DOSE_SPEECH.en;
  return nextDose ? messages.next(nextDose) : messages.complete;
}

export function speakReminder(text, lang = "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = LANG_MAP[lang] || "en-US";
    utter.rate = 0.88; // slightly slower, clearer cadence for elderly listeners
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function interpretVoiceCommand(transcript) {
  const t = String(transcript || "").toLowerCase().trim();
  if (!t) return { action: "unknown", transcript: t };

  if (/\b(took|taken|done|had|swallowed|complete|completed|ली|ತೆಗೆದುಕೊಂಡೆ)\b/.test(t)) {
    return { action: "taken", transcript: t };
  }
  if (/\b(snooze|later|wait|remind|10 minutes|बाद)\b/.test(t)) {
    return { action: "snooze", transcript: t };
  }
  if (/\b(skip|missed|not taking|cancel)\b/.test(t)) {
    return { action: "skip", transcript: t };
  }
  if (/\b(help|emergency|sos|fall|dizzy|pain)\b/.test(t)) {
    return { action: "sos", transcript: t };
  }
  return { action: "unknown", transcript: t };
}

export function startVoiceCommandListener({ lang = "en", onResult, onError }) {
  const SpeechRecognition =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  if (!SpeechRecognition) {
    onError?.("Voice recognition is not supported in this browser.");
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = LANG_MAP[lang] || "en-US";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    onResult?.(interpretVoiceCommand(transcript));
  };

  recognition.onerror = (event) => {
    onError?.(event.error || "Voice recognition error");
  };

  recognition.start();
  return recognition;
}
