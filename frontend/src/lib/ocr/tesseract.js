import { createWorker, PSM } from "tesseract.js";

const PAGE_MODES = [PSM.AUTO, PSM.SINGLE_BLOCK, PSM.SINGLE_COLUMN, PSM.SPARSE_TEXT];

/**
 * Runs independent local OCR passes for common prescription layouts.
 * Candidates are returned so the prescription parser can rank medicine-name matches.
 */
export async function runPrescriptionOcr(preprocessedDataUrl, onProgress = () => {}) {
  const candidates = await recognizeWithTesseract(preprocessedDataUrl, onProgress);
  const best = candidates.reduce((current, candidate) =>
    candidate.confidence > current.confidence ? candidate : current
  );
  return { ...best, candidates, engine: "tesseract.js" };
}

async function recognizeWithTesseract(image, onProgress) {
  let activeModeIndex = 0;
  const worker = await createWorker("eng", 1, {
    logger: (message) => {
      if (message.status === "recognizing text") {
        const progress =
          (activeModeIndex + (message.progress || 0)) / PAGE_MODES.length;
        onProgress(Math.round(progress * 100));
      }
    },
  });

  try {
    const candidates = [];
    for (const [index, mode] of PAGE_MODES.entries()) {
      activeModeIndex = index;
      await worker.setParameters({
        tessedit_pageseg_mode: mode,
        preserve_interword_spaces: "1",
      });
      const result = await worker.recognize(image);
      candidates.push({
        text: result?.data?.text || "",
        confidence: result?.data?.confidence || 0,
        pageMode: mode,
      });
    }
    return candidates;
  } finally {
    await worker.terminate();
  }
}
