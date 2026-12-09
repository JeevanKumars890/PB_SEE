import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  RotateCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { SAMPLE_PRESCRIPTION_TEXTS } from "../data/demoData";
import { checkInteractionsAgainstList } from "../lib/interactions";
import {
  COMMON_DRUGS_LEXICON,
  parsePrescriptionText,
  selectBestPrescriptionOcrResult,
} from "../lib/ocr/parser";
import { preprocessPrescriptionImage } from "../lib/ocr/preprocess";
import { runPrescriptionOcr } from "../lib/ocr/tesseract";

export default function ScanRxPage() {
  const navigate = useNavigate();
  const { medicines, addMedicineWithSchedules, showToast } = useApp();

  const [originalUrl, setOriginalUrl] = useState("");
  const [processedUrl, setProcessedUrl] = useState("");
  const [contrast, setContrast] = useState(1.45);
  const [binarize, setBinarize] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [rawText, setRawText] = useState("");
  const [parsedRows, setParsedRows] = useState([]);
  const [verifiedChecked, setVerifiedChecked] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const cameraStream = useRef(null);
  const cameraVideo = useRef(null);
  const scanRequestId = useRef(0);

  useEffect(() => {
    if (!cameraActive || !cameraVideo.current || !cameraStream.current) return;
    cameraVideo.current.srcObject = cameraStream.current;
  }, [cameraActive]);

  useEffect(
    () => () => {
      cameraStream.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const stopCamera = () => {
    cameraStream.current?.getTracks().forEach((track) => track.stop());
    cameraStream.current = null;
    if (cameraVideo.current) cameraVideo.current.srcObject = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Camera access requires a supported browser and a secure HTTPS connection. Choose an image instead.", "amber");
      return;
    }

    try {
      cameraStream.current = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" } },
      });
      setCameraActive(true);
    } catch (error) {
      if (error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError") {
        showToast("Camera permission was denied. Allow camera access in your browser or device settings, or choose an image.", "amber");
      } else if (error?.name === "NotFoundError" || error?.name === "DevicesNotFoundError") {
        showToast("No camera was found on this device. Choose an image instead.", "amber");
      } else {
        showToast("Could not open the camera. Check your browser permissions or choose an image.", "amber");
      }
    }
  };

  const captureCameraImage = () => {
    const video = cameraVideo.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast("The camera is not ready yet. Please wait a moment and try again.", "amber");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      showToast("Could not capture the photo. Please try again or choose an image.", "amber");
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        showToast("Could not capture the photo. Please try again or choose an image.", "amber");
        return;
      }
      stopCamera();
      handleFileChange(new File([blob], "prescription.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
  };

  const handleFileChange = async (file) => {
    if (!file) return;
    stopCamera();
    const url = URL.createObjectURL(file);
    setRotation(0);
    setOriginalUrl(url);
    await runPreprocessAndOcr(url, contrast, binarize, 0);
  };

  const runPreprocessAndOcr = async (srcUrl, contrastVal, useThreshold, rotationDegrees = rotation) => {
    const requestId = ++scanRequestId.current;
    const updateProgress = (progress) => {
      if (scanRequestId.current === requestId) setOcrProgress(progress);
    };

    setScanning(true);
    setOcrProgress(5);
    setProcessedUrl("");
    setRawText("");
    setParsedRows([]);
    setVerifiedChecked(false);

    try {
      // Pass 1: Upscaled grayscale + contrast stretch + sharpen (or manual Otsu if toggled)
      const pre1 = await preprocessPrescriptionImage(srcUrl, {
        contrast: contrastVal,
        threshold: useThreshold ? "auto" : 0,
        rotation: rotationDegrees,
      });
      if (scanRequestId.current !== requestId) return;
      const ocr1 = await runPrescriptionOcr(pre1, (progress) =>
        updateProgress(Math.round(progress * 0.45))
      );
      if (scanRequestId.current !== requestId) return;
      const recognitions = [{ ...ocr1, imageUrl: pre1 }];
      let bestResult = selectBestPrescriptionOcrResult(recognitions);

      if (
        !useThreshold &&
        (!bestResult.parsed.some((row) => row.lexicon_match_quality === "exact") ||
          bestResult.confidence < 75)
      ) {
        updateProgress(45);
        const pre2 = await preprocessPrescriptionImage(srcUrl, {
          contrast: Math.max(contrastVal, 1.55),
          threshold: "auto",
          rotation: rotationDegrees,
        });
        if (scanRequestId.current !== requestId) return;
        const ocr2 = await runPrescriptionOcr(pre2, (progress) =>
          updateProgress(45 + Math.round(progress * 0.5))
        );
        if (scanRequestId.current !== requestId) return;
        recognitions.push({ ...ocr2, imageUrl: pre2 });
        bestResult = selectBestPrescriptionOcrResult(recognitions);
      }

      setProcessedUrl(bestResult.imageUrl || pre1);
      updateProgress(100);
      setRawText(bestResult.text);
      const enhanced = bestResult.parsed;
      if (scanRequestId.current !== requestId) return;
      setParsedRows(enhanced);
      setVerifiedChecked(false);

      if (enhanced.length === 0) {
        showToast(
          "Could not auto-detect tablet lines cleanly — you can edit the extracted text or add rows manually.",
          "amber"
        );
      } else {
        showToast(`Detected ${enhanced.length} medicine(s). Please verify names & doses below.`, "teal");
      }
    } catch {
      if (scanRequestId.current === requestId) {
        showToast("Could not read this photo. Try a sharper, well-lit image or type/paste the prescription text.", "amber");
      }
    } finally {
      if (scanRequestId.current === requestId) setScanning(false);
    }
  };

  const loadSampleRx = (type) => {
    scanRequestId.current += 1;
    setScanning(false);
    const sample = SAMPLE_PRESCRIPTION_TEXTS[type];
    setRawText(sample);
    const parsed = parsePrescriptionText(sample);
    setParsedRows(parsed);
    setVerifiedChecked(false);
    showToast(`Loaded ${type.toUpperCase()} sample prescription for review.`, "teal");
  };

  const handleReparseRawText = () => {
    scanRequestId.current += 1;
    setScanning(false);
    const parsed = parsePrescriptionText(rawText);
    setParsedRows(parsed);
    setVerifiedChecked(false);
    showToast(`Parsed ${parsed.length} medicine(s) from text.`, parsed.length ? "teal" : "amber");
  };

  const updateRow = (idx, field, val) => {
    setParsedRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  };

  const removeRow = (idx) => {
    setParsedRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const addBlankRow = () => {
    setParsedRows((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        name: "",
        dosage: "1 tablet",
        form: "tablet",
        frequency_label: "1-0-1",
        food_rule: "after_food",
        duration_days: 30,
        confirmed: true,
      },
    ]);
  };

  const handleSaveConfirmed = async () => {
    if (!verifiedChecked) {
      showToast("Please check the manual verification box before saving.", "amber");
      return;
    }
    const valid = parsedRows.filter((r) => r.name.trim().length > 0);
    if (valid.length === 0) return;

    let totalWarnings = 0;
    for (const row of valid) {
      const { warnings } = await addMedicineWithSchedules(row);
      totalWarnings += warnings.length;
    }

    showToast(
      totalWarnings > 0
        ? `Saved ${valid.length} medicine(s) with ${totalWarnings} interaction warning(s) flagged.`
        : `Saved ${valid.length} medicine(s) and generated schedules!`,
      totalWarnings > 0 ? "amber" : "teal"
    );
    navigate("/patient");
  };

  return (
    <div className="space-y-6">
      <datalist id="medmate-drug-suggestions">
        {COMMON_DRUGS_LEXICON.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold">Prescription OCR Scanner</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Upload a prescription photo &rarr; smart upscaling &amp; Otsu cleanup &rarr; multi-pass OCR with tablet name spell-repair &rarr;{" "}
            <strong>mandatory human review</strong>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => loadSampleRx("indian")}
            className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs font-bold"
          >
            Load Indian Rx Sample
          </button>
          <button
            onClick={() => loadSampleRx("us")}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-xs font-bold"
          >
            Load US Rx Sample
          </button>
        </div>
      </div>

      {/* Upload & Preprocess Controls */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="hc-card bg-white dark:bg-slate-900 border-2 border-dashed border-teal-300 dark:border-teal-800 rounded-3xl p-6 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 flex items-center justify-center">
            <Camera className="w-7 h-7" />
          </div>
          <div>
            <h3 className="font-bold text-lg">Upload or Capture Prescription Photo</h3>
            <p className="text-sm text-slate-500">
              Supports JPG, PNG, WEBP. Automatically upscales small photos and repairs common OCR tablet name typos.
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">
              For clearer readings, include the full page, keep it flat and in focus, and avoid shadows or glare.
              Always verify every medicine and dose against the prescription.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <button
              onClick={startCamera}
              disabled={cameraActive}
              className="btn-elder bg-teal-600 hover:bg-teal-700 text-white"
            >
              <Camera className="w-5 h-5" />
              Use Camera
            </button>
            <label className="btn-elder border border-teal-600 text-teal-700 dark:text-teal-300 cursor-pointer">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
              />
              Choose Photo or File
            </label>
          </div>

          {cameraActive && (
            <div className="space-y-3">
              <video
                ref={cameraVideo}
                autoPlay
                muted
                playsInline
                aria-label="Live camera preview"
                className="w-full max-h-80 rounded-2xl bg-black object-contain"
              />
              <div className="flex justify-center gap-3">
                <button
                  onClick={captureCameraImage}
                  className="btn-elder bg-teal-600 hover:bg-teal-700 text-white"
                >
                  Capture Photo
                </button>
                <button
                  onClick={stopCamera}
                  className="btn-elder border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {originalUrl && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-left space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Sliders className="w-4 h-4" /> Contrast: {contrast.toFixed(2)}x
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={binarize}
                      onChange={(e) => setBinarize(e.target.checked)}
                    />
                    Force Otsu B&amp;W
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const nextRotation = (rotation + 90) % 360;
                      setRotation(nextRotation);
                      runPreprocessAndOcr(originalUrl, contrast, binarize, nextRotation);
                    }}
                    className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-300"
                  >
                    <RotateCw className="w-4 h-4" />
                    Rotate ({rotation}°)
                  </button>
                </div>
              </div>
              <input
                type="range"
                min="1.0"
                max="2.2"
                step="0.05"
                value={contrast}
                onChange={(e) => setContrast(parseFloat(e.target.value))}
                className="w-full"
              />
              <button
                onClick={() => runPreprocessAndOcr(originalUrl, contrast, binarize)}
                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-bold"
              >
                Re-run Preprocessing &amp; OCR
              </button>
              <div className="grid sm:grid-cols-2 gap-3">
                <figure className="space-y-1">
                  <figcaption className="text-xs font-bold text-slate-500">Original photo</figcaption>
                  <img
                    src={originalUrl}
                    alt="Original prescription photo"
                    className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-100 dark:bg-slate-800"
                  />
                </figure>
                <figure className="space-y-1">
                  <figcaption className="text-xs font-bold text-slate-500">OCR-preprocessed view</figcaption>
                  {processedUrl ? (
                    <img
                      src={processedUrl}
                      alt="Preprocessed prescription photo used for OCR"
                      className="w-full max-h-64 object-contain rounded-xl border border-slate-200 bg-slate-100 dark:bg-slate-800"
                    />
                  ) : (
                    <div className="min-h-32 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-500">
                      Preprocessing image…
                    </div>
                  )}
                </figure>
              </div>
            </div>
          )}

          {scanning && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-center gap-2 text-sm font-bold text-teal-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                Running Multi-Pass OCR... {ocrProgress}%
              </div>
              <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-600 transition-all"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Raw OCR Text Editor */}
        <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              Extracted / Editable OCR Text
            </h3>
            <button
              onClick={handleReparseRawText}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
            >
              Parse Lines
            </button>
          </div>
          <textarea
            rows={9}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="OCR text appears here, or paste prescription text like: Tab. Glycomet 500mg 1-0-1 after food"
            className="w-full p-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-sm"
          />
        </div>
      </div>

      {/* Mandatory Editable Confirmation Screen */}
      <div className="hc-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold">
              Step 2: Verify &amp; Edit Detected Tablets ({parsedRows.length})
            </h2>
            <p className="text-sm text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              OCR can misread handwriting. Never auto-saved — verify every tablet name and dose below.
            </p>
          </div>
          <button
            onClick={addBlankRow}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Row
          </button>
        </div>

        {parsedRows.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-sm">
            Upload a prescription or click &ldquo;Load Indian Rx Sample&rdquo; above to preview editable medicine rows.
          </div>
        ) : (
          <div className="space-y-3">
            {parsedRows.map((row, idx) => {
              const rowWarnings = checkInteractionsAgainstList(row.name, [
                ...medicines,
                ...parsedRows.filter((_, i) => i !== idx),
              ]);
              return (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500 truncate max-w-xl">
                      Source line: &ldquo;{row.raw_line || "Manual entry"}&rdquo;
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold ${
                        row.lexicon_match_quality === "exact"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      <Sparkles className="w-3 h-3" />
                      {row.lexicon_match_quality === "exact"
                        ? "Name match — verify"
                        : row.lexicon_match_quality === "fuzzy"
                          ? "Possible name match — verify"
                          : "Review spelling"}
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">
                        Tablet / Medicine Name
                      </label>
                      <input
                        list="medmate-drug-suggestions"
                        value={row.name}
                        onChange={(e) => updateRow(idx, "name", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Dosage</label>
                      <input
                        value={row.dosage}
                        onChange={(e) => updateRow(idx, "dosage", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Frequency</label>
                      <input
                        value={row.frequency_label}
                        onChange={(e) => updateRow(idx, "frequency_label", e.target.value)}
                        placeholder="1-0-1 or twice daily"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Food Rule</label>
                      <select
                        value={row.food_rule}
                        onChange={(e) => updateRow(idx, "food_rule", e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        <option value="after_food">After food</option>
                        <option value="before_food">Before food</option>
                        <option value="with_food">With food</option>
                        <option value="empty_stomach">Empty stomach</option>
                        <option value="anytime">Anytime</option>
                      </select>
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <label className="block text-xs font-bold text-slate-500 mb-1">Days</label>
                        <input
                          type="number"
                          value={row.duration_days || 30}
                          onChange={(e) => updateRow(idx, "duration_days", Number(e.target.value))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>
                      <button
                        onClick={() => removeRow(idx)}
                        className="p-2.5 rounded-xl text-rose-600 hover:bg-rose-100"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {rowWarnings.length > 0 && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                      <div>
                        <strong>
                          Interaction ({rowWarnings[0].severity.toUpperCase()}) with{" "}
                          {rowWarnings[0].with_medicine_name}:
                        </strong>{" "}
                        {rowWarnings[0].summary} <em>Consult your doctor or pharmacist.</em>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedChecked}
                onChange={(e) => setVerifiedChecked(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-teal-600"
              />
              <span className="text-sm font-medium">
                I have manually verified all medicine names, dosages, and frequencies against the
                original doctor prescription.
              </span>
            </label>

            <button
              onClick={handleSaveConfirmed}
              className="btn-elder w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white text-base shadow-md"
            >
              <CheckCircle2 className="w-5 h-5" />
              Confirm &amp; Generate Reminders
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
