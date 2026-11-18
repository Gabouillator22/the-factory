"use client";

type QueuedMutation = { id: string; url: string; method: string; body: string; createdAt: number };
const DB_NAME = "lyfe-offline";
const STORE = "mutations";
function openQueue(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function save(item: QueuedMutation) {
  const db = await openQueue();
  await new Promise<void>((resolve, reject) => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).put(item); tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error); });
  db.close();
  window.dispatchEvent(new CustomEvent("lyfe:queue-count", { detail: await pendingMutationCount() }));
}
async function readAll(): Promise<QueuedMutation[]> {
  const db = await openQueue();
  const rows = await new Promise<QueuedMutation[]>((resolve, reject) => { const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
  db.close(); return rows.sort((a,b)=>a.createdAt-b.createdAt);
}
async function remove(id: string) { const db=await openQueue(); await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});db.close(); }
export async function pendingMutationCount() { if (typeof indexedDB === "undefined") return 0; try { return (await readAll()).length; } catch { return 0; } }
export async function mutateLyfe(url: string, body: unknown, options: { method?: string; signal?: AbortSignal } = {}) {
  const id = crypto.randomUUID();
  const method = options.method || "POST";
  const requestInit: RequestInit = { method, headers: { "content-type": "application/json", "Idempotency-Key": id }, body: JSON.stringify(body), signal: options.signal };
  if (!navigator.onLine) { await save({ id, url, method, body: JSON.stringify(body), createdAt: Date.now() }); return { queued: true, id }; }
  try {
    const response = await fetch(url, requestInit);
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return { queued: false, data: await response.json() };
  } catch (error) {
    if (error instanceof Error && !/fetch|network/i.test(error.message)) throw error;
    await save({ id, url, method, body: JSON.stringify(body), createdAt: Date.now() });
    return { queued: true, id };
  }
}
let syncing = false;
export async function replayOfflineMutations() {
  if (syncing || typeof navigator === "undefined" || !navigator.onLine) return;
  syncing = true;
  try {
    for (const item of await readAll()) {
      const response = await fetch(item.url, { method: item.method, headers: { "content-type": "application/json", "Idempotency-Key": item.id }, body: item.body });
      if (!response.ok) break;
      await remove(item.id);
    }
    window.dispatchEvent(new CustomEvent("lyfe:queue-count", { detail: await pendingMutationCount() }));
  } finally { syncing = false; }
}
if (typeof window !== "undefined") {
  window.addEventListener("online", () => void replayOfflineMutations());
  window.addEventListener("focus", () => void replayOfflineMutations());
}
