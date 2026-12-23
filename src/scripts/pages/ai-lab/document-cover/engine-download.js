// Downloads the language model once, checks it and keeps it in the browser.
// These files are the same for everyone: no request says anything about the
// reader's document, which this page never sees.

import engine from "@/document-cover/engine-files.json";

// The service worker clears old caches whose name starts with "codedge-".
const CACHE_NAME = "document-engine";
const allParts = Object.values(engine.files).flatMap(({ parts }) => parts);

async function openCache() {
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

async function isIntact(bytes, expected) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("") === expected;
}

export const engineBytes = engine.totalBytes;

export async function isEngineSaved() {
  const cache = await openCache();
  if (!cache) return false;
  return (await Promise.all(allParts.map(({ url }) => cache.match(url)))).every(Boolean);
}

async function downloadPart({ url, sha256 }, cache, onBytes) {
  const saved = await cache?.match(url);
  if (saved) {
    const bytes = await saved.arrayBuffer();
    if (await isIntact(bytes, sha256)) {
      onBytes(bytes.byteLength);
      return new Uint8Array(bytes);
    }
    await cache.delete(url);
  }
  const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const chunks = [];
  const reader = response.body.getReader();
  for (let step = await reader.read(); !step.done; step = await reader.read()) {
    chunks.push(step.value);
    onBytes(step.value.byteLength);
  }
  const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
  if (!await isIntact(bytes, sha256)) throw new Error(`${url} is damaged`);
  // Without room to save it the tool still works, it downloads again next time.
  await cache?.put(url, new Response(bytes, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {});
  return bytes;
}

/** Returns { model, vocabulary, runtime } as bytes. */
export async function loadEngine(onProgress) {
  const cache = await openCache();
  let received = 0;
  const onBytes = (count) => {
    received += count;
    onProgress(Math.min(1, received / engine.totalBytes));
  };
  const files = {};
  for (const [name, { bytes, parts }] of Object.entries(engine.files)) {
    files[name] = new Uint8Array(bytes);
    let position = 0;
    for (const part of parts) {
      const content = await downloadPart(part, cache, onBytes);
      files[name].set(content, position);
      position += content.byteLength;
    }
  }
  // An update changes the file names: the old ones would only take up space.
  const wanted = new Set(allParts.map(({ url }) => new URL(url, location.origin).href));
  for (const request of await cache?.keys() ?? []) if (!wanted.has(request.url)) await cache.delete(request);
  return files;
}

export const deleteEngine = () => caches.delete(CACHE_NAME);
