import PocketBase from "pocketbase";

export const PB_URL = import.meta.env.VITE_PB_URL || "http://127.0.0.1:8090";

export const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);

export async function checkPocketBaseHealth() {
  try {
    const res = await fetch(`${PB_URL}/api/medmate/health`, { method: "GET" });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Optional client-side AES-GCM encryption for prescription images before upload.
 */
export async function encryptPrescriptionBlob(file) {
  if (!window.crypto?.subtle) return { file, isEncrypted: false, keyHex: null };
  const key = await window.crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const buf = await file.arrayBuffer();
  const cipher = await window.crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buf);
  const rawKey = new Uint8Array(await window.crypto.subtle.exportKey("raw", key));
  const combined = new Uint8Array(iv.length + cipher.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipher), iv.length);

  return {
    encryptedBlob: new Blob([combined], { type: "application/octet-stream" }),
    isEncrypted: true,
    keyHex: Array.from(rawKey)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(""),
  };
}
