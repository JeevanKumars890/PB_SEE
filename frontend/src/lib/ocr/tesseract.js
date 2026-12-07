import { createWorker, PSM } from "tesseract.js";

/**
 * Runs client-side Tesseract.js OCR tuned for structured prescription text,
 * with automatic PSM-4/PSM-6 fallback if confidence is low, plus optional Google Vision fallback.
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

    // Pass 1: Uniform block of text (best for printed / typed prescriptions)
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: "1",
    });
    const pass1 = await worker.recognize(preprocessedDataUrl);
    let text = pass1?.data?.text || "";
    let confidence = pass1?.data?.confidence || 0;

    // Pass 2: Single-column variable-size lines if Pass 1 confidence is weak or short
    if (confidence < 62 || text.trim().length < 25) {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_COLUMN,
        preserve_interword_spaces: "1",
      });
      const pass2 = await worker.recognize(preprocessedDataUrl);
      const text2 = pass2?.data?.text || "";
      const conf2 = pass2?.data?.confidence || 0;
      if (conf2 > confidence || text2.trim().length > text.trim().length + 10) {
        text = text2;
        confidence = conf2;
      }
    }

    await worker.terminate();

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
