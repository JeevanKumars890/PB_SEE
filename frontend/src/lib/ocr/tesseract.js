import { createWorker } from "tesseract.js";

/**
 * Runs client-side Tesseract.js OCR on a preprocessed image DataURL,
 * with an optional Google Cloud Vision fallback if configured via VITE_GOOGLE_VISION_API_KEY.
 */
export async function runPrescriptionOcr(preprocessedDataUrl, onProgress = () => {}) {
  const visionKey = import.meta.env?.VITE_GOOGLE_VISION_API_KEY;

  try {
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text") {
          onProgress(Math.round((m.progress || 0) * 100));
        }
      },
    });
    const result = await worker.recognize(preprocessedDataUrl);
    await worker.terminate();

    const text = result?.data?.text || "";
    const confidence = result?.data?.confidence || 0;

    // Optional cloud fallback when Tesseract confidence is very low
    if (visionKey && confidence < 45) {
      const cloudText = await runGoogleVisionFallback(preprocessedDataUrl, visionKey);
      if (cloudText) return { text: cloudText, confidence: 85, engine: "google_vision" };
    }

    return { text, confidence, engine: "tesseract.js" };
  } catch (err) {
    if (visionKey) {
      const cloudText = await runGoogleVisionFallback(preprocessedDataUrl, visionKey);
      if (cloudText) return { text: cloudText, confidence: 85, engine: "google_vision" };
    }
    throw err;
  }
}

async function runGoogleVisionFallback(dataUrl, apiKey) {
  try {
    const base64 = dataUrl.split(",")[1];
    const res = await fetch(`https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requests: [{ image: { content: base64 }, features: [{ type: "DOCUMENT_TEXT_DETECTION" }] }],
      }),
    });
    const json = await res.json();
    return json?.responses?.[0]?.fullTextAnnotation?.text || "";
  } catch {
    return "";
  }
}
