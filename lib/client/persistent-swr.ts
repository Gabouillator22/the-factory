"use client";

import { useEffect } from "react";
import useSWR, { type SWRConfiguration } from "swr";

const DB_NAME = "lyfe-cache";
const STORE = "responses";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readCache<T>(key: string) {
  const db = await openDatabase();
  return new Promise<T | undefined>((resolve) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result?.value as T | undefined);
    request.onerror = () => resolve(undefined);
  }).finally(() => db.close());
}

async function writeCache(key: string, value: unknown) {
  const db = await openDatabase();
  await new Promise<void>((resolve) => {
    const transaction = db.transaction(STORE, "readwrite");
    transaction.objectStore(STORE).put({ value, savedAt: Date.now() }, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => resolve();
  });
  db.close();
}

export function usePersistentSWR<T>(key: string, fetcher: (url: string) => Promise<T>, config?: SWRConfiguration<T>) {
  const swr = useSWR<T>(key, fetcher, { keepPreviousData: true, ...config });
  useEffect(() => {
    let active = true;
    void readCache<T>(key).then((cached) => {
      if (active && cached !== undefined && swr.data === undefined) void swr.mutate(cached, { revalidate: false });
    });
    return () => { active = false; };
  }, [key]);
  useEffect(() => {
    if (swr.data !== undefined) void writeCache(key, swr.data);
  }, [key, swr.data]);
  return swr;
}
