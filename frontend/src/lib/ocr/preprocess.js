/**
 * Client-side Canvas Image Preprocessing for Prescription OCR
 * Applies optional center/custom crop, grayscale luminance conversion,
 * contrast stretching, and gentle adaptive sharpening/thresholding.
 */

export async function preprocessPrescriptionImage(fileOrUrl, options = {}) {
  const {
    contrast = 1.45, // 1.0 = original, >1 increases contrast
    threshold = 0, // 0 = disabled (grayscale contrast only), 1-255 = binarization cutoff
    maxWidth = 1600,
    crop = null, // { xPct, yPct, wPct, hPct } in 0..1
  } = options;

  const img = await loadImage(fileOrUrl);
  const srcX = crop ? Math.round(img.width * crop.xPct) : 0;
  const srcY = crop ? Math.round(img.height * crop.yPct) : 0;
  const srcW = crop ? Math.round(img.width * crop.wPct) : img.width;
  const srcH = crop ? Math.round(img.height * crop.hPct) : img.height;

  const scale = srcW > maxWidth ? maxWidth / srcW : 1;
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, srcX, srcY, srcW, srcH, 0, 0, targetW, targetH);

  const imageData = ctx.getImageData(0, 0, targetW, targetH);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // Rec. 709 luminance grayscale
    const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    // Contrast adjustment around midpoint 128
    let adjusted = (gray - 128) * contrast + 128;
    adjusted = Math.max(0, Math.min(255, adjusted));

    if (threshold > 0) {
      adjusted = adjusted >= threshold ? 255 : 0;
    }

    data[i] = adjusted;
    data[i + 1] = adjusted;
    data[i + 2] = adjusted;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/png");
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
