/**
 * Client-side Canvas Image Preprocessing for Prescription OCR
 * - Upscales small images (>= 1400px width) so small tablet text is legible for Tesseract
 * - Converts to grayscale luminance
 * - Applies percentile contrast stretching + 3x3 edge sharpening
 * - Supports automatic Otsu binarization for uneven lighting on paper prescriptions
 */

export async function preprocessPrescriptionImage(fileOrUrl, options = {}) {
  const {
    contrast = 1.45,
    threshold = 0, // 0 = grayscale+sharpen, "auto" = Otsu binarization, 1..255 = manual cutoff
    minWidth = 1400,
    maxWidth = 2000,
    sharpen = true,
    crop = null, // { xPct, yPct, wPct, hPct } in 0..1
    rotation = 0,
  } = options;

  const img = await loadImage(fileOrUrl);
  const normalizedRotation = ((Number(rotation) % 360) + 360) % 360;
  const srcX = crop ? Math.round(img.width * crop.xPct) : 0;
  const srcY = crop ? Math.round(img.height * crop.yPct) : 0;
  const srcW = crop ? Math.round(img.width * crop.wPct) : img.width;
  const srcH = crop ? Math.round(img.height * crop.hPct) : img.height;
  const swapsDimensions = normalizedRotation === 90 || normalizedRotation === 270;
  const baseW = swapsDimensions ? srcH : srcW;
  const baseH = swapsDimensions ? srcW : srcH;

  let scale = 1;
  if (baseW < minWidth) scale = Math.min(2.5, minWidth / baseW);
  else if (baseW > maxWidth) scale = maxWidth / baseW;

  const targetW = Math.max(1, Math.round(baseW * scale));
  const targetH = Math.max(1, Math.round(baseH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(targetW / 2, targetH / 2);
  ctx.rotate((normalizedRotation * Math.PI) / 180);
  ctx.drawImage(
    img,
    srcX,
    srcY,
    srcW,
    srcH,
    (-srcW * scale) / 2,
    (-srcH * scale) / 2,
    srcW * scale,
    srcH * scale
  );

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imageData.data;
  const len = targetW * targetH;
  const grayBuf = new Uint8ClampedArray(len);

  // 1. Luminance grayscale + find dynamic range (5th..95th percentile approximation)
  const hist = new Uint32Array(256);
  for (let p = 0, i = 0; p < len; p++, i += 4) {
    const g = Math.round(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    grayBuf[p] = g;
    hist[g]++;
  }

  // Contrast stretch bounds
  let low = 0;
  let high = 255;
  let acc = 0;
  const lowCut = len * 0.02;
  const highCut = len * 0.98;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc < lowCut) low = v;
    if (acc <= highCut) high = v;
  }
  const span = Math.max(20, high - low);

  for (let p = 0; p < len; p++) {
    const stretched = ((grayBuf[p] - low) * 255) / span;
    const adjusted = (stretched - 128) * contrast + 128;
    grayBuf[p] = Math.max(0, Math.min(255, adjusted));
  }

  // 2. Mild 3x3 sharpening to crisp up faded ink edges
  let finalBuf = grayBuf;
  if (sharpen && targetW > 3 && targetH > 3) {
    finalBuf = new Uint8ClampedArray(grayBuf);
    for (let y = 1; y < targetH - 1; y++) {
      const row = y * targetW;
      for (let x = 1; x < targetW - 1; x++) {
        const idx = row + x;
        const val =
          5 * grayBuf[idx] -
          grayBuf[idx - 1] -
          grayBuf[idx + 1] -
          grayBuf[idx - targetW] -
          grayBuf[idx + targetW];
        finalBuf[idx] = Math.max(0, Math.min(255, val));
      }
    }
  }

  // 3. Optional Otsu or manual thresholding
  let cutoff = 0;
  if (threshold === "auto") {
    cutoff = computeOtsuThreshold(finalBuf);
  } else if (typeof threshold === "number" && threshold > 0) {
    cutoff = threshold;
  }

  for (let p = 0, i = 0; p < len; p++, i += 4) {
    const val = cutoff > 0 ? (finalBuf[p] >= cutoff ? 255 : 0) : finalBuf[p];
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
}

function computeOtsuThreshold(buf) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < buf.length; i++) hist[buf[i]]++;

  const total = buf.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let bestT = 128;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const varBetween = wB * wF * (mB - mF) * (mB - mF);
    if (varBetween > maxVar) {
      maxVar = varBetween;
      bestT = t;
    }
  }
  return bestT;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    if (src instanceof Blob) {
      img.src = URL.createObjectURL(src);
    } else {
      img.src = src;
    }
  });
}
